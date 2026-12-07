import { REGIONS, type RegionKey } from "@/lib/regions";

export type RegionStatRow = {
  region: string;
  total_reps: number;
  active_players: number;
};

export type RegionStat = {
  region: RegionKey;
  totalReps: number;
  activePlayers: number;
};

/** Every region, most push-ups first. */
export function mergeRegionStats(rows: RegionStatRow[] | null): RegionStat[] {
  const map = new Map(rows?.map((r) => [r.region, r]));
  return REGIONS.map((r) => {
    const row = map.get(r.key);
    return {
      region: r.key,
      totalReps: row?.total_reps ?? 0,
      activePlayers: row?.active_players ?? 0,
    };
  }).sort((a, b) => b.totalReps - a.totalReps);
}
