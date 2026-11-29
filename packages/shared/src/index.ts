// ALPHA TRADING — Shared domain types & constants. Powered by Sasith.

export type Plan = "FREE" | "TRIAL" | "PRO_ACTIVE" | "PAYMENT_PENDING" | "EXPIRED" | "CANCELLED" | "SUSPENDED";
export type Role = "USER" | "SUPER_ADMIN";

export interface UserPublic {
  id: string;
  email: string;
  username: string;
  role: Role;
  plan: Plan;
  trialEndsAt: string | null;
  proExpiresAt: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface AuthResponse {
  user: UserPublic;
  accessToken: string;
}

// ---- Market data ----
export type Timeframe =
  | "1m" | "3m" | "5m" | "15m" | "30m" | "1h" | "2h" | "4h" | "6h" | "8h" | "12h" | "1d" | "3d" | "1w" | "1M";

export const TIMEFRAMES: Timeframe[] = ["1m","3m","5m","15m","30m","1h","2h","4h","6h","8h","12h","1d","3d","1w","1M"];

export interface Candle {
  time: number; // seconds (UTC)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  closeTime?: number;
  takerBuyBase?: number;
  takerBuyQuote?: number;
}

export interface SymbolInfo {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  status: string;
  priceChangePercent: number;
  lastPrice: number;
  volume: number;
  fundingRate?: number;
  openInterest?: number;
  markPrice?: number;
  indexPrice?: number;
}

export interface Ticker {
  symbol: string;
  last: number;
  changePercent: number;
  high: number;
  low: number;
  volume: number;
  bid: number;
  ask: number;
}

export type DataSource = "BINANCE" | "DEMO";

// ---- Chart types ----
export type ChartType =
  | "Bars" | "Candles" | "HollowCandles" | "VolumeCandles" | "Line" | "LineMarkers"
  | "StepLine" | "Area" | "HLCArea" | "Baseline" | "Columns" | "HighLow" | "HeikinAshi"
  | "Renko" | "LineBreak" | "Kagi" | "PointFigure" | "RangeBars"
  | "VolumeFootprint" | "TPO" | "SessionVolumeProfile" | "StandaloneVolumeProfile";

export const CHART_TYPES: { id: ChartType; label: string; pro: boolean }[] = [
  { id: "Bars", label: "Bars", pro: false },
  { id: "Candles", label: "Candles", pro: false },
  { id: "HollowCandles", label: "Hollow Candles", pro: false },
  { id: "VolumeCandles", label: "Volume Candles", pro: false },
  { id: "Line", label: "Line", pro: false },
  { id: "LineMarkers", label: "Line with Markers", pro: false },
  { id: "StepLine", label: "Step Line", pro: false },
  { id: "Area", label: "Area", pro: false },
  { id: "HLCArea", label: "HLC Area", pro: false },
  { id: "Baseline", label: "Baseline", pro: false },
  { id: "Columns", label: "Columns", pro: false },
  { id: "HighLow", label: "High-Low", pro: false },
  { id: "HeikinAshi", label: "Heikin Ashi", pro: false },
  { id: "Renko", label: "Renko", pro: false },
  { id: "LineBreak", label: "Line Break", pro: false },
  { id: "Kagi", label: "Kagi", pro: false },
  { id: "PointFigure", label: "Point & Figure", pro: false },
  { id: "RangeBars", label: "Range Bars", pro: false },
  { id: "VolumeFootprint", label: "Volume Footprint", pro: true },
  { id: "TPO", label: "Time Price Opportunity", pro: true },
  { id: "SessionVolumeProfile", label: "Session Volume Profile", pro: true },
  { id: "StandaloneVolumeProfile", label: "Standalone Volume Profile", pro: true },
];

// ---- Indicators ----
export type IndicatorCategory = "SMC/ICT" | "Trend" | "Momentum" | "Volatility" | "Volume" | "Signals" | "Pivots";
export interface IndicatorDef {
  id: string;
  name: string;
  category: IndicatorCategory;
  pane: "overlay" | "separate";
  description: string;
  inputs: Record<string, number>;
}

// ---- Paper trading ----
export interface PaperOrder {
  id: string;
  symbol: string;
  side: "BUY" | "SELL";
  type: "MARKET" | "LIMIT" | "STOP";
  qty: number;
  price?: number; // for limit/stop
  status: "OPEN" | "FILLED" | "CANCELLED" | "REJECTED";
  filledPrice?: number;
  reduceOnly?: boolean;
  takeProfit?: number;
  stopLoss?: number;
  createdAt: string;
}

export interface PaperPosition {
  symbol: string;
  side: "LONG" | "SHORT";
  qty: number;
  entryPrice: number;
  markPrice: number;
  liquidationPrice: number;
  leverage: number;
  margin: number;
  unrealizedPnl: number;
  realizedPnl: number;
  roi: number;
}

export interface PaperAccount {
  balance: number;
  equity: number;
  usedMargin: number;
  availableBalance: number;
  positions: PaperPosition[];
  orders: PaperOrder[];
}

// ---- Misc ----
export interface ApiError { error: string; code?: string; }

export const PRO_ONLY = "PRO_ONLY" as const;