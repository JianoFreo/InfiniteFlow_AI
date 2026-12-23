import "./index.css";
import { lazy, Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { FramesDemo, Hero, Marquee, Steps } from "./components/Landing/Landing";
import Reveal from "./components/Landing/Reveal";
import { ENV } from "./config/env.config";

// three.js lives in the StatueStage chunk, loaded after first paint
const DitherField = lazy(() => import("./components/Dither/DitherField"));
const StatueStage = lazy(() => import("./components/Dither/StatueStage"));

const STATUE_MODELS = ["/models/statue.glb", "/models/statue-waterson.glb", "/models/statue-dancer.glb"];

const OpenApp = ({ label }: { label: string }) => (
  <a
    href={ENV.APP_URL}
    className="mt-8 inline-flex items-center gap-3 bg-ink px-6 py-3.5 font-mono text-xs font-medium uppercase tracking-widest text-canvas transition-transform hover:translate-x-1"
  >
    {label} <ArrowRight className="size-4" />
  </a>
);

/** The display page: it only looks great and sends people to the real app. No nav, no sidebar. */
const App = () => (
  <div className="relative min-h-full">
    <Suspense fallback={null}>
      <DitherField />
      <StatueStage modelUrls={STATUE_MODELS} />
    </Suspense>

    {/* contrast scrim between the statue and the copy */}
    <div aria-hidden className="text-scrim pointer-events-none fixed inset-0 z-2" />

    <main className="relative z-10 readable">
      <Hero />
      <Marquee />

      <section id="upload" className="mx-auto max-w-6xl px-4 pb-24 pt-20 sm:px-6">
        <Reveal as="h2" className="mb-6 font-display text-6xl uppercase leading-none sm:text-8xl">
          Drop a video.
          <br />
          <span className="text-transparent [-webkit-text-stroke:1.5px_var(--color-ink)]">Let it flow.</span>
        </Reveal>
        <Reveal delay={100}>
          <p className="max-w-md text-base leading-relaxed text-ink-dim">
            Pick a clip and a smoothness factor in the app. We do the rest, chunk by chunk.
          </p>
          <OpenApp label="Open the app" />
        </Reveal>
      </section>

      <FramesDemo />
      <Marquee reverse />
      <Steps />

    </main>
  </div>
);

export default App;
