"use client";

import { DATA, HOURS } from "@/data/experiment";
import { setDay, useAppState } from "@/lib/store";

/** Horizontal 0 → 120 h timeline. Shares the one global selected-day state. */
export default function Timeline({ onPick, showObservation = true }: { onPick?: (day: number) => void; showObservation?: boolean }) {
  const { day } = useAppState();
  return (
    <div>
      <ol className="relative grid min-w-0 grid-cols-6 gap-1" aria-label="Five-day experiment timeline">
        <div className="absolute left-[8.33%] right-[8.33%] top-[22px] h-[6px] border-y-2 border-ink bg-cream" aria-hidden />
        <div
          className="absolute left-[8.33%] top-[22px] h-[6px] border-y-2 border-ink bg-signal"
          style={{ width: `${(day / 5) * 83.33}%`, transition: "width 0.3s steps(6)" }}
          aria-hidden
        />
        {HOURS.map((h, i) => {
          const active = i === day;
          const past = i < day;
          return (
            <li key={h} className="relative z-10 flex min-w-0 flex-col items-center">
              <button
                onClick={() => {
                  setDay(i);
                  onPick?.(i);
                }}
                aria-pressed={active}
                aria-label={`Day ${i}, ${h} hours`}
                className={`pixel-text flex h-[50px] w-full min-w-0 max-w-[50px] items-center justify-center border-[3px] border-ink text-[1.7rem] transition-transform hover:-translate-y-1 ${
                  active ? "scale-110 bg-signal shadow-[3px_3px_0_#101828]" : past ? "bg-turmeric" : "bg-white"
                }`}
              >
                {i}
              </button>
              <span className={`mt-2 text-[15px] ${active ? "font-extrabold" : "font-semibold text-graphite"}`}>{h} h</span>
            </li>
          );
        })}
      </ol>
      {showObservation && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2" aria-live="polite">
          <p className="border-l-[6px] border-leaf bg-white/70 px-3 py-2 text-[15px]">
            <strong className="block text-[13px] uppercase tracking-wide text-graphite">Prototype · {HOURS[day]} h</strong>
            {DATA.prototype.observations[day]}
          </p>
          <p className="border-l-[6px] border-signal bg-white/70 px-3 py-2 text-[15px]">
            <strong className="block text-[13px] uppercase tracking-wide text-graphite">Sealed control · {HOURS[day]} h</strong>
            {DATA.control.observations[day]}
          </p>
        </div>
      )}
    </div>
  );
}
