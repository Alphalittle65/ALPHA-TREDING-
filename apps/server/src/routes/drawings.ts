import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authRequired, type AuthedRequest } from "../auth.js";

export const drawingsRouter = Router();
drawingsRouter.use(authRequired);

drawingsRouter.get("/", async (req: AuthedRequest, res) => {
  const symbol = String(req.query.symbol ?? "");
  const timeframe = String(req.query.timeframe ?? "");
  const items = await prisma.drawing.findMany({
    where: { userId: req.user!.id, symbol, timeframe },
    orderBy: { createdAt: "asc" },
  });
  res.json(items);
});

const createSchema = z.object({
  symbol: z.string(), timeframe: z.string(), tool: z.string(),
  payload: z.string(), hidden: z.boolean().optional(), locked: z.boolean().optional(),
});
drawingsRouter.post("/", async (req: AuthedRequest, res) => {
  const body = createSchema.parse(req.body);
  const d = await prisma.drawing.create({ data: { userId: req.user!.id, ...body } });
  res.json(d);
});

drawingsRouter.put("/:id", async (req: AuthedRequest, res) => {
  const body = z.object({ payload: z.string().optional(), hidden: z.boolean().optional(), locked: z.boolean().optional() }).parse(req.body);
  const d = await prisma.drawing.updateMany({ where: { id: req.params.id, userId: req.user!.id }, data: body });
  res.json({ ok: d.count === 1 });
});

drawingsRouter.delete("/:id", async (req: AuthedRequest, res) => {
  await prisma.drawing.deleteMany({ where: { id: req.params.id, userId: req.user!.id } });
  res.json({ ok: true });
});