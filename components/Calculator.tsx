"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { calculate } from "@/lib/engine";
import { EXAMPLE_GROUPS, HERO_EXAMPLES } from "./examples";

const DIM_STYLES: Record<string, { label: string; ring: string; glow: string }> = {
  time: { label: "Time", ring: "border-indigo-400/40 text-indigo-200", glow: "from-indigo-500/20" },
  currency: { label: "Currency", ring: "border-emerald-400/40 text-emerald-200", glow: "from-emerald-500/20" },
  angle: { label: "Angle", ring: "border-fuchsia-400/40 text-fuchsia-200", glow: "from-fuchsia-500/20" },
  length: { label: "Length", ring: "border-sky-400/40 text-sky-200", glow: "from-sky-500/20" },
  mass: { label: "Mass", ring: "border-amber-400/40 text-amber-200", glow: "from-amber-500/20" },
  data: { label: "Data", ring: "border-cyan-400/40 text-cyan-200", glow: "from-cyan-500/20" },
  temperature: { label: "Temperature", ring: "border-rose-400/40 text-rose-200", glow: "from-rose-500/20" },
  compound: { label: "Compound", ring: "border-violet-400/40 text-violet-200", glow: "from-violet-500/20" },
  number: { label: "Number", ring: "border-slate-400/40 text-slate-200", glow: "from-slate-500/20" },
};

const HISTORY_KEY = "calc360:history";

const DEFAULT_INPUT = "23 days + 1 hour";

export default function Calculator() {
  // Empty on the server so SSR and the first client render agree; the real
  // default (or ?q=) is applied after mount, avoiding locale-formatting
  // hydration mismatches from the computed result.
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Hydrate from ?q= and localStorage on mount.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q");
    setInput(q ?? DEFAULT_INPUT);
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) setHistory(JSON.parse(raw));
    } catch {
      /* ignore */
    }
    inputRef.current?.focus();
  }, []);

  const calc = useMemo(() => calculate(input), [input]);

  const pin = useCallback(() => {
    const value = input.trim();
    if (!value || !calc.ok) return;
    setHistory((prev) => {
      const next = [value, ...prev.filter((h) => h !== value)].slice(0, 12);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, [input, calc.ok]);

  const share = useCallback(() => {
    const url = `${window.location.origin}${window.location.pathname}?q=${encodeURIComponent(input.trim())}`;
    navigator.clipboard?.writeText(url).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      },
      () => {},
    );
  }, [input]);

  const clearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      /* ignore */
    }
  };

  const dim = calc.result ? DIM_STYLES[calc.result.dimension] ?? DIM_STYLES.number : DIM_STYLES.number;
  const showError = input.trim().length > 0 && !calc.ok && !!calc.error;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-7 px-5 py-10 sm:py-16">
      {/* Header */}
      <header className="flex flex-col items-center text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/60">
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          deterministic · offline · zero API keys
        </div>
        <h1 className="text-5xl font-black tracking-tight sm:text-6xl">
          <span className="gradient-text">360°</span>
        </h1>
        <p className="mt-2 max-w-md text-balance text-sm text-white/55 sm:text-base">
          The calculator that understands <em className="not-italic text-white/80">everything</em> — days plus hours,
          rupees plus lakhs, degrees plus turns. Just type it like you&apos;d say it.
        </p>
      </header>

      {/* Input + result card */}
      <section className="glass rounded-3xl p-5 shadow-2xl shadow-black/40 sm:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pin();
          }}
          className="relative"
        >
          <div className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/30">∑</div>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            placeholder="try: 23 days + 1 hour"
            aria-label="Calculator expression"
            className="w-full rounded-2xl border border-white/10 bg-black/30 py-4 pl-10 pr-28 font-mono text-lg text-white outline-none transition focus:border-indigo-400/60 focus:ring-4 focus:ring-indigo-500/10 sm:text-xl"
          />
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
            {input && (
              <button
                type="button"
                onClick={() => {
                  setInput("");
                  inputRef.current?.focus();
                }}
                className="rounded-lg px-2 py-1.5 text-xs text-white/40 transition hover:text-white/80"
                aria-label="Clear"
              >
                clear
              </button>
            )}
            <button
              type="button"
              onClick={share}
              disabled={!calc.ok}
              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-white/70 transition hover:bg-white/10 disabled:opacity-30"
            >
              {copied ? "copied!" : "share"}
            </button>
          </div>
        </form>

        {/* Result */}
        <div className="mt-5 min-h-[120px]">
          {calc.ok && calc.result ? (
            <div key={calc.result.primary + input} className="animate-pop">
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider ${dim.ring}`}
                >
                  {dim.label}
                </span>
                <span className="font-mono text-xs text-white/30">= result</span>
              </div>

              <div className="mt-3 break-words font-mono text-3xl font-bold leading-tight text-white sm:text-4xl">
                {calc.result.primary}
              </div>
              {calc.result.detail && (
                <div className="mt-1 font-mono text-base text-white/45">{calc.result.detail}</div>
              )}

              {calc.result.conversions.length > 0 && (
                <div className="mt-5">
                  <div className="mb-2 text-[11px] uppercase tracking-wider text-white/35">also equals</div>
                  <div className="flex flex-wrap gap-2">
                    {calc.result.conversions.map((c) => (
                      <span
                        key={c.label}
                        className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-sm"
                      >
                        <span className="text-white/85">{c.value}</span>{" "}
                        <span className="text-white/40">{c.label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {calc.result.note && <p className="mt-4 text-xs text-white/30">ⓘ {calc.result.note}</p>}
            </div>
          ) : showError ? (
            <div className="animate-pop rounded-2xl border border-rose-400/20 bg-rose-500/5 p-4 text-sm text-rose-200/90">
              {calc.error}
            </div>
          ) : (
            <div className="flex h-[120px] items-center justify-center text-sm text-white/25">
              Start typing an expression…
            </div>
          )}
        </div>
      </section>

      {/* Hero quick chips */}
      <div className="flex flex-wrap justify-center gap-2">
        {HERO_EXAMPLES.map((ex) => (
          <button
            key={ex}
            onClick={() => setInput(ex)}
            className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 font-mono text-xs text-white/70 transition hover:border-indigo-400/40 hover:text-white"
          >
            {ex}
          </button>
        ))}
      </div>

      {/* History */}
      {history.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs uppercase tracking-wider text-white/35">History</h2>
            <button onClick={clearHistory} className="text-xs text-white/30 transition hover:text-white/70">
              clear
            </button>
          </div>
          <div className="flex flex-col gap-1.5">
            {history.map((h) => {
              const r = calculate(h);
              return (
                <button
                  key={h}
                  onClick={() => setInput(h)}
                  className="group flex items-center justify-between gap-4 rounded-xl border border-white/5 bg-white/[0.02] px-4 py-2.5 text-left transition hover:border-white/15 hover:bg-white/[0.04]"
                >
                  <span className="truncate font-mono text-sm text-white/55 group-hover:text-white/80">{h}</span>
                  <span className="shrink-0 font-mono text-sm text-white/80">
                    {r.ok ? r.result!.primary : "—"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Examples library */}
      <section>
        <h2 className="mb-3 text-xs uppercase tracking-wider text-white/35">Explore what it can do</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {EXAMPLE_GROUPS.map((g) => (
            <div key={g.label} className="glass rounded-2xl p-4">
              <div className="mb-2.5 flex items-center gap-2 text-sm font-medium text-white/80">
                <span>{g.emoji}</span>
                {g.label}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {g.items.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => setInput(ex)}
                    className="rounded-lg border border-white/5 bg-black/20 px-2.5 py-1 font-mono text-xs text-white/60 transition hover:border-indigo-400/40 hover:text-white"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer className="pb-4 pt-2 text-center text-xs text-white/25">
        Built with a hand-rolled dimensional-analysis engine · {EXAMPLE_GROUPS.reduce((n, g) => n + g.items.length, 0)}+
        examples · Next.js on Vercel
      </footer>
    </main>
  );
}
