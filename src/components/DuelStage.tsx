"use client";

import { useEffect, useRef, useState } from "react";

type FighterState = "idle" | "resting" | "pushing";

function Fighter({
  color,
  state,
  label,
  pulse,
}: {
  color: string;
  state: FighterState;
  label: { ka: string; en: string };
  pulse?: boolean;
}) {
  const animation =
    state === "pushing"
      ? "duel-pushup 0.9s ease-in-out infinite"
      : state === "resting"
        ? "duel-rest 2.2s ease-in-out infinite"
        : undefined;

  return (
    <div
      className={
        "flex flex-col items-center gap-2 transition-transform duration-300" +
        (pulse ? " scale-110" : " scale-100")
      }
    >
      <svg viewBox="0 0 80 50" className="h-16 w-28 sm:h-20 sm:w-32" aria-hidden>
        <g style={animation ? { animation } : undefined}>
          <circle cx="64" cy="15" r="7" fill={color} />
          <rect x="18" y="17" width="44" height="9" rx="4.5" fill={color} />
          <line x1="38" y1="25" x2="32" y2="44" stroke={color} strokeWidth="5" strokeLinecap="round" />
          <line x1="20" y1="22" x2="10" y2="40" stroke={color} strokeWidth="5" strokeLinecap="round" />
          <line x1="56" y1="22" x2="64" y2="40" stroke={color} strokeWidth="5" strokeLinecap="round" />
        </g>
      </svg>
      <span className="text-center text-xs font-medium text-muted">
        {label.ka}
        <br />
        {label.en}
      </span>
    </div>
  );
}

export default function DuelStage({
  active,
  repTrigger,
}: {
  active: boolean;
  repTrigger: number;
}) {
  const [opponentPushing, setOpponentPushing] = useState(false);
  const [mePulse, setMePulse] = useState(false);
  const prevRepTrigger = useRef(repTrigger);

  useEffect(() => {
    if (!active) {
      const reset = setTimeout(() => setOpponentPushing(false), 0);
      return () => clearTimeout(reset);
    }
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
  }, [active]);

  useEffect(() => {
    if (repTrigger === prevRepTrigger.current) return;
    prevRepTrigger.current = repTrigger;
    setMePulse(true);
    const t = setTimeout(() => setMePulse(false), 320);
    return () => clearTimeout(t);
  }, [repTrigger]);

  return (
    <div className="flex items-center justify-around rounded-2xl border border-border bg-surface-raised px-4 py-7">
      <Fighter
        color="var(--accent)"
        state={active ? "pushing" : "idle"}
        label={{ ka: "შენ", en: "You" }}
        pulse={mePulse}
      />
      <span className="text-lg font-bold text-muted">VS</span>
      <Fighter
        color="var(--gold)"
        state={active ? (opponentPushing ? "pushing" : "resting") : "idle"}
        label={{ ka: "მოწინააღმდეგე", en: "Opponent" }}
      />
    </div>
  );
}
