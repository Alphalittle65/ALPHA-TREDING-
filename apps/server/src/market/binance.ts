import WebSocket from "ws";
import type { Candle, SymbolInfo, Ticker, Timeframe } from "@alpha/shared";
import type { MarketProvider, Trade, OrderBook } from "./types.js";

const FAPI = "https://fapi.binance.com";
const WSS = "wss://fstream.binance.com/ws";

interface ExchangeSymbol {
  symbol: string;
  pair: string;
  contractType: string;
  status: string;
  baseAsset: string;
  quoteAsset: string;
}

interface KlineWS {
  e: string;
  s: string;
  k: {
    t: number; T: number; s: string;
    o: string; h: string; l: string; c: string; v: string;
    x: boolean; q: string; V: string; Q: string;
  };
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { "User-Agent": "AlphaTrading/1.0" } });
  if (!res.ok) throw new Error(`Binance ${res.status} for ${url}`);
  return res.json() as Promise<T>;
}

export class BinanceProvider implements MarketProvider {
  readonly source = "BINANCE" as const;
  private symbolCache: SymbolInfo[] | null = null;
  private klineSockets = new Map<string, WebSocket>();
  private tickerSockets: WebSocket[] = [];
  private tickerListeners = new Set<(t: Ticker) => void>();

  async getSymbols(): Promise<SymbolInfo[]> {
    if (this.symbolCache) return this.symbolCache;
    const info = await fetchJson<any>(`${FAPI}/fapi/v1/exchangeInfo`);
    const tickers = await fetchJson<any[]>(`${FAPI}/fapi/v1/ticker/24hr`).catch(() => []);
    const tMap = new Map<string, any>();
    for (const t of tickers) tMap.set(t.symbol, t);
    const out: SymbolInfo[] = [];
    for (const s of info.symbols as ExchangeSymbol[]) {
      if (s.contractType !== "PERPETUAL" || s.status !== "TRADING") continue;
      const t = tMap.get(s.symbol);
      out.push({
        symbol: s.symbol,
        baseAsset: s.baseAsset,
        quoteAsset: s.quoteAsset,
        status: s.status,
        lastPrice: t ? parseFloat(t.lastPrice) : 0,
        priceChangePercent: t ? parseFloat(t.priceChangePercent) : 0,
        volume: t ? parseFloat(t.quoteVolume) : 0,
      });
    }
    this.symbolCache = out;
    return out;
  }

  async getTickers(): Promise<Ticker[]> {
    const raw = await fetchJson<any[]>(`${FAPI}/fapi/v1/ticker/24hr`);
    return raw.map((t) => ({
      symbol: t.symbol,
      last: parseFloat(t.lastPrice),
      changePercent: parseFloat(t.priceChangePercent),
      high: parseFloat(t.highPrice),
      low: parseFloat(t.lowPrice),
      volume: parseFloat(t.quoteVolume),
      bid: parseFloat(t.bidPrice),
      ask: parseFloat(t.askPrice),
    }));
  }

  async getKlines(symbol: string, tf: Timeframe, limit: number, endTime?: number): Promise<Candle[]> {
    const params = new URLSearchParams({ symbol, interval: tf, limit: String(Math.min(limit, 1500)) });
    if (endTime) params.set("endTime", String(endTime));
    const raw = await fetchJson<any[]>(`${FAPI}/fapi/v1/klines?${params}`);
    return raw.map((k) => ({
      time: Math.floor(k[0] / 1000),
      open: parseFloat(k[1]),
      high: parseFloat(k[2]),
      low: parseFloat(k[3]),
      close: parseFloat(k[4]),
      volume: parseFloat(k[5]),
      closeTime: Math.floor(k[6] / 1000),
      takerBuyBase: parseFloat(k[9]),
      takerBuyQuote: parseFloat(k[10]),
    }));
  }

  subscribeKlines(symbol: string, tf: Timeframe, onCandle: (c: Candle) => void): () => void {
    const key = `${symbol}:${tf}`;
    let ws = this.klineSockets.get(key);
    if (!ws) {
      ws = new WebSocket(`${WSS}/${symbol.toLowerCase()}@kline_${tf}`);
      const listeners = new Set<(c: Candle) => void>();
      (ws as any).__listeners = listeners;
      ws.on("message", (data) => {
        try {
          const msg = JSON.parse(data.toString()) as KlineWS;
          if (msg.e !== "kline") return;
          const k = msg.k;
          const candle: Candle = {
            time: Math.floor(k.t / 1000),
            open: parseFloat(k.o), high: parseFloat(k.h), low: parseFloat(k.l),
            close: parseFloat(k.c), volume: parseFloat(k.v),
            closeTime: Math.floor(k.T / 1000),
            takerBuyBase: parseFloat(k.V), takerBuyQuote: parseFloat(k.Q),
          };
          for (const l of listeners) l(candle);
        } catch { /* ignore malformed */ }
      });
      ws.on("close", () => { setTimeout(() => { if (this.klineSockets.get(key) === ws) this.klineSockets.delete(key); }, 1000); });
      this.klineSockets.set(key, ws);
    }
    const listeners: Set<(c: Candle) => void> = (ws as any).__listeners;
    listeners.add(onCandle);
    return () => { listeners.delete(onCandle); };
  }

  async getTrades(symbol: string, limit: number, fromTime?: number): Promise<Trade[]> {
    const params = new URLSearchParams({ symbol, limit: String(Math.min(limit, 1000)) });
    if (fromTime) params.set("fromId", String(fromTime));
    const raw = await fetchJson<any[]>(`${FAPI}/fapi/v1/aggTrades?${params}`);
    return raw.map((t) => ({
      time: Math.floor(t.T / 1000),
      price: parseFloat(t.p),
      qty: parseFloat(t.q),
      isBuyerMaker: !!t.m,
    }));
  }

  async getOrderBook(symbol: string, depth = 500): Promise<OrderBook> {
    const raw = await fetchJson<any>(`${FAPI}/fapi/v1/depth?symbol=${symbol}&limit=${Math.min(depth, 1000)}`);
    return {
      bids: raw.bids.map((b: any[]) => ({ price: parseFloat(b[0]), qty: parseFloat(b[1]) })),
      asks: raw.asks.map((a: any[]) => ({ price: parseFloat(a[0]), qty: parseFloat(a[1]) })),
      ts: Math.floor(raw.E / 1000),
    };
  }

  subscribeTrades(symbol: string, onTrade: (t: Trade) => void): () => void {
    const ws = new WebSocket(`${WSS}/${symbol.toLowerCase()}@aggTrade`);
    const listeners = new Set<(t: Trade) => void>();
    (ws as any).__tradeListeners = listeners;
    ws.on("message", (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.e !== "aggTrade") return;
        const t: Trade = { time: Math.floor(msg.T / 1000), price: parseFloat(msg.p), qty: parseFloat(msg.q), isBuyerMaker: !!msg.m };
        for (const l of listeners) l(t);
      } catch { /* ignore */ }
    });
    listeners.add(onTrade);
    return () => { listeners.delete(onTrade); if (listeners.size === 0) ws.close(); };
  }

  subscribeTickers(onTicker: (t: Ticker) => void): () => void {
    this.tickerListeners.add(onTicker);
    if (this.tickerSockets.length === 0) {
      const ws = new WebSocket(`${WSS}/!ticker@arr`);
      ws.on("message", (data) => {
        try {
          const arr = JSON.parse(data.toString()) as any[];
          for (const t of arr) {
            const tk: Ticker = {
              symbol: t.s, last: parseFloat(t.c), changePercent: parseFloat(t.P),
              high: parseFloat(t.h), low: parseFloat(t.l), volume: parseFloat(t.q),
              bid: parseFloat(t.b), ask: parseFloat(t.a),
            };
            for (const l of this.tickerListeners) l(tk);
          }
        } catch { /* ignore */ }
      });
      this.tickerSockets.push(ws);
    }
    return () => { this.tickerListeners.delete(onTicker); };
  }

  close() {
    for (const ws of this.klineSockets.values()) ws.close();
    for (const ws of this.tickerSockets) ws.close();
    this.klineSockets.clear();
    this.tickerSockets = [];
  }
}