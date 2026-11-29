import type { Candle, SymbolInfo, Ticker, Timeframe } from "@alpha/shared";

export interface MarketProvider {
  readonly source: "BINANCE" | "DEMO";
  getSymbols(): Promise<SymbolInfo[]>;
  getKlines(symbol: string, tf: Timeframe, limit: number, endTime?: number): Promise<Candle[]>;
  getTickers(): Promise<Ticker[]>;
  subscribeKlines(symbol: string, tf: Timeframe, onCandle: (c: Candle) => void): () => void;
  subscribeTickers(onTicker: (t: Ticker) => void): () => void;
  close(): void;
}