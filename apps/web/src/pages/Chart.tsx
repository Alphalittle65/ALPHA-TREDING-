import { useEffect, useState } from "react";
import ChartView from "../components/ChartView";
import Watchlist from "../components/Watchlist";
import DrawingToolbar from "../components/DrawingToolbar";
import IndicatorPanel from "../components/IndicatorPanel";
import PaperPanel from "../components/PaperPanel";
import { useChart } from "../store/chart";
import { useAuth } from "../store/auth";
import { CHART_TYPES, TIMEFRAMES, type ChartType, type Timeframe, type Candle } from "@alpha/shared";
import { api } from "../lib/api";
import type { DrawingObject, DrawingTool } from "../lib/drawings";

export default function ChartPage() {
  const { symbol, timeframe, chartType, setSymbol, setTimeframe, setChartType } = useChart();
  const { user } = useAuth();
  const [panel, setPanel] = useState<"none" | "indicators" | "paper">("none");
  const [activeTool, setActiveTool] = useState("crosshair");
  const [drawings, setDrawings] = useState<DrawingObject[]>([]);
  const [selectedCandle, setSelectedCandle] = useState<Candle | null>(null);
  const [replay, setReplay] = useState<number | null>(null);
  const [showChartTypes, setShowChartTypes] = useState(false);

  useEffect(() => {
    api<DrawingObject[]>(`/drawings?symbol=${symbol}&timeframe=${timeframe}`).then((items) => {
      setDrawings(items.map((i: any) => ({ id: i.id, tool: i.tool, kind: "line", points: JSON.parse(i.payload).points ?? [], style: JSON.parse(i.payload).style ?? { color: "#7c5cff", width: 2, lineStyle: 0 } })));
    }).catch(() => {});
  }, [symbol, timeframe]);

  async function addDrawing(tool: DrawingTool, candle: Candle) {
    const obj: DrawingObject = { id: `d${Date.now()}`, tool: tool.id, kind: tool.kind, points: [{ time: candle.time, price: candle.close }], style: { color: "#7c5cff", width: 2, lineStyle: 0 } };
    setDrawings((d) => [...d, obj]);
    try { await api("/drawings", { method: "POST", body: JSON.stringify({ symbol, timeframe, tool: tool.id, payload: JSON.stringify({ points: obj.points, style: obj.style }) }) }); } catch {}
  }

  function onCandleClick(c: Candle) {
    setSelectedCandle(c);
    const tool = { id: activeTool, kind: "line" } as DrawingTool;
    if (activeTool !== "crosshair") addDrawing(tool, c);
  }

  const isPro = user?.plan === "PRO_ACTIVE" || user?.plan === "TRIAL";

  return (
    <div className="flex h-full min-h-0">
      <DrawingToolbar active={activeTool} onPick={(t) => setActiveTool(t.id)} />
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Toolbar */}
        <div className="flex h-10 shrink-0 items-center gap-1 border-b border-bg-line bg-bg-panel px-2">
          <div className="relative">
            <button onClick={() => setShowChartTypes((v) => !v)} className="btn btn-outline text-xs">{chartType} ▾</button>
            {showChartTypes && (
              <div className="absolute left-0 top-9 z-30 max-h-[60vh] w-56 overflow-y-auto rounded-lg border border-bg-line bg-bg-elevated p-1 shadow-xl">
                {CHART_TYPES.map((c) => {
                  const locked = c.pro && !isPro;
                  return <button key={c.id} onClick={() => { if (locked) return; setChartType(c.id as ChartType); setShowChartTypes(false); }} className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs hover:bg-bg-panel ${chartType === c.id ? "bg-accent-violet/20 text-accent-violet" : "text-slate-300"} ${locked ? "opacity-50" : ""}`}>
                    <span>{c.label}</span>{c.pro && <span className="badge badge-pro">PRO</span>}
                  </button>;
                })}
              </div>
            )}
          </div>
          <select className="rounded bg-bg-elevated px-2 py-1 text-xs" value={timeframe} onChange={(e) => setTimeframe(e.target.value as Timeframe)}>
            {TIMEFRAMES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button onClick={() => setPanel(panel === "indicators" ? "none" : "indicators")} className={`btn text-xs ${panel === "indicators" ? "bg-accent-violet/20 text-accent-violet" : "btn-ghost"}`}>Indicators</button>
          <button onClick={() => setPanel(panel === "paper" ? "none" : "paper")} className="btn btn-ghost text-xs">Trade</button>
          <button onClick={() => { setReplay(replay ? null : Date.now() / 1000 - 3600); }} className="btn btn-ghost text-xs">{replay ? "Exit Replay" : "Bar Replay"}</button>
          <div className="ml-auto flex items-center gap-1">
            {selectedCandle && <span className="hidden text-[10px] text-slate-500 md:inline">O {selectedCandle.open.toFixed(2)} H {selectedCandle.high.toFixed(2)} L {selectedCandle.low.toFixed(2)} C {selectedCandle.close.toFixed(2)}</span>}
          </div>
        </div>
        {/* Chart + right panels */}
        <div className="flex min-h-0 flex-1">
          <div className="min-w-0 flex-1"><ChartView drawings={drawings} onDrawingsChange={setDrawings} onCandleClick={onCandleClick} replayLimit={replay ?? undefined} /></div>
          {panel === "indicators" && <IndicatorPanel onClose={() => setPanel("none")} />}
          {panel === "paper" && <PaperPanel onClose={() => setPanel("none")} />}
        </div>
      </div>
      <div className="hidden w-64 shrink-0 border-l border-bg-line lg:block"><Watchlist /></div>
    </div>
  );
}