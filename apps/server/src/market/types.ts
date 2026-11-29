import type { Candle, SymbolInfo, Ticker, Timeframe } from "@alpha/shared";

export interface Trade {
  time: number;          // seconds
  price: number;
  qty: number;
  isBuyerMaker: boolean; // true => aggressor SELL (hit bid)
}

export interface OrderBookLevel { price: number; qty: number; }
export interface OrderBook { bids: OrderBookLevel[]; asks: OrderBookLevel[]; ts: number; }

export type MarketStatus = "LIVE" | "DEMO" | "DISCONNECTED";

export interface MarketProvider {
  readonly source: "BINANCE" | "DEMO";
  getSymbols(): Promise<SymbolInfo[]>;
  getKlines(symbol: string, tf: Timeframe, limit: number, endTime?: number): Promise<Candle[]>;
  getTickers(): Promise<Ticker[]>;
  getTrades?(symbol: string, limit: number, fromTime?: number): Promise<Trade[]>;
  getOrderBook?(symbol: string, depth?: number): Promise<OrderBook>;
  subscribeKlines(symbol: string, tf: Timeframe, onCandle: (c: Candle) => void): () => void;
  subscribeTickers(onTicker: (t: Ticker) => void): () => void;
  subscribeTrades?(symbol: string, onTrade: (t: Trade) => void): () => void;
  close(): void;
}