import { useRef, useState, useCallback } from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import type { Candle } from "@alpha/shared";
import type { DrawingObject } from "../lib/drawings";
import { useDrawings } from "../store/drawings";

interface Props {
  chart: IChartApi | null;
  series: ISeriesApi<"Candlestick"> | null;
  candles: Candle[];
  onCommit: (o: DrawingObject) => void; // create new drawing (persisted by parent)
}

type Pt = { x: number; y: number };

// Interactive SVG layer: draw, select, drag, resize. Coordinates <-> logical.
export default function DrawingLayer({ chart, series, candles, onCommit }: Props) {
  const { objects, selected, activeTool, magnet, stayInDrawing, select, clearSelection, update, add } = useDrawings();
  const svgRef = useRef<SVGSVGElement>(null);
  const [draft, setDraft] = useState<DrawingObject | null>(null);
  const drag = useRef<{ id: string; start: Pt; orig: DrawingObject; mode: "move" | "resize" } | null>(null);

  const toScreen = useCallback((time: number, price: number): Pt => {
    const x = chart?.timeScale().timeToCoordinate(time as UTCTimestamp) ?? 0;
    const y = series?.priceToCoordinate(price) ?? 0;
    return { x, y };
  }, [chart, series]);

  const toLogical = useCallback((x: number, y: number) => {
    const time = chart?.timeScale().coordinateToTime(x) as number | undefined;
    const price = series?.coordinateToPrice(y) as number | undefined;
    return { time: time ?? 0, price: price ?? 0 };
  }, [chart, series]);

  function snapPrice(price: number): number {
    if (!magnet || !candles.length) return price;
    // snap to nearest candle OHLC
    let best = price, bestD = Infinity;
    for (const c of candles) for (const v of [c.open, c.high, c.low, c.close]) {
      const d = Math.abs(v - price); if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  function rel(e: React.MouseEvent): Pt {
    const rect = svgRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  const isDrawingTool = !["crosshair", "select", "multiselect", "eraser"].includes(activeTool);

  function onDown(e: React.MouseEvent) {
    if (!chart || !series) return;
    const p = rel(e);
    // hit-test existing objects (reverse order = topmost first)
    if (!isDrawingTool || activeTool === "select" || activeTool === "multiselect") {
      for (let i = objects.length - 1; i >= 0; i--) {
        const o = objects[i];
        if (o.locked) continue;
        const pts = o.points.map((pt) => toScreen(pt.time, pt.price));
        if (hitTest(o, pts, p)) {
          select(o.id, e.ctrlKey || e.metaKey || activeTool === "multiselect");
          drag.current = { id: o.id, start: p, orig: JSON.parse(JSON.stringify(o)), mode: "move" };
          return;
        }
      }
      clearSelection();
      return;
    }
    // start a new drawing
    const lp = toLogical(p.x, p.y);
    const obj: DrawingObject = {
      id: `d${Date.now()}`, tool: activeTool, kind: kindOf(activeTool),
      points: [{ time: lp.time, price: snapPrice(lp.price) }],
      style: { color: "#7c5cff", width: 2, lineStyle: 0 },
    };
    setDraft(obj);
  }

  function onMove(e: React.MouseEvent) {
    if (!chart || !series) return;
    const p = rel(e);
    if (drag.current) {
      const { id, start, orig, mode } = drag.current;
      const dx = p.x - start.x, dy = p.y - start.y;
      const a = toLogical(orig.points[0].time ? toScreen(orig.points[0].time, orig.points[0].price).x : 0, 0);
      void a;
      const points = orig.points.map((pt) => {
        const s = toScreen(pt.time, pt.price);
        const nl = toLogical(s.x + dx, s.y + dy);
        return { time: nl.time, price: snapPrice(nl.price) };
      });
      update(id, { points });
      return;
    }
    if (draft) {
      const lp = toLogical(p.x, p.y);
      const second = { time: lp.time, price: snapPrice(lp.price) };
      const pts = draft.points.length >= 2 ? [draft.points[0], second] : [draft.points[0], second];
      setDraft({ ...draft, points: pts });
    }
  }

  function onUp() {
    if (drag.current) { drag.current = null; return; }
    if (draft && draft.points.length >= 2) {
      add(draft);
      onCommit(draft);
      if (!stayInDrawing) useDrawings.getState().setActiveTool("crosshair");
      setDraft(null);
    } else if (draft) {
      setDraft(null);
    }
  }

  function hitTest(o: DrawingObject, pts: Pt[], p: Pt): boolean {
    if (o.kind === "text" || o.kind === "note") return pts[0] ? Math.hypot(pts[0].x - p.x, pts[0].y - p.y) < 30 : false;
    if (pts.length === 1) return Math.hypot(pts[0].x - p.x, pts[0].y - p.y) < 8;
    // distance to segment
    for (let i = 0; i < pts.length - 1; i++) if (distToSeg(p, pts[i], pts[i + 1]) < 8) return true;
    return false;
  }

  const all = draft ? [...objects, draft] : objects;
  return (
    <svg ref={svgRef} className="absolute inset-0 h-full w-full" style={{ cursor: isDrawingTool ? "crosshair" : "default" }}
      onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp} onMouseLeave={onUp}>
      {all.filter((d) => !d.hidden).map((d) => renderObject(d, d.id === draft?.id, selected.includes(d.id), toScreen))}
    </svg>
  );
}

function kindOf(tool: string): DrawingObject["kind"] {
  if (tool.includes("rect")) return "rect";
  if (tool.includes("ellipse") || tool.includes("circle")) return "ellipse";
  if (tool.includes("text") || tool.includes("label")) return "text";
  if (tool === "hline" || tool.includes("hline")) return "hline";
  if (tool === "vline" || tool.includes("vline")) return "vline";
  if (tool.includes("brush") || tool.includes("freehand")) return "brush";
  if (tool.includes("fib")) return "fib";
  return "line";
}

function distToSeg(p: Pt, a: Pt, b: Pt): number {
  const l2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  if (l2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
}

function renderObject(d: DrawingObject, isDraft: boolean, isSelected: boolean, toScreen: (t: number, p: number) => Pt) {
  const pts = d.points.map((pt) => toScreen(pt.time, pt.price));
  const stroke = isSelected ? "#22d3ee" : d.style.color;
  const sw = d.style.width;
  const dash = d.style.lineStyle === 2 ? "5 4" : undefined;
  const common = { stroke, strokeWidth: sw, strokeDasharray: dash, opacity: isDraft ? 0.7 : 1 };
  if (d.kind === "hline" && pts[0]) return <line key={d.id} x1={0} y1={pts[0].y} x2={99999} y2={pts[0].y} {...common} />;
  if (d.kind === "vline" && pts[0]) return <line key={d.id} x1={pts[0].x} y1={0} x2={pts[0].x} y2={99999} {...common} />;
  if (d.kind === "rect" && pts.length >= 2) return <rect key={d.id} x={Math.min(pts[0].x, pts[1].x)} y={Math.min(pts[0].y, pts[1].y)} width={Math.abs(pts[0].x - pts[1].x)} height={Math.abs(pts[0].y - pts[1].y)} fill={d.style.fill || "none"} {...common} />;
  if (d.kind === "ellipse" && pts.length >= 2) return <ellipse key={d.id} cx={(pts[0].x + pts[1].x) / 2} cy={(pts[0].y + pts[1].y) / 2} rx={Math.abs(pts[0].x - pts[1].x) / 2} ry={Math.abs(pts[0].y - pts[1].y) / 2} fill={d.style.fill || "none"} {...common} />;
  if (d.kind === "text" && pts[0]) return <text key={d.id} x={pts[0].x} y={pts[0].y} fill={stroke} fontSize={12}>{d.style.text || "Text"}</text>;
  if (d.kind === "brush" && pts.length >= 2) return <polyline key={d.id} points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" {...common} />;
  if (pts.length >= 2) return <line key={d.id} x1={pts[0].x} y1={pts[0].y} x2={pts[1].x} y2={pts[1].y} {...common} />;
  if (pts[0]) return <circle key={d.id} cx={pts[0].x} cy={pts[0].y} r={3} fill={stroke} />;
  return null;
}