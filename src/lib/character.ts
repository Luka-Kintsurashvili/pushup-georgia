import type { Challenges } from "@/lib/challenges";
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

export type CapeKey = "plain" | "red" | "blue" | "silver" | "gold" | "fire" | "stars" | "imereti" | "adjara" | "tbilisi";

/** Capes, from the most common to the rarest. */
export const CAPES: {
  key: CapeKey;
  ka: string;
  how: string;
  earned: (s: Pick<MyStats, "wins" | "bot_wins">, c: Challenges | null) => boolean;
  /** Region capes are bought, not earned. Nobody has them yet: accounts in `testers.ts` see them first. */
  region?: RegionKey;
}[] = [
  { key: "plain", ka: "უბრალო", how: "ყველას აქვს", earned: () => true },
  { key: "red", ka: "წითელი", how: "მოუგე ადვილ ბოტს", earned: (s) => s.bot_wins.easy > 0 },
  { key: "blue", ka: "ლურჯი", how: "მოუგე საშუალო ბოტს", earned: (s) => s.bot_wins.medium > 0 },
  { key: "silver", ka: "ვერცხლის", how: "მოუგე რთულ ბოტს", earned: (s) => s.bot_wins.hard > 0 },
  { key: "gold", ka: "ოქროს", how: "50 მოგება", earned: (s) => s.wins >= 50 },
  { key: "fire", ka: "ცეცხლის", how: "მომავალი ჩელენჯისთვის", earned: (_, c) => c?.fire?.won ?? false },
  { key: "stars", ka: "კოსმოსის", how: "მომავალი ჩელენჯისთვის", earned: () => false },
  { key: "imereti", ka: "იმერეთის", how: "5 ლარი", earned: () => false, region: "imereti" },
  { key: "adjara", ka: "აჭარის", how: "5 ლარი", earned: () => false, region: "adjara" },
  { key: "tbilisi", ka: "თბილისის", how: "5 ლარი", earned: () => false, region: "tbilisi" },
];

/** The region capes, for previewing them before they can be bought. */
export const REGION_CAPES = CAPES.filter((c) => c.region).map((c) => c.key);
export const isRegionCape = (cape: CapeKey | null | undefined) => !!cape && REGION_CAPES.includes(cape);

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
