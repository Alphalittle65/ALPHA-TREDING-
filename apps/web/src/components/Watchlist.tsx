import { useEffect, useState } from "react";
import type { SymbolInfo } from "@alpha/shared";
import { api } from "../lib/api";
import { useChart } from "../store/chart";

export default function Watchlist() {
  const symbol = useChart((s) => s.symbol);
  const setSymbol = useChart((s) => s.setSymbol);
  const watchlist = useChart((s) => s.watchlist);
  const setWatchlist = useChart((s) => s.setWatchlist);
  const [symbols, setSymbols] = useState<SymbolInfo[]>([]);
  const [q, setQ] = useState("");

  useEffect(() => { api<SymbolInfo[]>("/market/symbols").then(setSymbols).catch(() => {}); }, []);

  const inList = new Set(watchlist);
  const rows = symbols.filter((s) => inList.has(s.symbol));
  const search = q ? symbols.filter((s) => s.symbol.toLowerCase().includes(q.toLowerCase())).slice(0, 20) : [];

  function toggle(sym: string) {
    setWatchlist(inList.has(sym) ? watchlist.filter((x) => x !== sym) : [...watchlist, sym]);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-bg-line p-2">
        <input className="input" placeholder="Search symbol…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {q && search.length > 0 && (
          <div className="border-b border-bg-line p-1">
            {search.map((s) => (
              <button key={s.symbol} onClick={() => { setSymbol(s.symbol); setQ(""); }} className="flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs hover:bg-bg-elevated">
                <span className="font-medium text-slate-200">{s.symbol}</span>
                <span className={s.priceChangePercent >= 0 ? "text-up" : "text-down"}>{s.priceChangePercent.toFixed(2)}%</span>
              </button>
            ))}
          </div>
        )}
        {rows.map((s) => (
          <div key={s.symbol} className={`group flex items-center justify-between px-2 py-1.5 text-xs hover:bg-bg-elevated ${s.symbol === symbol ? "bg-accent-violet/10" : ""}`}>
            <button onClick={() => setSymbol(s.symbol)} className="flex-1 text-left">
              <div className="font-medium text-slate-200">{s.symbol}</div>
              <div className="text-[10px] text-slate-500">{s.lastPrice.toLocaleString(undefined, { maximumFractionDigits: s.lastPrice < 1 ? 4 : 2 })}</div>
            </button>
            <span className={s.priceChangePercent >= 0 ? "text-up" : "text-down"}>{s.priceChangePercent.toFixed(2)}%</span>
            <button onClick={() => toggle(s.symbol)} className="ml-1 hidden text-slate-500 group-hover:block hover:text-down" title="Remove">×</button>
          </div>
        ))}
        {rows.length === 0 && <div className="p-3 text-center text-xs text-slate-500">Search to add symbols</div>}
      </div>
    </div>
  );
}