"use client";

import { useState } from "react";
import { shortDay, type MyStats } from "@/lib/myStats";

/** Push-ups per day for the last 30 days. Tap or point at a day to read it. */
export default function DailyBars({ days }: { days: MyStats["days"] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const max = Math.max(...days.map((d) => d.reps), 1);
  const shown = days[picked ?? days.length - 1];

  return (
    <div>
      <p className="text-sm text-muted" aria-live="polite">
        {picked === null || picked === days.length - 1 ? "დღეს" : shortDay(shown.day)}:{" "}
        <span className="font-extrabold text-foreground">{shown.reps}</span>
      </p>
      <div className="mt-3 flex h-28 border-b border-border-strong" onPointerLeave={() => setPicked(null)}>
        {days.map((d, i) => (
          <button
            key={d.day}
            type="button"
            aria-label={`${shortDay(d.day)}: ${d.reps}`}
            onPointerEnter={() => setPicked(i)}
            onFocus={() => setPicked(i)}
            onClick={() => setPicked(i)}
            className="flex h-full min-w-0 flex-1 items-end px-px outline-none"
          >
            <span
              className={
                "block w-full rounded-t transition-opacity " +
                (d.reps > 0 ? "bg-accent " : "bg-white/10 ") +
                (picked !== null && picked !== i ? "opacity-40" : "")
              }
              style={{ height: d.reps > 0 ? `${Math.max(5, (d.reps / max) * 100)}%` : "2px" }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-muted">
        <span>{shortDay(days[0].day)}</span>
        <span>{shortDay(days[Math.floor(days.length / 2)].day)}</span>
        <span>დღეს</span>
      </div>
    </div>
  );
}
