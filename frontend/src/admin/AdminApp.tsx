import { Activity, Film, Infinity as InfinityIcon, LayoutGrid, LogOut, Settings as SettingsIcon, SlidersHorizontal, Users as UsersIcon, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { cn } from "../lib/utils";
import { ADMIN_EXPIRED, getAdminToken, setAdminToken } from "./adminApi";
import AdminLogin from "./AdminLogin";
import Controls from "./pages/Controls";
import Dashboard from "./pages/Dashboard";
import Monitor from "./pages/Monitor";
import Payments from "./pages/Payments";
import Settings from "./pages/Settings";
import Users from "./pages/Users";
import Videos from "./pages/Videos";
import type { Overview } from "./types";
import { useAdminData } from "./useAdminData";

const NAV = [
  { page: "dashboard", label: "Dashboard", icon: LayoutGrid },
  { page: "monitor", label: "Monitor", icon: Activity },
  { page: "payments", label: "Payments", icon: Wallet },
  { page: "users", label: "Users", icon: UsersIcon },
  { page: "videos", label: "Videos", icon: Film },
  { page: "controls", label: "Controls", icon: SlidersHorizontal },
  { page: "settings", label: "Settings", icon: SettingsIcon },
] as const;

export type AdminPageName = (typeof NAV)[number]["page"];

const Shell = ({ onLogout }: { onLogout: () => void }) => {
  const [params, setParams] = useSearchParams();
  const page: AdminPageName = NAV.find((item) => item.page === params.get("page"))?.page ?? "dashboard";
  const open = (next: AdminPageName) => setParams({ page: next });
  // Loaded here, not in the dashboard, because the menu shows how many payments are waiting
  const overview = useAdminData<Overview>("/overview");
  const pending = overview.data?.pendingPayments ?? 0;

  return (
    <div className="min-h-full bg-canvas lg:flex">
      <aside className="border-b border-line lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-4 py-4 lg:px-5">
          <p className="flex items-center gap-2 font-semibold tracking-tight">
            <InfinityIcon className="size-5" strokeWidth={1.75} />
            Tweenly <span className="font-normal text-ink-dim">Admin</span>
          </p>
          <button className="p-1.5 text-ink-dim hover:text-ink lg:hidden" onClick={onLogout} aria-label="Log out">
            <LogOut className="size-5" strokeWidth={1.75} />
          </button>
        </div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col">
          {NAV.map(({ page: name, label, icon: Icon }) => (
            <button
              key={name}
              onClick={() => open(name)}
              aria-current={page === name ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-3 px-3 py-2.5 text-sm font-medium",
                page === name ? "bg-panel-2 text-ink" : "text-ink-dim hover:bg-panel-2 hover:text-ink",
              )}
            >
              <Icon className="hidden size-4 sm:block" strokeWidth={1.75} />
              {label}
              {name === "payments" && pending > 0 && (
                <span className="bg-warn px-1.5 text-xs font-semibold tabular-nums text-canvas lg:ml-auto" aria-label={`${pending} waiting`}>
                  {pending}
                </span>
              )}
            </button>
          ))}
        </nav>
        <button className="hidden items-center gap-3 border-t border-line px-6 py-4 text-sm text-ink-dim hover:text-ink lg:flex" onClick={onLogout}>
          <LogOut className="size-4" strokeWidth={1.75} />
          Log out
        </button>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        {page === "dashboard" && <Dashboard overview={overview} onOpen={open} />}
        {page === "payments" && <Payments onDecided={() => void overview.reload()} />}
        {page === "users" && <Users />}
        {page === "videos" && <Videos />}
        {page === "monitor" && <Monitor />}
        {page === "controls" && <Controls />}
        {page === "settings" && <Settings />}
      </main>
    </div>
  );
};

/** /admin: its own login and its own screens. Nothing here uses the app's user session. */
const AdminApp = () => {
  const [loggedIn, setLoggedIn] = useState(() => getAdminToken() != null);

  useEffect(() => {
    document.title = "Tweenly admin";
    const onExpired = () => setLoggedIn(false);
    window.addEventListener(ADMIN_EXPIRED, onExpired);
    return () => window.removeEventListener(ADMIN_EXPIRED, onExpired);
  }, []);

  if (!loggedIn) return <AdminLogin onLogin={() => setLoggedIn(true)} />;
  return (
    <Shell
      onLogout={() => {
        setAdminToken(null);
        setLoggedIn(false);
      }}
    />
  );
};

export default AdminApp;
