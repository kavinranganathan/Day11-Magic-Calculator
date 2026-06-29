// The six linear base dimensions of the calculator's universe.
// Currency and temperature are linear here but treated specially elsewhere
// (currency carries a code; temperature is affine on conversion).

export const DIM = {
  TIME: 0,
  LENGTH: 1,
  MASS: 2,
  CURRENCY: 3,
  ANGLE: 4,
  DATA: 5,
  TEMP: 6,
} as const;

export const DIM_COUNT = 7;

export type Dims = number[]; // length DIM_COUNT, each entry = exponent of that base dimension

export const DIM_NAMES = [
  "time",
  "length",
  "mass",
  "currency",
  "angle",
  "data",
  "temperature",
];

export function zeroDims(): Dims {
  return new Array(DIM_COUNT).fill(0);
}

export function singleDim(index: number, exp = 1): Dims {
  const d = zeroDims();
  d[index] = exp;
  return d;
}

export function dimsEqual(a: Dims, b: Dims): boolean {
  for (let i = 0; i < DIM_COUNT; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function isDimensionless(d: Dims): boolean {
  return d.every((x) => x === 0);
}

export function addDims(a: Dims, b: Dims): Dims {
  return a.map((x, i) => x + b[i]);
}

export function subDims(a: Dims, b: Dims): Dims {
  return a.map((x, i) => x - b[i]);
}

export function scaleDims(a: Dims, n: number): Dims {
  return a.map((x) => x * n);
}

// The single dimension a vector lives in, or null if dimensionless / compound.
export function soleDimension(d: Dims): number | null {
  let found: number | null = null;
  for (let i = 0; i < DIM_COUNT; i++) {
    if (d[i] === 0) continue;
    if (d[i] !== 1 || found !== null) return null;
    found = i;
  }
  return found;
}
