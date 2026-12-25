import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export const button = "rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60";
export const primary = cn(button, "bg-flow text-canvas hover:bg-flow-strong");
export const secondary = cn(button, "border border-line-strong hover:bg-panel-2");
export const field =
  "w-full rounded-lg border border-line-strong bg-canvas px-3 py-2.5 text-sm outline-none placeholder:text-ink-faint focus:border-flow";

export const ErrorNote = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">
    {children}
  </p>
);

export const Panel = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="min-w-0 border border-line bg-panel">
    <div className="border-b border-line px-4 py-3 sm:px-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      {note && <p className="mt-0.5 text-xs text-ink-dim">{note}</p>}
    </div>
    <div className="p-4 sm:p-5">{children}</div>
  </section>
);

/** The title row of every page, with its reload button. */
export const PageHeader = ({ title, loading, onReload, children }: { title: string; loading: boolean; onReload: () => void; children?: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
    <div className="flex items-center gap-2">
      {children}
      <button className={cn(secondary, "inline-flex items-center gap-2")} onClick={onReload} disabled={loading}>
        <RefreshCw className={cn("size-4", loading && "motion-safe:animate-spin")} strokeWidth={1.75} />
        Refresh
      </button>
    </div>
  </div>
);

/** A table that scrolls sideways on a phone instead of squeezing. */
export const Table = ({ head, children }: { head: string[]; children: ReactNode }) => (
  <div className="overflow-x-auto border border-line bg-panel">
    <table className="w-full min-w-2xl text-left text-sm">
      <thead className="border-b border-line text-xs text-ink-dim">
        <tr>
          {head.map((label) => (
            <th key={label} scope="col" className="px-4 py-3 font-medium">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-line">{children}</tbody>
    </table>
  </div>
);

export const danger = cn(button, "border border-bad/40 text-bad hover:bg-bad/10");
/** The same buttons, small enough for a table row. */
export const small = "whitespace-nowrap px-3 py-1.5 text-xs";

/** On or off, with what it does next to it. */
export const Switch = ({ label, note, on, disabled, onChange }: { label: string; note?: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) => (
  <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-4 text-left disabled:opacity-60">
    <span className="min-w-0">
      <span className="block text-sm font-medium">{label}</span>
      {note && <span className="mt-0.5 block text-xs text-ink-dim">{note}</span>}
    </span>
    <span className="flex shrink-0 items-center gap-2">
      <span className={cn("text-xs font-medium", on ? "text-ok" : "text-warn")}>{on ? "On" : "Off"}</span>
      <span aria-hidden className={cn("flex h-6 w-11 items-center border p-0.5", on ? "justify-end border-ok/60 bg-ok/15" : "justify-start border-line-strong bg-canvas")}>
        <span className={cn("size-4.5", on ? "bg-ok" : "bg-ink-dim")} />
      </span>
    </span>
  </button>
);

export const Tag = ({ children }: { children: ReactNode }) => (
  <span className="ml-2 inline-block border border-bad/40 px-1.5 text-xs font-medium text-bad">{children}</span>
);
