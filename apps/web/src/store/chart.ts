import { create } from "zustand";
import type { ChartType, Timeframe } from "@alpha/shared";

export interface ActiveIndicator {
  id: string; // instance id
  defId: string;
  name: string;
  pane: "overlay" | "separate";
  inputs: Record<string, number>;
  visible: boolean;
  colors: Record<string, string>;
}

interface ChartState {
  symbol: string;
  timeframe: Timeframe;
  chartType: ChartType;
  indicators: ActiveIndicator[];
  watchlist: string[];
  favorites: string[];
  theme: "dark" | "light";
  setSymbol: (s: string) => void;
  setTimeframe: (t: Timeframe) => void;
  setChartType: (c: ChartType) => void;
  addIndicator: (i: ActiveIndicator) => void;
  removeIndicator: (id: string) => void;
  updateIndicator: (id: string, patch: Partial<ActiveIndicator>) => void;
  setWatchlist: (w: string[]) => void;
  toggleFavorite: (id: string) => void;
  setTheme: (t: "dark" | "light") => void;
}

export const useChart = create<ChartState>((set) => ({
  symbol: "BTCUSDT",
  timeframe: "1h",
  chartType: "Candles",
  indicators: [],
  watchlist: ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT"],
  favorites: [],
  theme: "dark",
  setSymbol: (symbol) => set({ symbol }),
  setTimeframe: (timeframe) => set({ timeframe }),
  setChartType: (chartType) => set({ chartType }),
  addIndicator: (i) => set((s) => ({ indicators: [...s.indicators, i] })),
  removeIndicator: (id) => set((s) => ({ indicators: s.indicators.filter((x) => x.id !== id) })),
  updateIndicator: (id, patch) => set((s) => ({ indicators: s.indicators.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
  setWatchlist: (watchlist) => set({ watchlist }),
  toggleFavorite: (id) => set((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [...s.favorites, id] })),
  setTheme: (theme) => set({ theme }),
}));