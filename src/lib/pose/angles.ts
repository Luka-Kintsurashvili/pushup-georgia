export type Point = { x: number; y: number; z?: number; visibility?: number };

/** Angle at point b formed by rays b->a and b->c, in degrees. */
export function angleAt(a: Point, b: Point, c: Point): number {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const magAB = Math.hypot(ab.x, ab.y);
  const magCB = Math.hypot(cb.x, cb.y);
  if (magAB === 0 || magCB === 0) return 180;
  const cos = (ab.x * cb.x + ab.y * cb.y) / (magAB * magCB);
  const clamped = Math.min(1, Math.max(-1, cos));
  return (Math.acos(clamped) * 180) / Math.PI;
}

export class RollingAverage {
  private values: number[] = [];
  constructor(private size: number) {}

  push(value: number): number {
    this.values.push(value);
    if (this.values.length > this.size) this.values.shift();
    return this.average();
  }

  average(): number {
    if (this.values.length === 0) return 0;
    return this.values.reduce((a, b) => a + b, 0) / this.values.length;
  }

  reset() {
    this.values = [];
  }
}

// MediaPipe BlazePose landmark indices.
export const LANDMARK = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;

export type Side = "left" | "right";

const ARM_VISIBILITY_MIN = 0.3;
const HIP_VISIBILITY_MIN = 0.3;
// shoulder-hip vertical gap, as a multiple of shoulder width. Standing
// upright makes this large (torso runs mostly up-down in frame); lying
// horizontal for a push-up makes it small (torso is foreshortened into
// depth instead). This is what actually tells a push-up apart from
// someone just standing there bending their arms, or walking.
const STANDING_RATIO_THRESHOLD = 1.1;

export type UpperBodyReading = {
  elbowAngleDeg: number;
  armsVisible: boolean;
  /** False while the body doesn't read as roughly horizontal (e.g. standing, walking). */
  inPushUpPosture: boolean;
};

/**
 * Elbow (shoulder-elbow-wrist) angle, the standard signal used by most
 * pose-based push-up counters. Facing the camera head-on (not side-on)
 * usually shows both arms, so this averages whichever arms are
 * confidently visible instead of picking a single "visible side" —
 * that side-on assumption only holds for a floor-propped rear camera.
 */
export function upperBodyReading(landmarks: Point[]): UpperBodyReading {
  const sides: Side[] = ["left", "right"];
  const angles: number[] = [];

  for (const side of sides) {
    const isLeft = side === "left";
    const shoulder = landmarks[isLeft ? LANDMARK.LEFT_SHOULDER : LANDMARK.RIGHT_SHOULDER];
    const elbow = landmarks[isLeft ? LANDMARK.LEFT_ELBOW : LANDMARK.RIGHT_ELBOW];
    const wrist = landmarks[isLeft ? LANDMARK.LEFT_WRIST : LANDMARK.RIGHT_WRIST];
    const vis = Math.min(
      shoulder?.visibility ?? 0,
      elbow?.visibility ?? 0,
      wrist?.visibility ?? 0
    );
    if (vis >= ARM_VISIBILITY_MIN) {
      angles.push(angleAt(shoulder, elbow, wrist));
    }
  }

  if (angles.length === 0) {
    return { elbowAngleDeg: 180, armsVisible: false, inPushUpPosture: false };
  }
  const elbowAngleDeg = angles.reduce((a, b) => a + b, 0) / angles.length;

  const leftShoulder = landmarks[LANDMARK.LEFT_SHOULDER];
  const rightShoulder = landmarks[LANDMARK.RIGHT_SHOULDER];
  const leftHip = landmarks[LANDMARK.LEFT_HIP];
  const rightHip = landmarks[LANDMARK.RIGHT_HIP];

  const shoulderYs = [leftShoulder, rightShoulder].filter(
    (p): p is Point => (p?.visibility ?? 0) >= ARM_VISIBILITY_MIN
  );
  const hipYs = [leftHip, rightHip].filter((p): p is Point => (p?.visibility ?? 0) >= HIP_VISIBILITY_MIN);

  let inPushUpPosture = false;
  if (shoulderYs.length > 0 && hipYs.length > 0 && leftShoulder && rightShoulder) {
    const shoulderMidY = shoulderYs.reduce((s, p) => s + p.y, 0) / shoulderYs.length;
    const hipMidY = hipYs.reduce((s, p) => s + p.y, 0) / hipYs.length;
    const shoulderWidth = Math.max(Math.abs(leftShoulder.x - rightShoulder.x), 0.02);
    const ratio = Math.abs(shoulderMidY - hipMidY) / shoulderWidth;
    inPushUpPosture = ratio < STANDING_RATIO_THRESHOLD;
  }

  return { elbowAngleDeg, armsVisible: true, inPushUpPosture };
}
