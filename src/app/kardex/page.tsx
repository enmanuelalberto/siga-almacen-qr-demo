"use client";

import { History } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { findAllSlots } from "@/lib/demo-store";

export default function DemoKardexPage() {
  const { state } = useDemo();
  const allSlots = findAllSlots(state);

  return (
    <div className="space-y-4">
      <h1 className="text-xl md:text-2xl font-bold text-slate-900 flex items-center gap-2">
        <History className="w-6 h-6 text-teal-600" />
        Historial de Movimientos
      </h1>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Fecha</th>
              <th className="p-3">Tipo</th>
              <th className="p-3">Producto / Lote</th>
              <th className="p-3">Ubicación</th>
              <th className="p-3">Cantidad</th>
              <th className="p-3">Motivo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.movements.map((m) => {
              const p = state.products.find((x) => x.id === m.productId);
              const b = state.batches.find((x) => x.id === m.batchId);
              const from = allSlots.find((x) => x.id === m.fromSlotId);
              const to = allSlots.find((x) => x.id === m.toSlotId);
              return (
                <tr key={m.id}>
                  <td className="p-3 text-xs text-slate-500">
                    {new Date(m.createdAt).toLocaleString("es-PE")}
                  </td>
                  <td className="p-3 text-xs font-bold">{m.type}</td>
                  <td className="p-3">
                    <div className="font-semibold">{p?.name}</div>
                    <div className="text-xs text-slate-500">{b?.batchNumber}</div>
                  </td>
                  <td className="p-3 text-xs text-slate-600">
                    {from && <div>De: {from.displayLabel}</div>}
                    {to && <div>A: {to.displayLabel}</div>}
                  </td>
                  <td className="p-3 font-bold">
                    {m.quantityInput} {m.unitUsed}
                  </td>
                  <td className="p-3 text-xs text-slate-600">{m.reason}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
