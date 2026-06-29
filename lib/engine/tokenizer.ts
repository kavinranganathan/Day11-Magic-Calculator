import { isNumberWord, canStartNumberWord, wordsToNumber } from "./numberWords";

export type TokenType = "number" | "ident" | "op" | "lparen" | "rparen" | "convert" | "percent";

export interface Token {
  type: TokenType;
  value: string; // raw text; for numbers, the numeric string
  num?: number; // parsed value for number tokens
}

const CURRENCY_CHARS: Record<string, string> = {
  "₹": "rs",
  $: "$",
  "€": "€",
  "£": "£",
  "¥": "¥",
};

const CONVERT_WORDS = new Set(["in", "to", "as", "into"]);

export class TokenizeError extends Error {}

function isDigit(c: string) {
  return c >= "0" && c <= "9";
}

function isLetter(c: string) {
  return (c >= "a" && c <= "z") || (c >= "A" && c <= "Z");
}

// Stage 1: raw character scan.
function scan(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = input.length;

  while (i < n) {
    const c = input[i];

    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      i++;
      continue;
    }

    if (isDigit(c) || (c === "." && isDigit(input[i + 1] ?? ""))) {
      let j = i;
      let raw = "";
      while (j < n && (isDigit(input[j]) || input[j] === "." || input[j] === ",")) {
        raw += input[j];
        j++;
      }
      // scientific notation: 1e6, 2.5e-3
      if ((input[j] === "e" || input[j] === "E") && (isDigit(input[j + 1] ?? "") || ((input[j + 1] === "+" || input[j + 1] === "-") && isDigit(input[j + 2] ?? "")))) {
        raw += input[j];
        j++;
        if (input[j] === "+" || input[j] === "-") {
          raw += input[j];
          j++;
        }
        while (j < n && isDigit(input[j])) {
          raw += input[j];
          j++;
        }
      }
      const cleaned = raw.replace(/,/g, "");
      const num = Number(cleaned);
      if (!Number.isFinite(num)) throw new TokenizeError(`Bad number: "${raw}"`);
      tokens.push({ type: "number", value: cleaned, num });
      i = j;
      continue;
    }

    if (isLetter(c)) {
      let j = i;
      let raw = "";
      while (j < n && (isLetter(input[j]) || input[j] === "-")) {
        raw += input[j];
        j++;
      }
      tokens.push({ type: "ident", value: raw });
      i = j;
      continue;
    }

    if (c === "°") {
      tokens.push({ type: "ident", value: "°" });
      i++;
      continue;
    }

    if (c in CURRENCY_CHARS) {
      tokens.push({ type: "ident", value: CURRENCY_CHARS[c] });
      i++;
      continue;
    }

    if (c === "(") {
      tokens.push({ type: "lparen", value: c });
      i++;
      continue;
    }
    if (c === ")") {
      tokens.push({ type: "rparen", value: c });
      i++;
      continue;
    }
    if (c === "%") {
      tokens.push({ type: "percent", value: c });
      i++;
      continue;
    }

    if (c === "+" || c === "-") {
      tokens.push({ type: "op", value: c });
      i++;
      continue;
    }
    if (c === "*" || c === "×" || c === "·") {
      tokens.push({ type: "op", value: "*" });
      i++;
      continue;
    }
    if (c === "/" || c === "÷") {
      tokens.push({ type: "op", value: "/" });
      i++;
      continue;
    }
    if (c === "^") {
      tokens.push({ type: "op", value: "^" });
      i++;
      continue;
    }

    throw new TokenizeError(`Unexpected character "${c}"`);
  }

  return tokens;
}

// Stage 2: fold number words ("twenty three", "1 lakh", "2 dozen") into numbers,
// and reclassify conversion keywords / "per".
function fold(tokens: Token[]): Token[] {
  const out: Token[] = [];
  let i = 0;

  const gatherWordRun = (start: number): number => {
    // Returns index after a maximal run of number-words starting at `start`.
    let j = start;
    while (j < tokens.length && tokens[j].type === "ident" && isNumberWord(tokens[j].value)) {
      // Don't let a trailing/standalone "and" extend the run unless a number word follows.
      if (tokens[j].value.toLowerCase() === "and") {
        const next = tokens[j + 1];
        if (!(next && next.type === "ident" && isNumberWord(next.value) && next.value.toLowerCase() !== "and")) break;
      }
      j++;
    }
    return j;
  };

  while (i < tokens.length) {
    const t = tokens[i];

    if (t.type === "ident" && CONVERT_WORDS.has(t.value.toLowerCase())) {
      out.push({ type: "convert", value: t.value.toLowerCase() });
      i++;
      continue;
    }
    if (t.type === "ident" && t.value.toLowerCase() === "per") {
      out.push({ type: "op", value: "/" });
      i++;
      continue;
    }
    if (t.type === "ident" && t.value.toLowerCase() === "of") {
      // "10% of 200" -> treat "of" as multiplication
      out.push({ type: "op", value: "*" });
      i++;
      continue;
    }

    if (t.type === "number") {
      // Fold following magnitude words into the number (e.g. "1 lakh", "2 dozen", "twenty" ... ).
      const end = gatherWordRun(i + 1);
      if (end > i + 1) {
        const words = tokens.slice(i + 1, end).map((x) => x.value);
        const v = wordsToNumber(words, t.num!);
        if (v !== null) {
          out.push({ type: "number", value: String(v), num: v });
          i = end;
          continue;
        }
      }
      out.push(t);
      i++;
      continue;
    }

    if (t.type === "ident" && canStartNumberWord(t.value)) {
      // A spelled-out number, e.g. "twenty three", "two dozen", "hundred".
      const end = gatherWordRun(i);
      const words = tokens.slice(i, end).map((x) => x.value);
      const v = wordsToNumber(words);
      if (v !== null) {
        out.push({ type: "number", value: String(v), num: v });
        i = end;
        continue;
      }
    }

    out.push(t);
    i++;
  }

  return out;
}

export function tokenize(input: string): Token[] {
  return fold(scan(input));
}
