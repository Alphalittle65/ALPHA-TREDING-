import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../store/auth";

interface Status { plan: string; trialEndsAt: string | null; proExpiresAt: string | null; payments: any[]; }
interface Plans { pro: { priceUsd: number; trialHours: number }; bank: any; cardEnabled: boolean; }

export default function BillingPage() {
  const { user, refresh } = useAuth();
  const [status, setStatus] = useState<Status | null>(null);
  const [plans, setPlans] = useState<Plans | null>(null);
  const [msg, setMsg] = useState("");
  const [amount, setAmount] = useState("5");
  const [reference, setReference] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");

  async function load() {
    setStatus(await api<Status>("/billing/status"));
    setPlans(await api<Plans>("/billing/plans"));
  }
  useEffect(() => { load(); }, []);

  async function bankSubmit(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    try {
      await api("/billing/bank-transfer", { method: "POST", body: JSON.stringify({ amount: Number(amount), reference, receiptUrl: receiptUrl || undefined }) });
      setMsg("Submitted — status is now Payment Pending. An admin will review your receipt.");
      await load(); await refresh();
    } catch (e: any) { setMsg(e.message); }
  }

  async function cardCheckout() {
    setMsg("");
    try {
      const r = await api<any>("/billing/card-checkout", { method: "POST", body: JSON.stringify({ amount: Number(amount) }) });
      if (r.error) { setMsg(r.error); return; }
      // In production PayHere renders its hosted page. In this offline slice we show the payload.
      setMsg(`Card checkout ready (order ${r.order_id}). Real activation happens only via verified webhook.`);
    } catch (e: any) { setMsg(e.message); }
  }

  const plan = status?.plan ?? "FREE";
  return (
    <div className="mx-auto max-w-3xl p-4">
      <h1 className="mb-1 text-2xl font-bold text-white">Subscription</h1>
      <p className="mb-4 text-sm text-slate-400">Manage your ALPHA TRADING plan. Powered by Sasith.</p>

      <div className="card mb-4 p-4">
        <div className="flex items-center justify-between">
          <div><div className="text-sm text-slate-400">Current plan</div><div className="text-xl font-bold text-white">{plan}</div></div>
          <span className={`badge ${plan === "FREE" ? "badge-free" : "badge-pro"}`}>{plan}</span>
        </div>
        {status?.trialEndsAt && <div className="mt-2 text-xs text-slate-500">Trial ends: {new Date(status.trialEndsAt).toLocaleString()}</div>}
        {status?.proExpiresAt && <div className="mt-2 text-xs text-slate-500">Pro expires: {new Date(status.proExpiresAt).toLocaleString()}</div>}
      </div>

      <div className="card mb-4 p-4">
        <h2 className="mb-3 text-lg font-semibold text-white">Upgrade to Pro — ${plans?.pro.priceUsd ?? 5}/month</h2>
        <p className="mb-3 text-xs text-slate-400">Pro includes heatmaps, advanced footprint, CVD, TPO, volume profile, DreamX Copilot, Sniper AI, advanced replay & paper analytics, profit cards and more.</p>
        {msg && <div className="mb-3 rounded bg-accent-violet/15 px-3 py-2 text-sm text-slate-200">{msg}</div>}
        <div className="grid gap-4 md:grid-cols-2">
          <form onSubmit={bankSubmit} className="rounded border border-bg-line p-3">
            <h3 className="mb-2 text-sm font-semibold text-slate-200">Bank Transfer</h3>
            {plans?.bank && <div className="mb-2 space-y-0.5 text-[11px] text-slate-400">
              <div>Bank: {plans.bank.name}</div><div>Holder: {plans.bank.accountHolder}</div>
              <div>Account: {plans.bank.accountNumber}</div><div>Branch: {plans.bank.branch}</div>
            </div>}
            <input className="input mb-2" placeholder="Amount (USD)" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <input className="input mb-2" placeholder="Transfer reference" value={reference} onChange={(e) => setReference(e.target.value)} required />
            <input className="input mb-2" placeholder="Receipt URL (optional)" value={receiptUrl} onChange={(e) => setReceiptUrl(e.target.value)} />
            <button className="btn btn-primary w-full text-sm">Submit for Review</button>
          </form>
          <div className="rounded border border-bg-line p-3">
            <h3 className="mb-2 text-sm font-semibold text-slate-200">Card (Visa / Mastercard)</h3>
            <p className="mb-2 text-[11px] text-slate-400">{plans?.cardEnabled ? "Secure hosted checkout via PayHere. You will be redirected to complete payment." : "Card payments are not configured on this deployment. Ask the owner to set PayHere credentials."}</p>
            <button onClick={cardCheckout} disabled={!plans?.cardEnabled} className="btn btn-outline w-full text-sm disabled:opacity-40">Pay with Card</button>
          </div>
        </div>
      </div>

      <div className="card p-4">
        <h2 className="mb-2 text-lg font-semibold text-white">Payment History</h2>
        {status?.payments.length ? status.payments.map((p) => (
          <div key={p.id} className="flex justify-between border-b border-bg-line py-1.5 text-xs">
            <span>{p.method} · {new Date(p.createdAt).toLocaleDateString()}</span>
            <span className="text-slate-400">${p.amount}</span>
            <span className={p.status === "SUCCESS" ? "text-up" : p.status === "PENDING" ? "text-accent-gold" : "text-down"}>{p.status}</span>
          </div>
        )) : <div className="text-xs text-slate-500">No payments yet. New accounts receive a 24-hour Pro trial ({user?.username}).</div>}
      </div>
    </div>
  );
}