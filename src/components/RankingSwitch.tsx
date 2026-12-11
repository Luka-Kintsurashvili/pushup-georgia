"use client";

import { useState, type ReactNode } from "react";

type View = "regions" | "players";

const VIEWS: { key: View; ka: string }[] = [
  { key: "regions", ka: "რეგიონები" },
  { key: "players", ka: "მებრძოლები" },
];

/** The ranking page shows one list at a time: regions or players. */
export default function RankingSwitch({ regions, players, start = "regions" }: { regions: ReactNode; players: ReactNode; start?: View }) {
  const [view, setView] = useState<View>(start);
  return (
    <div className="flex flex-col gap-4">
      <div className="card flex gap-1 p-1" role="tablist">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            role="tab"
            aria-selected={view === v.key}
            onClick={() => setView(v.key)}
            className={
              "flex-1 rounded-xl px-3 py-2.5 text-sm font-extrabold transition " +
              (view === v.key ? "bg-white/10 text-foreground ring-1 ring-border-strong" : "text-muted hover:text-foreground")
            }
          >
            {v.ka}
          </button>
        ))}
      </div>
      {view === "regions" ? regions : players}
    </div>
  );
}
