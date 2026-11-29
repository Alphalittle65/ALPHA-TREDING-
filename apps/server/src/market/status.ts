// Market data connection status. Probes the configured source and reports
// LIVE / DEMO / DISCONNECTED honestly. Never silently substitutes DEMO for LIVE.
import { config } from "../config.js";
import { getMarketProvider } from "./index.js";
import type { MarketStatus } from "./types.js";

export interface MarketStatusReport {
  status: MarketStatus;
  configured: "BINANCE" | "DEMO";
  message: string;
  lastOk: number | null;
  checkedAt: number;
}

let lastOk: number | null = null;
let lastStatus: MarketStatus = config.marketDataSource === "BINANCE" ? "DISCONNECTED" : "DEMO";

export async function probeMarketStatus(): Promise<MarketStatusReport> {
  const provider = getMarketProvider();
  const checkedAt = Date.now();
  if (config.marketDataSource === "DEMO") {
    lastStatus = "DEMO";
    return { status: "DEMO", configured: "DEMO", message: "Synthetic demo data (offline). Not live Binance.", lastOk, checkedAt };
  }
  // Configured BINANCE: actually probe reachability.
  try {
    await provider.getTickers();
    lastOk = checkedAt;
    lastStatus = "LIVE";
    return { status: "LIVE", configured: "BINANCE", message: "Connected to Binance USDⓈ-M Futures.", lastOk, checkedAt };
  } catch (e: any) {
    lastStatus = "DISCONNECTED";
    return { status: "DISCONNECTED", configured: "BINANCE", message: `Binance unreachable: ${String(e?.message ?? e).slice(0, 140)}`, lastOk, checkedAt };
  }
}

export function cachedMarketStatus(): MarketStatusReport {
  return { status: lastStatus, configured: config.marketDataSource as any, message: "", lastOk, checkedAt: Date.now() };
}