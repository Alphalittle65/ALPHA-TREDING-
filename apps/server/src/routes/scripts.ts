import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authRequired, type AuthedRequest } from "../auth.js";

export const scriptsRouter = Router();
scriptsRouter.use(authRequired);

scriptsRouter.get("/", async (req: AuthedRequest, res) => {
  const items = await prisma.script.findMany({ where: { userId: req.user!.id }, orderBy: { updatedAt: "desc" } });
  res.json(items);
});

const schema = z.object({
  name: z.string().min(1).max(64),
  code: z.string().max(20000),
  version: z.enum(["v3", "v4", "v5", "v6"]).default("v5"),
});
scriptsRouter.post("/", async (req: AuthedRequest, res) => {
  const body = schema.parse(req.body);
  const s = await prisma.script.create({ data: { userId: req.user!.id, ...body } });
  res.json(s);
});
scriptsRouter.put("/:id", async (req: AuthedRequest, res) => {
  const body = schema.partial().parse(req.body);
  const r = await prisma.script.updateMany({ where: { id: req.params.id, userId: req.user!.id }, data: body });
  res.json({ ok: r.count === 1 });
});
scriptsRouter.delete("/:id", async (req: AuthedRequest, res) => {
  await prisma.script.deleteMany({ where: { id: req.params.id, userId: req.user!.id } });
  res.json({ ok: true });
});