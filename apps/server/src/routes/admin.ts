import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { authRequired, requireSuperAdmin, effectivePlan, type AuthedRequest } from "../auth.js";

export const adminRouter = Router();
adminRouter.use(authRequired, requireSuperAdmin);

async function audit(req: AuthedRequest, action: string, detail?: string) {
  await prisma.auditLog.create({ data: { userId: req.user!.id, action, detail, ip: req.ip } });
}

adminRouter.get("/overview", async (_req, res) => {
  const [users, payments, auditLogs] = await Promise.all([
    prisma.user.findMany({ select: { plan: true, trialEndsAt: true, proExpiresAt: true, suspended: true, createdAt: true } }),
    prisma.payment.findMany({ select: { status: true, amount: true, method: true } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const now = Date.now();
  const pro = users.filter((u) => effectivePlan(u as any) === "PRO_ACTIVE").length;
  const trials = users.filter((u) => effectivePlan(u as any) === "TRIAL").length;
  const free = users.filter((u) => effectivePlan(u as any) === "FREE").length;
  const pending = payments.filter((p) => p.status === "PENDING").length;
  const revenue = payments.filter((p) => p.status === "SUCCESS").reduce((s, p) => s + p.amount, 0);
  const newRegs = users.filter((u) => u.createdAt.getTime() > now - 7 * 86400000).length;
  res.json({ totalUsers: users.length, pro, trials, free, pending, revenue, newRegs, recentAudit: auditLogs });
});

adminRouter.get("/users", async (req, res) => {
  const q = String(req.query.q ?? "").toLowerCase();
  const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const filtered = q ? users.filter((u) => u.email.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)) : users;
  res.json(filtered.map((u) => ({ id: u.id, email: u.email, username: u.username, role: u.role, plan: effectivePlan(u), suspended: u.suspended, proExpiresAt: u.proExpiresAt, createdAt: u.createdAt })));
});

const grantSchema = z.object({
  userId: z.string(),
  action: z.enum(["GRANT_PRO", "REVOKE_PRO", "EXTEND_PRO", "SUSPEND", "REACTIVATE", "SET_PLAN", "REVOKE_SESSIONS"]),
  days: z.number().optional(),
  plan: z.string().optional(),
});
adminRouter.post("/users/:id/action", async (req: AuthedRequest, res) => {
  const body = grantSchema.parse({ ...req.body, userId: req.params.id });
  const user = await prisma.user.findUnique({ where: { id: body.userId } });
  if (!user) return res.status(404).json({ error: "User not found" });
  // Safety: cannot modify the last super admin out of admin role / suspend self.
  if (body.action === "SUSPEND" && user.role === "SUPER_ADMIN") return res.status(400).json({ error: "Cannot suspend a super admin" });
  let data: any = {};
  switch (body.action) {
    case "GRANT_PRO": {
      const start = new Date();
      data = { plan: "PRO_ACTIVE", proExpiresAt: new Date(start.getTime() + (body.days ?? 30) * 86400000) };
      await prisma.payment.create({ data: { userId: user.id, method: "ADMIN_GRANT", amount: 0, status: "SUCCESS", reference: `ADMIN-${Date.now()}` } });
      break;
    }
    case "EXTEND_PRO": {
      const base = user.proExpiresAt && user.proExpiresAt > new Date() ? user.proExpiresAt : new Date();
      data = { plan: "PRO_ACTIVE", proExpiresAt: new Date(base.getTime() + (body.days ?? 30) * 86400000) };
      break;
    }
    case "REVOKE_PRO": data = { plan: "FREE", proExpiresAt: null }; break;
    case "SUSPEND": data = { suspended: true, plan: "SUSPENDED" }; break;
    case "REACTIVATE": data = { suspended: false, plan: "FREE" }; break;
    case "SET_PLAN": data = { plan: body.plan ?? "FREE" }; break;
    case "REVOKE_SESSIONS": await prisma.session.updateMany({ where: { userId: user.id }, data: { revoked: true } }); break;
  }
  await prisma.user.update({ where: { id: user.id }, data });
  await audit(req, `ADMIN_${body.action}`, user.id);
  res.json({ ok: true });
});

adminRouter.get("/payments", async (req, res) => {
  const status = String(req.query.status ?? "");
  const payments = await prisma.payment.findMany({ where: status ? { status } : undefined, orderBy: { createdAt: "desc" }, take: 200 });
  res.json(payments.map((p) => ({ ...p, email: undefined })));
});

const reviewSchema = z.object({ approve: z.boolean(), note: z.string().optional() });
adminRouter.post("/payments/:id/review", async (req: AuthedRequest, res) => {
  const body = reviewSchema.parse(req.body);
  const payment = await prisma.payment.findUnique({ where: { id: req.params.id } });
  if (!payment) return res.status(404).json({ error: "Payment not found" });
  if (body.approve) {
    const base = new Date();
    const current = (await prisma.user.findUnique({ where: { id: payment.userId } }))?.proExpiresAt;
    const start = current && current > base ? current : base;
    await prisma.$transaction([
      prisma.payment.update({ where: { id: payment.id }, data: { status: "SUCCESS", note: body.note, reviewedAt: new Date() } }),
      prisma.user.update({ where: { id: payment.userId }, data: { plan: "PRO_ACTIVE", proExpiresAt: new Date(start.getTime() + 30 * 86400000) } }),
    ]);
  } else {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "REJECTED", note: body.note, reviewedAt: new Date() } });
    const u = await prisma.user.findUnique({ where: { id: payment.userId } });
    if (u && u.plan === "PAYMENT_PENDING") await prisma.user.update({ where: { id: u.id }, data: { plan: "FREE" } });
  }
  await audit(req, body.approve ? "PAYMENT_APPROVED" : "PAYMENT_REJECTED", payment.id);
  res.json({ ok: true });
});

adminRouter.get("/audit", async (_req, res) => {
  res.json(await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 }));
});

// Platform settings (announcements / feature flags stored as Setting key/value)
adminRouter.get("/settings", async (_req, res) => {
  const rows = await prisma.setting.findMany();
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});
const settingSchema = z.object({ key: z.string(), value: z.string() });
adminRouter.put("/settings", async (req: AuthedRequest, res) => {
  const body = settingSchema.parse(req.body);
  await prisma.setting.upsert({ where: { key: body.key }, update: { value: body.value }, create: body });
  await audit(req, "SETTING_UPDATE", body.key);
  res.json({ ok: true });
});