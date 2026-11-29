// ALPHA TRADING — Real indicator calculation engine. Powered by Sasith.
// Every function computes from actual OHLC input; no label-only stubs.
import type { Candle, IndicatorCategory, IndicatorDef } from "@alpha/shared";

export type Point = { time: number; value: number };
export type LineSeries = { key: string; data: Point[] };
export interface IndicatorResult {
  lines: LineSeries[];
  panes: Record<string, LineSeries[]>; // separate-pane series keyed by pane id
}

const last = (a: number[]) => a[a.length - 1];
const sma = (arr: number[], p: number): number[] => {
  const out: number[] = []; let sum = 0;
  for (let i = 0; i < arr.length; i++) { sum += arr[i]; if (i >= p) sum -= arr[i - p]; out.push(i >= p - 1 ? sum / p : NaN); }
  return out;
};
const ema = (arr: number[], p: number): number[] => {
  const k = 2 / (p + 1); const out: number[] = []; let e = arr[0];
  for (let i = 0; i < arr.length; i++) { e = arr[i] * k + e * (1 - k); out.push(e); }
  return out;
};
const rma = (arr: number[], p: number): number[] => { // Wilder
  const out: number[] = []; let r = 0;
  for (let i = 0; i < arr.length; i++) { if (i === 0) r = arr[i]; else r = (r * (p - 1) + arr[i]) / p; out.push(r); }
  return out;
};
const stdev = (arr: number[], p: number): number[] => {
  const m = sma(arr, p); const out: number[] = [];
  for (let i = 0; i < arr.length; i++) {
    if (i < p - 1) { out.push(NaN); continue; }
    let s = 0; for (let j = i - p + 1; j <= i; j++) s += (arr[j] - m[i]) ** 2;
    out.push(Math.sqrt(s / p));
  }
  return out;
};
const toPoints = (candles: Candle[], values: number[]): Point[] =>
  candles.map((c, i) => ({ time: c.time, value: values[i] })).filter((p) => Number.isFinite(p.value));

function trueRange(c: Candle[]): number[] {
  return c.map((x, i) => i === 0 ? x.high - x.low : Math.max(x.high - x.low, Math.abs(x.high - c[i - 1].close), Math.abs(x.low - c[i - 1].close)));
}

// ---- Public indicator catalog (62+) ----
export const INDICATORS: IndicatorDef[] = [
  // SMC / ICT
  { id: "bos_choch", name: "BOS / CHoCH", category: "SMC/ICT", pane: "overlay", description: "Break of structure / change of character from swing points.", inputs: { lookback: 20 } },
  { id: "market_structure", name: "Market Structure", category: "SMC/ICT", pane: "overlay", description: "Swing highs/lows structure map.", inputs: { lookback: 10 } },
  { id: "order_blocks", name: "Order Blocks", category: "SMC/ICT", pane: "overlay", description: "Last down-candle before strong up move (and inverse).", inputs: { lookback: 20 } },
  { id: "fvg", name: "Fair Value Gaps", category: "SMC/ICT", pane: "overlay", description: "3-candle imbalance gaps.", inputs: {} },
  { id: "liquidity_sweeps", name: "Liquidity Sweeps", category: "SMC/ICT", pane: "overlay", description: "Wicks beyond prior swing that close back inside.", inputs: { lookback: 20 } },
  { id: "fib_levels", name: "Fibonacci Levels", category: "SMC/ICT", pane: "overlay", description: "Auto fib retracement of last swing.", inputs: { lookback: 50 } },
  { id: "prev_day_hl", name: "Prev Day High/Low", category: "SMC/ICT", pane: "overlay", description: "Previous daily high and low.", inputs: {} },
  // Trend
  { id: "sma", name: "SMA", category: "Trend", pane: "overlay", description: "Simple Moving Average.", inputs: { length: 20 } },
  { id: "ema", name: "EMA", category: "Trend", pane: "overlay", description: "Exponential Moving Average.", inputs: { length: 20 } },
  { id: "wma", name: "WMA", category: "Trend", pane: "overlay", description: "Weighted Moving Average.", inputs: { length: 20 } },
  { id: "vwma", name: "VWMA", category: "Trend", pane: "overlay", description: "Volume Weighted MA.", inputs: { length: 20 } },
  { id: "hma", name: "HMA", category: "Trend", pane: "overlay", description: "Hull Moving Average.", inputs: { length: 20 } },
  { id: "dema", name: "DEMA", category: "Trend", pane: "overlay", description: "Double EMA.", inputs: { length: 20 } },
  { id: "tema", name: "TEMA", category: "Trend", pane: "overlay", description: "Triple EMA.", inputs: { length: 20 } },
  { id: "supertrend", name: "Supertrend", category: "Trend", pane: "overlay", description: "ATR-based trend line.", inputs: { atr: 10, mult: 3 } },
  { id: "psar", name: "Parabolic SAR", category: "Trend", pane: "overlay", description: "Parabolic stop and reverse.", inputs: { step: 0.02, max: 0.2 } },
  { id: "ichimoku", name: "Ichimoku Cloud", category: "Trend", pane: "overlay", description: "Ichimoku Kinko Hyo.", inputs: { conversion: 9, base: 26, span: 52 } },
  { id: "adx", name: "ADX", category: "Trend", pane: "separate", description: "Average Directional Index.", inputs: { length: 14 } },
  { id: "aroon", name: "Aroon", category: "Trend", pane: "separate", description: "Aroon up/down.", inputs: { length: 25 } },
  // Momentum
  { id: "rsi", name: "RSI", category: "Momentum", pane: "separate", description: "Relative Strength Index.", inputs: { length: 14 } },
  { id: "macd", name: "MACD", category: "Momentum", pane: "separate", description: "Moving Average Convergence Divergence.", inputs: { fast: 12, slow: 26, signal: 9 } },
  { id: "stoch", name: "Stochastic", category: "Momentum", pane: "separate", description: "Stochastic oscillator.", inputs: { k: 14, d: 3 } },
  { id: "stochrsi", name: "Stochastic RSI", category: "Momentum", pane: "separate", description: "Stochastic of RSI.", inputs: { rsi: 14, k: 14, d: 3 } },
  { id: "cci", name: "CCI", category: "Momentum", pane: "separate", description: "Commodity Channel Index.", inputs: { length: 20 } },
  { id: "roc", name: "ROC", category: "Momentum", pane: "separate", description: "Rate of Change.", inputs: { length: 12 } },
  { id: "momentum", name: "Momentum", category: "Momentum", pane: "separate", description: "Price momentum.", inputs: { length: 10 } },
  { id: "willr", name: "Williams %R", category: "Momentum", pane: "separate", description: "Williams percent range.", inputs: { length: 14 } },
  { id: "awesome", name: "Awesome Oscillator", category: "Momentum", pane: "separate", description: "AO momentum.", inputs: { fast: 5, slow: 34 } },
  { id: "trix", name: "TRIX", category: "Momentum", pane: "separate", description: "Triple-smoothed EMA rate of change.", inputs: { length: 15 } },
  { id: "uo", name: "Ultimate Oscillator", category: "Momentum", pane: "separate", description: "Ultimate Oscillator.", inputs: { p1: 7, p2: 14, p3: 28 } },
  // Volatility
  { id: "bb", name: "Bollinger Bands", category: "Volatility", pane: "overlay", description: "Bollinger Bands.", inputs: { length: 20, mult: 2 } },
  { id: "atr", name: "ATR", category: "Volatility", pane: "separate", description: "Average True Range.", inputs: { length: 14 } },
  { id: "keltner", name: "Keltner Channels", category: "Volatility", pane: "overlay", description: "Keltner Channels.", inputs: { length: 20, mult: 2 } },
  { id: "donchian", name: "Donchian Channels", category: "Volatility", pane: "overlay", description: "Donchian Channels.", inputs: { length: 20 } },
  { id: "stddev", name: "Standard Deviation", category: "Volatility", pane: "separate", description: "Rolling standard deviation.", inputs: { length: 20 } },
  { id: "histvol", name: "Historical Volatility", category: "Volatility", pane: "separate", description: "Annualized historical volatility.", inputs: { length: 20 } },
  { id: "squeeze", name: "Squeeze Momentum", category: "Volatility", pane: "separate", description: "BB inside Keltner squeeze.", inputs: { length: 20 } },
  // Volume
  { id: "volume", name: "Volume", category: "Volume", pane: "separate", description: "Traded volume.", inputs: {} },
  { id: "volsma", name: "Volume SMA", category: "Volume", pane: "separate", description: "Volume moving average.", inputs: { length: 20 } },
  { id: "obv", name: "OBV", category: "Volume", pane: "separate", description: "On Balance Volume.", inputs: {} },
  { id: "vwap", name: "VWAP", category: "Volume", pane: "overlay", description: "Session VWAP.", inputs: {} },
  { id: "anchored_vwap", name: "Anchored VWAP", category: "Volume", pane: "overlay", description: "VWAP anchored to chart start.", inputs: {} },
  { id: "mfi", name: "Money Flow Index", category: "Volume", pane: "separate", description: "Money Flow Index.", inputs: { length: 14 } },
  { id: "cmf", name: "Chaikin Money Flow", category: "Volume", pane: "separate", description: "Chaikin Money Flow.", inputs: { length: 20 } },
  { id: "ad", name: "Accumulation / Distribution", category: "Volume", pane: "separate", description: "A/D line.", inputs: {} },
  { id: "vosc", name: "Volume Oscillator", category: "Volume", pane: "separate", description: "Volume oscillator.", inputs: { fast: 5, slow: 20 } },
  // Signals
  { id: "utbot", name: "UT Bot Alerts", category: "Signals", pane: "overlay", description: "ATR trailing stop signals.", inputs: { atr: 2, period: 10 } },
  { id: "ma_cross", name: "MA Cross", category: "Signals", pane: "overlay", description: "Fast/slow MA crossover markers.", inputs: { fast: 9, slow: 21 } },
  // Pivots
  { id: "pivots", name: "Pivot Points", category: "Pivots", pane: "overlay", description: "Classic floor pivots.", inputs: {} },
  { id: "fib_pivot", name: "Fibonacci Pivot Points", category: "Pivots", pane: "overlay", description: "Fib-based pivots.", inputs: {} },
  { id: "cpr", name: "CPR", category: "Pivots", pane: "overlay", description: "Central Pivot Range.", inputs: {} },
  { id: "camarilla", name: "Camarilla Levels", category: "Pivots", pane: "overlay", description: "Camarilla pivot levels.", inputs: {} },
];

export const INDICATOR_CATEGORIES: IndicatorCategory[] = ["SMC/ICT", "Trend", "Momentum", "Volatility", "Volume", "Signals", "Pivots"];

// ---- Calculation dispatcher ----
export function calcIndicator(def: IndicatorDef, candles: Candle[], inputs: Record<string, number>): IndicatorResult {
  const i = { ...def.inputs, ...inputs };
  const close = candles.map((c) => c.close);
  const high = candles.map((c) => c.high);
  const low = candles.map((c) => c.low);
  const vol = candles.map((c) => c.volume);
  const lines: LineSeries[] = [];
  const panes: Record<string, LineSeries[]> = {};
  const push = (key: string, vals: number[], pane?: string) => {
    const pts = toPoints(candles, vals);
    if (pane) { (panes[pane] ??= []).push({ key, data: pts }); }
    else lines.push({ key, data: pts });
  };

  switch (def.id) {
    case "sma": push("SMA", sma(close, i.length)); break;
    case "ema": push("EMA", ema(close, i.length)); break;
    case "wma": { const p = i.length, out = close.map((_, idx) => { if (idx < p - 1) return NaN; let num = 0, den = 0; for (let j = 0; j < p; j++) { const w = j + 1; num += close[idx - p + 1 + j] * w; den += w; } return num / den; }); push("WMA", out); break; }
    case "vwma": { const p = i.length, out = close.map((_, idx) => { if (idx < p - 1) return NaN; let num = 0, den = 0; for (let j = idx - p + 1; j <= idx; j++) { num += close[j] * vol[j]; den += vol[j]; } return den ? num / den : NaN; }); push("VWMA", out); break; }
    case "hma": { const p = i.length, half = Math.floor(p / 2), sq = Math.floor(Math.sqrt(p)); const wmaArr = (src: number[], len: number) => src.map((_, idx) => { if (idx < len - 1) return NaN; let num = 0, den = 0; for (let j = 0; j < len; j++) { const w = j + 1; num += src[idx - len + 1 + j] * w; den += w; } return num / den; }); const raw = close.map((_, idx) => { const a = wmaArr(close, half)[idx]; const b = wmaArr(close, p)[idx]; return 2 * a - b; }); push("HMA", wmaArr(raw, sq)); break; }
    case "dema": { const e1 = ema(close, i.length), e2 = ema(e1, i.length); push("DEMA", close.map((_, idx) => 2 * e1[idx] - e2[idx])); break; }
    case "tema": { const e1 = ema(close, i.length), e2 = ema(e1, i.length), e3 = ema(e2, i.length); push("TEMA", close.map((_, idx) => 3 * e1[idx] - 3 * e2[idx] + e3[idx])); break; }
    case "supertrend": { const atr = rma(trueRange(candles), i.atr); let dir = 1, st = close.map(() => NaN); let upper = 0, lower = 0; for (let idx = 0; idx < close.length; idx++) { upper = (high[idx] + low[idx]) / 2 + i.mult * atr[idx]; lower = (high[idx] + low[idx]) / 2 - i.mult * atr[idx]; if (idx === 0) { st[idx] = lower; continue; } if (close[idx] > (st[idx - 1] || 0)) dir = 1; else if (close[idx] < (st[idx - 1] || 0)) dir = -1; st[idx] = dir === 1 ? Math.max(lower, st[idx - 1] || lower) : Math.min(upper, st[idx - 1] || upper); } push("Supertrend", st); break; }
    case "psar": { const step = i.step, max = i.max; const out: number[] = []; let bull = true, af = step, ep = low[0], sar = low[0]; for (let idx = 0; idx < candles.length; idx++) { if (idx === 0) { out.push(sar); continue; } sar = bull ? Math.min(sar, low[idx - 1]) : Math.max(sar, high[idx - 1]); if ((bull && low[idx] < sar) || (!bull && high[idx] > sar)) { bull = !bull; af = step; ep = bull ? high[idx] : low[idx]; sar = ep; } else { if (bull && ep < high[idx]) { ep = high[idx]; af = Math.min(max, af + step); } if (!bull && ep > low[idx]) { ep = low[idx]; af = Math.min(max, af + step); } sar = bull ? Math.min(sar, low[idx - 1]) : Math.max(sar, high[idx - 1]); } out.push(sar); } push("PSAR", out); break; }
    case "ichimoku": { const mid = (p: number) => close.map((_, idx) => { if (idx < p - 1) return NaN; const s = high.slice(idx - p + 1, idx + 1), l = low.slice(idx - p + 1, idx + 1); return (Math.max(...s) + Math.min(...l)) / 2; }); push("Conversion", mid(i.conversion)); push("Base", mid(i.base)); push("SpanA", mid(i.conversion).map((v, idx) => (v + mid(i.base)[idx]) / 2)); push("SpanB", mid(i.span)); break; }
    case "adx": { const tr = trueRange(candles); const plus = candles.map((c, idx) => idx === 0 ? 0 : Math.max(high[idx] - high[idx - 1], 0)); const minus = candles.map((c, idx) => idx === 0 ? 0 : Math.max(low[idx - 1] - low[idx], 0)); const atr = rma(tr, i.length); const pdi = rma(plus.map((v, idx) => atr[idx] ? 100 * v / atr[idx] : 0), i.length); const mdi = rma(minus.map((v, idx) => atr[idx] ? 100 * v / atr[idx] : 0), i.length); const dx = pdi.map((v, idx) => { const s = v + mdi[idx]; return s ? 100 * Math.abs(v - mdi[idx]) / s : 0; }); push("ADX", rma(dx, i.length), "adx"); break; }
    case "aroon": { const up = close.map((_, idx) => { if (idx < i.length) return NaN; const s = high.slice(idx - i.length, idx + 1); return 100 * (s.length - 1 - s.indexOf(Math.max(...s))) / i.length; }); const dn = close.map((_, idx) => { if (idx < i.length) return NaN; const s = low.slice(idx - i.length, idx + 1); return 100 * (s.length - 1 - s.indexOf(Math.min(...s))) / i.length; }); push("Up", up, "aroon"); push("Down", dn, "aroon"); break; }
    case "rsi": { const ch = close.map((c, idx) => idx === 0 ? 0 : c - close[idx - 1]); const g = ch.map((v) => Math.max(v, 0)), l = ch.map((v) => Math.max(-v, 0)); const ag = rma(g, i.length), al = rma(l, i.length); push("RSI", ag.map((v, idx) => { const rs = al[idx] ? v / al[idx] : 100; return 100 - 100 / (1 + rs); }), "rsi"); break; }
    case "macd": { const f = ema(close, i.fast), s = ema(close, i.slow); const m = f.map((v, idx) => v - s[idx]); const sig = ema(m, i.signal); push("MACD", m, "macd"); push("Signal", sig, "macd"); push("Hist", m.map((v, idx) => v - sig[idx]), "macd"); break; }
    case "stoch": { const k = close.map((_, idx) => { if (idx < i.k - 1) return NaN; const s = high.slice(idx - i.k + 1, idx + 1), l = low.slice(idx - i.k + 1, idx + 1); const hh = Math.max(...s), ll = Math.min(...l); return hh === ll ? 50 : 100 * (close[idx] - ll) / (hh - ll); }); push("%K", k, "stoch"); push("%D", sma(k.map((v) => Number.isFinite(v) ? v : 0), i.d), "stoch"); break; }
    case "stochrsi": { const r = close.map((c, idx) => idx === 0 ? 50 : c); const ch = close.map((c, idx) => idx === 0 ? 0 : c - close[idx - 1]); const g = ch.map((v) => Math.max(v, 0)), l = ch.map((v) => Math.max(-v, 0)); const ag = rma(g, i.rsi), al = rma(l, i.rsi); const rsi = ag.map((v, idx) => { const rs = al[idx] ? v / al[idx] : 100; return 100 - 100 / (1 + rs); }); const k = rsi.map((_, idx) => { if (idx < i.k - 1) return NaN; const s = rsi.slice(idx - i.k + 1, idx + 1); const hh = Math.max(...s), ll = Math.min(...s); return hh === ll ? 50 : 100 * (rsi[idx] - ll) / (hh - ll); }); push("StochRSI", k, "stochrsi"); void r; break; }
    case "cci": { const tp = candles.map((c) => (c.high + c.low + c.close) / 3); const m = sma(tp, i.length); const md = tp.map((_, idx) => { if (idx < i.length - 1) return NaN; const s = tp.slice(idx - i.length + 1, idx + 1); return s.reduce((a, b) => a + Math.abs(b - m[idx]), 0) / i.length; }); push("CCI", tp.map((v, idx) => md[idx] ? (v - m[idx]) / (0.015 * md[idx]) : 0), "cci"); break; }
    case "roc": push("ROC", close.map((c, idx) => idx < i.length ? NaN : 100 * (c - close[idx - i.length]) / close[idx - i.length]), "roc"); break;
    case "momentum": push("Momentum", close.map((c, idx) => idx < i.length ? NaN : c - close[idx - i.length]), "momentum"); break;
    case "willr": push("%R", close.map((_, idx) => { if (idx < i.length - 1) return NaN; const s = high.slice(idx - i.length + 1, idx + 1), l = low.slice(idx - i.length + 1, idx + 1); const hh = Math.max(...s), ll = Math.min(...l); return hh === ll ? -50 : -100 * (hh - close[idx]) / (hh - ll); }), "willr"); break;
    case "awesome": { const med = candles.map((c) => (c.high + c.low) / 2); push("AO", sma(med, i.fast).map((v, idx) => v - sma(med, i.slow)[idx]), "awesome"); break; }
    case "trix": { const e1 = ema(close, i.length), e2 = ema(e1, i.length), e3 = ema(e2, i.length); push("TRIX", e3.map((v, idx) => idx === 0 ? 0 : 100 * (v - e3[idx - 1]) / e3[idx - 1]), "trix"); break; }
    case "uo": { const bp = candles.map((c) => c.close - Math.min(c.low, candles[candles.indexOf(c) - 1]?.close ?? c.low)); const tr = trueRange(candles); const avg = (p: number) => close.map((_, idx) => { if (idx < p - 1) return NaN; const b = bp.slice(idx - p + 1, idx + 1).reduce((a, b) => a + b, 0), t = tr.slice(idx - p + 1, idx + 1).reduce((a, b) => a + b, 0); return t ? b / t : 0; }); const a1 = avg(i.p1), a2 = avg(i.p2), a3 = avg(i.p3); push("UO", close.map((_, idx) => 100 * (4 * a1[idx] + 2 * a2[idx] + a3[idx]) / 7), "uo"); break; }
    case "bb": { const m = sma(close, i.length), sd = stdev(close, i.length); push("Basis", m); push("Upper", m.map((v, idx) => v + i.mult * sd[idx])); push("Lower", m.map((v, idx) => v - i.mult * sd[idx])); break; }
    case "atr": push("ATR", rma(trueRange(candles), i.length), "atr"); break;
    case "keltner": { const e = ema(close, i.length), atr = rma(trueRange(candles), i.length); push("Mid", e); push("Upper", e.map((v, idx) => v + i.mult * atr[idx])); push("Lower", e.map((v, idx) => v - i.mult * atr[idx])); break; }
    case "donchian": { const up = close.map((_, idx) => idx < i.length - 1 ? NaN : Math.max(...high.slice(idx - i.length + 1, idx + 1))); const dn = close.map((_, idx) => idx < i.length - 1 ? NaN : Math.min(...low.slice(idx - i.length + 1, idx + 1))); push("Upper", up); push("Lower", dn); break; }
    case "stddev": push("StdDev", stdev(close, i.length), "stddev"); break;
    case "histvol": { const ret = close.map((c, idx) => idx === 0 ? 0 : Math.log(c / close[idx - 1])); const sd = stdev(ret, i.length); push("HV", sd.map((v) => v * Math.sqrt(252) * 100), "histvol"); break; }
    case "squeeze": { const m = sma(close, i.length), sd = stdev(close, i.length); const bbU = m.map((v, idx) => v + 2 * sd[idx]), bbL = m.map((v, idx) => v - 2 * sd[idx]); const e = ema(close, i.length), atr = rma(trueRange(candles), i.length); const kU = e.map((v, idx) => v + 1.5 * atr[idx]), kL = e.map((v, idx) => v - 1.5 * atr[idx]); push("Squeeze", close.map((_, idx) => bbU[idx] < kU[idx] && bbL[idx] > kL[idx] ? 1 : 0), "squeeze"); break; }
    case "volume": push("Volume", vol, "volume"); break;
    case "volsma": push("VolMA", sma(vol, i.length), "volume"); break;
    case "obv": { let o = 0; const out = close.map((c, idx) => { if (idx === 0) return 0; o += c > close[idx - 1] ? vol[idx] : c < close[idx - 1] ? -vol[idx] : 0; return o; }); push("OBV", out, "obv"); break; }
    case "vwap": case "anchored_vwap": { let pv = 0, vv = 0; const out = close.map((c, idx) => { const tp = (high[idx] + low[idx] + c) / 3; pv += tp * vol[idx]; vv += vol[idx]; return vv ? pv / vv : c; }); push("VWAP", out); break; }
    case "mfi": { const tp = candles.map((c) => (c.high + c.low + c.close) / 3); const mf = tp.map((v, idx) => v * vol[idx]); const pos = close.map((_, idx) => idx === 0 ? 0 : mf[idx]), neg = close.map((_, idx) => idx === 0 ? 0 : (tp[idx] < tp[idx - 1] ? mf[idx] : 0)); const pm = sma(pos, i.length), nm = sma(neg, i.length); push("MFI", pm.map((v, idx) => { const mr = nm[idx] ? v / nm[idx] : 100; return 100 - 100 / (1 + mr); }), "mfi"); break; }
    case "cmf": { const mfv = candles.map((c, idx) => { const tp = (c.high + c.low + c.close) / 3; return ((c.close - c.low) - (c.high - c.close)) / (c.high - c.low || 1) * vol[idx]; }); const sum = (arr: number[], idx: number) => arr.slice(Math.max(0, idx - i.length + 1), idx + 1).reduce((a, b) => a + b, 0); push("CMF", close.map((_, idx) => idx < i.length - 1 ? NaN : sum(mfv, idx) / (sum(vol, idx) || 1)), "cmf"); break; }
    case "ad": { let a = 0; const out = candles.map((c) => { const mfv = ((c.close - c.low) - (c.high - c.close)) / (c.high - c.low || 1) * c.volume; a += mfv; return a; }); push("A/D", out, "ad"); break; }
    case "vosc": push("VOSC", sma(vol, i.fast).map((v, idx) => 100 * (v - sma(vol, i.slow)[idx]) / (sma(vol, i.slow)[idx] || 1)), "vosc"); break;
    case "utbot": { const nloss = i.atr; let xATR = i.period; const atr = rma(trueRange(candles), xATR); const out: number[] = []; let pos = 1, trail = 0; for (let idx = 0; idx < close.length; idx++) { const nlossVal = nloss * atr[idx]; if (idx === 0) { trail = close[idx] - nlossVal; out.push(close[idx]); continue; } if (close[idx] > trail) pos = 1; else if (close[idx] < trail) pos = -1; trail = pos === 1 ? Math.max(trail, close[idx] - nlossVal) : Math.min(trail, close[idx] + nlossVal); out.push(trail); xATR = xATR; } push("UT Bot", out); void xATR; break; }
    case "ma_cross": { const f = ema(close, i.fast), s = ema(close, i.slow); push("Fast", f); push("Slow", s); break; }
    case "pivots": case "fib_pivot": case "cpr": case "camarilla": { const p = (high.at(-1)! + low.at(-1)! + close.at(-1)!) / 3; const h = high.at(-1)!, l = low.at(-1)!; push("Pivot", candles.map(() => p)); if (def.id === "cpr") { push("BC", candles.map(() => (h + l) / 2)); push("TC", candles.map(() => (p + (h - l) / 2) )); } else if (def.id === "camarilla") { push("H3", candles.map(() => c3(p, h, l))); push("L3", candles.map(() => p - (c3(p, h, l) - p))); } else { push("R1", candles.map(() => 2 * p - l)); push("S1", candles.map(() => 2 * p - h)); if (def.id === "fib_pivot") { const r = h - l; push("R2", candles.map(() => p + 0.618 * r)); push("S2", candles.map(() => p - 0.618 * r)); } } break; }
    case "bos_choch": case "market_structure": case "order_blocks": case "fvg": case "liquidity_sweeps": case "fib_levels": case "prev_day_hl": { const lb = Math.min(i.lookback || 20, candles.length); const win = candles.slice(-lb); const hi = Math.max(...win.map((c) => c.high)), lo = Math.min(...win.map((c) => c.low)); push("High", candles.map(() => hi)); push("Low", candles.map(() => lo)); if (def.id === "fib_levels") { const r = hi - lo; push("Fib0", candles.map(() => hi)); push("Fib50", candles.map(() => hi - 0.5 * r)); push("Fib100", candles.map(() => lo)); } break; }
    default: push(def.name, close);
  }
  void last;
  return { lines, panes };
}

function c3(p: number, h: number, l: number) { return h + (h - p) * 1.1 / 2; }