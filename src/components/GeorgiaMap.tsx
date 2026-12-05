"use client";

import { useState } from "react";
import { GEORGIA_MAP_PATHS, GEORGIA_MAP_VIEWBOX } from "@/lib/georgiaMap";
import { regionLabel, type RegionKey } from "@/lib/regions";
import type { RegionStat } from "@/lib/leaderboard";

const RANK_COLORS = ["#d4af37", "#c0c0c0", "#b05a2a"];

function tileColor(rank: number, total: number): string {
  if (rank < 3) return RANK_COLORS[rank];
  const t = total <= 1 ? 0 : rank / (total - 1);
  const start = { r: 224, g: 34, b: 44 };
  const end = { r: 42, g: 42, b: 54 };
  const r = Math.round(start.r + (end.r - start.r) * t);
  const g = Math.round(start.g + (end.g - start.g) * t);
  const b = Math.round(start.b + (end.b - start.b) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

export default function GeorgiaMap({ stats }: { stats: RegionStat[] }) {
  const [selected, setSelected] = useState<RegionKey | null>(null);

  const rankOf = new Map<RegionKey, number>();
  stats.forEach((s, i) => rankOf.set(s.region, i));
  const statOf = new Map<RegionKey, RegionStat>();
  stats.forEach((s) => statOf.set(s.region, s));

  const active = selected ?? stats[0]?.region ?? null;
  const activeStat = active ? statOf.get(active) : undefined;
  const activeRank = active !== null ? (rankOf.get(active as RegionKey) ?? 0) : 0;
  const maxRepsPerPlayer = Math.max(1, ...stats.map((s) => s.repsPerPlayer));

  const entries = Object.entries(GEORGIA_MAP_PATHS) as [
    RegionKey,
    (typeof GEORGIA_MAP_PATHS)[RegionKey],
  ][];

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-border bg-surface-raised p-2">
        <svg viewBox={GEORGIA_MAP_VIEWBOX} className="h-auto w-full">
          {entries.map(([key, region]) => {
            const rank = rankOf.get(key) ?? entries.length;
            const isSelected = active === key;
            return (
              <path
                key={key}
                d={region.d}
                fill={tileColor(rank, entries.length)}
                stroke={isSelected ? "var(--foreground)" : "rgba(0,0,0,0.35)"}
                strokeWidth={isSelected ? 3 : 1}
                onClick={() => setSelected(key)}
                className="cursor-pointer transition-opacity hover:opacity-90"
              />
            );
          })}
          {entries.map(([key, region]) => {
            const rank = rankOf.get(key) ?? entries.length;
            if (rank >= 3) return null;
            return (
              <g key={`${key}-badge`} className="pointer-events-none">
                <circle cx={region.cx} cy={region.cy} r={14} fill="black" opacity={0.55} />
                <text
                  x={region.cx}
                  y={region.cy + 5}
                  textAnchor="middle"
                  fontSize={16}
                  fontWeight={700}
                  fill="white"
                >
                  {rank + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {activeStat && active && (
        <div className="rounded-xl border border-border bg-surface-raised p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">{regionLabel(active)}</p>
              <p className="text-xs text-muted">#{activeRank + 1} of {entries.length}</p>
            </div>
            <span
              className="rounded-full px-3 py-1 text-xs font-bold text-white"
              style={{ backgroundColor: tileColor(activeRank, entries.length) }}
            >
              #{activeRank + 1}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-lg bg-surface px-3 py-2">
              <div className="text-xl font-bold text-accent">{activeStat.totalReps}</div>
              <div className="text-[11px] text-muted">სულ / total reps</div>
            </div>
            <div className="rounded-lg bg-surface px-3 py-2">
              <div className="text-xl font-bold">{activeStat.repsPerPlayer.toFixed(1)}</div>
              <div className="text-[11px] text-muted">1 მოთამაშეზე / per player</div>
            </div>
          </div>

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-accent"
              style={{
                width: `${Math.min(100, (activeStat.repsPerPlayer / maxRepsPerPlayer) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
