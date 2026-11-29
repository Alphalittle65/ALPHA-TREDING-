import { describe, it, expect } from "vitest";
import { buildFootprint, volumeProfile, type Trade } from "../footprint/engine.js";

// 1-minute candles. tfSeconds = 60.
const tf = 60;
const base = 1700000000 - (1700000000 % 60);

function mkTrades(): Trade[] {
  // Candle 1 (base): heavy buying at 100, some selling at 99
  // Candle 2 (base+60): balanced two-sided at 101 (absorption), then a sell spike at 98
  const t: Trade[] = [];
  const c1 = base;
  // buys (isBuyerMaker=false) lifting ask at 100
  for (let i = 0; i < 10; i++) t.push({ time: c1 + i, price: 100, qty: 2, isBuyerMaker: false });
  // sells (isBuyerMaker=true) hitting bid at 99
  for (let i = 0; i < 3; i++) t.push({ time: c1 + 20 + i, price: 99, qty: 1, isBuyerMaker: true });
  const c2 = base + 60;
  // balanced two-sided at 101 (absorption): equal bid/ask big volume
  for (let i = 0; i < 8; i++) { t.push({ time: c2 + i, price: 101, qty: 5, isBuyerMaker: false }); t.push({ time: c2 + i, price: 101, qty: 5, isBuyerMaker: true }); }
  // exhaustion: big one-sided sell spike at 98
  for (let i = 0; i < 6; i++) t.push({ time: c2 + 30 + i, price: 98, qty: 10, isBuyerMaker: true });
  return t;
}

describe("buildFootprint", () => {
  const trades = mkTrades();
  const candles = buildFootprint(trades, [base, base + 60], tf, { tickSize: 0.5, imbalanceRatio: 3, valueAreaPct: 0.7 });

  it("produces one candle per time bucket", () => {
    expect(candles.length).toBe(2);
  });

  it("computes bid/ask/delta correctly for candle 1", () => {
    const c1 = candles[0];
    const cell100 = c1.cells.find((c) => c.price === 100)!;
    const cell99 = c1.cells.find((c) => c.price === 99)!;
    expect(cell100.ask).toBe(20); // 10 * 2
    expect(cell100.bid).toBe(0);
    expect(cell99.bid).toBe(3); // 3 * 1
    expect(c1.delta).toBe(20 - 3); // net +17
  });

  it("computes cumulative delta across candles", () => {
    expect(candles[0].cvd).toBe(candles[0].delta);
    expect(candles[1].cvd).toBe(candles[0].delta + candles[1].delta);
  });

  it("flags absorption at balanced high-volume price", () => {
    const c2 = candles[1];
    expect(c2.absorption).toContain(101);
  });

  it("flags exhaustion on one-sided spike", () => {
    const c2 = candles[1];
    expect(c2.exhaustion).toContain(98);
  });

  it("identifies POC as highest-volume price", () => {
    // candle2 at 101 has 80 total; 98 has 60; so POC = 101
    expect(candles[1].poc).toBe(101);
  });

  it("value area low <= POC <= value area high", () => {
    const c2 = candles[1];
    expect(c2.valueAreaLow).toBeLessThanOrEqual(c2.poc);
    expect(c2.valueAreaHigh).toBeGreaterThanOrEqual(c2.poc);
  });
});

describe("volumeProfile", () => {
  it("aggregates POC/VAH/VAL across candles", () => {
    const trades = mkTrades();
    const candles = buildFootprint(trades, [base, base + 60], tf, { tickSize: 0.5, imbalanceRatio: 3, valueAreaPct: 0.7 });
    const vp = volumeProfile(candles, 0.7);
    expect(vp.totalVol).toBeGreaterThan(0);
    expect(vp.val).toBeLessThanOrEqual(vp.poc);
    expect(vp.vah).toBeGreaterThanOrEqual(vp.poc);
    expect(vp.rows.length).toBeGreaterThan(0);
  });
});