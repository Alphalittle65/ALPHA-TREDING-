import { useMemo, useState } from "react";
import { INDICATORS, INDICATOR_CATEGORIES } from "../lib/indicators";
import { useChart } from "../store/chart";
import { useAuth, isProPlan } from "../store/auth";

export default function IndicatorPanel({ onClose }: { onClose: () => void }) {
  const addIndicator = useChart((s) => s.addIndicator);
  const indicators = useChart((s) => s.indicators);
  const removeIndicator = useChart((s) => s.removeIndicator);
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");
  const [tab, setTab] = useState<"market" | "active">("market");

  const filtered = useMemo(() => INDICATORS.filter((i) => (cat === "All" || i.category === cat) && i.name.toLowerCase().includes(q.toLowerCase())), [q, cat]);
  const pro = isProPlan(user?.plan);

  function add(id: string) {
    const def = INDICATORS.find((d) => d.id === id)!;
    addIndicator({ id: `${id}-${Date.now()}`, defId: id, name: def.name, pane: def.pane, inputs: { ...def.inputs }, visible: true, colors: {} });
  }

  return (
    <div className="flex h-full w-80 flex-col border-l border-bg-line bg-bg-panel">
      <div className="flex items-center justify-between border-b border-bg-line p-2">
        <div className="flex gap-1">
          <button onClick={() => setTab("market")} className={`btn text-xs ${tab === "market" ? "bg-bg-elevated text-white" : "btn-ghost"}`}>Marketplace</button>
          <button onClick={() => setTab("active")} className={`btn text-xs ${tab === "active" ? "bg-bg-elevated text-white" : "btn-ghost"}`}>On Chart ({indicators.length})</button>
        </div>
        <button onClick={onClose} className="btn btn-ghost">✕</button>
      </div>
      {tab === "market" ? (
        <>
          <div className="border-b border-bg-line p-2">
            <input className="input" placeholder="Search 60+ indicators…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="mt-2 flex flex-wrap gap-1">
              {["All", ...INDICATOR_CATEGORIES].map((c) => (
                <button key={c} onClick={() => setCat(c)} className={`badge ${cat === c ? "bg-accent-violet text-white" : "bg-bg-elevated text-slate-400"}`}>{c}</button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-1">
            {filtered.map((i) => (
              <div key={i.id} className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-bg-elevated">
                <div className="min-w-0">
                  <div className="truncate text-sm text-slate-200">{i.name}</div>
                  <div className="truncate text-[10px] text-slate-500">{i.category} · {i.pane}</div>
                </div>
                <button onClick={() => add(i.id)} className="btn btn-primary px-2 py-0.5 text-xs">Add</button>
              </div>
            ))}
            {filtered.length === 0 && <div className="p-3 text-center text-xs text-slate-500">No indicators match</div>}
          </div>
          <div className="border-t border-bg-line p-2 text-[10px] text-slate-500">
            {INDICATORS.length} built-in indicators · all free for {pro ? "Pro" : "Free"} users
          </div>
        </>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-1">
          {indicators.map((ind) => (
            <div key={ind.id} className="mb-1 rounded border border-bg-line p-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-200">{ind.name}</span>
                <button onClick={() => removeIndicator(ind.id)} className="text-down hover:underline">remove</button>
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {Object.entries(ind.inputs).map(([k, v]) => (
                  <label key={k} className="flex items-center gap-1 text-[10px] text-slate-400">
                    {k}:
                    <input type="number" defaultValue={v} className="w-14 rounded bg-bg-elevated px-1 py-0.5 text-[10px]"
                      onChange={(e) => useChart.getState().updateIndicator(ind.id, { inputs: { ...ind.inputs, [k]: Number(e.target.value) } })} />
                  </label>
                ))}
              </div>
            </div>
          ))}
          {indicators.length === 0 && <div className="p-3 text-center text-xs text-slate-500">No indicators on chart</div>}
        </div>
      )}
    </div>
  );
}