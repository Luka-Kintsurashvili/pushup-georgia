import { REGIONS, type RegionKey } from "@/lib/regions";

export type RegionStatRow = {
  region: string;
  total_reps: number;
  active_players: number;
  reps_per_player: number;
};

export type RegionStat = {
  region: RegionKey;
  totalReps: number;
  activePlayers: number;
  repsPerPlayer: number;
};

export function mergeRegionStats(rows: RegionStatRow[] | null): RegionStat[] {
  const map = new Map(rows?.map((r) => [r.region, r]));
  return REGIONS.map((r) => {
    const row = map.get(r.key);
    return {
      region: r.key,
      totalReps: row?.total_reps ?? 0,
      activePlayers: row?.active_players ?? 0,
      repsPerPlayer: row?.reps_per_player ?? 0,
    };
  }).sort((a, b) => b.repsPerPlayer - a.repsPerPlayer || b.totalReps - a.totalReps);
}
