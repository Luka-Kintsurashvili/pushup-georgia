import { requireProfile } from "@/lib/supabase/getProfile";
import { REGIONS, type RegionKey } from "@/lib/regions";
import { mergeRegionStats, type RegionStatRow } from "@/lib/leaderboard";
import GeorgiaMap from "@/components/GeorgiaMap";
import { BottomNav, TopBar } from "@/components/AppNav";
import MyStats, { type MyStatsData } from "@/components/MyStats";
import OpenInBrowser from "@/components/OpenInBrowser";
import { BoltIcon, BotIcon, TimerIcon } from "@/components/icons";
import { BOT_DIFFICULTIES } from "@/lib/bot";

export const instant = false;

const BOT_TONES = ["text-success", "text-gold", "text-accent"];

export default async function WorkoutHubPage() {
  const { supabase, profile } = await requireProfile();

  const [{ data: todayRows }, { data: mine }] = await Promise.all([
    supabase.from("region_stats_today").select("*").returns<RegionStatRow[]>(),
    supabase.rpc("my_stats"),
  ]);

  const stats = mergeRegionStats(todayRows ?? null);
  const myRegion = profile.region as RegionKey;
  const myNames = REGIONS.find((r) => r.key === myRegion);
  const myRank = stats.findIndex((s) => s.region === myRegion) + 1;
  const myStat = stats.find((s) => s.region === myRegion);

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 pb-32">
        <TopBar />
        {/* The real browser has its own cookies, so signed-in players log in again there. */}
        <OpenInBrowser path="/login" />

        <section className="rise-in flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-[#7a1018] text-xl font-black uppercase shadow-lg shadow-accent/20">
            {profile.username.slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-extrabold leading-tight">{profile.username}</p>
            <p className="truncate text-sm font-semibold text-accent">
              {myNames?.ka} <span className="font-normal text-muted">· {myNames?.en}</span>
            </p>
          </div>
          {myRank > 0 && (
            <div className="text-right">
              <p className="tabular text-2xl font-black leading-none">#{myRank}</p>
              <p className="text-[10px] text-muted">დღეს / today</p>
            </div>
          )}
        </section>

        <a
          href="/workout/session?start=1"
          className="group relative overflow-hidden rounded-[1.4rem] bg-gradient-to-br from-[#f0343d] via-accent to-[#8d121b] p-5 shadow-[0_20px_40px_-20px_rgba(229,38,47,0.9)] transition active:scale-[0.98]"
        >
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 text-white/10"
            aria-hidden
          >
            <rect x="40" width="20" height="100" fill="currentColor" />
            <rect y="40" width="100" height="20" fill="currentColor" />
          </svg>
          <div className="relative flex items-center justify-between gap-4">
            <div>
              <p className="eyebrow !text-white/70">ცოცხალი 1 vs 1</p>
              <p className="mt-1 text-2xl font-black leading-tight text-white">მოძებნე მოწინააღმდეგე</p>
              <p className="mt-1 text-sm text-white/80">სხვა რეგიონის მოთამაშე, ერთდროულად, 30 წამი</p>
            </div>
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-accent shadow-xl transition group-hover:scale-105">
              <BoltIcon className="h-7 w-7" />
            </span>
          </div>
          <div className="relative mt-4 flex flex-wrap gap-2 text-[11px] font-semibold text-white/85">
            <span className="flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-1">
              <TimerIcon className="h-3.5 w-3.5" /> 30 წმ
            </span>
            <span className="rounded-full bg-black/20 px-2.5 py-1">რეგიონი vs რეგიონი</span>
            {myStat && myStat.totalReps > 0 && (
              <span className="rounded-full bg-black/20 px-2.5 py-1">
                {myNames?.ka} დღეს: {myStat.totalReps}
              </span>
            )}
          </div>
        </a>

        {mine && <MyStats stats={mine as MyStatsData} />}

        <section className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-base font-extrabold">საქართველო დღეს</h2>
            <span className="eyebrow">Georgia today</span>
          </div>
          <GeorgiaMap stats={stats} myRegion={myRegion} />
        </section>

        <section className="card p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold/10">
              <BotIcon className="h-5 w-5 text-gold" />
            </span>
            <div>
              <p className="font-extrabold leading-tight">ბოტთან ვარჯიში</p>
              <p className="text-xs text-muted">Practice against a bot</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(BOT_DIFFICULTIES) as (keyof typeof BOT_DIFFICULTIES)[]).map((key, i) => {
              const diff = BOT_DIFFICULTIES[key];
              return (
                <a
                  key={key}
                  href={`/workout/session?start=1&bot=${key}`}
                  className="flex flex-col items-center gap-1 rounded-xl border border-border bg-black/25 px-2 py-3 text-center transition hover:border-border-strong hover:bg-white/5 active:scale-95"
                >
                  <span className={"flex gap-0.5 " + BOT_TONES[i]} aria-hidden>
                    {[0, 1, 2].map((n) => (
                      <span key={n} className={"h-1.5 w-3 rounded-full " + (n <= i ? "bg-current" : "bg-white/10")} />
                    ))}
                  </span>
                  <span className={"text-sm font-bold " + BOT_TONES[i]}>{diff.ka}</span>
                  <span className="text-[10px] text-muted">{diff.reps} / 30 წმ</span>
                </a>
              );
            })}
          </div>
        </section>
      </main>
      <BottomNav />
    </>
  );
}
