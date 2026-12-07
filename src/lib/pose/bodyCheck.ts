// Push-up check without hands or elbows, for a phone on the floor in front of
// the player's head.
//
// Why: the hands are planted right next to the phone, so they are often outside
// the picture. The model then guesses them in mid-air, the guess jumps around,
// and real push-ups were thrown away as "the hands moved". Shoulders, hips and
// legs stay in the picture, so this uses only those:
//  - facing: the body points straight at the camera, not across the picture
//  - legs: on the toes the thighs look short, on the knees or standing they look long
//  - feet: they stay put in a push-up; if they move with the shoulders, the phone is moving.
//    They have to be in the picture: otherwise the model makes the legs up.
//
// Lengths are compared with the shoulder width on the same picture, so they
// hold at different distances and when the phone leans a little. Measured on
// recordings (thigh, arms straight): toes about 0.2, knees about 0.5, standing 0.6 and up.

import { LANDMARK, type Point } from "./angles";
import type { DepthFrame } from "./depthCounter";

const SHOULDER_VISIBILITY_MIN = 0.3;
/** How far (× shoulder width) the hips or the nose may sit to the side of the shoulders' middle. */
const SIDEWAYS_MAX = 0.6;
/** Steepest shoulder line, as rise over run. */
const SHOULDER_SLOPE_MAX = 0.6;
/** Shoulders this far (× shoulder width) above the hips means an upright body. */
const TORSO_MAX = 1.1;

const STANDING_THIGH = 0.55;
/** On the knees the thighs are long and the ankles level with the knees or above them. */
const KNEES_THIGH_MINUS_SHIN = 0.36;
/** Share of the shoulders' movement that the feet may follow (about 0.3 at most in real push-ups). */
const FEET_FOLLOW_MAX = 0.6;
/** Feet lower than this (1 = bottom edge) are cut off. The model then invents the legs, so nothing can be judged. */
const FEET_IN_PICTURE_MAX = 0.98;
const WINDOW_MS = 2500;
/** Judge from this long before the lowest point, so getting down into position isn't part of the push-up. */
const BEFORE_BOTTOM_MS = 700;

/**
 * Unreadable frames shorter than this are skipped. At the bottom of a push-up the
 * head hides the body and the picture blurs, so a frame or two often fails there,
 * and starting over each time lost real push-ups.
 */
export const BODY_GAP_MS = 300;

const KNEES = [25, 26] as const;

export type BodyStatus = "ok" | "not_visible" | "not_facing" | "upright";
export type BodyProblem = "legs_hidden" | "knees" | "standing" | "phone_moved";
export type BodyVerdict = { problem: BodyProblem | null; thigh: number };

type Sample = { ms: number; shoulderY: number; feetY: number; thigh: number; shin: number };

const middle = (landmarks: Point[], a: number, b: number) => ({
  x: (landmarks[a].x + landmarks[b].x) / 2,
  y: (landmarks[a].y + landmarks[b].y) / 2,
});

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[sorted.length >> 1];
}

/** How much a body part follows the shoulders up and down: 0 = stays put, 1 = the whole picture moves. */
function follow(samples: Sample[], part: (s: Sample) => number): number {
  const mean = (pick: (s: Sample) => number) => samples.reduce((sum, s) => sum + pick(s), 0) / samples.length;
  const shoulderMean = mean((s) => s.shoulderY);
  const partMean = mean(part);
  const spread = mean((s) => (s.shoulderY - shoulderMean) ** 2);
  return spread > 0 ? mean((s) => (s.shoulderY - shoulderMean) * (part(s) - partMean)) / spread : 0;
}

/** Shoulder width in units of the picture's height, so it can be compared with vertical distances. */
function shoulderWidth(landmarks: Point[], aspect: number): number {
  const l = landmarks[LANDMARK.LEFT_SHOULDER];
  const r = landmarks[LANDMARK.RIGHT_SHOULDER];
  return Math.max(Math.hypot((l.x - r.x) * aspect, l.y - r.y), 0.02);
}

/** Is this frame usable? `aspect` is the camera picture's width / height. */
export function readBody(landmarks: Point[], aspect: number): { status: BodyStatus; frame: DepthFrame | null } {
  const l = landmarks[LANDMARK.LEFT_SHOULDER];
  const r = landmarks[LANDMARK.RIGHT_SHOULDER];
  if (Math.min(l?.visibility ?? 0, r?.visibility ?? 0) < SHOULDER_VISIBILITY_MIN) {
    return { status: "not_visible", frame: null };
  }
  const width = shoulderWidth(landmarks, aspect);
  const shoulders = middle(landmarks, LANDMARK.LEFT_SHOULDER, LANDMARK.RIGHT_SHOULDER);
  const hips = middle(landmarks, LANDMARK.LEFT_HIP, LANDMARK.RIGHT_HIP);
  const sideways = (p: { x: number }) => (Math.abs(p.x - shoulders.x) * aspect) / width;
  const slope = Math.abs(l.y - r.y) / Math.max(Math.abs(l.x - r.x) * aspect, 0.001);

  if (sideways(hips) > SIDEWAYS_MAX || sideways(landmarks[LANDMARK.NOSE]) > SIDEWAYS_MAX || slope > SHOULDER_SLOPE_MAX) {
    return { status: "not_facing", frame: null };
  }
  if ((hips.y - shoulders.y) / width > TORSO_MAX) return { status: "upright", frame: null };
  return { status: "ok", frame: { shoulderY: shoulders.y, shoulderWidth: width, feetY: middle(landmarks, LANDMARK.LEFT_ANKLE, LANDMARK.RIGHT_ANKLE).y } };
}

export function feetInPicture(landmarks: Point[]): boolean {
  return middle(landmarks, LANDMARK.LEFT_ANKLE, LANDMARK.RIGHT_ANKLE).y <= FEET_IN_PICTURE_MAX;
}

export class LegCheck {
  private samples: Sample[] = [];

  /** Feed every frame the rep counter gets. */
  update(landmarks: Point[], aspect: number, nowMs: number) {
    const width = shoulderWidth(landmarks, aspect);
    const hipY = middle(landmarks, LANDMARK.LEFT_HIP, LANDMARK.RIGHT_HIP).y;
    const kneeY = middle(landmarks, KNEES[0], KNEES[1]).y;
    const feetY = middle(landmarks, LANDMARK.LEFT_ANKLE, LANDMARK.RIGHT_ANKLE).y;
    this.samples.push({
      ms: nowMs,
      shoulderY: middle(landmarks, LANDMARK.LEFT_SHOULDER, LANDMARK.RIGHT_SHOULDER).y,
      feetY,
      thigh: (kneeY - hipY) / width,
      shin: (feetY - kneeY) / width,
    });
    while (this.samples[0].ms < nowMs - WINDOW_MS) this.samples.shift();
  }

  /** Call when the rep counter counts one: judges the frames since the previous call. */
  judge(): BodyVerdict {
    const seen = this.samples;
    this.samples = [];
    if (seen.length === 0) return { problem: null, thigh: 0 };
    const bottom = seen.reduce((low, s) => (s.shoulderY > low.shoulderY ? s : low));
    const all = seen.filter((s) => s.ms >= bottom.ms - BEFORE_BOTTOM_MS);

    // At the bottom the head hides the legs, so measure them in the upper half of the movement.
    const ys = all.map((s) => s.shoulderY);
    const halfway = (Math.min(...ys) + Math.max(...ys)) / 2;
    const up = all.filter((s) => s.shoulderY <= halfway);
    const thigh = median(up.map((s) => s.thigh));
    const shin = median(up.map((s) => s.shin));

    const problem =
      median(all.map((s) => s.feetY)) > FEET_IN_PICTURE_MAX
        ? "legs_hidden"
        : thigh - shin > KNEES_THIGH_MINUS_SHIN
          ? "knees"
          : thigh > STANDING_THIGH
            ? "standing"
            : follow(all, (s) => s.feetY) > FEET_FOLLOW_MAX
              ? "phone_moved"
              : null;
    return { problem, thigh };
  }

  reset() {
    this.samples = [];
  }
}
