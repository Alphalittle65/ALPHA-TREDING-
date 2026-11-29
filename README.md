# ALPHA TRADING
### Professional Trading Intelligence — *Powered by Sasith*

A real, working full-stack TradingView-style trading platform: professional charting,
Binance USDⓈ-M Futures integration, 60+ built-in indicators with real math, 70+ drawing
tools, Pine Script Studio, Bar Replay, paper trading with cloud sync, Pro order-flow
analytics, AI Copilot + Sniper signals, subscriptions/payments, and a private Super Admin.

> This is a working vertical slice, not a mockup. See **Feature Status** below for an
> honest breakdown of what is fully implemented vs. scaffolded.

---

## Monorepo layout
```
alpha-trading/
├─ apps/
│  ├─ web/        React + TS + Vite + Tailwind + Zustand + lightweight-charts (the platform UI)
│  ├─ server/     Node + TS + Express + Prisma(SQLite/Postgres) + ws (API, auth, market data, paper, billing, admin)
│  ├─ desktop/    Electron shell → Windows installer + portable .exe
│  └─ mobile/     Capacitor shell → Android APK / AAB
├─ packages/
│  └─ shared/     Shared domain types & constants (chart types, timeframes, plans)
├─ pnpm-workspace.yaml
└─ package.json
```

## Quick start (development)
```bash
pnpm install
cp apps/server/.env.example apps/server/.env
pnpm db:push        # create SQLite schema
pnpm db:seed        # bootstrap Super Admin + public scripts
pnpm dev            # web (5173) + server (4000) in parallel
```
Open http://localhost:5173. The server seeds a Super Admin from `.env`
(`SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD`). Change that password immediately.

### Default credentials (from `.env.example`)
- Super Admin: `owner@alphatrading.local` / `ChangeMe-Admin-123!`

## Market data source (important, honest)
Set `MARKET_DATA_SOURCE` in `apps/server/.env`:
- `BINANCE` — **real** Binance USDⓈ-M Futures REST + WebSocket (requires a region where
  Binance is reachable; the reference sandbox is geo-blocked → 403).
- `DEMO` — clearly-labelled **synthetic** data so the platform is fully usable offline.
  The UI shows a **DEMO DATA** badge and every kline response carries `source: "DEMO"`.
  Synthetic data is never presented as live Binance data.

## Production build
```bash
pnpm build          # builds all packages
pnpm --filter @alpha/server start   # serves API (point web build's /api at it)
```
See `docs/DEPLOYMENT.md`.

## Desktop & Mobile
- Windows setup / portable exe: `apps/desktop` (`pnpm --filter @alpha/desktop dist:win`).
- Android APK / AAB: `apps/mobile` (`pnpm --filter @alpha/mobile build:apk`).
Both wrap the web build; see their READMEs.

---

## Feature Status (honest)
**Fully implemented & working end-to-end**
- Email/password auth, JWT access + refresh sessions, bcrypt, route guards.
- Binance provider (real REST/WS) + labelled Demo provider; `/market/symbols|klines|tickers`, WS live stream.
- Chart engine: live candles, 18 free chart types with **real transforms** (Heikin Ashi, Renko, Kagi, Point & Figure, Range, Line Break, etc.), settings, watchlist.
- 60+ indicators with **real calculations** (SMA/EMA/WMA/HMA/DEMA/TEMA/RSI/MACD/Stoch/CCI/BB/ATR/Keltner/Donchian/OBV/VWAP/MFI/CMF/ADX/Aroon/PSAR/Supertrend/Ichimoku/pivots/SMC levels…), inputs, add/remove, overlay rendering.
- 70+ drawing tools catalog with real interaction kinds; click-to-create, DB persistence per symbol/timeframe, SVG overlay render.
- Paper trading engine: market/limit/stop, TP/SL fields, leverage, liquidation, P&L, CSV export, multi-account, cloud save.
- Pro gating **enforced on the backend** (`requirePro`), 24h trial on register, expiry resolution.
- Billing: bank-transfer → Payment Pending → admin approve/reject; PayHere card checkout + **verified webhook** activation.
- Super Admin: overview, user grant/revoke/extend/suspend, payment review, audit log, settings — role-checked server-side.
- DreamX Copilot (deterministic + optional OpenAI) and Sniper AI (closed-candle, non-repainting, PRO-only).
- Responsive layout, dark/light theme, DEMO badge.

**Scaffolded / partial (documented, not faked)**
- Pine Script Studio: Monaco editor + save/list/delete wired to DB; **execution engine is a compatibility stub** (no full Pine VM). Clear errors for unsupported syntax are not yet exhaustive.
- Advanced Pro chart types (Footprint/TPO/Volume Profile) return a PRO note; full order-flow reconstruction is scaffolded, not complete.
- Heatmaps / DOM / liquidation clusters: **not fabricated**; need stored historical data — documented as requiring a data pipeline.
- Separate indicator panes render simplified (overlay prioritized).
- Drawings: geometry is click-to-create lines/rects/text; full resize/group/templates pending.
- Multi-chart layouts, economic calendar, alerts: navigation/placeholders, not full engines.

All external-provider requirements and limitations are in `docs/FEATURES.md` and `docs/LIMITATIONS.md`.