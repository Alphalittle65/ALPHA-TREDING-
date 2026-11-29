import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authRequired, type AuthedRequest } from "../auth.js";
import { PaperEngine } from "../paper/engine.js";
import { getMarketProvider } from "../market/index.js";

export const paperRouter = Router();
paperRouter.use(authRequired);

async function loadAccount(userId: string, accountId?: string) {
  let acct = accountId
    ? await prisma.paperAccount.findFirst({ where: { id: accountId, userId } })
    : await prisma.paperAccount.findFirst({ where: { userId }, orderBy: { createdAt: "asc" } });
  if (!acct) acct = await prisma.paperAccount.create({ data: { userId, name: "Default" } });
  return acct;
}

async function save(acctId: string, engine: PaperEngine) {
  await prisma.paperAccount.update({ where: { id: acctId }, data: { state: engine.serialize() } });
}

paperRouter.get("/accounts", async (req: AuthedRequest, res) => {
  const list = await prisma.paperAccount.findMany({ where: { userId: req.user!.id } });
  res.json(list.map((a) => ({ id: a.id, name: a.name, balance: a.balance, startingBalance: a.startingBal, feeRate: a.feeRate })));
});

paperRouter.post("/accounts", async (req: AuthedRequest, res) => {
  const body = z.object({ name: z.string().default("Account"), balance: z.number().default(100000), feeRate: z.number().default(0.0004) }).parse(req.body);
  const a = await prisma.paperAccount.create({ data: { userId: req.user!.id, name: body.name, balance: body.balance, startingBal: body.balance, feeRate: body.feeRate } });
  res.json({ id: a.id, name: a.name });
});

paperRouter.get("/state", async (req: AuthedRequest, res) => {
  const acct = await loadAccount(req.user!.id, String(req.query.accountId ?? "") || undefined);
  const engine = new PaperEngine(acct.state);
  const marks: Record<string, number> = {};
  try {
    const tickers = await getMarketProvider().getTickers();
    for (const t of tickers) marks[t.symbol] = t.last;
  } catch { /* offline */ }
  const snapshot = engine.snapshot(marks);
  res.json({ account: { id: acct.id, name: acct.name, feeRate: acct.feeRate }, ...snapshot, history: engine.history() });
});

const orderSchema = z.object({
  accountId: z.string().optional(),
  symbol: z.string(),
  side: z.enum(["BUY", "SELL"]),
  type: z.enum(["MARKET", "LIMIT", "STOP"]).default("MARKET"),
  qty: z.number().positive(),
  price: z.number().optional(),
  reduceOnly: z.boolean().optional(),
  takeProfit: z.number().optional(),
  stopLoss: z.number().optional(),
});
paperRouter.post("/order", async (req: AuthedRequest, res) => {
  const body = orderSchema.parse(req.body);
  const acct = await loadAccount(req.user!.id, body.accountId);
  const engine = new PaperEngine(acct.state);
  const marks: Record<string, number> = {};
  try { for (const t of await getMarketProvider().getTickers()) marks[t.symbol] = t.last; } catch {}
  const mark = marks[body.symbol] ?? 0;
  const order = engine.placeOrder({ symbol: body.symbol, side: body.side, type: body.type, qty: body.qty, price: body.price, reduceOnly: body.reduceOnly, takeProfit: body.takeProfit, stopLoss: body.stopLoss }, mark);
  await save(acct.id, engine);
  res.json({ order, snapshot: engine.snapshot(marks) });
});

paperRouter.post("/cancel", async (req: AuthedRequest, res) => {
  const body = z.object({ accountId: z.string().optional(), orderId: z.string() }).parse(req.body);
  const acct = await loadAccount(req.user!.id, body.accountId);
  const engine = new PaperEngine(acct.state);
  engine.cancelOrder(body.orderId);
  await save(acct.id, engine);
  res.json({ ok: true });
});

paperRouter.post("/reset", async (req: AuthedRequest, res) => {
  const body = z.object({ accountId: z.string().optional(), balance: z.number().optional(), feeRate: z.number().optional() }).parse(req.body);
  const acct = await loadAccount(req.user!.id, body.accountId);
  const engine = new PaperEngine(acct.state);
  engine.reset(body.balance ?? 100000, body.feeRate ?? 0.0004);
  await prisma.paperAccount.update({ where: { id: acct.id }, data: { balance: body.balance ?? 100000, startingBal: body.balance ?? 100000, feeRate: body.feeRate ?? 0.0004 } });
  await save(acct.id, engine);
  res.json({ ok: true });
});

paperRouter.post("/close", async (req: AuthedRequest, res) => {
  const body = z.object({ accountId: z.string().optional(), symbol: z.string(), qty: z.number().optional() }).parse(req.body);
  const acct = await loadAccount(req.user!.id, body.accountId);
  const engine = new PaperEngine(acct.state);
  const marks: Record<string, number> = {};
  try { for (const t of await getMarketProvider().getTickers()) marks[t.symbol] = t.last; } catch {}
  engine.closePosition(body.symbol, marks[body.symbol] ?? 0, body.qty);
  await save(acct.id, engine);
  res.json({ ok: true, snapshot: engine.snapshot(marks) });
});

paperRouter.get("/export", async (req: AuthedRequest, res) => {
  const acct = await loadAccount(req.user!.id, String(req.query.accountId ?? "") || undefined);
  const engine = new PaperEngine(acct.state);
  const rows = ["id,symbol,side,qty,entry,exit,pnl,roi,fee,closedAt"];
  for (const t of engine.history()) rows.push(`${t.id},${t.symbol},${t.side},${t.qty},${t.entryPrice},${t.exitPrice},${t.pnl.toFixed(2)},${t.roi.toFixed(2)},${t.fee.toFixed(2)},${t.closedAt}`);
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=alpha-trades.csv");
  res.send(rows.join("\n"));
});