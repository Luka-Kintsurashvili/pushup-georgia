export type BotDifficulty = "easy" | "medium" | "hard";

export const BOT_DIFFICULTIES: Record<
  BotDifficulty,
  /** `reps` is the bot's total in a full 30-second battle. */
  { ka: string; en: string; reps: number }
> = {
  easy: { ka: "ადვილი", en: "Easy", reps: 10 },
  medium: { ka: "საშუალო", en: "Medium", reps: 25 },
  hard: { ka: "რთული", en: "Hard", reps: 40 },
};

export function isBotDifficulty(value: string | undefined): value is BotDifficulty {
  return value === "easy" || value === "medium" || value === "hard";
}
