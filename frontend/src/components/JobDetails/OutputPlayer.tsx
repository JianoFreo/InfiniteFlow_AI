import { Download } from "lucide-react";
import { useState } from "react";
import type { Job } from "../../interface/Job";
import { apiUrl } from "../../lib/axios";
import { withAuthQuery } from "../../lib/identity";
import { cn, formatBytes, formatFps } from "../../lib/utils";
import CompareVideos from "./CompareVideos";

const VIEWS = [
  [true, "Before and after"],
  [false, "Result only"],
] as const;

/** Plays the result, next to the original or alone, straight from the BFF; Range requests make seeking work. */
const OutputPlayer = ({ job }: { job: Job }) => {
  const [compare, setCompare] = useState(true);
  if (!job.output.downloadUrl) return null;
  const src = withAuthQuery(apiUrl(job.output.downloadUrl));

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-panel">
      {job.source.url && (
        <div className="flex border-b border-line" role="group" aria-label="View">
          {VIEWS.map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={compare === value}
              onClick={() => setCompare(value)}
              className={cn("px-4 py-2.5 text-sm", compare === value ? "bg-panel-2 font-medium text-ink" : "text-ink-dim hover:text-ink")}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {compare && job.source.url ? (
        <CompareVideos job={job} before={withAuthQuery(apiUrl(job.source.url))} after={src} />
      ) : (
        <video src={src} controls playsInline loop className="aspect-video w-full bg-black object-contain" />
      )}
      <div className="flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Result at {formatFps(job.output.fps)} fps</p>
          <p className="text-xs text-ink-faint">
            {formatBytes(job.output.sizeBytes)} · {job.source.hasAudio ? "original audio kept" : "no audio track"}
          </p>
        </div>
        <a
          href={`${src}&attachment=1`}
          className="flex items-center gap-2 rounded-lg bg-flow px-3.5 py-2 text-sm font-medium text-canvas hover:bg-flow-strong"
        >
          <Download className="size-4" strokeWidth={1.75} />
          Download
        </a>
      </div>
    </section>
  );
};

export default OutputPlayer;
