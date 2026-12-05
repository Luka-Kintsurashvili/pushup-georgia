"use client";

import { useEffect, useRef, useState } from "react";

type FighterState = "idle" | "resting" | "pushing";

function Fighter({ state }: { state: FighterState }) {
  const animation =
    state === "pushing"
      ? "duel-pushup 0.9s ease-in-out infinite"
      : state === "resting"
        ? "duel-rest 2.2s ease-in-out infinite"
        : undefined;

  return (
    <svg
      viewBox="0 0 160 100"
      className="relative h-24 w-40 drop-shadow-[0_0_14px_rgba(255,255,255,0.65)] sm:h-28 sm:w-48"
      aria-hidden
    >
      <g style={animation ? { animation } : undefined}>
        <circle cx="128" cy="30" r="14" fill="#f5f5f5" />
        <rect x="36" y="34" width="88" height="18" rx="9" fill="#f5f5f5" />
        <line x1="76" y1="50" x2="64" y2="88" stroke="#f5f5f5" strokeWidth="10" strokeLinecap="round" />
        <line x1="40" y1="44" x2="20" y2="80" stroke="#f5f5f5" strokeWidth="10" strokeLinecap="round" />
        <line x1="112" y1="44" x2="128" y2="80" stroke="#f5f5f5" strokeWidth="10" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export default function DuelStage({
  active,
  pushTrigger,
  opponentLabel,
  opponentReps,
}: {
  active: boolean;
  /** Bump this number (e.g. a bot's rep count) to pulse the figure exactly on that event. Omit for ambient idle animation. */
  pushTrigger?: number;
  opponentLabel?: { ka: string; en: string };
  opponentReps?: number;
}) {
  const [opponentPushing, setOpponentPushing] = useState(false);
  const botMode = pushTrigger !== undefined;
  const prevTrigger = useRef(pushTrigger);

  useEffect(() => {
    if (!active) {
      const reset = setTimeout(() => setOpponentPushing(false), 0);
      return () => clearTimeout(reset);
    }
    if (botMode) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    function cycle() {
      if (cancelled) return;
      setOpponentPushing((p) => !p);
      timer = setTimeout(cycle, 1400 + Math.random() * 2200);
    }
    timer = setTimeout(cycle, 900);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, botMode]);

  useEffect(() => {
    if (!botMode) return;
    if (pushTrigger === prevTrigger.current) return;
    prevTrigger.current = pushTrigger;
    setOpponentPushing(true);
    const t = setTimeout(() => setOpponentPushing(false), 420);
    return () => clearTimeout(t);
  }, [botMode, pushTrigger]);

  const label = opponentLabel ?? { ka: "მოწინააღმდეგე", en: "Opponent" };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-[#15151a] to-black px-4 py-7">
      <div
        className="pointer-events-none absolute left-1/2 top-[38%] h-40 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/10 blur-3xl"
        aria-hidden
      />
      <div className="relative flex flex-col items-center gap-2">
        <Fighter state={active ? (opponentPushing ? "pushing" : "resting") : "idle"} />
        <span className="text-center text-xs font-medium text-muted">
          {label.ka}
          <br />
          {label.en}
        </span>
        {opponentReps !== undefined && (
          <span className="rounded-full bg-gold/15 px-3 py-0.5 text-sm font-bold text-gold">
            {opponentReps}
          </span>
        )}
      </div>
    </div>
  );
}
