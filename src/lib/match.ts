import type { SupabaseClient } from "@supabase/supabase-js";

export type MatchStatus = "waiting" | "matched" | "finished" | "cancelled";

/** A match row as returned by the matchmaking RPCs (see migration 20261206180000_matchmaking.sql). */
export type Match = {
  id: string;
  status: MatchStatus;
  a_user: string;
  a_region: string;
  a_name: string;
  b_user: string | null;
  b_region: string | null;
  b_name: string | null;
  a_reps: number;
  b_reps: number;
  a_done: boolean;
  b_done: boolean;
  starts_at: string | null;
  winner: string | null;
  server_now: string;
  side: "a" | "b";
  duration_s: number;
  /** Only from finish_match: false if the server's checks kept the score off the leaderboard. */
  counted?: boolean;
  /** Only from finish_match: set when the daily limit cut this battle. */
  day_limit?: unknown;
};

export function opponentOf(m: Match) {
  return m.side === "a"
    ? { name: m.b_name, region: m.b_region, reps: m.b_reps, done: m.b_done, user: m.b_user }
    : { name: m.a_name, region: m.a_region, reps: m.a_reps, done: m.a_done, user: m.a_user };
}

export function meOf(m: Match) {
  return m.side === "a"
    ? { reps: m.a_reps, done: m.a_done, user: m.a_user }
    : { reps: m.b_reps, done: m.b_done, user: m.b_user };
}

/** Server clock minus local clock, in ms, so both phones start the battle together. */
export function clockOffsetMs(m: Match, sentAtMs: number, receivedAtMs: number): number {
  const midpoint = (sentAtMs + receivedAtMs) / 2;
  return new Date(m.server_now).getTime() - midpoint;
}

async function rpc(supabase: SupabaseClient, fn: string, args?: Record<string, unknown>) {
  const sentAt = Date.now();
  const { data, error } = await supabase.rpc(fn, args);
  const receivedAt = Date.now();
  if (error) throw error;
  return { match: data as Match, sentAt, receivedAt };
}

export const matchApi = {
  find: (s: SupabaseClient) => rpc(s, "find_match"),
  get: (s: SupabaseClient, id: string) => rpc(s, "get_match", { p_match: id }),
  report: (s: SupabaseClient, id: string, reps: number) => rpc(s, "report_match_reps", { p_match: id, p_reps: reps }),
  finish: (s: SupabaseClient, id: string, reps: number, repMs: number[]) =>
    rpc(s, "finish_match", { p_match: id, p_reps: reps, p_rep_ms: repMs }),
  cancel: async (s: SupabaseClient) => {
    await s.rpc("cancel_queue");
  },
};
