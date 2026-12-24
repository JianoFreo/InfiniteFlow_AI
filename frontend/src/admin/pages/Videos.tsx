import StatusBadge from "../../components/StatusBadge";
import { formatDuration, timeAgo } from "../../lib/utils";
import { ErrorNote, PageHeader, Table } from "../components/ui";
import type { AdminVideo } from "../types";
import { useAdminData } from "../useAdminData";

/** What the server is working on, and why videos failed. The videos themselves stay private. */
const Videos = () => {
  const { data, error, loading, reload } = useAdminData<{ videos: AdminVideo[] }>("/videos");
  return (
    <div className="space-y-6">
      <PageHeader title="Videos" loading={loading} onReload={() => void reload()} />
      {error && <ErrorNote>{error}</ErrorNote>}
      {!data && !error && <p className="text-sm text-ink-dim">Loading…</p>}
      {data?.videos.length === 0 && <p className="text-sm text-ink-dim">No videos yet.</p>}
      {data && data.videos.length > 0 && (
        <>
          <Table head={["File", "Account", "Length", "Factor", "Status", "Started"]}>
            {data.videos.map((video) => (
              <tr key={video.id}>
                <td className="max-w-60 truncate px-4 py-3 font-medium" title={video.fileName ?? undefined}>
                  {video.fileName ?? "-"}
                </td>
                <td className="max-w-56 truncate px-4 py-3 text-ink-dim">{video.email ?? "Guest"}</td>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatDuration(video.durationMs)}</td>
                <td className="px-4 py-3 tabular-nums">{video.factor}x</td>
                <td className="max-w-72 px-4 py-3">
                  <StatusBadge status={video.status} />
                  {video.status === "processing" && <span className="ml-2 tabular-nums text-ink-dim">{video.progress ?? 0}%</span>}
                  {video.errorMessage && <span className="mt-1 block text-xs text-ink-dim">{video.errorMessage}</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-dim">{timeAgo(video.createdAt)}</td>
              </tr>
            ))}
          </Table>
          <p className="text-xs text-ink-dim">The newest 100 videos.</p>
        </>
      )}
    </div>
  );
};

export default Videos;
