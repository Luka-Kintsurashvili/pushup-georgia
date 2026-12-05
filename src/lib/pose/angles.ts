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

export type UpperBodyReading = {
  elbowAngleDeg: number;
  armsVisible: boolean;
  /** Shoulder midpoint Y (normalized image coords), or null if shoulders aren't visible. */
  shoulderMidY: number | null;
  /**
   * Shoulder width (normalized image coords) — used as a per-frame scale
   * reference. Also doubles as a depth proxy: moving toward/away from the
   * camera changes apparent shoulder width even when shoulder Y barely
   * moves (e.g. a push-up done facing a floor-propped camera).
   */
  scale: number | null;
};

/**
 * Elbow (shoulder-elbow-wrist) angle, the standard signal used by most
 * pose-based push-up counters. Facing the camera head-on (not side-on)
 * usually shows both arms, so this averages whichever arms are
 * confidently visible instead of picking a single "visible side" —
 * that side-on assumption only holds for a floor-propped rear camera.
 *
 * Also reports shoulder position/scale so the rep counter can confirm the
 * torso actually moved (a real push-up) rather than just the elbow angle
 * changing (which also happens standing still, bending an arm, or walking).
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
    return { elbowAngleDeg: 180, armsVisible: false, shoulderMidY: null, scale: null };
  }
  const elbowAngleDeg = angles.reduce((a, b) => a + b, 0) / angles.length;

  const leftShoulder = landmarks[LANDMARK.LEFT_SHOULDER];
  const rightShoulder = landmarks[LANDMARK.RIGHT_SHOULDER];

  let shoulderMidY: number | null = null;
  let scale: number | null = null;
  const shouldersVisible =
    (leftShoulder?.visibility ?? 0) >= ARM_VISIBILITY_MIN && (rightShoulder?.visibility ?? 0) >= ARM_VISIBILITY_MIN;
  if (shouldersVisible && leftShoulder && rightShoulder) {
    shoulderMidY = (leftShoulder.y + rightShoulder.y) / 2;
    scale = Math.max(Math.abs(leftShoulder.x - rightShoulder.x), 0.02);
  }

  return { elbowAngleDeg, armsVisible: true, shoulderMidY, scale };
}
