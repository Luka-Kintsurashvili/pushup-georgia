import type { MyStats } from "@/lib/myStats";
import type { RegionKey } from "@/lib/regions";

/** The player's character grows a little at every level, so there is always room for a bigger one. */
export const LEVELS = [
  { at: 0, ka: "ახალბედა" },
  { at: 100, ka: "მოვარჯიშე" },
  { at: 200, ka: "ჯარისკაცი" },
  { at: 500, ka: "მებრძოლი" },
  { at: 1000, ka: "მეომარი" },
  { at: 2500, ka: "რაინდი" },
  { at: 5000, ka: "გმირი" },
  { at: 10000, ka: "ფალავანი" },
  { at: 25000, ka: "გოლიათი" },
  { at: 50000, ka: "ტიტანი" },
  { at: 100000, ka: "ლეგენდა" },
] as const;

/** Level 1–11, and how far along the player is to the next one (0–1). */
export function levelFor(total: number) {
  const level = LEVELS.filter((l) => total >= l.at).length;
  const from = LEVELS[level - 1].at;
  const next = LEVELS[level]?.at ?? null;
  return { level, next, left: next === null ? 0 : next - total, progress: next === null ? 1 : (total - from) / (next - from) };
}

export type CapeKey = "plain" | "red" | "blue" | "silver" | "gold" | "fire" | "stars";
type Done = Pick<MyStats, "battles" | "wins" | "best" | "best_day">;

/** Capes, from the most common to the rarest. */
export const CAPES: { key: CapeKey; ka: string; how: string; earned: (s: Done) => boolean }[] = [
  { key: "plain", ka: "უბრალო", how: "პირველი ბრძოლა", earned: (s) => s.battles > 0 },
  { key: "red", ka: "წითელი", how: "პირველი მოგება", earned: (s) => s.wins >= 1 },
  { key: "blue", ka: "ლურჯი", how: "30 ერთ ბრძოლაში", earned: (s) => s.best >= 30 },
  { key: "silver", ka: "ვერცხლის", how: "100 ერთ დღეში", earned: (s) => s.best_day >= 100 },
  { key: "gold", ka: "ოქროს", how: "40 ერთ ბრძოლაში", earned: (s) => s.best >= 40 },
  { key: "fire", ka: "ცეცხლის", how: "500 ერთ დღეში", earned: (s) => s.best_day >= 500 },
  { key: "stars", ka: "კოსმოსის", how: "25 მოგება", earned: (s) => s.wins >= 25 },
];

/** The same colours as in the videos. */
export const REGION_COLORS: Record<RegionKey, string> = {
  imereti: "#ffcc3d",
  tbilisi: "#ff3b46",
  samegrelo_zemo_svaneti: "#ff8f2e",
  kakheti: "#b061ff",
  racha_lechkhumi: "#34d399",
  adjara: "#4db4ff",
  samtskhe_javakheti: "#ff6fb1",
  kvemo_kartli: "#7d8cff",
  shida_kartli: "#2fd6c6",
  guria: "#9be04a",
  mtskheta_mtianeti: "#c9d1ff",
  abkhazia: "#ffa07a",
};
