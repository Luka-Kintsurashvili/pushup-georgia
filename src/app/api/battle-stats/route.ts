import { LIST_MAX, PROBLEMS, SEEN } from "@/lib/pose/battleStats";

const BODY_MAX = 4000;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-999, Math.min(99_999, Math.round(v))) : null);
const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, LIST_MAX).map(num) : []);
const pick = (v: unknown, keys: readonly string[]) =>
  Object.fromEntries(keys.map((k) => [k, num((v as Record<string, unknown> | null | undefined)?.[k])]));

/**
 * Writes one battle's counting numbers to the site's log (see battleStats.ts).
 * Anyone can call this, so only known fields get through, and only as numbers.
 */
export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > BODY_MAX) return new Response(null, { status: 413 });
  let d: Record<string, unknown>;
  try {
    d = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!d || typeof d !== "object") return new Response(null, { status: 400 });
  console.log(
    "battle-stats " +
      JSON.stringify({
        ...pick(d, ["reps", "seconds", "lean", "aspect", "feetOut"]),
        mode: d.mode === "match" ? "match" : "bot",
        frames: pick(d.frames, SEEN),
        refused: pick(d.refused, PROBLEMS),
        kneeScores: list(d.kneeScores),
        tops: list(d.tops),
        shallow: list(d.shallow),
      })
  );
  return new Response(null, { status: 204 });
}
