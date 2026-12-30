"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FileCheck,
  MapPin,
  PackageCheck,
  PackageMinus,
  Pill,
  QrCode,
  ShoppingCart,
  ReceiptText,
} from "lucide-react";
import { formatPEN } from "@/lib/pricing";
import { useDemo } from "@/components/DemoProvider";
import {
  findAllSlots,
  isDemoBatchExpired,
} from "@/lib/demo-store";
import {
  formatMultiUnit,
  getDaysToExpiry,
  getExpiryStatus,
} from "@/lib/fefo";

const MOVEMENT_LABELS: Record<string, string> = {
  ENTRY: "Ingreso",
  EXIT: "Salida FEFO",
  RELOCATION: "Reubicación",
  WRITE_OFF: "Baja Vencido",
};

export default function DemoDashboardPage() {
  const { state } = useDemo();
  const allSlots = findAllSlots(state);
  const occupiedSlotIds = new Set(state.stocks.map((s) => s.slotId));

  const lowStockAlerts = state.products
    .map((p) => {
      const batchIds = new Set(
        state.batches.filter((b) => b.productId === p.id).map((b) => b.id)
      );
      const totalBase = state.stocks
        .filter((s) => batchIds.has(s.batchId))
        .reduce((sum, s) => sum + s.quantityBase, 0);
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        totalBase,
        minStockBase: p.minStockBase,
        formattedStock: formatMultiUnit(totalBase, p.units, p.baseUnitName),
        baseUnitName: p.baseUnitName,
      };
    })
    .filter((p) => p.totalBase <= p.minStockBase);

  const expiryAlerts = state.stocks
    .map((st) => {
      const batch = state.batches.find((b) => b.id === st.batchId);
      const product = state.products.find((p) => p.id === batch?.productId);
      const slot = allSlots.find((sl) => sl.id === st.slotId);
      if (!batch || !product || !slot) return null;
      const status = isDemoBatchExpired(batch)
        ? "EXPIRED"
        : getExpiryStatus(batch.expirationDate, 60, 30);
      return {
        stockId: st.id,
        batchNumber: batch.batchNumber,
        daysLeft: getDaysToExpiry(batch.expirationDate),
        status,
        productName: product.name,
        slotLabel: slot.displayLabel,
        formattedQty: formatMultiUnit(
          st.quantityBase,
          product.units,
          product.baseUnitName
        ),
      };
    })
    .filter((x): x is NonNullable<typeof x> =>
      Boolean(x && (x.status === "EXPIRED" || x.status === "URGENT" || x.status === "SOON"))
    )
    .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));

  const pendingRequests = state.requests.filter((r) => r.status === "PENDING").length;
  const expiredCount = expiryAlerts.filter((e) => e.status === "EXPIRED").length;
  const expiringSoonCount = expiryAlerts.filter((e) => e.status !== "EXPIRED").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">
            Panel de Control del Almacén
          </h1>
          <p className="text-sm text-slate-500">
            Control por Piso, Estante, Bandeja, Puesto, Lotes, Ventas POS y Facturación SUNAT
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/sales/"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm"
          >
            <ShoppingCart className="w-4 h-4" />
            Vender (POS · {formatPEN(state.sales.filter((s) => s.status === "COMPLETED").reduce((a, b) => a + b.total, 0))})
          </Link>
          <Link
            href="/billing/"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm shadow-sm"
          >
            <ReceiptText className="w-4 h-4 text-teal-600" />
            SUNAT ({state.fiscalDocuments.length})
          </Link>
          <Link
            href="/scan/"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow-sm"
          >
            <QrCode className="w-4 h-4" />
            Escáner QR / Barras
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 md:gap-4">
        <Link
          href="/products/"
          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-teal-300 transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Productos</span>
            <Pill className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {state.products.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {state.movements.length} movimientos
          </div>
        </Link>

        <Link
          href="/locations/"
          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-teal-300 transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Puestos (Ocup./Tot.)</span>
            <MapPin className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {occupiedSlotIds.size}/{allSlots.length}
          </div>
          <div className="text-xs text-emerald-700 mt-1 font-medium">
            {Math.max(0, allSlots.length - occupiedSlotIds.size)} disponibles
          </div>
        </Link>

        <Link
          href="/requests/"
          className="bg-white rounded-2xl border border-blue-200 p-4 shadow-sm hover:bg-blue-50/40 transition"
        >
          <div className="flex items-center justify-between text-blue-700 text-xs font-semibold">
            <span>Solicitudes</span>
            <FileCheck className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-blue-800 mt-1">
            {pendingRequests}
          </div>
          <div className="text-xs text-blue-700 mt-1">Pendientes de aprobar</div>
        </Link>

        <Link
          href="/expired/"
          className="bg-white rounded-2xl border border-red-200 p-4 shadow-sm hover:bg-red-50/40 transition"
        >
          <div className="flex items-center justify-between text-red-600 text-xs font-semibold">
            <span>Vencidos / Próx.</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-red-700 mt-1">
            {expiredCount}{" "}
            <span className="text-sm font-semibold text-amber-700">
              / {expiringSoonCount}
            </span>
          </div>
          <div className="text-xs text-red-600 mt-1">Bloqueados / FEFO</div>
        </Link>

        <Link
          href="/products/"
          className="col-span-2 lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-orange-300 transition"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Stock Mínimo</span>
            <PackageMinus className="w-4 h-4 text-orange-600" />
          </div>
          <div className="text-2xl font-bold text-orange-700 mt-1">
            {lowStockAlerts.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Por reponer</div>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-slate-800 flex items-center gap-2 text-sm md:text-base">
              <Clock className="w-4 h-4 text-amber-600" />
              Alertas de Vencimiento (FEFO)
            </h2>
            <Link
              href="/expired/"
              className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
            >
              Gestionar <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2.5">
            {expiryAlerts.map((item) => (
              <div
                key={item.stockId}
                className={`p-3 rounded-xl border text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  item.status === "EXPIRED"
                    ? "bg-red-50 border-red-200"
                    : "bg-amber-50 border-amber-200"
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">
                    {item.productName}
                  </div>
                  <div className="text-xs text-slate-600">
                    Lote: {item.batchNumber} · {item.slotLabel}
                  </div>
                </div>
                <div className="sm:text-right shrink-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      item.status === "EXPIRED"
                        ? "bg-red-600 text-white"
                        : "bg-amber-600 text-white"
                    }`}
                  >
                    {item.daysLeft !== null && item.daysLeft < 0
                      ? `Vencido hace ${Math.abs(item.daysLeft)}d`
                      : `Vence en ${item.daysLeft}d`}
                  </span>
                  <div className="text-xs font-medium text-slate-700 mt-1">
                    {item.formattedQty}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-slate-800 flex items-center gap-2 text-sm md:text-base">
              <PackageCheck className="w-4 h-4 text-orange-600" />
              Stock Mínimo y Últimos Movimientos
            </h2>
            <Link
              href="/kardex/"
              className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
            >
              Ver historial <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="space-y-2">
            {state.movements.slice(0, 6).map((m) => {
              const prod = state.products.find((p) => p.id === m.productId);
              const batch = state.batches.find((b) => b.id === m.batchId);
              return (
                <div
                  key={m.id}
                  className="p-2.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-bold mr-2">
                      {MOVEMENT_LABELS[m.type] || m.type}
                    </span>
                    <strong className="text-slate-900">{prod?.name}</strong>{" "}
                    <span className="text-slate-500">({batch?.batchNumber})</span>
                  </div>
                  <span className="font-bold text-slate-800">
                    {m.quantityInput} {m.unitUsed}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
