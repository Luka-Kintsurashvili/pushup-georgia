import { requireProfile } from "@/lib/supabase/getProfile";
import { regionLabel } from "@/lib/regions";
import PoseCounter from "@/components/PoseCounter";
import { isBotDifficulty } from "@/lib/bot";

export const instant = false;

export default async function WorkoutSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string; bot?: string; duration?: string }>;
}) {
  const { profile } = await requireProfile();
  const { start, bot, duration } = await searchParams;
  const botDifficulty = isBotDifficulty(bot) ? bot : null;
  const parsedDuration = duration ? parseInt(duration, 10) : NaN;
  const durationS = botDifficulty && Number.isFinite(parsedDuration) && parsedDuration > 0 ? parsedDuration : null;

  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between px-4 pb-2 pt-3">
        <a href="/workout" className="w-16 text-xs font-medium text-muted underline">
          უკან
        </a>
        <div className="text-center">
          <h1 className="text-base font-bold leading-tight">{profile.username}</h1>
          <p className="text-xs leading-tight text-accent">{regionLabel(profile.region)}</p>
        </div>
        <a href="/leaderboard" className="w-16 text-right text-xs font-medium text-muted underline">
          ლიდერბორდი
        </a>
      </header>
      <div className="min-h-0 flex-1">
        <PoseCounter
          regionLabel={regionLabel(profile.region)}
          autoStart={start === "1"}
          botDifficulty={botDifficulty}
          durationS={durationS}
        />
      </div>
    </main>
  );
}
