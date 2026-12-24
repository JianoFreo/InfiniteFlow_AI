import type { ReactNode } from "react";
import { formatPesos } from "../../interface/ProRequest";
import { cn, formatNumber } from "../../lib/utils";
import DayChart from "../components/DayChart";
import { ErrorNote, PageHeader, Panel } from "../components/ui";
import type { AdminPageName } from "../AdminApp";
import type { Day, Overview } from "../types";
import type { useAdminData } from "../useAdminData";

const sum = (days: Day[], key: "videos" | "failed" | "signups" | "revenue") => days.reduce((total, day) => total + day[key], 0);

interface TileProps {
  label: string;
  value: ReactNode;
  note: string;
  alert?: boolean;
  onClick: () => void;
}

const Tile = ({ label, value, note, alert, onClick }: TileProps) => (
  <button className="min-w-0 bg-canvas p-4 text-left hover:bg-panel-2 sm:p-5" onClick={onClick}>
    <span className="block text-sm text-ink-dim">{label}</span>
    <span className="mt-2 block truncate text-2xl font-semibold tabular-nums sm:text-3xl">{value}</span>
    <span className={cn("mt-1 block text-xs", alert ? "font-medium text-warn" : "text-ink-dim")}>{note}</span>
  </button>
);

const Dashboard = ({ overview, onOpen }: { overview: ReturnType<typeof useAdminData<Overview>>; onOpen: (page: AdminPageName) => void }) => {
  const { data, error, loading, reload } = overview;
  const days = data?.days ?? [];
  const week = days.slice(-7);
  const today = days.at(-1);

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" loading={loading} onReload={() => void reload()} />
      {error && <ErrorNote>{error}</ErrorNote>}
      {!data && !error && <p className="text-sm text-ink-dim">Loading…</p>}
      {data && today && (
        <>
          <div className="grid grid-cols-2 gap-px border border-line bg-line xl:grid-cols-4">
            <Tile
              label="Payments to check"
              value={formatNumber(data.pendingPayments)}
              note={data.pendingPayments ? "Waiting for you" : "All done"}
              alert={data.pendingPayments > 0}
              onClick={() => onOpen("payments")}
            />
            <Tile label="Income, last 30 days" value={formatPesos(sum(days, "revenue"))} note="Approved payments" onClick={() => onOpen("payments")} />
            <Tile
              label="Users"
              value={formatNumber(data.users)}
              note={`${formatNumber(data.proUsers)} on Pro, ${formatNumber(sum(week, "signups"))} new this week`}
              onClick={() => onOpen("users")}
            />
            <Tile
              label="Videos today"
              value={formatNumber(today.videos)}
              note={`${formatNumber(data.processing)} processing now, ${formatNumber(sum(week, "failed"))} failed this week`}
              onClick={() => onOpen("videos")}
            />
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <Panel title="Income per day" note="Counted on the day you approved the payment">
              <DayChart label="Income" days={days.map((day) => ({ date: day.date, value: day.revenue }))} format={formatPesos} minTop={100_000} />
            </Panel>
            <Panel title="Videos per day" note="Guests included">
              <DayChart label="Videos" days={days.map((day) => ({ date: day.date, value: day.videos }))} format={formatNumber} minTop={4} />
            </Panel>
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;
