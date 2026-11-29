import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../store/auth";

export default function LoginPage() {
  const login = useAuth((s) => s.login);
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    try { await login(email, password); nav("/"); }
    catch (e: any) { setErr(e.message || "Login failed"); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex h-full items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-6">
        <h1 className="mb-1 text-xl font-bold text-white">Welcome back</h1>
        <p className="mb-5 text-sm text-slate-400">Sign in to ALPHA TRADING</p>
        {err && <div className="mb-3 rounded bg-down/15 px-3 py-2 text-sm text-down">{err}</div>}
        <label className="mb-3 block text-sm">
          <span className="mb-1 block text-slate-400">Email</span>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label className="mb-4 block text-sm">
          <span className="mb-1 block text-slate-400">Password</span>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign In"}</button>
        <p className="mt-4 text-center text-sm text-slate-400">
          No account? <Link to="/register" className="text-accent-violet">Create one</Link>
        </p>
        <p className="mt-3 text-center text-[10px] text-slate-600">ALPHA TRADING · Powered by Sasith</p>
      </form>
    </div>
  );
}