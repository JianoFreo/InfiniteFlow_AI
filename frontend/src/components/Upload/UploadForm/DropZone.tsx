import { Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn, formatBytes, formatDuration } from "../../../lib/utils";

interface DropZoneProps {
  file: File | null;
  disabled: boolean;
  onFile: (file: File | null) => void;
  /** The longest clip the current plan accepts, shown in the hint. */
  maxClipLabel?: string;
  /** Reports the clip length once the browser has read it, so the form can check it against the plan. */
  onDuration?: (durationMs: number | null) => void;
}

const DropZone = ({ file, disabled, onFile, maxClipLabel, onDuration }: DropZoneProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ durationMs: number; width: number; height: number } | null>(null);

  useEffect(() => {
    onDuration?.(null);
    if (!file) {
      setPreview(null);
      setMeta(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (files: FileList | null) => {
    const picked = files?.[0];
    if (picked) onFile(picked);
  };

  if (file && preview) {
    return (
      <div className="overflow-hidden rounded-xl border border-line bg-canvas">
        <video
          src={preview}
          className="aspect-video w-full bg-black object-contain"
          muted
          controls
          playsInline
          onLoadedMetadata={(event) => {
            const video = event.currentTarget;
            setMeta({ durationMs: video.duration * 1000, width: video.videoWidth, height: video.videoHeight });
            if (Number.isFinite(video.duration)) onDuration?.(video.duration * 1000);
          }}
        />
        <div className="flex items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <p className="text-xs text-ink-faint">
              {formatBytes(file.size)}
              {meta && ` · ${meta.width}×${meta.height} · ${formatDuration(meta.durationMs)}`}
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg p-1.5 text-ink-dim hover:bg-panel-2 hover:text-ink disabled:opacity-40"
            onClick={() => onFile(null)}
            disabled={disabled}
            aria-label="Remove file"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => inputRef.current?.click()}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled) pick(event.dataTransfer.files);
      }}
      className={cn(
        "flex w-full flex-col items-center justify-center gap-2 rounded-xl border px-6 py-12 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        dragging ? "border-ink-dim bg-panel-2" : "border-line-strong enabled:hover:bg-panel-2/60",
      )}
    >
      <Upload className="size-5 text-ink-faint" strokeWidth={1.75} />
      <div>
        <p className="text-sm font-medium">Drop a video here, or click to browse</p>
        <p className="mt-1 text-xs text-ink-faint">MP4, MOV, MKV, WebM · {maxClipLabel ? `clips up to ${maxClipLabel} on your plan` : "up to 4 GB"}</p>
      </div>
      <input
        ref={inputRef}
        type="file"
        disabled={disabled}
        accept="video/*"
        className="hidden"
        onChange={(event) => {
          pick(event.target.files);
          event.target.value = "";
        }}
      />
    </button>
  );
};

export default DropZone;
