export type ExpiryStatus = "EXPIRED" | "URGENT" | "SOON" | "OK" | "NO_EXPIRY";

export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function isBatchExpired(expirationDate: Date | string | null | undefined): boolean {
  if (!expirationDate) return false;
  const exp = new Date(expirationDate);
  const expDay = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate());
  return expDay < startOfToday();
}

export function getDaysToExpiry(expirationDate: Date | string | null | undefined): number | null {
  if (!expirationDate) return null;
  const exp = new Date(expirationDate);
  const expDay = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate());
  const diffMs = expDay.getTime() - startOfToday().getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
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
  if (!aExp && !bExp) return 0;
  if (!aExp) return 1;
  if (!bExp) return -1;
  return new Date(aExp).getTime() - new Date(bExp).getTime();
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
  if (urlMatch?.[1]) return decodeURIComponent(urlMatch[1]).toUpperCase();
  const qMatch = trimmed.match(/[?&]code=([^&#]+)/i);
  if (qMatch?.[1]) return decodeURIComponent(qMatch[1]).toUpperCase();
  return trimmed.toUpperCase();
}
