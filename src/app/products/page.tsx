"use client";

import { useState } from "react";
import { Barcode, MapPin, Pill, Plus, Search } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { findAllSlots } from "@/lib/demo-store";
import { formatMultiUnit } from "@/lib/fefo";

export default function DemoProductsPage() {
  const { state, updateState } = useDemo();
  const allSlots = findAllSlots(state);
  const [q, setQ] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState("");
  const [genericName, setGenericName] = useState("");
  const [laboratory, setLaboratory] = useState("");
  const [barcode, setBarcode] = useState("");
  const [baseUnitName, setBaseUnitName] = useState("Tableta");
  const [boxFactor, setBoxFactor] = useState(100);
  const [selSlotId, setSelSlotId] = useState("");
  const [initBatch, setInitBatch] = useState("");
  const [initExp, setInitExp] = useState("");
  const [initQty, setInitQty] = useState(1);

  const filtered = state.products.filter((p) => {
    if (!q.trim()) return true;
    const s = q.toLowerCase();
    return (
      p.name.toLowerCase().includes(s) ||
      p.genericName.toLowerCase().includes(s) ||
      p.barcode.toLowerCase().includes(s) ||
      p.sku.toLowerCase().includes(s)
    );
  });

  function createProduct(e: React.FormEvent) {
    e.preventDefault();
    const id = `pr-${Date.now()}`;
    const sku = `MED-${state.products.length + 10}`;
    const units = [
      ...(boxFactor > 1
        ? [{ unitName: "Caja", factorToBase: boxFactor, isDefaultEntry: true }]
        : []),
      { unitName: baseUnitName || "Unidad", factorToBase: 1, isDefaultExit: true },
    ];

    const newProd = {
      id,
      sku,
      barcode: barcode || `7750000${Date.now().toString().slice(-6)}`,
      qrCode: `PRD-${sku}`,
      name,
      genericName,
      laboratory,
      category: "Medicamento",
      baseUnitName: baseUnitName || "Unidad",
      minStockBase: 20,
      requiresColdChain: false,
      requiresPrescription: false,
      units,
    };

    updateState((prev) => {
      const nextBatches = [...prev.batches];
      const nextStocks = [...prev.stocks];
      const nextMovements = [...prev.movements];

      if (selSlotId && initBatch.trim() && initQty > 0) {
        const bId = `bt-${Date.now()}`;
        const qtyBase = initQty * (boxFactor > 1 ? boxFactor : 1);
        nextBatches.push({
          id: bId,
          productId: id,
          batchNumber: initBatch.trim().toUpperCase(),
          expirationDate: initExp || null,
          status: "ACTIVE",
        });
        nextStocks.push({
          id: `st-${Date.now()}`,
          batchId: bId,
          slotId: selSlotId,
          quantityBase: qtyBase,
        });
        nextMovements.unshift({
          id: `mv-${Date.now()}`,
          type: "ENTRY",
          productId: id,
          batchId: bId,
          toSlotId: selSlotId,
          unitUsed: boxFactor > 1 ? "Caja" : baseUnitName,
          quantityInput: initQty,
          quantityBase: qtyBase,
          reason: "Registro inicial desde catálogo (Demo)",
          userName: `Demo (${prev.role})`,
          createdAt: new Date().toISOString(),
        });
      }

      return {
        ...prev,
        products: [newProd, ...prev.products],
        batches: nextBatches,
        stocks: nextStocks,
        movements: nextMovements,
      };
    });

    setName("");
    setGenericName("");
    setLaboratory("");
    setBarcode("");
    setSelSlotId("");
    setInitBatch("");
    setShowCreate(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">
            Catálogo de Productos y Lotes
          </h1>
          <p className="text-sm text-slate-500">
            Consulta existencias por lote y ubicación exacta Estante → Bandeja → Puesto
          </p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="px-4 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Nuevo Producto
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar medicamento, principio activo, SKU o código de barras..."
          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
        />
      </div>

      {showCreate && (
        <form
          onSubmit={createProduct}
          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
        >
          <h2 className="font-bold text-sm">Registrar Producto (Demo)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input
              required
              placeholder="Nombre (ej. Azitromicina 500mg)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              placeholder="Principio activo"
              value={genericName}
              onChange={(e) => setGenericName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              placeholder="Laboratorio"
              value={laboratory}
              onChange={(e) => setLaboratory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              placeholder="Código de barras"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <input
              value={baseUnitName}
              onChange={(e) => setBaseUnitName(e.target.value)}
              placeholder="Unidad base"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="number"
              min={1}
              value={boxFactor}
              onChange={(e) => setBoxFactor(Number(e.target.value))}
              placeholder="Unidades/Caja"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <select
              value={selSlotId}
              onChange={(e) => setSelSlotId(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">-- Ubicación inicial (opcional) --</option>
              {allSlots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.warehouseName} ({s.floor}) · {s.displayLabel}
                </option>
              ))}
            </select>
          </div>
          {selSlotId && (
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                placeholder="Lote (ej. LOT-01)"
                value={initBatch}
                onChange={(e) => setInitBatch(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="date"
                value={initExp}
                onChange={(e) => setInitExp(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="number"
                min={1}
                value={initQty}
                onChange={(e) => setInitQty(Number(e.target.value))}
                placeholder="Cajas"
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
          )}
          <button className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer">
            Guardar Producto
          </button>
        </form>
      )}

      <div className="space-y-3">
        {filtered.map((p) => {
          const prodBatches = state.batches.filter((b) => b.productId === p.id);
          const totalBase = prodBatches.reduce(
            (sum, b) =>
              sum +
              state.stocks
                .filter((s) => s.batchId === b.id)
                .reduce((a, x) => a + x.quantityBase, 0),
            0
          );
          return (
            <div
              key={p.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-2">
                    <Pill className="w-4 h-4 text-teal-600" />
                    {p.name}
                  </div>
                  <div className="text-xs text-slate-500 flex flex-wrap gap-3 mt-0.5">
                    <span>Genérico: {p.genericName}</span>
                    <span>Lab: {p.laboratory}</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Barcode className="w-3.5 h-3.5" /> {p.barcode}
                    </span>
                  </div>
                </div>
                <div className="font-bold text-sm text-teal-800">
                  {formatMultiUnit(totalBase, p.units, p.baseUnitName)}
                </div>
              </div>
              <div className="space-y-1 pt-2 border-t border-slate-100">
                {prodBatches.map((b) =>
                  state.stocks
                    .filter((s) => s.batchId === b.id)
                    .map((st) => {
                      const sl = allSlots.find((x) => x.id === st.slotId);
                      return (
                        <div
                          key={st.id}
                          className="text-xs flex flex-wrap justify-between text-slate-700"
                        >
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-teal-600" />
                            {sl?.warehouseName} ({sl?.floor}) · {sl?.displayLabel} · Lote{" "}
                            <strong>{b.batchNumber}</strong>
                          </span>
                          <span className="font-semibold">
                            {formatMultiUnit(st.quantityBase, p.units, p.baseUnitName)}
                          </span>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
