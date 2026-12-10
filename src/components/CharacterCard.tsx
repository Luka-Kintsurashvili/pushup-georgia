"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import BuyCape from "@/components/BuyCape";
import { CapePicture } from "@/components/Cape";
import Character from "@/components/Character";
import { CAPES, LEVELS, isRegionCape, levelFor, type CapeKey } from "@/lib/character";
import type { Challenges } from "@/lib/challenges";
import { paidCapes, type MyCapes } from "@/lib/capeShop";
import { saveLook } from "@/lib/look";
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
  challenges = null,
  capes = null,
  shop = false,
}: {
  stats: Pick<MyStats, "total" | "wins" | "bot_wins">;
  color: string;
  challenges?: Challenges | null;
  /** The player's region capes and orders, from my_capes(). */
  capes?: MyCapes | null;
  /** Show the region capes that can be bought. Only accounts in `testers.ts` until it opens for everyone. */
  shop?: boolean;
}) {
  const mine = levelFor(stats.total);
  const owned = paidCapes(capes);
  const [buying, setBuying] = useState<CapeKey | null>(null);
  // Region capes are not shown to players who can't buy them yet, unless they own one.
  const shown = CAPES.filter((c) => !c.region || owned.includes(c.key) || (shop && !!capes));
  const earned = shown.filter((c) => c.earned(stats, challenges) || owned.includes(c.key)).map((c) => c.key);
  const saved = useSyncExternalStore(never, readSaved, () => null);
  const [picked, setPicked] = useState<CapeKey | null>(null);
  const [back, setBack] = useState(false);
  // The best cape the player has, until they choose another one.
  const cape = picked ?? earned.find((k) => k === saved) ?? earned.filter((k) => !isRegionCape(k)).at(-1) ?? "plain";

  // What the opponent will see in the next battle.
  useEffect(() => saveLook({ level: mine.level, cape }), [mine.level, cape]);

  function pick(key: CapeKey) {
    setPicked(key);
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
          <h2 className="text-2xl font-black leading-tight">{LEVELS[mine.level - 1].ka}</h2>
          <p className="shrink-0 text-base font-extrabold" style={{ color }}>
            დონე {mine.level}
          </p>
        </div>
        <div className="relative">
          <Character level={mine.level} color={color} cape={cape} back={back} className="mx-auto h-72 w-72" />
          <button type="button" onClick={() => setBack(!back)} className="absolute right-4 top-2 rounded-full border border-border bg-black/60 px-3 py-2 text-xs font-bold">
            შემოაბრუნე
          </button>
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
            {earned.length} / {shown.length}
          </span>
        </div>
        <div className="-mx-4 mt-2 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {shown.map((c) => {
            const has = earned.includes(c.key);
            const forSale = !has && !!c.region;
            const waiting = forSale && capes?.orders.some((o) => o.cape === c.key && o.status === "pending");
            return (
              <button
                key={c.key}
                type="button"
                disabled={!has && !forSale}
                aria-pressed={cape === c.key}
                onClick={() => (has ? pick(c.key) : setBuying(buying === c.key ? null : c.key))}
                className={
                  "flex w-28 shrink-0 snap-start flex-col items-center rounded-xl border px-1.5 pb-2.5 pt-2 text-center transition " +
                  (cape === c.key ? "border-white/50 bg-white/10" : "border-border bg-black/25")
                }
              >
                <CapePicture cape={c.key} className={"h-24 w-24 " + (has ? "" : "opacity-45")} />
                <span className="mt-1 text-[13px] font-bold leading-tight">{c.ka}</span>
                <span className={"mt-0.5 text-[11px] leading-tight " + (has ? "text-success" : forSale ? "font-bold text-gold" : "text-muted")}>
                  {has ? "გახსნილია" : waiting ? "გადახდას ელოდება" : c.key === "fire" && challenges?.fire ? "მოიგე ჩელენჯი" : c.how}
                </span>
              </button>
            );
          })}
        </div>
        {buying && capes && <BuyCape key={buying} cape={buying} mine={capes} />}
        <p className="mt-2 text-sm leading-snug text-muted">
          <span className="font-bold text-foreground">ცეცხლის და კოსმოსის მოსასხამები</span> უნიკალურია და ანათებს. მათ მხოლოდ ჩელენჯებში მოიგებ.
        </p>
      </div>
    </section>
  );
}
