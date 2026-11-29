import { create } from "zustand";
import type { UserPublic } from "@alpha/shared";
import { api, setToken } from "../lib/api";

interface AuthState {
  user: UserPublic | null;
  loading: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: true,
  init: async () => {
    try {
      const u = await api<UserPublic>("/auth/me");
      set({ user: u, loading: false });
    } catch {
      set({ user: null, loading: false });
    }
  },
  login: async (email, password) => {
    const r = await api<{ user: UserPublic; accessToken: string }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    setToken(r.accessToken);
    set({ user: r.user });
  },
  register: async (email, username, password) => {
    const r = await api<{ user: UserPublic; accessToken: string }>("/auth/register", { method: "POST", body: JSON.stringify({ email, username, password }) });
    setToken(r.accessToken);
    set({ user: r.user });
  },
  logout: async () => {
    try { await api("/auth/logout", { method: "POST" }); } catch {}
    setToken(null);
    set({ user: null });
  },
  refresh: async () => {
    try { const u = await api<UserPublic>("/auth/me"); set({ user: u }); } catch {}
  },
}));

export function isProPlan(plan?: string): boolean {
  return plan === "PRO_ACTIVE" || plan === "TRIAL";
}