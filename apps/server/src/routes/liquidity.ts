import { Router } from "express";
import { z } from "zod";
import { getMarketProvider } from "../market/index.js";
import { liquidityHeatmap, estimateLiquidations, getSnapshots } from "../market/liquidity.js";
import { requirePro, authRequired } from "../auth.js";

export const liquidityRouter = Router();

// Live order book (observed) — also records a snapshot for the heatmap.
liquidityRouter.get("/orderbook", async (req, res) => {
  const q = z.object({ symbol: z.string(), depth: z.coerce.number().int().min(5).max(1000).default(100) }).safeParse(req.query);
  if (!q.success) return res.status(400).json({ error: "Invalid params" });
  const provider = getMarketProvider();
  if (!provider.getOrderBook) return res.status(501).json({ error: "Order book not supported by this data source" });
  try {
    const ob = await provider.getOrderBook(q.data.symbol, q.data.depth);
    const { recordDepth } = await import("../market/liquidity.js");
    recordDepth(q.data.symbol, ob);
    // compute cumulative depth for the DOM ladder
    let cum = 0;
    const bids = ob.bids.map((b) => ({ ...b, cum: (cum += b.qty) }));
    cum = 0;
    const asks = ob.asks.map((a) => ({ ...a, cum: (cum += a.qty) }));
    const spread = (ob.asks[0]?.price ?? 0) - (ob.bids[0]?.price ?? 0);
    res.json({ symbol: q.data.symbol, source: provider.source, ts: ob.ts, bids, asks, spread, observed: true });
  } catch (e: any) { res.status(502).json({ error: "Order book unavailable", detail: String(e?.message ?? e) }); }
});

// Liquidity heatmap from OBSERVED collected snapshots (PRO).
liquidityRouter.get("/heatmap", authRequired, requirePro, (req, res) => {
  const symbol = String(req.query.symbol ?? "");
  const cells = liquidityHeatmap(symbol);
  const snaps = getSnapshots(symbol).length;
  res.json({
    symbol, observed: true, snapshots: snaps,
    cells,
    note: snaps === 0
      ? "No depth snapshots collected yet. Open the DOM/order book for this symbol to begin collecting observed liquidity."
      : "Aggregated from observed Binance depth snapshots collected by this server. Not a historical archive.",
  });
});

// ESTIMATED liquidation clusters (PRO) — clearly labelled as estimates.
liquidityRouter.get("/liquidations", authRequired, requirePro, (req, res) => {
  const q = z.object({ symbol: z.string(), price: z.coerce.number().positive(), leverage: z.coerce.number().positive().default(10) }).safeParse(req.query);
  if (!q.success) return res.status(400).json({ error: "Invalid params" });
  res.json({
    symbol: q.data.symbol, estimated: true,
    clusters: estimateLiquidations(q.data.price, q.data.leverage),
    note: "ESTIMATED liquidation bands from a leverage scenario. NOT real exchange liquidation data. Real historical liquidations require a stored liquidation/trade archive.",
  });
});