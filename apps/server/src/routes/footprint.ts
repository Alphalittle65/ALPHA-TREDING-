import { Router } from "express";
import { z } from "zod";
import { getMarketProvider } from "../market/index.js";
import { TIMEFRAMES, type Timeframe } from "@alpha/shared";
import { buildFootprint, volumeProfile, DEFAULT_FOOTPRINT_OPTIONS } from "../footprint/engine.js";

export const footprintRouter = Router();

const TF_SECONDS: Record<string, number> = {
  "1m":60,"3m":180,"5m":300,"15m":900,"30m":1800,"1h":3600,"2h":7200,"4h":14400,
  "6h":21600,"8h":28800,"12h":43200,"1d":86400,"3d":259200,"1w":604800,"1M":2592000,
};

// Reconstruct a trade-based footprint from real public Binance aggregate trades.
footprintRouter.get("/", async (req, res) => {
  const q = z.object({
    symbol: z.string(),
    tf: z.enum(TIMEFRAMES as [string, ...string[]]).default("5m"),
    limit: z.coerce.number().int().min(1).max(200).default(50),
    tickSize: z.coerce.number().positive().optional(),
    imbalanceRatio: z.coerce.number().positive().optional(),
  }).safeParse(req.query);
  if (!q.success) return res.status(400).json({ error: "Invalid params", detail: q.error.issues });
  const { symbol, tf, limit, tickSize, imbalanceRatio } = q.data;
  const provider = getMarketProvider();
  if (!provider.getTrades) return res.status(501).json({ error: "Trades not supported by this data source" });

  try {
    const tfSec = TF_SECONDS[tf];
    const candles = await provider.getKlines(symbol, tf as Timeframe, limit);
    const fromTime = candles[0]?.time;
    const trades = await provider.getTrades(symbol, 1000, fromTime);
    const opts = { ...DEFAULT_FOOTPRINT_OPTIONS, tickSize: tickSize ?? guessTick(candles.at(-1)?.close ?? 100), imbalanceRatio: imbalanceRatio ?? 3 };
    const fp = buildFootprint(trades.map((t) => ({ time: t.time, price: t.price, qty: t.qty, isBuyerMaker: t.isBuyerMaker })), candles.map((c) => c.time), tfSec, opts);
    const vp = volumeProfile(fp, 0.7);
    res.json({ symbol, tf, source: provider.source, options: opts, candles: fp, profile: { poc: vp.poc, vah: vp.vah, val: vp.val, totalVol: vp.totalVol }, coverage: { trades: trades.length, candles: fp.length, note: "Reconstructed from public Binance aggregate trades. Does not include full historical order-book events or participant identities." } });
  } catch (e: any) {
    res.status(502).json({ error: "Footprint unavailable", detail: String(e?.message ?? e) });
  }
});

function guessTick(price: number): number {
  if (price >= 1000) return 1;
  if (price >= 100) return 0.1;
  if (price >= 1) return 0.01;
  return 0.0001;
}