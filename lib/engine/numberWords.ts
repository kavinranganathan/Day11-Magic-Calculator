// Parsing of spelled-out and magnitude number words, supporting both the
// Indian (lakh, crore) and international (million, billion) systems.

const SMALL: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};

// Multiplicative scale words. "hundred" multiplies the current group; the
// rest flush the current group into the running total at their scale.
const SCALES: Record<string, number> = {
  hundred: 100,
  thousand: 1_000,
  grand: 1_000,
  lakh: 100_000,
  lac: 100_000,
  lakhs: 100_000,
  million: 1_000_000,
  mn: 1_000_000,
  crore: 10_000_000,
  cr: 10_000_000,
  crores: 10_000_000,
  billion: 1_000_000_000,
  bn: 1_000_000_000,
  trillion: 1_000_000_000_000,
  quadrillion: 1_000_000_000_000_000,
};

// Standalone multiplier words that scale a preceding count ("two dozen" = 24).
const MULTIPLIERS: Record<string, number> = {
  dozen: 12,
  dozens: 12,
  score: 20,
  gross: 144,
};

// Words that may *begin* a standalone spelled-out number. Single-letter and
// abbreviated scale words (k, m, t, cr...) are excluded because they collide
// with unit symbols (kelvin, meter, tonne) — those only act as magnitudes when
// they directly follow a numeric literal ("5k", "2 m" handled elsewhere).
export function canStartNumberWord(token: string): boolean {
  const t = token.toLowerCase();
  if (["k", "m", "b", "t", "mn", "bn", "cr", "and"].includes(t)) return false;
  return t in SMALL || t in TENS || t in SCALES || t in MULTIPLIERS;
}

export function isNumberWord(token: string): boolean {
  const t = token.toLowerCase();
  return (
    t in SMALL ||
    t in TENS ||
    t in SCALES ||
    t in MULTIPLIERS ||
    t === "and" ||
    t === "k" ||
    t === "m" ||
    t === "bn"
  );
}

// Is this token a number word that only makes sense *after* a quantity
// (so it can't start a fresh number on its own, e.g. "k", "lakh")?
export function isMagnitudeOnlyWord(token: string): boolean {
  const t = token.toLowerCase();
  return t in SCALES || t in MULTIPLIERS || t === "k";
}

// Combine a numeric prefix (if any) with a run of number words into a value.
// Returns null if the words don't form a number.
export function wordsToNumber(words: string[], numericPrefix?: number): number | null {
  let total = 0;
  let group = numericPrefix ?? 0;
  let touched = numericPrefix !== undefined;

  for (const raw of words) {
    const w = raw.toLowerCase();
    if (w === "and") continue;

    if (w in SMALL) {
      group += SMALL[w];
      touched = true;
    } else if (w in TENS) {
      group += TENS[w];
      touched = true;
    } else if (w === "hundred") {
      group = (group === 0 ? 1 : group) * 100;
      touched = true;
    } else if (w === "k") {
      group = (group === 0 ? 1 : group) * 1_000;
      touched = true;
    } else if (w in MULTIPLIERS) {
      group = (group === 0 ? 1 : group) * MULTIPLIERS[w];
      touched = true;
    } else if (w in SCALES) {
      const scale = SCALES[w];
      total += (group === 0 ? 1 : group) * scale;
      group = 0;
      touched = true;
    } else {
      return null;
    }
  }

  if (!touched) return null;
  return total + group;
}
