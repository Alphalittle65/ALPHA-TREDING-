import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { config } from "../config.js";
import { authRequired, requirePro, type AuthedRequest } from "../auth.js";
import { getMarketProvider } from "../market/index.js";
import { TIMEFRAMES, type Timeframe } from "@alpha/shared";

export const aiRouter = Router();

// DreamX Copilot — available to Free + Pro (uses only chart data the user sends).
aiRouter.post("/copilot", authRequired, async (req: AuthedRequest, res) => {
  const body = z.object({
    symbol: z.string(),
    timeframe: z.string(),
    candles: z.array(z.object({ time: z.number(), open: z.number(), high: z.number(), low: z.number(), close: z.number(), volume: z.number() })).max(500),
    question: z.string().max(1000).optional(),
  }).parse(req.body);

  const closes = body.candles.map((c) => c.close);
  const last = closes.at(-1) ?? 0;
  const prev = closes.at(-2) ?? last;
  const hi = Math.max(...body.candles.map((c) => c.high), last);
  const lo = Math.min(...body.candles.map((c) => c.low), last);
  const trend = last > prev ? "bullish" : "bearish";

  // Deterministic, honest technical summary (no fabricated certainty).
  const observations = [
    `Last close ${last} vs prior ${prev} → short-term ${trend}.`,
    `Session range ${lo} – ${hi}.`,
    `Support candidate near ${lo}; resistance candidate near ${hi}.`,
  ];

  let narrative = observations.join(" ");
  if (config.openai.apiKey) {
    try {
      const r = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.openai.apiKey}` },
        body: JSON.stringify({
          model: config.openai.model,
          messages: [
            { role: "system", content: "You are DreamX Copilot, a trading analyst. Distinguish confirmed observations from hypotheses. Never guarantee profits. Be concise." },
            { role: "user", content: `Symbol ${body.symbol} ${body.timeframe}. Data: ${JSON.stringify(body.candles.slice(-60))}. Question: ${body.question ?? "Analyze market structure, liquidity, and possible BOS/CHoCH."}` },
          ],
          temperature: 0.3,
          max_tokens: 400,
        }),
      });
      if (r.ok) {
        const j: any = await r.json();
        narrative = j.choices?.[0]?.message?.content ?? narrative;
      }
    } catch { /* fall back to deterministic summary */ }
  }

  res.json({ observations, narrative, disclaimer: "Analytical suggestions only, not financial advice. No guarantee of future prices." });
});

// Sniper AI — PRO only. Non-repainting: uses closed candles only.
aiRouter.post("/sniper", authRequired, requirePro, async (req: AuthedRequest, res) => {
  const body = z.object({
    symbol: z.string(),
    timeframe: z.enum(TIMEFRAMES as [string, ...string[]]).default("1h"),
    riskPct: z.number().default(1),
  }).parse(req.body);
  const candles = await getMarketProvider().getKlines(body.symbol, body.timeframe as Timeframe, 200);
  if (candles.length < 20) return res.status(400).json({ error: "Not enough closed candles" });
  // Use only the last CLOSED candle (exclude the forming one).
  const closed = candles.slice(0, -1);
  const last = closed.at(-1)!;
  const ema = (arr: number[], p: number) => {
    const k = 2 / (p + 1); let e = arr[0];
    for (const v of arr) e = v * k + e * (1 - k); return e;
  };
  const closes = closed.map((c) => c.close);
  const fast = ema(closes, 9), slow = ema(closes, 21);
  const bullish = fast > slow && last.close > last.open;
  const side = bullish ? "BUY" : "SELL";
  const entry = last.close;
  const atr = closed.slice(-14).reduce((s, c) => s + (c.high - c.low), 0) / 14;
  const stop = bullish ? entry - atr * 1.5 : entry + atr * 1.5;
  const risk = Math.abs(entry - stop);
  const tp1 = bullish ? entry + risk : entry - risk;
  const tp2 = bullish ? entry + risk * 2 : entry - risk * 2;
  const tp3 = bullish ? entry + risk * 3 : entry - risk * 3;
  const confirmations = (bullish ? 1 : 0) + (last.close > last.open ? 1 : 0) + (atr > 0 ? 1 : 0);
  res.json({
    side, entry, stopLoss: stop, tp1, tp2, tp3, riskReward: 1 + 2,
    confirmations, score: Math.min(100, confirmations * 30),
    setup: `EMA9 ${fast > slow ? ">" : "<"} EMA21 on closed ${body.timeframe} candle. ATR-based stops.`,
    invalidation: `Close beyond ${stop} invalidates setup.`,
    disclaimer: "Analytical suggestion only. Not guaranteed trading advice. Uses closed candles (non-repainting).",
  });
});