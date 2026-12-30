"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Barcode,
  Camera,
  CheckCircle2,
  FileText,
  History,
  MapPin,
  Minus,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Search,
  ShoppingCart,
  Snowflake,
  Trash2,
  UserPlus,
  XCircle,
} from "lucide-react";
import CameraScanner from "@/components/CameraScanner";
import { useDemo } from "@/components/DemoProvider";
import {
  DemoProduct,
  DemoSale,
  findAllSlots,
  isDemoBatchExpired,
  sortBatchesFefo,
} from "@/lib/demo-store";
import { parseScannedProductCode } from "@/lib/barcode";
import { formatCalendarDatePe, getTodayLimaYmd } from "@/lib/fefo";
import { formatPEN, roundMoney } from "@/lib/pricing";
import {
  downloadSaleTicketPdf,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
} from "@/lib/sale-receipt";
import {
  inferCustomerDocType,
  inferSunatUnitCode,
  RECEIPT_MODE_LABELS,
  ReceiptMode,
  SUNAT_CUSTOMER_DOC_OPTIONS,
  validateCustomerForFiscalDoc,
} from "@/lib/sunat-catalogs";
import { calculateSunatBreakdown } from "@/lib/sunat-tax";

interface CartLine {
  lineId: string;
  productId: string;
  unitName: string;
  quantityInput: number;
  preferredBatchId: string | null;
}

function defaultLimaDueDate(daysAhead = 30): string {
  const { year, month, day } = getTodayLimaYmd();
  const d = new Date(Date.UTC(year, month - 1, day + daysAhead));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export default function DemoSalesPos({
  initialProductCode,
  initialSlotCode,
  embedded = false,
  defaultCameraOpen = false,
}: {
  initialProductCode?: string;
  initialSlotCode?: string;
  embedded?: boolean;
  defaultCameraOpen?: boolean;
}) {
  const {
    state,
    recordSale,
    cancelSale,
    registerCustomer,
    updateCustomerFiscal,
    convertSaleToFiscal,
  } = useDemo();
  const canCancel = state.role === "ADMIN" || state.role === "WAREHOUSE_MANAGER";
  const allSlots = useMemo(() => findAllSlots(state), [state]);

  const [tab, setTab] = useState<"POS" | "HISTORY">("POS");
  const [scanInput, setScanInput] = useState("");
  const [showCamera, setShowCamera] = useState(defaultCameraOpen);
  const [catalogFilter, setCatalogFilter] = useState("");
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  const [scannedLocTitle, setScannedLocTitle] = useState<string | null>(null);
  const [scannedLocProductIds, setScannedLocProductIds] = useState<string[]>([]);

  const [cart, setCart] = useState<CartLine[]>([]);
  const cartRef = useRef<CartLine[]>([]);
  cartRef.current = cart;

  const [customerMode, setCustomerMode] = useState<"EXISTING" | "NEW">("EXISTING");
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    () => state.customers[0]?.id ?? ""
  );
  const [customerSearch, setCustomerSearch] = useState("");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerDocType, setNewCustomerDocType] = useState("1");
  const [newCustomerDoc, setNewCustomerDoc] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerAddress, setNewCustomerAddress] = useState("");

  const [editingFiscal, setEditingFiscal] = useState(false);
  const [fixDocType, setFixDocType] = useState("6");
  const [fixDocNum, setFixDocNum] = useState("");
  const [fixAddress, setFixAddress] = useState("");

  const [receiptMode, setReceiptMode] = useState<ReceiptMode>("INTERNAL_NOTE");
  const [selectedSeriesId, setSelectedSeriesId] = useState("");
  const [paymentTermsType, setPaymentTermsType] = useState<"Contado" | "Credito">(
    "Contado"
  );
  const [installments, setInstallments] = useState<{ amount: string; dueDate: string }[]>([]);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("EFECTIVO");
  const [discountInput, setDiscountInput] = useState("");
  const [amountPaidInput, setAmountPaidInput] = useState("");
  const [notes, setNotes] = useState("");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [completedSale, setCompletedSale] = useState<DemoSale | null>(null);

  const [convertingSale, setConvertingSale] = useState<DemoSale | null>(null);
  const [convDocType, setConvDocType] = useState<"03" | "01">("03");
  const [convCustDocType, setConvCustDocType] = useState("1");
  const [convCustDocNum, setConvCustDocNum] = useState("");
  const [convCustName, setConvCustName] = useState("");
  const [convCustAddress, setConvCustAddress] = useState("");

  const [cancellingSale, setCancellingSale] = useState<DemoSale | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    if (!selectedCustomerId && state.customers.length > 0) {
      setSelectedCustomerId(state.customers[0].id);
    }
  }, [state.customers, selectedCustomerId]);

  const getProductValidTotal = useCallback(
    (productId: string) => {
      const batches = state.batches.filter(
        (b) => b.productId === productId && !isDemoBatchExpired(b)
      );
      const bIds = new Set(batches.map((b) => b.id));
      return state.stocks
        .filter((s) => bIds.has(s.batchId) && s.quantityBase > 0)
        .reduce((sum, s) => sum + s.quantityBase, 0);
    },
    [state.batches, state.stocks]
  );

  const getProductBatchesFefo = useCallback(
    (productId: string) => {
      const batches = sortBatchesFefo(
        state.batches.filter(
          (b) => b.productId === productId && !isDemoBatchExpired(b)
        )
      );
      return batches.map((b) => {
        const stocks = state.stocks.filter(
          (s) => s.batchId === b.id && s.quantityBase > 0
        );
        const slotNames = stocks.map((s) => {
          const sl = allSlots.find((x) => x.id === s.slotId);
          return `${sl?.warehouseName ?? ""} · ${sl?.displayLabel ?? ""}`;
        });
        return {
          batch: b,
          totalBase: stocks.reduce((acc, s) => acc + s.quantityBase, 0),
          slotLabel: slotNames.join(" + "),
        };
      }).filter((x) => x.totalBase > 0);
    },
    [state.batches, state.stocks, allSlots]
  );

  const addProductToCart = useCallback(
    (product: DemoProduct, batchNumber?: string | null) => {
      setFeedback(null);
      const validTotal = getProductValidTotal(product.id);
      if (validTotal <= 0) {
        setFeedback({
          type: "error",
          text: `Stock agotado o vencido para "${product.name}".`,
        });
        return;
      }
      const defUnit =
        product.units.find((u) => u.isDefaultExit) ??
        product.units.find((u) => u.factorToBase === 1) ??
        product.units[0];
      if (!defUnit) return;

      let preferredBatchId: string | null = null;
      if (batchNumber) {
        const matched = state.batches.find(
          (b) =>
            b.productId === product.id &&
            b.batchNumber.toLowerCase() === batchNumber.toLowerCase()
        );
        if (matched && isDemoBatchExpired(matched)) {
          setFeedback({
            type: "error",
            text: `BLOQUEADO: El lote ${matched.batchNumber} de "${product.name}" está vencido.`,
          });
          return;
        }
        if (matched) preferredBatchId = matched.id;
      }

      const prev = cartRef.current;
      const usedBase = prev
        .filter((l) => l.productId === product.id)
        .reduce((sum, l) => {
          const u = product.units.find((x) => x.unitName === l.unitName);
          return sum + l.quantityInput * (u?.factorToBase ?? 1);
        }, 0);

      if (usedBase + defUnit.factorToBase > validTotal) {
        setFeedback({
          type: "error",
          text: `Stock vigente insuficiente para "${product.name}".`,
        });
        return;
      }

      const existingIdx = prev.findIndex(
        (l) =>
          l.productId === product.id &&
          l.unitName === defUnit.unitName &&
          l.preferredBatchId === preferredBatchId
      );
      if (existingIdx >= 0) {
        setCart(
          prev.map((l, idx) =>
            idx === existingIdx
              ? { ...l, quantityInput: l.quantityInput + 1 }
              : l
          )
        );
      } else {
        setCart([
          ...prev,
          {
            lineId: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: product.id,
            unitName: defUnit.unitName,
            quantityInput: 1,
            preferredBatchId,
          },
        ]);
      }

      setFeedback({
        type: "success",
        text: `+1 ${defUnit.unitName} de ${product.name} agregado al carrito.`,
      });
    },
    [getProductValidTotal, state.batches]
  );

  const handleScan = useCallback(
    (raw: string) => {
      const parsed = parseScannedProductCode(raw);
      if (!parsed.primaryCode) return;
      const keys = parsed.candidates.map((c) => c.toLowerCase());
      const prod = state.products.find((p) =>
        keys.some((k) =>
          [p.barcode, p.sku, p.qrCode].map((v) => v.toLowerCase()).includes(k)
        )
      );
      if (prod) {
        addProductToCart(prod, parsed.batchNumber);
        return;
      }

      const code = parsed.primaryCode.toUpperCase();
      const rack = state.warehouses
        .flatMap((w) => w.racks)
        .find((r) => r.qrCode === code || r.code === code);
      const slot = allSlots.find((s) => s.qrCode === code || s.code === code);
      let targetSlotIds: string[] = [];
      let title = "";
      if (slot) {
        targetSlotIds = [slot.id];
        title = `${slot.warehouseName} · ${slot.displayLabel}`;
      } else if (rack) {
        targetSlotIds = rack.shelves.flatMap((sh) => sh.slots.map((sl) => sl.id));
        title = rack.name;
      }

      if (targetSlotIds.length > 0) {
        const sSet = new Set(targetSlotIds);
        const batchIds = state.stocks
          .filter((st) => sSet.has(st.slotId) && st.quantityBase > 0)
          .map((st) => st.batchId);
        const prodIds = Array.from(
          new Set(
            state.batches
              .filter((b) => batchIds.includes(b.id) && !isDemoBatchExpired(b))
              .map((b) => b.productId)
          )
        );
        setScannedLocTitle(title);
        setScannedLocProductIds(prodIds);
        setFeedback({
          type: "success",
          text: `Ubicación ${title} escaneada (${prodIds.length} producto(s) vigente(s)).`,
        });
        return;
      }

      setFeedback({
        type: "error",
        text: `No se encontró producto ni puesto para "${parsed.primaryCode}".`,
      });
    },
    [state.products, state.warehouses, state.stocks, state.batches, allSlots, addProductToCart]
  );

  const initProdDone = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (initialProductCode && initProdDone.current !== initialProductCode) {
      initProdDone.current = initialProductCode;
      handleScan(initialProductCode);
    }
  }, [initialProductCode, handleScan]);

  const initSlotDone = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (initialSlotCode && initSlotDone.current !== initialSlotCode) {
      initSlotDone.current = initialSlotCode;
      handleScan(initialSlotCode);
    }
  }, [initialSlotCode, handleScan]);

  const cartSummary = useMemo(() => {
    let subtotal = 0;
    let hasStockError = false;

    const lines = cart
      .map((line) => {
        const product = state.products.find((p) => p.id === line.productId);
        if (!product) return null;
        const unit =
          product.units.find((u) => u.unitName === line.unitName) ??
          product.units[0];
        const factor = unit?.factorToBase ?? 1;
        const qtyBase = line.quantityInput * factor;
        const unitSalePrice = roundMoney(
          product.salePrice * factor,
          factor === 1 ? 4 : 2
        );
        const lineSubtotal = roundMoney(qtyBase * product.salePrice, 2);
        subtotal = roundMoney(subtotal + lineSubtotal, 2);
        const validTotalBase = getProductValidTotal(product.id);
        const overStock = qtyBase > validTotalBase;
        if (overStock) hasStockError = true;
        const batchesFefo = getProductBatchesFefo(product.id);
        const chosenBatch = line.preferredBatchId
          ? batchesFefo.find((x) => x.batch.id === line.preferredBatchId)
          : batchesFefo[0];

        return {
          line,
          product,
          unit,
          factor,
          qtyBase,
          unitSalePrice,
          lineSubtotal,
          validTotalBase,
          overStock,
          batchesFefo,
          chosenBatch,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const isCreditSale = receiptMode === "01" && paymentTermsType === "Credito";
    const discount = Math.max(0, roundMoney(Number(discountInput || 0), 2));
    const discountInvalid = discount > subtotal;
    const total = roundMoney(Math.max(0, subtotal - discount), 2);
    const amountPaidNum = isCreditSale
      ? 0
      : amountPaidInput.trim() === ""
        ? total
        : roundMoney(Number(amountPaidInput || 0), 2);
    const cashShort =
      !isCreditSale &&
      paymentMethod === "EFECTIVO" &&
      amountPaidInput.trim() !== "" &&
      amountPaidNum < total;
    const change =
      !isCreditSale && paymentMethod === "EFECTIVO"
        ? roundMoney(Math.max(0, amountPaidNum - total), 2)
        : 0;

    const sunatBreakdown = calculateSunatBreakdown({
      items: lines.map((r) => ({
        productId: r.product.id,
        sku: r.product.sku,
        description: r.product.name,
        unitCode: inferSunatUnitCode(
          r.unit?.unitName ?? r.product.baseUnitName,
          r.unit?.sunatUnitCode
        ),
        unitLabel: r.unit?.unitName ?? r.product.baseUnitName,
        quantity: r.line.quantityInput,
        unitSalePrice: r.unitSalePrice,
        lineGrossTotal: r.lineSubtotal,
        igvType: r.product.igvType ?? "10",
      })),
      globalDiscount: discount,
      igvPercent: state.fiscalCompany.igvPercent,
    });

    return {
      lines,
      subtotal,
      discount,
      discountInvalid,
      total,
      amountPaidNum,
      cashShort,
      change,
      hasStockError,
      isCreditSale,
      sunatBreakdown,
    };
  }, [
    cart,
    state.products,
    state.fiscalCompany.igvPercent,
    getProductValidTotal,
    getProductBatchesFefo,
    receiptMode,
    paymentTermsType,
    discountInput,
    amountPaidInput,
    paymentMethod,
  ]);

  const activeSeriesForMode = useMemo(() => {
    if (receiptMode === "INTERNAL_NOTE") return [];
    return state.billingSeries.filter((s) => s.active && s.docType === receiptMode);
  }, [state.billingSeries, receiptMode]);

  const selectedCustomerObj = useMemo(
    () => state.customers.find((c) => c.id === selectedCustomerId) ?? null,
    [state.customers, selectedCustomerId]
  );

  const filteredCustomers = useMemo(() => {
    const t = customerSearch.trim().toLowerCase();
    if (!t) return state.customers;
    return state.customers.filter(
      (c) =>
        c.name.toLowerCase().includes(t) ||
        (c.document ?? "").toLowerCase().includes(t)
    );
  }, [state.customers, customerSearch]);

  const fiscalValidation = useMemo(() => {
    if (receiptMode === "INTERNAL_NOTE") return { ok: true as const, error: undefined };
    const custName =
      customerMode === "EXISTING"
        ? selectedCustomerObj?.name ?? ""
        : newCustomerName.trim();
    const custDoc =
      customerMode === "EXISTING"
        ? selectedCustomerObj?.document ?? null
        : newCustomerDoc.trim() || null;
    const custType =
      customerMode === "EXISTING"
        ? selectedCustomerObj?.docType ?? null
        : newCustomerDocType;
    if (!custName) return { ok: true as const, error: undefined };
    return validateCustomerForFiscalDoc({
      fiscalDocType: receiptMode,
      customerDocType: custType,
      customerDocNumber: custDoc,
      customerName: custName,
      totalAmount: cartSummary.total,
    });
  }, [
    receiptMode,
    customerMode,
    selectedCustomerObj,
    newCustomerName,
    newCustomerDoc,
    newCustomerDocType,
    cartSummary.total,
  ]);

  const filteredCatalog = useMemo(() => {
    const t = catalogFilter.trim().toLowerCase();
    const list = t
      ? state.products.filter(
          (p) =>
            p.name.toLowerCase().includes(t) ||
            p.sku.toLowerCase().includes(t) ||
            p.barcode.toLowerCase().includes(t) ||
            p.genericName.toLowerCase().includes(t)
        )
      : state.products;
    return list;
  }, [state.products, catalogFilter]);

  function handleSubmitSale(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;
    if (!fiscalValidation.ok) {
      setFeedback({ type: "error", text: fiscalValidation.error || "Datos SUNAT inválidos." });
      return;
    }

    const res = recordSale({
      customerId: customerMode === "EXISTING" ? selectedCustomerId : null,
      customerName: customerMode === "NEW" ? newCustomerName : undefined,
      customerDocType: customerMode === "NEW" ? newCustomerDocType : undefined,
      customerDoc: customerMode === "NEW" ? newCustomerDoc : undefined,
      customerPhone: customerMode === "NEW" ? newCustomerPhone : undefined,
      customerAddress: customerMode === "NEW" ? newCustomerAddress : undefined,
      paymentMethod,
      discount: cartSummary.discount,
      amountPaid:
        !cartSummary.isCreditSale &&
        paymentMethod === "EFECTIVO" &&
        amountPaidInput.trim() !== ""
          ? cartSummary.amountPaidNum
          : null,
      notes: notes.trim() || null,
      billing:
        receiptMode !== "INTERNAL_NOTE"
          ? {
              receiptMode,
              seriesId: selectedSeriesId || activeSeriesForMode[0]?.id || null,
              paymentTermsType: receiptMode === "01" ? paymentTermsType : "Contado",
              installments:
                receiptMode === "01" && paymentTermsType === "Credito"
                  ? installments.map((c) => ({
                      amount: Number(c.amount),
                      dueDate: c.dueDate,
                    }))
                  : [],
            }
          : null,
      items: cart.map((l) => ({
        productId: l.productId,
        unitName: l.unitName,
        quantityInput: l.quantityInput,
        preferredBatchId: l.preferredBatchId,
      })),
    });

    if (!res.ok || !res.sale) {
      setFeedback({ type: "error", text: res.error || "Error registrando venta." });
      return;
    }

    setCompletedSale(res.sale);
    setCart([]);
    setDiscountInput("");
    setAmountPaidInput("");
    setNotes("");
    setPaymentTermsType("Contado");
    setInstallments([]);
    setCustomerMode("EXISTING");
    if (res.sale.customerId) setSelectedCustomerId(res.sale.customerId);
    const fd = res.sale.fiscalDocuments?.[0];
    setFeedback({
      type: "success",
      text: fd
        ? `Venta ${res.sale.code} + ${fd.fullNumber} ACEPTADO (Simulador Greenter) por ${formatPEN(res.sale.total)}.`
        : `Venta ${res.sale.code} registrada por ${formatPEN(res.sale.total)}.`,
    });
  }

  return (
    <div className="space-y-4">
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <ShoppingCart className="w-6 h-6 text-teal-600" />
              Módulo de Ventas POS + Escáner Rápido
            </h1>
            <p className="text-sm text-slate-500">
              Cobro conectado con FEFO automático, cliente registrado y facturación electrónica SUNAT con QR
            </p>
          </div>
          <Link
            href="/billing/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold"
          >
            <Receipt className="w-4 h-4 text-teal-600" />
            Bandeja Facturación SUNAT
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 max-w-md bg-slate-200/70 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => setTab("POS")}
          className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === "POS" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600"
          }`}
        >
          <Receipt className="w-4 h-4" />
          Nueva Venta ({cart.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("HISTORY")}
          className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === "HISTORY" ? "bg-white text-teal-700 shadow-sm" : "text-slate-600"
          }`}
        >
          <History className="w-4 h-4" />
          Historial ({state.sales.length})
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-2xl border text-sm font-medium flex items-start gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {completedSale && tab === "POS" && (
        <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-md space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs text-emerald-300 font-bold uppercase">
                Venta registrada en Demo
              </div>
              <div className="text-lg font-bold">
                {completedSale.code} · {formatPEN(completedSale.total)}
              </div>
              {completedSale.fiscalDocuments?.[0] && (
                <div className="text-xs text-teal-200 mt-1">
                  SUNAT Demo: <strong>{completedSale.fiscalDocuments[0].fullNumber}</strong> · ACEPTADO · QR generado
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadSaleTicketPdf(
                    completedSale,
                    state.fiscalCompany.razonSocial,
                    "TICKET_80",
                    state.fiscalCompany
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Ticket QR (80mm)
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadSaleTicketPdf(
                    completedSale,
                    state.fiscalCompany.razonSocial,
                    "A4",
                    state.fiscalCompany
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Comprobante A4 QR
              </button>
              <button
                type="button"
                onClick={() => setCompletedSale(null)}
                className="px-3 py-2 rounded-xl bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "POS" ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-7 space-y-4 min-w-0">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!scanInput.trim()) return;
                  handleScan(scanInput);
                  setScanInput("");
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <div className="relative flex-1 min-w-0">
                  <Barcode className="w-4 h-4 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={scanInputRef}
                    value={scanInput}
                    onChange={(e) => setScanInput(e.target.value)}
                    placeholder="Escanea código de barras, QR de producto o QR de estante..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Agregar
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCamera((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer whitespace-nowrap ${
                      showCamera
                        ? "bg-red-50 text-red-700 border-red-200"
                        : "bg-teal-600 text-white border-teal-600"
                    }`}
                  >
                    <Camera className="w-4 h-4" />
                    {showCamera ? "Cerrar Cámara" : "Cámara / Foto"}
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-500 font-semibold">Simular escaneo rápido:</span>
                <button
                  type="button"
                  onClick={() => handleScan("7750101000011")}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer"
                >
                  + Paracetamol 500mg
                </button>
                <button
                  type="button"
                  onClick={() => handleScan("7750101000035")}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer"
                >
                  + Ibuprofeno 400mg
                </button>
                <button
                  type="button"
                  onClick={() => handleScan("ALM01-ESTA")}
                  className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-semibold cursor-pointer"
                >
                  <QrCode className="w-3 h-3 inline mr-1" />
                  QR Estante A
                </button>
              </div>

              {showCamera && (
                <CameraScanner
                  autoStart
                  mobileAutoStart
                  compact
                  title="Escaneo continuo para Ventas Demo"
                  placeholder="Código de barras o QR..."
                  onScan={handleScan}
                />
              )}

              {scannedLocTitle && (
                <div className="p-3 rounded-xl bg-slate-900 text-white space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-teal-300">
                      Ubicación: {scannedLocTitle}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setScannedLocTitle(null);
                        setScannedLocProductIds([]);
                      }}
                      className="text-xs text-slate-300 underline cursor-pointer"
                    >
                      Ocultar
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {scannedLocProductIds.map((pid) => {
                      const prod = state.products.find((p) => p.id === pid);
                      if (!prod) return null;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => addProductToCart(prod)}
                          className="text-left p-2 rounded-lg bg-slate-800 hover:bg-teal-700 text-xs font-semibold cursor-pointer"
                        >
                          + {prod.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={catalogFilter}
                    onChange={(e) => setCatalogFilter(e.target.value)}
                    placeholder="Buscar producto del catálogo..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                  {filteredCatalog.map((p) => {
                    const validBase = getProductValidTotal(p.id);
                    const defUnit =
                      p.units.find((u) => u.isDefaultExit) ?? p.units[0];
                    const defPrice = roundMoney(
                      p.salePrice * (defUnit?.factorToBase ?? 1),
                      (defUnit?.factorToBase ?? 1) === 1 ? 4 : 2
                    );
                    const fefoList = getProductBatchesFefo(p.id);
                    const first = fefoList[0];
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={validBase <= 0}
                        onClick={() => addProductToCart(p)}
                        className={`min-w-0 text-left p-2.5 rounded-xl border transition flex flex-col justify-between gap-1 ${
                          validBase <= 0
                            ? "bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed"
                            : "bg-white border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 cursor-pointer"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-xs text-slate-900 line-clamp-1">
                            {p.name}
                          </span>
                          <span className="font-bold text-xs text-emerald-700 shrink-0">
                            {formatPEN(defPrice, {
                              unitPrecision: (defUnit?.factorToBase ?? 1) === 1,
                            })}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center justify-between gap-1">
                          <span>
                            {defUnit?.unitName ?? p.baseUnitName} · Disp:{" "}
                            <strong>{validBase}</strong> {p.baseUnitName}
                          </span>
                        </div>
                        {first && (
                          <div className="text-[10px] text-teal-800 leading-snug line-clamp-2">
                            FEFO: {first.slotLabel} ({first.batch.batchNumber})
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm md:text-base text-slate-900">
                  Carrito de Venta ({cart.length} ítem{cart.length === 1 ? "" : "s"})
                </h2>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-xs text-red-600 hover:underline font-semibold cursor-pointer"
                  >
                    Vaciar carrito
                  </button>
                )}
              </div>

              {cartSummary.lines.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  Escanea o toca un producto arriba para comenzar la venta.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {cartSummary.lines.map((row) => {
                    const { line, product } = row;
                    return (
                      <div
                        key={line.lineId}
                        className={`p-3 rounded-xl border space-y-2 ${
                          row.overStock
                            ? "bg-red-50 border-red-300"
                            : "bg-slate-50/70 border-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-slate-900 flex flex-wrap items-center gap-1.5">
                              <span>{product.name}</span>
                              {product.requiresColdChain && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-semibold inline-flex items-center gap-0.5">
                                  <Snowflake className="w-3 h-3" /> Frío
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              SKU: {product.sku} · Base: {row.qtyBase}{" "}
                              {product.baseUnitName} (Disp: {row.validTotalBase})
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <div className="font-bold text-sm text-slate-900">
                                {formatPEN(row.lineSubtotal)}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {formatPEN(row.unitSalePrice, {
                                  unitPrecision: row.factor === 1,
                                })}{" "}
                                c/u
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.filter((l) => l.lineId !== line.lineId)
                                )
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="inline-flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.map((l) =>
                                    l.lineId === line.lineId
                                      ? {
                                          ...l,
                                          quantityInput: Math.max(1, l.quantityInput - 1),
                                        }
                                      : l
                                  )
                                )
                              }
                              className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 cursor-pointer shrink-0"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              value={line.quantityInput}
                              onChange={(e) =>
                                setCart((prev) =>
                                  prev.map((l) =>
                                    l.lineId === line.lineId
                                      ? {
                                          ...l,
                                          quantityInput: Math.max(1, Number(e.target.value) || 1),
                                        }
                                      : l
                                  )
                                )
                              }
                              className="w-14 text-center px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold shrink-0"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.map((l) =>
                                    l.lineId === line.lineId
                                      ? { ...l, quantityInput: l.quantityInput + 1 }
                                      : l
                                  )
                                )
                              }
                              className="p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 cursor-pointer shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <select
                            value={line.unitName}
                            onChange={(e) =>
                              setCart((prev) =>
                                prev.map((l) =>
                                  l.lineId === line.lineId
                                    ? { ...l, unitName: e.target.value }
                                    : l
                                )
                              )
                            }
                            className="min-w-[160px] flex-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold truncate"
                          >
                            {product.units.map((u) => (
                              <option key={u.unitName} value={u.unitName}>
                                {u.unitName} ({u.factorToBase} {product.baseUnitName}) —{" "}
                                {formatPEN(
                                  roundMoney(
                                    product.salePrice * u.factorToBase,
                                    u.factorToBase === 1 ? 4 : 2
                                  ),
                                  { unitPrecision: u.factorToBase === 1 }
                                )}
                              </option>
                            ))}
                          </select>

                          <select
                            value={line.preferredBatchId ?? ""}
                            onChange={(e) =>
                              setCart((prev) =>
                                prev.map((l) =>
                                  l.lineId === line.lineId
                                    ? {
                                        ...l,
                                        preferredBatchId: e.target.value || null,
                                      }
                                    : l
                                )
                              )
                            }
                            className="w-full sm:w-auto sm:flex-1 sm:min-w-[175px] px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs truncate"
                          >
                            <option value="">Lote FEFO Automático</option>
                            {row.batchesFefo.map((x) => (
                              <option key={x.batch.id} value={x.batch.id}>
                                {x.batch.batchNumber} (
                                {x.batch.expirationDate
                                  ? `Vence ${formatCalendarDatePe(x.batch.expirationDate)}`
                                  : "Sin venc."}
                                )
                              </option>
                            ))}
                          </select>
                        </div>

                        {row.chosenBatch && (
                          <div className="text-[11px] text-teal-900 bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                            <span>
                              <strong>Sacar de:</strong> {row.chosenBatch.slotLabel} · Lote{" "}
                              {row.chosenBatch.batch.batchNumber} (Vence{" "}
                              {formatCalendarDatePe(row.chosenBatch.batch.expirationDate)})
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <form
            onSubmit={handleSubmitSale}
            className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 md:p-5 shadow-sm space-y-4 xl:sticky xl:top-4 min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold text-base text-slate-900">
                Cobro y Comprobante
              </h2>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600">
                SUNAT {state.fiscalCompany.environment} (Demo)
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase text-slate-500">
                Tipo de Comprobante
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["INTERNAL_NOTE", "03", "01"] as ReceiptMode[]).map((modeOpt) => (
                  <button
                    key={modeOpt}
                    type="button"
                    onClick={() => {
                      setReceiptMode(modeOpt);
                      setSelectedSeriesId("");
                      if (modeOpt !== "01") setPaymentTermsType("Contado");
                    }}
                    className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                      receiptMode === modeOpt
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-300"
                    }`}
                  >
                    {modeOpt === "INTERNAL_NOTE"
                      ? "Nota de Venta"
                      : modeOpt === "03"
                        ? "Boleta (03)"
                        : "Factura (01)"}
                  </button>
                ))}
              </div>
              {receiptMode !== "INTERNAL_NOTE" && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-sky-50 border border-sky-200 text-sky-900 rounded-xl px-2.5 py-1.5">
                  <span>{RECEIPT_MODE_LABELS[receiptMode]} · Simulación Greenter XML+QR</span>
                  {activeSeriesForMode.length > 0 && (
                    <select
                      value={selectedSeriesId || activeSeriesForMode[0].id}
                      onChange={(e) => setSelectedSeriesId(e.target.value)}
                      className="px-2 py-0.5 rounded border border-sky-300 bg-white font-mono text-[11px]"
                    >
                      {activeSeriesForMode.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.series}-{String(s.nextCorrelative).padStart(6, "0")}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase text-slate-500">
                Cliente Registrado <span className="text-red-600">*</span>
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCustomerMode("EXISTING")}
                  className={`py-1.5 rounded-lg cursor-pointer ${
                    customerMode === "EXISTING"
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-600"
                  }`}
                >
                  Seleccionar ({state.customers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerMode("NEW")}
                  className={`py-1.5 rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer ${
                    customerMode === "NEW"
                      ? "bg-white text-teal-700 shadow-sm"
                      : "text-slate-600"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" /> Nuevo
                </button>
              </div>

              {customerMode === "EXISTING" ? (
                <div className="space-y-2">
                  <input
                    placeholder="Buscar cliente por nombre o DNI/RUC..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => {
                      setSelectedCustomerId(e.target.value);
                      setEditingFiscal(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    {filteredCustomers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.document ? ` · ${c.document}` : ""}
                      </option>
                    ))}
                  </select>
                  {selectedCustomerObj &&
                    receiptMode !== "INTERNAL_NOTE" &&
                    !fiscalValidation.ok && (
                      <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 space-y-2 text-xs text-red-800">
                        <div>{fiscalValidation.error}</div>
                        {!editingFiscal ? (
                          <button
                            type="button"
                            onClick={() => {
                              setFixDocType(receiptMode === "01" ? "6" : "1");
                              setFixDocNum(selectedCustomerObj.document ?? "");
                              setFixAddress(selectedCustomerObj.address ?? "");
                              setEditingFiscal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-red-700 text-white font-bold cursor-pointer"
                          >
                            Completar RUC/DNI del cliente
                          </button>
                        ) : (
                          <div className="space-y-1.5 bg-white p-2 rounded-lg text-slate-900">
                            <div className="grid grid-cols-3 gap-1.5">
                              <select
                                value={fixDocType}
                                onChange={(e) => setFixDocType(e.target.value)}
                                className="px-2 py-1.5 rounded border border-slate-300 text-xs"
                              >
                                {SUNAT_CUSTOMER_DOC_OPTIONS.map((o) => (
                                  <option key={o.code} value={o.code}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                              <input
                                value={fixDocNum}
                                onChange={(e) => setFixDocNum(e.target.value)}
                                placeholder="DNI / RUC"
                                className="col-span-2 px-2 py-1.5 rounded border border-slate-300 text-xs font-mono"
                              />
                            </div>
                            <input
                              value={fixAddress}
                              onChange={(e) => setFixAddress(e.target.value)}
                              placeholder="Dirección (opcional)"
                              className="w-full px-2 py-1.5 rounded border border-slate-300 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const r = updateCustomerFiscal({
                                  id: selectedCustomerObj.id,
                                  docType: fixDocType,
                                  document: fixDocNum.trim() || null,
                                  address: fixAddress.trim() || null,
                                });
                                if (!r.ok) setFeedback({ type: "error", text: r.error || "Error" });
                                else setEditingFiscal(false);
                              }}
                              className="w-full py-1.5 rounded bg-slate-900 text-white text-xs font-bold cursor-pointer"
                            >
                              Guardar Documento
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                </div>
              ) : (
                <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <input
                    placeholder="Nombre o Razón Social *"
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={newCustomerDocType}
                      onChange={(e) => setNewCustomerDocType(e.target.value)}
                      className="px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    >
                      {SUNAT_CUSTOMER_DOC_OPTIONS.map((o) => (
                        <option key={o.code} value={o.code}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder="DNI o RUC"
                      value={newCustomerDoc}
                      onChange={(e) => {
                        const v = e.target.value;
                        setNewCustomerDoc(v);
                        const inf = inferCustomerDocType(v);
                        if (inf !== "-") setNewCustomerDocType(inf);
                      }}
                      className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="Teléfono"
                      value={newCustomerPhone}
                      onChange={(e) => setNewCustomerPhone(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                    <input
                      placeholder="Dirección"
                      value={newCustomerAddress}
                      onChange={(e) => setNewCustomerAddress(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const res = registerCustomer({
                        name: newCustomerName,
                        docType: newCustomerDocType,
                        document: newCustomerDoc || null,
                        phone: newCustomerPhone || null,
                        address: newCustomerAddress || null,
                      });
                      if (!res.ok || !res.customer) {
                        setFeedback({ type: "error", text: res.error || "Error" });
                        return;
                      }
                      setSelectedCustomerId(res.customer.id);
                      setCustomerMode("EXISTING");
                      setNewCustomerName("");
                      setNewCustomerDoc("");
                    }}
                    className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Registrar y Seleccionar Cliente
                  </button>
                </div>
              )}
            </div>

            {receiptMode === "01" && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">
                    Forma de Pago SUNAT
                  </span>
                  <div className="flex gap-1">
                    {(["Contado", "Credito"] as const).map((pt) => (
                      <button
                        key={pt}
                        type="button"
                        onClick={() => {
                          setPaymentTermsType(pt);
                          if (pt === "Credito" && installments.length === 0 && cartSummary.total > 0) {
                            setInstallments([
                              { amount: cartSummary.total.toFixed(2), dueDate: defaultLimaDueDate(30) },
                            ]);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          paymentTermsType === pt
                            ? "bg-slate-900 text-white"
                            : "bg-white border border-slate-300 text-slate-700"
                        }`}
                      >
                        {pt === "Credito" ? "Crédito" : "Contado"}
                      </button>
                    ))}
                  </div>
                </div>
                {paymentTermsType === "Credito" && (
                  <div className="space-y-1.5">
                    {installments.map((c, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <span className="col-span-3 text-[11px] font-mono">
                          Cuota{String(idx + 1).padStart(3, "0")}
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          value={c.amount}
                          onChange={(e) =>
                            setInstallments((prev) =>
                              prev.map((x, j) => (j === idx ? { ...x, amount: e.target.value } : x))
                            )
                          }
                          className="col-span-4 px-2 py-1 rounded border border-slate-300 bg-white text-xs font-mono"
                        />
                        <input
                          type="date"
                          value={c.dueDate}
                          onChange={(e) =>
                            setInstallments((prev) =>
                              prev.map((x, j) => (j === idx ? { ...x, dueDate: e.target.value } : x))
                            )
                          }
                          className="col-span-4 px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setInstallments((prev) => prev.filter((_, j) => j !== idx))
                          }
                          className="col-span-1 text-red-600 text-xs font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {(["EFECTIVO", "YAPE_PLIN", "TARJETA", "TRANSFERENCIA"] as PaymentMethod[]).map(
                (pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setPaymentMethod(pm)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      paymentMethod === pm
                        ? "bg-teal-600 text-white border-teal-600"
                        : "bg-white text-slate-700 border-slate-300"
                    }`}
                  >
                    {PAYMENT_METHOD_LABELS[pm]}
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Descuento (S/)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              {!cartSummary.isCreditSale && paymentMethod === "EFECTIVO" ? (
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Recibido (S/)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={amountPaidInput}
                    onChange={(e) => setAmountPaidInput(e.target.value)}
                    placeholder={cartSummary.total.toFixed(2)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Nota (opcional)</label>
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Obs..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900 text-white space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-300 text-xs">
                <span>Subtotal bruto</span>
                <span>{formatPEN(cartSummary.subtotal)}</span>
              </div>
              {receiptMode !== "INTERNAL_NOTE" && (
                <div className="flex justify-between text-slate-300 text-xs">
                  <span>IGV ({state.fiscalCompany.igvPercent}% incluido)</span>
                  <span>{formatPEN(cartSummary.sunatBreakdown.igvAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-extrabold border-t border-slate-700 pt-1.5">
                <span>TOTAL</span>
                <span className="text-emerald-400">{formatPEN(cartSummary.total)}</span>
              </div>
              {!cartSummary.isCreditSale && paymentMethod === "EFECTIVO" && (
                <div className="flex justify-between text-xs text-teal-300">
                  <span>Vuelto</span>
                  <strong>{formatPEN(cartSummary.change)}</strong>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={cart.length === 0 || cartSummary.hasStockError || cartSummary.discountInvalid || cartSummary.cashShort}
              className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm cursor-pointer disabled:opacity-50"
            >
              Registrar Venta ({formatPEN(cartSummary.total)})
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-3">
          {state.sales.map((s) => {
            const fd = s.fiscalDocuments?.[0];
            return (
              <div
                key={s.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-teal-700">
                        {s.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          s.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {s.status === "COMPLETED" ? "COMPLETADA" : "ANULADA"}
                      </span>
                      {fd && (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-mono font-bold">
                          {fd.fullNumber} · ACEPTADO SUNAT (Demo)
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Cliente: <strong>{s.customerName}</strong>
                      {s.customerDoc ? ` (${s.customerDoc})` : ""} ·{" "}
                      {new Date(s.createdAt).toLocaleString("es-PE", {
                        timeZone: "America/Lima",
                      })}
                    </div>
                  </div>
                  <div className="text-right font-extrabold text-base text-slate-900">
                    {formatPEN(s.total)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      downloadSaleTicketPdf(
                        s,
                        state.fiscalCompany.razonSocial,
                        "TICKET_80",
                        state.fiscalCompany
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Ticket QR
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadSaleTicketPdf(
                        s,
                        state.fiscalCompany.razonSocial,
                        "A4",
                        state.fiscalCompany
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    A4 QR
                  </button>
                  {s.status === "COMPLETED" && !fd && (
                    <button
                      type="button"
                      onClick={() => {
                        const inf = inferCustomerDocType(s.customerDoc);
                        setConvertingSale(s);
                        setConvDocType(inf === "6" ? "01" : "03");
                        setConvCustDocType(inf === "-" ? "1" : inf);
                        setConvCustDocNum(s.customerDoc ?? "");
                        setConvCustName(s.customerName);
                        setConvCustAddress("");
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      Emitir Boleta / Factura
                    </button>
                  )}
                  {s.status === "COMPLETED" && canCancel && !fd && (
                    <button
                      type="button"
                      onClick={() => {
                        setCancellingSale(s);
                        setCancelReason("");
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-300 bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Anular Venta
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {convertingSale && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = convertSaleToFiscal({
                saleId: convertingSale.id,
                docType: convDocType,
                customerDocType: convCustDocType,
                customerDocNumber: convCustDocNum.trim() || null,
                customerName: convCustName.trim(),
                customerAddress: convCustAddress.trim() || null,
              });
              if (!res.ok) {
                setFeedback({ type: "error", text: res.error || "Error" });
                return;
              }
              setConvertingSale(null);
              setFeedback({
                type: "success",
                text: `Comprobante ${res.fiscalDocument?.fullNumber ?? ""} generado con QR SUNAT (Demo).`,
              });
            }}
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-3"
          >
            <h3 className="font-bold text-slate-900 text-base">
              Emitir Comprobante SUNAT para {convertingSale.code}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(["03", "01"] as const).map((dt) => (
                <button
                  key={dt}
                  type="button"
                  onClick={() => {
                    setConvDocType(dt);
                    if (dt === "01") setConvCustDocType("6");
                  }}
                  className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    convDocType === dt
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-300"
                  }`}
                >
                  {dt === "03" ? "Boleta (03)" : "Factura (01)"}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={convCustDocType}
                onChange={(e) => setConvCustDocType(e.target.value)}
                className="px-2 py-2 rounded-xl border border-slate-300 text-xs"
              >
                {SUNAT_CUSTOMER_DOC_OPTIONS.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                value={convCustDocNum}
                onChange={(e) => setConvCustDocNum(e.target.value)}
                placeholder={convDocType === "01" ? "RUC 11 dígitos" : "DNI"}
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            <input
              required
              value={convCustName}
              onChange={(e) => setConvCustName(e.target.value)}
              placeholder="Nombre / Razón Social"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            {convDocType === "01" && (
              <input
                value={convCustAddress}
                onChange={(e) => setConvCustAddress(e.target.value)}
                placeholder="Dirección fiscal (opcional)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConvertingSale(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
              >
                Emitir y Firmar Demo
              </button>
            </div>
          </form>
        </div>
      )}

      {cancellingSale && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = cancelSale(cancellingSale.id, cancelReason.trim() || "Anulación demo");
              if (!res.ok) setFeedback({ type: "error", text: res.error || "Error" });
              else setFeedback({ type: "success", text: `Venta ${cancellingSale.code} anulada y stock devuelto.` });
              setCancellingSale(null);
            }}
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-3"
          >
            <h3 className="font-bold text-slate-900 text-base">
              Anular Venta {cancellingSale.code}
            </h3>
            <input
              required
              autoFocus
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Motivo de anulación..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancellingSale(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
              >
                Confirmar Anulación
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
