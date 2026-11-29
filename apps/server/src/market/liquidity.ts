// ALPHA TRADING — Order-book collection pipeline + liquidity heatmap.
// Powered by Sasith. HONEST: collects REAL observed Binance depth snapshots over
// time into an in-memory ring buffer (per symbol). The liquidity heatmap shows
// OBSERVED order-book liquidity only. Liquidation levels are ESTIMATED from
// leverage scenarios and clearly labelled — never presented as real exchange data.

import type { OrderBook } from "./types.js";

export interface DepthSnapshot { ts: number; bids: { price: number; qty: number }[]; asks: { price: number; qty: number }[]; }
export interface HeatCell { price: number; bid: number; ask: number; total: number; }

const MAX_SNAPSHOTS = 600; // ring buffer per symbol (~10 min at 1/s)
const store = new Map<string, DepthSnapshot[]>();

export function recordDepth(symbol: string, ob: OrderBook) {
  const arr = store.get(symbol) ?? [];
  arr.push({ ts: ob.ts, bids: ob.bids, asks: ob.asks });
  while (arr.length > MAX_SNAPSHOTS) arr.shift();
  store.set(symbol, arr);
}

export function getSnapshots(symbol: string): DepthSnapshot[] { return store.get(symbol) ?? []; }

// Aggregate observed depth across collected snapshots into a price->volume heatmap.
export function liquidityHeatmap(symbol: string, bucket = 0): HeatCell[] {
  const snaps = store.get(symbol) ?? [];
  if (!snaps.length) return [];
  const map = new Map<number, { bid: number; ask: number }>();
  const tick = bucket || inferTick(snaps[0]);
  for (const s of snaps) {
    for (const b of s.bids) { const p = round(b.price, tick); const e = map.get(p) ?? { bid: 0, ask: 0 }; e.bid += b.qty; map.set(p, e); }
    for (const a of s.asks) { const p = round(a.price, tick); const e = map.get(p) ?? { bid: 0, ask: 0 }; e.ask += a.qty; map.set(p, e); }
  }
  return [...map.entries()].map(([price, v]) => ({ price, bid: v.bid, ask: v.ask, total: v.bid + v.ask })).sort((a, b) => a.price - b.price);
}

// ESTIMATED liquidation clusters from a leverage scenario. Clearly NOT real data.
export interface LiqCluster { price: number; side: "LONG" | "SHORT"; size: number; }
export function estimateLiquidations(currentPrice: number, leverage = 10, tick = 0): LiqCluster[] {
  const clusters: LiqCluster[] = [];
  const step = tick || currentPrice * 0.005;
  // Rough maintenance-margin liquidation bands at +/- (1/leverage) from entry.
  const band = currentPrice / leverage;
  for (let i = 1; i <= 5; i++) {
    clusters.push({ price: currentPrice - band * i * 0.2, side: "LONG", size: 1 / i });
    clusters.push({ price: currentPrice + band * i * 0.2, side: "SHORT", size: 1 / i });
  }
  void step;
  return clusters;
}

function round(p: number, tick: number) { return Math.round(p / tick) * tick; }
function inferTick(s: DepthSnapshot): number {
  const p = s.bids[0]?.price ?? s.asks[0]?.price ?? 100;
  if (p >= 1000) return 1; if (p >= 100) return 0.1; if (p >= 1) return 0.01; return 0.0001;
}