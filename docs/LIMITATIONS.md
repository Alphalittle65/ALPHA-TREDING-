# Known Limitations — ALPHA TRADING

Powered by Sasith. Delivered honestly.

## Data honesty
- **No fabricated market data.** The TopNav shows an honest **LIVE / DEMO / DISCONNECTED**
  status badge driven by `/market/status`, which actually probes Binance reachability.
  When `MARKET_DATA_SOURCE=DEMO` the badge reads **DEMO DATA** and every kline response
  is tagged `source: "DEMO"`. There is **no silent fallback** from LIVE to DEMO.
- **No fabricated heatmaps / liquidations.** The liquidity heatmap is aggregated only
  from **observed** Binance depth snapshots collected by this server (ring buffer). The
  DOM ladder is real observed depth. Liquidation clusters are **ESTIMATED** from a
  leverage scenario and clearly labelled `estimated: true` — never presented as real
  exchange data. A historical liquidation archive requires a stored data pipeline.
- **Footprint** is reconstructed from real public Binance aggregate trades
  (price/size/aggressor) — Bid/Ask, Delta, CVD, imbalances, POC, value area, and
  heuristic absorption/exhaustion. Public data does not expose full historical
  order-book events or participant identities; the coverage note states this.

## Binance access
- Binance USDⓈ-M endpoints may be geo-blocked (the reference sandbox returns 403).
  Set `MARKET_DATA_SOURCE=BINANCE` in a permitted region for real data. The status
  badge will read **DISCONNECTED** if Binance is unreachable (no silent DEMO swap).

## Pine Script
- Ships a **secure sandbox** (child process, 1.5s timeout, 128MB cap, no fs/net in the
  untrusted scope) and a **syntax validator** with line-numbered errors. It implements
  an incremental v3–v6 subset (ta.ema/sma/rma/wma/hma/rsi/atr/change/highest/lowest/
  crossover/cum, math.*, plot). It is **not** full TradingView Pine compatibility;
  unsupported features (arrays/matrices/varip/library) produce clear errors.

## Charts
- Separate indicator panes are fully rendered as synchronized sub-charts; overlay
  indicators render on the main chart. Chart templates save/load chart-type + indicators.
- Pro chart types (Footprint/TPO/Volume Profile) show a PRO gate/note.

## Drawings
- Full interaction: draw, select, drag, multi-select (Ctrl), delete, hit-test, object
  tree (hide/lock/delete/duplicate), magnet (OHLC snap), stay-in-drawing, undo/redo,
  keyboard shortcuts, and drawing templates. DB persistence per symbol/timeframe.
- Some advanced pattern tools share a generic line/path render; resize handles and
  grouping are minimal.

## Payments
- Card activation requires PayHere (or another gateway) credentials + a reachable
  webhook. Without credentials, card checkout is disabled and clearly reported.
- Bank transfer flow is fully working (pending → admin review → activate).

## Desktop / Mobile
- Windows installer & Android APK build configs are provided; code signing and store
  listing are owner tasks. The native shells load the web build; a native app needs the
  web build pointed at the deployed API base URL (documented in mobile README).

## Scope
- This is a working vertical slice across all 11 phases, not a 100%-complete commercial
  release. See `docs/FEATURES.md` for the per-feature checklist.