import dotenv from "dotenv";
dotenv.config();

function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing env var ${name}`);
  return v;
}

export const config = {
  env: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 4000),
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  jwt: {
    accessSecret: req("JWT_ACCESS_SECRET", "dev-access-secret-change-me-please-32chars"),
    accessTtl: Number(process.env.JWT_ACCESS_TTL ?? 900),
    refreshTtl: Number(process.env.JWT_REFRESH_TTL ?? 2592000),
  },
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? 10),
  marketDataSource: (process.env.MARKET_DATA_SOURCE ?? "DEMO") as "BINANCE" | "DEMO",
  admin: {
    email: process.env.SUPER_ADMIN_EMAIL ?? "owner@alphatrading.local",
    password: process.env.SUPER_ADMIN_PASSWORD ?? "ChangeMe-Admin-123!",
    username: process.env.SUPER_ADMIN_USERNAME ?? "owner",
  },
  payments: {
    payhereMerchantId: process.env.PAYHERE_MERCHANT_ID ?? "",
    payhereMerchantSecret: process.env.PAYHERE_MERCHANT_SECRET ?? "",
    payhereMode: process.env.PAYHERE_MODE ?? "sandbox",
    bank: {
      name: process.env.BANK_NAME ?? "Commercial Bank",
      accountHolder: process.env.BANK_ACCOUNT_HOLDER ?? "Alpha Trading (Pvt) Ltd",
      accountNumber: process.env.BANK_ACCOUNT_NUMBER ?? "0000000000",
      branch: process.env.BANK_BRANCH ?? "Colombo",
      referencePrefix: process.env.BANK_REFERENCE_PREFIX ?? "ALPHA",
    },
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY ?? "",
    model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
  },
  proPriceUsd: Number(process.env.PRO_PRICE_USD ?? 5),
  trialHours: Number(process.env.TRIAL_HOURS ?? 24),
};