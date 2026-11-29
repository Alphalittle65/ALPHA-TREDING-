import { describe, it, expect } from "vitest";
import { validatePine } from "../pine/validator.js";
import { runPineSandbox } from "../pine/sandbox.js";
import type { Candle } from "@alpha/shared";

function candles(n: number): Candle[] {
  const out: Candle[] = [];
  let p = 100;
  for (let i = 0; i < n; i++) {
    p += Math.sin(i / 3) * 2;
    out.push({ time: 1700000000 + i * 60, open: p, high: p + 2, low: p - 2, close: p + Math.cos(i) , volume: 100 + i });
  }
  return out;
}

describe("validatePine", () => {
  it("accepts a simple supported script", () => {
    const r = validatePine('//@version=5\nindicator("EMA")\nfast = ta.ema(close, 9)\nplot(fast)');
    expect(r.ok).toBe(true);
    expect(r.supported).toContain("ta.ema");
    expect(r.supported).toContain("plot");
  });

  it("errors on missing declaration", () => {
    const r = validatePine('x = 1\nplot(x)');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => /declaration/i.test(i.message))).toBe(true);
  });

  it("flags unsupported array functions with line numbers", () => {
    const r = validatePine('//@version=5\nindicator("x")\na = array.new_float()\nplot(close)');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.line === 3 && /array/.test(i.message))).toBe(true);
    expect(r.unsupported.length).toBeGreaterThan(0);
  });

  it("flags forbidden tokens", () => {
    const r = validatePine('//@version=5\nindicator("x")\nrequire("fs")\nplot(close)');
    expect(r.ok).toBe(false);
  });
});

describe("runPineSandbox", () => {
  it("executes a supported script in the sandbox and returns plots", async () => {
    const code = '//@version=5\nindicator("EMA")\nfast = ta.ema(close, 9)\nplot(fast)';
    const r = await runPineSandbox(code, candles(50), "v5");
    expect(r.ok).toBe(true);
    expect(r.plots.length).toBe(1);
    expect(r.plots[0].data.length).toBe(50);
  }, 10000);

  it("returns validation errors without executing", async () => {
    const r = await runPineSandbox('x = 1\nplot(x)', candles(10), "v5");
    expect(r.ok).toBe(false);
    expect(r.errors.length).toBeGreaterThan(0);
  });

  it("rejects scripts that transpile to nothing", async () => {
    const r = await runPineSandbox('//@version=5\nindicator("x")\nplotshape(close)', candles(10), "v5");
    expect(r.ok).toBe(false);
  });
});