"use client";

import { useState } from "react";
import { Barcode, Camera, Edit3, MapPin, PackagePlus, Pill, Plus, Search, X } from "lucide-react";
import CameraScanner from "@/components/CameraScanner";
import { useDemo } from "@/components/DemoProvider";
import { DemoProduct, findAllSlots } from "@/lib/demo-store";
import { formatCalendarDatePe, formatMultiUnit, getExpiryStatus } from "@/lib/fefo";
import { parseScannedProductCode } from "@/lib/barcode";
import { formatPEN, parseNonNegativePrice } from "@/lib/pricing";
import { getIgvShortLabel, normalizeIgvType, SUNAT_IGV_TYPE_OPTIONS } from "@/lib/sunat-catalogs";

export default function DemoProductsPage() {
  const { state, updateState } = useDemo();
  const canEditCatalog =
    state.role === "ADMIN" ||
    state.role === "WAREHOUSE_MANAGER" ||
    state.role === "OPERATOR";
  const allSlots = findAllSlots(state);
  const [q, setQ] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showSearchScanner, setShowSearchScanner] = useState(false);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [activeAutoField, setActiveAutoField] = useState<
    "name" | "genericName" | "laboratory" | "sku" | "brand" | "model" | null
  >(null);
  const [quickAddProdId, setQuickAddProdId] = useState<string | null>(null);
  const [qaSlotId, setQaSlotId] = useState("");
  const [qaBatch, setQaBatch] = useState("");
  const [qaExp, setQaExp] = useState("");
  const [qaQty, setQaQty] = useState(1);
  const [qaMsg, setQaMsg] = useState("");
  const [scanInfo, setScanInfo] = useState<{
    primaryCode: string;
    batchNumber: string | null;
    expirationDate: string | null;
    matched: DemoProduct | null;
  } | null>(null);

  const [name, setName] = useState("");
  const [genericName, setGenericName] = useState("");
  const [laboratory, setLaboratory] = useState("");
  const [sku, setSku] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [description, setDescription] = useState("");
  const [barcode, setBarcode] = useState("");
  const [baseUnitName, setBaseUnitName] = useState("Tableta");
  const [boxFactor, setBoxFactor] = useState(100);
  const [purchasePrice, setPurchasePrice] = useState("0");
  const [salePrice, setSalePrice] = useState("0");
  const [igvType, setIgvType] = useState<"10" | "20" | "30">("10");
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
      p.laboratory.toLowerCase().includes(s) ||
      (p.brand ?? "").toLowerCase().includes(s) ||
      (p.model ?? "").toLowerCase().includes(s) ||
      p.barcode.toLowerCase().includes(s) ||
      p.sku.toLowerCase().includes(s)
    );
  });

  function resetForm() {
    setEditingId(null);
    setName("");
    setGenericName("");
    setLaboratory("");
    setSku("");
    setBrand("");
    setModel("");
    setDescription("");
    setBarcode("");
    setBaseUnitName("Tableta");
    setBoxFactor(100);
    setPurchasePrice("0");
    setSalePrice("0");
    setIgvType("10");
    setSelSlotId("");
    setInitBatch("");
    setInitExp("");
    setInitQty(1);
    setShowBarcodeScanner(false);
    setActiveAutoField(null);
    setScanInfo(null);
  }

  function startEdit(p: DemoProduct) {
    setEditingId(p.id);
    setName(p.name);
    setGenericName(p.genericName);
    setLaboratory(p.laboratory);
    setSku(p.sku);
    setBrand(p.brand ?? "");
    setModel(p.model ?? "");
    setDescription(p.description ?? "");
    setBarcode(p.barcode);
    setBaseUnitName(p.baseUnitName);
    setPurchasePrice(String(p.purchasePrice ?? 0));
    setSalePrice(String(p.salePrice ?? 0));
    setIgvType(p.igvType ?? "10");
    const boxU = p.units.find((u) => u.unitName.toLowerCase() === "caja");
    setBoxFactor(boxU ? boxU.factorToBase : 1);
    setShowBarcodeScanner(false);
    setActiveAutoField(null);
    setScanInfo(null);
    setShowCreate(true);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function findMatched(candidates: string[]): DemoProduct | null {
    const lower = candidates.map((c) => c.toLowerCase());
    return (
      state.products.find((p) =>
        lower.some((c) =>
          [p.barcode, p.sku, p.qrCode].map((k) => k.toLowerCase()).includes(c)
        )
      ) ?? null
    );
  }

  function handleFormBarcodeScan(raw: string) {
    const parsed = parseScannedProductCode(raw);
    setBarcode(parsed.primaryCode);
    if (parsed.batchNumber) setInitBatch(parsed.batchNumber);
    if (parsed.expirationDate) setInitExp(parsed.expirationDate);
    setScanInfo({
      primaryCode: parsed.primaryCode,
      batchNumber: parsed.batchNumber,
      expirationDate: parsed.expirationDate,
      matched: findMatched(parsed.candidates),
    });
    setShowBarcodeScanner(false);
  }

  function handleSearchScan(raw: string) {
    const parsed = parseScannedProductCode(raw);
    const matched = findMatched(parsed.candidates);
    setQ(matched ? matched.barcode : parsed.primaryCode);
    setScanInfo({
      primaryCode: parsed.primaryCode,
      batchNumber: parsed.batchNumber,
      expirationDate: parsed.expirationDate,
      matched,
    });
    setShowSearchScanner(false);
  }

  function renderFieldAutocomplete(
    field: "name" | "genericName" | "laboratory" | "sku" | "brand" | "model",
    value: string,
    onPickValue: (v: string) => void
  ) {
    if (activeAutoField !== field) return null;
    const term = value.trim().toLowerCase();
    const distinctValues = Array.from(
      new Set(
        state.products
          .map((p) => (p[field] ?? "").trim())
          .filter((v) => v.length > 0 && (!term || v.toLowerCase().includes(term)))
      )
    ).slice(0, 6);

    const matchedProducts =
      term.length >= 1
        ? state.products
            .filter((p) => {
              if (p.id === editingId) return false;
              const fieldVal = (p[field] ?? "").toLowerCase();
              if (field === "name") {
                return (
                  fieldVal.includes(term) ||
                  p.genericName.toLowerCase().includes(term) ||
                  p.barcode.toLowerCase().includes(term)
                );
              }
              return fieldVal.includes(term);
            })
            .slice(0, 5)
        : [];

    if (distinctValues.length === 0 && matchedProducts.length === 0) return null;

    return (
      <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
        <div className="px-2.5 py-1 bg-slate-50 text-[11px] font-bold text-slate-600 flex items-center justify-between">
          <span>Sugerencias en catálogo</span>
          <button
            type="button"
            onClick={() => setActiveAutoField(null)}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
        {distinctValues.length > 0 && (
          <div className="p-1.5 flex flex-wrap gap-1 bg-slate-50/40">
            {distinctValues.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  onPickValue(val);
                  setActiveAutoField(null);
                }}
                className="px-2 py-0.5 rounded bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-semibold cursor-pointer"
              >
                {val}
              </button>
            ))}
          </div>
        )}
        {matchedProducts.map((s) => (
          <div key={s.id} className="p-2 text-xs space-y-1">
            <div className="font-bold text-slate-900">{s.name}</div>
            <div className="text-[11px] text-slate-600 flex flex-wrap gap-1.5">
              {s.genericName && <span>{s.genericName}</span>}
              {s.laboratory && <span>· {s.laboratory}</span>}
              {s.brand && <span>· {s.brand}</span>}
              {s.model && <span>· {s.model}</span>}
              <span className="font-mono">· {s.sku}</span>
            </div>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => {
                  setActiveAutoField(null);
                  startEdit(s);
                }}
                className="px-2 py-0.5 rounded bg-teal-600 text-white font-semibold cursor-pointer"
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => {
                  setName(s.name);
                  setGenericName(s.genericName);
                  setLaboratory(s.laboratory);
                  setBrand(s.brand ?? "");
                  setModel(s.model ?? "");
                  setDescription(s.description ?? "");
                  setBaseUnitName(s.baseUnitName);
                  setActiveAutoField(null);
                }}
                className="px-2 py-0.5 rounded border border-slate-300 text-slate-700 cursor-pointer"
              >
                Completar datos
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  }

  function createProduct(e: React.FormEvent) {
    e.preventDefault();
    let cleanPurchase = 0;
    let cleanSale = 0;
    try {
      cleanPurchase = parseNonNegativePrice(purchasePrice);
      cleanSale = parseNonNegativePrice(salePrice);
    } catch {
      return;
    }
    const cleanIgv = normalizeIgvType(igvType);
    const units = [
      ...(boxFactor > 1
        ? [{ unitName: "Caja", factorToBase: boxFactor, sunatUnitCode: "BX", isDefaultEntry: true }]
        : []),
      { unitName: baseUnitName || "Unidad", factorToBase: 1, sunatUnitCode: "NIU", isDefaultExit: true },
    ];

    if (editingId) {
      updateState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === editingId
            ? {
                ...p,
                sku: sku.trim().toUpperCase() || p.sku,
                qrCode: `PRD-${sku.trim().toUpperCase() || p.sku}`,
                name,
                genericName,
                laboratory,
                brand: brand || undefined,
                model: model || undefined,
                description: description || undefined,
                barcode: barcode || p.barcode,
                baseUnitName: baseUnitName || "Unidad",
                purchasePrice: cleanPurchase,
                salePrice: cleanSale,
                igvType: cleanIgv,
                units,
              }
            : p
        ),
      }));
      resetForm();
      setShowCreate(false);
      return;
    }

    const id = `pr-${Date.now()}`;
    const finalSku = sku.trim().toUpperCase() || `MED-${state.products.length + 10}`;

    const newProd: DemoProduct = {
      id,
      sku: finalSku,
      barcode: barcode || `7750000${Date.now().toString().slice(-6)}`,
      qrCode: `PRD-${finalSku}`,
      name,
      genericName,
      laboratory,
      brand: brand || undefined,
      model: model || undefined,
      description: description || undefined,
      category: "Medicamento",
      baseUnitName: baseUnitName || "Unidad",
      minStockBase: 20,
      purchasePrice: cleanPurchase,
      salePrice: cleanSale,
      igvType: cleanIgv,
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

    resetForm();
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
        {canEditCatalog && (
          <button
            onClick={() => {
              if (showCreate) {
                setShowCreate(false);
                resetForm();
              } else {
                resetForm();
                setShowCreate(true);
              }
            }}
            className="px-4 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> {showCreate ? "Cerrar" : "Nuevo Producto"}
          </button>
        )}
      </div>

      <div className="space-y-2.5">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar medicamento, principio activo, SKU o código de barras..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowSearchScanner((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-teal-300 bg-teal-50 text-teal-800 text-xs font-semibold cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span className="hidden sm:inline">Escanear QR / Barras</span>
          </button>
        </div>

        {scanInfo && (
          <div className="p-3.5 rounded-2xl bg-slate-900 text-white text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-sm text-teal-300">
                Código detectado: {scanInfo.primaryCode}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {scanInfo.matched && canEditCatalog && (
                  <>
                    <button
                      type="button"
                      onClick={() => startEdit(scanInfo.matched!)}
                      className="px-2.5 py-1 rounded-lg bg-teal-600 text-white font-semibold cursor-pointer"
                    >
                      Editar Producto
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreate(false);
                        setQuickAddProdId(scanInfo.matched!.id);
                        setQaSlotId(allSlots[0]?.id ?? "");
                        setQaBatch(scanInfo.batchNumber ?? "");
                        setQaExp(scanInfo.expirationDate ?? "");
                        setQaQty(1);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white text-slate-900 font-semibold cursor-pointer"
                    >
                      + Agregar lote / stock
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setScanInfo(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  Ocultar
                </button>
              </div>
            </div>
            {(scanInfo.batchNumber || scanInfo.expirationDate) && (
              <div className="text-emerald-300 font-semibold flex flex-wrap gap-3">
                {scanInfo.batchNumber && <span>Lote: {scanInfo.batchNumber}</span>}
                {scanInfo.expirationDate && <span>Vence: {scanInfo.expirationDate}</span>}
              </div>
            )}
            {scanInfo.matched ? (
              <div className="space-y-1">
                <div className="font-bold text-white">{scanInfo.matched.name}</div>
                <div className="space-y-1 pt-1">
                  {state.batches
                    .filter((b) => b.productId === scanInfo.matched!.id)
                    .map((b) => {
                      const locs = state.stocks.filter((s) => s.batchId === b.id);
                      return (
                        <div key={b.id} className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-white/15 font-semibold">
                            Lote {b.batchNumber} ·{" "}
                            {b.expirationDate
                              ? `Vence: ${new Date(b.expirationDate).toLocaleDateString("es-PE")}`
                              : "Sin vencimiento"}
                          </span>
                          {locs.map((st) => {
                            const sl = allSlots.find((x) => x.id === st.slotId);
                            return (
                              <span key={st.id} className="text-slate-300">
                                {sl?.warehouseName} · {sl?.displayLabel} (
                                {formatMultiUnit(st.quantityBase, scanInfo.matched!.units, scanInfo.matched!.baseUnitName)})
                              </span>
                            );
                          })}
                        </div>
                      );
                    })}
                </div>
              </div>
            ) : (
              <div className="text-amber-300">No registrado aún en el catálogo demo. Completa los datos para guardarlo.</div>
            )}
          </div>
        )}
      </div>

      {/* Centered floating popup modal for Camera Scanner */}
      {(showSearchScanner || showBarcodeScanner) && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-bold truncate">
                {showBarcodeScanner
                  ? "Escanear código de barras o QR"
                  : "Consultar producto por QR / Barras"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowSearchScanner(false);
                  setShowBarcodeScanner(false);
                }}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2">
              <CameraScanner
                autoStart
                compact
                title="Enfoca el código dentro del recuadro"
                placeholder="EAN-13, Code-128, GS1 o QR"
                onScan={(code) => {
                  if (showBarcodeScanner) handleFormBarcodeScan(code);
                  else handleSearchScan(code);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={createProduct}
          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-sm">
              {editingId ? "Editar Producto (Demo)" : "Registrar Producto (Demo)"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-teal-700 underline cursor-pointer"
              >
                + Nuevo producto
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="relative">
              <input
                required
                placeholder="Nombre (busca existentes...)"
                value={name}
                onFocus={() => setActiveAutoField("name")}
                onChange={(e) => {
                  setName(e.target.value);
                  setActiveAutoField("name");
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              {renderFieldAutocomplete("name", name, setName)}
            </div>
            <div className="relative">
              <input
                placeholder="Principio activo (opcional)"
                value={genericName}
                onFocus={() => setActiveAutoField("genericName")}
                onChange={(e) => {
                  setGenericName(e.target.value);
                  setActiveAutoField("genericName");
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              {renderFieldAutocomplete("genericName", genericName, setGenericName)}
            </div>
            <div className="relative">
              <input
                placeholder="Laboratorio (opcional)"
                value={laboratory}
                onFocus={() => setActiveAutoField("laboratory")}
                onChange={(e) => {
                  setLaboratory(e.target.value);
                  setActiveAutoField("laboratory");
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              {renderFieldAutocomplete("laboratory", laboratory, setLaboratory)}
            </div>
            <div className="relative">
              <input
                placeholder="SKU interno (opcional · se autogenera)"
                value={sku}
                onFocus={() => setActiveAutoField("sku")}
                onChange={(e) => {
                  setSku(e.target.value);
                  setActiveAutoField("sku");
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              {renderFieldAutocomplete("sku", sku, setSku)}
            </div>
            <div className="flex gap-1.5">
              <input
                placeholder="Código de barras"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && barcode.trim()) {
                    e.preventDefault();
                    handleFormBarcodeScan(barcode);
                  }
                }}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => setShowBarcodeScanner((v) => !v)}
                className="px-2.5 py-2 rounded-xl border border-teal-300 bg-teal-50 text-teal-800 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Escanear
              </button>
            </div>
            <div className="relative">
              <input
                placeholder="Marca (opcional)"
                value={brand}
                onFocus={() => setActiveAutoField("brand")}
                onChange={(e) => {
                  setBrand(e.target.value);
                  setActiveAutoField("brand");
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              {renderFieldAutocomplete("brand", brand, setBrand)}
            </div>
            <div className="relative">
              <input
                placeholder="Modelo / Presentación (opcional)"
                value={model}
                onFocus={() => setActiveAutoField("model")}
                onChange={(e) => {
                  setModel(e.target.value);
                  setActiveAutoField("model");
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              {renderFieldAutocomplete("model", model, setModel)}
            </div>
            <input
              placeholder="Descripción breve (opcional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="number"
              min={0}
              step="0.0001"
              placeholder="Precio Compra Base (S/)"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
            />
            <input
              type="number"
              min={0}
              step="0.0001"
              placeholder="Precio Venta Base (S/)"
              value={salePrice}
              onChange={(e) => setSalePrice(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
            />
            <select
              value={igvType}
              onChange={(e) => setIgvType(normalizeIgvType(e.target.value))}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              {SUNAT_IGV_TYPE_OPTIONS.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {!editingId && (
            <>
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
            </>
          )}
          <button className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer">
            {editingId ? "Actualizar Producto" : "Guardar Producto"}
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
                    {p.genericName && <span>Genérico: {p.genericName}</span>}
                    {p.laboratory && <span>Lab: {p.laboratory}</span>}
                    {p.brand && <span>Marca: {p.brand}</span>}
                    {p.model && <span>Modelo: {p.model}</span>}
                    <span className="font-mono">SKU: {p.sku}</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Barcode className="w-3.5 h-3.5" /> {p.barcode}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-1 text-xs">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                      Compra: {formatPEN(p.purchasePrice ?? 0, { unitPrecision: true })} / {p.baseUnitName}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                      Venta: {formatPEN(p.salePrice ?? 0, { unitPrecision: true })} / {p.baseUnitName}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 font-semibold">
                      {getIgvShortLabel(p.igvType ?? "10")}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {canEditCatalog && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAddProdId(quickAddProdId === p.id ? null : p.id);
                          setQaSlotId(allSlots[0]?.id ?? "");
                          setQaBatch("");
                          setQaExp("");
                          setQaQty(1);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <PackagePlus className="w-3.5 h-3.5" /> + Stock
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Editar
                      </button>
                    </>
                  )}
                  <div className="font-bold text-sm text-teal-800">
                    {formatMultiUnit(totalBase, p.units, p.baseUnitName)}
                  </div>
                </div>
              </div>
              {quickAddProdId === p.id && canEditCatalog && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!qaSlotId || !qaBatch.trim() || qaQty <= 0) return;
                    const unit = p.units[0]?.unitName ?? p.baseUnitName;
                    const factor = p.units[0]?.factorToBase ?? 1;
                    const qtyBase = qaQty * factor;
                    const bId = `bt-${Date.now()}`;
                    updateState((prev) => ({
                      ...prev,
                      batches: [
                        ...prev.batches,
                        {
                          id: bId,
                          productId: p.id,
                          batchNumber: qaBatch.trim().toUpperCase(),
                          expirationDate: qaExp || null,
                          status: "ACTIVE",
                        },
                      ],
                      stocks: [
                        ...prev.stocks,
                        { id: `st-${Date.now()}`, batchId: bId, slotId: qaSlotId, quantityBase: qtyBase },
                      ],
                      movements: [
                        {
                          id: `mv-${Date.now()}`,
                          type: "ENTRY",
                          productId: p.id,
                          batchId: bId,
                          toSlotId: qaSlotId,
                          unitUsed: unit,
                          quantityInput: qaQty,
                          quantityBase: qtyBase,
                          reason: "Ingreso directo desde catálogo (Demo)",
                          userName: `Demo (${prev.role})`,
                          createdAt: new Date().toISOString(),
                        },
                        ...prev.movements,
                      ],
                    }));
                    setQuickAddProdId(null);
                    setQaMsg(`Lote agregado a ${p.name}`);
                  }}
                  className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 grid grid-cols-1 sm:grid-cols-5 gap-2 items-center"
                >
                  <select
                    required
                    value={qaSlotId}
                    onChange={(e) => setQaSlotId(e.target.value)}
                    className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    {allSlots.map((sl) => (
                      <option key={sl.id} value={sl.id}>
                        {sl.warehouseName} · {sl.displayLabel}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Lote"
                    value={qaBatch}
                    onChange={(e) => setQaBatch(e.target.value)}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="date"
                    value={qaExp}
                    onChange={(e) => setQaExp(e.target.value)}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={1}
                      required
                      value={qaQty}
                      onChange={(e) => setQaQty(Number(e.target.value))}
                      className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                    />
                    <button className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-bold cursor-pointer">
                      Guardar
                    </button>
                  </div>
                </form>
              )}
              {qaMsg && (
                <div className="text-xs font-semibold text-emerald-700">{qaMsg}</div>
              )}
              <div className="space-y-1 pt-2 border-t border-slate-100">
                {prodBatches.map((b) =>
                  state.stocks
                    .filter((s) => s.batchId === b.id)
                    .map((st) => {
                      const sl = allSlots.find((x) => x.id === st.slotId);
                      const expStatus = getExpiryStatus(b.expirationDate);
                      return (
                        <div
                          key={st.id}
                          className="text-xs flex flex-wrap justify-between gap-2 text-slate-700"
                        >
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-teal-600" />
                            {sl?.warehouseName} ({sl?.floor}) · {sl?.displayLabel} · Lote{" "}
                            <strong>{b.batchNumber}</strong>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                expStatus === "EXPIRED"
                                  ? "bg-red-100 text-red-700"
                                  : expStatus === "URGENT"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-700"
                              }`}
                            >
                              {b.expirationDate
                                ? `Vence: ${formatCalendarDatePe(b.expirationDate)}`
                                : "Sin vencimiento"}
                            </span>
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
