import { DIM, Dims, singleDim, addDims, subDims, scaleDims, zeroDims } from "./dims";

export type UnitKind = "linear" | "currency" | "temp";

export interface UnitDef {
  // Canonical short symbol used when we display this unit.
  symbol: string;
  // Singular pretty name, e.g. "day".
  name: string;
  // Plural pretty name, e.g. "days".
  plural: string;
  // Dimension vector for this unit.
  dims: Dims;
  // value_in_unit * factor = value_in_base_composite (for linear units).
  factor: number;
  // Affine shift for temperature (base = value*factor + offset), in Kelvin.
  offset?: number;
  kind: UnitKind;
  // Currency ISO-ish code, when kind === "currency".
  currency?: string;
  // All lowercase aliases that resolve to this unit.
  aliases: string[];
}

// Currency exchange rates expressed as: units of currency per 1 USD (approximate).
// Same-currency arithmetic is always exact; only cross-currency math uses these.
export const CURRENCY_RATES: Record<string, number> = {
  USD: 1,
  INR: 83,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 157,
  AUD: 1.52,
  CAD: 1.37,
  CNY: 7.24,
  AED: 3.67,
};

export const CURRENCY_SYMBOL: Record<string, string> = {
  USD: "$",
  INR: "₹",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
  AUD: "A$",
  CAD: "C$",
  CNY: "¥",
  AED: "د.إ",
};

// Currencies that should render with the Indian digit grouping system.
export const INDIAN_GROUPED = new Set(["INR"]);

const D = DIM;

function lin(
  symbol: string,
  name: string,
  plural: string,
  dimIndex: number,
  factor: number,
  aliases: string[],
): UnitDef {
  return {
    symbol,
    name,
    plural,
    dims: singleDim(dimIndex),
    factor,
    kind: "linear",
    aliases: aliases.map((a) => a.toLowerCase()),
  };
}

// Compound linear unit defined by an explicit dims vector (e.g. speed km/h).
function compound(
  symbol: string,
  name: string,
  plural: string,
  dims: Dims,
  factor: number,
  aliases: string[],
): UnitDef {
  return {
    symbol,
    name,
    plural,
    dims,
    factor,
    kind: "linear",
    aliases: aliases.map((a) => a.toLowerCase()),
  };
}

function cur(code: string, name: string, plural: string, aliases: string[]): UnitDef {
  return {
    symbol: CURRENCY_SYMBOL[code] ?? code,
    name,
    plural,
    dims: singleDim(D.CURRENCY),
    factor: 1,
    kind: "currency",
    currency: code,
    aliases: aliases.map((a) => a.toLowerCase()),
  };
}

function temp(
  symbol: string,
  name: string,
  factor: number,
  offset: number,
  aliases: string[],
): UnitDef {
  return {
    symbol,
    name,
    plural: name,
    dims: singleDim(D.TEMP),
    factor,
    offset,
    kind: "temp",
    aliases: aliases.map((a) => a.toLowerCase()),
  };
}

const SPEED = subDims(singleDim(D.LENGTH), singleDim(D.TIME)); // length / time

export const UNITS: UnitDef[] = [
  // ---- Time (base: second) ----
  lin("ns", "nanosecond", "nanoseconds", D.TIME, 1e-9, ["ns", "nanosecond", "nanoseconds"]),
  lin("µs", "microsecond", "microseconds", D.TIME, 1e-6, ["us", "µs", "microsecond", "microseconds"]),
  lin("ms", "millisecond", "milliseconds", D.TIME, 1e-3, ["ms", "millisecond", "milliseconds", "msec"]),
  lin("s", "second", "seconds", D.TIME, 1, ["s", "sec", "secs", "second", "seconds"]),
  lin("min", "minute", "minutes", D.TIME, 60, ["min", "mins", "minute", "minutes"]),
  lin("hr", "hour", "hours", D.TIME, 3600, ["h", "hr", "hrs", "hour", "hours"]),
  lin("day", "day", "days", D.TIME, 86400, ["d", "day", "days"]),
  lin("wk", "week", "weeks", D.TIME, 604800, ["wk", "wks", "week", "weeks"]),
  lin("fortnight", "fortnight", "fortnights", D.TIME, 1209600, ["fortnight", "fortnights"]),
  lin("mo", "month", "months", D.TIME, 2629800, ["mo", "month", "months"]),
  lin("yr", "year", "years", D.TIME, 31557600, ["y", "yr", "yrs", "year", "years"]),
  lin("decade", "decade", "decades", D.TIME, 315576000, ["decade", "decades"]),
  lin("century", "century", "centuries", D.TIME, 3155760000, ["century", "centuries"]),
  lin("millennium", "millennium", "millennia", D.TIME, 31557600000, ["millennium", "millennia"]),

  // ---- Length (base: meter) ----
  lin("nm", "nanometer", "nanometers", D.LENGTH, 1e-9, ["nm", "nanometer", "nanometre", "nanometers", "nanometres"]),
  lin("µm", "micrometer", "micrometers", D.LENGTH, 1e-6, ["um", "µm", "micrometer", "micrometre", "micron", "microns"]),
  lin("mm", "millimeter", "millimeters", D.LENGTH, 1e-3, ["mm", "millimeter", "millimetre", "millimeters", "millimetres"]),
  lin("cm", "centimeter", "centimeters", D.LENGTH, 1e-2, ["cm", "centimeter", "centimetre", "centimeters", "centimetres"]),
  lin("m", "meter", "meters", D.LENGTH, 1, ["m", "meter", "metre", "meters", "metres"]),
  lin("km", "kilometer", "kilometers", D.LENGTH, 1000, ["km", "kilometer", "kilometre", "kilometers", "kilometres", "kms"]),
  lin("in", "inch", "inches", D.LENGTH, 0.0254, ["inch", "inches"]),
  lin("ft", "foot", "feet", D.LENGTH, 0.3048, ["ft", "foot", "feet"]),
  lin("yd", "yard", "yards", D.LENGTH, 0.9144, ["yd", "yard", "yards"]),
  lin("mi", "mile", "miles", D.LENGTH, 1609.344, ["mi", "mile", "miles"]),
  lin("nmi", "nautical mile", "nautical miles", D.LENGTH, 1852, ["nmi", "nauticalmile", "nauticalmiles"]),
  lin("furlong", "furlong", "furlongs", D.LENGTH, 201.168, ["furlong", "furlongs"]),
  lin("au", "astronomical unit", "astronomical units", D.LENGTH, 1.495978707e11, ["au"]),
  lin("ly", "light-year", "light-years", D.LENGTH, 9.4607e15, ["ly", "lightyear", "lightyears"]),

  // ---- Mass (base: gram) ----
  lin("µg", "microgram", "micrograms", D.MASS, 1e-6, ["ug", "µg", "microgram", "micrograms"]),
  lin("mg", "milligram", "milligrams", D.MASS, 1e-3, ["mg", "milligram", "milligrams"]),
  lin("g", "gram", "grams", D.MASS, 1, ["g", "gram", "grams", "gramme", "grammes"]),
  lin("kg", "kilogram", "kilograms", D.MASS, 1000, ["kg", "kilogram", "kilograms", "kilo", "kilos"]),
  lin("t", "tonne", "tonnes", D.MASS, 1e6, ["t", "tonne", "tonnes", "ton", "tons", "metricton"]),
  lin("oz", "ounce", "ounces", D.MASS, 28.349523125, ["oz", "ounce", "ounces"]),
  lin("lb", "pound", "pounds", D.MASS, 453.59237, ["lb", "lbs", "pound", "pounds"]),
  lin("st", "stone", "stones", D.MASS, 6350.29318, ["st", "stone", "stones"]),
  lin("ct", "carat", "carats", D.MASS, 0.2, ["ct", "carat", "carats"]),
  lin("quintal", "quintal", "quintals", D.MASS, 100000, ["quintal", "quintals"]),

  // ---- Angle (base: degree) ----
  lin("°", "degree", "degrees", D.ANGLE, 1, ["deg", "degree", "degrees", "°"]),
  lin("rad", "radian", "radians", D.ANGLE, 57.29577951308232, ["rad", "radian", "radians"]),
  lin("grad", "gradian", "gradians", D.ANGLE, 0.9, ["grad", "gradian", "gradians", "gon"]),
  lin("turn", "turn", "turns", D.ANGLE, 360, ["turn", "turns", "rev", "revolution", "revolutions"]),
  lin("arcmin", "arcminute", "arcminutes", D.ANGLE, 1 / 60, ["arcmin", "arcminute", "arcminutes"]),
  lin("arcsec", "arcsecond", "arcseconds", D.ANGLE, 1 / 3600, ["arcsec", "arcsecond", "arcseconds"]),

  // ---- Data (base: byte) ----
  lin("bit", "bit", "bits", D.DATA, 0.125, ["bit", "bits"]),
  lin("B", "byte", "bytes", D.DATA, 1, ["byte", "bytes"]),
  lin("kB", "kilobyte", "kilobytes", D.DATA, 1e3, ["kb", "kilobyte", "kilobytes"]),
  lin("MB", "megabyte", "megabytes", D.DATA, 1e6, ["mb", "megabyte", "megabytes"]),
  lin("GB", "gigabyte", "gigabytes", D.DATA, 1e9, ["gb", "gigabyte", "gigabytes"]),
  lin("TB", "terabyte", "terabytes", D.DATA, 1e12, ["tb", "terabyte", "terabytes"]),
  lin("PB", "petabyte", "petabytes", D.DATA, 1e15, ["pb", "petabyte", "petabytes"]),
  lin("KiB", "kibibyte", "kibibytes", D.DATA, 1024, ["kib", "kibibyte", "kibibytes"]),
  lin("MiB", "mebibyte", "mebibytes", D.DATA, 1024 ** 2, ["mib", "mebibyte", "mebibytes"]),
  lin("GiB", "gibibyte", "gibibytes", D.DATA, 1024 ** 3, ["gib", "gibibyte", "gibibytes"]),
  lin("TiB", "tebibyte", "tebibytes", D.DATA, 1024 ** 4, ["tib", "tebibyte", "tebibytes"]),

  // ---- Speed (compound: length / time) ----
  compound("m/s", "meter per second", "meters per second", SPEED, 1, ["mps"]),
  compound("km/h", "kilometer per hour", "kilometers per hour", SPEED, 1000 / 3600, ["kmh", "kph"]),
  compound("mph", "mile per hour", "miles per hour", SPEED, 1609.344 / 3600, ["mph"]),
  compound("knot", "knot", "knots", SPEED, 1852 / 3600, ["knot", "knots", "kn"]),

  // ---- Currency ----
  cur("INR", "rupee", "rupees", ["₹", "rs", "inr", "rupee", "rupees", "rupaye"]),
  cur("USD", "dollar", "dollars", ["$", "usd", "dollar", "dollars", "buck", "bucks"]),
  cur("EUR", "euro", "euros", ["€", "eur", "euro", "euros"]),
  cur("GBP", "pound sterling", "pounds sterling", ["£", "gbp"]),
  cur("JPY", "yen", "yen", ["¥", "jpy", "yen"]),
  cur("AUD", "Australian dollar", "Australian dollars", ["aud"]),
  cur("CAD", "Canadian dollar", "Canadian dollars", ["cad"]),
  cur("CNY", "yuan", "yuan", ["cny", "yuan", "rmb"]),
  cur("AED", "dirham", "dirhams", ["aed", "dirham", "dirhams"]),

  // ---- Temperature (affine, base: Kelvin) ----
  temp("°C", "Celsius", 1, 273.15, ["c", "celsius", "centigrade", "°c"]),
  temp("°F", "Fahrenheit", 5 / 9, 255.3722222222222, ["f", "fahrenheit", "°f"]),
  temp("K", "Kelvin", 1, 0, ["k", "kelvin"]),
];

// Build alias -> UnitDef lookup. Lowercased.
const ALIAS_MAP: Map<string, UnitDef> = (() => {
  const m = new Map<string, UnitDef>();
  for (const u of UNITS) {
    for (const a of u.aliases) {
      if (!m.has(a)) m.set(a, u);
    }
  }
  return m;
})();

export function lookupUnit(raw: string): UnitDef | null {
  if (!raw) return null;
  const key = raw.toLowerCase();
  return ALIAS_MAP.get(key) ?? null;
}

export function convertCurrencyValue(value: number, from: string, to: string): number {
  if (from === to) return value;
  const rf = CURRENCY_RATES[from];
  const rt = CURRENCY_RATES[to];
  if (rf == null || rt == null) return value;
  const usd = value / rf;
  return usd * rt;
}

// All units that share a single base dimension, for building conversion ladders.
export function unitsForDimension(dimIndex: number): UnitDef[] {
  return UNITS.filter(
    (u) => u.kind === "linear" && u.dims[dimIndex] === 1 && u.dims.filter((x) => x !== 0).length === 1,
  );
}
