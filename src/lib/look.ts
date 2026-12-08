import { CAPES, LEVELS, REGION_COLORS, type CapeKey } from "@/lib/character";
import type { BotDifficulty } from "@/lib/bot";
import type { RegionKey } from "@/lib/regions";

/** What a player's character looks like to others: how big it is and which cape it wears. */
export type Look = { level: number; cape: CapeKey | null };

/** For a phone that doesn't say. Everyone has the plain cape. */
export const BEGINNER: Look = { level: 1, cape: "plain" };

/** Bots have no cape: those are for players. */
export const BOT_LOOKS: Record<BotDifficulty, Look> = {
  easy: { level: 2, cape: null },
  medium: { level: 5, cape: null },
  hard: { level: 8, cape: null },
};

export const lookColor = (region: string | null | undefined) => REGION_COLORS[region as RegionKey] ?? "#f6c945";

/** Looks come from other phones and from storage, so anything can be in there. */
export function parseLook(value: unknown): Look | null {
  const { level, cape } = (value ?? {}) as Record<string, unknown>;
  if (typeof level !== "number" || !Number.isInteger(level) || level < 1 || level > LEVELS.length) return null;
  const known = CAPES.find((c) => c.key === cape);
  return known ? { level, cape: known.key } : null;
}

// The main tab works the look out from the player's stats and leaves it here for the
// battle screen, which then doesn't have to ask the database again.
const SAVED = "aizide-look";

export function saveLook(look: Look) {
  try {
    localStorage.setItem(SAVED, JSON.stringify(look));
  } catch {
    // Private mode: others see a beginner.
  }
}

export function savedLook(): Look {
  try {
    return parseLook(JSON.parse(localStorage.getItem(SAVED) ?? "null")) ?? BEGINNER;
  } catch {
    return BEGINNER;
  }
}
