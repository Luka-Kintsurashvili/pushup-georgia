import { requireProfile } from "@/lib/supabase/getProfile";
import { REGIONS, type RegionKey } from "@/lib/regions";
import type { MyStats as Stats } from "@/lib/myStats";
import { mergeRegionStats, type RegionStatRow } from "@/lib/leaderboard";
import FireChallenge from "@/components/FireChallenge";
import GeorgiaMap from "@/components/GeorgiaMap";
import { BottomNav, TopBar } from "@/components/AppNav";
import CharacterCard from "@/components/CharacterCard";
import MyStats from "@/components/MyStats";
import OpenInBrowser from "@/components/OpenInBrowser";
import PreloadBattle from "@/components/PreloadBattle";
import { BotIcon, GearIcon } from "@/components/icons";
import { BOT_DIFFICULTIES } from "@/lib/bot";
import type { Challenges } from "@/lib/challenges";
import { REGION_COLORS } from "@/lib/character";
import { parseMyCapes } from "@/lib/capeShop";
import { isTester } from "@/lib/testers";
import { MyPlaceLine } from "@/components/PlayerRanking";
import { parseMyPlace } from "@/lib/players";

export const instant = false;

const BOT_TONES = ["text-success", "text-gold", "text-accent"];

export default async function WorkoutHubPage() {
  const { supabase, profile, userId } = await requireProfile();

  const admin = isTester(userId);
  const [{ data: allRows }, { data: mine }, { data: challengeData }, { data: capeData }, { data: placeData }] = await Promise.all([
    supabase.from("region_stats_all").select("*").returns<RegionStatRow[]>(),
    supabase.rpc("my_stats"),
    supabase.rpc("my_challenges"),
    supabase.rpc("my_capes"),
    supabase.rpc("my_player_rank"),
  ]);
  const capes = parseMyCapes(capeData);
  const myPlace = parseMyPlace(placeData);

  const challenges = challengeData as Challenges | null;
  const stats = mergeRegionStats(allRows ?? null);
  const myRegion = profile.region as RegionKey;
  const myNames = REGIONS.find((r) => r.key === myRegion);
  const myRank = stats.findIndex((s) => s.region === myRegion) + 1;

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-32">
        <TopBar
          right={
            admin ? (
              <a href="/account" aria-label="პარამეტრები · Settings" className="rounded-xl p-2 text-muted transition hover:bg-white/5 hover:text-foreground">
                <GearIcon className="h-6 w-6" />
              </a>
            ) : undefined
          }
        />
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
            {myPlace && (
              <a href="/leaderboard?view=players" className="block">
                <MyPlaceLine me={myPlace} />
              </a>
            )}
          </div>
          {myRank > 0 && (
            <div className="text-right">
              <p className="tabular text-2xl font-black leading-none">#{myRank}</p>
              <p className="text-[10px] text-muted">სულ / overall</p>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-base font-extrabold">საერთო რეიტინგი</h2>
            <span className="eyebrow">Overall ranking</span>
          </div>
          <GeorgiaMap stats={stats} myRegion={myRegion} />
        </section>

        {mine && (
          <CharacterCard stats={mine as Stats} color={REGION_COLORS[myRegion]} challenges={challenges} capes={capes} shop />
        )}

        {admin && (
          <a href="/admin/capes" className="card flex items-center justify-between p-4 text-sm font-bold">
            მოსასხამის შეკვეთები <span className="text-gold">გახსენი ›</span>
          </a>
        )}

        {challenges?.fire && <FireChallenge day={challenges.day} fire={challenges.fire} />}

        {mine && <MyStats stats={mine as Stats} />}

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
      <PreloadBattle />
    </>
  );
}
