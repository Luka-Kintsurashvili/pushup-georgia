import type { Metadata } from "next";
import { requireProfile } from "@/lib/supabase/getProfile";
import { nextGoal, shortDay, type MyStats } from "@/lib/myStats";
import { REGIONS } from "@/lib/regions";
import { BottomNav, TopBar } from "@/components/AppNav";
import DailyBars from "@/components/DailyBars";

export const instant = false;
export const metadata: Metadata = { title: "ჩემი სტატისტიკა · aizide.ge" };

const regionKa = (key: string | null) => REGIONS.find((r) => r.key === key)?.ka;

export default async function StatsPage() {
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase.rpc("my_stats");
  const stats = data as MyStats | null;

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-32">
        <TopBar />
        <div className="rise-in px-1 pt-1">
          <h1 className="text-3xl font-black tracking-tight">ჩემი სტატისტიკა</h1>
          <p className="truncate text-sm text-muted">
            {profile.username} · {regionKa(profile.region)}
          </p>
        </div>
        {!stats ? (
          <p className="card px-5 py-8 text-center font-bold">ვერ ჩაიტვირთა. სცადე ცოტა ხანში</p>
        ) : stats.battles === 0 ? (
          <div className="card flex flex-col items-center gap-4 px-5 py-10 text-center">
            <p className="text-lg font-extrabold">ჯერ არცერთი ბრძოლა არ გაქვს</p>
            <p className="text-sm text-muted">პირველი ბრძოლის მერე აქ შენს აჯიმანიებს, რეკორდს და მოგებებს ნახავ.</p>
            <a href="/workout/session?start=1" className="btn btn-primary">
              დაიწყე პირველი ბრძოლა
            </a>
          </div>
        ) : (
          <Stats stats={stats} />
        )}
      </main>
      <BottomNav />
    </>
  );
}

function Stats({ stats }: { stats: MyStats }) {
  const goal = nextGoal(stats.total);
  const share = stats.region_total > 0 ? Math.round((stats.region_mine / stats.region_total) * 100) : 0;
  const fights = stats.wins + stats.losses + stats.ties;

  return (
    <>
      <section className="card p-5">
        <p className="text-sm text-muted">სულ გაკეთებული აჯიმანია</p>
        <p className="mt-1 text-6xl font-black leading-none">{stats.total}</p>
        {goal && (
          <>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-gold/15">
              <div
                className="h-full rounded-full bg-gold"
                style={{ width: `${Math.max(2, goal.progress * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-muted">
              <span className="font-bold text-foreground">{goal.goal}</span>-მდე დარჩა {goal.left}
            </p>
          </>
        )}
        {share > 0 && (
          <p className="mt-1 text-sm text-muted">
            შენი წვლილი რეგიონში: <span className="font-bold text-foreground">{share}%</span>
          </p>
        )}
      </section>

      <dl className="grid grid-cols-3 gap-2">
        <Tile label="დღეს" value={stats.today} />
        <Tile label="ამ კვირაში" value={stats.week} />
        <Tile label="ამ თვეში" value={stats.month} />
        <Tile label="რეკორდი ბრძოლაში" value={stats.best} />
        <Tile label="რეკორდი დღეში" value={stats.best_day} />
        <Tile label="დღე ზედიზედ" value={stats.streak} />
      </dl>

      <section className="card p-4">
        <h2 className="mb-1 font-extrabold">ბოლო 30 დღე</h2>
        <DailyBars days={stats.days} />
      </section>

      <section className="card p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-extrabold">ბრძოლები</h2>
          {fights > 0 && (
            <p className="text-sm text-muted">
              მოგებული <span className="font-bold text-foreground">{Math.round((stats.wins / fights) * 100)}%</span>
            </p>
          )}
        </div>
        {fights > 0 ? (
          <>
            <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
              {stats.wins > 0 && <span className="bg-success" style={{ flexGrow: stats.wins }} />}
              {stats.ties > 0 && <span className="bg-gold" style={{ flexGrow: stats.ties }} />}
              {stats.losses > 0 && <span className="bg-white/25" style={{ flexGrow: stats.losses }} />}
            </div>
            <dl className="mt-3 flex gap-5 text-sm">
              <Key color="bg-success" label="მოგება" value={stats.wins} />
              {stats.ties > 0 && <Key color="bg-gold" label="ფრე" value={stats.ties} />}
              <Key color="bg-white/25" label="წაგება" value={stats.losses} />
            </dl>
          </>
        ) : (
          <p className="mt-1 text-sm text-muted">მოგება და წაგება სხვა მოთამაშეებთან ბრძოლის მერე გამოჩნდება.</p>
        )}

        <ul className="mt-4 divide-y divide-border border-t border-border">
          {stats.recent.map((r) => (
            <Recent key={r.id} battle={r} />
          ))}
        </ul>
      </section>
    </>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="card flex flex-col-reverse justify-end px-3 py-3">
      <dt className="mt-1 text-xs leading-tight text-muted">{label}</dt>
      <dd className="text-2xl font-black leading-none">{value}</dd>
    </div>
  );
}

function Key({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} aria-hidden />
      <dt className="text-muted">{label}</dt>
      <dd className="font-extrabold">{value}</dd>
    </div>
  );
}

function Recent({ battle: r }: { battle: MyStats["recent"][number] }) {
  // Bots are practice: they aren't in the wins and losses above, so don't call them that here.
  const result =
    r.kind === "bot"
      ? "ვარჯიში"
      : r.their_reps === null
        ? null
        : r.reps > r.their_reps
          ? "მოგება"
          : r.reps < r.their_reps
            ? "წაგება"
            : "ფრე";
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-bold">{r.their_name ?? (r.kind === "bot" ? "ბოტი" : "მოწინააღმდეგე")}</p>
        <p className="truncate text-xs text-muted">
          {[shortDay(r.day), regionKa(r.their_region)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="tabular font-extrabold">
          {r.reps}
          {r.their_reps !== null && <span className="text-muted"> : {r.their_reps}</span>}
        </p>
        {result && (
          <p className={"text-xs font-semibold " + (result === "მოგება" ? "text-success" : "text-muted")}>{result}</p>
        )}
      </div>
    </li>
  );
}
