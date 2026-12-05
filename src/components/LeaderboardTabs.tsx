"use client";

import { useState } from "react";
import { REGIONS } from "@/lib/regions";
import type { RegionStat } from "@/lib/leaderboard";

type Tab = "today" | "week" | "all";

const TABS: { key: Tab; ka: string; en: string }[] = [
  { key: "today", ka: "დღეს", en: "Today" },
  { key: "week", ka: "კვირა", en: "Week" },
  { key: "all", ka: "სულ", en: "All-time" },
];

function regionNames(key: string) {
  const r = REGIONS.find((r) => r.key === key);
  return { ka: r?.ka ?? key, en: r?.en ?? key };
}

const RANK_COLORS = ["#d4af37", "#c0c0c0", "#b05a2a"];

function RegionBar({ stat, rank, maxValue }: { stat: RegionStat; rank: number; maxValue: number }) {
  const names = regionNames(stat.region);
  const width = maxValue > 0 ? Math.max((stat.repsPerPlayer / maxValue) * 100, stat.repsPerPlayer > 0 ? 4 : 0) : 0;
  const rankColor = RANK_COLORS[rank - 1];

  return (
    <div className="flex items-center gap-3">
      <div
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
        style={{
          backgroundColor: rankColor ?? "transparent",
          color: rankColor ? "#0b0b10" : undefined,
          border: rankColor ? "none" : "1px solid var(--border)",
        }}
      >
        {rank}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-medium">
            {names.ka} <span className="text-muted">/ {names.en}</span>
          </span>
          <span className="shrink-0 text-xs text-muted">
            {stat.repsPerPlayer} <span className="text-muted/70">reps/player</span>
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${width}%` }}
          />
        </div>
        <div className="text-xs text-muted">
          {stat.totalReps} reps · {stat.activePlayers} players
        </div>
      </div>
    </div>
  );
}

export default function LeaderboardTabs({
  today,
  week,
  all,
}: {
  today: RegionStat[];
  week: RegionStat[];
  all: RegionStat[];
}) {
  const [tab, setTab] = useState<Tab>("today");
  const data = tab === "today" ? today : tab === "week" ? week : all;
  const maxValue = Math.max(...data.map((d) => d.repsPerPlayer), 1);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-2 rounded-xl border border-border bg-surface p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={
              "flex-1 rounded-lg px-3 py-2 text-sm font-medium transition " +
              (tab === t.key
                ? "bg-accent text-accent-foreground"
                : "text-muted hover:text-foreground")
            }
          >
            {t.ka} <span className="hidden sm:inline">/ {t.en}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-raised p-5">
        {data.map((stat, i) => (
          <RegionBar key={stat.region} stat={stat} rank={i + 1} maxValue={maxValue} />
        ))}
      </div>

      <p className="text-center text-xs text-muted">
        რანკინგი: გამოდუხება აქტიურ მოთამაშეზე · Ranked by reps per active player
      </p>
    </div>
  );
}
