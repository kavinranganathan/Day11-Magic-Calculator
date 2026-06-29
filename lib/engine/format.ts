import { DIM, Dims, isDimensionless, soleDimension, dimsEqual } from "./dims";
import {
  UnitDef,
  UNITS,
  CURRENCY_SYMBOL,
  CURRENCY_RATES,
  INDIAN_GROUPED,
  lookupUnit,
  unitsForDimension,
} from "./units";
import { Quantity, valueInUnit, convertToDef } from "./quantity";

export interface Conversion {
  label: string;
  value: string;
}

export interface FormattedResult {
  primary: string;
  detail?: string;
  conversions: Conversion[];
  note?: string;
  dimension: string;
}

function round(n: number, sig = 12): number {
  if (!Number.isFinite(n) || n === 0) return n;
  return Number(n.toPrecision(sig));
}

function fmtNumber(n: number, opts: { indian?: boolean; maxFrac?: number } = {}): string {
  const { indian = false, maxFrac = 4 } = opts;
  const r = round(n);
  const abs = Math.abs(r);
  if (abs !== 0 && (abs >= 1e15 || abs < 1e-6)) {
    return r.toExponential(4).replace(/e/, "e");
  }
  const locale = indian ? "en-IN" : "en-US";
  return new Intl.NumberFormat(locale, { maximumFractionDigits: maxFrac }).format(r);
}

// Curated ladders for mixed-unit breakdowns, keyed by a family name.
function ladderFor(unit: UnitDef): UnitDef[] | null {
  const sole = soleDimension(unit.dims);
  if (sole === null) return null;

  const get = (alias: string) => lookupUnit(alias)!;
  const metricLength = ["km", "m", "cm", "mm"].map(get);
  const imperialLength = ["mi", "yd", "ft", "inch"].map(get);
  const time = ["yr", "day", "hr", "min", "s", "ms"].map(get);
  const metricMass = ["t", "kg", "g", "mg"].map(get);
  const imperialMass = ["st", "lb", "oz"].map(get);
  const decimalData = ["TB", "GB", "MB", "kB", "byte"].map(get);
  const binaryData = ["TiB", "GiB", "MiB", "KiB", "byte"].map(get);

  const inSet = (set: UnitDef[]) => set.some((u) => u === unit);

  switch (sole) {
    case DIM.TIME:
      return time;
    case DIM.LENGTH:
      if (inSet(imperialLength)) return imperialLength;
      if (inSet(metricLength)) return metricLength;
      return null;
    case DIM.MASS:
      if (inSet(imperialMass)) return imperialMass;
      if (inSet(metricMass)) return metricMass;
      return null;
    case DIM.DATA:
      if (inSet(binaryData)) return binaryData;
      return decimalData;
    default:
      return null;
  }
}

// Decompose a base-composite value into a mixed-unit string starting at the
// preferred unit and stepping down its ladder ("23 days 1 hour").
function breakdown(q: Quantity, preferred: UnitDef): string | null {
  const ladder = ladderFor(preferred);
  if (!ladder) return null;
  const start = ladder.findIndex((u) => u.factor <= preferred.factor + 1e-9);
  if (start < 0) return null;
  const usable = ladder.slice(start);

  const useWords = soleDimension(preferred.dims) === DIM.TIME;
  let remaining = q.value;
  const sign = remaining < 0 ? "-" : "";
  remaining = Math.abs(remaining);
  const parts: string[] = [];

  for (let i = 0; i < usable.length; i++) {
    const u = usable[i];
    const isLast = i === usable.length - 1;
    let amount = remaining / u.factor;
    if (!isLast) amount = Math.floor(amount + 1e-9);
    else amount = round(amount, 8);
    if (amount === 0 && !isLast) continue;
    remaining -= amount * u.factor;
    if (amount !== 0 || (parts.length === 0 && isLast)) {
      const label = useWords ? (Math.abs(amount) === 1 ? u.name : u.plural) : u.symbol;
      parts.push(`${fmtNumber(amount, { maxFrac: 2 })} ${label}`);
    }
    if (remaining < 1e-9) break;
  }

  if (parts.length === 0) return null;
  return sign + parts.join(" ");
}

function commonUnitsFor(dimIndex: number): UnitDef[] {
  return unitsForDimension(dimIndex);
}

// Pick a handful of alternate-unit conversions with human-friendly magnitudes.
function buildConversions(q: Quantity, preferred: UnitDef, dimIndex: number): Conversion[] {
  const candidates = commonUnitsFor(dimIndex).filter((u) => u !== preferred);
  const scored = candidates
    .map((u) => {
      const v = valueInUnit(q, u);
      const abs = Math.abs(v);
      // Distance from the "comfortable" range [1, 1000].
      let score = 0;
      if (abs === 0) score = 1e9;
      else if (abs < 1) score = 1 / abs;
      else if (abs > 1000) score = abs / 1000;
      return { u, v, score };
    })
    .filter((x) => Number.isFinite(x.v))
    .sort((a, b) => a.score - b.score)
    .slice(0, 5);

  return scored.map(({ u, v }) => ({
    label: u.plural,
    value: fmtNumber(v, { maxFrac: 4 }),
  }));
}

function indianWords(n: number): string | null {
  if (!Number.isInteger(n) || n < 1000) return null;
  const crore = Math.floor(n / 1e7);
  const lakh = Math.floor((n % 1e7) / 1e5);
  const thousand = Math.floor((n % 1e5) / 1e3);
  const rest = n % 1e3;
  const parts: string[] = [];
  if (crore) parts.push(`${crore} crore`);
  if (lakh) parts.push(`${lakh} lakh`);
  if (thousand) parts.push(`${thousand} thousand`);
  if (rest) parts.push(`${rest}`);
  return parts.length > 1 || crore || lakh ? parts.join(" ") : null;
}

function formatCurrency(q: Quantity): FormattedResult {
  const code = q.currency ?? "USD";
  const symbol = CURRENCY_SYMBOL[code] ?? code + " ";
  const indian = INDIAN_GROUPED.has(code);
  const maxFrac = code === "JPY" ? 0 : 2;
  const primary = `${symbol}${fmtNumber(q.value, { indian, maxFrac })}`;

  const conversions: Conversion[] = [];
  for (const other of Object.keys(CURRENCY_RATES)) {
    if (other === code) continue;
    const usd = q.value / CURRENCY_RATES[code];
    const v = usd * CURRENCY_RATES[other];
    if (Math.abs(v) < 0.005) continue;
    conversions.push({
      label: other,
      value: `${CURRENCY_SYMBOL[other] ?? ""}${fmtNumber(v, {
        indian: INDIAN_GROUPED.has(other),
        maxFrac: other === "JPY" ? 0 : 2,
      })}`,
    });
  }

  const words = indian ? indianWords(Math.round(q.value)) : null;
  return {
    primary,
    detail: words ? `${words} rupees` : undefined,
    conversions: conversions.slice(0, 6),
    note: conversions.length ? "Cross-currency values use approximate exchange rates." : undefined,
    dimension: "currency",
  };
}

function formatTemperature(q: Quantity): FormattedResult {
  const preferred = q.preferredUnit ?? lookupUnit("c")!;
  const primary = `${fmtNumber(valueInUnit(q, preferred), { maxFrac: 2 })}${preferred.symbol}`;
  const temps = ["°C", "°F", "K"];
  const conversions: Conversion[] = [];
  for (const sym of temps) {
    const u = UNITS.find((x) => x.kind === "temp" && x.symbol === sym)!;
    if (u === preferred) continue;
    conversions.push({ label: u.name, value: `${fmtNumber(valueInUnit(q, u), { maxFrac: 2 })}${u.symbol}` });
  }
  return { primary, conversions, dimension: "temperature" };
}

function formatAngle(q: Quantity): FormattedResult {
  const deg = q.value;
  const primary = `${fmtNumber(deg, { maxFrac: 4 })}°`;
  const rad = deg / 57.29577951308232;
  const turns = deg / 360;
  const conversions: Conversion[] = [
    { label: "radians", value: fmtNumber(rad, { maxFrac: 6 }) },
    { label: "gradians", value: fmtNumber(deg / 0.9, { maxFrac: 4 }) },
    { label: "turns", value: fmtNumber(turns, { maxFrac: 6 }) },
  ];
  let detail: string | undefined;
  const piMult = round(deg / 180, 6);
  if (Number.isFinite(piMult) && piMult !== 0 && Math.abs(piMult) <= 1000) {
    detail = `${fmtNumber(piMult, { maxFrac: 4 })}π rad`;
  }
  return { primary, detail, conversions, dimension: "angle" };
}

const BASE_SYMBOL: Record<number, string> = {
  [DIM.TIME]: "s",
  [DIM.LENGTH]: "m",
  [DIM.MASS]: "g",
  [DIM.CURRENCY]: "¤",
  [DIM.ANGLE]: "°",
  [DIM.DATA]: "B",
  [DIM.TEMP]: "K",
};

function composeDimsLabel(dims: Dims): string {
  const num: string[] = [];
  const den: string[] = [];
  dims.forEach((e, i) => {
    if (e === 0) return;
    const sym = BASE_SYMBOL[i];
    const mag = Math.abs(e);
    const piece = mag === 1 ? sym : `${sym}^${mag}`;
    (e > 0 ? num : den).push(piece);
  });
  const top = num.length ? num.join("·") : "1";
  return den.length ? `${top}/${den.join("·")}` : top;
}

function formatCompound(q: Quantity): FormattedResult {
  // Try to express via the preferred unit, else a named compound that matches.
  const named = UNITS.find((u) => u.kind === "linear" && dimsEqual(u.dims, q.dims) && u.aliases.length > 0);
  const preferred = q.preferredUnit && dimsEqual(q.preferredUnit.dims, q.dims) ? q.preferredUnit : named;

  if (preferred) {
    const v = q.value / preferred.factor;
    const primary = `${fmtNumber(v, { maxFrac: 4 })} ${preferred.symbol}`;
    const peers = UNITS.filter((u) => u.kind === "linear" && dimsEqual(u.dims, q.dims) && u !== preferred && u.aliases.length);
    const conversions = peers.slice(0, 5).map((u) => ({
      label: u.symbol,
      value: fmtNumber(q.value / u.factor, { maxFrac: 4 }),
    }));
    return { primary, conversions, dimension: "compound" };
  }

  return {
    primary: `${fmtNumber(q.value, { maxFrac: 6 })} ${composeDimsLabel(q.dims)}`,
    conversions: [],
    dimension: "compound",
  };
}

export function format(q: Quantity): FormattedResult {
  if (isDimensionless(q.dims)) {
    return { primary: fmtNumber(q.value, { maxFrac: 8 }), conversions: [], dimension: "number" };
  }
  if (q.dims[DIM.TEMP] !== 0 && soleDimension(q.dims) === DIM.TEMP) {
    return formatTemperature(q);
  }

  const sole = soleDimension(q.dims);
  if (sole === DIM.CURRENCY) return formatCurrency(q);
  if (sole === DIM.ANGLE) return formatAngle(q);

  if (sole === DIM.TIME || sole === DIM.LENGTH || sole === DIM.MASS || sole === DIM.DATA) {
    const preferred = q.preferredUnit && soleDimension(q.preferredUnit.dims) === sole ? q.preferredUnit : pickDefaultUnit(sole);
    const decimal = valueInUnit(q, preferred);
    const label = sole === DIM.DATA ? preferred.symbol : Math.abs(round(decimal)) === 1 ? preferred.name : preferred.plural;
    const single = `${fmtNumber(decimal, { maxFrac: 4 })} ${label}`;

    let primary = single;
    let detail: string | undefined;
    if (!q.explicit) {
      const mixed = breakdown(q, preferred);
      if (mixed) {
        primary = mixed;
        if (mixed !== single) detail = `= ${single}`;
      }
    }
    return { primary, detail, conversions: buildConversions(q, preferred, sole), dimension: dimNameOf(sole) };
  }

  return formatCompound(q);
}

function pickDefaultUnit(dimIndex: number): UnitDef {
  const defaults: Record<number, string> = {
    [DIM.TIME]: "s",
    [DIM.LENGTH]: "m",
    [DIM.MASS]: "g",
    [DIM.DATA]: "byte",
  };
  return lookupUnit(defaults[dimIndex])!;
}

function dimNameOf(dimIndex: number): string {
  return ["time", "length", "mass", "currency", "angle", "data", "temperature"][dimIndex];
}
