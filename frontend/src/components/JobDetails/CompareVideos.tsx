import { Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Job } from "../../interface/Job";
import { cn, formatFps } from "../../lib/utils";

const SPEEDS = [1, 0.5, 0.25];
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

interface CompareVideosProps {
  job: Job;
  before: string;
  after: string;
}

/**
 * The original and the result next to each other, playing the same moment. The result leads (and has the sound);
 * the original follows it, with a slightly different speed for small gaps because a jump would look like a stutter.
 */
const CompareVideos = ({ job, before, after }: CompareVideosProps) => {
  const box = useRef<HTMLDivElement>(null);
  const original = useRef<HTMLVideoElement>(null);
  const result = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(job.source.durationMs / 1000);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const [failed, setFailed] = useState({ before: false, after: false });

  useEffect(() => {
    if (result.current) result.current.playbackRate = speed;
    if (original.current) original.current.playbackRate = speed;
  }, [speed]);

  // Keep the original at the same moment, also while the result is still loading
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const follow = () => {
      const lead = result.current;
      const other = original.current;
      if (lead) setTime(lead.currentTime);
      if (lead && other && !other.error && other.readyState >= HTMLMediaElement.HAVE_METADATA) {
        const gap = lead.currentTime - other.currentTime;
        const loading = lead.readyState < HTMLMediaElement.HAVE_FUTURE_DATA;
        if (loading || other.ended) {
          if (!other.paused) other.pause();
        } else if (other.paused && lead.currentTime < other.duration) {
          void other.play().catch(() => undefined);
        }
        if (Math.abs(gap) > 0.3 && !other.seeking && lead.currentTime < other.duration) other.currentTime = lead.currentTime;
        const rate = Math.abs(gap) > 0.03 ? speed * (gap > 0 ? 1.1 : 0.9) : speed;
        if (other.playbackRate !== rate) other.playbackRate = rate;
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed]);

  const seek = (seconds: number) => {
    for (const video of [result.current, original.current]) if (video) video.currentTime = seconds;
    setTime(seconds);
  };
  const toggle = () => {
    const lead = result.current;
    if (!lead) return;
    if (lead.paused) void lead.play().catch(() => undefined);
    else lead.pause();
  };
  const stop = () => {
    setPlaying(false);
    original.current?.pause();
    if (result.current && original.current) original.current.currentTime = result.current.currentTime;
  };
  const restart = () => {
    seek(0);
    void result.current?.play().catch(() => undefined);
  };
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void box.current?.requestFullscreen?.().catch(() => undefined);
  };

  const pane = "relative grid min-h-0 min-w-0 flex-1 place-items-center bg-black";
  const video = "size-full max-h-[70vh] object-contain";
  const ratio = { aspectRatio: `${job.source.width || 16} / ${job.source.height || 9}` };
  const label = (text: string, fps: number) => (
    <span className="absolute left-2 top-2 bg-black/75 px-2 py-1 text-xs text-white">
      <span className="font-semibold">{text}</span> {formatFps(fps)} fps
    </span>
  );
  const problem = (text: string) => <p className="absolute inset-0 grid place-items-center bg-black p-6 text-center text-sm text-white/80">{text}</p>;
  const icon = "p-2 text-ink-dim hover:text-ink";

  return (
    <div ref={box} className="flex flex-col bg-canvas">
      <div className="flex min-h-0 flex-1 flex-col gap-px bg-line sm:flex-row" onClick={toggle}>
        <div className={pane}>
          <video
            ref={original}
            src={before}
            muted
            playsInline
            preload="auto"
            className={video}
            style={ratio}
            onError={() => setFailed((now) => ({ ...now, before: true }))}
          />
          {failed.before && problem("This browser can't play the original file. The result still works.")}
          {label("Before", job.source.fps)}
        </div>
        <div className={pane}>
          <video
            ref={result}
            src={after}
            muted={muted}
            playsInline
            preload="auto"
            className={video}
            style={ratio}
            onLoadedMetadata={(event) => {
              event.currentTarget.playbackRate = speed;
              if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration);
            }}
            onPlay={() => setPlaying(true)}
            onPause={stop}
            onEnded={restart}
            onError={() => setFailed((now) => ({ ...now, after: true }))}
          />
          {failed.after && problem("The result could not be loaded. Reload the page to try again.")}
          {label("After", job.output.fps)}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-3 py-2">
        <button type="button" className={icon} onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
          {playing ? <Pause className="size-5" strokeWidth={1.75} /> : <Play className="size-5" strokeWidth={1.75} />}
        </button>
        <input
          type="range"
          className="h-1 min-w-32 flex-1 accent-flow"
          min={0}
          max={duration || 1}
          step={0.01}
          value={Math.min(time, duration || 1)}
          onChange={(event) => seek(Number(event.target.value))}
          aria-label="Position"
          aria-valuetext={`${clock(time)} of ${clock(duration)}`}
        />
        <span className="text-xs tabular-nums text-ink-dim">
          {clock(time)} / {clock(duration)}
        </span>
        <div className="flex" role="group" aria-label="Speed">
          {SPEEDS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={speed === value}
              onClick={() => setSpeed(value)}
              className={cn("px-2 py-1.5 text-xs tabular-nums", speed === value ? "bg-panel-2 font-medium text-ink" : "text-ink-dim hover:text-ink")}
            >
              {value}×
            </button>
          ))}
        </div>
        {job.source.hasAudio && (
          <button type="button" className={icon} onClick={() => setMuted(!muted)} aria-label={muted ? "Turn sound on" : "Turn sound off"}>
            {muted ? <VolumeX className="size-5" strokeWidth={1.75} /> : <Volume2 className="size-5" strokeWidth={1.75} />}
          </button>
        )}
        <button type="button" className={icon} onClick={fullscreen} aria-label="Full screen">
          <Maximize className="size-5" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
};

export default CompareVideos;
