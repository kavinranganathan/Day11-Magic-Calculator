# 360° — the calculator that understands everything

A natural-language, **unit-aware** calculator. Type expressions the way you'd say them and it does real dimensional analysis:

```
23 days + 1 day        → 24 days
23 hour + 1 hour       → 24 hours        (also = 1 day)
24 rupees + 1 lakh     → ₹1,00,024       (1 lakh 24 rupees)
90° + 90°              → 180°            (½ turn, 1π rad)
5 km in miles          → 3.1069 miles
100 km / 2 hours in km/h → 50 km/h
twenty three days + one day → 24 days
100 celsius in fahrenheit   → 212°F
```

No API keys, no network calls — a hand-rolled engine runs entirely client-side, so it's instant and works offline.

## What it understands

- **Dimensions:** time, length, mass, currency, angle, data, temperature — ~90 units.
- **Indian + international number words:** `lakh`, `crore`, `million`, `billion`, `dozen`, `k`, and spelled-out cardinals (`twenty three`).
- **Real arithmetic:** `+ - * / ^`, parentheses, percentages, and `in`/`to`/`as`/`per` conversions.
- **Dimensional algebra:** `distance / time → speed`, compound units, automatic simplification.
- **Smart formatting:** Indian digit grouping (₹1,00,024), mixed-unit breakdowns (`23 days 1 hour`), and alternate-unit conversions.
- **Extras:** live evaluation, shareable `?q=` URLs, local history, examples gallery.

## Architecture

The engine (`lib/engine/`, pure TypeScript, zero dependencies) is a pipeline:

| Module | Job |
| --- | --- |
| `dims.ts` | The 7 base dimensions and vector math over them |
| `units.ts` | Unit registry, currency rates, alias lookup |
| `numberWords.ts` | Indian + international number-word parsing |
| `tokenizer.ts` | Character scanner + number-word folding |
| `parser.ts` | Precedence-climbing evaluator → `Quantity` |
| `quantity.ts` | Dimension-aware add/mul/div/convert |
| `format.ts` | Human-friendly, locale-aware output |
| `index.ts` | `calculate(input)` — the single public entry point |

The UI is a Next.js App Router app (`app/`, `components/`) styled with Tailwind v4.

## Develop

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # 26 engine tests (vitest)
npm run build
```

## Deploy to Vercel

Zero config — it's a standard Next.js app.

```bash
vercel            # preview
vercel --prod     # production
```

Or push to a Git repo and import it at [vercel.com/new](https://vercel.com/new).
