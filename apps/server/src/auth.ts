import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import type { NextFunction, Request, Response } from "express";
import { config } from "./config.js";
import { prisma } from "./db.js";

export interface JwtClaims {
  sub: string; // user id
  sid: string; // session id
  role: string;
  plan: string;
}

export function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, config.bcryptRounds);
}
export function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash);
}

export function signAccessToken(claims: JwtClaims): string {
  return jwt.sign(claims, config.jwt.accessSecret, { expiresIn: config.jwt.accessTtl });
}

export function verifyAccessToken(token: string): JwtClaims {
  return jwt.verify(token, config.jwt.accessSecret) as JwtClaims;
}

export interface AuthedRequest extends Request {
  user?: { id: string; role: string; plan: string; sessionId: string };
}

export async function authRequired(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return res.status(401).json({ error: "Missing token" });
  try {
    const claims = verifyAccessToken(header.slice(7));
    const session = await prisma.session.findUnique({ where: { id: claims.sid } });
    if (!session || session.revoked || session.expiresAt < new Date()) {
      return res.status(401).json({ error: "Session expired" });
    }
    const user = await prisma.user.findUnique({ where: { id: claims.sub } });
    if (!user || user.suspended) return res.status(403).json({ error: "Account suspended" });
    req.user = { id: user.id, role: user.role, plan: user.plan, sessionId: session.id };
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

export function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== "SUPER_ADMIN") {
    return res.status(403).json({ error: "SUPER_ADMIN only", code: "FORBIDDEN" });
  }
  next();
}

// Effective plan resolution (trial + pro expiry handled centrally).
export function effectivePlan(user: { plan: string; trialEndsAt: Date | null; proExpiresAt: Date | null }): string {
  const now = Date.now();
  if (user.proExpiresAt && user.proExpiresAt.getTime() > now) return "PRO_ACTIVE";
  if (user.plan === "TRIAL" && user.trialEndsAt && user.trialEndsAt.getTime() > now) return "TRIAL";
  if (user.plan === "PRO_ACTIVE" && user.proExpiresAt && user.proExpiresAt.getTime() <= now) return "EXPIRED";
  if (user.plan === "PAYMENT_PENDING") return "PAYMENT_PENDING";
  if (user.plan === "SUSPENDED") return "SUSPENDED";
  if (user.plan === "CANCELLED") return "CANCELLED";
  return "FREE";
}

export function isPro(plan: string): boolean {
  return plan === "PRO_ACTIVE" || plan === "TRIAL";
}

export function requirePro(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || !isPro(req.user.plan)) {
    return res.status(403).json({ error: "Pro subscription required", code: "PRO_ONLY" });
  }
  next();
}