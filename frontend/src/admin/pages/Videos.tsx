import { ErrorNote, PageHeader } from "../components/ui";
import VideoTable from "../components/VideoTable";
import type { AdminVideo } from "../types";
import { useAdminAction } from "../useAdminAction";
import { useAdminData } from "../useAdminData";

/** What the server is working on, and why videos failed. */
const Videos = () => {
  const { data, error, loading, reload } = useAdminData<{ videos: AdminVideo[] }>("/videos");
  const action = useAdminAction(reload);
  const problem = action.failed ?? error;
  return (
    <div className="space-y-6">
      <PageHeader title="Videos" loading={loading} onReload={() => void reload()} />
      {problem && <ErrorNote>{problem}</ErrorNote>}
      {!data && !error && <p className="text-sm text-ink-dim">Loading…</p>}
      {data?.videos.length === 0 && <p className="text-sm text-ink-dim">No videos yet.</p>}
      {data && data.videos.length > 0 && (
        <>
          <VideoTable videos={data.videos} action={action} />
          <p className="text-xs text-ink-dim">The newest 100 videos.</p>
        </>
      )}
    </div>
  );
};

export default Videos;
