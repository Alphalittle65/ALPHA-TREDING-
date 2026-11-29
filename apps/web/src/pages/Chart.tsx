import { useEffect, useState } from "react";
import ChartView from "../components/ChartView";
import Watchlist from "../components/Watchlist";
import DrawingToolbar from "../components/DrawingToolbar";
import IndicatorPanel from "../components/IndicatorPanel";
import PaperPanel from "../components/PaperPanel";
import ObjectTree from "../components/ObjectTree";
import FootprintPanel from "../components/FootprintPanel";
import LiquidityPanel from "../components/LiquidityPanel";
import { useChart } from "../store/chart";
import { useDrawings } from "../store/drawings";
import { useAuth } from "../store/auth";
import { CHART_TYPES, TIMEFRAMES, type ChartType, type Timeframe, type Candle } from "@alpha/shared";
import { api } from "../lib/api";
import type { DrawingObject } from "../lib/drawings";

export default function ChartPage() {
  const { symbol, timeframe, chartType, setSymbol, setTimeframe, setChartType } = useChart();
  const { user } = useAuth();
  const drawings = useDrawings();
  const [panel, setPanel] = useState<"none" | "indicators" | "paper" | "tree" | "footprint" | "liquidity">("none");
  const [selectedCandle, setSelectedCandle] = useState<Candle | null>(null);
  const [replay, setReplay] = useState<number | null>(null);
  const [showChartTypes, setShowChartTypes] = useState(false);

  // Load drawings from DB on symbol/tf change into the store.
  useEffect(() => {
    api<any[]>(`/drawings?symbol=${symbol}&timeframe=${timeframe}`).then((items) => {
      const objs: DrawingObject[] = items.map((i) => {
        const p = JSON.parse(i.payload || "{}");
        return { id: i.id, tool: i.tool, kind: p.kind ?? "line", points: p.points ?? [], style: p.style ?? { color: "#7c5cff", width: 2, lineStyle: 0 }, hidden: i.hidden, locked: i.locked };
      });
      drawings.setObjects(objs);
    }).catch(() => {});
  }, [symbol, timeframe]);

  // Persist a newly committed drawing to the DB.
  async function persistDrawing(o: DrawingObject) {
    try { await api("/drawings", { method: "POST", body: JSON.stringify({ symbol, timeframe, tool: o.tool, payload: JSON.stringify({ kind: o.kind, points: o.points, style: o.style }) }) }); } catch {}
  }

  function onCandleClick(c: Candle) { setSelectedCandle(c); }

  // Keyboard shortcuts: undo/redo, delete selected, escape to select tool.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? drawings.redo() : drawings.undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); drawings.redo(); }
      else if ((e.key === "Delete" || e.key === "Backspace") && drawings.selected.length) { e.preventDefault(); drawings.removeSelected(); }
      else if (e.key === "Escape") { drawings.clearSelection(); drawings.setActiveTool("crosshair"); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [drawings]);

  const isPro = user?.plan === "PRO_ACTIVE" || user?.plan === "TRIAL";

  return (
    <div className="flex h-full min-h-0">
      <DrawingToolbar active={drawings.activeTool} onPick={(t) => drawings.setActiveTool(t.id)} />
      <div className="flex min-w-0 flex-1 flex-col">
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
          <button onClick={() => drawings.undo()} className="btn btn-ghost text-xs" title="Undo (Ctrl+Z)">↶</button>
          <button onClick={() => drawings.redo()} className="btn btn-ghost text-xs" title="Redo (Ctrl+Y)">↷</button>
          <button onClick={drawings.toggleMagnet} className={`btn text-xs ${drawings.magnet ? "bg-accent-cyan/20 text-accent-cyan" : "btn-ghost"}`} title="Magnet mode">🧲</button>
          <button onClick={() => setPanel(panel === "tree" ? "none" : "tree")} className={`btn text-xs ${panel === "tree" ? "bg-accent-violet/20 text-accent-violet" : "btn-ghost"}`}>Objects</button>
          <button onClick={() => setPanel(panel === "indicators" ? "none" : "indicators")} className={`btn text-xs ${panel === "indicators" ? "bg-accent-violet/20 text-accent-violet" : "btn-ghost"}`}>Indicators</button>
          <button onClick={() => setPanel(panel === "footprint" ? "none" : "footprint")} className={`btn text-xs ${panel === "footprint" ? "bg-accent-violet/20 text-accent-violet" : "btn-ghost"}`}>Footprint</button>
          <button onClick={() => setPanel(panel === "liquidity" ? "none" : "liquidity")} className={`btn text-xs ${panel === "liquidity" ? "bg-accent-violet/20 text-accent-violet" : "btn-ghost"}`}>DOM</button>
          <button onClick={() => setPanel(panel === "paper" ? "none" : "paper")} className="btn btn-ghost text-xs">Trade</button>
          <button onClick={() => setReplay(replay ? null : Date.now() / 1000 - 3600)} className="btn btn-ghost text-xs">{replay ? "Exit Replay" : "Bar Replay"}</button>
          <div className="ml-auto flex items-center gap-1">
            {selectedCandle && <span className="hidden text-[10px] text-slate-500 md:inline">O {selectedCandle.open.toFixed(2)} H {selectedCandle.high.toFixed(2)} L {selectedCandle.low.toFixed(2)} C {selectedCandle.close.toFixed(2)}</span>}
          </div>
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="min-w-0 flex-1"><ChartView onCandleClick={onCandleClick} replayLimit={replay ?? undefined} onCommit={persistDrawing} /></div>
          {panel === "indicators" && <IndicatorPanel onClose={() => setPanel("none")} />}
          {panel === "paper" && <PaperPanel onClose={() => setPanel("none")} />}
          {panel === "tree" && <ObjectTree onClose={() => setPanel("none")} />}
          {panel === "footprint" && <FootprintPanel onClose={() => setPanel("none")} />}
          {panel === "liquidity" && <LiquidityPanel onClose={() => setPanel("none")} />}
        </div>
      </div>
      <div className="hidden w-64 shrink-0 border-l border-bg-line lg:block"><Watchlist /></div>
    </div>
  );
}