export type BotDifficulty = "easy" | "medium" | "hard";

export const BOT_DIFFICULTIES: Record<
  BotDifficulty,
  { ka: string; en: string; repsPerMinute: number }
> = {
  easy: { ka: "ადვილი", en: "Easy", repsPerMinute: 18 },
  medium: { ka: "საშუალო", en: "Medium", repsPerMinute: 32 },
  hard: { ka: "რთული", en: "Hard", repsPerMinute: 48 },
};

export function isBotDifficulty(value: string | undefined): value is BotDifficulty {
  return value === "easy" || value === "medium" || value === "hard";
}
