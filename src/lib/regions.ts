export type RegionKey =
  | "abkhazia"
  | "tbilisi"
  | "adjara"
  | "guria"
  | "imereti"
  | "kakheti"
  | "kvemo_kartli"
  | "mtskheta_mtianeti"
  | "racha_lechkhumi"
  | "samegrelo_zemo_svaneti"
  | "samtskhe_javakheti"
  | "shida_kartli";

export const REGIONS: { key: RegionKey; ka: string; en: string }[] = [
  { key: "tbilisi", ka: "თბილისი", en: "Tbilisi" },
  { key: "adjara", ka: "აჭარა", en: "Adjara" },
  { key: "guria", ka: "გურია", en: "Guria" },
  { key: "imereti", ka: "იმერეთი", en: "Imereti" },
  { key: "kakheti", ka: "კახეთი", en: "Kakheti" },
  { key: "kvemo_kartli", ka: "ქვემო ქართლი", en: "Kvemo Kartli" },
  { key: "mtskheta_mtianeti", ka: "მცხეთა-მთიანეთი", en: "Mtskheta-Mtianeti" },
  {
    key: "racha_lechkhumi",
    ka: "რაჭა-ლეჭხუმი და ქვემო სვანეთი",
    en: "Racha-Lechkhumi & Kvemo Svaneti",
  },
  {
    key: "samegrelo_zemo_svaneti",
    ka: "სამეგრელო-ზემო სვანეთი",
    en: "Samegrelo-Zemo Svaneti",
  },
  { key: "samtskhe_javakheti", ka: "სამცხე-ჯავახეთი", en: "Samtskhe-Javakheti" },
  { key: "shida_kartli", ka: "შიდა ქართლი", en: "Shida Kartli" },
  { key: "abkhazia", ka: "აფხაზეთი", en: "Abkhazia" },
];

/**
 * Regions a new player can pick at signup. Abkhazia is on the map and the
 * leaderboard, but the database's profiles_region_check doesn't accept it yet
 * (migration 20261206120000_abkhazia_region.sql), so it stays out of signup
 * until that's applied.
 */
export const SIGNUP_REGIONS = REGIONS.filter((r) => r.key !== "abkhazia");

/** Short name for tight spots (map labels, chips). */
export function regionShort(key: string): { ka: string; en: string } {
  const r = REGIONS.find((x) => x.key === key);
  if (!r) return { ka: key, en: key };
  return { ka: r.ka.split(/[-\s]/)[0], en: r.en.split(/[-\s&]/)[0] };
}

export function regionLabel(key: string): string {
  const region = REGIONS.find((r) => r.key === key);
  return region ? `${region.ka} / ${region.en}` : key;
}
