import { ArrowDown } from "lucide-react";
import { useRef, useState } from "react";
import { useScrollVar } from "./useScrollVar";
import GithubIcon from "./GithubIcon";
import Reveal from "./Reveal";

/** Tweenly's source repository. */
const REPO_URL = "https://github.com/JianoFreo/InfiniteFlow_AI";

const WORDS = ["IN-BETWEEN FRAMES", "OPTICAL FLOW", "24 → 240 FPS", "HAND-WRITTEN NUMPY", "NO PRETRAINED MODELS", "SMOOTH MOTION"];

export const Marquee = ({ reverse }: { reverse?: boolean }) => (
  <div className="relative z-10 overflow-hidden border-y border-line-strong bg-canvas/70 py-4">
    <div className={`marquee ${reverse ? "marquee-reverse" : ""}`}>
      {[0, 1].map((k) => (
        <div key={k} className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={k === 1}>
          {WORDS.map((w) => (
            <span key={w + k} className="font-display text-2xl uppercase tracking-tight text-ink sm:text-4xl">
              {w} <span className="text-ink-faint">✦</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  </div>
);

export const Hero = () => {
  const ref = useRef<HTMLElement>(null);
  useScrollVar(ref, "exit");

  return (
    <section ref={ref} className="relative flex min-h-[88vh] flex-col justify-center overflow-hidden px-5 pb-6 pt-8 sm:px-10">
      <div className="hero-copy relative z-10 max-w-4xl">
        <p className="mb-5 font-mono text-[11px] uppercase tracking-widest text-ink-dim">
          Video frame interpolation · 2× to 8×
        </p>
        {/* As wide as "Tween", so the old name fills the space beside the shorter "ly" */}
        <div className="relative w-fit">
          <h1 className="font-display text-[clamp(4.5rem,16vw,13rem)] uppercase leading-none tracking-tight" aria-label="Tweenly">
            Tween
            <br />
            <span className="text-transparent [-webkit-text-stroke:2px_var(--color-ink)]">ly</span>
          </h1>
          <p className="absolute bottom-[clamp(0.5rem,1.8vw,1.5rem)] right-0 text-right">
            <span className="block font-mono text-[11px] uppercase tracking-widest text-ink-dim">Formerly</span>{" "}
            <span className="mt-1 block whitespace-nowrap font-display text-[clamp(1.1rem,4vw,3.25rem)] uppercase leading-none tracking-tight text-ink">
              InfiniteFlow AI
            </span>
          </p>
        </div>
        <p className="mt-8 max-w-md text-base leading-relaxed text-ink-dim">
          Upload a video and get it back smoother. New in-between frames, computed by a hand-written optical-flow
          engine. No pretrained models.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <a
            href="#upload"
            className="inline-flex items-center gap-3 bg-ink px-6 py-3.5 font-mono text-xs font-medium uppercase tracking-widest text-canvas transition-transform hover:translate-x-1"
          >
            Upload a video <ArrowDown className="size-4" />
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-3 border border-ink px-6 py-3.5 font-mono text-xs font-medium uppercase tracking-widest text-ink transition-transform hover:translate-x-1"
          >
            <GithubIcon className="size-4" />
            View the code
          </a>
        </div>
      </div>
    </section>
  );
};

const GAPS = 9;

/** Scroll-driven explainer: as you scroll the interpolation factor climbs and more frames fill every gap. */
export const FramesDemo = () => {
  const ref = useRef<HTMLElement>(null);
  const [factor, setFactor] = useState(1);
  useScrollVar(ref, "sticky", (p) => setFactor(1 + Math.min(7, Math.floor(p * 8))));

  return (
    <section ref={ref} className="relative h-[320vh]">
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden px-5 sm:px-10">
        <p className="relative z-10 mb-3 font-mono text-[11px] uppercase tracking-widest text-ink-dim">
          01 / What happens to your video
        </p>
        <p className="relative z-10 font-display text-[clamp(6rem,22vw,18rem)] leading-none">
          {24 * factor}
          <span className="ml-3 text-[0.22em] text-ink-dim">
            FPS · {factor}×
          </span>
        </p>

        <div className="relative z-10 mt-10 flex items-end">
          {Array.from({ length: GAPS }, (_, g) => (
            <div key={g} className="flex flex-1 items-end">
              <div className="h-24 w-3 shrink-0 bg-ink sm:h-32 sm:w-5" title="Original frame" />
              <div className="flex flex-1 items-end justify-evenly">
                {Array.from({ length: factor - 1 }, (_, k) => (
                  <div key={k} className="dither-frame h-16 w-1.5 shrink-0 sm:h-24 sm:w-3" title="Generated frame" />
                ))}
              </div>
            </div>
          ))}
          <div className="h-24 w-3 shrink-0 bg-ink sm:h-32 sm:w-5" />
        </div>
        <div className="relative z-10 mt-4 flex gap-6 font-mono text-[10px] uppercase tracking-widest text-ink-dim">
          <span className="flex items-center gap-2">
            <i className="inline-block size-3 bg-ink" /> Your frames
          </span>
          <span className="flex items-center gap-2">
            <i className="dither-frame inline-block size-3" /> Generated by Tweenly
          </span>
        </div>
      </div>
    </section>
  );
};

const STEPS = [
  ["01", "Upload", "Your clip is streamed in and probed for fps, size and audio."],
  ["02", "Chunk", "It is cut into short chunks so many workers can chew in parallel."],
  ["03", "Flow", "Optical flow is estimated by hand-written NumPy, then new frames are warped into the gaps."],
  ["04", "Merge", "Chunks are stitched back without re-encoding, your audio returns."],
];

export const Steps = () => {
  const ref = useRef<HTMLElement>(null);
  useScrollVar(ref, "viewport");
  return (
    <section ref={ref} className="relative overflow-hidden px-5 pb-4 pt-32 sm:px-10">
      <div className="relative z-10 mx-auto max-w-6xl">
        <Reveal as="p" className="mb-10 font-mono text-[11px] uppercase tracking-widest text-ink-dim">
          02 / How it flows
        </Reveal>
        {STEPS.map(([n, title, text], i) => (
          <Reveal
            key={n}
            delay={i * 80}
            className="step grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-2 border-t border-line-strong py-8 sm:grid-cols-[7rem_1fr_1fr]"
          >
            <span className="font-mono text-sm text-ink-faint">{n}</span>
            <h3 className="step-title font-display text-5xl uppercase leading-none sm:text-7xl">{title}</h3>
            <p className="col-span-2 max-w-sm text-sm leading-relaxed text-ink-dim sm:col-span-1">{text}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
};
