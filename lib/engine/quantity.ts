import {
  Dims,
  zeroDims,
  dimsEqual,
  isDimensionless,
  addDims,
  subDims,
  scaleDims,
  DIM,
} from "./dims";
import { UnitDef, convertCurrencyValue, lookupUnit } from "./units";

// A quantity is a magnitude expressed in the calculator's base-composite units
// (seconds, meters, grams, the carried currency, degrees, bytes, Kelvin),
// tagged with its dimension vector.
export interface Quantity {
  value: number;
  dims: Dims;
  // ISO-ish code of the carried currency, when the currency dimension is present.
  currency: string | null;
  // The unit the user expressed this in, used as the default for display.
  preferredUnit: UnitDef | null;
  // True when the user explicitly asked to convert into preferredUnit ("... in km/h"),
  // which suppresses mixed-unit breakdowns in favor of a single value.
  explicit?: boolean;
}

export class EvalError extends Error {}

export function scalar(value: number): Quantity {
  return { value, dims: zeroDims(), currency: null, preferredUnit: null };
}

// Build a quantity from a magnitude and a unit definition.
export function fromUnit(value: number, unit: UnitDef): Quantity {
  if (unit.kind === "currency") {
    return { value, dims: unit.dims.slice(), currency: unit.currency!, preferredUnit: unit };
  }
  if (unit.kind === "temp") {
    // Store temperature in Kelvin: base = value * factor + offset.
    const kelvin = value * unit.factor + (unit.offset ?? 0);
    return { value: kelvin, dims: unit.dims.slice(), currency: null, preferredUnit: unit };
  }
  return { value: value * unit.factor, dims: unit.dims.slice(), currency: null, preferredUnit: unit };
}

function isTemp(q: Quantity): boolean {
  return q.dims[DIM.TEMP] !== 0;
}

function dimDescription(d: Dims): string {
  const names = ["time", "length", "mass", "currency", "angle", "data", "temperature"];
  const parts: string[] = [];
  d.forEach((e, i) => {
    if (e !== 0) parts.push(e === 1 ? names[i] : `${names[i]}^${e}`);
  });
  return parts.length ? parts.join("·") : "number";
}

// Reinterpret a bare number as carrying another quantity's units, so that
// "24 rupees + 1 lakh" -> ₹1,00,024 and "23 days + 1" -> 24 days.
function adopt(scalarQ: Quantity, dimQ: Quantity): Quantity {
  const f = dimQ.preferredUnit && dimQ.preferredUnit.kind === "linear" ? dimQ.preferredUnit.factor : 1;
  return {
    value: scalarQ.value * f,
    dims: dimQ.dims.slice(),
    currency: dimQ.currency,
    preferredUnit: dimQ.preferredUnit,
  };
}

export function add(a: Quantity, b: Quantity, subtract = false): Quantity {
  if (isDimensionless(a.dims) && !isDimensionless(b.dims)) a = adopt(a, b);
  else if (isDimensionless(b.dims) && !isDimensionless(a.dims)) b = adopt(b, a);

  if (!dimsEqual(a.dims, b.dims)) {
    throw new EvalError(
      `Can't ${subtract ? "subtract" : "add"} ${dimDescription(b.dims)} and ${dimDescription(a.dims)} — incompatible units.`,
    );
  }
  if (isTemp(a)) {
    // Adding two absolute temperatures is rarely meaningful; we sum in Kelvin.
    const v = subtract ? a.value - b.value : a.value + b.value;
    return { value: v, dims: a.dims.slice(), currency: null, preferredUnit: a.preferredUnit ?? b.preferredUnit };
  }
  let bValue = b.value;
  let currency = a.currency;
  if (a.currency && b.currency && a.currency !== b.currency) {
    bValue = convertCurrencyValue(b.value, b.currency, a.currency);
    currency = a.currency;
  } else if (!a.currency && b.currency) {
    currency = b.currency;
  }
  const value = subtract ? a.value - bValue : a.value + bValue;
  return {
    value,
    dims: a.dims.slice(),
    currency,
    preferredUnit: a.preferredUnit ?? b.preferredUnit,
  };
}

export function multiply(a: Quantity, b: Quantity): Quantity {
  const dims = addDims(a.dims, b.dims);
  const currency = a.currency ?? b.currency;
  // Prefer to keep a named unit when one side is a pure scalar.
  let preferredUnit: UnitDef | null = null;
  if (isDimensionless(b.dims)) preferredUnit = a.preferredUnit;
  else if (isDimensionless(a.dims)) preferredUnit = b.preferredUnit;
  return { value: a.value * b.value, dims, currency, preferredUnit };
}

export function divide(a: Quantity, b: Quantity): Quantity {
  if (b.value === 0) throw new EvalError("Division by zero.");
  const dims = subDims(a.dims, b.dims);
  let currency = a.currency ?? b.currency;
  // Same-currency ratio cancels to a pure number.
  if (a.currency && b.currency && a.currency === b.currency && dims[DIM.CURRENCY] === 0) {
    currency = null;
  }
  let preferredUnit: UnitDef | null = null;
  if (isDimensionless(b.dims)) preferredUnit = a.preferredUnit;
  return { value: a.value / b.value, dims, currency, preferredUnit };
}

export function power(a: Quantity, b: Quantity): Quantity {
  if (!isDimensionless(b.dims)) throw new EvalError("Exponent must be a plain number.");
  const exp = b.value;
  const dims = scaleDims(a.dims, exp);
  if (!Number.isInteger(exp) && !isDimensionless(a.dims)) {
    throw new EvalError("Can only raise a unit to an integer power.");
  }
  return {
    value: Math.pow(a.value, exp),
    dims,
    currency: a.currency,
    preferredUnit: isDimensionless(a.dims) ? a.preferredUnit : null,
  };
}

export function negate(a: Quantity): Quantity {
  return { ...a, value: -a.value, dims: a.dims.slice() };
}

// Convert a quantity into a named target unit, returning a new quantity whose
// preferred display unit is that target. Throws on dimension mismatch.
export function convertTo(q: Quantity, unitName: string): Quantity {
  const unit = lookupUnit(unitName);
  if (!unit) throw new EvalError(`Unknown unit "${unitName}".`);
  return convertToDef(q, unit);
}

export function convertToDef(q: Quantity, unit: UnitDef): Quantity {
  if (!dimsEqual(q.dims, unit.dims)) {
    throw new EvalError(
      `Can't convert ${dimDescription(q.dims)} to ${unit.plural} (${dimDescription(unit.dims)}).`,
    );
  }
  if (unit.kind === "currency") {
    const fromCur = q.currency ?? unit.currency!;
    const value = convertCurrencyValue(q.value, fromCur, unit.currency!);
    return { value, dims: q.dims.slice(), currency: unit.currency!, preferredUnit: unit, explicit: true };
  }
  // Temperature and linear units both just re-tag the preferred unit; the
  // stored base value (Kelvin / SI base) is unchanged.
  return { value: q.value, dims: q.dims.slice(), currency: q.currency, preferredUnit: unit, explicit: true };
}

// The magnitude of a quantity expressed in a specific unit.
export function valueInUnit(q: Quantity, unit: UnitDef): number {
  if (unit.kind === "temp") {
    return (q.value - (unit.offset ?? 0)) / unit.factor;
  }
  return q.value / unit.factor;
}
