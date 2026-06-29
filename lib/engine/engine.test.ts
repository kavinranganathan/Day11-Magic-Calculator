import { describe, it, expect } from "vitest";
import { calculate } from "./index";

function primary(input: string): string {
  const r = calculate(input);
  if (!r.ok) throw new Error(`"${input}" failed: ${r.error}`);
  return r.result!.primary;
}

describe("the three flagship examples", () => {
  it("23 days + 1 day = 24 days", () => {
    expect(primary("23 days + 1 day")).toBe("24 days");
  });

  it("23 hour + 1 hour = 24 hours (and 1 day appears as a conversion)", () => {
    expect(primary("23 hour + 1 hour")).toBe("24 hours");
    const conv = calculate("23 hour + 1 hour").result!.conversions;
    expect(conv.some((c) => c.label === "days" && c.value === "1")).toBe(true);
  });

  it("24 rupees + 1 lakh = ₹1,00,024 with Indian grouping", () => {
    expect(primary("24 rupees + 1 lakh")).toBe("₹1,00,024");
  });
});

describe("time arithmetic & mixed units", () => {
  it("23 days + 1 hour breaks down to mixed units", () => {
    expect(primary("23 days + 1 hour")).toBe("23 days 1 hour");
  });
  it("90 min = 1 hour 30 minutes when expressed in hours", () => {
    expect(primary("90 min in hours")).toBe("1.5 hours");
  });
  it("2 hours + 30 minutes", () => {
    expect(primary("2 hours + 30 minutes")).toBe("2 hours 30 minutes");
  });
});

describe("number words (Indian + international)", () => {
  it("1 crore", () => {
    expect(primary("1 crore rupees")).toBe("₹1,00,00,000");
  });
  it("2.5 million dollars", () => {
    expect(primary("2.5 million dollars")).toBe("$2,500,000");
  });
  it("spelled out: twenty three days + one day", () => {
    expect(primary("twenty three days + one day")).toBe("24 days");
  });
  it("two dozen", () => {
    expect(primary("two dozen")).toBe("24");
  });
  it("two lakh fifty thousand rupees", () => {
    expect(primary("two lakh fifty thousand rupees")).toBe("₹2,50,000");
  });
});

describe("angles (the literal 360°)", () => {
  it("90° + 90° = 180°", () => {
    expect(primary("90 deg + 90 deg")).toBe("180°");
  });
  it("360 degrees = 1 turn", () => {
    const conv = calculate("360 degrees").result!.conversions;
    expect(conv.some((c) => c.label === "turns" && c.value === "1")).toBe(true);
  });
  it("180 degrees ≈ π rad", () => {
    expect(calculate("180 degrees").result!.detail).toContain("π");
  });
});

describe("length, mass, data", () => {
  it("5 km in miles", () => {
    expect(primary("5 km in miles")).toBe("3.1069 miles");
  });
  it("1 kg + 500 g", () => {
    expect(primary("1 kg + 500 g")).toBe("1 kg 500 g");
  });
  it("1 GB in MB", () => {
    expect(primary("1 GB in MB")).toBe("1,000 MB");
  });
  it("1 GiB in MiB", () => {
    expect(primary("1 GiB in MiB")).toBe("1,024 MiB");
  });
});

describe("conversions & temperature", () => {
  it("100 celsius in fahrenheit", () => {
    expect(primary("100 c in f")).toBe("212°F");
  });
  it("0 c in k", () => {
    expect(primary("0 c in k")).toBe("273.15K");
  });
});

describe("dimensional algebra", () => {
  it("100 km / 2 hours = speed", () => {
    expect(primary("100 km / 2 hours in km/h")).toBe("50 km/h");
  });
  it("60 mph in km/h", () => {
    expect(primary("60 mph in km/h")).toBe("96.5606 km/h");
  });
  it("scalar arithmetic still works", () => {
    expect(primary("2 + 2 * 3")).toBe("8");
  });
  it("percent", () => {
    expect(primary("10% of 200")).toBe("20");
  });
});

describe("error handling", () => {
  it("rejects incompatible units", () => {
    const r = calculate("2 kg + 3 meters");
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/incompatible|add/i);
  });
  it("rejects unknown units", () => {
    expect(calculate("5 blarg").ok).toBe(false);
  });
});
