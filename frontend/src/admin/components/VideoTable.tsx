import StatusBadge from "../../components/StatusBadge";
import { isActive } from "../../interface/Job";
import { cn, formatDuration, timeAgo } from "../../lib/utils";
import { adminApi } from "../adminApi";
import { askToBlockGuest, guestName, unblockGuest } from "../guest";
import type { AdminVideo } from "../types";
import type { useAdminAction } from "../useAdminAction";
import { danger, secondary, small, Table, Tag } from "./ui";

/** Who sent what and how it is going, with the buttons to stop it. The videos themselves stay private. */
const VideoTable = ({ videos, action }: { videos: AdminVideo[]; action: ReturnType<typeof useAdminAction> }) => {
  const { busy, run } = action;

  const cancel = (video: AdminVideo) => {
    if (!window.confirm(`Cancel "${video.fileName ?? `video #${video.id}`}"? The owner sees "Cancelled by the admin". This can't be undone.`)) return;
    void run(() => adminApi.post(`/videos/${video.id}/cancel`));
  };
  const block = (guestKey: string) => {
    const change = askToBlockGuest(guestKey);
    if (change) void run(change);
  };

  return (
    <Table head={["File", "Account", "Length", "Factor", "Status", "Started", "Actions"]}>
      {videos.map((video) => (
        <tr key={video.id}>
          <td className="max-w-60 truncate px-4 py-3 font-medium" title={video.fileName ?? undefined}>
            {video.fileName ?? "-"}
          </td>
          <td className="max-w-56 truncate px-4 py-3 text-ink-dim" title={video.email ?? undefined}>
            {video.email ?? guestName(video.guestKey)}
            {video.banned && <Tag>{video.email ? "Banned" : "Blocked"}</Tag>}
          </td>
          <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatDuration(video.durationMs)}</td>
          <td className="px-4 py-3 tabular-nums">{video.factor}x</td>
          <td className="max-w-72 px-4 py-3">
            <StatusBadge status={video.status} />
            {video.status === "processing" && <span className="ml-2 tabular-nums text-ink-dim">{video.progress ?? 0}%</span>}
            {video.errorMessage && <span className="mt-1 block text-xs text-ink-dim">{video.errorMessage}</span>}
          </td>
          <td className="whitespace-nowrap px-4 py-3 text-ink-dim">{timeAgo(video.createdAt)}</td>
          <td className="px-4 py-3">
            <span className="flex gap-2">
              {isActive(video) && (
                <button className={cn(danger, small)} disabled={busy} onClick={() => cancel(video)}>
                  Cancel video
                </button>
              )}
              {video.guestKey &&
                (video.banned ? (
                  <button className={cn(secondary, small)} disabled={busy} onClick={() => void run(unblockGuest(video.guestKey!))}>
                    Unblock guest
                  </button>
                ) : (
                  <button className={cn(secondary, small)} disabled={busy} onClick={() => block(video.guestKey!)}>
                    Block guest
                  </button>
                ))}
            </span>
          </td>
        </tr>
      ))}
    </Table>
  );
};

export default VideoTable;
