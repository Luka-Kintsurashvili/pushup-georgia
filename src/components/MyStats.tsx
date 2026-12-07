export type MyStatsData = { today: number; total: number; best: number };

const GOALS = [50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];

/** The player's own push-ups: today, all time, best battle, and how far the next goal is. */
export default function MyStats({ stats }: { stats: MyStatsData }) {
  const { today, total, best } = stats;
  const goal = GOALS.find((g) => g > total);
  const from = GOALS.filter((g) => g <= total).at(-1) ?? 0;

  return (
    <section className="card p-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-muted">შენი აჯიმანია დღეს</p>
          <p className="tabular mt-1 text-5xl font-black leading-none text-accent">{today}</p>
        </div>
        <dl className="flex gap-5 text-right">
          <div>
            <dt className="text-[11px] text-muted">რეკორდი</dt>
            <dd className="tabular text-xl font-extrabold leading-tight">{best}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted">სულ</dt>
            <dd className="tabular text-xl font-extrabold leading-tight text-gold">{total}</dd>
          </div>
        </dl>
      </div>
      {goal && (
        <>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent to-gold"
              style={{ width: `${Math.max(3, ((total - from) / (goal - from)) * 100)}%` }}
            />
          </div>
          <p className="tabular mt-1.5 text-xs text-muted">
            <span className="font-bold text-foreground">{goal}</span>-მდე დარჩა {goal - total}
          </p>
        </>
      )}
    </section>
  );
}
