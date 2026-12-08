import type { ReactNode } from "react";
import { CapePicture } from "@/components/Cape";
import type { CapeKey } from "@/lib/character";
import { FIRE_DAYS, FIRE_REPS, phase, type Challenges } from "@/lib/challenges";
import { shortDay } from "@/lib/myStats";
import { REGIONS, type RegionKey } from "@/lib/regions";

const regionName = (key: string) => REGIONS.find((r) => r.key === key)?.ka ?? key;

function Challenge({ cape, title, when, rule, color, children }: { cape: CapeKey; title: string; when: string; rule: string; color: string; children?: ReactNode }) {
  return (
    <section className="card p-4" style={{ background: `radial-gradient(90% 90% at 0% 0%, color-mix(in srgb, ${color} 18%, transparent), transparent), var(--surface)` }}>
      <div className="flex items-center gap-3">
        <CapePicture cape={cape} className="h-24 w-24 shrink-0" />
        <div className="min-w-0">
          <h2 className="text-lg font-black leading-tight">{title}</h2>
          <p className="mt-0.5 text-sm font-bold" style={{ color }}>
            {when}
          </p>
          <p className="mt-1.5 text-sm leading-snug text-muted">{rule}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function dates(day: string, c: { starts_on: string; ends_on: string }) {
  const p = phase(day, c);
  if (p === "over") return "დასრულდა";
  return p === "soon" ? `იწყება: ${shortDay(c.starts_on)}` : `ბოლო დღე: ${shortDay(c.ends_on)}`;
}

/** The challenges for the fire and cosmos capes, with the player's own progress. */
export default function ChallengesCard({ challenges, myRegion }: { challenges: Challenges; myRegion: RegionKey }) {
  const { day, fire, cosmos } = challenges;
  const fireOn = fire && phase(day, fire) === "on" && !fire.won;
  const cosmosPhase = cosmos && phase(day, cosmos);
  const leader = cosmos?.leaders.find((l) => l.region === myRegion);

  return (
    <>
      {fire && (
        <Challenge
          cape="fire"
          title="7 ცეცხლოვანი დღე"
          when={fire.won ? "მოსასხამი შენია!" : dates(day, fire)}
          rule={`გააკეთე ${FIRE_REPS} აჯიმანია ყოველდღე, ${FIRE_DAYS} დღე ზედიზედ. თუ ერთ დღეს გამოტოვებ, თავიდან იწყებ.`}
          color="#ff8a3d"
        >
          {fireOn && (
            <>
              <div className="mt-4 grid grid-cols-7 gap-1.5" role="img" aria-label={`${fire.run} / ${FIRE_DAYS}`}>
                {Array.from({ length: FIRE_DAYS }, (_, i) => (
                  <span
                    key={i}
                    className={"flex h-9 items-center justify-center rounded-lg text-sm font-black " + (i < fire.run ? "text-[#2a0a00]" : "bg-white/10 text-muted")}
                    style={i < fire.run ? { background: "linear-gradient(180deg, #ffd43b, #ff6a1a)" } : undefined}
                  >
                    {i + 1}
                  </span>
                ))}
              </div>
              <p className="mt-2.5 text-sm text-muted">
                {fire.today >= FIRE_REPS ? (
                  <span className="font-bold text-success">დღეს შესრულებულია. დაბრუნდი ხვალ!</span>
                ) : (
                  <>
                    დღეს დარჩა <span className="font-bold text-foreground">{FIRE_REPS - fire.today}</span> აჯიმანია
                  </>
                )}
              </p>
            </>
          )}
        </Challenge>
      )}

      {cosmos && (
        <Challenge
          cape="stars"
          title="რეგიონის უძლიერესი"
          when={cosmos.won ? "მოსასხამი შენია!" : cosmosPhase === "over" && !cosmos.confirmed ? "დასრულდა, ვამოწმებთ შედეგებს" : dates(day, cosmos)}
          rule="ერთ კვირაში ყველაზე მეტი აჯიმანია გააკეთე შენს რეგიონში. 12 რეგიონი, მხოლოდ 12 მოსასხამი."
          color="#a98bff"
        >
          {cosmosPhase !== "soon" && (
            <>
              <dl className="mt-4 grid grid-cols-2 gap-2">
                <div className="min-w-0 rounded-xl bg-black/30 px-3 py-2.5">
                  <dt className="text-xs text-muted">{cosmosPhase === "on" ? "ლიდერი შენს რეგიონში" : "პირველი შენს რეგიონში"}</dt>
                  <dd className="mt-0.5 truncate font-extrabold">{leader ? leader.name : "ჯერ არავინ"}</dd>
                  <dd className="text-sm text-muted">{leader?.reps ?? 0} აჯიმანია</dd>
                </div>
                <div className="rounded-xl bg-black/30 px-3 py-2.5">
                  <dt className="text-xs text-muted">შენ</dt>
                  <dd className="mt-0.5 font-extrabold">{cosmos.place ? `#${cosmos.place}` : "–"}</dd>
                  <dd className="text-sm text-muted">{cosmos.mine} აჯიმანია</dd>
                </div>
              </dl>
              {cosmos.leaders.length > 0 && (
                <details className="mt-3">
                  <summary className="cursor-pointer py-1 text-sm font-bold">ყველა რეგიონი</summary>
                  <ul className="mt-1 divide-y divide-border">
                    {cosmos.leaders.map((l) => (
                      <li key={l.region} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <span className="min-w-0">
                          <span className="block truncate font-bold">{l.name}</span>
                          <span className="block text-xs text-muted">{regionName(l.region)}</span>
                        </span>
                        <span className="shrink-0 font-black">{l.reps}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
        </Challenge>
      )}
    </>
  );
}
