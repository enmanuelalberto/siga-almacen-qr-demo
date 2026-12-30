export function roundMoney(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const scaled = value * factor;
  const nudged = scaled + (scaled >= 0 ? 1e-9 : -1e-9);
  return Math.round(nudged) / factor;
}

export function parseNonNegativePrice(raw: unknown): number {
  if (raw === undefined || raw === null || raw === "") return 0;
  if (typeof raw === "boolean") {
    throw new Error("Los precios deben ser valores numéricos mayores o iguales a cero.");
  }
  const clean = typeof raw === "string" ? raw.trim() : raw;
  if (clean === "") return 0;
  const num = Number(clean);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error("Los precios deben ser valores numéricos mayores o iguales a cero.");
  }
  return roundMoney(num, 4);
}

export function formatPEN(
  value: number,
  options?: { unitPrecision?: boolean }
): string {
  const safe = Number.isFinite(value) ? value : 0;
  let decimals = 2;
  if (options?.unitPrecision) {
    const rounded4 = roundMoney(safe, 4);
    const hasExtra = Math.abs(rounded4 - roundMoney(safe, 2)) >= 0.0001;
    decimals = hasExtra ? 4 : 2;
  }
  return `S/ ${roundMoney(safe, decimals).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: decimals,
  })}`;
}

export function getUnitPrice(baseUnitPrice: number, factorToBase: number): number {
  return roundMoney(baseUnitPrice * factorToBase, 2);
}
