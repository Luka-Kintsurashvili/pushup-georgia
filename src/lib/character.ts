import type { RegionKey } from "@/lib/regions";

/** The player's character grows with every push-up that counted. */
export const LEVELS = [
  { at: 0, ka: "ახალწვეული" },
  { at: 50, ka: "ჯარისკაცი" },
  { at: 200, ka: "მებრძოლი" },
  { at: 500, ka: "ცეცხლოვანი" },
  { at: 1000, ka: "გოლიათი" },
  { at: 5000, ka: "ლეგენდა" },
] as const;

/** Level 1–6, and how far along the player is to the next one (0–1). */
export function levelFor(total: number) {
  const level = LEVELS.filter((l) => total >= l.at).length;
  const from = LEVELS[level - 1].at;
  const next = LEVELS[level]?.at ?? null;
  return { level, next, left: next === null ? 0 : next - total, progress: next === null ? 1 : (total - from) / (next - from) };
}

export type Skin = "region" | "robot";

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
