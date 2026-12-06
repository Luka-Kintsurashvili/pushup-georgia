"use client";

import { useState } from "react";
import { REGIONS } from "@/lib/regions";
import type { RegionStat } from "@/lib/leaderboard";
import GeorgiaMap from "@/components/GeorgiaMap";
import type { RegionKey } from "@/lib/regions";

type Tab = "today" | "week" | "all";

const TABS: { key: Tab; ka: string; en: string }[] = [
  { key: "today", ka: "დღეს", en: "Today" },
  { key: "week", ka: "კვირა", en: "Week" },
  { key: "all", ka: "სულ", en: "All-time" },
];

const MEDALS = ["var(--gold)", "var(--silver)", "var(--bronze)"];

function names(key: string) {
  const r = REGIONS.find((r) => r.key === key);
  return { ka: r?.ka ?? key, en: r?.en ?? key };
}

function Podium({ top }: { top: RegionStat[] }) {
  // Visual order: 2nd, 1st, 3rd.
  const order = [1, 0, 2].filter((i) => top[i]);
  const heights = ["h-24", "h-16", "h-12"];
  return (
    <div className="flex items-end justify-center gap-2 px-1 pt-2">
      {order.map((i) => {
        const s = top[i];
        const n = names(s.region);
        return (
          <div key={s.region} className="flex w-1/3 min-w-0 flex-none flex-col items-center gap-1.5">
            <div className="text-center">
              <p className="line-clamp-2 text-[13px] font-extrabold leading-tight">{n.ka}</p>
              <p className="tabular text-xs text-muted">{s.repsPerPlayer} / მოთ.</p>
            </div>
            <div
              className={`${heights[i]} relative flex w-full items-start justify-center rounded-t-xl pt-2`}
              style={{
                background: `linear-gradient(180deg, color-mix(in srgb, ${MEDALS[i]} 35%, transparent), color-mix(in srgb, ${MEDALS[i]} 6%, transparent))`,
                boxShadow: `inset 0 1px 0 color-mix(in srgb, ${MEDALS[i]} 70%, transparent)`,
              }}
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-black text-[#08080c]"
                style={{ background: MEDALS[i] }}
              >
                {i + 1}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Row({ stat, rank, maxValue }: { stat: RegionStat; rank: number; maxValue: number }) {
  const n = names(stat.region);
  const pct = maxValue > 0 ? (stat.repsPerPlayer / maxValue) * 100 : 0;
  const empty = stat.repsPerPlayer <= 0;
  return (
    <li className={"flex items-center gap-3 px-4 py-3 " + (empty ? "opacity-55" : "")}>
      <span
        className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black"
        style={
          rank <= 3 && !empty
            ? { background: MEDALS[rank - 1], color: "#08080c" }
            : { border: "1px solid var(--border-strong)", color: "var(--muted)" }
        }
      >
        {rank}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-bold">{n.ka}</span>
          <span className="tabular shrink-0 text-sm font-extrabold">
            {stat.repsPerPlayer}
            <span className="ml-1 text-[10px] font-medium text-muted">/ მოთ.</span>
          </span>
        </div>
        {!empty && (
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent to-[#ff6a52] transition-[width] duration-500"
              style={{ width: `${Math.max(pct, 3)}%` }}
            />
          </div>
        )}
        <div className="tabular mt-1 text-[11px] text-muted">
          {n.en} · {stat.totalReps} reps · {stat.activePlayers} players
        </div>
      </div>
    </li>
  );
}

export default function LeaderboardTabs({
  today,
  week,
  all,
  myRegion,
}: {
  today: RegionStat[];
  week: RegionStat[];
  all: RegionStat[];
  myRegion?: RegionKey;
}) {
  const [tab, setTab] = useState<Tab>("today");
  const data = tab === "today" ? today : tab === "week" ? week : all;
  const maxValue = Math.max(...data.map((d) => d.repsPerPlayer), 0);
  const scored = data.filter((d) => d.repsPerPlayer > 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="card flex gap-1 p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={
              "flex-1 rounded-xl px-3 py-2 text-sm font-bold transition " +
              (tab === t.key
                ? "bg-accent text-accent-foreground shadow-[0_6px_16px_-6px_rgba(229,38,47,0.8)]"
                : "text-muted hover:text-foreground")
            }
          >
            {t.ka}
            <span className="ml-1 hidden text-xs font-medium opacity-70 sm:inline">{t.en}</span>
          </button>
        ))}
      </div>

      {scored.length > 0 ? (
        <div className="card overflow-hidden pb-0">
          <Podium top={scored.slice(0, 3)} />
        </div>
      ) : (
        <div className="card px-5 py-6 text-center">
          <p className="font-extrabold">ჯერ არავის უვარჯიშია</p>
          <p className="mt-1 text-sm text-muted">No reps yet for this period — be the first.</p>
        </div>
      )}

      <GeorgiaMap key={tab} stats={data} myRegion={myRegion} />

      <ol className="card divide-y divide-border overflow-hidden">
        {data.map((stat, i) => (
          <Row key={stat.region} stat={stat} rank={i + 1} maxValue={maxValue} />
        ))}
      </ol>

      <p className="text-center text-xs text-muted">
        რეიტინგი: გამოდუხება ერთ აქტიურ მოთამაშეზე
        <br />
        Ranked by reps per active player
      </p>
    </div>
  );
}
