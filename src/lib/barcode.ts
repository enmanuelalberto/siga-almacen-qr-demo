export interface ParsedBarcodePayload {
  raw: string;
  primaryCode: string;
  candidates: string[];
  batchNumber: string | null;
  expirationDate: string | null; // YYYY-MM-DD
  isGs1: boolean;
}

function gs1DateToIso(yymmdd: string): string | null {
  if (!/^\d{6}$/.test(yymmdd)) return null;
  const yy = Number(yymmdd.slice(0, 2));
  const mm = Number(yymmdd.slice(2, 4));
  let dd = Number(yymmdd.slice(4, 6));
  if (mm < 1 || mm > 12) return null;
  const year = yy >= 80 ? 1900 + yy : 2000 + yy;
  if (dd === 0) {
    // GS1 standard: DD=00 means last day of the month
    dd = new Date(year, mm, 0).getDate();
  }
  if (dd < 1 || dd > 31) return null;
  return `${year}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

function normalizeGtinCandidates(gtin: string): string[] {
  const out = new Set<string>([gtin]);
  if (gtin.length === 14 && gtin.startsWith("0")) {
    out.add(gtin.slice(1)); // EAN-13
  }
  if (gtin.length === 14 && gtin.startsWith("00")) {
    out.add(gtin.slice(2)); // UPC-A
  }
  if (gtin.length === 13 && gtin.startsWith("0")) {
    out.add(gtin.slice(1)); // UPC-A from EAN-13
  }
  if (gtin.length === 12) {
    out.add(`0${gtin}`); // EAN-13 from UPC-A
  }
  return Array.from(out);
}

/**
 * Parses standard barcodes (EAN-13, EAN-8, UPC, Code-128), internal QRs (PRD-..., LOT-...),
 * URLs, and pharmaceutical GS1 / DataMatrix codes with AI (01) GTIN, (10) Lote, (17) Expiry.
 */
export function parseScannedProductCode(rawInput: string): ParsedBarcodePayload {
  const raw = rawInput.replace(/[\r\n]+/g, "").trim();
  const candidates = new Set<string>([raw]);
  if (/^\d{8,14}$/.test(raw)) {
    for (const c of normalizeGtinCandidates(raw)) candidates.add(c);
  }
  let primaryCode = raw;
  let batchNumber: string | null = null;
  let expirationDate: string | null = null;
  let isGs1 = false;

  // Check URL format
  const urlMatch = raw.match(/\/(?:scan|products)\/([^/?#]+)/i);
  if (urlMatch?.[1]) {
    let decoded = urlMatch[1].trim();
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      // Keep raw segment if malformed percent encoding
    }
    primaryCode = decoded;
    candidates.add(decoded);
  }

  // Internal batch QR: LOT-<SKU>-<BATCH> (soporta guiones en el SKU ej. LOT-MED-001-LOTE25)
  const upperRaw = raw.toUpperCase();
  if (upperRaw.startsWith("LOT-")) {
    candidates.add(upperRaw);
    const knownSkuLot = upperRaw.match(/^LOT-((?:MED|PRD|INS|PER|EQP|MAT|SUP)-[A-Z0-9_-]+?)-([A-Z0-9_-]+)$/);
    const genericLot = upperRaw.match(/^LOT-([A-Z0-9_-]+)-([A-Z0-9_-]+)$/);
    const m = knownSkuLot ?? genericLot;
    if (m) {
      candidates.add(m[1]);
      candidates.add(`PRD-${m[1]}`);
      // También agrega posibles prefijos por si el lote contiene guiones
      const body = upperRaw.slice(4);
      const parts = body.split("-");
      for (let i = 1; i < parts.length; i++) {
        candidates.add(parts.slice(0, i).join("-"));
        candidates.add(`PRD-${parts.slice(0, i).join("-")}`);
      }
      batchNumber = m[2];
      primaryCode = m[1];
    }
  }

  // Parenthesized GS1: e.g. (01)07750101000011(17)271231(10)LOT123
  if (raw.includes("(01)") || raw.includes("(10)") || raw.includes("(17)")) {
    isGs1 = true;
    const gtinM = raw.match(/\(01\)(\d{8,14})/);
    const expM = raw.match(/\(17\)(\d{6})/);
    const lotM = raw.match(/\(10\)([^\x1D(]+)/);
    if (gtinM?.[1]) {
      for (const c of normalizeGtinCandidates(gtinM[1])) candidates.add(c);
      primaryCode = normalizeGtinCandidates(gtinM[1]).at(-1) ?? gtinM[1];
    }
    if (expM?.[1]) expirationDate = gs1DateToIso(expM[1]);
    if (lotM?.[1]) batchNumber = lotM[1].trim();
  } else {
    // Raw FNC1 / unparenthesized GS1 starting with 01 + 14 digits
    const cleaned = raw.replace(/^\]?(?:d2|C1|e0)/i, "");
    const rawGs1 = cleaned.match(/^01(\d{14})(.*)$/);
    if (rawGs1) {
      isGs1 = true;
      for (const c of normalizeGtinCandidates(rawGs1[1])) candidates.add(c);
      primaryCode = normalizeGtinCandidates(rawGs1[1]).at(-1) ?? rawGs1[1];
      let rest = rawGs1[2];
      // Parse remaining AIs (17 YYMMDD, 10 LOT terminated by \x1D or end, 21 serial)
      let guard = 0;
      while (rest.length > 0 && guard < 6) {
        guard++;
        rest = rest.replace(/^\x1D+/, "");
        if (rest.startsWith("17") && rest.length >= 8) {
          const parsed = gs1DateToIso(rest.slice(2, 8));
          if (parsed) expirationDate = parsed;
          rest = rest.slice(8);
        } else if (rest.startsWith("11") && rest.length >= 8) {
          rest = rest.slice(8);
        } else if (rest.startsWith("10")) {
          const endIdx = rest.indexOf("\x1D", 2);
          if (endIdx === -1) {
            batchNumber = rest.slice(2).trim() || batchNumber;
            rest = "";
          } else {
            batchNumber = rest.slice(2, endIdx).trim() || batchNumber;
            rest = rest.slice(endIdx + 1);
          }
        } else if (rest.startsWith("21")) {
          const endIdx = rest.indexOf("\x1D", 2);
          rest = endIdx === -1 ? "" : rest.slice(endIdx + 1);
        } else {
          break;
        }
      }
    }
  }

  return {
    raw,
    primaryCode,
    candidates: Array.from(candidates),
    batchNumber,
    expirationDate,
    isGs1,
  };
}

/**
 * Builds a GS1 QR string containing Product (01) + Expiry (17) + Batch (10) when
 * numeric barcode & expiry exist, or internal LOT-<SKU>-<BATCH> QR code otherwise.
 */
export function buildBatchStickerPayload(
  barcode: string,
  sku: string,
  batchNumber: string,
  expirationDate?: string | null
): string {
  const digits = barcode.replace(/\D/g, "");
  if (digits.length >= 8 && digits.length <= 14 && expirationDate) {
    const expIso = expirationDate.slice(0, 10);
    const m = expIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) {
      const yymmdd = `${m[1].slice(2)}${m[2]}${m[3]}`;
      return `(01)${digits.padStart(14, "0")}(17)${yymmdd}(10)${batchNumber.trim()}`;
    }
  }
  return `LOT-${sku.trim().toUpperCase()}-${batchNumber.trim().toUpperCase()}`;
}
