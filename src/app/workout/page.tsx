import { requireProfile } from "@/lib/supabase/getProfile";
import { regionLabel } from "@/lib/regions";
import { mergeRegionStats, type RegionStatRow } from "@/lib/leaderboard";
import GeorgiaMap from "@/components/GeorgiaMap";
import { CameraIcon, ChartIcon } from "@/components/icons";
import BotPicker from "@/components/BotPicker";

export const instant = false;

export default async function WorkoutHubPage() {
  const { supabase, profile } = await requireProfile();

  const { data: todayRows } = await supabase
    .from("region_stats_today")
    .select("*")
    .returns<RegionStatRow[]>();

  const stats = mergeRegionStats(todayRows ?? null);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{profile.username}</h1>
          <p className="text-sm text-accent">{regionLabel(profile.region)}</p>
        </div>
      </header>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-muted">
          საქართველო დღეს / Georgia today
        </h2>
        <GeorgiaMap stats={stats} />
      </section>

      <section className="grid grid-cols-2 gap-3">
        <a
          href="/workout/session?start=1"
          className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface-raised px-4 py-7 text-center transition hover:bg-surface"
        >
          <CameraIcon className="h-7 w-7 text-accent" />
          <span className="font-semibold">შეჯიბრი</span>
          <span className="text-xs text-muted">Compete</span>
        </a>
        <a
          href="/leaderboard"
          className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface-raised px-4 py-7 text-center transition hover:bg-surface"
        >
          <ChartIcon className="h-7 w-7 text-gold" />
          <span className="font-semibold">ლიდერბორდი</span>
          <span className="text-xs text-muted">Leaderboard & graphs</span>
        </a>
      </section>

      <section>
        <BotPicker />
      </section>
    </main>
  );
}
