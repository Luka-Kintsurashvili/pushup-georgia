/** What my_stats() returns (see migration 20261207130000_my_stats.sql). */
export type MyStats = {
  today: number;
  week: number;
  month: number;
  total: number;
  /** Most push-ups in one battle. */
  best: number;
  battles: number;
  wins: number;
  losses: number;
  ties: number;
  /** Times each practice bot was beaten. Missing until the database function sends it. */
  bot_wins?: { easy: number; medium: number; hard: number };
  best_day: number;
  /** Days in a row with at least one push-up. */
  streak: number;
  region_total: number;
  region_mine: number;
  /** The last 30 days, oldest first. */
  days: { day: string; reps: number }[];
  recent: {
    id: number;
    day: string;
    reps: number;
    kind: "player" | "bot";
    /** Null for battles from before results were saved. */
    their_reps: number | null;
    their_name: string | null;
    their_region: string | null;
  }[];
};

const GOALS = [50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];

/** The next round number to aim for, and how far along the player is (0–1). */
export function nextGoal(total: number): { goal: number; left: number; progress: number } | null {
  const goal = GOALS.find((g) => g > total);
  if (!goal) return null;
  const from = GOALS.filter((g) => g <= total).at(-1) ?? 0;
  return { goal, left: goal - total, progress: (total - from) / (goal - from) };
}

const MONTHS = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];

/** "2026-12-07" → "7 დეკ" */
export function shortDay(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}
