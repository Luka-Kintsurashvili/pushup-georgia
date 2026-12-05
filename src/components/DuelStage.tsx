"use client";

import { useEffect, useRef, useState } from "react";

export type FighterState = "idle" | "resting" | "pushing";

export function Fighter({ state, tone = "white" }: { state: FighterState; tone?: "white" | "gold" }) {
  const animation =
    state === "pushing"
      ? "duel-pushup 0.9s ease-in-out infinite"
      : state === "resting"
        ? "duel-rest 2.2s ease-in-out infinite"
        : undefined;
  const color = tone === "gold" ? "#f6c945" : "#f5f5f5";
  return (
    <svg
      viewBox="0 0 160 100"
      className="relative h-[22vh] max-h-44 min-h-[80px] w-auto drop-shadow-[0_0_14px_rgba(255,255,255,0.55)]"
      aria-hidden
    >
      <g style={animation ? { animation } : undefined}>
        <circle cx="128" cy="30" r="14" fill={color} />
        <rect x="36" y="34" width="88" height="18" rx="9" fill={color} />
        <line x1="76" y1="50" x2="64" y2="88" stroke={color} strokeWidth="10" strokeLinecap="round" />
        <line x1="40" y1="44" x2="20" y2="80" stroke={color} strokeWidth="10" strokeLinecap="round" />
        <line x1="112" y1="44" x2="128" y2="80" stroke={color} strokeWidth="10" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function FighterCard({
  state,
  label,
  reps,
  tone,
}: {
  state: FighterState;
  label: { ka: string; en: string };
  reps?: number;
  tone?: "white" | "gold";
}) {
  return (
    <div className="relative flex h-full flex-1 flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-[#15151a] to-black p-2">
      <div
        className="pointer-events-none absolute left-1/2 top-[42%] h-28 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/10 blur-3xl"
        aria-hidden
      />
      <Fighter state={state} tone={tone} />
      <span className="relative z-10 text-center text-[11px] font-medium leading-tight text-muted">
        {label.ka}
        <br />
        {label.en}
      </span>
      {reps !== undefined && (
        <span
          className={
            "relative z-10 rounded-full px-2.5 py-0.5 text-sm font-bold " +
            (tone === "gold" ? "bg-gold/15 text-gold" : "bg-accent/15 text-accent")
          }
        >
          {reps}
        </span>
      )}
    </div>
  );
}

export default function DuelStage({
  active,
  pushTrigger,
  opponentLabel,
  opponentReps,
  playerState,
  playerReps,
}: {
  active: boolean;
  pushTrigger?: number;
  opponentLabel?: { ka: string; en: string };
  opponentReps?: number;
  playerState: FighterState;
  playerReps: number;
}) {
  const [opponentPushing, setOpponentPushing] = useState(false);
  const botMode = pushTrigger !== undefined;
  const prevTrigger = useRef(pushTrigger);

  useEffect(() => {
    if (!active || botMode) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      if (cancelled) return;
      setOpponentPushing((p) => !p);
      timer = setTimeout(tick, 900 + Math.random() * 1400);
    }
    timer = setTimeout(tick, 900 + Math.random() * 1400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, botMode]);

  useEffect(() => {
    if (!botMode || pushTrigger === prevTrigger.current) return;
    prevTrigger.current = pushTrigger;
    setOpponentPushing(true);
    const t = setTimeout(() => setOpponentPushing(false), 420);
    return () => clearTimeout(t);
  }, [botMode, pushTrigger]);

  const label = opponentLabel ?? { ka: "მოწინააღმდეგე", en: "Opponent" };

  return (
    <div className="flex h-full w-full gap-2">
      <FighterCard state={playerState} label={{ ka: "შენ", en: "You" }} reps={playerReps} tone="white" />
      <FighterCard
        state={active ? (opponentPushing ? "pushing" : "resting") : "idle"}
        label={label}
        reps={opponentReps}
        tone="gold"
      />
    </div>
  );
}
