import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { mergeRegionStats, type RegionStatRow } from "@/lib/leaderboard";
import LeaderboardTabs from "@/components/LeaderboardTabs";
import { BottomNav, TopBar } from "@/components/AppNav";
import { MapCredit } from "@/components/Brand";
import type { RegionKey } from "@/lib/regions";
import PlayerRanking from "@/components/PlayerRanking";
import RankingSwitch from "@/components/RankingSwitch";
import { parseMyPlace, parseTop, type MyPlace, type TopPlayer } from "@/lib/players";
import { isTester } from "@/lib/testers";

export const metadata: Metadata = {
  title: "რეგიონების რეიტინგი",
  description: "რომელი რეგიონია პირველი აჯიმანიაში? ნახე დღევანდელი, კვირის და საერთო რეიტინგი.",
  alternates: { canonical: "/leaderboard" },
  robots: { index: false }, // Only the home page should come up in Google.
};

export const instant = false;

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const supabase = await createClient();

  const [today, week, all, { data: userData }] = await Promise.all([
    supabase.from("region_stats_today").select("*").returns<RegionStatRow[]>(),
    supabase.from("region_stats_week").select("*").returns<RegionStatRow[]>(),
    supabase.from("region_stats_all").select("*").returns<RegionStatRow[]>(),
    supabase.auth.getUser(),
  ]);

  let myRegion: RegionKey | undefined;
  let myName = "";
  // The player ranking is new: only tester accounts see it for now.
  let players: { top: TopPlayer[]; me: MyPlace | null } | null = null;
  if (userData.user) {
    const [{ data: profile }, ranking] = await Promise.all([
      supabase.from("profiles").select("region, username").eq("id", userData.user.id).maybeSingle(),
      isTester(userData.user.id) ? Promise.all([supabase.rpc("player_top10"), supabase.rpc("my_player_rank")]) : null,
    ]);
    myRegion = (profile?.region as RegionKey | undefined) ?? undefined;
    myName = profile?.username ?? "";
    if (ranking) players = { top: parseTop(ranking[0].data), me: parseMyPlace(ranking[1].data) };
  }

  const { view } = await searchParams;
  const regionTabs = (
    <LeaderboardTabs
      today={mergeRegionStats(today.data)}
      week={mergeRegionStats(week.data)}
      all={mergeRegionStats(all.data)}
      myRegion={myRegion}
    />
  );

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-32">
        <TopBar />
        <div className="rise-in px-1 pt-1">
          <p className="eyebrow">Region leaderboard</p>
          <h1 className="text-3xl font-black tracking-tight">რეიტინგი</h1>
        </div>

        {players && players.top.length > 0 ? (
          <RankingSwitch
            start={view === "players" ? "players" : "regions"}
            regions={regionTabs}
            players={<PlayerRanking top={players.top} me={players.me} myName={myName} myRegion={myRegion ?? ""} />}
          />
        ) : (
          regionTabs
        )}
        <MapCredit />
      </main>
      <BottomNav />
    </>
  );
}
