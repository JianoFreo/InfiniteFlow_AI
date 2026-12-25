import { formatSeconds, PLAN_LABEL } from "../../interface/Usage";
import { cn, formatBytes, formatNumber } from "../../lib/utils";
import { ErrorNote, PageHeader, Panel, secondary, small, Table, Tag } from "../components/ui";
import VideoTable from "../components/VideoTable";
import { askToBlockGuest, guestName, unblockGuest } from "../guest";
import type { MonitorData, TopUser } from "../types";
import { useAdminAction } from "../useAdminAction";
import { useAdminData } from "../useAdminData";

const REFRESH_MS = 10_000;
const SERVICES = [
  ["bff", "Website and API"],
  ["jobService", "Accounts and video processing"],
  ["mediaService", "Uploads and downloads"],
] as const;

/** What is happening right now. Refreshes by itself while the tab is open. */
const Monitor = () => {
  const { data, error, loading, reload } = useAdminData<MonitorData>("/monitor", REFRESH_MS);
  const action = useAdminAction(reload);
  const activity = data?.activity;
  const disk = activity?.disk;
  const free = disk ? disk.freeBytes / disk.totalBytes : 1;
  const problem = action.failed ?? error;

  const guestButton = ({ guestKey, banned }: TopUser) => {
    if (!guestKey) return null;
    const click = () => {
      const change = banned ? unblockGuest(guestKey) : askToBlockGuest(guestKey);
      if (change) void action.run(change);
    };
    return (
      <button className={cn(secondary, small)} disabled={action.busy} onClick={click}>
        {banned ? "Unblock guest" : "Block guest"}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Monitor" loading={loading} onReload={() => void reload()} />
      {problem && <ErrorNote>{problem}</ErrorNote>}
      {!data && !error && <p className="text-sm text-ink-dim">Loading…</p>}
      {data && (
        <>
          <Panel title="Server" note="Refreshes every 10 seconds">
            <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              {SERVICES.map(([key, label]) => (
                <div key={key} className="flex justify-between gap-4">
                  <dt className="text-ink-dim">{label}</dt>
                  <dd className={cn("shrink-0 font-medium", data.services[key] === "UP" ? "text-ok" : "text-bad")}>
                    {data.services[key] === "UP" ? "Working" : "Down"}
                  </dd>
                </div>
              ))}
              <div className="flex justify-between gap-4">
                <dt className="text-ink-dim">Free disk space</dt>
                <dd className={cn("shrink-0 font-medium tabular-nums", free < 0.1 ? "text-bad" : free < 0.2 && "text-warn")}>
                  {disk ? `${formatBytes(disk.freeBytes)} of ${formatBytes(disk.totalBytes)}` : "Unknown"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-dim">People with the app open</dt>
                <dd className="font-medium tabular-nums">{formatNumber(data.liveScreens)}</dd>
              </div>
            </dl>
          </Panel>
          {!activity && <ErrorNote>Accounts and video processing is not answering, so there is nothing more to show.</ErrorNote>}
        </>
      )}
      {activity && (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">Running now ({activity.running.length})</h2>
            {activity.running.length ? (
              <VideoTable videos={activity.running} action={action} />
            ) : (
              <p className="text-sm text-ink-dim">No videos are running.</p>
            )}
          </section>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">Most used, last 24 hours</h2>
            {activity.top.length ? (
              <Table head={["Account", "Plan", "Used", "Videos", "Actions"]}>
                {activity.top.map((user) => (
                  <tr key={user.userId ?? user.guestKey ?? "old-guests"}>
                    <td className="max-w-72 truncate px-4 py-3 font-medium" title={user.email ?? undefined}>
                      {user.email ?? (user.userId ? `Account ${user.userId}` : guestName(user.guestKey))}
                      {user.banned && <Tag>{user.userId ? "Banned" : "Blocked"}</Tag>}
                    </td>
                    <td className="px-4 py-3 text-ink-dim">{PLAN_LABEL[user.plan]}</td>
                    <td className={cn("whitespace-nowrap px-4 py-3 tabular-nums", user.usedSeconds >= user.limitSeconds && "text-warn")}>
                      {formatSeconds(user.usedSeconds)} of {formatSeconds(user.limitSeconds)}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{formatNumber(user.videos)}</td>
                    <td className="px-4 py-3">{guestButton(user)}</td>
                  </tr>
                ))}
              </Table>
            ) : (
              <p className="text-sm text-ink-dim">Nobody made a video in the last 24 hours.</p>
            )}
          </section>
          <Panel title="Admin log" note="The last 100 bans, limits, switches and cancelled videos. Payments are on their own page.">
            {activity.log.length ? (
              <ul className="max-h-96 divide-y divide-line overflow-y-auto text-sm">
                {activity.log.map((entry) => (
                  <li key={entry.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:justify-between sm:gap-6">
                    <span className="min-w-0 break-words">{entry.text}</span>
                    <time className="shrink-0 text-xs text-ink-dim" dateTime={entry.createdAt}>
                      {new Date(entry.createdAt).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-dim">Nothing yet.</p>
            )}
          </Panel>
        </>
      )}
    </div>
  );
};

export default Monitor;
