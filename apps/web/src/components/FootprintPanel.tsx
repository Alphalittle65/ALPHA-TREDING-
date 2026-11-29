import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useChart } from "../store/chart";

interface Cell { price: number; bid: number; ask: number; delta: number; total: number; }
interface FP { time: number; cells: Cell[]; poc: number; valueAreaHigh: number; valueAreaLow: number; delta: number; cvd: number; imbalances: any[]; stacked: any[]; absorption: number[]; exhaustion: number[]; }
interface FootprintResp { symbol: string; source: string; candles: FP[]; profile: { poc: number; vah: number; val: number; totalVol: number }; coverage: { trades: number; candles: number; note: string }; }

export default function FootprintPanel({ onClose }: { onClose: () => void }) {
  const symbol = useChart((s) => s.symbol);
  const timeframe = useChart((s) => s.timeframe);
  const [data, setData] = useState<FootprintResp | null>(null);
  const [err, setErr] = useState("");
  const [tick, setTick] = useState("");

  useEffect(() => {
    setErr(""); setData(null);
    api<FootprintResp>(`/footprint?symbol=${symbol}&tf=${timeframe}&limit=30${tick ? `&tickSize=${tick}` : ""}`)
      .then(setData).catch((e) => setErr(e.message));
  }, [symbol, timeframe, tick]);

  const last = data?.candles.at(-1);
  return (
    <div className="flex h-full w-96 flex-col border-l border-bg-line bg-bg-panel">
      <div className="flex items-center justify-between border-b border-bg-line p-2">
        <span className="text-sm font-semibold text-white">Footprint</span>
        <div className="flex items-center gap-1">
          <input className="w-16 rounded bg-bg-elevated px-1 py-0.5 text-[10px]" placeholder="tick" value={tick} onChange={(e) => setTick(e.target.value)} />
          <button onClick={onClose} className="btn btn-ghost">✕</button>
        </div>
      </div>
      {err && <div className="p-2 text-xs text-down">{err}</div>}
      {!data && !err && <div className="p-3 text-xs text-slate-500">Loading footprint…</div>}
      {data && (
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="grid grid-cols-3 gap-1 border-b border-bg-line p-2 text-center text-[10px]">
            <div><div className="text-slate-500">POC</div><div className="font-mono text-slate-100">{data.profile.poc}</div></div>
            <div><div className="text-slate-500">VAH</div><div className="font-mono text-slate-100">{data.profile.vah}</div></div>
            <div><div className="text-slate-500">VAL</div><div className="font-mono text-slate-100">{data.profile.val}</div></div>
          </div>
          <table className="w-full text-[10px]">
            <thead className="sticky top-0 bg-bg-panel text-slate-500"><tr className="border-b border-bg-line"><th className="p-1 text-right">Bid</th><th className="p-1">Price</th><th className="p-1 text-left">Ask</th><th className="p-1">Δ</th></tr></thead>
            <tbody>
              {last?.cells.slice().sort((a, b) => b.price - a.price).map((c) => {
                const maxTotal = Math.max(...last.cells.map((x) => x.total), 1);
                const isAbs = last.absorption.includes(c.price), isExh = last.exhaustion.includes(c.price);
                return (
                  <tr key={c.price} className="border-b border-bg-line">
                    <td className="p-0.5 text-right text-up">{c.bid ? c.bid.toFixed(2) : ""}</td>
                    <td className={`p-0.5 text-center font-mono ${c.price === last.poc ? "bg-accent-gold/20 text-accent-gold" : isAbs ? "bg-accent-cyan/15 text-accent-cyan" : isExh ? "bg-down/15 text-down" : "text-slate-200"}`}>{c.price}</td>
                    <td className="p-0.5 text-left text-down">{c.ask ? c.ask.toFixed(2) : ""}</td>
                    <td className={`p-0.5 ${c.delta >= 0 ? "text-up" : "text-down"}`}>{c.delta.toFixed(1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="border-t border-bg-line p-2 text-[9px] text-slate-500">
            <div>Source: {data.source} · {data.coverage.trades} trades · {data.coverage.candles} candles</div>
            <div className="mt-1">CVD: <span className="font-mono text-slate-300">{last?.cvd.toFixed(2)}</span> · Δ <span className="font-mono text-slate-300">{last?.delta.toFixed(2)}</span></div>
            <div className="mt-1">Heuristic markers: <span className="text-accent-cyan">absorption</span> / <span className="text-down">exhaustion</span> — inferred, not certain.</div>
            <div className="mt-1 text-slate-600">{data.coverage.note}</div>
          </div>
        </div>
      )}
    </div>
  );
}