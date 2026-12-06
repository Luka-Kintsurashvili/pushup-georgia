"use client";

import { useState } from "react";
import { GEORGIA_MAP_PATHS, GEORGIA_MAP_VIEWBOX } from "@/lib/georgiaMap";
import { REGIONS, regionShort, type RegionKey } from "@/lib/regions";
import type { RegionStat } from "@/lib/leaderboard";

const MEDALS = ["var(--gold)", "var(--silver)", "var(--bronze)"];
const EMPTY_FILL = "#353544";

/** Dark wine → flag red, by share of the leader's score (sqrt so small regions still read). */
function heat(value: number, max: number): string {
  if (value <= 0 || max <= 0) return EMPTY_FILL;
  const t = 0.18 + 0.82 * Math.sqrt(Math.min(1, value / max));
  const lo = [74, 21, 32];
  const hi = [255, 58, 67];
  const c = lo.map((l, i) => Math.round(l + (hi[i] - l) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

const entries = Object.entries(GEORGIA_MAP_PATHS) as [
  RegionKey,
  (typeof GEORGIA_MAP_PATHS)[RegionKey],
][];

export default function GeorgiaMap({
  stats,
  myRegion,
}: {
  stats: RegionStat[];
  myRegion?: RegionKey;
}) {
  const [selected, setSelected] = useState<RegionKey | null>(null);

  const rankOf = new Map<RegionKey, number>();
  const statOf = new Map<RegionKey, RegionStat>();
  stats.forEach((s, i) => {
    rankOf.set(s.region, i);
    statOf.set(s.region, s);
  });

  const leader = stats[0];
  const maxValue = Math.max(0, ...stats.map((s) => s.repsPerPlayer));
  const active = selected ?? myRegion ?? leader?.region ?? null;
  const activeStat = active ? statOf.get(active) : undefined;
  const activeRank = active ? (rankOf.get(active) ?? 0) : 0;
  const activeNames = REGIONS.find((r) => r.key === active);
  const activeShape = active ? GEORGIA_MAP_PATHS[active] : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="card relative overflow-hidden p-3">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)",
            backgroundSize: "14px 14px",
          }}
          aria-hidden
        />
        <svg viewBox={GEORGIA_MAP_VIEWBOX} className="relative h-auto w-full" role="img" aria-label="Georgia regions map">
          <defs>
            <filter id="map-glow" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="10" />
            </filter>
            <filter id="map-lift" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000" floodOpacity="0.7" />
            </filter>
          </defs>

          {/* Soft red halo around the whole country. */}
          <g filter="url(#map-glow)" opacity={0.45} aria-hidden>
            {entries.map(([key, r]) => (
              <path key={key} d={r.d} fill="#e5262f" />
            ))}
          </g>

          {entries.map(([key, r]) => {
            const s = statOf.get(key);
            return (
              <path
                key={key}
                d={r.d}
                fill={heat(s?.repsPerPlayer ?? 0, maxValue)}
                stroke="#08080c"
                strokeWidth={1.6}
                strokeLinejoin="round"
                onClick={() => setSelected(key)}
                className="cursor-pointer transition-[filter] duration-150 hover:brightness-125"
              >
                <title>{REGIONS.find((x) => x.key === key)?.ka}</title>
              </path>
            );
          })}

          {/* Selected region redrawn on top so its outline isn't hidden by neighbours. */}
          {activeShape && active && (
            <path
              d={activeShape.d}
              fill={heat(activeStat?.repsPerPlayer ?? 0, maxValue)}
              stroke="#fff"
              strokeWidth={2.5}
              strokeLinejoin="round"
              filter="url(#map-lift)"
              className="pointer-events-none"
            />
          )}

          {entries.map(([key, r]) => {
            const rank = rankOf.get(key) ?? 99;
            const s = statOf.get(key);
            if (rank > 2 || !s || s.repsPerPlayer <= 0) return null;
            return (
              <g key={`${key}-medal`} className="pointer-events-none" transform={`translate(${r.cx} ${r.cy})`}>
                <circle r={15} fill={MEDALS[rank]} stroke="#08080c" strokeWidth={3} />
                <text y={5.5} textAnchor="middle" fontSize={16} fontWeight={800} fill="#08080c">
                  {rank + 1}
                </text>
              </g>
            );
          })}

          {myRegion && (
            <g
              className="pointer-events-none"
              transform={`translate(${GEORGIA_MAP_PATHS[myRegion].cx} ${GEORGIA_MAP_PATHS[myRegion].cy - ((rankOf.get(myRegion) ?? 99) <= 2 && (statOf.get(myRegion)?.repsPerPlayer ?? 0) > 0 ? 26 : 0)})`}
            >
              <circle r={7} fill="none" stroke="#fff" strokeWidth={2}>
                <animate attributeName="r" from="7" to="20" dur="1.8s" repeatCount="indefinite" />
                <animate attributeName="opacity" from="0.9" to="0" dur="1.8s" repeatCount="indefinite" />
              </circle>
              <circle r={6.5} fill="#fff" stroke="#e5262f" strokeWidth={3} />
            </g>
          )}

          {active && activeShape && (
            <text
              x={activeShape.cx}
              y={activeShape.cy + 34}
              textAnchor="middle"
              fontSize={17}
              fontWeight={800}
              fill="#fff"
              stroke="#08080c"
              strokeWidth={5}
              paintOrder="stroke"
              strokeLinejoin="round"
              className="pointer-events-none"
            >
              {regionShort(active).ka}
            </text>
          )}
        </svg>

        <div className="relative mt-1 flex items-center justify-between px-1 text-[10px] font-medium text-muted">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-accent bg-white" />
            შენი რეგიონი
          </span>
          <span className="flex items-center gap-1.5">
            ნაკლები
            <span
              className="inline-block h-2 w-16 rounded-full"
              style={{ background: `linear-gradient(90deg, ${EMPTY_FILL}, rgb(74,21,32), rgb(255,58,67))` }}
            />
            მეტი
          </span>
        </div>
      </div>

      {activeStat && active && activeNames && (
        <div key={active} className="card rise-in p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-lg font-extrabold leading-tight">{activeNames.ka}</p>
              <p className="truncate text-xs text-muted">{activeNames.en}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {active === myRegion && <span className="chip border-accent/40 text-accent">შენი</span>}
              <span
                className="chip tabular"
                style={
                  activeRank <= 2 && activeStat.repsPerPlayer > 0
                    ? { background: MEDALS[activeRank], color: "#08080c", borderColor: "transparent" }
                    : undefined
                }
              >
                #{activeRank + 1}
                <span className="font-medium opacity-70">/ {stats.length}</span>
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <Stat value={activeStat.totalReps} label="გამოდუხება" sub="reps" accent />
            <Stat value={activeStat.activePlayers} label="მოთამაშე" sub="players" />
            <Stat value={activeStat.repsPerPlayer.toFixed(1)} label="1 მოთამაშეზე" sub="per player" />
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-[11px] text-muted">
              <span>ლიდერთან შედარებით / vs leader</span>
              <span className="tabular">
                {maxValue > 0 ? Math.round((activeStat.repsPerPlayer / maxValue) * 100) : 0}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-accent to-[#ff6a52] transition-[width] duration-500"
                style={{ width: `${maxValue > 0 ? (activeStat.repsPerPlayer / maxValue) * 100 : 0}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({
  value,
  label,
  sub,
  accent,
}: {
  value: number | string;
  label: string;
  sub: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-black/25 px-2 py-2.5">
      <div className={"tabular text-xl font-extrabold leading-none " + (accent ? "text-accent" : "")}>{value}</div>
      <div className="mt-1.5 text-[10px] font-semibold leading-tight">{label}</div>
      <div className="text-[9px] text-muted">{sub}</div>
    </div>
  );
}
