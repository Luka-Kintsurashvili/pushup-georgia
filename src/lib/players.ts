/** The player ranking: top 10 of all time and the signed-in player's own place (player_top10, my_player_rank). */
export type TopPlayer = { place: number; username: string; region: string; reps: number };
export type MyPlace = { reps: number; place: number | null; players: number; toNext: number | null };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function parseTop(value: unknown): TopPlayer[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((r) => {
    const { place, username, region, reps } = (r ?? {}) as Record<string, unknown>;
    return num(place) && typeof username === "string" && typeof region === "string" && num(reps) !== null
      ? [{ place: place as number, username, region, reps: reps as number }]
      : [];
  });
}

export function parseMyPlace(value: unknown): MyPlace | null {
  const { reps, place, players, to_next } = (value ?? {}) as Record<string, unknown>;
  if (num(reps) === null || num(players) === null) return null;
  return { reps: reps as number, place: num(place), players: players as number, toNext: num(to_next) };
}

/** The smallest "top N" the place fits in: top 3, 10, 50, 100, 500, 1000. */
export function topGroup(place: number | null): number | null {
  if (!place) return null;
  return [3, 10, 50, 100, 500, 1000].find((n) => place <= n) ?? null;
}
