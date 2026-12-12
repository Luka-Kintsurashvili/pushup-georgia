// Push-up check without hands or elbows, for a phone on the floor in front of
// the player's head.
//
// Why: the hands are planted right next to the phone, so they are often outside
// the picture. The model then guesses them in mid-air, the guess jumps around,
// and real push-ups were thrown away as "the hands moved". Shoulders, hips and
// legs stay in the picture, so this uses only those:
//  - facing: the body points straight at the camera, not across the picture
//  - legs: on the toes the legs are straight and the thighs look short; on the knees the
//    knees are bent and the thighs look long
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
/**
 * On the knees two things show, each too weakly to trust alone: the thighs look longer than
 * the shins, and the knees are bent (from the model's 3D guess). `kneeScore` adds them up.
 * Recordings of one person: on the toes 0.4 (95% up to 0.60), on the knees 1.3 (95% over 0.65).
 * Other people's phones are shakier, so one high score proves nothing: see `Habit`.
 */
const KNEES_SCORE = 0.66;
/** The looser rules, for accounts in `testers.ts` first: see `LegCheck`. */
const KNEES_SCORE_LOOSE = 0.75;
const BEND_DEGREES_PER_POINT = 50;
/**
 * The knees show best while the player is still, arms straight, before going down, and blur
 * during the movement. So look back a little further and lean towards the higher values.
 * From 1000 ms, a push-up on the toes right after resting on the knees gets refused.
 */
const KNEES_BEFORE_BOTTOM_MS = 800;
const KNEES_PERCENTILE = 0.65;
/** Share of the shoulders' movement that the feet may follow (about 0.3 at most in real push-ups). */
const FEET_FOLLOW_MAX = 0.6;
/** Feet lower than this (1 = bottom edge) are cut off. The model then invents the legs, so nothing can be judged. */
const FEET_IN_PICTURE_MAX = 0.98;
/**
 * Where a push-up has to start: shoulders this high above the feet (× shoulder width).
 * Each push-up is measured from its own highest point, so lying low and bobbing only the head and shoulders about
 * 10 cm counted every bob. In real battles the first push-up starts at about 1.0–1.2 (the plank before it), fast ones
 * after it at 0.6–0.9, and some players end up bobbing at 0.5–0.7; chest on the floor is about 0.45.
 * Between TOP_FLOOR and TOP_MIN it has to be a habit, like the knees; below TOP_FLOOR one is enough.
 * On 76 real battles (12 Dec 2026) this refuses 7.8% of push-ups, in 13 battles; on the recordings no real push-up,
 * and about 9 in 10 simulated 10 cm bobs. 0.85 / 0.7 refused 20% of real players' push-ups.
 */
const TOP_MIN = 0.75;
const TOP_FLOOR = 0.6;
/**
 * A phone standing higher than the player looks down and shows the feet above the shoulders, so starting heights
 * say nothing (one battle sat at -0.8 to -1.2 the whole time). While the player's usual start (the median so far)
 * is below this, don't judge it. Lying on the floor in front of a phone on the floor is still about 0.45.
 */
const TOP_READABLE = 0.3;
/**
 * A push-up is refused only if most of the last few look wrong too. When each one was judged
 * alone, about half of the battles done on the toes had a push-up refused as "knees"
 * (306 battles, December 2026); this way about 1 in 10. All on the knees: 1 to 3 of 15 count.
 */
const HABIT_LENGTH = 5;
const HABIT_LENGTH_LOOSE = 7;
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
export type BodyProblem = "legs_hidden" | "knees" | "standing" | "phone_moved" | "not_up";
export type BodyVerdict = { problem: BodyProblem | null; kneeScore: number; topHeight: number };

type Sample = { ms: number; shoulderY: number; feetY: number; thigh: number; shin: number; bend: number };

const middle = (landmarks: Point[], a: number, b: number) => ({
  x: (landmarks[a].x + landmarks[b].x) / 2,
  y: (landmarks[a].y + landmarks[b].y) / 2,
});

function percentile(values: number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.round((sorted.length - 1) * share)];
}

const median = (values: number[]) => percentile(values, 0.5);

/** At the bottom the head hides the legs, so measure them in the upper half of the movement. */
function upperHalf(samples: Sample[]): Sample[] {
  const ys = samples.map((s) => s.shoulderY);
  const halfway = (Math.min(...ys) + Math.max(...ys)) / 2;
  return samples.filter((s) => s.shoulderY <= halfway);
}

/** How far the knees are from straight, in degrees, as the middle of both legs. */
function kneeBend(world: Point[]): number {
  const bend = (hip: number, knee: number, ankle: number) => {
    const from = (p: Point) => [p.x - world[knee].x, p.y - world[knee].y, (p.z ?? 0) - (world[knee].z ?? 0)];
    const [a, b] = [from(world[hip]), from(world[ankle])];
    const cos = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.max(Math.hypot(...a) * Math.hypot(...b), 1e-6);
    return 180 - (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
  };
  return (
    (bend(LANDMARK.LEFT_HIP, KNEES[0], LANDMARK.LEFT_ANKLE) + bend(LANDMARK.RIGHT_HIP, KNEES[1], LANDMARK.RIGHT_ANKLE)) / 2
  );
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

/** Remembers one measurement of the last push-ups, and tells if going over the limit is a habit. */
class Habit {
  /** Starts with one good push-up, so the first is forgiven: players often come straight up from their knees. */
  private recent = [0];

  constructor(
    private limit: number,
    private length: number,
  ) {}

  isOver(value: number): boolean {
    this.recent = [...this.recent, value].slice(-this.length);
    const sorted = [...this.recent].sort((a, b) => a - b);
    return value > this.limit && sorted[(sorted.length - 1) >> 1] > this.limit;
  }
}

/**
 * Make a new one for every battle. `loose` lets more push-ups through: the knee limit is 0.75 instead of 0.66
 * and each push-up is judged together with the last 7 instead of 5. On 616 real battles (9 December 2026)
 * that refuses about 4.5% of measured push-ups as knees instead of 9%, and the share refused for players who
 * were mostly on their toes goes from 41% to 15% (the 50 battles with a median between 0.66 and 0.80). The price:
 * recordings of real knee push-ups count about 40-70% instead of about 10%.
 * `checkTop` refuses push-ups that didn't start high enough (see TOP_MIN).
 */
export class LegCheck {
  private samples: Sample[] = [];
  private knees: Habit;
  private feetFollow: Habit;
  private lowTop = new Habit(0, HABIT_LENGTH);
  /** Starting heights of the push-ups with nothing else wrong. */
  private starts: number[] = [];
  private checkTop: boolean;

  constructor(loose = false, checkTop = false) {
    const length = loose ? HABIT_LENGTH_LOOSE : HABIT_LENGTH;
    this.knees = new Habit(loose ? KNEES_SCORE_LOOSE : KNEES_SCORE, length);
    this.feetFollow = new Habit(FEET_FOLLOW_MAX, length);
    this.checkTop = checkTop;
  }

  /** Feed every frame the rep counter gets. `world` is the same body in 3D, in metres. */
  update(landmarks: Point[], world: Point[], aspect: number, nowMs: number) {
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
      bend: kneeBend(world),
    });
    while (this.samples[0].ms < nowMs - WINDOW_MS) this.samples.shift();
  }

  /** Call when the rep counter counts one: judges the frames since the previous call. `topHeight` is where it started. */
  judge(topHeight: number): BodyVerdict {
    const seen = this.samples;
    this.samples = [];
    if (seen.length === 0) return { problem: null, kneeScore: 0, topHeight };
    const bottom = seen.reduce((low, s) => (s.shoulderY > low.shoulderY ? s : low));
    const since = (ms: number) => seen.filter((s) => s.ms >= bottom.ms - ms);
    const all = since(BEFORE_BOTTOM_MS);
    const thigh = median(upperHalf(all).map((s) => s.thigh));
    const kneeScore = percentile(
      upperHalf(since(KNEES_BEFORE_BOTTOM_MS)).map((s) => s.thigh - s.shin + s.bend / BEND_DEGREES_PER_POINT),
      KNEES_PERCENTILE,
    );

    if (median(all.map((s) => s.feetY)) > FEET_IN_PICTURE_MAX) return { problem: "legs_hidden", kneeScore, topHeight };
    const onKnees = this.knees.isOver(kneeScore);
    const phoneMoves = this.feetFollow.isOver(follow(all, (s) => s.feetY));
    const other = onKnees ? "knees" : thigh > STANDING_THIGH ? "standing" : phoneMoves ? "phone_moved" : null;
    const lowStart = this.startsLow(topHeight, other === null) && this.checkTop;
    return { problem: other ?? (lowStart ? "not_up" : null), kneeScore, topHeight };
  }

  /** Didn't start high enough (see TOP_MIN), unless the phone looks down on the player. */
  private startsLow(topHeight: number, nothingElseWrong: boolean): boolean {
    if (nothingElseWrong) this.starts.push(topHeight);
    if (median(this.starts.length > 0 ? this.starts : [topHeight]) < TOP_READABLE) return false;
    return this.lowTop.isOver(TOP_MIN - topHeight) || topHeight < TOP_FLOOR;
  }

  /** The body was out of sight: forget the unfinished push-up, but not the ones before it. */
  reset() {
    this.samples = [];
  }
}
