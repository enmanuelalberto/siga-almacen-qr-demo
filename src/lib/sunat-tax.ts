import { roundMoney } from "./pricing";
import { amountInWordsPEN } from "./amount-in-words";
import {
  getTributoByAfectacion,
  normalizeIgvType,
  SunatIgvType,
} from "./sunat-catalogs";

export interface SunatTaxInputItem {
  productId?: string | null;
  sku: string;
  description: string;
  unitCode: string;
  unitLabel: string;
  quantity: number;
  /** Precio unitario final (incluye IGV si igvType === "10"). */
  unitSalePrice: number;
  /** Total bruto exacto de la linea antes de descuento global (evita desfase cuando factorToBase > 1 y salePrice tiene 4 decimales). */
  lineGrossTotal?: number;
  igvType: string;
}

export interface SunatComputedItem {
  lineNumber: number;
  productId: string | null;
  sku: string;
  description: string;
  unitCode: string;
  unitLabel: string;
  quantity: number;
  igvType: SunatIgvType;
  igvPercent: number;
  valorUnitario: number;
  precioUnitario: number;
  discountAmount: number;
  valorVenta: number;
  baseIgv: number;
  igvAmount: number;
  totalTaxes: number;
  lineTotal: number;
}

export interface SunatTaxBreakdown {
  items: SunatComputedItem[];
  opGravadas: number;
  opExoneradas: number;
  opInafectas: number;
  discountTotal: number;
  igvAmount: number;
  totalTaxes: number;
  valorVenta: number;
  subTotal: number;
  totalAmount: number;
  legend1000: string;
}

/**
 * Calcula el desglose tributario SUNAT UBL 2.1 partiendo del precio final (con IGV incluido en Gravados).
 * Garantiza cuadre exacto al centimo: opGravadas + opExoneradas + opInafectas + igvAmount === totalAmount.
 */
export function calculateSunatBreakdown(params: {
  items: SunatTaxInputItem[];
  globalDiscount?: number;
  igvPercent?: number;
  currency?: string;
}): SunatTaxBreakdown {
  const igvPercent = Number.isFinite(Number(params.igvPercent))
    ? Number(params.igvPercent)
    : 18;
  const igvRate = igvPercent / 100;
  const currency = params.currency ?? "PEN";

  const grossPerLine = params.items.map((it) =>
    it.lineGrossTotal !== undefined
      ? roundMoney(it.lineGrossTotal, 2)
      : roundMoney(it.quantity * it.unitSalePrice, 2)
  );
  const sumGross = roundMoney(
    grossPerLine.reduce((acc, g) => acc + g, 0),
    2
  );
  const cleanDiscount = Math.min(
    sumGross,
    Math.max(0, roundMoney(Number(params.globalDiscount ?? 0), 2))
  );

  // Distribuir descuento global proporcionalmente sobre lineas para mantener cuadre UBL exacto
  const lineDiscounts = grossPerLine.map(() => 0);
  if (cleanDiscount > 0 && sumGross > 0) {
    let allocated = 0;
    let largestIdx = 0;
    for (let i = 0; i < grossPerLine.length; i++) {
      if (grossPerLine[i] > grossPerLine[largestIdx]) largestIdx = i;
      const share = roundMoney((grossPerLine[i] / sumGross) * cleanDiscount, 2);
      lineDiscounts[i] = Math.min(grossPerLine[i], share);
      allocated = roundMoney(allocated + lineDiscounts[i], 2);
    }
    const diff = roundMoney(cleanDiscount - allocated, 2);
    if (diff !== 0) {
      lineDiscounts[largestIdx] = roundMoney(
        Math.max(
          0,
          Math.min(grossPerLine[largestIdx], lineDiscounts[largestIdx] + diff)
        ),
        2
      );
    }
  }

  let opGravadas = 0;
  let opExoneradas = 0;
  let opInafectas = 0;
  let totalIgv = 0;

  const computedItems: SunatComputedItem[] = params.items.map((item, idx) => {
    const igvType = normalizeIgvType(item.igvType);
    const tributo = getTributoByAfectacion(igvType);
    const grossLine = grossPerLine[idx];
    const lineDiscount = lineDiscounts[idx];
    const lineTotal = roundMoney(Math.max(0, grossLine - lineDiscount), 2);
    const lineQty = Math.max(0.0001, item.quantity);

    const baseEffectiveUnitPrice =
      item.lineGrossTotal !== undefined
        ? roundMoney(lineTotal / lineQty, 6)
        : lineDiscount > 0
          ? roundMoney(lineTotal / lineQty, 6)
          : roundMoney(item.unitSalePrice, 4);

    let valorVenta = lineTotal;
    let igvAmount = 0;
    let valorUnitario = roundMoney(baseEffectiveUnitPrice, 6);
    const precioUnitario = roundMoney(baseEffectiveUnitPrice, 4);
    const itemIgvPercent = tributo.isTaxableIgv ? igvPercent : 0;

    if (tributo.isTaxableIgv && igvRate > 0) {
      valorVenta = roundMoney(lineTotal / (1 + igvRate), 2);
      igvAmount = roundMoney(lineTotal - valorVenta, 2);
      valorUnitario = roundMoney(baseEffectiveUnitPrice / (1 + igvRate), 6);
    }

    if (igvType === "10") {
      opGravadas = roundMoney(opGravadas + valorVenta, 2);
      totalIgv = roundMoney(totalIgv + igvAmount, 2);
    } else if (igvType === "20") {
      opExoneradas = roundMoney(opExoneradas + valorVenta, 2);
    } else {
      opInafectas = roundMoney(opInafectas + valorVenta, 2);
    }

    return {
      lineNumber: idx + 1,
      productId: item.productId ?? null,
      sku: item.sku,
      description: item.description,
      unitCode: item.unitCode,
      unitLabel: item.unitLabel,
      quantity: item.quantity,
      igvType,
      igvPercent: itemIgvPercent,
      valorUnitario,
      precioUnitario,
      discountAmount: lineDiscount,
      valorVenta,
      baseIgv: valorVenta,
      igvAmount,
      totalTaxes: igvAmount,
      lineTotal,
    };
  });

  const valorVenta = roundMoney(opGravadas + opExoneradas + opInafectas, 2);
  const totalAmount = roundMoney(valorVenta + totalIgv, 2);

  return {
    items: computedItems,
    opGravadas,
    opExoneradas,
    opInafectas,
    discountTotal: cleanDiscount,
    igvAmount: totalIgv,
    totalTaxes: totalIgv,
    valorVenta,
    subTotal: totalAmount,
    totalAmount,
    legend1000: amountInWordsPEN(totalAmount, currency),
  };
}
