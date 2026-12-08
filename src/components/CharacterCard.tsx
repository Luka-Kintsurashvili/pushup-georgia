"use client";

import { useState } from "react";
import Character from "@/components/Character";
import { LEVELS, levelFor, type Skin } from "@/lib/character";
import { BOT_DIFFICULTIES } from "@/lib/bot";

/** The player's character on the main tab: its level, the way to the next one, and the skins. */
export default function CharacterCard({
  total,
  robotUnlocked,
  color,
  preview = false,
}: {
  total: number;
  robotUnlocked: boolean;
  color: string;
  /** Shows buttons to look at every level and skin. Changes nothing for real. */
  preview?: boolean;
}) {
  const mine = levelFor(total);
  const [skin, setSkin] = useState<Skin>("region");
  const [previewLevel, setPreviewLevel] = useState<number | null>(null);
  const level = previewLevel ?? mine.level;
  const tone = level >= 6 ? "#ffd75a" : color;

  const skins: { key: Skin; ka: string; open: boolean; how: string }[] = [
    { key: "region", ka: "რეგიონის", open: true, how: "ყველას აქვს" },
    { key: "robot", ka: "რობოტი", open: robotUnlocked, how: `მოუგე რთულ ბოტს (${BOT_DIFFICULTIES.hard.reps + 1}+)` },
  ];

  return (
    <section className="card overflow-hidden">
      <div style={{ background: `radial-gradient(80% 60% at 50% 62%, color-mix(in srgb, ${tone} 16%, transparent), transparent)` }}>
        <div className="flex items-baseline justify-between gap-3 px-4 pt-4">
          <h2 className="text-2xl font-black leading-tight">{LEVELS[level - 1].ka}</h2>
          <p className="shrink-0 text-base font-extrabold" style={{ color: tone }}>
            დონე {level}
          </p>
        </div>
        <div className="relative">
          <Character level={level} color={color} skin={skin} className="mx-auto h-60 w-60" />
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

        <div className="mt-4 grid grid-cols-2 gap-2">
          {skins.map((s) => {
            const can = s.open || preview;
            return (
              <button
                key={s.key}
                type="button"
                disabled={!can}
                aria-pressed={skin === s.key}
                onClick={() => setSkin(s.key)}
                className={
                  "flex items-center gap-2 rounded-xl border px-2 py-2 text-left transition " +
                  (skin === s.key ? "border-white/40 bg-white/10" : "border-border bg-black/25")
                }
              >
                <Character level={3} color={color} skin={s.key} locked={!can} className="h-12 w-12 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{s.ka}</span>
                  <span className="block text-[11px] leading-tight text-muted">{s.open && s.key !== "region" ? "გახსნილია" : s.how}</span>
                </span>
              </button>
            );
          })}
        </div>

        {preview && (
          <div className="mt-4 border-t border-border pt-3">
            <p className="text-xs text-muted">ტესტი: ამას მხოლოდ შენ ხედავ. ნახე ყველა დონე:</p>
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
