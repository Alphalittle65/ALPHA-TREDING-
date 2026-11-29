import { Router } from "express";
import { z } from "zod";
import { authRequired, type AuthedRequest } from "../auth.js";
import { validatePine } from "../pine/validator.js";
import { runPineSandbox } from "../pine/sandbox.js";
import { getMarketProvider } from "../market/index.js";
import { TIMEFRAMES, type Timeframe } from "@alpha/shared";
import { prisma } from "../db.js";

export const pineRouter = Router();
pineRouter.use(authRequired);

// Validate only (no execution).
pineRouter.post("/validate", async (req: AuthedRequest, res) => {
  const body = z.object({ code: z.string().max(20000), version: z.enum(["v3", "v4", "v5", "v6"]).default("v5") }).parse(req.body);
  res.json(validatePine(body.code, body.version));
});

// Execute a validated script in the sandbox against real candles and return plots.
pineRouter.post("/run", async (req: AuthedRequest, res) => {
  const body = z.object({
    code: z.string().max(20000),
    version: z.enum(["v3", "v4", "v5", "v6"]).default("v5"),
    symbol: z.string(),
    tf: z.enum(TIMEFRAMES as [string, ...string[]]).default("1h"),
    limit: z.coerce.number().int().min(10).max(500).default(200),
  }).parse(req.body);
  try {
    const candles = await getMarketProvider().getKlines(body.symbol, body.tf as Timeframe, body.limit);
    const result = await runPineSandbox(body.code, candles, body.version);
    res.json({ ...result, source: getMarketProvider().source });
  } catch (e: any) {
    res.status(502).json({ error: "Pine run failed", detail: String(e?.message ?? e) });
  }
});

// Save a script to the user's library.
pineRouter.post("/save", async (req: AuthedRequest, res) => {
  const body = z.object({ name: z.string().min(1).max(64), code: z.string().max(20000), version: z.enum(["v3","v4","v5","v6"]).default("v5") }).parse(req.body);
  const s = await prisma.script.create({ data: { userId: req.user!.id, ...body } });
  res.json(s);
});