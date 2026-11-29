import { config } from "../config.js";
import type { MarketProvider } from "./types.js";
import { BinanceProvider } from "./binance.js";
import { DemoProvider } from "./demo.js";

export type { MarketProvider } from "./types.js";

let provider: MarketProvider | null = null;

export function getMarketProvider(): MarketProvider {
  if (provider) return provider;
  if (config.marketDataSource === "BINANCE") {
    provider = new BinanceProvider();
    console.log("[market] Using REAL Binance USDⓈ-M Futures data source");
  } else {
    provider = new DemoProvider();
    console.warn("[market] Using DEMO (synthetic) data source — NOT real Binance data. Set MARKET_DATA_SOURCE=BINANCE for live data.");
  }
  return provider;
}