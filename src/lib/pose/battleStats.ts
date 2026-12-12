// Why push-ups were or weren't counted in one battle, as plain numbers: no
// picture, no skeleton, no name. Sent once at the end to /api/battle-stats, so
// the counting rules can be checked on more phones and people than our own.

import type { BodyProblem, BodyStatus, BodyVerdict } from "./bodyCheck";
import { TARGET_DEPTH } from "./depthCounter";

/** A dip this deep that turns back before TARGET_DEPTH was probably meant as a push-up. */
const DIP_MIN = 0.2;
/** Back up here, the dip is over. */
const DIP_END = 0.12;
export const LIST_MAX = 60;

export const PROBLEMS: BodyProblem[] = ["legs_hidden", "knees", "standing", "phone_moved", "not_up"];
export const SEEN = ["ok", "not_visible", "not_facing", "upright", "nobody"] as const;
type Seen = BodyStatus | "nobody";

export class BattleStats {
  private frames: Record<Seen, number> = { ok: 0, not_visible: 0, not_facing: 0, upright: 0, nobody: 0 };
  private feetOut = 0;
  private refused: Record<BodyProblem, number> = { legs_hidden: 0, knees: 0, standing: 0, phone_moved: 0, not_up: 0 };
  private kneeScores: number[] = [];
  /** Where each push-up started (× 100), to check TOP_MIN on more people than the recordings. */
  private tops: number[] = [];
  private shallow: number[] = [];
  private deepest = 0;

  /** Every camera picture while the clock runs. */
  frame(seen: Seen, feetInPicture = true) {
    this.frames[seen]++;
    if (seen === "ok" && !feetInPicture) this.feetOut++;
    if (seen !== "ok") this.deepest = 0;
  }

  /** The meter's depth (0–1) on every readable picture. */
  depth(depth: number) {
    this.deepest = Math.max(this.deepest, depth);
    if (depth > DIP_END) return;
    if (this.deepest >= DIP_MIN && this.deepest < TARGET_DEPTH && this.shallow.length < LIST_MAX) {
      this.shallow.push(Math.round(this.deepest * 100));
    }
    this.deepest = 0;
  }

  /** Every push-up that was deep enough, counted or refused. */
  verdict({ problem, kneeScore, topHeight }: BodyVerdict) {
    if (problem) this.refused[problem]++;
    if (this.kneeScores.length < LIST_MAX) this.kneeScores.push(Math.round(kneeScore * 100));
    if (this.tops.length < LIST_MAX) this.tops.push(Math.round(topHeight * 100));
  }

  /** `lean` is the phone's angle in degrees, or null if it won't tell. */
  send(reps: number, seconds: number, mode: "bot" | "match", lean: number | null, aspect: number) {
    const body = JSON.stringify({
      reps,
      seconds: Math.round(seconds),
      mode,
      lean,
      aspect: Math.round(aspect * 100),
      frames: this.frames,
      feetOut: this.feetOut,
      refused: this.refused,
      kneeScores: this.kneeScores,
      tops: this.tops,
      shallow: this.shallow,
    });
    // Only for us: a battle must never wait for it or fail because of it.
    fetch("/api/battle-stats", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}
