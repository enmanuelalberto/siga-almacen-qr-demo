"use client";

import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { findAllSlots } from "@/lib/demo-store";
import { formatCalendarDatePe, formatMultiUnit } from "@/lib/fefo";
import { roundMoney } from "@/lib/pricing";

export default function DemoReportsPage() {
  const { state } = useDemo();
  const allSlots = findAllSlots(state);

  async function exportInv(fmt: "xlsx" | "pdf") {
    const rows = state.stocks.map((st) => {
      const b = state.batches.find((x) => x.id === st.batchId);
      const p = state.products.find((x) => x.id === b?.productId);
      const sl = allSlots.find((x) => x.id === st.slotId);
      return {
        SKU: p?.sku ?? "",
        Producto: p?.name ?? "",
        Lote: b?.batchNumber ?? "",
        Vencimiento: b?.expirationDate ? formatCalendarDatePe(b.expirationDate) : "-",
        Ubicacion: `${sl?.warehouseName ?? ""} · ${sl?.displayLabel ?? ""}`,
        Cantidad: p ? formatMultiUnit(st.quantityBase, p.units, p.baseUnitName) : st.quantityBase,
        PrecioVenta: p ? roundMoney(p.salePrice ?? 0, 4) : 0,
        ValorVenta: p ? roundMoney(st.quantityBase * (p.salePrice ?? 0), 2) : 0,
      };
    });

    if (fmt === "xlsx") {
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Inventario");
      XLSX.writeFile(wb, "demo_inventario.xlsx");
    } else {
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF({ orientation: "landscape" });
      doc.text("SIGA-QR Demo — Inventario Valorizado por Ubicación y Lote", 14, 14);
      autoTable(doc, {
        startY: 20,
        head: [["SKU", "Producto", "Lote", "Vencimiento", "Ubicación", "Cantidad", "P. Venta", "Valor S/"]],
        body: rows.map((r) => Object.values(r).map(String)),
      });
      doc.save("demo_inventario.pdf");
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl md:text-2xl font-bold text-slate-900 flex items-center gap-2">
        <FileSpreadsheet className="w-6 h-6 text-teal-600" />
        Reportes Excel / PDF
      </h1>
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 max-w-xl">
        <h2 className="font-bold text-slate-900">
          Inventario por Ubicación y Lote
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportInv("xlsx")}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Exportar Excel (.xlsx)
          </button>
          <button
            onClick={() => exportInv("pdf")}
            className="px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <FileText className="w-4 h-4" /> Exportar PDF
          </button>
        </div>
      </div>
    </div>
  );
}
