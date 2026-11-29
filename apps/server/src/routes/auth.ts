import { Router } from "express";
import { z } from "zod";
import { nanoid } from "nanoid";
import { prisma } from "../db.js";
import { config } from "../config.js";
import {
  authRequired, hashPassword, verifyPassword, signAccessToken, effectivePlan,
  type AuthedRequest,
} from "../auth.js";

export const authRouter = Router();

function publicUser(u: any) {
  return {
    id: u.id, email: u.email, username: u.username, role: u.role,
    plan: effectivePlan(u), trialEndsAt: u.trialEndsAt, proExpiresAt: u.proExpiresAt,
    avatarUrl: u.avatarUrl, createdAt: u.createdAt,
  };
}

const registerSchema = z.object({
  email: z.string().email(),
  username: z.string().min(2).max(32),
  password: z.string().min(8).max(128),
});

authRouter.post("/register", async (req, res) => {
  try {
    const body = registerSchema.parse(req.body);
    const exists = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (exists) return res.status(409).json({ error: "Email already registered" });
    const passwordHash = await hashPassword(body.password);
    const trialEndsAt = new Date(Date.now() + config.trialHours * 3600 * 1000);
    const user = await prisma.user.create({
      data: {
        email: body.email.toLowerCase(), username: body.username, passwordHash,
        plan: "TRIAL", trialEndsAt,
      },
    });
    const session = await prisma.session.create({
      data: { userId: user.id, refreshHash: await hashPassword(nanoid()), userAgent: req.headers["user-agent"], ip: req.ip, expiresAt: new Date(Date.now() + config.jwt.refreshTtl * 1000) },
    });
    const accessToken = signAccessToken({ sub: user.id, sid: session.id, role: user.role, plan: effectivePlan(user) });
    await prisma.auditLog.create({ data: { userId: user.id, action: "REGISTER", ip: req.ip } });
    res.json({ user: publicUser(user), accessToken });
  } catch (e: any) {
    if (e?.issues) return res.status(400).json({ error: "Validation failed", detail: e.issues });
    res.status(500).json({ error: "Registration failed" });
  }
});

const loginSchema = z.object({ email: z.string().email(), password: z.string() });
authRouter.post("/login", async (req, res) => {
  try {
    const body = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      await prisma.auditLog.create({ data: { action: "LOGIN_FAILED", detail: body.email, ip: req.ip } });
      return res.status(401).json({ error: "Invalid credentials" });
    }
    if (user.suspended) return res.status(403).json({ error: "Account suspended" });
    const session = await prisma.session.create({
      data: { userId: user.id, refreshHash: await hashPassword(nanoid()), userAgent: req.headers["user-agent"], ip: req.ip, expiresAt: new Date(Date.now() + config.jwt.refreshTtl * 1000) },
    });
    const accessToken = signAccessToken({ sub: user.id, sid: session.id, role: user.role, plan: effectivePlan(user) });
    await prisma.auditLog.create({ data: { userId: user.id, action: "LOGIN", ip: req.ip } });
    res.json({ user: publicUser(user), accessToken });
  } catch {
    res.status(400).json({ error: "Invalid request" });
  }
});

authRouter.get("/me", authRequired, async (req: AuthedRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) return res.status(404).json({ error: "Not found" });
  res.json(publicUser(user));
});

authRouter.post("/logout", authRequired, async (req: AuthedRequest, res) => {
  await prisma.session.update({ where: { id: req.user!.sessionId }, data: { revoked: true } });
  res.json({ ok: true });
});

const pwSchema = z.object({ current: z.string(), next: z.string().min(8).max(128) });
authRouter.post("/change-password", authRequired, async (req: AuthedRequest, res) => {
  const body = pwSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user || !(await verifyPassword(body.current, user.passwordHash))) return res.status(400).json({ error: "Current password incorrect" });
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.next) } });
  await prisma.session.updateMany({ where: { userId: user.id, NOT: { id: req.user!.sessionId } }, data: { revoked: true } });
  res.json({ ok: true });
});