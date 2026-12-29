"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  DemoRole,
  DemoState,
  createInitialDemoState,
  findAllSlots,
  isDemoBatchExpired,
  loadDemoState,
  resetDemoState,
  saveDemoState,
} from "@/lib/demo-store";

interface DemoContextValue {
  state: DemoState;
  ready: boolean;
  setRole: (role: DemoRole) => void;
  reset: () => void;
  updateState: (updater: (prev: DemoState) => DemoState) => void;
  recordExit: (params: {
    productId: string;
    batchId: string;
    slotId: string;
    unitName: string;
    quantityInput: number;
    reason?: string;
  }) => { ok: boolean; error?: string };
  recordMultiEntry: (params: {
    productId: string;
    slotId: string;
    reason?: string;
    invoiceNumber?: string;
    boxes: {
      batchNumber: string;
      expirationDate: string;
      unitName: string;
      quantityInput: number;
    }[];
  }) => { ok: boolean; error?: string; count?: number };
  recordRelocation: (params: {
    productId: string;
    batchId: string;
    fromSlotId: string;
    toSlotId: string;
    unitName: string;
    quantityInput: number;
  }) => { ok: boolean; error?: string };
  writeOffExpired: (params: {
    batchId: string;
    slotId: string;
    reason: string;
  }) => { ok: boolean; error?: string };
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DemoState>(createInitialDemoState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setState(loadDemoState());
    setReady(true);
  }, []);

  function updateState(updater: (prev: DemoState) => DemoState) {
    setState((prev) => {
      const next = updater(prev);
      saveDemoState(next);
      return next;
    });
  }

  function setRole(role: DemoRole) {
    updateState((prev) => ({ ...prev, role }));
  }

  function reset() {
    setState(resetDemoState());
  }

  function recordExit(params: {
    productId: string;
    batchId: string;
    slotId: string;
    unitName: string;
    quantityInput: number;
    reason?: string;
  }) {
    if (params.quantityInput <= 0) {
      return { ok: false, error: "La cantidad debe ser mayor a cero." };
    }
    const product = state.products.find((p) => p.id === params.productId);
    const batch = state.batches.find((b) => b.id === params.batchId);
    if (!product || !batch) return { ok: false, error: "Producto o lote no encontrado." };
    if (isDemoBatchExpired(batch)) {
      return {
        ok: false,
        error: `BLOQUEADO: El lote ${batch.batchNumber} está vencido.`,
      };
    }
    const unit = product.units.find((u) => u.unitName === params.unitName);
    if (!unit) return { ok: false, error: "Unidad inválida." };

    const qtyBase = params.quantityInput * unit.factorToBase;
    const stock = state.stocks.find(
      (s) => s.batchId === batch.id && s.slotId === params.slotId
    );
    if (!stock || stock.quantityBase < qtyBase) {
      return {
        ok: false,
        error: `Stock insuficiente (disponible: ${stock?.quantityBase ?? 0} ${product.baseUnitName}).`,
      };
    }

    updateState((prev) => {
      const nextStocks = prev.stocks
        .map((s) =>
          s.id === stock.id ? { ...s, quantityBase: s.quantityBase - qtyBase } : s
        )
        .filter((s) => s.quantityBase > 0);

      const mv = {
        id: `mv-${Date.now()}`,
        type: "EXIT" as const,
        productId: product.id,
        batchId: batch.id,
        fromSlotId: params.slotId,
        unitUsed: unit.unitName,
        quantityInput: params.quantityInput,
        quantityBase: qtyBase,
        reason: params.reason || "Salida rápida FEFO (Demo)",
        userName: `Demo (${prev.role})`,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        stocks: nextStocks,
        movements: [mv, ...prev.movements],
      };
    });

    return { ok: true };
  }

  function recordMultiEntry(params: {
    productId: string;
    slotId: string;
    reason?: string;
    invoiceNumber?: string;
    boxes: {
      batchNumber: string;
      expirationDate: string;
      unitName: string;
      quantityInput: number;
    }[];
  }) {
    const product = state.products.find((p) => p.id === params.productId);
    const slot = findAllSlots(state).find((s) => s.id === params.slotId);
    if (!product || !slot) return { ok: false, error: "Producto o puesto inválido." };
    if (params.boxes.length === 0) return { ok: false, error: "Agrega al menos una caja." };

    for (const b of params.boxes) {
      if (!b.batchNumber.trim() || b.quantityInput <= 0) {
        return { ok: false, error: "Cada caja requiere lote y cantidad mayor a cero." };
      }
    }

    updateState((prev) => {
      const nextBatches = [...prev.batches];
      const nextStocks = [...prev.stocks];
      const nextMovements = [...prev.movements];

      for (const box of params.boxes) {
        const unit = product.units.find((u) => u.unitName === box.unitName) ?? product.units[0];
        const qtyBase = box.quantityInput * (unit?.factorToBase ?? 1);
        const batchNum = box.batchNumber.trim().toUpperCase();

        let batch = nextBatches.find(
          (b) => b.productId === product.id && b.batchNumber === batchNum
        );
        if (!batch) {
          batch = {
            id: `bt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: product.id,
            batchNumber: batchNum,
            expirationDate: box.expirationDate || null,
            status: "ACTIVE",
          };
          nextBatches.push(batch);
        } else if (box.expirationDate) {
          batch.expirationDate = box.expirationDate;
        }

        const existingStockIdx = nextStocks.findIndex(
          (s) => s.batchId === batch!.id && s.slotId === slot.id
        );
        if (existingStockIdx >= 0) {
          nextStocks[existingStockIdx] = {
            ...nextStocks[existingStockIdx],
            quantityBase: nextStocks[existingStockIdx].quantityBase + qtyBase,
          };
        } else {
          nextStocks.push({
            id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            batchId: batch.id,
            slotId: slot.id,
            quantityBase: qtyBase,
          });
        }

        nextMovements.unshift({
          id: `mv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: "ENTRY",
          productId: product.id,
          batchId: batch.id,
          toSlotId: slot.id,
          unitUsed: unit.unitName,
          quantityInput: box.quantityInput,
          quantityBase: qtyBase,
          reason: params.reason || "Ingreso desde escáner móvil (Demo)",
          referenceCode: params.invoiceNumber || undefined,
          userName: `Demo (${prev.role})`,
          createdAt: new Date().toISOString(),
        });
      }

      return {
        ...prev,
        batches: nextBatches,
        stocks: nextStocks,
        movements: nextMovements,
      };
    });

    return { ok: true, count: params.boxes.length };
  }

  function recordRelocation(params: {
    productId: string;
    batchId: string;
    fromSlotId: string;
    toSlotId: string;
    unitName: string;
    quantityInput: number;
  }) {
    if (params.fromSlotId === params.toSlotId) {
      return { ok: false, error: "Origen y destino no pueden ser iguales." };
    }
    const product = state.products.find((p) => p.id === params.productId);
    const unit = product?.units.find((u) => u.unitName === params.unitName);
    if (!product || !unit) return { ok: false, error: "Producto o unidad inválida." };
    const qtyBase = params.quantityInput * unit.factorToBase;
    const fromStock = state.stocks.find(
      (s) => s.batchId === params.batchId && s.slotId === params.fromSlotId
    );
    if (!fromStock || fromStock.quantityBase < qtyBase) {
      return { ok: false, error: "Stock insuficiente en el puesto origen." };
    }

    updateState((prev) => {
      const nextStocks = prev.stocks
        .map((s) =>
          s.id === fromStock.id
            ? { ...s, quantityBase: s.quantityBase - qtyBase }
            : s
        )
        .filter((s) => s.quantityBase > 0);

      const destIdx = nextStocks.findIndex(
        (s) => s.batchId === params.batchId && s.slotId === params.toSlotId
      );
      if (destIdx >= 0) {
        nextStocks[destIdx] = {
          ...nextStocks[destIdx],
          quantityBase: nextStocks[destIdx].quantityBase + qtyBase,
        };
      } else {
        nextStocks.push({
          id: `st-${Date.now()}`,
          batchId: params.batchId,
          slotId: params.toSlotId,
          quantityBase: qtyBase,
        });
      }

      return {
        ...prev,
        stocks: nextStocks,
        movements: [
          {
            id: `mv-${Date.now()}`,
            type: "RELOCATION",
            productId: product.id,
            batchId: params.batchId,
            fromSlotId: params.fromSlotId,
            toSlotId: params.toSlotId,
            unitUsed: unit.unitName,
            quantityInput: params.quantityInput,
            quantityBase: qtyBase,
            reason: "Reubicación entre puestos (Demo)",
            userName: `Demo (${prev.role})`,
            createdAt: new Date().toISOString(),
          },
          ...prev.movements,
        ],
      };
    });

    return { ok: true };
  }

  function writeOffExpired(params: {
    batchId: string;
    slotId: string;
    reason: string;
  }) {
    if (state.role !== "ADMIN" && state.role !== "WAREHOUSE_MANAGER") {
      return {
        ok: false,
        error: "Solo Administrador o Jefe de Almacén pueden dar de baja.",
      };
    }
    const stock = state.stocks.find(
      (s) => s.batchId === params.batchId && s.slotId === params.slotId
    );
    const batch = state.batches.find((b) => b.id === params.batchId);
    const product = state.products.find((p) => p.id === batch?.productId);
    if (!stock || !batch || !product) {
      return { ok: false, error: "Stock no encontrado." };
    }

    updateState((prev) => ({
      ...prev,
      stocks: prev.stocks.filter((s) => s.id !== stock.id),
      movements: [
        {
          id: `mv-${Date.now()}`,
          type: "WRITE_OFF",
          productId: product.id,
          batchId: batch.id,
          fromSlotId: params.slotId,
          unitUsed: product.baseUnitName,
          quantityInput: stock.quantityBase,
          quantityBase: stock.quantityBase,
          reason: params.reason || "Baja de producto vencido (Demo)",
          userName: `Demo (${prev.role})`,
          createdAt: new Date().toISOString(),
        },
        ...prev.movements,
      ],
    }));
    return { ok: true };
  }

  return (
    <DemoContext.Provider
      value={{
        state,
        ready,
        setRole,
        reset,
        updateState,
        recordExit,
        recordMultiEntry,
        recordRelocation,
        writeOffExpired,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemo must be used inside DemoProvider");
  return ctx;
}
