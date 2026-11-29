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
- ✅ **Honest LIVE / DEMO / DISCONNECTED status** — `/market/status` probes reachability; TopNav badge; no silent fallback
- ✅ Dynamic symbol discovery (exchangeInfo), watchlist, search
- ✅ Live klines via WebSocket, historical klines with pagination params
- ✅ 18 free chart types with real transforms (HeikinAshi/Renko/Kagi/PointFigure/Range/LineBreak…)
- ✅ **Separate indicator panes** — stacked synchronized sub-charts (time-range synced to main)
- ✅ **Chart templates** — save/load/delete chart-type + indicator sets
- 🟡 Pro chart types (Footprint/TPO/VolumeProfile) return PRO note; engines scaffolded
- ✅ Chart settings (colors via series), crosshair, OHLC readout, fullscreen via browser

## Indicators
- ✅ 60+ indicators with real math + inputs + add/remove + overlay render
- ✅ Separate-pane indicators fully rendered (RSI/MACD/Stoch/ADX/Aroon/ATR/OBV/MFI/CMF/Volume…)
- 🟡 Indicator templates (chart templates cover this); per-indicator favorites pending

## Pine Script Studio
- ✅ **Secure sandbox** — child process, 1.5s timeout, 128MB cap, no fs/net in untrusted scope
- ✅ **Syntax validator** with line-numbered errors + supported/unsupported reporting
- ✅ Incremental v3–v6 subset (ta.ema/sma/rma/wma/hma/rsi/atr/change/highest/lowest/crossover, math.*, plot)
- ✅ `/pine/validate` + `/pine/run` endpoints; executes against real candles, returns plots
- ⛔ Full TradingView Pine compatibility — documented subset only, clear errors for unsupported (arrays/matrices/varip/library)

## Drawing
- ✅ 70+ tool catalog with real interaction kinds
- ✅ **Full interaction**: draw, select, drag, multi-select (Ctrl), delete, hit-test
- ✅ **Object tree** with hide/lock/delete/duplicate
- ✅ **Magnet mode** (snap to OHLC), stay-in-drawing, undo/redo (Ctrl+Z/Y), keyboard shortcuts
- ✅ **Drawing templates** (save/load/delete)
- ✅ DB persistence per symbol/timeframe
- 🟡 Resize handles / grouping / callout rendering refined; some pattern tools share generic render

## Replay
- 🟡 Bar Replay filters candles to a cutoff (no future leak in chart); full replay session save pending

## Paper Trading
- ✅ Market/limit/stop, TP/SL fields, leverage, liquidation, realized/unrealized P&L, ROI
- ✅ Multi-account, fees, reset, CSV export, cloud save (Prisma)
- 🟡 Funding simulation, equity-curve chart pending

## Pro Order Flow
- ✅ **Footprint engine** — real trade-based Bid/Ask, Delta, CVD, imbalance, stacked imbalance, POC, value area, absorption/exhaustion (documented heuristics) from public Binance aggTrades
- ✅ `/footprint` endpoint + Footprint panel UI (split summary table, POC/VAH/VAL, CVD/Δ)
- ✅ **DOM ladder** (observed depth, cumulative, spread) + **liquidity heatmap** from collected observed snapshots
- ✅ **Estimated** liquidation clusters (clearly labelled, leverage scenario) — never fabricated as real
- ⛔ Historical liquidation archive / full footprint grid — require stored historical order-book/trade pipeline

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