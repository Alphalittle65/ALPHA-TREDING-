import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authRequired, type AuthedRequest } from "../auth.js";

export const watchlistRouter = Router();
watchlistRouter.use(authRequired);

watchlistRouter.get("/", async (req: AuthedRequest, res) => {
  const items = await prisma.watchlistItem.findMany({ where: { userId: req.user!.id }, orderBy: { sortOrder: "asc" } });
  res.json(items.map((i) => i.symbol));
});

const schema = z.object({ symbols: z.array(z.string()).max(500) });
watchlistRouter.put("/", async (req: AuthedRequest, res) => {
  const { symbols } = schema.parse(req.body);
  await prisma.$transaction([
    prisma.watchlistItem.deleteMany({ where: { userId: req.user!.id } }),
    ...symbols.map((symbol, i) => prisma.watchlistItem.create({ data: { userId: req.user!.id, symbol, sortOrder: i } })),
  ]);
  res.json({ ok: true, count: symbols.length });
});