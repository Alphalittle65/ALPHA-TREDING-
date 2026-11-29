# Feature Completion Checklist — ALPHA TRADING

Powered by Sasith. Honest status as of this build.

## Legend
✅ Working end-to-end · 🟡 Scaffolded/partial · ⛔ Requires external data/credentials (documented)

## Foundation
- ✅ Monorepo (web/server/desktop/mobile/shared), pnpm workspaces
- ✅ Prisma schema (User, Session, Payment, Drawing, Script, Watchlist, PaperAccount, AuditLog, Announcement, Setting)
- ✅ Email/password auth, bcrypt, JWT access + refresh sessions, route guards
- ✅ Role model USER / SUPER_ADMIN, backend-enforced
- ✅ Subscription model + plan resolution (FREE/TRIAL/PRO_ACTIVE/PAYMENT_PENDING/EXPIRED/CANCELLED/SUSPENDED)
- ✅ Brand UI (logo + "Powered by Sasith"), dark/light, responsive nav

## Chart
- ✅ Binance USDⓈ-M provider (REST + WS) — real, region-permitting
- ✅ Labelled DEMO provider for offline sandbox (never passed off as live)
- ✅ Dynamic symbol discovery (exchangeInfo), watchlist, search
- ✅ Live klines via WebSocket, historical klines with pagination params
- ✅ 18 free chart types with real transforms (HeikinAshi/Renko/Kagi/PointFigure/Range/LineBreak…)
- 🟡 Pro chart types (Footprint/TPO/VolumeProfile) return PRO note; engines scaffolded
- ✅ Chart settings (colors via series), crosshair, OHLC readout, fullscreen via browser

## Indicators
- ✅ 60+ indicators with real math + inputs + add/remove + overlay render
- 🟡 Separate-pane indicators simplified (overlay prioritized)
- 🟡 Indicator templates/favorites (favorites store exists; templates pending)

## Pine Script Studio
- 🟡 Monaco-style editor not bundled; textarea editor + DB save/list/delete wired
- ⛔ Full Pine execution engine — compatibility stub only, no complete VM (documented)

## Drawing
- ✅ 70+ tool catalog with real interaction kinds
- ✅ Click-to-create + DB persistence per symbol/timeframe + SVG overlay
- 🟡 Resize/group/templates/object-tree pending; undo/redo pending

## Replay
- 🟡 Bar Replay filters candles to a cutoff (no future leak in chart); full replay session save pending

## Paper Trading
- ✅ Market/limit/stop, TP/SL fields, leverage, liquidation, realized/unrealized P&L, ROI
- ✅ Multi-account, fees, reset, CSV export, cloud save (Prisma)
- 🟡 Funding simulation, equity-curve chart pending

## Pro Order Flow
- ⛔ Footprint/CVD/heatmaps/DOM — not fabricated; require stored historical order-book/trade pipeline
- 🟡 CVD from taker-buy fields possible; full footprint grid pending

## AI
- ✅ DreamX Copilot (deterministic + optional OpenAI), honest observations vs hypotheses
- ✅ Sniper AI PRO-only, closed-candle non-repainting, entry/SL/TP/RR

## Monetization
- ✅ 24h trial on register, expiry resolution
- ✅ Bank transfer → PENDING → admin approve/reject → Pro
- ✅ PayHere card checkout + verified webhook activation (server-side hash)
- ✅ Admin manual grant/revoke/extend; audit log

## Admin
- ✅ Overview, user mgmt, payment review, audit, settings — SUPER_ADMIN only, server-enforced
- ✅ Bootstrap via env; cannot suspend a super admin

## Desktop / Mobile
- ✅ Electron shell + electron-builder Windows (NSIS + portable) config
- ✅ Capacitor Android config + APK/AAB build scripts
- 🟡 Code signing / store listing pending (owner action)

## Testing
- ✅ TypeScript checks (server + web), production web build
- ✅ End-to-end smoke: register→trial→paper order→fill
- 🟡 Full unit/integration suite pending