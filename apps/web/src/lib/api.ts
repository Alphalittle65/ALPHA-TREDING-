// Central API client. Token is held in memory + localStorage (demo convenience).
// Backend enforces all authorization; the client never grants access itself.
// VITE_API_BASE lets native/desktop shells target a deployed backend; defaults to same-origin /api.
const API_BASE = (import.meta as any).env?.VITE_API_BASE || "";
const BASE = `${API_BASE}/api`;

let token: string | null = localStorage.getItem("alpha_token");
export function setToken(t: string | null) {
  token = t;
  if (t) localStorage.setItem("alpha_token", t);
  else localStorage.removeItem("alpha_token");
}
export function getToken() { return token; }

export async function api<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(opts.headers as any) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    if (res.status === 401) { setToken(null); }
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export function wsUrl(): string {
  if (API_BASE) {
    const u = new URL(API_BASE);
    u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
    u.pathname = "/ws";
    return u.toString();
  }
  const proto = location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${location.host}/ws`;
}