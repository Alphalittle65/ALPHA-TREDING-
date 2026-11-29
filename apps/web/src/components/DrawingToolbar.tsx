import { useState } from "react";
import { DRAWING_TOOLS, DRAWING_CATEGORIES, type DrawingTool } from "../lib/drawings";

export default function DrawingToolbar({ active, onPick }: { active: string; onPick: (t: DrawingTool) => void }) {
  const [openCat, setOpenCat] = useState<string>("Lines");
  return (
    <div className="flex h-full w-12 flex-col items-center gap-1 border-r border-bg-line bg-bg-panel py-2">
      {DRAWING_CATEGORIES.map((cat) => {
        const tools = DRAWING_TOOLS.filter((t) => t.category === cat);
        const isOpen = openCat === cat;
        return (
          <div key={cat} className="relative">
            <button
              onClick={() => setOpenCat(isOpen ? "" : cat)}
              className={`flex h-9 w-9 items-center justify-center rounded text-xs ${isOpen ? "bg-accent-violet/20 text-accent-violet" : "text-slate-400 hover:bg-bg-elevated"}`}
              title={cat}
            >
              {catIcon(cat)}
            </button>
            {isOpen && (
              <div className="absolute left-11 top-0 z-20 max-h-[70vh] w-52 overflow-y-auto rounded-lg border border-bg-line bg-bg-elevated p-1 shadow-xl">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{cat}</div>
                <div className="grid grid-cols-2 gap-0.5">
                  {tools.map((t) => (
                    <button key={t.id} onClick={() => onPick(t)} className={`flex items-center gap-1 rounded px-2 py-1 text-left text-[11px] hover:bg-bg-panel ${active === t.id ? "bg-accent-violet/20 text-accent-violet" : "text-slate-300"}`} title={t.name}>
                      <span>{toolIcon(t)}</span>
                      <span className="truncate">{t.name}</span>
                      {t.pro && <span className="ml-auto text-[8px] text-accent-gold">P</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function catIcon(cat: string): string {
  return ({ Cursors: "✛", Lines: "╱", Channels: "⫽", Fibonacci: "≋", Shapes: "◇", Patterns: "◈", Measurement: "📏", Annotations: "🗒", Brushes: "✎" } as Record<string, string>)[cat] ?? "•";
}
function toolIcon(t: DrawingTool): string {
  if (t.kind === "hline") return "─";
  if (t.kind === "vline") return "│";
  if (t.kind === "rect") return "▭";
  if (t.kind === "ellipse" || t.kind === "circle") return "○";
  if (t.kind === "text") return "T";
  if (t.kind === "brush" || t.kind === "highlighter") return "✎";
  if (t.kind === "fib") return "≋";
  if (t.kind === "measure") return "📐";
  return "╱";
}