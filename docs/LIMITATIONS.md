# Known Limitations — ALPHA TRADING

Powered by Sasith. Delivered honestly.

## Data honesty
- **No fabricated market data.** When `MARKET_DATA_SOURCE=DEMO` the UI shows a
  **DEMO DATA** badge and every kline response is tagged `source: "DEMO"`. Synthetic
  data is for offline/dev use only and is never labelled as live Binance.
- **No fabricated heatmaps / liquidations.** Liquidation & liquidity heatmaps and DOM
  require a stored historical order-book/trade pipeline that is not bundled. The UI
  does not invent clusters. Historical reconstruction needs data collected over time.
- **Footprint** can be reconstructed from Binance aggregate trades (price/size/aggressor),
  but public data does not expose full historical order-book events or participant
  identities. The advanced footprint grid is scaffolded, not complete.

## Binance access
- Binance USDⓈ-M endpoints may be geo-blocked (the reference sandbox returns 403).
  Set `MARKET_DATA_SOURCE=BINANCE` in a permitted region for real data.

## Pine Script
- The Studio stores/loads scripts but does **not** ship a complete Pine execution VM.
  It is a documented compatibility stub, not full TradingView Pine compatibility.

## Charts
- Separate indicator panes are simplified; overlay indicators are fully rendered.
- Pro chart types (Footprint/TPO/Volume Profile) show a PRO gate/note.

## Drawings
- Click-to-create for lines/rects/ellipses/text with DB persistence and SVG overlay.
  Resize handles, grouping, templates, and full undo/redo are pending.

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