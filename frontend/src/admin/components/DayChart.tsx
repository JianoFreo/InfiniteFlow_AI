import { useState } from "react";

interface DayChartProps {
  /** What the numbers are, for the hidden table: "Videos". */
  label: string;
  days: { date: string; value: number }[];
  format: (value: number) => string;
  /** The top of the axis when every value is lower, so one video doesn't fill the chart. */
  minTop: number;
}

const dayName = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** The next 1, 2, 5 or 10 x 10^n that divides well in two. */
const niceTop = (value: number) => {
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 10].map((step) => step * power).find((top) => top >= value) ?? value;
};

/** One column per day. Point at a day, or tab to the chart and use the arrow keys, to read it. */
const DayChart = ({ label, days, format, minTop }: DayChartProps) => {
  const [active, setActive] = useState<number | null>(null);
  const top = niceTop(Math.max(minTop, ...days.map((day) => day.value)));
  const shown = active == null ? null : days[active];

  if (days.every((day) => day.value === 0)) {
    return <p className="grid h-48 place-items-center text-sm text-ink-dim">Nothing in the last {days.length} days.</p>;
  }

  return (
    <div className="flex gap-3">
      <div className="flex h-40 flex-col justify-between text-right text-xs leading-none tabular-nums text-ink-dim" aria-hidden>
        {[top, top / 2, 0].map((tick) => (
          <span key={tick}>{format(tick)}</span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div
          className="relative h-40 outline-offset-4 focus-visible:outline-2 focus-visible:outline-flow"
          tabIndex={0}
          role="group"
          aria-label={`${label} per day. Use the arrow keys to read each day.`}
          onMouseLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={(event) => {
            const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
            if (!step) return;
            event.preventDefault();
            setActive((now) => Math.min(days.length - 1, Math.max(0, (now ?? days.length - (step > 0 ? 1 : 0)) + (now == null && step > 0 ? 0 : step))));
          }}
        >
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
            <span className="border-t border-line" />
            <span className="border-t border-line" />
            <span className="border-t border-line-strong" />
          </div>
          <div className="absolute inset-0 flex items-end gap-0.5">
            {days.map((day, index) => (
              <div key={day.date} className="flex h-full min-w-0 flex-1 items-end" onMouseEnter={() => setActive(index)}>
                <div
                  className="w-full bg-flow transition-opacity"
                  style={{
                    height: day.value > 0 ? `max(${(day.value / top) * 100}%, 2px)` : 0,
                    opacity: active == null || active === index ? 1 : 0.4,
                  }}
                />
              </div>
            ))}
          </div>
          {shown && active != null && (
            <div
              role="status"
              className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap border border-line-strong bg-canvas px-3 py-2 text-xs"
              style={{ left: `clamp(48px, ${((active + 0.5) / days.length) * 100}%, calc(100% - 48px))` }}
            >
              <p className="text-ink-dim">{dayName(shown.date)}</p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums">{format(shown.value)}</p>
            </div>
          )}
        </div>
        <div className="mt-2 flex justify-between text-xs text-ink-dim" aria-hidden>
          <span>{dayName(days[0]!.date)}</span>
          <span>{dayName(days[Math.floor(days.length / 2)]!.date)}</span>
          <span>Today</span>
        </div>
      </div>
      <table className="sr-only">
        <caption>{label} per day</caption>
        <tbody>
          {days.map((day) => (
            <tr key={day.date}>
              <th scope="row">{dayName(day.date)}</th>
              <td>{format(day.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default DayChart;
