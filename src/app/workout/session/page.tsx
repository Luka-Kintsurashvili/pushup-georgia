import { requireProfile } from "@/lib/supabase/getProfile";
import { regionLabel } from "@/lib/regions";
import PoseCounter from "@/components/PoseCounter";
import { isBotDifficulty } from "@/lib/bot";

export const instant = false;

export default async function WorkoutSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string; bot?: string }>;
}) {
  const { profile } = await requireProfile();
  const { start, bot } = await searchParams;
  const botDifficulty = isBotDifficulty(bot) ? bot : null;

  return (
    <main className="min-h-screen">
      <header className="flex items-center justify-between px-4 pt-6">
        <a href="/workout" className="w-16 text-xs font-medium text-muted underline">
          უკან
        </a>
        <div className="text-center">
          <h1 className="text-xl font-bold">{profile.username}</h1>
          <p className="text-sm text-accent">{regionLabel(profile.region)}</p>
        </div>
        <a href="/leaderboard" className="w-16 text-right text-xs font-medium text-muted underline">
          ლიდერბორდი
        </a>
      </header>
      <PoseCounter
        regionLabel={regionLabel(profile.region)}
        autoStart={start === "1"}
        botDifficulty={botDifficulty}
      />
    </main>
  );
}
