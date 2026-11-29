import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../store/auth";

export default function RegisterPage() {
  const register = useAuth((s) => s.register);
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    try { await register(email, username, password); nav("/"); }
    catch (e: any) { setErr(e.message || "Registration failed"); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex h-full items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-6">
        <h1 className="mb-1 text-xl font-bold text-white">Create your account</h1>
        <p className="mb-5 text-sm text-slate-400">Includes a one-time 24-hour Pro trial.</p>
        {err && <div className="mb-3 rounded bg-down/15 px-3 py-2 text-sm text-down">{err}</div>}
        <label className="mb-3 block text-sm">
          <span className="mb-1 block text-slate-400">Username</span>
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
        </label>
        <label className="mb-3 block text-sm">
          <span className="mb-1 block text-slate-400">Email</span>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="mb-4 block text-sm">
          <span className="mb-1 block text-slate-400">Password (min 8 chars)</span>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        </label>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Creating…" : "Create Account"}</button>
        <p className="mt-4 text-center text-sm text-slate-400">
          Have an account? <Link to="/login" className="text-accent-violet">Sign in</Link>
        </p>
      </form>
    </div>
  );
}