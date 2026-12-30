export type FiscalDocType = "01" | "03" | "07" | "08" | "RA" | "RC";
export type ReceiptMode = "INTERNAL_NOTE" | "03" | "01";
export type SunatIgvType = "10" | "20" | "30";
export type SunatCustomerDocType = "6" | "1" | "4" | "7" | "0" | "-";

export const SUNAT_DOC_TYPE_LABELS: Record<string, string> = {
  "01": "Factura Electrónica",
  "03": "Boleta de Venta Electrónica",
  "07": "Nota de Crédito Electrónica",
  "08": "Nota de Débito Electrónica",
  RA: "Comunicación de Baja",
  RC: "Resumen Diario de Boletas",
};

export const RECEIPT_MODE_LABELS: Record<ReceiptMode, string> = {
  INTERNAL_NOTE: "Nota de Venta (Interna)",
  "03": "Boleta Electrónica (03)",
  "01": "Factura Electrónica (01)",
};

export const SUNAT_IGV_TYPE_OPTIONS: {
  code: SunatIgvType;
  label: string;
  shortLabel: string;
}[] = [
  {
    code: "10",
    label: "10 - Gravado Operación Onerosa (18% IGV incluido en precio)",
    shortLabel: "Gravado (IGV 18%)",
  },
  {
    code: "20",
    label: "20 - Exonerado Operación Onerosa (0% IGV)",
    shortLabel: "Exonerado (0%)",
  },
  {
    code: "30",
    label: "30 - Inafecto Operación Onerosa (0% IGV)",
    shortLabel: "Inafecto (0%)",
  },
];

export const SUNAT_CUSTOMER_DOC_OPTIONS: {
  code: SunatCustomerDocType;
  label: string;
}[] = [
  { code: "1", label: "1 - DNI" },
  { code: "6", label: "6 - RUC" },
  { code: "4", label: "4 - Carné de Extranjería" },
  { code: "7", label: "7 - Pasaporte" },
  { code: "0", label: "0 - Doc. Trib. No Domiciliado" },
  { code: "-", label: "- - Sin documento (Boleta <= S/ 700)" },
];

export const SUNAT_UNIT_OPTIONS: { code: string; label: string }[] = [
  { code: "NIU", label: "NIU - Unidad (Bienes)" },
  { code: "BX", label: "BX - Caja" },
  { code: "PK", label: "PK - Paquete / Blíster" },
  { code: "BO", label: "BO - Botella / Frasco" },
  { code: "BG", label: "BG - Bolsa" },
  { code: "SA", label: "SA - Saco / Sobre" },
  { code: "TU", label: "TU - Tubo" },
  { code: "ZZ", label: "ZZ - Servicio" },
];

// Catálogo N° 09 - Motivos de Nota de Crédito
export const SUNAT_CREDIT_NOTE_REASONS: { code: string; label: string }[] = [
  { code: "01", label: "01 - Anulación de la operación" },
  { code: "02", label: "02 - Anulación por error en el RUC" },
  { code: "03", label: "03 - Corrección por error en la descripción" },
  { code: "04", label: "04 - Descuento global" },
  { code: "05", label: "05 - Descuento por ítem" },
  { code: "06", label: "06 - Devolución total" },
  { code: "07", label: "07 - Devolución por ítem" },
  { code: "08", label: "08 - Bonificación" },
  { code: "09", label: "09 - Disminución en el valor" },
  { code: "10", label: "10 - Otros conceptos" },
  { code: "11", label: "11 - Ajustes de operaciones de exportación" },
  { code: "12", label: "12 - Ajustes afectos al IVAP" },
  { code: "13", label: "13 - Corrección o modificación del monto neto pendiente de pago y/o fechas de vencimiento de cuotas" },
];

// Equivalente a Greenter\Xml\Filter\TributoFunction (Catálogo 07 -> Catálogo 05)
export function getTributoByAfectacion(igvType: string): {
  id: string;
  code: string;
  name: string;
  isTaxableIgv: boolean;
} {
  switch (String(igvType)) {
    case "10":
      return { id: "1000", code: "VAT", name: "IGV", isTaxableIgv: true };
    case "20":
      return { id: "9997", code: "VAT", name: "EXO", isTaxableIgv: false };
    case "30":
      return { id: "9998", code: "FRE", name: "INA", isTaxableIgv: false };
    default:
      return { id: "1000", code: "VAT", name: "IGV", isTaxableIgv: true };
  }
}

export function normalizeIgvType(raw: unknown): SunatIgvType {
  const val = String(raw ?? "10").trim();
  if (val === "20" || val === "30") return val;
  return "10";
}

export function getIgvShortLabel(igvType: string): string {
  const found = SUNAT_IGV_TYPE_OPTIONS.find((o) => o.code === igvType);
  return found ? found.shortLabel : "Gravado (IGV 18%)";
}

export function inferSunatUnitCode(
  unitName: string,
  explicitCode?: string | null
): string {
  const lower = unitName.trim().toLowerCase();
  const cleanExplicit = String(explicitCode ?? "").trim().toUpperCase();
  // Si el código guardado es el default genérico "NIU", inferimos BX/PK/BO si el nombre de la presentación lo indica
  if (cleanExplicit && cleanExplicit !== "NIU" && /^[A-Z0-9]{2,4}$/.test(cleanExplicit)) {
    return cleanExplicit;
  }
  if (lower.includes("caja") || lower.includes("box")) return "BX";
  if (
    lower.includes("blister") ||
    lower.includes("blíster") ||
    lower.includes("paquete") ||
    lower.includes("pack")
  ) {
    return "PK";
  }
  if (lower.includes("frasco") || lower.includes("botella")) return "BO";
  if (lower.includes("bolsa")) return "BG";
  if (lower.includes("sobre")) return "SA";
  if (lower.includes("tubo")) return "TU";
  if (lower.includes("servicio")) return "ZZ";
  if (cleanExplicit && /^[A-Z0-9]{2,4}$/.test(cleanExplicit)) {
    return cleanExplicit;
  }
  return "NIU";
}

export function isValidSunatRuc(raw: string): boolean {
  const ruc = String(raw ?? "").trim();
  if (!/^(10|15|17|20)\d{9}$/.test(ruc)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += Number(ruc[i]) * weights[i];
  }
  const mod = 11 - (sum % 11);
  const check = mod === 10 ? 0 : mod === 11 ? 1 : mod;
  return Number(ruc[10]) === check;
}

export function inferCustomerDocType(
  document: string | null | undefined,
  explicitDocType?: string | null
): SunatCustomerDocType {
  const cleanDoc = String(document ?? "").trim();
  const exp = String(explicitDocType ?? "").trim();

  if (exp === "6" || exp === "1" || exp === "4" || exp === "7" || exp === "0") {
    if (!cleanDoc) return "-";
    return exp;
  }
  if (exp === "-" && !cleanDoc) {
    return "-";
  }

  if (!cleanDoc) return "-";
  if (isValidSunatRuc(cleanDoc) || /^(10|15|17|20)\d{9}$/.test(cleanDoc)) return "6";
  if (/^\d{8}$/.test(cleanDoc)) return "1";
  if (/^\d{11}$/.test(cleanDoc)) return "6";
  return "4";
}

export function validateCustomerForFiscalDoc(params: {
  fiscalDocType: "01" | "03";
  customerDocType?: string | null;
  customerDocNumber?: string | null;
  customerName: string;
  totalAmount: number;
}): {
  ok: boolean;
  error?: string;
  resolvedDocType: SunatCustomerDocType;
  resolvedDocNumber: string;
} {
  const name = params.customerName.trim();
  const cleanDoc = String(params.customerDocNumber ?? "").trim();
  const resolvedDocType = inferCustomerDocType(cleanDoc, params.customerDocType);

  if (!name) {
    return {
      ok: false,
      error: "El nombre o razón social del cliente es obligatorio.",
      resolvedDocType,
      resolvedDocNumber: cleanDoc || "00000000",
    };
  }

  if (params.fiscalDocType === "01") {
    if (resolvedDocType !== "6" || !isValidSunatRuc(cleanDoc)) {
      return {
        ok: false,
        error:
          "La Factura Electrónica (01) exige un cliente con RUC válido de 11 dígitos (dígito verificador SUNAT).",
        resolvedDocType,
        resolvedDocNumber: cleanDoc,
      };
    }
    return {
      ok: true,
      resolvedDocType: "6",
      resolvedDocNumber: cleanDoc,
    };
  }

  // Boleta de Venta (03)
  if (params.totalAmount > 700) {
    if (resolvedDocType === "-" || !cleanDoc) {
      return {
        ok: false,
        error:
          "Por normativa SUNAT, las Boletas mayores a S/ 700.00 exigen documento de identidad del cliente (DNI, RUC, CE o Pasaporte).",
        resolvedDocType,
        resolvedDocNumber: cleanDoc,
      };
    }
  }

  if (resolvedDocType === "1" && cleanDoc && !/^\d{8}$/.test(cleanDoc)) {
    return {
      ok: false,
      error: "El DNI del cliente debe tener exactamente 8 dígitos numéricos.",
      resolvedDocType,
      resolvedDocNumber: cleanDoc,
    };
  }

  if (resolvedDocType === "6" && cleanDoc && !isValidSunatRuc(cleanDoc)) {
    return {
      ok: false,
      error: "El RUC del cliente debe tener 11 dígitos válidos (Módulo 11 SUNAT).",
      resolvedDocType,
      resolvedDocNumber: cleanDoc,
    };
  }

  if (resolvedDocType === "-" || !cleanDoc) {
    return {
      ok: true,
      resolvedDocType: "-",
      resolvedDocNumber: "00000000",
    };
  }

  return {
    ok: true,
    resolvedDocType,
    resolvedDocNumber: cleanDoc,
  };
}
