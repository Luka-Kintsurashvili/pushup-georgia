import type { ReactNode } from "react";
import { CapePicture } from "@/components/Cape";
import type { CapeKey } from "@/lib/character";
import { FIRE_DAYS, FIRE_REPS, phase, type Challenges } from "@/lib/challenges";
import { shortDay } from "@/lib/myStats";

function Challenge({ cape, title, when, color, children }: { cape: CapeKey; title: string; when: string; color: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <CapePicture cape={cape} className="h-14 w-14 shrink-0" />
      <div className="min-w-0 flex-1 text-[13px] leading-snug text-muted">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[15px] font-extrabold leading-tight text-foreground">{title}</h3>
          <span className="shrink-0 text-xs font-bold" style={{ color }}>
            {when}
          </span>
        </div>
        {children}
      </div>
    </li>
  );
}

function dates(day: string, c: { starts_on: string; ends_on: string; won: boolean }) {
  if (c.won) return "მოგებულია!";
  const p = phase(day, c);
  return p === "over" ? "დასრულდა" : p === "soon" ? `${shortDay(c.starts_on)}-დან` : `${shortDay(c.ends_on)}-მდე`;
}

/** The challenges for the fire and cosmos capes, with the player's own progress. Kept short: the main tab is long already. */
export default function ChallengesCard({ challenges }: { challenges: Challenges }) {
  const { day, fire, cosmos } = challenges;
  if (!fire && !cosmos) return null;

  return (
    <section className="card px-4 pb-1 pt-4">
      <h2 className="font-extrabold">ჩელენჯები</h2>
      <ul className="divide-y divide-border">
        {fire && (
          <Challenge cape="fire" title="7 ცეცხლოვანი დღე" when={dates(day, fire)} color="#ff8a3d">
            {phase(day, fire) === "on" && !fire.won ? (
              <>
                <div className="my-1.5 grid grid-cols-7 gap-1" role="img" aria-label={`${fire.run} / ${FIRE_DAYS}`}>
                  {Array.from({ length: FIRE_DAYS }, (_, i) => (
                    <span key={i} className={"h-2 rounded-full " + (i < fire.run ? "bg-[#ff8a3d]" : "bg-white/10")} />
                  ))}
                </div>
                {fire.today >= FIRE_REPS ? (
                  <p className="font-bold text-success">დღეს შესრულებულია</p>
                ) : (
                  <p>
                    დღეს დარჩა <b className="text-foreground">{FIRE_REPS - fire.today}</b> აჯიმანია
                  </p>
                )}
              </>
            ) : (
              <p className="mt-1">
                {FIRE_REPS} აჯიმანია დღეში, {FIRE_DAYS} დღე ზედიზედ
              </p>
            )}
          </Challenge>
        )}
        {cosmos && (
          <Challenge cape="stars" title="რეგიონის #1" when={dates(day, cosmos)} color="#a98bff">
            {phase(day, cosmos) === "soon" || !cosmos.leader ? (
              <p className="mt-1">კვირაში ყველაზე მეტი აჯიმანია</p>
            ) : (
              <>
                <p className="mt-1 flex justify-between gap-2">
                  <span className="truncate">
                    #1 <b className="text-foreground">{cosmos.leader.name}</b>
                  </span>
                  <b className="text-foreground">{cosmos.leader.reps}</b>
                </p>
                {cosmos.place !== 1 && (
                  <p className="flex justify-between gap-2">
                    <span>{cosmos.place ? `#${cosmos.place} ` : ""}შენ</span>
                    <b className="text-foreground">{cosmos.mine}</b>
                  </p>
                )}
                {phase(day, cosmos) === "over" && !cosmos.confirmed && <p>ვამოწმებთ შედეგებს</p>}
              </>
            )}
          </Challenge>
        )}
      </ul>
    </section>
  );
}
