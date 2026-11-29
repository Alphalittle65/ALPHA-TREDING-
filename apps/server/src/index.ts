import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { getMarketProvider } from "./market/index.js";
import { authRouter } from "./routes/auth.js";
import { marketRouter } from "./routes/market.js";
import { drawingsRouter } from "./routes/drawings.js";
import { scriptsRouter } from "./routes/scripts.js";
import { watchlistRouter } from "./routes/watchlist.js";
import { paperRouter } from "./routes/paper.js";
import { billingRouter } from "./routes/billing.js";
import { paymentsRouter } from "./routes/payments.js";
import { adminRouter } from "./routes/admin.js";
import { aiRouter } from "./routes/ai.js";
import { footprintRouter } from "./routes/footprint.js";
import { pineRouter } from "./routes/pine.js";
import { liquidityRouter } from "./routes/liquidity.js";

const app = express();
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: config.webOrigin, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use(rateLimit({ windowMs: 60_000, max: 300 }));

app.get("/api/health", (_req, res) => res.json({ ok: true, source: getMarketProvider().source, ts: Date.now() }));
app.use("/api/auth", authRouter);
app.use("/api/market", marketRouter);
app.use("/api/drawings", drawingsRouter);
app.use("/api/scripts", scriptsRouter);
app.use("/api/watchlist", watchlistRouter);
app.use("/api/paper", paperRouter);
app.use("/api/billing", billingRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/ai", aiRouter);
app.use("/api/footprint", footprintRouter);
app.use("/api/pine", pineRouter);
app.use("/api/liquidity", liquidityRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(err?.status ?? 500).json({ error: err?.message ?? "Internal error" });
});

const server = createServer(app);

// ---- WebSocket: live market stream (kline + ticker) ----
const wss = new WebSocketServer({ server, path: "/ws" });
const provider = getMarketProvider();
interface Sub { symbol: string; tf: string; }
const clients = new Map<WebSocket, Set<string>>(); // ws -> set of "symbol:tf" or "tickers"

function broadcast(obj: any) {
  const msg = JSON.stringify(obj);
  for (const ws of clients.keys()) {
    if (ws.readyState === WebSocket.OPEN) ws.send(msg);
  }
}

// Provider-level subscriptions are shared; fan-out to matching clients.
const activeKlines = new Map<string, Set<WebSocket>>();
provider.subscribeTickers((t) => broadcast({ type: "ticker", data: t }));

wss.on("connection", (ws) => {
  clients.set(ws, new Set());
  ws.send(JSON.stringify({ type: "hello", source: provider.source }));
  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      const subs = clients.get(ws)!;
      if (msg.type === "subscribe" && msg.symbol && msg.tf) {
        const key = `${msg.symbol}:${msg.tf}`;
        subs.add(key);
        let set = activeKlines.get(key);
        if (!set) {
          set = new Set();
          activeKlines.set(key, set);
          provider.subscribeKlines(msg.symbol, msg.tf, (c) => {
            const payload = JSON.stringify({ type: "kline", data: { symbol: msg.symbol, tf: msg.tf, candle: c } });
            for (const cws of set!) if (cws.readyState === WebSocket.OPEN) cws.send(payload);
          });
        }
        set.add(ws);
      } else if (msg.type === "unsubscribe" && msg.symbol && msg.tf) {
        const key = `${msg.symbol}:${msg.tf}`;
        subs.delete(key);
        activeKlines.get(key)?.delete(ws);
      }
    } catch { /* ignore */ }
  });
  ws.on("close", () => {
    const subs = clients.get(ws);
    if (subs) for (const key of subs) activeKlines.get(key)?.delete(ws);
    clients.delete(ws);
  });
});

async function bootstrapAdmin() {
  const email = config.admin.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    const bcrypt = await import("bcryptjs");
    const passwordHash = await bcrypt.hash(config.admin.password, config.bcryptRounds);
    await prisma.user.create({ data: { email, username: config.admin.username, passwordHash, role: "SUPER_ADMIN", plan: "PRO_ACTIVE", emailVerified: true, proExpiresAt: new Date(Date.now() + 3650 * 86400000) } });
    console.log(`[bootstrap] Super Admin created: ${email} (change the password immediately)`);
  }
}

server.listen(config.port, async () => {
  console.log(`ALPHA TRADING server on http://localhost:${config.port}  [data:${provider.source}]`);
  await bootstrapAdmin();
});