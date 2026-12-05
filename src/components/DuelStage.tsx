"use client";

import { useEffect, useState } from "react";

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
      className="h-24 w-40 drop-shadow-[0_0_10px_rgba(255,255,255,0.55)] sm:h-28 sm:w-48"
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

export default function DuelStage({ active }: { active: boolean }) {
  const [opponentPushing, setOpponentPushing] = useState(false);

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

  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-black px-4 py-7">
      <Fighter state={active ? (opponentPushing ? "pushing" : "resting") : "idle"} />
      <span className="text-center text-xs font-medium text-muted">
        მოწინააღმდეგე
        <br />
        Opponent
      </span>
    </div>
  );
}
