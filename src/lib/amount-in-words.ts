const UNIDADES = [
  "",
  "UNO",
  "DOS",
  "TRES",
  "CUATRO",
  "CINCO",
  "SEIS",
  "SIETE",
  "OCHO",
  "NUEVE",
  "DIEZ",
  "ONCE",
  "DOCE",
  "TRECE",
  "CATORCE",
  "QUINCE",
  "DIECISEIS",
  "DIECISIETE",
  "DIECIOCHO",
  "DIECINUEVE",
  "VEINTE",
  "VEINTIUNO",
  "VEINTIDOS",
  "VEINTITRES",
  "VEINTICUATRO",
  "VEINTICINCO",
  "VEINTISEIS",
  "VEINTISIETE",
  "VEINTIOCHO",
  "VEINTINUEVE",
];

const DECENAS = [
  "",
  "",
  "VEINTE",
  "TREINTA",
  "CUARENTA",
  "CINCUENTA",
  "SESENTA",
  "SETENTA",
  "OCHENTA",
  "NOVENTA",
];

const CENTENAS = [
  "",
  "CIENTO",
  "DOSCIENTOS",
  "TRESCIENTOS",
  "CUATROCIENTOS",
  "QUINIENTOS",
  "SEISCIENTOS",
  "SETECIENTOS",
  "OCHOCIENTOS",
  "NOVECIENTOS",
];

function convertHundreds(num: number): string {
  if (num === 0) return "";
  if (num === 100) return "CIEN";

  const c = Math.floor(num / 100);
  const rest = num % 100;
  const parts: string[] = [];

  if (c > 0) parts.push(CENTENAS[c]);

  if (rest > 0) {
    if (rest < 30) {
      parts.push(UNIDADES[rest]);
    } else {
      const d = Math.floor(rest / 10);
      const u = rest % 10;
      if (u === 0) {
        parts.push(DECENAS[d]);
      } else {
        parts.push(`${DECENAS[d]} Y ${UNIDADES[u]}`);
      }
    }
  }

  return parts.join(" ");
}

function adjustApocope(text: string): string {
  return text.replace(/\bVEINTIUNO$/g, "VEINTIUN").replace(/\bUNO$/g, "UN");
}

function integerToSpanishWords(n: number): string {
  if (n === 0) return "CERO";

  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const hundreds = n % 1_000;
  const parts: string[] = [];

  if (millions > 0) {
    if (millions === 1) {
      parts.push("UN MILLON");
    } else {
      parts.push(`${adjustApocope(convertHundreds(millions))} MILLONES`);
    }
  }

  if (thousands > 0) {
    if (thousands === 1) {
      parts.push("MIL");
    } else {
      parts.push(`${adjustApocope(convertHundreds(thousands))} MIL`);
    }
  }

  if (hundreds > 0) {
    parts.push(convertHundreds(hundreds));
  }

  return parts.join(" ");
}

/**
 * Convierte un monto a la Leyenda 1000 exigida por SUNAT.
 * Ejemplo: 118.50 -> "SON CIENTO DIECIOCHO CON 50/100 SOLES"
 */
export function amountInWordsPEN(amount: number, currency = "PEN"): string {
  const safe = Math.min(999_999_999.99, Math.max(0, Number.isFinite(amount) ? amount : 0));
  const roundedCents = Math.round(safe * 100 + 1e-7);
  const integerPart = Math.floor(roundedCents / 100);
  const centsPart = String(roundedCents % 100).padStart(2, "0");

  const currencyLabel =
    currency === "USD" ? "DOLARES AMERICANOS" : "SOLES";

  const words = integerToSpanishWords(integerPart);
  return `SON ${words} CON ${centsPart}/100 ${currencyLabel}`;
}
