"use client";

import { useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { findAllSlots, isDemoBatchExpired } from "@/lib/demo-store";
import { formatMultiUnit, getDaysToExpiry } from "@/lib/fefo";

export default function DemoExpiredPage() {
  const { state, writeOffExpired } = useDemo();
  const canWriteOff =
    state.role === "ADMIN" || state.role === "WAREHOUSE_MANAGER";
  const allSlots = findAllSlots(state);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const items = state.stocks
    .map((st) => {
      const batch = state.batches.find((b) => b.id === st.batchId);
      const prod = state.products.find((p) => p.id === batch?.productId);
      const slot = allSlots.find((sl) => sl.id === st.slotId);
      if (!batch || !prod || !slot) return null;
      return {
        st,
        batch,
        prod,
        slot,
        expired: isDemoBatchExpired(batch),
        daysLeft: getDaysToExpiry(batch.expirationDate),
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));

  return (
    <div className="space-y-4">
      <h1 className="text-xl md:text-2xl font-bold text-slate-900 flex items-center gap-2">
        <AlertTriangle className="w-6 h-6 text-red-600" />
        Vencimientos y Bajas
      </h1>
      {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}
      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{msg}</div>}
      <div className="space-y-2.5">
        {items.map((item) => (
          <div
            key={item.st.id}
            className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              item.expired ? "bg-red-50 border-red-200" : "bg-white border-slate-200"
            }`}
          >
            <div>
              <div className="font-bold text-sm">
                {item.prod.name}{" "}
                {item.expired && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px]">
                    VENCIDO · BLOQUEADO
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-600">
                Lote: {item.batch.batchNumber} · {item.slot.displayLabel} ·{" "}
                {formatMultiUnit(item.st.quantityBase, item.prod.units, item.prod.baseUnitName)}
              </div>
            </div>
            {item.expired && canWriteOff && (
              <button
                onClick={() => {
                  const res = writeOffExpired({
                    batchId: item.batch.id,
                    slotId: item.slot.id,
                    reason: "Baja por vencimiento (Demo)",
                  });
                  if (!res.ok) setError(res.error || "Error");
                  else setMsg(`Baja registrada para ${item.prod.name}.`);
                }}
                className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Dar de Baja (Admin/Jefe)
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
