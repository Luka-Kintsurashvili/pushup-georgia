"use client";

import { useEffect, useRef, useState } from "react";
import { LOOKS } from "@/components/Cape";
import Character from "@/components/Character";
import { CAPES, isRegionCape } from "@/lib/character";
import OpponentFigure, { type PoseName } from "@/components/OpponentFigure";
import type { Look } from "@/lib/look";

export type StagePhase = "waiting" | "fighting" | "done";

/**
 * The opponent's side of the battle: their character, as big as they have made
 * it and in their cape. It faces you while you set up, drops into a plank when
 * the battle starts, does a push-up for every rep they score, and stands back
 * up (or celebrates) at the end.
 */
export default function OpponentStage({
  phase,
  repTrigger,
  repIntervalMs,
  label,
  reps,
  won,
  look,
  color,
  aside = false,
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
  look: Look;
  color: string;
  /** Step to the left, to make room for the countdown. */
  aside?: boolean;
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

  const shownReps = phase === "waiting" ? undefined : reps;
  // A region cape is shown off before the battle: the character turns its back, with light behind it.
  const reveal = phase === "waiting" && isRegionCape(look.cape);
  const glow = look.cape ? LOOKS[look.cape].glow : undefined;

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
            <p className="text-[10px] font-semibold text-muted">მისი აჯიმანია</p>
          </div>
        )}
      </div>
      {/* A plank is low and wide: it may go behind the name, so it stays big on small phones. */}
      <div className={phase === "waiting" ? "relative min-h-0 flex-1 px-4 pb-2" : "absolute inset-x-4 bottom-2 top-[28%]"}>
        {reveal && (
          <div
            className="reveal-rays pointer-events-none absolute left-1/2 top-1/2 aspect-square h-[135%] rounded-full"
            style={{
              background: `repeating-conic-gradient(from 0deg, color-mix(in srgb, ${glow} 45%, transparent) 0deg 7deg, transparent 7deg 20deg)`,
              maskImage: "radial-gradient(circle, #000 18%, transparent 62%)",
              WebkitMaskImage: "radial-gradient(circle, #000 18%, transparent 62%)",
            }}
            aria-hidden
          />
        )}
        {phase === "waiting" ? (
          <div className={"relative h-full w-full transition-transform duration-500 " + (aside ? "-translate-x-[22%]" : "") + (reveal ? " cape-reveal" : "")}>
            <Character
              level={look.level}
              color={color}
              cape={look.cape}
              back={reveal}
              className="h-full max-h-full w-full"
            />
          </div>
        ) : (
          <OpponentFigure pose={pose} durationMs={duration} look={look} color={color} />
        )}
      </div>
      {phase === "waiting" &&
        (reveal ? (
          <p className="relative pb-3 text-center text-sm font-black" style={{ color: glow, textShadow: `0 0 12px ${glow}` }}>
            {CAPES.find((c) => c.key === look.cape)?.ka} მოსასხამი
          </p>
        ) : (
          <p className="relative pb-3 text-center text-[11px] font-semibold text-muted">ელოდება დაწყებას… · Waiting to start</p>
        ))}
      {children}
    </div>
  );
}
