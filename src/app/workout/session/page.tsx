import { requireProfile } from "@/lib/supabase/getProfile";
import { REGIONS, regionLabel } from "@/lib/regions";
import { ArrowLeftIcon, TrophyIcon } from "@/components/icons";
import PoseCounter from "@/components/PoseCounter";
import { isBotDifficulty } from "@/lib/bot";
import { isTester } from "@/lib/testers";

export const instant = false;

export default async function WorkoutSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string; bot?: string }>;
}) {
  const { profile, userId } = await requireProfile();
  const { start, bot } = await searchParams;
  const botDifficulty = isBotDifficulty(bot) ? bot : null;
  const regionShortLabel = REGIONS.find((r) => r.key === profile.region)?.ka ?? profile.region;

  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      <header className="mx-auto flex w-full max-w-md shrink-0 items-center justify-between px-4 pb-1 pt-3">
        <a
          href="/workout"
          aria-label="უკან / Back"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white/5 text-muted transition hover:text-foreground"
        >
          <ArrowLeftIcon className="h-5 w-5" />
        </a>
        <div className="min-w-0 text-center">
          <h1 className="truncate text-base font-extrabold leading-tight">{profile.username}</h1>
          <p className="truncate text-xs font-semibold leading-tight text-accent">{regionShortLabel}</p>
        </div>
        <a
          href="/leaderboard"
          aria-label="რეიტინგი / Leaderboard"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white/5 text-muted transition hover:text-gold"
        >
          <TrophyIcon className="h-5 w-5" />
        </a>
      </header>
      <div className="min-h-0 flex-1">
        <PoseCounter
          region={profile.region}
          regionLabel={regionLabel(profile.region)}
          autoStart={start === "1"}
          botDifficulty={botDifficulty}
          checkBody
          phoneSetup
          showTestNumbers={isTester(userId)}
          looseRules
          showDayLimit={isTester(userId)}
        />
      </div>
    </main>
  );
}
