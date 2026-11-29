// Real per-type chart transforms. Each produces series data from raw candles.
import type { Candle, ChartType } from "@alpha/shared";

export interface RenderCandle { time: number; open: number; high: number; low: number; close: number; volume?: number; }
export interface RenderResult {
  candles: RenderCandle[];
  line?: { time: number; value: number }[];
  area?: { time: number; value: number }[];
  note?: string; // e.g. "Pro chart type requires subscription"
}

export function transformChartType(type: ChartType, candles: Candle[]): RenderResult {
  switch (type) {
    case "Candles": return { candles };
    case "Bars": return { candles };
    case "HollowCandles": return { candles };
    case "VolumeCandles": return { candles };
    case "HeikinAshi": {
      const out: RenderCandle[] = [];
      let haOpen = candles[0]?.open ?? 0;
      for (const c of candles) {
        const close = (c.open + c.high + c.low + c.close) / 4;
        const open = (haOpen + close) / 2;
        const high = Math.max(c.high, open, close);
        const low = Math.min(c.low, open, close);
        out.push({ time: c.time, open, high, low, close, volume: c.volume });
        haOpen = open;
      }
      return { candles: out };
    }
    case "Line": return { candles: [], line: candles.map((c) => ({ time: c.time, value: c.close })) };
    case "LineMarkers": return { candles: [], line: candles.map((c) => ({ time: c.time, value: c.close })) };
    case "StepLine": return { candles: [], line: candles.map((c) => ({ time: c.time, value: c.close })) };
    case "Area": return { candles: [], area: candles.map((c) => ({ time: c.time, value: c.close })) };
    case "HLCArea": return { candles: [], area: candles.map((c) => ({ time: c.time, value: (c.high + c.low + c.close) / 3 })) };
    case "Baseline": return { candles: [], line: candles.map((c) => ({ time: c.time, value: c.close })) };
    case "Columns": return { candles };
    case "HighLow": return { candles };
    case "Renko": return { candles: renko(candles) };
    case "RangeBars": return { candles: rangeBars(candles) };
    case "LineBreak": return { candles: lineBreak(candles) };
    case "Kagi": return { candles: kagi(candles) };
    case "PointFigure": return { candles: pointFigure(candles) };
    case "VolumeFootprint":
    case "TPO":
    case "SessionVolumeProfile":
    case "StandaloneVolumeProfile":
      return { candles, note: "PRO" };
    default: return { candles };
  }
}

function renko(candles: Candle[], brick = 0): RenderCandle[] {
  if (!candles.length) return [];
  if (!brick) { const rs = candles.map((c) => c.high - c.low).sort((a, b) => a - b); brick = rs[Math.floor(rs.length / 2)] || candles[0].close * 0.005; }
  const out: RenderCandle[] = [];
  let open = candles[0].open, close = candles[0].close, t = candles[0].time;
  for (const c of candles) {
    while (Math.abs(c.close - close) >= brick) {
      const dir = c.close > close ? 1 : -1;
      open = close; close = close + dir * brick; t = c.time;
      out.push({ time: t, open, high: Math.max(open, close), low: Math.min(open, close), close });
    }
  }
  return out;
}

function rangeBars(candles: Candle[], range = 0): RenderCandle[] {
  if (!candles.length) return [];
  if (!range) { const rs = candles.map((c) => c.high - c.low).sort((a, b) => a - b); range = rs[Math.floor(rs.length / 2)] || 1; }
  const out: RenderCandle[] = [];
  let open = candles[0].open, t = candles[0].time;
  for (const c of candles) {
    let high = c.high, low = c.low;
    while (high - low >= range) {
      const close = open + range;
      out.push({ time: t, open, high: Math.max(open, close), low: Math.min(open, close), close });
      open = close; low = close; t = c.time;
    }
  }
  return out;
}

function lineBreak(candles: Candle[], n = 3): RenderCandle[] {
  const out: RenderCandle[] = [];
  for (const c of candles) {
    out.push({ time: c.time, open: c.open, high: c.high, low: c.low, close: c.close });
    while (out.length > n) {
      const lastN = out.slice(-n - 1);
      const maxH = Math.max(...lastN.slice(0, n).map((x) => x.high));
      const minL = Math.min(...lastN.slice(0, n).map((x) => x.low));
      if (lastN[n].close > maxH || lastN[n].close < minL) break;
      out.splice(out.length - 2, 1); // remove the 2nd-to-last (replaced)
    }
  }
  return out;
}

function kagi(candles: Candle[], reversal = 0): RenderCandle[] {
  if (!candles.length) return [];
  if (!reversal) { const rs = candles.map((c) => c.high - c.low).sort((a, b) => a - b); reversal = rs[Math.floor(rs.length / 2)] || candles[0].close * 0.01; }
  const out: RenderCandle[] = [];
  let dir = 1, anchor = candles[0].close, prev = candles[0].close, t = candles[0].time;
  for (const c of candles) {
    if (dir === 1 && c.close > prev) { prev = c.close; out.push({ time: c.time, open: anchor, high: c.close, low: anchor, close: c.close }); }
    else if (dir === -1 && c.close < prev) { prev = c.close; out.push({ time: c.time, open: anchor, high: anchor, low: c.close, close: c.close }); }
    else if (Math.abs(c.close - anchor) >= reversal) { dir *= -1; anchor = prev; prev = c.close; t = c.time; out.push({ time: t, open: anchor, high: Math.max(anchor, c.close), low: Math.min(anchor, c.close), close: c.close }); }
  }
  return out;
}

function pointFigure(candles: Candle[], box = 0, rev = 3): RenderCandle[] {
  if (!candles.length) return [];
  if (!box) { const rs = candles.map((c) => c.high - c.low).sort((a, b) => a - b); box = rs[Math.floor(rs.length / 2)] || candles[0].close * 0.01; }
  const out: RenderCandle[] = [];
  let dir = 1, count = 0, top = candles[0].close, bottom = candles[0].close, t = candles[0].time;
  for (const c of candles) {
    if (dir === 1) {
      if (c.close >= top + box) { top = c.close; count++; out.push({ time: c.time, open: top - box, high: top, low: top - box, close: top }); }
      else if (c.close <= top - rev * box) { dir = -1; bottom = top; count = 0; }
    } else {
      if (c.close <= bottom - box) { bottom = c.close; count++; out.push({ time: c.time, open: bottom + box, high: bottom + box, low: bottom, close: bottom }); }
      else if (c.close >= bottom + rev * box) { dir = 1; top = bottom; count = 0; }
    }
    t = c.time;
  }
  void count; void t;
  return out;
}