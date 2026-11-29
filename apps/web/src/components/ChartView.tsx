import { useEffect, useRef, useState } from "react";
import {
  createChart, ColorType, CrosshairMode, LineStyle,
  type IChartApi, type ISeriesApi, type UTCTimestamp,
} from "lightweight-charts";
import type { Candle, Timeframe, ChartType } from "@alpha/shared";
import { api, wsUrl } from "../lib/api";
import { useChart } from "../store/chart";
import { transformChartType } from "../lib/chartTypes";
import { calcIndicator, INDICATORS } from "../lib/indicators";
import type { DrawingObject } from "../lib/drawings";

interface Props {
  onCandleClick?: (c: Candle) => void;
  drawings: DrawingObject[];
  onDrawingsChange: (d: DrawingObject[]) => void;
  replayLimit?: number; // if set, only render candles up to this time (bar replay)
}

export default function ChartView({ drawings, onDrawingsChange, replayLimit, onCandleClick }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lineRef = useRef<ISeriesApi<"Area"> | null>(null);
  const indicatorSeries = useRef<ISeriesApi<"Line">[]>([]);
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

  // Init chart once
  useEffect(() => {
    if (!containerRef.current) return;
    const dark = theme === "dark";
    const chart = createChart(containerRef.current, {
      layout: { background: { type: ColorType.Solid, color: dark ? "#0b0d12" : "#ffffff" }, textColor: dark ? "#9aa4b8" : "#334155", fontFamily: "Inter, sans-serif" },
      grid: { vertLines: { color: dark ? "#1a1f2b" : "#eef1f6" }, horzLines: { color: dark ? "#1a1f2b" : "#eef1f6" } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: dark ? "#232837" : "#e2e8f0" },
      timeScale: { borderColor: dark ? "#232837" : "#e2e8f0", timeVisible: true, secondsVisible: false },
      autoSize: true,
    });
    chartRef.current = chart;
    const candleSeries = chart.addCandlestickSeries({
      upColor: "#26a69a", downColor: "#ef5350", borderVisible: false,
      wickUpColor: "#26a69a", wickDownColor: "#ef5350",
    });
    seriesRef.current = candleSeries;
    const area = chart.addAreaSeries({ lineColor: "#7c5cff", topColor: "rgba(124,92,255,0.3)", bottomColor: "rgba(124,92,255,0)", visible: false });
    lineRef.current = area;

    const ro = new ResizeObserver(() => chart.applyOptions({}));
    ro.observe(containerRef.current);
    return () => { ro.disconnect(); chart.remove(); chartRef.current = null; };
  }, [theme]);

  // Load data + subscribe on symbol/tf change
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setErr("");
    indicatorSeries.current.forEach((s) => { try { chartRef.current?.removeSeries(s); } catch {} });
    indicatorSeries.current = [];

    api<{ source: string; candles: Candle[] }>(`/market/klines?symbol=${symbol}&tf=${timeframe}&limit=1000`)
      .then((r) => {
        if (cancelled) return;
        setSource(r.source);
        let candles = r.candles;
        if (replayLimit) candles = candles.filter((c) => c.time <= replayLimit);
        candlesRef.current = candles;
        applyChartType(candles);
        setLoading(false);
        subscribeLive();
      })
      .catch((e) => { if (!cancelled) { setErr(e.message); setLoading(false); } });

    function subscribeLive() {
      if (replayLimit) return; // no live in replay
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
            applyChartType([...arr]);
          }
        } catch {}
      };
      return () => ws.close();
    }

    return () => { cancelled = true; wsRef.current?.close(); wsRef.current = null; };
  }, [symbol, timeframe, replayLimit]);

  function applyChartType(candles: Candle[]) {
    const chart = chartRef.current, cs = seriesRef.current, area = lineRef.current;
    if (!chart || !cs || !area) return;
    const t = transformChartType(chartType as ChartType, candles);
    const useLine = t.line || t.area;
    cs.applyOptions({ visible: !useLine });
    area.applyOptions({ visible: !!useLine });
    if (t.candles.length) cs.setData(t.candles.map((c) => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close })));
    else cs.setData([]);
    if (t.line) area.setData(t.line.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
    else if (t.area) area.setData(t.area.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
    else area.setData([]);

    // indicators
    indicatorSeries.current.forEach((s) => { try { chart.removeSeries(s); } catch {} });
    indicatorSeries.current = [];
    for (const ind of indicators) {
      if (!ind.visible) continue;
      const def = INDICATORS.find((d) => d.id === ind.defId);
      if (!def || def.pane !== "overlay") continue; // separate panes simplified in this slice
      const res = calcIndicator(def, candles, ind.inputs);
      for (const line of res.lines) {
        const s = chart.addLineSeries({ color: ind.colors[line.key] || "#e8b84b", lineWidth: 2, priceLineVisible: false });
        s.setData(line.data.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        indicatorSeries.current.push(s);
      }
    }
    chart.timeScale().fitContent();
  }

  // redraw when indicators change
  useEffect(() => { if (candlesRef.current.length) applyChartType(candlesRef.current); }, [indicators, chartType]);

  function handleClick(e: any) {
    if (!e.point || e.point.time === undefined) return;
    const time = e.point.time as number;
    const candle = candlesRef.current.find((c) => c.time === time);
    onCandleClick?.(candle ?? ({ time, open: 0, high: 0, low: 0, close: e.point.price ?? 0, volume: 0 } as Candle));
  }

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" onClick={handleClick} />
      {loading && <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-400">Loading {symbol} · {timeframe}…</div>}
      {err && <div className="absolute inset-x-0 top-0 bg-down/20 px-3 py-2 text-center text-sm text-down">{err}</div>}
      <div className="pointer-events-none absolute left-2 top-2 flex items-center gap-2 text-[11px] text-slate-400">
        <span className="font-semibold text-slate-200">{symbol}</span>
        <span>{timeframe}</span>
        <span className="badge badge-free">{chartType}</span>
        {source === "DEMO" && <span className="badge badge-demo">DEMO</span>}
        {replayLimit && <span className="badge badge-pro">REPLAY</span>}
      </div>
      <DrawingOverlay candles={candlesRef.current} drawings={drawings} onChange={onDrawingsChange} chart={chartRef.current} series={seriesRef.current} />
    </div>
  );
}

// Lightweight SVG overlay for drawings (logical coords -> screen via time/price scale).
function DrawingOverlay({ drawings, chart, series }: { candles: Candle[]; drawings: DrawingObject[]; onChange: (d: DrawingObject[]) => void; chart: IChartApi | null; series: ISeriesApi<"Candlestick"> | null }) {
  if (!chart) return null;
  const timeScale = chart.timeScale();
  const visible = drawings.filter((d) => !d.hidden);
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full">
      {visible.map((d) => {
        const pts = d.points.map((p) => {
          const x = timeScale.timeToCoordinate(p.time as UTCTimestamp) ?? 0;
          const y = series ? series.priceToCoordinate(p.price) ?? 0 : 0;
          return { x, y };
        });
        if (d.kind === "hline") { const y = pts[0]?.y ?? 0; return <line key={d.id} x1={0} y1={y} x2={9999} y2={y} stroke={d.style.color} strokeWidth={d.style.width} />; }
        if (d.kind === "vline") { const x = pts[0]?.x ?? 0; return <line key={d.id} x1={x} y1={0} x2={x} y2={9999} stroke={d.style.color} strokeWidth={d.style.width} />; }
        if (d.kind === "rect" && pts.length >= 2) return <rect key={d.id} x={Math.min(pts[0].x, pts[1].x)} y={Math.min(pts[0].y, pts[1].y)} width={Math.abs(pts[0].x - pts[1].x)} height={Math.abs(pts[0].y - pts[1].y)} fill={d.style.fill || "none"} stroke={d.style.color} strokeWidth={d.style.width} />;
        if (d.kind === "ellipse" && pts.length >= 2) return <ellipse key={d.id} cx={(pts[0].x + pts[1].x) / 2} cy={(pts[0].y + pts[1].y) / 2} rx={Math.abs(pts[0].x - pts[1].x) / 2} ry={Math.abs(pts[0].y - pts[1].y) / 2} fill={d.style.fill || "none"} stroke={d.style.color} strokeWidth={d.style.width} />;
        if (pts.length >= 2) return <line key={d.id} x1={pts[0].x} y1={pts[0].y} x2={pts[1].x} y2={pts[1].y} stroke={d.style.color} strokeWidth={d.style.width} strokeDasharray={d.style.lineStyle === 2 ? "5 4" : undefined} />;
        if (d.kind === "text" && pts[0]) return <text key={d.id} x={pts[0].x} y={pts[0].y} fill={d.style.color} fontSize={12}>{d.style.text}</text>;
        return null;
      })}
    </svg>
  );
}