import { TIMEFRAMES, type Candle, type SymbolInfo, type Ticker, type Timeframe } from "@alpha/shared";
import type { MarketProvider } from "./types.js";

// Deterministic pseudo-random generator so demo data is stable per symbol/tf.
function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const TF_SECONDS: Record<Timeframe, number> = {
  "1m":60,"3m":180,"5m":300,"15m":900,"30m":1800,"1h":3600,"2h":7200,"4h":14400,
  "6h":21600,"8h":28800,"12h":43200,"1d":86400,"3d":259200,"1w":604800,"1M":2592000,
};

const DEMO_SYMBOLS = [
  "BTCUSDT","ETHUSDT","BNBUSDT","SOLUSDT","XRPUSDT","ADAUSDT","DOGEUSDT","AVAXUSDT",
  "LINKUSDT","DOTUSDT","MATICUSDT","LTCUSDT","BCHUSDT","TRXUSDT","ATOMUSDT","UNIUSDT",
  "APTUSDT","ARBUSDT","OPUSDT","FILUSDT","NEARUSDT","INJUSDT","SUIUSDT","PEPEUSDT",
];

export class DemoProvider implements MarketProvider {
  readonly source = "DEMO" as const;
  private symbols: SymbolInfo[];
  private klineTimers = new Map<string, NodeJS.Timeout>();
  private tickerTimer: NodeJS.Timeout | null = null;
  private tickerListeners = new Set<(t: Ticker) => void>();
  private live = new Map<string, Candle>(); // last candle per symbol:tf
  private basePrices = new Map<string, number>();

  constructor() {
    this.symbols = DEMO_SYMBOLS.map((sym, i) => {
      const base = 0.5 + (hashStr(sym) % 60000) / 100 + i;
      this.basePrices.set(sym, base);
      return {
        symbol: sym, baseAsset: sym.replace("USDT", ""), quoteAsset: "USDT", status: "TRADING",
        lastPrice: base, priceChangePercent: ((hashStr(sym) % 2000) / 100) - 10, volume: (hashStr(sym) % 5000) * 1000,
      };
    });
  }

  async getSymbols(): Promise<SymbolInfo[]> { return this.symbols; }

  async getTickers(): Promise<Ticker[]> {
    return this.symbols.map((s) => ({
      symbol: s.symbol, last: s.lastPrice, changePercent: s.priceChangePercent,
      high: s.lastPrice * 1.02, low: s.lastPrice * 0.98, volume: s.volume,
      bid: s.lastPrice * 0.9995, ask: s.lastPrice * 1.0005,
    }));
  }

  async getKlines(symbol: string, tf: Timeframe, limit: number, endTime?: number): Promise<Candle[]> {
    const step = TF_SECONDS[tf];
    const rnd = mulberry32(hashStr(symbol + tf));
    const base = this.basePrices.get(symbol) ?? 100;
    const end = endTime ?? Math.floor(Date.now() / 1000 / step) * step;
    const candles: Candle[] = [];
    let price = base;
    // generate a long-enough series then slice
    const total = Math.min(limit, 1500);
    for (let i = total; i >= 0; i--) {
      const t = end - i * step;
      const drift = (rnd() - 0.5) * base * 0.01;
      const open = price;
      const close = Math.max(base * 0.2, open + drift);
      const high = Math.max(open, close) + rnd() * base * 0.004;
      const low = Math.min(open, close) - rnd() * base * 0.004;
      const vol = rnd() * base * 0.5 + base * 0.05;
      const buyRatio = rnd();
      candles.push({ time: t, open, high, low, close, volume: vol, closeTime: t + step - 1, takerBuyBase: vol * buyRatio, takerBuyQuote: vol * buyRatio * close });
      price = close;
    }
    return candles.slice(-total);
  }

  async getTrades(symbol: string, limit: number): Promise<import("./types.js").Trade[]> {
    const base = this.basePrices.get(symbol) ?? 100;
    const rnd = mulberry32(hashStr(symbol + "trades"));
    const now = Math.floor(Date.now() / 1000);
    const out: import("./types.js").Trade[] = [];
    let price = base;
    for (let i = 0; i < Math.min(limit, 1000); i++) {
      price = Math.max(base * 0.2, price + (rnd() - 0.5) * base * 0.0006);
      out.push({ time: now - i, price, qty: rnd() * base * 0.05, isBuyerMaker: rnd() > 0.5 });
    }
    return out;
  }

  async getOrderBook(symbol: string, depth = 100): Promise<import("./types.js").OrderBook> {
    const base = this.basePrices.get(symbol) ?? 100;
    const rnd = mulberry32(hashStr(symbol + "ob"));
    const bids = [], asks = [];
    for (let i = 0; i < depth; i++) {
      bids.push({ price: base - i * base * 0.0005, qty: rnd() * base * 0.2 });
      asks.push({ price: base + i * base * 0.0005, qty: rnd() * base * 0.2 });
    }
    return { bids, asks, ts: Math.floor(Date.now() / 1000) };
  }

  subscribeKlines(symbol: string, tf: Timeframe, onCandle: (c: Candle) => void): () => void {
    const key = `${symbol}:${tf}`;
    const step = TF_SECONDS[tf];
    // emit an initial live tick shortly, then per interval
    const emit = () => {
      const base = this.basePrices.get(symbol) ?? 100;
      const last = this.live.get(key);
      const rnd = mulberry32(hashStr(key + Math.floor(Date.now() / 1000)));
      const prevClose = last?.close ?? base;
      const close = Math.max(base * 0.2, prevClose + (rnd() - 0.5) * base * 0.0008);
      const candle: Candle = {
        time: Math.floor(Date.now() / 1000 / step) * step,
        open: last?.open ?? prevClose,
        high: Math.max(last?.high ?? prevClose, close),
        low: Math.min(last?.low ?? prevClose, close),
        close,
        volume: (last?.volume ?? 0) + rnd() * base * 0.02,
        takerBuyBase: rnd() * base * 0.01,
        takerBuyQuote: rnd() * base * 0.01 * close,
      };
      this.live.set(key, candle);
      onCandle(candle);
    };
    const tick = setInterval(emit, 1000);
    this.klineTimers.set(key, tick);
    return () => { clearInterval(tick); this.klineTimers.delete(key); };
  }

  subscribeTickers(onTicker: (t: Ticker) => void): () => void {
    this.tickerListeners.add(onTicker);
    if (!this.tickerTimer) {
      this.tickerTimer = setInterval(() => {
        for (const s of this.symbols) {
          const rnd = mulberry32(hashStr(s.symbol + Math.floor(Date.now() / 1000)));
          s.lastPrice = Math.max(0.0001, s.lastPrice + (rnd() - 0.5) * s.lastPrice * 0.0006);
          s.priceChangePercent += (rnd() - 0.5) * 0.05;
          const tk: Ticker = { symbol: s.symbol, last: s.lastPrice, changePercent: s.priceChangePercent, high: s.lastPrice * 1.02, low: s.lastPrice * 0.98, volume: s.volume, bid: s.lastPrice * 0.9995, ask: s.lastPrice * 1.0005 };
          for (const l of this.tickerListeners) l(tk);
        }
      }, 1000);
    }
    return () => { this.tickerListeners.delete(onTicker); };
  }

  close() {
    for (const t of this.klineTimers.values()) clearInterval(t);
    this.klineTimers.clear();
    if (this.tickerTimer) clearInterval(this.tickerTimer);
    this.tickerTimer = null;
  }
}

export { TIMEFRAMES };