export interface ParsedBarcodePayload {
  raw: string;
  primaryCode: string;
  candidates: string[];
  batchNumber: string | null;
  expirationDate: string | null;
  isGs1: boolean;
}

function gs1DateToIso(yymmdd: string): string | null {
  if (!/^\d{6}$/.test(yymmdd)) return null;
  const yy = Number(yymmdd.slice(0, 2));
  const mm = Number(yymmdd.slice(2, 4));
  let dd = Number(yymmdd.slice(4, 6));
  if (mm < 1 || mm > 12) return null;
  const year = yy >= 80 ? 1900 + yy : 2000 + yy;
  if (dd === 0) dd = new Date(year, mm, 0).getDate();
  if (dd < 1 || dd > 31) return null;
  return `${year}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

function normalizeGtinCandidates(gtin: string): string[] {
  const out = new Set<string>([gtin]);
  if (gtin.length === 14 && gtin.startsWith("0")) out.add(gtin.slice(1));
  if (gtin.length === 14 && gtin.startsWith("00")) out.add(gtin.slice(2));
  if (gtin.length === 13 && gtin.startsWith("0")) out.add(gtin.slice(1));
  if (gtin.length === 12) out.add(`0${gtin}`);
  return Array.from(out);
}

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

  const lotQrMatch = raw.toUpperCase().match(/^LOT-([A-Z0-9_]+)-([A-Z0-9_-]+)$/);
  if (lotQrMatch) {
    candidates.add(raw.toUpperCase());
    candidates.add(lotQrMatch[1]);
    candidates.add(`PRD-${lotQrMatch[1]}`);
    batchNumber = lotQrMatch[2];
    primaryCode = lotQrMatch[1];
  }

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
    const cleaned = raw.replace(/^\]?(?:d2|C1|e0)/i, "");
    const rawGs1 = cleaned.match(/^01(\d{14})(.*)$/);
    if (rawGs1) {
      isGs1 = true;
      for (const c of normalizeGtinCandidates(rawGs1[1])) candidates.add(c);
      primaryCode = normalizeGtinCandidates(rawGs1[1]).at(-1) ?? rawGs1[1];
      let rest = rawGs1[2];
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
