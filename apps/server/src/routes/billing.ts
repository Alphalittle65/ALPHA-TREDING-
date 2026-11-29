import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { config } from "../config.js";
import { authRequired, effectivePlan, type AuthedRequest } from "../auth.js";

export const billingRouter = Router();
billingRouter.use(authRequired);

billingRouter.get("/plans", (_req, res) => {
  res.json({
    pro: { priceUsd: config.proPriceUsd, interval: "month", trialHours: config.trialHours },
    bank: config.payments.bank,
    cardEnabled: Boolean(config.payments.payhereMerchantId),
  });
});

billingRouter.get("/status", async (req: AuthedRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) return res.status(404).json({ error: "Not found" });
  const payments = await prisma.payment.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 });
  res.json({ plan: effectivePlan(user), trialEndsAt: user.trialEndsAt, proExpiresAt: user.proExpiresAt, payments });
});

// Bank transfer: submit receipt + reference -> status PENDING
const bankSchema = z.object({
  amount: z.number().positive(),
  reference: z.string().min(2).max(64),
  receiptUrl: z.string().url().optional(),
  note: z.string().max(500).optional(),
});
billingRouter.post("/bank-transfer", async (req: AuthedRequest, res) => {
  const body = bankSchema.parse(req.body);
  const payment = await prisma.payment.create({
    data: { userId: req.user!.id, method: "BANK_TRANSFER", amount: body.amount, status: "PENDING", reference: body.reference, receiptUrl: body.receiptUrl, note: body.note },
  });
  await prisma.user.update({ where: { id: req.user!.id }, data: { plan: "PAYMENT_PENDING" } });
  await prisma.auditLog.create({ data: { userId: req.user!.id, action: "BANK_TRANSFER_SUBMITTED", detail: payment.id } });
  res.json({ ok: true, paymentId: payment.id, status: "PENDING" });
});

// Card checkout: create a PayHere hosted checkout session (server-side hash).
// NOTE: real activation happens ONLY in the verified webhook (payments.ts).
billingRouter.post("/card-checkout", async (req: AuthedRequest, res) => {
  const merchantId = config.payments.payhereMerchantId;
  if (!merchantId) return res.status(503).json({ error: "Card payments not configured", code: "CARD_DISABLED" });
  const body = z.object({ amount: z.number().optional() }).parse(req.body);
  const amount = body.amount ?? config.proPriceUsd;
  const orderId = `ALPHA-${req.user!.id}-${Date.now()}`;
  // PayHere hash = md5(merchant_id + order_id + amount + currency + status_code + md5(merchant_secret))
  const crypto = await import("crypto");
  const secretHash = crypto.createHash("md5").update(config.payments.payhereMerchantSecret).digest("hex");
  const hash = crypto.createHash("md5").update(merchantId + orderId + amount.toFixed(2) + "USD" + "2" + secretHash).digest("hex");
  await prisma.payment.create({ data: { userId: req.user!.id, method: "CARD", amount, status: "PENDING", reference: orderId } });
  res.json({
    action: config.payments.payhereMode === "sandbox" ? "https://sandbox.payhere.lk/pay/checkout" : "https://www.payhere.lk/pay/checkout",
    merchant_id: merchantId, return_url: `${config.webOrigin}/billing?status=success`,
    cancel_url: `${config.webOrigin}/billing?status=cancel`, notify_url: `${config.webOrigin.replace("5173","4000")}/api/payments/webhook`,
    order_id: orderId, items: "Alpha Trading Pro (1 month)", currency: "USD", amount: amount.toFixed(2), hash,
  });
});