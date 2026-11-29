import { Router } from "express";
import { z } from "zod";
import { getMarketProvider } from "../market/index.js";
import { TIMEFRAMES, type Timeframe } from "@alpha/shared";

export const marketRouter = Router();

marketRouter.get("/source", (_req, res) => {
  res.json({ source: getMarketProvider().source });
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