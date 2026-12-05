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
// Wrist-below-shoulder margin, as a multiple of upper-arm (shoulder-elbow)
// length. The camera sits on the floor facing the user, so during a
// push-up the hands stay planted on the ground near the lens — well below
// the shoulders — through the whole rep. Raising your arms overhead while
// standing (or most other arm gestures that aren't a push-up) puts the
// wrists level with or above the shoulders instead. This is a per-frame
// posture check, not a cross-frame motion one, so a single noisy frame
// can't disqualify an entire rep the way a motion-delta check can.
const WRIST_BELOW_SHOULDER_RATIO = 0.2;

export type UpperBodyReading = {
  elbowAngleDeg: number;
  armsVisible: boolean;
  /** False unless the wrists read as planted below the shoulders (push-up hand position). */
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
  const wristMargins: number[] = [];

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

      const upperArmLength = Math.max(Math.hypot(shoulder.x - elbow.x, shoulder.y - elbow.y), 0.01);
      wristMargins.push((wrist.y - shoulder.y) / upperArmLength);
    }
  }

  if (angles.length === 0) {
    return { elbowAngleDeg: 180, armsVisible: false, inPushUpPosture: false };
  }
  const elbowAngleDeg = angles.reduce((a, b) => a + b, 0) / angles.length;
  const avgWristMargin = wristMargins.reduce((a, b) => a + b, 0) / wristMargins.length;
  const inPushUpPosture = avgWristMargin > WRIST_BELOW_SHOULDER_RATIO;

  return { elbowAngleDeg, armsVisible: true, inPushUpPosture };
}
