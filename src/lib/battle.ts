import { createClient } from "@/lib/supabase/client";

/** "uncounted" = stored, but the server's checks kept it off the leaderboard. */
export type SaveResult = "saved" | "uncounted" | "error";

/**
 * Open a battle that isn't a real match. The server starts its own clock here,
 * so call it at the countdown. Resolves to null if the server can't be reached.
 */
export async function startBattle(): Promise<string | null> {
  const supabase = createClient();
  for (let attempt = 0; attempt < 6; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 700));
    try {
      const { data, error } = await supabase.rpc("start_battle");
      if (!error) return data as string;
    } catch {
      // Try again.
    }
  }
  return null;
}

/** Close it and save the score. Safe to call again after an error. */
export async function finishBattle(
  battle: Promise<string | null> | null,
  reps: number,
  repMs: number[],
  opponent: { kind: string; reps: number; name?: string | null; region?: string | null }
): Promise<SaveResult> {
  const id = await battle;
  if (!id) return "error";
  try {
    const { data, error } = await createClient().rpc("finish_battle", {
      p_battle: id,
      p_reps: reps,
      p_rep_ms: repMs,
      p_opponent: opponent.kind,
      p_opponent_reps: opponent.reps,
      p_opponent_name: opponent.name ?? null,
      p_opponent_region: opponent.region ?? null,
    });
    if (error) return "error";
    return (data as { counted: boolean }).counted ? "saved" : "uncounted";
  } catch {
    return "error";
  }
}
