import { CapePicture } from "@/components/Cape";
import { FIRE_DAYS, FIRE_REPS, type Challenges } from "@/lib/challenges";
import { shortDay } from "@/lib/myStats";

/** The challenge for the fire cape, with the player's own progress. Kept short: the main tab is long already. */
export default function FireChallenge({ day, fire }: { day: string; fire: NonNullable<Challenges["fire"]> }) {
  // "YYYY-MM-DD" strings sort like dates.
  const soon = day < fire.starts_on;
  const over = day > fire.ends_on;
  const when = fire.won ? "მოგებულია!" : over ? "დასრულდა" : soon ? `${shortDay(fire.starts_on)}-დან` : `${shortDay(fire.ends_on)}-მდე`;

  return (
    <section className="card flex items-center gap-2.5 p-4">
      <CapePicture cape="fire" className="-ml-1 h-14 w-14 shrink-0" />
      <div className="min-w-0 flex-1 text-[13px] leading-snug text-muted">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-extrabold leading-tight text-foreground">7 ცეცხლოვანი დღე</h2>
          <span className="shrink-0 text-xs font-bold text-[#ff8a3d]">{when}</span>
        </div>
        <p className="mt-1">
          {FIRE_REPS} აჯიმანია დღეში, {FIRE_DAYS} დღე ზედიზედ
        </p>
        {!soon && !over && !fire.won && (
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
        )}
      </div>
    </section>
  );
}
