export type ExpiryStatus = "EXPIRED" | "URGENT" | "SOON" | "OK" | "NO_EXPIRY";

const LIMA_OFFSET_MS = -5 * 60 * 60 * 1000;

/**
 * Extrae el calendario YYYY-MM-DD interpretando strings ISO de fecha pura ("2026-12-30" o
 * "2026-12-30T00:00:00.000Z") sin restar 1 día en UTC-5, y timestamps reales en hora Lima (UTC-05:00).
 */
export function extractLimaCalendarYmd(
  input: Date | string | null | undefined
): { year: number; month: number; day: number } | null {
  if (!input) return null;

  if (typeof input === "string") {
    const trimmed = input.trim();
    const pureDate = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T00:00:00(?:\.0+)?Z$)/);
    if (pureDate) {
      const year = Number(pureDate[1]);
      const month = Number(pureDate[2]);
      const day = Number(pureDate[3]);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return { year, month, day };
      }
      return null;
    }
  }

  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return null;

  // Si es medianoche exacta UTC (guardado desde <input type="date"> o new Date("YYYY-MM-DD")), preservar día calendario UTC
  if (
    d.getUTCHours() === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0
  ) {
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
    };
  }

  const lima = new Date(d.getTime() + LIMA_OFFSET_MS);
  return {
    year: lima.getUTCFullYear(),
    month: lima.getUTCMonth() + 1,
    day: lima.getUTCDate(),
  };
}

export function getTodayLimaYmd(): { year: number; month: number; day: number } {
  const limaNow = new Date(Date.now() + LIMA_OFFSET_MS);
  return {
    year: limaNow.getUTCFullYear(),
    month: limaNow.getUTCMonth() + 1,
    day: limaNow.getUTCDate(),
  };
}

export function startOfToday(): Date {
  const { year, month, day } = getTodayLimaYmd();
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatCalendarDatePe(
  input: Date | string | null | undefined,
  fallback = "Sin venc."
): string {
  const ymd = extractLimaCalendarYmd(input);
  if (!ymd) return fallback;
  return `${String(ymd.day).padStart(2, "0")}/${String(ymd.month).padStart(2, "0")}/${ymd.year}`;
}

export function isBatchExpired(expirationDate: Date | string | null | undefined): boolean {
  const days = getDaysToExpiry(expirationDate);
  return days !== null && days < 0;
}

export function getDaysToExpiry(expirationDate: Date | string | null | undefined): number | null {
  const expYmd = extractLimaCalendarYmd(expirationDate);
  if (!expYmd) return null;
  const expUtcMidnight = Date.UTC(expYmd.year, expYmd.month - 1, expYmd.day);
  const todayUtcMidnight = startOfToday().getTime();
  return Math.round((expUtcMidnight - todayUtcMidnight) / 86_400_000);
}

export function getExpiryStatus(
  expirationDate: Date | string | null | undefined,
  alertDaysSoon = 60,
  alertDaysUrgent = 30
): ExpiryStatus {
  const days = getDaysToExpiry(expirationDate);
  if (days === null) return "NO_EXPIRY";
  if (days < 0) return "EXPIRED";
  if (days <= alertDaysUrgent) return "URGENT";
  if (days <= alertDaysSoon) return "SOON";
  return "OK";
}

export function compareFefo(
  aExp: Date | string | null | undefined,
  bExp: Date | string | null | undefined
): number {
  const aYmd = extractLimaCalendarYmd(aExp);
  const bYmd = extractLimaCalendarYmd(bExp);
  if (!aYmd && !bYmd) return 0;
  if (!aYmd) return 1;
  if (!bYmd) return -1;
  return (
    Date.UTC(aYmd.year, aYmd.month - 1, aYmd.day) -
    Date.UTC(bYmd.year, bYmd.month - 1, bYmd.day)
  );
}


export interface UnitOption {
  unitName: string;
  factorToBase: number;
  isDefaultEntry?: boolean;
  isDefaultExit?: boolean;
}

export function formatMultiUnit(
  quantityBase: number,
  units: UnitOption[],
  baseUnitName: string
): string {
  if (quantityBase === 0) return `0 ${baseUnitName}`;
  let remaining = Math.abs(quantityBase);
  const sorted = [...units].sort((a, b) => b.factorToBase - a.factorToBase);
  const parts: string[] = [];
  for (const u of sorted) {
    if (u.factorToBase <= 0) continue;
    const count = Math.floor(remaining / u.factorToBase);
    if (count > 0) {
      parts.push(`${count} ${u.unitName}`);
      remaining = remaining % u.factorToBase;
    }
  }
  if (remaining > 0 || parts.length === 0) parts.push(`${remaining} ${baseUnitName}`);
  return `${quantityBase < 0 ? "-" : ""}${parts.join(" · ")}`;
}

export function extractQrCode(rawScan: string): string {
  const trimmed = rawScan.trim();
  const urlMatch = trimmed.match(/\/scan\/(?:slot\/)?([^/?#]+)/i);
  if (urlMatch?.[1]) {
    try {
      return decodeURIComponent(urlMatch[1]).toUpperCase();
    } catch {
      return urlMatch[1].toUpperCase();
    }
  }
  const qMatch = trimmed.match(/[?&]code=([^&#]+)/i);
  if (qMatch?.[1]) {
    try {
      return decodeURIComponent(qMatch[1]).toUpperCase();
    } catch {
      return qMatch[1].toUpperCase();
    }
  }
  return trimmed.toUpperCase();
}
