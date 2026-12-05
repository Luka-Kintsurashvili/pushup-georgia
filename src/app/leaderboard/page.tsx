import { createClient } from "@/lib/supabase/server";
import { mergeRegionStats, type RegionStatRow } from "@/lib/leaderboard";
import LeaderboardTabs from "@/components/LeaderboardTabs";

export const instant = false;

export default async function LeaderboardPage() {
  const supabase = await createClient();

  const [today, week, all] = await Promise.all([
    supabase.from("region_stats_today").select("*").returns<RegionStatRow[]>(),
    supabase.from("region_stats_week").select("*").returns<RegionStatRow[]>(),
    supabase.from("region_stats_all").select("*").returns<RegionStatRow[]>(),
  ]);

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-4 py-10">
      <div className="text-center">
        <h1 className="text-2xl font-bold">ლიდერბორდი</h1>
        <p className="text-sm text-muted">Region leaderboard</p>
      </div>

      <LeaderboardTabs
        today={mergeRegionStats(today.data)}
        week={mergeRegionStats(week.data)}
        all={mergeRegionStats(all.data)}
      />

      <a
        href="/workout"
        className="mx-auto rounded-lg border border-border px-5 py-2.5 text-center font-semibold transition hover:bg-surface"
      >
        ვარჯიშზე დაბრუნება / Back to workout
      </a>
    </main>
  );
}
