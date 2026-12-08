import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { mergeRegionStats, type RegionStatRow } from "@/lib/leaderboard";
import LeaderboardTabs from "@/components/LeaderboardTabs";
import { BottomNav, TopBar } from "@/components/AppNav";
import { MapCredit } from "@/components/Brand";
import type { RegionKey } from "@/lib/regions";

export const metadata: Metadata = {
  title: "რეგიონების რეიტინგი",
  description: "რომელი რეგიონია პირველი აჯიმანიაში? ნახე დღევანდელი, კვირის და საერთო რეიტინგი.",
  alternates: { canonical: "/leaderboard" },
  robots: { index: false }, // Only the home page should come up in Google.
};

export const instant = false;

export default async function LeaderboardPage() {
  const supabase = await createClient();

  const [today, week, all, { data: userData }] = await Promise.all([
    supabase.from("region_stats_today").select("*").returns<RegionStatRow[]>(),
    supabase.from("region_stats_week").select("*").returns<RegionStatRow[]>(),
    supabase.from("region_stats_all").select("*").returns<RegionStatRow[]>(),
    supabase.auth.getUser(),
  ]);

  let myRegion: RegionKey | undefined;
  if (userData.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("region")
      .eq("id", userData.user.id)
      .maybeSingle();
    myRegion = (profile?.region as RegionKey | undefined) ?? undefined;
  }

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-32">
        <TopBar />
        <div className="rise-in px-1 pt-1">
          <p className="eyebrow">Region leaderboard</p>
          <h1 className="text-3xl font-black tracking-tight">რეიტინგი</h1>
        </div>

        <LeaderboardTabs
          today={mergeRegionStats(today.data)}
          week={mergeRegionStats(week.data)}
          all={mergeRegionStats(all.data)}
          myRegion={myRegion}
        />
        <MapCredit />
      </main>
      <BottomNav />
    </>
  );
}
