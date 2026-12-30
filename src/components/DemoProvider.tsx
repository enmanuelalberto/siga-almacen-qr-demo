"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  DemoBillingSeries,
  DemoCustomer,
  DemoFiscalCompany,
  DemoFiscalDocument,
  DemoRole,
  DemoSale,
  DemoState,
  buildDemoSimulatedSignedDoc,
  createInitialDemoState,
  findAllSlots,
  isDemoBatchExpired,
  loadDemoState,
  resetDemoState,
  saveDemoState,
  sortBatchesFefo,
} from "@/lib/demo-store";
import { formatCalendarDatePe, getTodayLimaYmd } from "@/lib/fefo";
import { roundMoney } from "@/lib/pricing";
import { PaymentMethod } from "@/lib/sale-receipt";
import {
  inferCustomerDocType,
  inferSunatUnitCode,
  isValidSunatRuc,
  ReceiptMode,
  SUNAT_CREDIT_NOTE_REASONS,
  validateCustomerForFiscalDoc,
} from "@/lib/sunat-catalogs";
import { SunatTaxInputItem } from "@/lib/sunat-tax";

export interface DemoSaleInput {
  customerId: string | null;
  customerName?: string;
  customerDocType?: string;
  customerDoc?: string | null;
  customerPhone?: string | null;
  customerAddress?: string | null;
  paymentMethod: PaymentMethod;
  discount: number;
  amountPaid: number | null;
  notes?: string | null;
  billing?: {
    receiptMode: ReceiptMode;
    seriesId?: string | null;
    paymentTermsType?: "Contado" | "Credito";
    installments?: { amount: number; dueDate: string }[];
  } | null;
  items: {
    productId: string;
    unitName: string;
    quantityInput: number;
    preferredBatchId?: string | null;
    preferredSlotId?: string | null;
  }[];
}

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
  registerCustomer: (params: {
    name: string;
    docType?: string;
    document?: string | null;
    phone?: string | null;
    address?: string | null;
  }) => { ok: boolean; error?: string; customer?: DemoCustomer };
  updateCustomerFiscal: (params: {
    id: string;
    docType: string;
    document: string | null;
    address: string | null;
  }) => { ok: boolean; error?: string; customer?: DemoCustomer };
  recordSale: (
    params: DemoSaleInput
  ) => { ok: boolean; error?: string; sale?: DemoSale };
  cancelSale: (
    saleId: string,
    reason: string
  ) => { ok: boolean; error?: string; sale?: DemoSale };
  convertSaleToFiscal: (params: {
    saleId: string;
    docType: "01" | "03";
    customerDocType?: string;
    customerDocNumber?: string | null;
    customerName?: string;
    customerAddress?: string | null;
    paymentTermsType?: "Contado" | "Credito";
    installments?: { amount: number; dueDate: string }[];
  }) => { ok: boolean; error?: string; fiscalDocument?: DemoFiscalDocument };
  issueDemoCreditNote: (params: {
    relatedDocumentId: string;
    creditNoteCode: string;
    creditNoteReason?: string | null;
    restockInventory: boolean;
  }) => { ok: boolean; error?: string; fiscalDocument?: DemoFiscalDocument };
  voidDemoFiscalDoc: (params: {
    documentId: string;
    reason: string;
  }) => { ok: boolean; error?: string; fiscalDocument?: DemoFiscalDocument };
  updateDemoFiscalSettings: (
    company: DemoFiscalCompany
  ) => { ok: boolean; error?: string };
  updateDemoSeries: (
    id: string,
    patch: Partial<DemoBillingSeries>
  ) => { ok: boolean; error?: string };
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
        error: `BLOQUEADO: El lote ${batch.batchNumber} está vencido o en cuarentena.`,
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

  function registerCustomer(params: {
    name: string;
    docType?: string;
    document?: string | null;
    phone?: string | null;
    address?: string | null;
  }) {
    const name = params.name.trim();
    if (!name) return { ok: false, error: "El nombre del cliente es obligatorio." };
    const cleanDoc = params.document?.trim() || null;
    const docType = inferCustomerDocType(cleanDoc, params.docType);
    if (cleanDoc && docType === "6" && !isValidSunatRuc(cleanDoc)) {
      return { ok: false, error: "El RUC debe tener 11 dígitos válidos SUNAT." };
    }
    if (cleanDoc && docType === "1" && !/^\d{8}$/.test(cleanDoc)) {
      return { ok: false, error: "El DNI debe tener 8 dígitos." };
    }
    if (cleanDoc && state.customers.some((c) => c.document === cleanDoc)) {
      return { ok: false, error: `Ya existe un cliente registrado con ${cleanDoc}.` };
    }
    const customer: DemoCustomer = {
      id: `cust-${Date.now()}`,
      name,
      docType,
      document: cleanDoc,
      phone: params.phone?.trim() || null,
      address: params.address?.trim() || null,
    };
    updateState((prev) => ({
      ...prev,
      customers: [...prev.customers, customer].sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
    }));
    return { ok: true, customer };
  }

  function updateCustomerFiscal(params: {
    id: string;
    docType: string;
    document: string | null;
    address: string | null;
  }) {
    const existing = state.customers.find((c) => c.id === params.id);
    if (!existing) return { ok: false, error: "Cliente no encontrado." };
    const cleanDoc = params.document?.trim() || null;
    const docType = inferCustomerDocType(cleanDoc, params.docType);
    if (cleanDoc && docType === "6" && !isValidSunatRuc(cleanDoc)) {
      return { ok: false, error: "El RUC debe tener 11 dígitos válidos SUNAT." };
    }
    const updated: DemoCustomer = {
      ...existing,
      docType,
      document: cleanDoc,
      address: params.address?.trim() || existing.address,
    };
    updateState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === params.id ? updated : c)),
    }));
    return { ok: true, customer: updated };
  }

  function recordSale(params: DemoSaleInput) {
    if (params.items.length === 0) {
      return { ok: false, error: "Agrega al menos un producto al carrito." };
    }
    const allSlots = findAllSlots(state);
    let nextCustomers = [...state.customers];
    let customerObj = params.customerId
      ? nextCustomers.find((c) => c.id === params.customerId) ?? null
      : null;
    if (!customerObj && params.customerName?.trim()) {
      const cleanDoc = params.customerDoc?.trim() || null;
      const docType = inferCustomerDocType(cleanDoc, params.customerDocType);
      customerObj = {
        id: `cust-${Date.now()}`,
        name: params.customerName.trim(),
        docType,
        document: cleanDoc,
        phone: params.customerPhone?.trim() || null,
        address: params.customerAddress?.trim() || null,
      };
      nextCustomers.push(customerObj);
    }
    if (!customerObj) {
      return {
        ok: false,
        error: "Debes seleccionar un cliente registrado o registrar uno nuevo.",
      };
    }

    const receiptMode: ReceiptMode =
      params.billing?.receiptMode === "01" || params.billing?.receiptMode === "03"
        ? params.billing.receiptMode
        : "INTERNAL_NOTE";

    const nextStocks = [...state.stocks];
    const nextMovements = [...state.movements];
    const { year, month, day } = getTodayLimaYmd();
    const saleCode = `VTA-${year}${String(month).padStart(2, "0")}${String(day).padStart(2, "0")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    let subtotal = 0;
    let totalCost = 0;
    const sunatItems: SunatTaxInputItem[] = [];
    const saleItems: DemoSale["items"] = [];

    for (const rawItem of params.items) {
      const product = state.products.find((p) => p.id === rawItem.productId);
      if (!product) return { ok: false, error: "Producto no encontrado." };
      const unit = product.units.find((u) => u.unitName === rawItem.unitName);
      if (!unit) return { ok: false, error: `Unidad inválida en ${product.name}.` };

      const qtyBase = rawItem.quantityInput * unit.factorToBase;
      const prodBatches = sortBatchesFefo(
        state.batches.filter(
          (b) => b.productId === product.id && !isDemoBatchExpired(b)
        )
      );

      if (rawItem.preferredBatchId) {
        const prefB = state.batches.find((b) => b.id === rawItem.preferredBatchId);
        if (prefB && isDemoBatchExpired(prefB)) {
          return {
            ok: false,
            error: `BLOQUEADO: El lote ${prefB.batchNumber} de ${product.name} está vencido.`,
          };
        }
      }

      const validStocks = prodBatches
        .flatMap((b) =>
          nextStocks
            .filter((st) => st.batchId === b.id && st.quantityBase > 0)
            .map((st) => ({ st, b, sl: allSlots.find((s) => s.id === st.slotId) }))
        )
        .sort((a, b) => {
          const ap =
            rawItem.preferredBatchId && a.b.id === rawItem.preferredBatchId ? 1 : 0;
          const bp =
            rawItem.preferredBatchId && b.b.id === rawItem.preferredBatchId ? 1 : 0;
          return bp - ap;
        });

      const avail = validStocks.reduce((sum, x) => sum + x.st.quantityBase, 0);
      if (avail < qtyBase) {
        return {
          ok: false,
          error: `Stock vigente insuficiente para ${product.name} (disp: ${avail} ${product.baseUnitName}).`,
        };
      }

      let rem = qtyBase;
      const allocs: NonNullable<DemoSale["items"][0]["allocations"]> = [];
      const sumParts: string[] = [];

      for (const entry of validStocks) {
        if (rem <= 0) break;
        const take = Math.min(rem, entry.st.quantityBase);
        const idx = nextStocks.findIndex((s) => s.id === entry.st.id);
        if (idx >= 0) {
          const left = nextStocks[idx].quantityBase - take;
          if (left <= 0) nextStocks.splice(idx, 1);
          else nextStocks[idx] = { ...nextStocks[idx], quantityBase: left };
        }
        allocs.push({
          id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          quantityBase: take,
          batch: {
            id: entry.b.id,
            batchNumber: entry.b.batchNumber,
            expirationDate: entry.b.expirationDate,
          },
          slot: {
            id: entry.st.slotId,
            qrCode: entry.sl?.qrCode ?? "",
            displayLabel: entry.sl?.displayLabel ?? "",
          },
        });
        sumParts.push(
          `${entry.b.batchNumber} (${entry.sl?.displayLabel ?? ""}, vence ${formatCalendarDatePe(entry.b.expirationDate)})`
        );
        nextMovements.unshift({
          id: `mv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: "EXIT",
          productId: product.id,
          batchId: entry.b.id,
          fromSlotId: entry.st.slotId,
          unitUsed: product.baseUnitName,
          quantityInput: take,
          quantityBase: take,
          reason: `Venta POS ${saleCode} · ${customerObj.name}`,
          referenceCode: saleCode,
          userName: `Demo (${state.role})`,
          createdAt: new Date().toISOString(),
        });
        rem -= take;
      }

      const unitSalePrice = roundMoney(
        product.salePrice * unit.factorToBase,
        unit.factorToBase === 1 ? 4 : 2
      );
      const unitPurchasePrice = roundMoney(
        product.purchasePrice * unit.factorToBase,
        unit.factorToBase === 1 ? 4 : 2
      );
      const lineSubtotal = roundMoney(qtyBase * product.salePrice, 2);
      const lineCost = roundMoney(qtyBase * product.purchasePrice, 2);
      subtotal = roundMoney(subtotal + lineSubtotal, 2);
      totalCost = roundMoney(totalCost + lineCost, 2);

      saleItems.push({
        id: `si-${Date.now()}-${saleItems.length}`,
        productId: product.id,
        unitName: unit.unitName,
        factorToBase: unit.factorToBase,
        quantityInput: rawItem.quantityInput,
        quantityBase: qtyBase,
        unitSalePrice,
        unitPurchasePrice,
        lineSubtotal,
        lineCost,
        batchSummary: sumParts.join(", "),
        product: {
          id: product.id,
          sku: product.sku,
          barcode: product.barcode,
          name: product.name,
          baseUnitName: product.baseUnitName,
        },
        allocations: allocs,
      });

      sunatItems.push({
        productId: product.id,
        sku: product.sku,
        description: product.name,
        unitCode: inferSunatUnitCode(unit.unitName, unit.sunatUnitCode),
        unitLabel: unit.unitName,
        quantity: rawItem.quantityInput,
        unitSalePrice,
        lineGrossTotal: lineSubtotal,
        igvType: product.igvType ?? "10",
      });
    }

    const cleanDiscount = roundMoney(Math.max(0, params.discount || 0), 2);
    if (cleanDiscount > subtotal) {
      return { ok: false, error: "El descuento supera el subtotal." };
    }
    const total = roundMoney(subtotal - cleanDiscount, 2);
    const isCredit =
      receiptMode === "01" && params.billing?.paymentTermsType === "Credito";
    const amountPaid = isCredit
      ? 0
      : params.paymentMethod === "EFECTIVO" && params.amountPaid !== null
        ? roundMoney(params.amountPaid, 2)
        : total;
    if (!isCredit && params.paymentMethod === "EFECTIVO" && amountPaid < total) {
      return { ok: false, error: "El efectivo recibido es menor al total." };
    }
    const changeAmount =
      !isCredit && params.paymentMethod === "EFECTIVO"
        ? roundMoney(Math.max(0, amountPaid - total), 2)
        : 0;

    const saleId = `sale-${Date.now()}`;
    const fiscalDocs: DemoFiscalDocument[] = [];
    const nextSeries = [...state.billingSeries];
    const nextAllFiscal = [...state.fiscalDocuments];

    if (receiptMode === "01" || receiptMode === "03") {
      const val = validateCustomerForFiscalDoc({
        fiscalDocType: receiptMode,
        customerDocType: customerObj.docType,
        customerDocNumber: customerObj.document,
        customerName: customerObj.name,
        totalAmount: total,
      });
      if (!val.ok) return { ok: false, error: val.error };

      const seriesIdx = nextSeries.findIndex(
        (s) =>
          s.active &&
          s.docType === receiptMode &&
          (!params.billing?.seriesId || s.id === params.billing.seriesId)
      );
      if (seriesIdx < 0) {
        return { ok: false, error: "No hay serie activa para este documento." };
      }
      const seriesRow = nextSeries[seriesIdx];
      const correlative = seriesRow.nextCorrelative;
      nextSeries[seriesIdx] = { ...seriesRow, nextCorrelative: correlative + 1 };

      const installments = isCredit
        ? (params.billing?.installments ?? []).map((c, idx) => ({
            label: `Cuota${String(idx + 1).padStart(3, "0")}`,
            amount: roundMoney(c.amount, 2),
            currency: "PEN",
            dueDate: new Date(`${String(c.dueDate).slice(0, 10)}T12:00:00-05:00`),
          }))
        : [];
      if (isCredit && installments.length === 0) {
        return { ok: false, error: "Factura al crédito exige al menos 1 cuota." };
      }

      const fd = buildDemoSimulatedSignedDoc({
        company: state.fiscalCompany,
        docType: receiptMode,
        series: seriesRow.series,
        correlative,
        issueDate: new Date(),
        paymentTermsType: isCredit ? "Credito" : "Contado",
        pendingAmount: isCredit
          ? roundMoney(installments.reduce((s, c) => s + c.amount, 0), 2)
          : 0,
        installments,
        customer: {
          docType: val.resolvedDocType,
          docNumber: val.resolvedDocNumber,
          name: customerObj.name,
          address: customerObj.address,
        },
        items: sunatItems,
        globalDiscount: cleanDiscount,
        saleId,
        saleRef: {
          id: saleId,
          code: saleCode,
          status: "COMPLETED",
          paymentMethod: params.paymentMethod,
        },
        userName: `Demo (${state.role})`,
      });
      fiscalDocs.push(fd);
      nextAllFiscal.unshift(fd);
    }

    const sale: DemoSale = {
      id: saleId,
      code: saleCode,
      customerId: customerObj.id,
      customerName: customerObj.name,
      customerDoc: customerObj.document,
      paymentMethod: params.paymentMethod,
      subtotal,
      discount: cleanDiscount,
      total,
      totalCost,
      amountPaid,
      changeAmount,
      status: "COMPLETED",
      notes: params.notes || null,
      cancelReason: null,
      cancelledAt: null,
      createdAt: new Date().toISOString(),
      user: { id: "demo-user", name: `Demo (${state.role})`, role: state.role },
      fiscalDocuments: fiscalDocs,
      items: saleItems,
    };

    updateState((prev) => ({
      ...prev,
      customers: nextCustomers,
      stocks: nextStocks,
      movements: nextMovements,
      billingSeries: nextSeries,
      fiscalDocuments: nextAllFiscal,
      sales: [sale, ...prev.sales],
    }));

    return { ok: true, sale };
  }

  function cancelSale(saleId: string, reason: string) {
    const sale = state.sales.find((s) => s.id === saleId);
    if (!sale || sale.status !== "COMPLETED") {
      return { ok: false, error: "Venta no disponible para anular." };
    }
    const activeDoc = state.fiscalDocuments.find(
      (d) =>
        d.saleId === saleId &&
        (d.sunatStatus === "ACCEPTED" || d.sunatStatus === "OBSERVED")
    );
    if (activeDoc) {
      return {
        ok: false,
        error:
          "Esta venta tiene comprobante aceptado por SUNAT. Usa Nota de Crédito (07) en Facturación.",
      };
    }

    let cancelledSale: DemoSale | undefined;
    updateState((prev) => {
      const nextStocks = [...prev.stocks];
      const nextMovements = [...prev.movements];
      for (const it of sale.items) {
        const prod = prev.products.find((p) => p.id === it.productId);
        for (const al of it.allocations ?? []) {
          const idx = nextStocks.findIndex(
            (st) => st.batchId === al.batch.id && st.slotId === al.slot.id
          );
          if (idx >= 0) {
            nextStocks[idx] = {
              ...nextStocks[idx],
              quantityBase: nextStocks[idx].quantityBase + al.quantityBase,
            };
          } else {
            nextStocks.push({
              id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              batchId: al.batch.id,
              slotId: al.slot.id,
              quantityBase: al.quantityBase,
            });
          }
          nextMovements.unshift({
            id: `mv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: "ENTRY",
            productId: it.productId,
            batchId: al.batch.id,
            toSlotId: al.slot.id,
            unitUsed: prod?.baseUnitName ?? "Unidad",
            quantityInput: al.quantityBase,
            quantityBase: al.quantityBase,
            reason: `Anulación venta ${sale.code}: ${reason}`,
            referenceCode: sale.code,
            userName: `Demo (${prev.role})`,
            createdAt: new Date().toISOString(),
          });
        }
      }

      const nextSales = prev.sales.map((s) => {
        if (s.id !== saleId) return s;
        cancelledSale = {
          ...s,
          status: "CANCELLED",
          cancelReason: reason,
          cancelledAt: new Date().toISOString(),
        };
        return cancelledSale;
      });
      return { ...prev, stocks: nextStocks, movements: nextMovements, sales: nextSales };
    });

    return { ok: true, sale: cancelledSale };
  }

  function convertSaleToFiscal(params: {
    saleId: string;
    docType: "01" | "03";
    customerDocType?: string;
    customerDocNumber?: string | null;
    customerName?: string;
    customerAddress?: string | null;
    paymentTermsType?: "Contado" | "Credito";
    installments?: { amount: number; dueDate: string }[];
  }) {
    const sale = state.sales.find((s) => s.id === params.saleId);
    if (!sale || sale.status !== "COMPLETED") {
      return { ok: false, error: "Venta no válida para facturar." };
    }
    const existing = state.fiscalDocuments.find(
      (d) =>
        d.saleId === sale.id &&
        (d.docType === "01" || d.docType === "03") &&
        d.sunatStatus !== "VOIDED" &&
        d.sunatStatus !== "REJECTED"
    );
    if (existing) {
      return { ok: false, error: `Ya tiene el comprobante ${existing.fullNumber}.` };
    }

    const name = params.customerName?.trim() || sale.customerName;
    const docNum =
      params.customerDocNumber !== undefined
        ? params.customerDocNumber?.trim() || null
        : sale.customerDoc;
    const val = validateCustomerForFiscalDoc({
      fiscalDocType: params.docType,
      customerDocType: params.customerDocType,
      customerDocNumber: docNum,
      customerName: name,
      totalAmount: sale.total,
    });
    if (!val.ok) return { ok: false, error: val.error };

    const seriesIdx = state.billingSeries.findIndex(
      (s) => s.active && s.docType === params.docType
    );
    if (seriesIdx < 0) return { ok: false, error: "Serie activa no encontrada." };

    const seriesRow = state.billingSeries[seriesIdx];
    const correlative = seriesRow.nextCorrelative;
    const isCredit =
      params.docType === "01" && params.paymentTermsType === "Credito";
    const installments = isCredit
      ? (params.installments ?? []).map((c, idx) => ({
          label: `Cuota${String(idx + 1).padStart(3, "0")}`,
          amount: roundMoney(c.amount, 2),
          currency: "PEN",
          dueDate: new Date(`${String(c.dueDate).slice(0, 10)}T12:00:00-05:00`),
        }))
      : [];

    const sunatItems: SunatTaxInputItem[] = sale.items.map((it) => {
      const prod = state.products.find((p) => p.id === it.productId);
      const u = prod?.units.find((x) => x.unitName === it.unitName);
      return {
        productId: it.productId,
        sku: it.product.sku,
        description: it.product.name,
        unitCode: inferSunatUnitCode(it.unitName, u?.sunatUnitCode),
        unitLabel: it.unitName,
        quantity: it.quantityInput,
        unitSalePrice: it.unitSalePrice,
        lineGrossTotal: it.lineSubtotal,
        igvType: prod?.igvType ?? "10",
      };
    });

    const fd = buildDemoSimulatedSignedDoc({
      company: state.fiscalCompany,
      docType: params.docType,
      series: seriesRow.series,
      correlative,
      issueDate: new Date(),
      paymentTermsType: isCredit ? "Credito" : "Contado",
      pendingAmount: isCredit
        ? roundMoney(installments.reduce((s, c) => s + c.amount, 0), 2)
        : 0,
      installments,
      customer: {
        docType: val.resolvedDocType,
        docNumber: val.resolvedDocNumber,
        name,
        address: params.customerAddress?.trim() || null,
      },
      items: sunatItems,
      globalDiscount: sale.discount,
      saleId: sale.id,
      saleRef: {
        id: sale.id,
        code: sale.code,
        status: sale.status,
        paymentMethod: sale.paymentMethod,
      },
      userName: `Demo (${state.role})`,
    });

    updateState((prev) => ({
      ...prev,
      billingSeries: prev.billingSeries.map((s, idx) =>
        idx === seriesIdx ? { ...s, nextCorrelative: correlative + 1 } : s
      ),
      fiscalDocuments: [fd, ...prev.fiscalDocuments],
      sales: prev.sales.map((s) =>
        s.id === sale.id
          ? {
              ...s,
              customerName: name,
              customerDoc: docNum,
              fiscalDocuments: [fd],
            }
          : s
      ),
    }));

    return { ok: true, fiscalDocument: fd };
  }

  function issueDemoCreditNote(params: {
    relatedDocumentId: string;
    creditNoteCode: string;
    creditNoteReason?: string | null;
    restockInventory: boolean;
  }) {
    const related = state.fiscalDocuments.find(
      (d) => d.id === params.relatedDocumentId
    );
    if (!related || (related.docType !== "01" && related.docType !== "03")) {
      return { ok: false, error: "Comprobante inválido para Nota de Crédito." };
    }
    const prefix = related.docType === "01" ? "FC" : "BC";
    const seriesIdx = state.billingSeries.findIndex(
      (s) => s.active && s.docType === "07" && s.series.startsWith(prefix)
    );
    if (seriesIdx < 0) return { ok: false, error: "Serie de NC no encontrada." };

    const seriesRow = state.billingSeries[seriesIdx];
    const correlative = seriesRow.nextCorrelative;
    const reasonEntry = SUNAT_CREDIT_NOTE_REASONS.find(
      (r) => r.code === params.creditNoteCode
    );
    const reasonText =
      params.creditNoteReason?.trim() || reasonEntry?.label || "Anulación";

    const ncItems: SunatTaxInputItem[] = (related.items ?? []).map((it) => ({
      productId: null,
      sku: it.sku,
      description: it.description,
      unitCode: it.unitCode,
      unitLabel: it.unitLabel,
      quantity: it.quantity,
      unitSalePrice: it.precioUnitario,
      lineGrossTotal: it.lineTotal,
      igvType: it.igvType ?? "10",
    }));

    const ncDoc = buildDemoSimulatedSignedDoc({
      company: state.fiscalCompany,
      docType: "07",
      series: seriesRow.series,
      correlative,
      issueDate: new Date(),
      paymentTermsType: "Contado",
      pendingAmount: 0,
      installments: [],
      customer: {
        docType: related.customerDocType,
        docNumber: related.customerDocNumber,
        name: related.customerName,
        address: related.customerAddress ?? null,
      },
      items: ncItems,
      globalDiscount: 0,
      relatedDoc: {
        id: related.id,
        docType: related.docType,
        fullNumber: related.fullNumber,
        reasonCode: params.creditNoteCode,
        reasonDescription: reasonText,
      },
      saleId: related.saleId ?? null,
      saleRef: related.sale ?? null,
      userName: `Demo (${state.role})`,
    });

    updateState((prev) => {
      const nextStocks = [...prev.stocks];
      const nextMovements = [...prev.movements];
      let nextSales = [...prev.sales];

      if (params.restockInventory && related.saleId) {
        const targetSale = prev.sales.find((s) => s.id === related.saleId);
        if (targetSale && targetSale.status === "COMPLETED") {
          for (const it of targetSale.items) {
            const prod = prev.products.find((p) => p.id === it.productId);
            for (const al of it.allocations ?? []) {
              const sIdx = nextStocks.findIndex(
                (st) => st.batchId === al.batch.id && st.slotId === al.slot.id
              );
              if (sIdx >= 0) {
                nextStocks[sIdx] = {
                  ...nextStocks[sIdx],
                  quantityBase: nextStocks[sIdx].quantityBase + al.quantityBase,
                };
              } else {
                nextStocks.push({
                  id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  batchId: al.batch.id,
                  slotId: al.slot.id,
                  quantityBase: al.quantityBase,
                });
              }
              nextMovements.unshift({
                id: `mv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                type: "ENTRY",
                productId: it.productId,
                batchId: al.batch.id,
                toSlotId: al.slot.id,
                unitUsed: prod?.baseUnitName ?? "Unidad",
                quantityInput: al.quantityBase,
                quantityBase: al.quantityBase,
                reason: `Devolución Nota de Crédito ${ncDoc.fullNumber}`,
                referenceCode: ncDoc.fullNumber,
                userName: `Demo (${prev.role})`,
                createdAt: new Date().toISOString(),
              });
            }
          }
          nextSales = nextSales.map((s) =>
            s.id === targetSale.id
              ? {
                  ...s,
                  status: "CANCELLED",
                  cancelReason: `Nota de Crédito ${ncDoc.fullNumber}: ${reasonText}`,
                  cancelledAt: new Date().toISOString(),
                }
              : s
          );
        }
      }

      return {
        ...prev,
        stocks: nextStocks,
        movements: nextMovements,
        sales: nextSales,
        billingSeries: prev.billingSeries.map((s, idx) =>
          idx === seriesIdx ? { ...s, nextCorrelative: correlative + 1 } : s
        ),
        fiscalDocuments: [ncDoc, ...prev.fiscalDocuments],
      };
    });

    return { ok: true, fiscalDocument: ncDoc };
  }

  function voidDemoFiscalDoc(params: { documentId: string; reason: string }) {
    const doc = state.fiscalDocuments.find((d) => d.id === params.documentId);
    if (!doc) return { ok: false, error: "Comprobante no encontrado." };
    if (doc.docType === "03") {
      return {
        ok: false,
        error: "Para Boletas (03), emite una Nota de Crédito (07).",
      };
    }
    const ticket = `${Date.now()}`;
    const updated: DemoFiscalDocument = {
      ...doc,
      sunatStatus: "VOIDED",
      ticket,
      sunatMessage: `Comunicación de Baja (RA) aceptada en demo · Ticket ${ticket}: ${params.reason}`,
    };
    updateState((prev) => ({
      ...prev,
      fiscalDocuments: prev.fiscalDocuments.map((d) =>
        d.id === doc.id ? updated : d
      ),
      sales: prev.sales.map((s) =>
        s.id === doc.saleId
          ? {
              ...s,
              fiscalDocuments: s.fiscalDocuments?.map((fd) =>
                fd.id === doc.id ? updated : fd
              ),
            }
          : s
      ),
    }));
    return { ok: true, fiscalDocument: updated };
  }

  function updateDemoFiscalSettings(company: DemoFiscalCompany) {
    if (!isValidSunatRuc(company.ruc)) {
      return {
        ok: false,
        error: "El RUC del emisor debe tener 11 dígitos válidos (Módulo 11).",
      };
    }
    updateState((prev) => ({ ...prev, fiscalCompany: company }));
    return { ok: true };
  }

  function updateDemoSeries(id: string, patch: Partial<DemoBillingSeries>) {
    updateState((prev) => ({
      ...prev,
      billingSeries: prev.billingSeries.map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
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
        registerCustomer,
        updateCustomerFiscal,
        recordSale,
        cancelSale,
        convertSaleToFiscal,
        issueDemoCreditNote,
        voidDemoFiscalDoc,
        updateDemoFiscalSettings,
        updateDemoSeries,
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
