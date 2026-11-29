import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./store/auth";
import { useChart } from "./store/chart";
import TopNav from "./components/TopNav";
import LoginPage from "./pages/Login";
import RegisterPage from "./pages/Register";
import ChartPage from "./pages/Chart";
import AdminPage from "./pages/Admin";
import BillingPage from "./pages/Billing";
import { isProPlan } from "./store/auth";

function Protected({ children, admin = false, pro = false }: { children: JSX.Element; admin?: boolean; pro?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex h-screen items-center justify-center text-slate-400">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== "SUPER_ADMIN") return <Navigate to="/" replace />;
  if (pro && !isProPlan(user.plan)) return <Navigate to="/billing" replace />;
  return children;
}

export default function App() {
  const init = useAuth((s) => s.init);
  const theme = useChart((s) => s.theme);
  useEffect(() => { init(); }, [init]);
  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <div className="flex h-screen flex-col">
      <TopNav />
      <div className="min-h-0 flex-1">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<Protected><ChartPage /></Protected>} />
          <Route path="/billing" element={<Protected><BillingPage /></Protected>} />
          <Route path="/admin" element={<Protected admin><AdminPage /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}