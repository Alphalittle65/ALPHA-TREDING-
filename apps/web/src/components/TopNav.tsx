import { Link, useNavigate } from "react-router-dom";
import { useAuth, isProPlan } from "../store/auth";
import { useChart } from "../store/chart";
import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Status = "LIVE" | "DEMO" | "DISCONNECTED";

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <svg width="34" height="34" viewBox="0 0 32 32" className="shrink-0">
        <rect width="32" height="32" rx="7" fill="#12151d" />
        <path d="M6 22 L13 10 L18 18 L22 12 L26 22" stroke="#7c5cff" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="leading-tight">
        <div className="text-sm font-extrabold tracking-[0.18em] text-white">ALPHA TRADING</div>
        <div className="text-[9px] font-medium tracking-wide text-slate-400">Powered by Sasith</div>
      </div>
    </div>
  );
}

export default function TopNav() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const theme = useChart((s) => s.theme);
  const setTheme = useChart((s) => s.setTheme);
  const [status, setStatus] = useState<Status>("DEMO");

  useEffect(() => {
    const load = () => api<{ status: Status }>("/market/status").then((r) => setStatus(r.status)).catch(() => setStatus("DISCONNECTED"));
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);

  const statusBadge = status === "LIVE"
    ? <span className="badge bg-up/20 text-up" title="Connected to real Binance USDⓈ-M Futures">● LIVE</span>
    : status === "DEMO"
    ? <span className="badge badge-demo" title="Synthetic demo data — live Binance not configured">DEMO DATA</span>
    : <span className="badge bg-down/20 text-down" title="Binance unreachable">DISCONNECTED</span>;

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-bg-line bg-bg-panel px-3">
      <div className="flex items-center gap-4">
        <Link to="/"><Logo /></Link>
        {statusBadge}
      </div>
      <nav className="flex items-center gap-1 text-sm">
        {user ? (
          <>
            <Link to="/" className="btn btn-ghost">Chart</Link>
            <Link to="/billing" className="btn btn-ghost">Billing</Link>
            {user.role === "SUPER_ADMIN" && <Link to="/admin" className="btn btn-ghost text-accent-gold">Admin</Link>}
            <span className="mx-1 flex items-center gap-1.5">
              <span className="badge badge-pro">{isProPlan(user.plan) ? "PRO" : "FREE"}</span>
              <span className="hidden text-slate-300 sm:inline">{user.username}</span>
            </span>
            <button className="btn btn-ghost" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} title="Toggle theme">
              {theme === "dark" ? "☀" : "☾"}
            </button>
            <button className="btn btn-outline" onClick={async () => { await logout(); nav("/login"); }}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login" className="btn btn-ghost">Login</Link>
            <Link to="/register" className="btn btn-primary">Sign Up</Link>
          </>
        )}
      </nav>
    </header>
  );
}