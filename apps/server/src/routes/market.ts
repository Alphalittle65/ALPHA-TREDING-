import { Router } from "express";
import { z } from "zod";
import { getMarketProvider } from "../market/index.js";
import { probeMarketStatus } from "../market/status.js";
import { TIMEFRAMES, type Timeframe } from "@alpha/shared";

export const marketRouter = Router();

marketRouter.get("/source", (_req, res) => {
  res.json({ source: getMarketProvider().source });
});

// Honest LIVE / DEMO / DISCONNECTED status (probes reachability, no silent fallback).
marketRouter.get("/status", async (_req, res) => {
  res.json(await probeMarketStatus());
});

marketRouter.get("/symbols", async (_req, res) => {
  try {
    const symbols = await getMarketProvider().getSymbols();
    res.json(symbols);
  } catch (e: any) {
    res.status(502).json({ error: "Market data unavailable", detail: String(e?.message ?? e) });
  }
});

marketRouter.get("/tickers", async (_req, res) => {
  try { res.json(await getMarketProvider().getTickers()); }
  catch (e: any) { res.status(502).json({ error: "Ticker unavailable", detail: String(e?.message ?? e) }); }
});

const klineSchema = z.object({
  symbol: z.string(),
  tf: z.enum(TIMEFRAMES as [string, ...string[]]).default("1h"),
  limit: z.coerce.number().int().min(1).max(1500).default(500),
  endTime: z.coerce.number().int().optional(),
});

marketRouter.get("/klines", async (req, res) => {
  const parsed = klineSchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: "Invalid params", detail: parsed.error.issues });
  const { symbol, tf, limit, endTime } = parsed.data;
  try {
    const candles = await getMarketProvider().getKlines(symbol, tf as Timeframe, limit, endTime);
    res.json({ symbol, tf, source: getMarketProvider().source, candles });
  } catch (e: any) {
    res.status(502).json({ error: "Klines unavailable", detail: String(e?.message ?? e) });
  }
});

marketRouter.get("/trades", async (req, res) => {
  const q = z.object({ symbol: z.string(), limit: z.coerce.number().int().min(1).max(1000).default(500), fromTime: z.coerce.number().int().optional() }).safeParse(req.query);
  if (!q.success) return res.status(400).json({ error: "Invalid params" });
  const provider = getMarketProvider();
  if (!provider.getTrades) return res.status(501).json({ error: "Trades not supported by this data source" });
  try {
    const trades = await provider.getTrades(q.data.symbol, q.data.limit, q.data.fromTime);
    res.json({ symbol: q.data.symbol, source: provider.source, trades });
  } catch (e: any) { res.status(502).json({ error: "Trades unavailable", detail: String(e?.message ?? e) }); }
});

marketRouter.get("/orderbook", async (req, res) => {
  const q = z.object({ symbol: z.string(), depth: z.coerce.number().int().min(5).max(1000).default(100) }).safeParse(req.query);
  if (!q.success) return res.status(400).json({ error: "Invalid params" });
  const provider = getMarketProvider();
  if (!provider.getOrderBook) return res.status(501).json({ error: "Order book not supported by this data source" });
  try {
    const ob = await provider.getOrderBook(q.data.symbol, q.data.depth);
    res.json({ symbol: q.data.symbol, source: provider.source, ...ob });
  } catch (e: any) { res.status(502).json({ error: "Order book unavailable", detail: String(e?.message ?? e) }); }
});