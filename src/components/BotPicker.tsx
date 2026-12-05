"use client";

import { useState } from "react";
import { BOT_DIFFICULTIES, type BotDifficulty } from "@/lib/bot";
import { BotIcon } from "@/components/icons";

const DURATIONS = [30, 60, 90];

export default function BotPicker() {
  const [difficulty, setDifficulty] = useState<BotDifficulty>("medium");
  const [duration, setDuration] = useState(30);

  return (
    <div className="rounded-xl border border-border bg-surface-raised px-4 py-5">
      <div className="mb-3 flex items-center gap-2">
        <BotIcon className="h-6 w-6 text-gold" />
        <div>
          <p className="font-semibold">ბოტთან თამაში</p>
          <p className="text-xs text-muted">Play against a bot</p>
        </div>
      </div>

      <p className="mb-1.5 text-[11px] font-medium text-muted">სირთულე / Difficulty</p>
      <div className="mb-3 grid grid-cols-3 gap-2">
        {(Object.keys(BOT_DIFFICULTIES) as BotDifficulty[]).map((key) => {
          const diff = BOT_DIFFICULTIES[key];
          const selected = difficulty === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setDifficulty(key)}
              className={
                "flex flex-col items-center gap-0.5 rounded-lg border px-2 py-2.5 text-center transition " +
                (selected
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-border bg-surface hover:bg-black/20")
              }
            >
              <span className="text-sm font-semibold">{diff.ka}</span>
              <span className="text-[11px] text-muted">{diff.en}</span>
            </button>
          );
        })}
      </div>

      <p className="mb-1.5 text-[11px] font-medium text-muted">ხანგრძლივობა / Duration</p>
      <div className="mb-4 grid grid-cols-3 gap-2">
        {DURATIONS.map((d) => {
          const selected = duration === d;
          return (
            <button
              key={d}
              type="button"
              onClick={() => setDuration(d)}
              className={
                "rounded-lg border px-2 py-2 text-sm font-semibold transition " +
                (selected
                  ? "border-gold bg-gold/15 text-gold"
                  : "border-border bg-surface hover:bg-black/20")
              }
            >
              {d}წმ
            </button>
          );
        })}
      </div>

      <a
        href={`/workout/session?start=1&bot=${difficulty}&duration=${duration}`}
        className="flex items-center justify-center rounded-lg bg-accent px-4 py-2.5 font-semibold text-accent-foreground transition hover:bg-accent-hover"
      >
        დაწყება / Start fight
      </a>
    </div>
  );
}
