"use client";

import { useEffect, useRef, useState } from "react";
import OpponentFigure, { type PoseName } from "@/components/OpponentFigure";

export type StagePhase = "waiting" | "fighting" | "done";

/**
 * The opponent's side of the battle: a 2D athlete who stands while you set
 * up, drops into a plank when the battle starts, does a push-up for every
 * rep they score, and stands back up (or celebrates) at the end.
 */
export default function OpponentStage({
  phase,
  repTrigger,
  repIntervalMs,
  label,
  reps,
  won,
  children,
}: {
  phase: StagePhase;
  /** Opponent's rep count; each increase plays one push-up. Omit to let the stage pace its own reps. */
  repTrigger?: number;
  /** Rough time between opponent reps, to size the animation. */
  repIntervalMs?: number;
  label: { ka: string; en: string };
  reps?: number;
  won?: boolean;
  children?: React.ReactNode;
}) {
  const [pose, setPose] = useState<PoseName>("stand");
  const [duration, setDuration] = useState(400);
  const [localReps, setLocalReps] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ready = useRef(false);
  const selfPaced = repTrigger === undefined;
  const trigger = selfPaced ? localReps : repTrigger;
  const prevTrigger = useRef(trigger);

  const schedule = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };
  const clearAll = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  // Phase changes: get into position, or stand back up.
  useEffect(() => {
    clearAll();
    ready.current = false;
    const to = (name: PoseName, ms: number) => {
      setDuration(ms);
      setPose(name);
    };
    if (phase === "fighting") {
      schedule(() => to("kneel", 380), 0);
      schedule(() => to("plankUp", 380), 400);
      schedule(() => (ready.current = true), 800);
    } else if (phase === "done") {
      schedule(() => to("kneel", 420), 0);
      schedule(() => to(won ? "cheer" : "stand", 420), 450);
    } else {
      schedule(() => to("stand", 400), 0);
    }
    return clearAll;
  }, [phase, won]);

  // Self-paced opponent (no bot): a rep every 1.4–2.6 s.
  useEffect(() => {
    if (phase !== "fighting" || !selfPaced) return;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      setLocalReps((r) => r + 1);
      t = setTimeout(tick, 1400 + Math.random() * 1200);
    };
    t = setTimeout(tick, 1200 + Math.random() * 800);
    return () => clearTimeout(t);
  }, [phase, selfPaced]);

  // One push-up per new rep.
  useEffect(() => {
    if (trigger === prevTrigger.current) return;
    prevTrigger.current = trigger;
    if (phase !== "fighting") return;
    const half = Math.max(160, Math.min(420, (repIntervalMs ?? 1600) * 0.3));
    const go = () => {
      setDuration(half);
      setPose("plankDown");
      schedule(() => setPose("plankUp"), half + 40);
    };
    if (ready.current) go();
    else schedule(go, 820);
  }, [trigger, phase, repIntervalMs]);

  const shownReps = reps;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-gold/20 bg-gradient-to-b from-[#1d1a10] via-[#0f0e0a] to-black">
      <div
        className="pointer-events-none absolute left-1/2 top-[55%] h-40 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/15 blur-3xl"
        aria-hidden
      />
      <div className="relative z-10 flex items-start justify-between gap-2 p-3">
        <div className="min-w-0 pt-8">
          <p className="truncate text-sm font-extrabold text-gold">{label.ka}</p>
          <p className="truncate text-[11px] text-muted">{label.en}</p>
        </div>
        {shownReps !== undefined && (
          <div className="text-right">
            <p className="tabular text-4xl font-black leading-none text-gold">{shownReps}</p>
            <p className="text-[10px] font-semibold text-muted">მისი გამოდუხება</p>
          </div>
        )}
      </div>
      <div className="relative min-h-0 flex-1 px-4 pb-2">
        <OpponentFigure pose={pose} durationMs={duration} />
      </div>
      {phase === "waiting" && (
        <p className="relative pb-3 text-center text-[11px] font-semibold text-muted">ელოდება დაწყებას… · Waiting to start</p>
      )}
      {children}
    </div>
  );
}
