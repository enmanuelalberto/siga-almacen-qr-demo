"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import CameraScanner from "@/components/CameraScanner";
import DemoSalesPos from "@/components/DemoSalesPos";
import { useDemo } from "@/components/DemoProvider";
import {
  findAllSlots,
  isDemoBatchExpired,
  sortBatchesFefo,
} from "@/lib/demo-store";
import { extractQrCode, formatCalendarDatePe, formatMultiUnit } from "@/lib/fefo";
import { parseScannedProductCode } from "@/lib/barcode";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  Camera,
  MapPin,
  Package,
  AlertTriangle,
  CheckCircle2,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";

interface BoxRow {
  batchNumber: string;
  expirationDate: string;
  unitName: string;
  quantityInput: number;
}

export default function DemoScanPage() {
  const { state, recordExit, recordMultiEntry, recordRelocation } = useDemo();
  const allSlots = findAllSlots(state);

  const [mode, setMode] = useState<"EXIT" | "SALE" | "ENTRY" | "RELOCATION">("EXIT");
  const [saleInitProductCode, setSaleInitProductCode] = useState<string | undefined>(undefined);
  const [saleInitSlotCode, setSaleInitSlotCode] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const flow = new URLSearchParams(window.location.search).get("flow");
    if (flow === "sale") setMode("SALE");
    else if (flow === "entry") {
      setMode("ENTRY");
      setScanFlow("SEQUENTIAL");
    }
  }, []);
  const [scanFlow, setScanFlow] = useState<"DIRECT" | "SEQUENTIAL">("DIRECT");
  const [seqRackId, setSeqRackId] = useState<string | null>(null);
  const [seqShelfId, setSeqShelfId] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [selectedRackOverviewId, setSelectedRackOverviewId] = useState<string | null>(null);
  const [selectedProductOverviewId, setSelectedProductOverviewId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Selected stock for EXIT / RELOCATION
  const [selectedStockId, setSelectedStockId] = useState<string | null>(null);
  const [exitQty, setExitQty] = useState(1);
  const [exitUnit, setExitUnit] = useState("");
  const [relocDestSlotId, setRelocDestSlotId] = useState("");
  const [showExitProductScanner, setShowExitProductScanner] = useState(false);

  // Entry state
  const [entryProdId, setEntryProdId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [boxes, setBoxes] = useState<BoxRow[]>([
    { batchNumber: "", expirationDate: "", unitName: "Caja", quantityInput: 1 },
  ]);

  const currentSlot = allSlots.find((s) => s.id === selectedSlotId) ?? null;
  const currentRackOverview = state.warehouses
    .flatMap((w) => w.racks)
    .find((r) => r.id === selectedRackOverviewId) ?? null;
  const currentProductOverview =
    state.products.find((p) => p.id === selectedProductOverviewId) ?? null;

  const contextStocks = (() => {
    let raw = state.stocks;
    if (currentSlot) {
      raw = raw.filter((s) => s.slotId === currentSlot.id);
    } else if (currentRackOverview) {
      const slotIds = new Set(
        currentRackOverview.shelves.flatMap((sh) => sh.slots.map((sl) => sl.id))
      );
      raw = raw.filter((s) => slotIds.has(s.slotId));
    } else if (currentProductOverview) {
      const batchIds = new Set(
        state.batches
          .filter((b) => b.productId === currentProductOverview.id)
          .map((b) => b.id)
      );
      raw = raw.filter((s) => batchIds.has(s.batchId));
    } else {
      return [];
    }

    return raw
      .map((st) => {
        const batch = state.batches.find((b) => b.id === st.batchId);
        const product = state.products.find((p) => p.id === batch?.productId);
        const slot = allSlots.find((sl) => sl.id === st.slotId);
        if (!batch || !product || !slot) return null;
        return {
          stock: st,
          batch,
          product,
          slot,
          expired: isDemoBatchExpired(batch),
          formatted: formatMultiUnit(st.quantityBase, product.units, product.baseUnitName),
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => sortBatchesFefo([a.batch, b.batch])[0].id === a.batch.id ? -1 : 1);
  })();

  const activeExitItem =
    contextStocks.find((x) => x.stock.id === selectedStockId) ??
    contextStocks.find((x) => !x.expired) ??
    null;

  const handleLocationScan = useCallback(
    (raw: string) => {
      setFeedback(null);
      const code = extractQrCode(raw);

      if (mode === "ENTRY" && scanFlow === "SEQUENTIAL") {
        if (!seqRackId) {
          const rack = state.warehouses
            .flatMap((w) => w.racks)
            .find((r) => r.qrCode === code || r.code === code);
          if (!rack) {
            setFeedback({ ok: false, text: `No se encontró el Estante "${code}".` });
            return;
          }
          setSeqRackId(rack.id);
          setFeedback({ ok: true, text: `Paso 1 OK: ${rack.name}. Escanea la Bandeja.` });
          return;
        }
        if (!seqShelfId) {
          const rack = state.warehouses
            .flatMap((w) => w.racks)
            .find((r) => r.id === seqRackId);
          const shelf = rack?.shelves.find((sh) => sh.qrCode === code || sh.code === code);
          if (!shelf) {
            setFeedback({ ok: false, text: `Bandeja "${code}" no pertenece a ${rack?.name}.` });
            return;
          }
          setSeqShelfId(shelf.id);
          setFeedback({ ok: true, text: `Paso 2 OK: ${shelf.name}. Escanea el Puesto.` });
          return;
        }
        const shelf = state.warehouses
          .flatMap((w) => w.racks)
          .flatMap((r) => r.shelves)
          .find((sh) => sh.id === seqShelfId);
        const slot = shelf?.slots.find((sl) => sl.qrCode === code || sl.code === code);
        if (!slot) {
          setFeedback({ ok: false, text: `Puesto "${code}" no pertenece a ${shelf?.name}.` });
          return;
        }
        setSelectedSlotId(slot.id);
        setSelectedRackOverviewId(null);
        setFeedback({ ok: true, text: `Ubicación verificada: ${slot.displayLabel}` });
        return;
      }

      // Direct Slot or Rack
      const slot = allSlots.find((s) => s.qrCode === code);
      if (slot) {
        setSelectedSlotId(slot.id);
        setSelectedRackOverviewId(null);
        setSelectedProductOverviewId(null);
        setSelectedStockId(null);
        return;
      }
      const rack = state.warehouses
        .flatMap((w) => w.racks)
        .find((r) => r.qrCode === code || r.code === code);
      if (rack && mode !== "ENTRY") {
        setSelectedRackOverviewId(rack.id);
        setSelectedSlotId(null);
        setSelectedProductOverviewId(null);
        setSelectedStockId(null);
        return;
      }

      // Otherwise check if user scanned a registered PRODUCT barcode / PRD-... / LOT-... / GS1 directly
      const parsed = parseScannedProductCode(raw);
      const candidatesLower = parsed.candidates.map((c) => c.toLowerCase());
      const prod = state.products.find((p) =>
        candidatesLower.some((c) =>
          [p.barcode, p.sku, p.qrCode].map((k) => k.toLowerCase()).includes(c)
        )
      );
      if (prod) {
        if (mode === "ENTRY") {
          setEntryProdId(prod.id);
          if (parsed.batchNumber || parsed.expirationDate) {
            setBoxes((prev) =>
              prev.map((b, idx) =>
                idx === 0
                  ? {
                      ...b,
                      batchNumber: parsed.batchNumber ?? b.batchNumber,
                      expirationDate: parsed.expirationDate ?? b.expirationDate,
                    }
                  : b
              )
            );
          }
          setFeedback({
            ok: true,
            text: `Producto detectado: ${prod.name}. Ahora escanea el Estante / Bandeja / Puesto donde lo guardarás.`,
          });
          return;
        }
        setSelectedProductOverviewId(prod.id);
        setSelectedSlotId(null);
        setSelectedRackOverviewId(null);
        setSelectedStockId(null);
        setFeedback({
          ok: true,
          text: `Producto encontrado: ${prod.name} (código ${prod.barcode}).`,
        });
        return;
      }

      setFeedback({ ok: false, text: `QR o código "${code}" no reconocido.` });
    },
    [allSlots, mode, scanFlow, seqRackId, seqShelfId, state.products, state.warehouses]
  );

  function handleProductScan(raw: string) {
    const parsed = parseScannedProductCode(raw);
    const candidatesLower = parsed.candidates.map((c) => c.toLowerCase());
    const primaryLower = parsed.primaryCode.toLowerCase();

    const prod = state.products.find((p) => {
      const keys = [p.barcode, p.sku, p.qrCode].map((k) => k.toLowerCase());
      return (
        candidatesLower.some((c) => keys.includes(c)) ||
        p.name.toLowerCase().includes(primaryLower)
      );
    });
    if (!prod) {
      setFeedback({ ok: false, text: `Producto "${parsed.primaryCode}" no encontrado.` });
      return;
    }

    if (mode === "EXIT") {
      const matchItem =
        contextStocks.find(
          (i) =>
            i.product.id === prod.id &&
            !i.expired &&
            (!parsed.batchNumber ||
              i.batch.batchNumber.toLowerCase() === parsed.batchNumber.toLowerCase())
        ) ?? contextStocks.find((i) => i.product.id === prod.id && !i.expired);

      if (!matchItem) {
        setFeedback({
          ok: false,
          text: `"${prod.name}" no tiene lotes vigentes aquí.`,
        });
        return;
      }
      setSelectedStockId(matchItem.stock.id);
      const def =
        matchItem.product.units.find((u) => u.isDefaultExit)?.unitName ??
        matchItem.product.baseUnitName;
      setExitUnit(def);
      setShowExitProductScanner(false);
      const expTxt = matchItem.batch.expirationDate
        ? `Vence: ${formatCalendarDatePe(matchItem.batch.expirationDate)}`
        : "Sin vencimiento";
      setFeedback({
        ok: true,
        text: `FEFO seleccionado: ${prod.name} · Lote ${matchItem.batch.batchNumber} · ${expTxt}`,
      });
      return;
    }

    setEntryProdId(prod.id);
    const defUnit = prod.units.find((u) => u.isDefaultEntry)?.unitName ?? prod.baseUnitName;
    setBoxes((prev) =>
      prev.map((b, idx) =>
        idx === 0
          ? {
              ...b,
              unitName: defUnit,
              batchNumber: parsed.batchNumber ?? b.batchNumber,
              expirationDate: parsed.expirationDate ?? b.expirationDate,
            }
          : { ...b, unitName: defUnit }
      )
    );
    const existingBatches = state.batches.filter((b) => b.productId === prod.id && b.expirationDate);
    const expHint = parsed.expirationDate
      ? ` · Vencimiento detectado: ${parsed.expirationDate}`
      : existingBatches[0]?.expirationDate
        ? ` · Venc. actual: ${formatCalendarDatePe(existingBatches[0].expirationDate)}`
        : "";
    setFeedback({ ok: true, text: `Producto listo: ${prod.name}${expHint}` });
  }

  const entryProduct = state.products.find((p) => p.id === entryProdId);

  return (
    <div
      className={
        mode === "SALE"
          ? "space-y-4 max-w-7xl mx-auto"
          : "space-y-4 max-w-3xl mx-auto"
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900">
            Escáner Móvil Demo (Cámara QR + Código de Barras)
          </h1>
          <p className="text-sm text-slate-500">
            Prueba escanear con cámara real, vender en POS o usar los botones rápidos de demostración
          </p>
        </div>
        <Link
          href="/sales/"
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold shrink-0"
        >
          <ShoppingCart className="w-4 h-4" />
          POS Pantalla Completa
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-200/70 p-1.5 rounded-2xl">
        {[
          { id: "EXIT", label: "Salida Rápida", icon: ArrowUpFromLine },
          { id: "SALE", label: "Vender (POS)", icon: ShoppingCart },
          { id: "ENTRY", label: "Ingreso Guiado", icon: ArrowDownToLine },
          { id: "RELOCATION", label: "Reubicar", icon: ArrowLeftRight },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (t.id === "SALE") {
                  setSaleInitProductCode(
                    currentProductOverview?.barcode ||
                      activeExitItem?.product.barcode ||
                      undefined
                  );
                  setSaleInitSlotCode(
                    !currentProductOverview && !activeExitItem
                      ? currentSlot?.qrCode || currentRackOverview?.qrCode || undefined
                      : undefined
                  );
                }
                setMode(t.id as typeof mode);
                setScanFlow(t.id === "ENTRY" ? "SEQUENTIAL" : "DIRECT");
                setSeqRackId(null);
                setSeqShelfId(null);
                setFeedback(null);
              }}
              className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                mode === t.id
                  ? t.id === "SALE"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-white text-teal-700 shadow-sm"
                  : t.id === "SALE"
                    ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "text-slate-600"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {mode === "SALE" ? (
        <DemoSalesPos
          embedded
          defaultCameraOpen
          initialProductCode={saleInitProductCode}
          initialSlotCode={saleInitSlotCode}
        />
      ) : (
        <>

      {feedback && (
        <div
          className={`p-3 rounded-2xl border text-sm font-medium flex items-start gap-2 ${
            feedback.ok
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {!currentSlot && !currentRackOverview && !currentProductOverview ? (
        <div className="space-y-3">
          {/* Quick demo simulator buttons */}
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 space-y-2">
            <div className="text-xs font-bold text-blue-900">
              Simulador rápido (si no tienes un QR impreso delante):
            </div>
            <div className="flex flex-wrap gap-2">
              {mode === "EXIT" ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleLocationScan("ALM01-ESTA")}
                    className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Simular QR Estante A
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLocationScan("ALM01-ESTA-BANDA-PTO1")}
                    className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Simular QR Puesto 1
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleLocationScan("ALM01-ESTA")}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                  >
                    1. QR Estante A
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLocationScan("ALM01-ESTA-BANDA")}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    2. QR Bandeja A
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLocationScan("ALM01-ESTA-BANDA-PTO1")}
                    className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    3. QR Puesto 1
                  </button>
                </>
              )}
            </div>
          </div>

          <CameraScanner
            mobileAutoStart
            title={
              mode === "EXIT"
                ? "Escanea QR de ESTANTE/PUESTO o CÓDIGO DE BARRAS DEL PRODUCTO"
                : !seqRackId
                  ? "Paso 1: Escanea el QR del ESTANTE"
                  : !seqShelfId
                    ? "Paso 2: Escanea el QR de la BANDEJA"
                    : "Paso 3: Escanea el QR del PUESTO"
            }
            placeholder="QR (ALM01-...) o código de barras (775...)"
            onScan={handleLocationScan}
          />
        </div>
      ) : (
        <>
          <div className="bg-slate-900 text-white rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-teal-300 font-semibold">
                {currentSlot
                  ? `${currentSlot.warehouseName} (${currentSlot.floor ?? ""}) · QR: ${currentSlot.qrCode}`
                  : currentRackOverview
                    ? `QR Estante: ${currentRackOverview.qrCode}`
                    : `Producto · Cód: ${currentProductOverview?.barcode}`}
              </div>
              <div className="text-lg font-bold flex items-center gap-2 mt-0.5">
                <MapPin className="w-5 h-5 text-teal-400" />
                {currentSlot
                  ? currentSlot.displayLabel
                  : currentRackOverview
                    ? currentRackOverview.name
                    : currentProductOverview?.name}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedSlotId(null);
                setSelectedRackOverviewId(null);
                setSelectedProductOverviewId(null);
                setSeqRackId(null);
                setSeqShelfId(null);
              }}
              className="px-3 py-2 rounded-xl bg-teal-600 text-xs font-semibold cursor-pointer"
            >
              Cambiar
            </button>
          </div>

          {mode !== "ENTRY" && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
              <div className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <Package className="w-4 h-4 text-teal-600" />
                Productos aquí ({contextStocks.length})
              </div>
              {contextStocks.map((item, idx) => {
                const selected = activeExitItem?.stock.id === item.stock.id;
                return (
                  <button
                    key={item.stock.id}
                    type="button"
                    onClick={() => {
                      setSelectedStockId(item.stock.id);
                      const def =
                        item.product.units.find((u) => u.isDefaultExit)?.unitName ??
                        item.product.baseUnitName;
                      setExitUnit(def);
                    }}
                    className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${
                      item.expired
                        ? "bg-red-50 border-red-200"
                        : selected
                          ? "bg-teal-50 border-teal-500 ring-1 ring-teal-500"
                          : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-sm flex items-center gap-1.5">
                        {item.product.name}
                        {idx === 0 && !item.expired && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-700 text-white font-bold">
                            FEFO #1
                          </span>
                        )}
                        {item.expired && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-600 text-white font-bold">
                            VENCIDO · BLOQUEADO
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600">
                        Lote: {item.batch.batchNumber} ·{" "}
                        <span className="font-semibold text-amber-800">
                          {item.batch.expirationDate
                            ? `Vence: ${formatCalendarDatePe(item.batch.expirationDate)}`
                            : "Sin vencimiento"}
                        </span>{" "}
                        · {item.slot.displayLabel}
                      </div>
                    </div>
                    <div className="font-bold text-sm text-right">{item.formatted}</div>
                  </button>
                );
              })}
            </div>
          )}

          {mode === "EXIT" && activeExitItem && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const unit =
                  exitUnit ||
                  activeExitItem.product.units.find((u) => u.isDefaultExit)?.unitName ||
                  activeExitItem.product.baseUnitName;
                const res = recordExit({
                  productId: activeExitItem.product.id,
                  batchId: activeExitItem.batch.id,
                  slotId: activeExitItem.slot.id,
                  unitName: unit,
                  quantityInput: exitQty,
                });
                if (!res.ok) {
                  setFeedback({ ok: false, text: res.error || "Error" });
                } else {
                  setFeedback({
                    ok: true,
                    text: `Salida registrada: -${exitQty} ${unit} de ${activeExitItem.product.name}.`,
                  });
                  setExitQty(1);
                }
              }}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900">
                  ¿Cuántos productos vas a sacar?
                </h3>
                <button
                  type="button"
                  onClick={() => setShowExitProductScanner((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-teal-300 bg-teal-50 text-teal-800 text-xs font-semibold cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {showExitProductScanner ? "Ocultar" : "Escanear producto"}
                </button>
              </div>
              {showExitProductScanner && (
                <CameraScanner
                  mobileAutoStart
                  title="Escanear código de barras o QR del producto"
                  placeholder="EAN-13, Code-128, GS1 o QR"
                  onScan={handleProductScan}
                />
              )}
              <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-xs text-teal-900 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{activeExitItem.product.name}</span>
                  <span>Lote: {activeExitItem.batch.batchNumber}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-teal-300 font-bold">
                    {activeExitItem.batch.expirationDate
                      ? `Vence: ${formatCalendarDatePe(activeExitItem.batch.expirationDate)}`
                      : "Sin vencimiento"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSaleInitProductCode(activeExitItem.product.barcode);
                    setMode("SALE");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-xs cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Vender en POS
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 5, 10].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setExitQty(n)}
                    className={`px-3.5 py-2 rounded-xl text-sm font-bold border cursor-pointer ${
                      exitQty === n
                        ? "bg-teal-600 text-white border-teal-600"
                        : "bg-slate-50 border-slate-300"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={1}
                  value={exitQty}
                  onChange={(e) => setExitQty(Number(e.target.value))}
                  className="px-3 py-2.5 rounded-xl border border-slate-300 text-lg font-bold"
                />
                <select
                  value={
                    exitUnit ||
                    activeExitItem.product.units.find((u) => u.isDefaultExit)?.unitName ||
                    activeExitItem.product.baseUnitName
                  }
                  onChange={(e) => setExitUnit(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {activeExitItem.product.units.map((u) => (
                    <option key={u.unitName} value={u.unitName}>
                      {u.unitName} ({u.factorToBase} {activeExitItem.product.baseUnitName})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-teal-600 text-white font-bold text-sm cursor-pointer"
              >
                Confirmar Salida Automática
              </button>
            </form>
          )}

          {mode === "ENTRY" && currentSlot && (
            <div className="space-y-3">
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-blue-900">
                  Simular código de barras:
                </span>
                <button
                  type="button"
                  onClick={() => handleProductScan("7750101000011")}
                  className="px-3 py-1 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Paracetamol 500mg
                </button>
              </div>

              <CameraScanner
                mobileAutoStart
                title="Paso 4: Escanear código de barras o QR del producto"
                placeholder="Ej. 7750101000011"
                onScan={handleProductScan}
              />

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!entryProduct) return;
                  const res = recordMultiEntry({
                    productId: entryProduct.id,
                    slotId: currentSlot.id,
                    invoiceNumber,
                    boxes,
                  });
                  if (!res.ok) {
                    setFeedback({ ok: false, text: res.error || "Error" });
                  } else {
                    setFeedback({
                      ok: true,
                      text: `Ingresadas ${res.count} caja(s) de ${entryProduct.name} en ${currentSlot.displayLabel}.`,
                    });
                    setBoxes([
                      {
                        batchNumber: "",
                        expirationDate: "",
                        unitName: entryProduct.units[0]?.unitName ?? entryProduct.baseUnitName,
                        quantityInput: 1,
                      },
                    ]);
                  }
                }}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
              >
                <select
                  required
                  value={entryProdId}
                  onChange={(e) => handleProductScan(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">-- Seleccionar producto --</option>
                  {state.products.map((p) => (
                    <option key={p.id} value={p.sku}>
                      {p.name} ({p.barcode})
                    </option>
                  ))}
                </select>

                {entryProduct && (
                  <>
                    <input
                      placeholder="N° de Factura / Guía (opcional)"
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-slate-600">
                        Vencimientos por Caja
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setBoxes((prev) => [
                            ...prev,
                            {
                              batchNumber: "",
                              expirationDate: "",
                              unitName: entryProduct.units[0]?.unitName ?? entryProduct.baseUnitName,
                              quantityInput: 1,
                            },
                          ])
                        }
                        className="text-xs font-bold text-teal-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Agregar otra caja
                      </button>
                    </div>

                    {boxes.map((box, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                      >
                        <div className="flex justify-between text-xs font-semibold text-slate-600">
                          <span>Caja / Lote #{idx + 1}</span>
                          {boxes.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setBoxes((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-red-600 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" /> Quitar
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            required
                            placeholder="N° Lote (ej. LOT-26)"
                            value={box.batchNumber}
                            onChange={(e) =>
                              setBoxes((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, batchNumber: e.target.value } : r
                                )
                              )
                            }
                            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                          />
                          <input
                            type="date"
                            value={box.expirationDate}
                            onChange={(e) =>
                              setBoxes((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, expirationDate: e.target.value } : r
                                )
                              )
                            }
                            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            min={1}
                            required
                            value={box.quantityInput}
                            onChange={(e) =>
                              setBoxes((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, quantityInput: Number(e.target.value) }
                                    : r
                                )
                              )
                            }
                            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold"
                          />
                          <select
                            value={box.unitName}
                            onChange={(e) =>
                              setBoxes((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, unitName: e.target.value } : r
                                )
                              )
                            }
                            className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                          >
                            {entryProduct.units.map((u) => (
                              <option key={u.unitName} value={u.unitName}>
                                {u.unitName}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}

                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm cursor-pointer"
                    >
                      Confirmar Ingreso en {currentSlot.displayLabel}
                    </button>
                  </>
                )}
              </form>
            </div>
          )}

          {mode === "RELOCATION" && activeExitItem && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = recordRelocation({
                  productId: activeExitItem.product.id,
                  batchId: activeExitItem.batch.id,
                  fromSlotId: activeExitItem.slot.id,
                  toSlotId: relocDestSlotId,
                  unitName:
                    exitUnit ||
                    activeExitItem.product.units[0]?.unitName ||
                    activeExitItem.product.baseUnitName,
                  quantityInput: exitQty,
                });
                if (!res.ok) setFeedback({ ok: false, text: res.error || "Error" });
                else setFeedback({ ok: true, text: "Reubicación realizada correctamente." });
              }}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
            >
              <h3 className="font-bold text-sm">Mover a otro puesto</h3>
              <select
                required
                value={relocDestSlotId}
                onChange={(e) => setRelocDestSlotId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">-- Elegir puesto destino --</option>
                {allSlots
                  .filter((s) => s.id !== activeExitItem.slot.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.warehouseName} · {s.displayLabel}
                    </option>
                  ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  value={exitQty}
                  onChange={(e) => setExitQty(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
                <select
                  value={
                    exitUnit ||
                    activeExitItem.product.units[0]?.unitName ||
                    activeExitItem.product.baseUnitName
                  }
                  onChange={(e) => setExitUnit(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {activeExitItem.product.units.map((u) => (
                    <option key={u.unitName} value={u.unitName}>
                      {u.unitName}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-indigo-600 text-white font-bold text-sm cursor-pointer"
              >
                Confirmar Reubicación
              </button>
            </form>
          )}
        </>
      )}
        </>
      )}
    </div>
  );
}
