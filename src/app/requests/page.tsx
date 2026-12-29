"use client";

import { useState } from "react";
import { Check, FileCheck, FileText, Plus, Truck, X } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { DemoRequest, findAllSlots, isDemoBatchExpired, sortBatchesFefo } from "@/lib/demo-store";

export default function DemoRequestsPage() {
  const { state, updateState } = useDemo();
  const allSlots = findAllSlots(state);

  const [officeName, setOfficeName] = useState("Área de Tópico / Enfermería");
  const [productId, setProductId] = useState(state.products[0]?.id ?? "");
  const [qty, setQty] = useState(2);
  const canManage =
    state.role === "ADMIN" || state.role === "WAREHOUSE_MANAGER";
  const canDispatch = canManage || state.role === "OPERATOR";
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  function createReq(e: React.FormEvent) {
    e.preventDefault();
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;
    const unit = prod.units.find((u) => u.isDefaultExit) ?? prod.units[0];
    const req: DemoRequest = {
      id: `rq-${Date.now()}`,
      code: `SOL-${Date.now().toString().slice(-4)}`,
      officeName,
      requestedBy: `Demo (${state.role})`,
      status: "PENDING",
      productId: prod.id,
      unitName: unit.unitName,
      quantityRequested: qty,
      quantityBase: qty * unit.factorToBase,
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({ ...prev, requests: [req, ...prev.requests] }));
    setMsg(`Solicitud ${req.code} registrada.`);
  }

  function processRequest(req: DemoRequest, action: "APPROVE" | "REJECT" | "DISPATCH") {
    setError("");
    setMsg("");
    if (action === "APPROVE" || action === "REJECT") {
      updateState((prev) => ({
        ...prev,
        requests: prev.requests.map((r) =>
          r.id === req.id
            ? {
                ...r,
                status: action === "APPROVE" ? "APPROVED" : "REJECTED",
                approvedBy: `Demo (${prev.role})`,
              }
            : r
        ),
      }));
      setMsg(action === "APPROVE" ? "Solicitud aprobada." : "Solicitud rechazada.");
      return;
    }

    // DISPATCH FEFO
    const prodBatches = sortBatchesFefo(
      state.batches.filter((b) => b.productId === req.productId && !isDemoBatchExpired(b))
    );
    let chosenStock: { stockId: string; batchNumber: string; batchId: string; slotId: string; slotLabel: string } | null = null;
    for (const b of prodBatches) {
      const st = state.stocks.find((s) => s.batchId === b.id && s.quantityBase >= req.quantityBase);
      if (st) {
        const sl = allSlots.find((x) => x.id === st.slotId);
        chosenStock = {
          stockId: st.id,
          batchNumber: b.batchNumber,
          batchId: b.id,
          slotId: st.slotId,
          slotLabel: sl?.displayLabel ?? "",
        };
        break;
      }
    }

    if (!chosenStock) {
      setError("Stock vigente insuficiente en un solo lote/puesto para despachar.");
      return;
    }

    const pecosaCode = `PEC-${Date.now().toString().slice(-5)}`;
    const prod = state.products.find((p) => p.id === req.productId)!;

    updateState((prev) => ({
      ...prev,
      stocks: prev.stocks
        .map((s) =>
          s.id === chosenStock!.stockId
            ? { ...s, quantityBase: s.quantityBase - req.quantityBase }
            : s
        )
        .filter((s) => s.quantityBase > 0),
      movements: [
        {
          id: `mv-${Date.now()}`,
          type: "EXIT",
          productId: req.productId,
          batchId: chosenStock!.batchId,
          fromSlotId: chosenStock!.slotId,
          unitUsed: req.unitName,
          quantityInput: req.quantityRequested,
          quantityBase: req.quantityBase,
          reason: `Despacho PECOSA ${pecosaCode} a ${req.officeName}`,
          referenceCode: pecosaCode,
          userName: `Demo (${prev.role})`,
          createdAt: new Date().toISOString(),
        },
        ...prev.movements,
      ],
      requests: prev.requests.map((r) =>
        r.id === req.id
          ? {
              ...r,
              status: "DISPATCHED",
              pecosaCode,
              batchNumber: chosenStock!.batchNumber,
              slotLabel: chosenStock!.slotLabel,
            }
          : r
      ),
    }));
    setMsg(`Despachado con FEFO (${prod.name}) · ${pecosaCode}`);
  }

  async function downloadPecosaPdf(r: DemoRequest) {
    const prod = state.products.find((p) => p.id === r.productId);
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text("COMPROBANTE DE SALIDA (PECOSA - DEMO)", 14, 18);
    doc.setFontSize(10);
    doc.text(`N° PECOSA: ${r.pecosaCode || r.code}`, 14, 26);
    doc.text(`Oficina: ${r.officeName}`, 14, 32);
    autoTable(doc, {
      startY: 40,
      head: [["Producto", "Cantidad", "Lote FEFO", "Ubicación"]],
      body: [[prod?.name ?? "", `${r.quantityRequested} ${r.unitName}`, r.batchNumber ?? "-", r.slotLabel ?? "-"]],
    });
    doc.save(`${r.pecosaCode || r.code}.pdf`);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-slate-900 flex items-center gap-2">
          <FileCheck className="w-6 h-6 text-teal-600" />
          Solicitudes de Oficinas y PECOSA PDF
        </h1>
      </div>

      {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}
      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{msg}</div>}

      <form onSubmit={createReq} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <select
          value={officeName}
          onChange={(e) => setOfficeName(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="Área de Tópico / Enfermería">Área de Tópico / Enfermería</option>
          <option value="Farmacia Consulta Externa">Farmacia Consulta Externa</option>
        </select>
        <select
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          {state.products.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          value={qty}
          onChange={(e) => setQty(Number(e.target.value))}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
        />
        <button className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
          <Plus className="w-4 h-4" /> Solicitar
        </button>
      </form>

      <div className="space-y-3">
        {state.requests.map((r) => {
          const prod = state.products.find((p) => p.id === r.productId);
          return (
            <div
              key={r.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="font-bold text-sm">
                  <span className="font-mono text-teal-700 mr-2">{r.code}</span>
                  {r.pecosaCode && (
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 text-white mr-2">
                      {r.pecosaCode}
                    </span>
                  )}
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100">{r.status}</span>
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {r.officeName} · {prod?.name}: <strong>{r.quantityRequested} {r.unitName}</strong>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {r.status === "PENDING" && canManage && (
                  <>
                    <button
                      onClick={() => processRequest(r, "APPROVE")}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Aprobar
                    </button>
                    <button
                      onClick={() => processRequest(r, "REJECT")}
                      className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Rechazar
                    </button>
                  </>
                )}
                {r.status === "APPROVED" && canDispatch && (
                  <button
                    onClick={() => processRequest(r, "DISPATCH")}
                    className="px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5" /> Despachar FEFO + PECOSA
                  </button>
                )}
                {r.status === "DISPATCHED" && (
                  <button
                    onClick={() => downloadPecosaPdf(r)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" /> Descargar PECOSA PDF
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
