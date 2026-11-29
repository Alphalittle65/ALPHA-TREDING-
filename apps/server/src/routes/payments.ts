import { Router } from "express";
import crypto from "crypto";
import { prisma } from "../db.js";
import { config } from "../config.js";

export const paymentsRouter = Router();

// PayHere server-to-server notification. Activation happens ONLY here after
// server-side verification — never trust the browser return URL.
paymentsRouter.post("/webhook", async (req, res) => {
  try {
    const {
      merchant_id, order_id, payhere_amount, payhere_currency, status_code,
      md5sig, method, custom_1,
    } = req.body ?? {};

    if (merchant_id !== config.payments.payhereMerchantId) return res.status(400).send("bad merchant");

    const secretHash = crypto.createHash("md5").update(config.payments.payhereMerchantSecret).digest("hex");
    const localSig = crypto
      .createHash("md5")
      .update(merchant_id + order_id + payhere_amount + payhere_currency + status_code + secretHash)
      .digest("hex")
      .toUpperCase();

    if (localSig !== String(md5sig).toUpperCase()) return res.status(400).send("bad signature");

    const payment = await prisma.payment.findFirst({ where: { reference: order_id } });
    if (!payment) return res.status(404).send("no order");

    if (status_code === "2") {
      // success -> activate Pro for 30 days
      const base = new Date();
      const current = payment.userId ? (await prisma.user.findUnique({ where: { id: payment.userId } }))?.proExpiresAt : null;
      const start = current && current > base ? current : base;
      const expires = new Date(start.getTime() + 30 * 24 * 3600 * 1000);
      await prisma.$transaction([
        prisma.payment.update({ where: { id: payment.id }, data: { status: "SUCCESS", providerRef: String(method ?? ""), reviewedAt: new Date() } }),
        prisma.user.update({ where: { id: payment.userId }, data: { plan: "PRO_ACTIVE", proExpiresAt: expires } }),
      ]);
      await prisma.auditLog.create({ data: { userId: payment.userId, action: "PAYMENT_SUCCESS", detail: payment.id } });
    } else if (status_code === "0" || status_code === "-1" || status_code === "-2") {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED", reviewedAt: new Date() } });
    }
    // status_code === "1" = pending, leave as is
    void custom_1;
    res.sendStatus(200);
  } catch (e) {
    res.status(500).send("error");
  }
});