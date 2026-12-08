import type { Match } from "@/lib/match";
import { BOT_DIFFICULTIES, type BotDifficulty } from "@/lib/bot";
import { REGIONS } from "@/lib/regions";
import type { Look } from "@/lib/look";

/**
 * A made-up opponent for when nobody is online. It lives only on this phone:
 * nothing about it is saved, so its push-ups never count for any region.
 */
const NAMES = ["luka", "giorgi", "dato", "teimuraz", "vaxo", "nugo", "gigi"];

/** Same warning a real match gives: time between "match found" and the start. */
const START_IN_MS = 7000;
const BATTLE_MS = 30_000;
/** Getting down into a plank before the first rep. */
const WARMUP_MS = 1000;

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

export type Ghost = {
  match: Match;
  look: Look;
  /** When each of its push-ups lands, in ms after the battle starts. */
  repAtMs: number[];
};

/** Like the real players of December 2026: most of them are still at the first level. */
const LOOKS: Look[] = [
  { level: 1, cape: "plain" },
  { level: 1, cape: "plain" },
  { level: 1, cape: "red" },
  { level: 2, cape: "red" },
];

/** Reps that start quick and slow down as the arms tire, with uneven gaps. */
function repSchedule(total: number): number[] {
  const span = BATTLE_MS - WARMUP_MS;
  return Array.from({ length: total }, (_, i) => {
    const jitter = (Math.random() - 0.5) * 0.4;
    return Math.round(WARMUP_MS + span * Math.pow((i + 0.5 + jitter) / total, 1.12));
  });
}

export function makeGhost(myRegion: string): Ghost {
  const difficulty = pick(Object.keys(BOT_DIFFICULTIES) as BotDifficulty[]);
  // A little under or at the difficulty's total, so the scores aren't always 10, 25 or 40.
  const total = BOT_DIFFICULTIES[difficulty].reps - Math.floor(Math.random() * 4);
  const now = Date.now();
  return {
    repAtMs: repSchedule(total),
    look: pick(LOOKS),
    match: {
      id: "ghost",
      status: "matched",
      a_user: "me",
      a_region: myRegion,
      a_name: "",
      b_user: "ghost",
      b_region: pick(REGIONS.filter((r) => r.key !== myRegion)).key,
      b_name: pick(NAMES),
      a_reps: 0,
      b_reps: 0,
      a_done: false,
      b_done: false,
      starts_at: new Date(now + START_IN_MS).toISOString(),
      winner: null,
      server_now: new Date(now).toISOString(),
      side: "a",
      duration_s: BATTLE_MS / 1000,
    },
  };
}
