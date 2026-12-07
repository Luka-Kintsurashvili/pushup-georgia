// Second opinion on a counted push-up: did the arms really bend, and is the
// player on the floor?
//
// Why: the rep counter only follows the shoulders, so leaning over the phone
// and bobbing with straight arms counted, and so did nodding the phone itself.
// In replays of real recordings every real push-up bent the elbows to 126° or
// less; bobbing never got under 133° and nodding the phone stayed around 176°.
//
// Everything is measured on this phone from the skeleton. No video is kept.

import { angleAt, LANDMARK, type Point } from "./angles";

/** The elbows have to bend at least this far... */
const ELBOW_BENT_DEG = 130;
/** ...and change by at least this much, so holding bent arms still doesn't count. */
const ELBOW_MIN_CHANGE_DEG = 30;
/** Time constant of the elbow smoothing, same as the rep counter's. */
const SMOOTH_TAU_MS = 80;
/**
 * Landmarks are 0–1 in both directions, so angles depend on the picture's
 * shape. The limits above were measured on upright 9:16 video; other shapes
 * are converted to that first.
 */
const REFERENCE_ASPECT = 9 / 16;
const ARM_VISIBILITY_MIN = 0.3;
/** Legs are hidden behind the body in a plank, so only trust them when clearly seen. */
const LEG_VISIBILITY_MIN = 0.5;
/** How far (× shoulder width) the feet have to be below the hands to call it standing. */
const FEET_BELOW_HANDS = 0.3;

export type FormProblem = "straight_arms" | "standing";
export type FormVerdict = { problem: FormProblem | null; lowestElbowDeg: number };

function elbowDeg(landmarks: Point[], aspect: number): number | null {
  const stretch = aspect / REFERENCE_ASPECT;
  const arms = [
    [LANDMARK.LEFT_SHOULDER, LANDMARK.LEFT_ELBOW, LANDMARK.LEFT_WRIST],
    [LANDMARK.RIGHT_SHOULDER, LANDMARK.RIGHT_ELBOW, LANDMARK.RIGHT_WRIST],
  ]
    .map((ids) => ids.map((i) => landmarks[i]))
    .filter((arm) => arm.every((p) => (p?.visibility ?? 0) >= ARM_VISIBILITY_MIN))
    .map((arm) => arm.map((p) => ({ x: p.x * stretch, y: p.y })));
  if (arms.length === 0) return null;
  return arms.reduce((sum, [s, e, w]) => sum + angleAt(s, e, w), 0) / arms.length;
}

/** Facing a phone on the floor, the hands are the lowest thing in a push-up. Standing, the feet are. */
function looksStanding(landmarks: Point[]): boolean {
  const pair = (a: number, b: number) => [landmarks[a], landmarks[b]];
  const ankles = pair(LANDMARK.LEFT_ANKLE, LANDMARK.RIGHT_ANKLE);
  const wrists = pair(LANDMARK.LEFT_WRIST, LANDMARK.RIGHT_WRIST);
  const shoulders = pair(LANDMARK.LEFT_SHOULDER, LANDMARK.RIGHT_SHOULDER);
  if ([...ankles, ...wrists, ...shoulders].some((p) => !p)) return false;
  if ((ankles[0].visibility ?? 0) + (ankles[1].visibility ?? 0) < 2 * LEG_VISIBILITY_MIN) return false;
  const midY = ([a, b]: Point[]) => (a.y + b.y) / 2;
  const width = Math.max(Math.abs(shoulders[0].x - shoulders[1].x), 0.05);
  return (midY(ankles) - midY(wrists)) / width > FEET_BELOW_HANDS;
}

export class FormCheck {
  private elbow: number | null = null;
  private lastMs = 0;
  private lowest = Infinity;
  private highest = -Infinity;
  private frames = 0;
  private standingFrames = 0;

  /** Feed every frame the rep counter gets. `aspect` is the camera picture's width / height. */
  update(landmarks: Point[], aspect: number, nowMs: number) {
    this.frames += 1;
    if (looksStanding(landmarks)) this.standingFrames += 1;

    const deg = elbowDeg(landmarks, aspect);
    if (deg === null) return;
    const alpha = this.elbow === null ? 1 : 1 - Math.exp(-(nowMs - this.lastMs) / SMOOTH_TAU_MS);
    this.elbow = this.elbow === null ? deg : this.elbow + alpha * (deg - this.elbow);
    this.lastMs = nowMs;
    this.lowest = Math.min(this.lowest, this.elbow);
    this.highest = Math.max(this.highest, this.elbow);
  }

  /** Call when the rep counter counts one: judges everything since the previous call. */
  judge(): FormVerdict {
    const standing = this.standingFrames * 2 > this.frames;
    const bent = this.lowest <= ELBOW_BENT_DEG && this.highest - this.lowest >= ELBOW_MIN_CHANGE_DEG;
    const verdict: FormVerdict = {
      problem: standing ? "standing" : bent ? null : "straight_arms",
      lowestElbowDeg: this.lowest,
    };
    this.startRep();
    return verdict;
  }

  /** Call whenever the rep counter is interrupted or reset. */
  reset() {
    this.elbow = null;
    this.startRep();
  }

  private startRep() {
    this.lowest = this.elbow ?? Infinity;
    this.highest = this.elbow ?? -Infinity;
    this.frames = 0;
    this.standingFrames = 0;
  }
}
