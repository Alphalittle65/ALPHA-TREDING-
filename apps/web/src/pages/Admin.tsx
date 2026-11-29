import { useEffect, useState } from "react";
import { api } from "../lib/api";

export default function AdminPage() {
  const [tab, setTab] = useState<"overview" | "users" | "payments" | "audit" | "settings">("overview");
  const [overview, setOverview] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [audit, setAudit] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    if (tab === "overview") setOverview(await api("/admin/overview"));
    if (tab === "users") setUsers(await api(`/admin/users?q=${encodeURIComponent(q)}`));
    if (tab === "payments") setPayments(await api("/admin/payments"));
    if (tab === "audit") setAudit(await api("/admin/audit"));
  }
  useEffect(() => { load(); }, [tab, q]);

  async function action(userId: string, action: string, extra: any = {}) {
    setMsg("");
    try { await api(`/admin/users/${userId}/action`, { method: "POST", body: JSON.stringify({ action, ...extra }) }); setMsg("Done"); load(); }
    catch (e: any) { setMsg(e.message); }
  }
  async function review(id: string, approve: boolean) {
    await api(`/admin/payments/${id}/review`, { method: "POST", body: JSON.stringify({ approve }) }); load();
  }

  return (
    <div className="mx-auto max-w-5xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-accent-gold">Super Admin</h1>
        <span className="badge badge-pro">OWNER ACCESS</span>
      </div>
      <div className="mb-4 flex flex-wrap gap-1">
        {(["overview", "users", "payments", "audit", "settings"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`btn text-xs capitalize ${tab === t ? "bg-accent-gold/20 text-accent-gold" : "btn-ghost"}`}>{t}</button>
        ))}
      </div>
      {msg && <div className="mb-3 rounded bg-bg-elevated px-3 py-2 text-sm text-slate-300">{msg}</div>}

      {tab === "overview" && overview && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Total Users", overview.totalUsers], ["Pro", overview.pro], ["Trials", overview.trials],
            ["Free", overview.free], ["Pending", overview.pending], ["Revenue", `$${overview.revenue}`], ["New (7d)", overview.newRegs],
          ].map(([k, v]) => (
            <div key={k as string} className="card p-3"><div className="text-xs text-slate-500">{k}</div><div className="text-xl font-bold text-white">{v}</div></div>
          ))}
          <div className="card col-span-2 p-3 md:col-span-4">
            <div className="mb-1 text-xs text-slate-500">Recent Activity</div>
            {overview.recentAudit.slice(0, 8).map((a: any) => <div key={a.id} className="flex justify-between border-b border-bg-line py-1 text-[11px]"><span>{a.action}</span><span className="text-slate-500">{new Date(a.createdAt).toLocaleString()}</span></div>)}
          </div>
        </div>
      )}

      {tab === "users" && (
        <div>
          <input className="input mb-3" placeholder="Search users by email/username…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500"><tr className="border-b border-bg-line">
                <th className="p-1">User</th><th>Role</th><th>Plan</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-bg-line">
                    <td className="p-1"><div className="text-slate-200">{u.username}</div><div className="text-[10px] text-slate-500">{u.email}</div></td>
                    <td>{u.role}</td><td>{u.plan}</td><td>{u.suspended ? "SUSPENDED" : "active"}</td>
                    <td className="space-x-1 py-1">
                      <button onClick={() => action(u.id, "GRANT_PRO")} className="btn btn-primary px-1.5 py-0 text-[10px]">Grant Pro</button>
                      <button onClick={() => action(u.id, "EXTEND_PRO")} className="btn btn-outline px-1.5 py-0 text-[10px]">+30d</button>
                      <button onClick={() => action(u.id, "REVOKE_PRO")} className="btn btn-outline px-1.5 py-0 text-[10px]">Revoke</button>
                      <button onClick={() => action(u.id, u.suspended ? "REACTIVATE" : "SUSPEND")} className="btn btn-outline px-1.5 py-0 text-[10px]">{u.suspended ? "Reactivate" : "Suspend"}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "payments" && (
        <div className="space-y-2">
          {payments.map((p) => (
            <div key={p.id} className="card flex items-center justify-between p-3 text-xs">
              <div><div className="text-slate-200">{p.method} · ${p.amount} · {p.status}</div><div className="text-[10px] text-slate-500">{p.reference} · {new Date(p.createdAt).toLocaleString()}{p.receiptUrl ? ` · ${p.receiptUrl}` : ""}</div></div>
              {p.status === "PENDING" && <div className="space-x-1">
                <button onClick={() => review(p.id, true)} className="btn btn-primary px-2 py-0.5 text-[10px]">Approve</button>
                <button onClick={() => review(p.id, false)} className="btn btn-outline px-2 py-0.5 text-[10px]">Reject</button>
              </div>}
            </div>
          ))}
          {payments.length === 0 && <div className="text-xs text-slate-500">No payments</div>}
        </div>
      )}

      {tab === "audit" && (
        <div>
          {audit.map((a) => <div key={a.id} className="flex justify-between border-b border-bg-line py-1 text-[11px]"><span>{a.action} {a.detail ? `· ${a.detail}` : ""}</span><span className="text-slate-500">{new Date(a.createdAt).toLocaleString()}</span></div>)}
        </div>
      )}

      {tab === "settings" && <SettingsTab />}
    </div>
  );
}

function SettingsTab() {
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState("");
  async function save() { await api("/admin/settings", { method: "PUT", body: JSON.stringify({ key, value }) }); setMsg("Saved"); setKey(""); setValue(""); }
  return (
    <div className="max-w-md">
      <p className="mb-2 text-xs text-slate-400">Platform settings (feature flags, announcements, maintenance mode). Stored as key/value.</p>
      {msg && <div className="mb-2 text-xs text-up">{msg}</div>}
      <input className="input mb-2" placeholder="Key (e.g. maintenance_mode)" value={key} onChange={(e) => setKey(e.target.value)} />
      <input className="input mb-2" placeholder="Value (e.g. true)" value={value} onChange={(e) => setValue(e.target.value)} />
      <button onClick={save} className="btn btn-primary">Save Setting</button>
    </div>
  );
}