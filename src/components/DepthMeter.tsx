"use client";

import { useEffect, useState } from "react";

/**
 * Live push-up depth: fills top-to-bottom as your shoulders go down. Reaching
 * `target` (a line on the bar, unless it's the very bottom) is deep enough to
 * count. Then it tells you to push back up; that's when the rep is scored.
 */
export default function DepthMeter({
  depth,
  repPhase,
  flash,
  target = 1,
}: {
  depth: number;
  repPhase: "up" | "down";
  flash: number;
  target?: number;
}) {
  // Light the whole bar green briefly each time a rep is scored.
  const [lit, setLit] = useState(false);
  useEffect(() => {
    if (flash === 0) return;
    const on = setTimeout(() => setLit(true), 0);
    const off = setTimeout(() => setLit(false), 380);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [flash]);

  const pct = Math.round(Math.min(1, Math.max(0, depth)) * 100);
  const reached = repPhase === "down" || pct >= target * 100;
  const color = reached ? "var(--success)" : pct >= target * 60 ? "var(--gold)" : "var(--accent)";
  const label = reached ? "⬆ ზევით" : pct > 8 ? "⬇ დაბლა" : "მზად";

  return (
    <div className="absolute bottom-2 right-2 top-2 flex w-[60px] flex-col items-center gap-1 rounded-xl border border-white/10 bg-black/60 px-1.5 py-1.5 backdrop-blur-md">
      <span className="tabular text-base font-black leading-none" style={{ color }}>
        {pct}
        <span className="text-[10px]">%</span>
      </span>
      <div className="relative w-5 flex-1 overflow-hidden rounded-full bg-white/10">
        <div
          className="absolute inset-x-0 top-0 rounded-full transition-[height,background-color] duration-100 ease-out"
          style={{
            height: `${pct}%`,
            background: `linear-gradient(180deg, color-mix(in srgb, ${color} 55%, transparent), ${color})`,
            boxShadow: `0 0 12px ${color}`,
          }}
        />
        {[25, 50, 75].map((t) => (
          <span key={t} className="absolute inset-x-0 h-px bg-white/25" style={{ top: `${t}%` }} />
        ))}
        {target < 1 && <span className="absolute inset-x-0 h-[3px] -translate-y-1/2 bg-white" style={{ top: `${target * 100}%` }} />}
        <span
          className={
            "absolute inset-0 rounded-full bg-success transition-opacity " +
            (lit ? "opacity-90 duration-75" : "opacity-0 duration-500")
          }
          aria-hidden
        />
      </div>
      <span className="text-center text-[9px] font-extrabold leading-tight" style={{ color }}>
        {label}
      </span>
    </div>
  );
}
