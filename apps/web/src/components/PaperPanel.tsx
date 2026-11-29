import { useEffect, useState } from "react";
import type { PaperAccount } from "@alpha/shared";
import { api } from "../lib/api";
import { useChart } from "../store/chart";

interface State extends PaperAccount { history: any[]; account: { id: string; name: string; feeRate: number }; }

export default function PaperPanel({ onClose }: { onClose: () => void }) {
  const symbol = useChart((s) => s.symbol);
  const [state, setState] = useState<State | null>(null);
  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [type, setType] = useState<"MARKET" | "LIMIT" | "STOP">("MARKET");
  const [qty, setQty] = useState("0.1");
  const [price, setPrice] = useState("");
  const [msg, setMsg] = useState("");

  async function load() { try { setState(await api<State>("/paper/state")); } catch {} }
  useEffect(() => { load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, []);

  async function order() {
    setMsg("");
    try {
      await api("/paper/order", { method: "POST", body: JSON.stringify({ symbol, side, type, qty: Number(qty), price: price ? Number(price) : undefined }) });
      setMsg("Order placed"); load();
    } catch (e: any) { setMsg(e.message); }
  }
  async function closePos(sym: string) { await api("/paper/close", { method: "POST", body: JSON.stringify({ symbol: sym }) }); load(); }
  async function reset() { await api("/paper/reset", { method: "POST", body: JSON.stringify({ balance: 100000 }) }); load(); }

  return (
    <div className="flex h-full w-96 flex-col border-l border-bg-line bg-bg-panel">
      <div className="flex items-center justify-between border-b border-bg-line p-2">
        <span className="text-sm font-semibold text-white">Paper Trading</span>
        <button onClick={onClose} className="btn btn-ghost">✕</button>
      </div>
      <div className="grid grid-cols-3 gap-2 border-b border-bg-line p-2 text-center text-xs">
        <div><div className="text-slate-500">Equity</div><div className="font-mono text-slate-100">{state?.equity.toFixed(2) ?? "—"}</div></div>
        <div><div className="text-slate-500">Balance</div><div className="font-mono text-slate-100">{state?.balance.toFixed(2) ?? "—"}</div></div>
        <div><div className="text-slate-500">Margin</div><div className="font-mono text-slate-100">{state?.usedMargin.toFixed(2) ?? "—"}</div></div>
      </div>
      <div className="border-b border-bg-line p-2">
        <div className="mb-2 flex gap-1">
          {(["BUY", "SELL"] as const).map((s) => <button key={s} onClick={() => setSide(s)} className={`btn flex-1 text-xs ${side === s ? (s === "BUY" ? "bg-up text-white" : "bg-down text-white") : "btn-outline"}`}>{s}</button>)}
        </div>
        <div className="mb-2 flex gap-1">
          {(["MARKET", "LIMIT", "STOP"] as const).map((t) => <button key={t} onClick={() => setType(t)} className={`btn flex-1 text-[10px] ${type === t ? "bg-bg-elevated text-white" : "btn-ghost"}`}>{t}</button>)}
        </div>
        <div className="flex gap-2">
          <input className="input" placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} />
          {type !== "MARKET" && <input className="input" placeholder="Price" value={price} onChange={(e) => setPrice(e.target.value)} />}
          <button className="btn btn-primary" onClick={order}>Submit</button>
        </div>
        {msg && <div className="mt-1 text-[11px] text-slate-400">{msg}</div>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="p-2 text-[10px] font-semibold uppercase text-slate-500">Positions</div>
        {state?.positions.map((p) => (
          <div key={p.symbol} className="flex items-center justify-between border-b border-bg-line px-2 py-1.5 text-xs">
            <div><div className="text-slate-200">{p.symbol} <span className={p.side === "LONG" ? "text-up" : "text-down"}>{p.side}</span></div>
              <div className="text-[10px] text-slate-500">Qty {p.qty} · Entry {p.entryPrice.toFixed(2)}</div></div>
            <div className="text-right"><div className={p.unrealizedPnl >= 0 ? "text-up" : "text-down"}>{p.unrealizedPnl.toFixed(2)}</div>
              <button onClick={() => closePos(p.symbol)} className="text-[10px] text-slate-400 hover:text-down">close</button></div>
          </div>
        ))}
        {state?.positions.length === 0 && <div className="p-2 text-center text-[11px] text-slate-500">No open positions</div>}
        <div className="p-2 text-[10px] font-semibold uppercase text-slate-500">Open Orders</div>
        {state?.orders.map((o) => <div key={o.id} className="flex justify-between border-b border-bg-line px-2 py-1 text-[11px]"><span>{o.symbol} {o.side} {o.type}</span><span className="text-slate-500">{o.qty}</span></div>)}
      </div>
      <div className="flex gap-2 border-t border-bg-line p-2">
        <a href="/api/paper/export" className="btn btn-outline flex-1 text-xs">Export CSV</a>
        <button onClick={reset} className="btn btn-outline text-xs">Reset</button>
      </div>
    </div>
  );
}