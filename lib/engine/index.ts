import { evaluate as evaluateExpr } from "./parser";
import { format, FormattedResult } from "./format";
import { TokenizeError } from "./tokenizer";
import { EvalError } from "./quantity";

export type { FormattedResult } from "./format";

export interface CalcResult {
  ok: boolean;
  input: string;
  result?: FormattedResult;
  error?: string;
}

// The single public entry point: take a natural-language expression and return
// a fully formatted, dimension-aware result (or a friendly error).
export function calculate(input: string): CalcResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, input, error: "" };
  try {
    const q = evaluateExpr(trimmed);
    return { ok: true, input, result: format(q) };
  } catch (e) {
    let msg = "Couldn't understand that expression.";
    if (e instanceof EvalError || e instanceof TokenizeError) msg = e.message;
    else if (e instanceof Error) msg = e.message;
    return { ok: false, input, error: msg };
  }
}

export { evaluate } from "./parser";
