import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useChart } from "../store/chart";

interface Level { price: number; qty: number; cum: number; }
interface OB { symbol: string; source: string; ts: number; bids: Level[]; asks: Level[]; spread: number; observed: boolean; }

export default function LiquidityPanel({ onClose }: { onClose: () => void }) {
  const symbol = useChart((s) => s.symbol);
  const [ob, setOb] = useState<OB | null>(null);
  const [err, setErr] = useState("");
  const [heat, setHeat] = useState<any>(null);

  useEffect(() => {
    setErr("");
    const load = async () => {
      try { setOb(await api<OB>(`/liquidity/orderbook?symbol=${symbol}&depth=20`)); }
      catch (e: any) { setErr(e.message); }
    };
    load();
    const t = setInterval(load, 1500);
    return () => clearInterval(t);
  }, [symbol]);

  async function loadHeat() {
    try { setHeat(await api("/liquidity/heatmap?symbol=" + symbol)); }
    catch (e: any) { setErr(e.message); }
  }

  const maxCum = Math.max(ob?.bids.at(-1)?.cum ?? 1, ob?.asks.at(-1)?.cum ?? 1);
  return (
    <div className="flex h-full w-80 flex-col border-l border-bg-line bg-bg-panel">
      <div className="flex items-center justify-between border-b border-bg-line p-2">
        <span className="text-sm font-semibold text-white">DOM / Liquidity</span>
        <button onClick={onClose} className="btn btn-ghost">✕</button>
      </div>
      {err && <div className="p-2 text-[11px] text-down">{err}</div>}
      <div className="flex items-center justify-between border-b border-bg-line px-2 py-1 text-[10px] text-slate-500">
        <span>{ob ? `Spread ${ob.spread}` : "Connecting…"}</span>
        <span>{ob?.source}{ob && <span className="ml-1 badge badge-demo">{ob.observed ? "OBSERVED" : ""}</span>}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <table className="w-full text-[10px]">
          <thead className="text-slate-500"><tr className="border-b border-bg-line"><th className="p-1">Bid</th><th className="p-1">Size</th><th className="p-1">Σ</th></tr></thead>
          <tbody>
            {ob?.bids.slice(0, 12).map((b) => (
              <tr key={b.price} className="border-b border-bg-line"><td className="p-1 text-up">{b.price}</td><td className="p-1 text-right">{b.qty.toFixed(3)}</td><td className="p-1 text-right text-slate-400"><div className="inline-block h-2 bg-up/40" style={{ width: `${(b.cum / maxCum) * 40}px` }} /></td></tr>
            ))}
          </tbody>
        </table>
        <div className="my-1 border-t border-dashed border-bg-line" />
        <table className="w-full text-[10px]">
          <thead className="text-slate-500"><tr className="border-b border-bg-line"><th className="p-1">Ask</th><th className="p-1">Size</th><th className="p-1">Σ</th></tr></thead>
          <tbody>
            {ob?.asks.slice(0, 12).map((a) => (
              <tr key={a.price} className="border-b border-bg-line"><td className="p-1 text-down">{a.price}</td><td className="p-1 text-right">{a.qty.toFixed(3)}</td><td className="p-1 text-right text-slate-400"><div className="inline-block h-2 bg-down/40" style={{ width: `${(a.cum / maxCum) * 40}px` }} /></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="border-t border-bg-line p-2">
        <button onClick={loadHeat} className="btn btn-outline w-full text-xs">Load Liquidity Heatmap (Pro)</button>
        {heat && <div className="mt-1 text-[9px] text-slate-500">{heat.snapshots} observed snapshots · {heat.cells?.length ?? 0} price levels. {heat.note}</div>}
      </div>
    </div>
  );
}