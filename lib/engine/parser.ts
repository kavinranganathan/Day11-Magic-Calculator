import { Token, tokenize } from "./tokenizer";
import { UnitDef, UNITS, lookupUnit } from "./units";
import { addDims, subDims, scaleDims, dimsEqual } from "./dims";
import {
  Quantity,
  scalar,
  fromUnit,
  add,
  multiply,
  divide,
  power,
  negate,
  convertToDef,
  EvalError,
} from "./quantity";

// A recursive-descent / precedence-climbing evaluator that produces a Quantity.
class Parser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private next(): Token | undefined {
    return this.tokens[this.pos++];
  }

  private expect(type: Token["type"]): Token {
    const t = this.next();
    if (!t || t.type !== type) throw new EvalError(`Expected ${type}.`);
    return t;
  }

  parse(): Quantity {
    if (this.tokens.length === 0) throw new EvalError("Nothing to calculate.");
    const q = this.parseConversion();
    if (this.pos < this.tokens.length) {
      const t = this.tokens[this.pos];
      throw new EvalError(`Unexpected "${t.value}".`);
    }
    return q;
  }

  private parseConversion(): Quantity {
    let left = this.parseAdditive();
    while (this.peek()?.type === "convert") {
      this.next();
      const def = this.readUnitSpec();
      left = convertToDef(left, def);
    }
    return left;
  }

  private parseAdditive(): Quantity {
    let left = this.parseMultiplicative();
    while (this.peek()?.type === "op" && (this.peek()!.value === "+" || this.peek()!.value === "-")) {
      const op = this.next()!.value;
      const right = this.parseMultiplicative();
      left = add(left, right, op === "-");
    }
    return left;
  }

  private parseMultiplicative(): Quantity {
    let left = this.parseUnary();
    while (this.peek()?.type === "op" && (this.peek()!.value === "*" || this.peek()!.value === "/")) {
      const op = this.next()!.value;
      const right = this.parseUnary();
      left = op === "*" ? multiply(left, right) : divide(left, right);
    }
    return left;
  }

  private parseUnary(): Quantity {
    const t = this.peek();
    if (t?.type === "op" && (t.value === "+" || t.value === "-")) {
      this.next();
      const operand = this.parseUnary();
      return t.value === "-" ? negate(operand) : operand;
    }
    return this.parsePower();
  }

  private parsePower(): Quantity {
    const base = this.parsePostfix();
    if (this.peek()?.type === "op" && this.peek()!.value === "^") {
      this.next();
      const exp = this.parseUnary(); // right-associative
      return power(base, exp);
    }
    return base;
  }

  private parsePostfix(): Quantity {
    let q = this.parsePrimary();
    while (this.peek()?.type === "percent") {
      this.next();
      q = multiply(q, scalar(0.01));
    }
    return q;
  }

  private parsePrimary(): Quantity {
    const t = this.peek();
    if (!t) throw new EvalError("Unexpected end of expression.");

    if (t.type === "lparen") {
      this.next();
      const inner = this.parseConversion();
      this.expect("rparen");
      return inner;
    }

    if (t.type === "number") {
      this.next();
      // optional trailing unit, e.g. "23 days", "90 °"
      const u = this.peek();
      if (u?.type === "ident") {
        const unit = lookupUnit(u.value);
        if (unit) {
          this.next();
          return fromUnit(t.num!, unit);
        }
      }
      return scalar(t.num!);
    }

    if (t.type === "ident") {
      const unit = lookupUnit(t.value);
      if (!unit) throw new EvalError(`Unknown unit or word "${t.value}".`);
      this.next();
      // Currency symbol/word used as a prefix: "$5", "rs 100".
      if (unit.kind === "currency") {
        const after = this.peek();
        if (after?.type === "number") {
          this.next();
          return fromUnit(after.num!, unit);
        }
      }
      // Bare unit means a quantity of magnitude 1 (enables "km/h", denominators).
      return fromUnit(1, unit);
    }

    throw new EvalError(`Unexpected "${t.value}".`);
  }

  // Parse a (possibly compound) unit specification for a conversion target,
  // e.g. "miles", "km/h", "m/s", "kg*m". Returns a synthetic UnitDef.
  private readUnitSpec(): UnitDef {
    const first = this.next();
    if (!first || first.type !== "ident") throw new EvalError("Expected a unit to convert to.");
    const base = lookupUnit(first.value);
    if (!base) throw new EvalError(`Unknown unit "${first.value}".`);

    let dims = base.dims.slice();
    let factor = base.factor;
    let symbol = base.symbol;
    let plural = base.plural;
    let kind = base.kind;
    let currency = base.currency;
    let offset = base.offset;
    let compoundUsed = false;

    while (this.peek()?.type === "op" && (this.peek()!.value === "/" || this.peek()!.value === "*")) {
      const op = this.next()!.value;
      const idt = this.next();
      if (!idt || idt.type !== "ident") throw new EvalError("Expected a unit after operator.");
      const u = lookupUnit(idt.value);
      if (!u) throw new EvalError(`Unknown unit "${idt.value}".`);
      compoundUsed = true;
      if (op === "/") {
        dims = subDims(dims, u.dims);
        factor = factor / u.factor;
        symbol = `${symbol}/${u.symbol}`;
      } else {
        dims = addDims(dims, u.dims);
        factor = factor * u.factor;
        symbol = `${symbol}·${u.symbol}`;
      }
    }

    if (this.peek()?.type === "op" && this.peek()!.value === "^") {
      this.next();
      const expTok = this.next();
      if (!expTok || expTok.type !== "number") throw new EvalError("Expected a power.");
      const e = expTok.num!;
      dims = scaleDims(dims, e);
      factor = Math.pow(factor, e);
      symbol = `${symbol}^${e}`;
      compoundUsed = true;
    }

    if (!compoundUsed) return base;

    // If the composed unit matches a named unit (e.g. km/h, m/s), prefer it
    // so display uses the nice symbol rather than "km/hr".
    const named = UNITS.find(
      (u) =>
        u.aliases.length > 0 &&
        dimsEqual(u.dims, dims) &&
        Math.abs(u.factor - factor) <= 1e-9 * Math.max(1, Math.abs(factor)),
    );
    if (named) return named;

    return {
      symbol,
      name: symbol,
      plural: symbol,
      dims,
      factor,
      kind: kind === "currency" || kind === "temp" ? "linear" : kind,
      currency,
      offset,
      aliases: [],
    };
  }
}

export function evaluate(input: string): Quantity {
  const tokens = tokenize(input);
  return new Parser(tokens).parse();
}
