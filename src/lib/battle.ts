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
  opponent: string
): Promise<SaveResult> {
  const id = await battle;
  if (!id) return "error";
  try {
    const { data, error } = await createClient().rpc("finish_battle", {
      p_battle: id,
      p_reps: reps,
      p_rep_ms: repMs,
      p_opponent: opponent,
    });
    if (error) return "error";
    return (data as { counted: boolean }).counted ? "saved" : "uncounted";
  } catch {
    return "error";
  }
}
