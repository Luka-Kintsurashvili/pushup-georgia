"use client";

import { useState, useSyncExternalStore } from "react";
import { CapePicture } from "@/components/Cape";
import Character from "@/components/Character";
import { CAPES, LEVELS, levelFor, type CapeKey } from "@/lib/character";
import type { MyStats } from "@/lib/myStats";

const SAVED = "aizide-cape";
const never = () => () => {};
function readSaved() {
  try {
    return localStorage.getItem(SAVED);
  } catch {
    return null;
  }
}

/** The player's character on the main tab: its level, the way to the next one, and the capes. */
export default function CharacterCard({
  stats,
  color,
  preview = false,
}: {
  stats: Pick<MyStats, "total" | "battles" | "wins" | "best" | "best_day">;
  color: string;
  /** Shows buttons to look at every level and cape. Changes nothing for real. */
  preview?: boolean;
}) {
  const mine = levelFor(stats.total);
  const earned = CAPES.filter((c) => c.earned(stats)).map((c) => c.key);
  const saved = useSyncExternalStore(never, readSaved, () => null);
  const [picked, setPicked] = useState<CapeKey | null>(null);
  const [back, setBack] = useState(false);
  const [previewLevel, setPreviewLevel] = useState<number | null>(null);
  const level = previewLevel ?? mine.level;
  // The best cape the player has, until they choose another one.
  const cape = picked ?? earned.find((k) => k === saved) ?? earned.at(-1) ?? null;

  function pick(key: CapeKey) {
    setPicked(key);
    if (!earned.includes(key)) return;
    try {
      localStorage.setItem(SAVED, key);
    } catch {
      // Private mode: the choice lasts until the page is closed.
    }
  }

  return (
    <section className="card overflow-hidden">
      <div style={{ background: `radial-gradient(80% 60% at 50% 62%, color-mix(in srgb, ${color} 16%, transparent), transparent)` }}>
        <div className="flex items-baseline justify-between gap-3 px-4 pt-4">
          <h2 className="text-2xl font-black leading-tight">{LEVELS[level - 1].ka}</h2>
          <p className="shrink-0 text-base font-extrabold" style={{ color }}>
            დონე {level}
          </p>
        </div>
        <div className="relative">
          <Character level={level} color={color} cape={cape} back={back} className="mx-auto h-72 w-72" />
          <button type="button" onClick={() => setBack(!back)} className="absolute right-4 top-2 rounded-full border border-border bg-black/60 px-3 py-2 text-xs font-bold">
            შემოაბრუნე
          </button>
          {level < LEVELS.length && (
            <div className="absolute bottom-2 right-3 w-14 text-center">
              <Character level={level + 1} color={color} locked className="h-14 w-14" />
              <p className="text-xs font-semibold text-muted">დონე {level + 1}</p>
            </div>
          )}
        </div>
      </div>

      <div className="p-4 pt-3">
        <div className="h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full" style={{ width: `${Math.max(2, mine.progress * 100)}%`, background: color }} />
        </div>
        <p className="mt-2 text-sm text-muted">
          {mine.next === null ? (
            "უმაღლესი დონე"
          ) : (
            <>
              შემდეგ დონემდე დარჩა <span className="font-bold text-foreground">{mine.left}</span> აჯიმანია
            </>
          )}
        </p>

        <div className="mt-5 flex items-baseline justify-between">
          <h3 className="text-base font-extrabold">მოსასხამები</h3>
          <span className="text-sm text-muted">
            {earned.length} / {CAPES.length}
          </span>
        </div>
        <div className="-mx-4 mt-2 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {CAPES.map((c) => {
            const has = earned.includes(c.key);
            return (
              <button
                key={c.key}
                type="button"
                disabled={!has && !preview}
                aria-pressed={cape === c.key}
                onClick={() => pick(c.key)}
                className={
                  "flex w-28 shrink-0 snap-start flex-col items-center rounded-xl border px-1.5 pb-2.5 pt-2 text-center transition " +
                  (cape === c.key ? "border-white/50 bg-white/10" : "border-border bg-black/25")
                }
              >
                <CapePicture cape={c.key} className={"h-24 w-24 " + (has ? "" : "opacity-35")} />
                <span className="mt-1 text-[13px] font-bold leading-tight">{c.ka}</span>
                <span className={"mt-0.5 text-[11px] leading-tight " + (has ? "text-success" : "text-muted")}>{has ? "გახსნილია" : c.how}</span>
              </button>
            );
          })}
        </div>

        {preview && (
          <div className="mt-3 border-t border-border pt-3">
            <p className="text-xs text-muted">ტესტი: ამას მხოლოდ შენ ხედავ. ნახე ყველა დონე და მოსასხამი:</p>
            <div className="mt-2 grid grid-cols-6 gap-1.5">
              {LEVELS.map((l, i) => (
                <button
                  key={l.at}
                  type="button"
                  aria-pressed={level === i + 1}
                  onClick={() => setPreviewLevel(i + 1)}
                  className={"rounded-lg border py-2 text-sm font-bold " + (level === i + 1 ? "border-white/40 bg-white/10" : "border-border")}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
