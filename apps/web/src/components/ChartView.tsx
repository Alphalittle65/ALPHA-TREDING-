import { useEffect, useRef, useState } from "react";
import {
  createChart, ColorType, CrosshairMode,
  type IChartApi, type ISeriesApi, type UTCTimestamp,
} from "lightweight-charts";
import type { Candle, Timeframe, ChartType } from "@alpha/shared";
import { api, wsUrl } from "../lib/api";
import { useChart } from "../store/chart";
import { transformChartType } from "../lib/chartTypes";
import { calcIndicator, INDICATORS } from "../lib/indicators";
import DrawingLayer from "./DrawingLayer";
import type { DrawingObject } from "../lib/drawings";

interface Props {
  onCandleClick?: (c: Candle) => void;
  replayLimit?: number;
  onCommit?: (o: DrawingObject) => void;
}

interface SubPane {
  container: HTMLDivElement;
  chart: IChartApi;
  series: ISeriesApi<"Line">[];
  defId: string;
}

export default function ChartView({ replayLimit, onCandleClick, onCommit }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const subHostRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lineRef = useRef<ISeriesApi<"Area"> | null>(null);
  const indicatorSeries = useRef<ISeriesApi<"Line">[]>([]);
  const subPanes = useRef<SubPane[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const candlesRef = useRef<Candle[]>([]);

  const symbol = useChart((s) => s.symbol);
  const timeframe = useChart((s) => s.timeframe);
  const chartType = useChart((s) => s.chartType);
  const indicators = useChart((s) => s.indicators);
  const theme = useChart((s) => s.theme);

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [source, setSource] = useState<string>("");

  const dark = theme === "dark";

  // Init main chart
  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: { background: { type: ColorType.Solid, color: dark ? "#0b0d12" : "#ffffff" }, textColor: dark ? "#9aa4b8" : "#334155", fontFamily: "Inter, sans-serif" },
      grid: { vertLines: { color: dark ? "#1a1f2b" : "#eef1f6" }, horzLines: { color: dark ? "#1a1f2b" : "#eef1f6" } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: dark ? "#232837" : "#e2e8f0" },
      timeScale: { borderColor: dark ? "#232837" : "#e2e8f0", timeVisible: true, secondsVisible: false },
      autoSize: true,
    });
    chartRef.current = chart;
    seriesRef.current = chart.addCandlestickSeries({ upColor: "#26a69a", downColor: "#ef5350", borderVisible: false, wickUpColor: "#26a69a", wickDownColor: "#ef5350" });
    lineRef.current = chart.addAreaSeries({ lineColor: "#7c5cff", topColor: "rgba(124,92,255,0.3)", bottomColor: "rgba(124,92,255,0)", visible: false });
    const ro = new ResizeObserver(() => chart.applyOptions({}));
    ro.observe(containerRef.current);
    return () => { ro.disconnect(); chart.remove(); chartRef.current = null; };
  }, [theme]);

  // Load data + subscribe
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setErr("");
    api<{ source: string; candles: Candle[] }>(`/market/klines?symbol=${symbol}&tf=${timeframe}&limit=1000`)
      .then((r) => {
        if (cancelled) return;
        setSource(r.source);
        let candles = r.candles;
        if (replayLimit) candles = candles.filter((c) => c.time <= replayLimit);
        candlesRef.current = candles;
        applyAll(candles);
        setLoading(false);
        subscribeLive();
      })
      .catch((e) => { if (!cancelled) { setErr(e.message); setLoading(false); } });

    function subscribeLive() {
      if (replayLimit) return;
      const ws = new WebSocket(wsUrl());
      wsRef.current = ws;
      ws.onopen = () => ws.send(JSON.stringify({ type: "subscribe", symbol, tf: timeframe }));
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === "kline" && msg.data.symbol === symbol && msg.data.tf === timeframe) {
            const c: Candle = msg.data.candle;
            const arr = candlesRef.current;
            const lastC = arr[arr.length - 1];
            if (lastC && lastC.time === c.time) arr[arr.length - 1] = c;
            else if (!lastC || c.time > lastC.time) arr.push(c);
            applyAll([...arr]);
          }
        } catch {}
      };
      return () => ws.close();
    }
    return () => { cancelled = true; wsRef.current?.close(); wsRef.current = null; };
  }, [symbol, timeframe, replayLimit]);

  function applyAll(candles: Candle[]) {
    applyMain(candles);
    applySubPanes(candles);
  }

  function applyMain(candles: Candle[]) {
    const chart = chartRef.current, cs = seriesRef.current, area = lineRef.current;
    if (!chart || !cs || !area) return;
    const t = transformChartType(chartType as ChartType, candles);
    const useLine = t.line || t.area;
    cs.applyOptions({ visible: !useLine });
    area.applyOptions({ visible: !!useLine });
    cs.setData(t.candles.length ? t.candles.map((c) => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close })) : []);
    if (t.line) area.setData(t.line.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
    else if (t.area) area.setData(t.area.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
    else area.setData([]);

    indicatorSeries.current.forEach((s) => { try { chart.removeSeries(s); } catch {} });
    indicatorSeries.current = [];
    for (const ind of indicators) {
      if (!ind.visible) continue;
      const def = INDICATORS.find((d) => d.id === ind.defId);
      if (!def || def.pane !== "overlay") continue;
      const res = calcIndicator(def, candles, ind.inputs);
      for (const line of res.lines) {
        const s = chart.addLineSeries({ color: ind.colors[line.key] || "#e8b84b", lineWidth: 2, priceLineVisible: false });
        s.setData(line.data.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        indicatorSeries.current.push(s);
      }
    }
  }

  // Separate-pane indicators rendered as stacked sub-charts.
  function applySubPanes(candles: Candle[]) {
    const host = subHostRef.current;
    if (!host) return;
    const separate = indicators.filter((i) => i.visible && INDICATORS.find((d) => d.id === i.defId)?.pane === "separate");
    // remove stale
    subPanes.current = subPanes.current.filter((sp) => {
      if (!separate.find((s) => s.defId === sp.defId)) { try { sp.chart.remove(); } catch {} sp.container.remove(); return false; }
      return true;
    });
    for (const ind of separate) {
      let sp = subPanes.current.find((x) => x.defId === ind.defId);
      if (!sp) {
        const container = document.createElement("div");
        container.style.height = "140px";
        container.style.borderTop = "1px solid " + (dark ? "#232837" : "#e2e8f0");
        host.appendChild(container);
        const chart = createChart(container, {
          layout: { background: { type: ColorType.Solid, color: dark ? "#0b0d12" : "#ffffff" }, textColor: dark ? "#9aa4b8" : "#334155" },
          grid: { vertLines: { color: dark ? "#1a1f2b" : "#eef1f6" }, horzLines: { color: dark ? "#1a1f2b" : "#eef1f6" } },
          rightPriceScale: { borderColor: dark ? "#232837" : "#e2e8f0" },
          timeScale: { borderColor: dark ? "#232837" : "#e2e8f0", visible: false },
          autoSize: true,
        });
        sp = { container, chart, series: [], defId: ind.defId };
        subPanes.current.push(sp);
        // sync time range from main
        chart.timeScale().subscribeVisibleLogicalRangeChange((r) => {
          if (r && chartRef.current) chartRef.current.timeScale().setVisibleLogicalRange(r);
        });
      }
      sp.series.forEach((s) => { try { sp!.chart.removeSeries(s); } catch {} });
      sp.series = [];
      const def = INDICATORS.find((d) => d.id === ind.defId)!;
      const res = calcIndicator(def, candles, ind.inputs);
      const all = [...res.lines, ...(res.panes[def.id] ?? [])];
      for (const line of all) {
        const s = sp.chart.addLineSeries({ color: ind.colors[line.key] || "#22d3ee", lineWidth: 2, priceLineVisible: false });
        s.setData(line.data.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        sp.series.push(s);
      }
    }
  }

  useEffect(() => { if (candlesRef.current.length) applyAll(candlesRef.current); }, [indicators, chartType]);

  function handleClick(e: any) {
    if (!e.point || e.point.time === undefined) return;
    const time = e.point.time as number;
    onCandleClick?.(candlesRef.current.find((c) => c.time === time) ?? ({ time, open: 0, high: 0, low: 0, close: e.point.price ?? 0, volume: 0 } as Candle));
  }

  const separateCount = indicators.filter((i) => i.visible && INDICATORS.find((d) => d.id === i.defId)?.pane === "separate").length;

  return (
    <div className="relative flex h-full w-full flex-col">
      <div className="relative min-h-0 flex-1">
        <div ref={containerRef} className="h-full w-full" onClick={handleClick} />
        {loading && <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-400">Loading {symbol} · {timeframe}…</div>}
        {err && <div className="absolute inset-x-0 top-0 bg-down/20 px-3 py-2 text-center text-sm text-down">{err}</div>}
        <div className="pointer-events-none absolute left-2 top-2 flex items-center gap-2 text-[11px] text-slate-400">
          <span className="font-semibold text-slate-200">{symbol}</span><span>{timeframe}</span>
          <span className="badge badge-free">{chartType}</span>
          {source === "DEMO" && <span className="badge badge-demo">DEMO</span>}
          {replayLimit && <span className="badge badge-pro">REPLAY</span>}
        </div>
        <DrawingLayer chart={chartRef.current} series={seriesRef.current} candles={candlesRef.current} onCommit={onCommit ?? (() => {})} />
      </div>
      {separateCount > 0 && <div ref={subHostRef} className="shrink-0" />}
    </div>
  );
}