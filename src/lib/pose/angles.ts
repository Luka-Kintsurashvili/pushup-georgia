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

/** Picks the body side with higher average landmark visibility. */
export function pickVisibleSide(landmarks: Point[]): Side {
  const leftVis =
    (landmarks[LANDMARK.LEFT_SHOULDER]?.visibility ?? 0) +
    (landmarks[LANDMARK.LEFT_ELBOW]?.visibility ?? 0) +
    (landmarks[LANDMARK.LEFT_WRIST]?.visibility ?? 0) +
    (landmarks[LANDMARK.LEFT_HIP]?.visibility ?? 0) +
    (landmarks[LANDMARK.LEFT_ANKLE]?.visibility ?? 0);
  const rightVis =
    (landmarks[LANDMARK.RIGHT_SHOULDER]?.visibility ?? 0) +
    (landmarks[LANDMARK.RIGHT_ELBOW]?.visibility ?? 0) +
    (landmarks[LANDMARK.RIGHT_WRIST]?.visibility ?? 0) +
    (landmarks[LANDMARK.RIGHT_HIP]?.visibility ?? 0) +
    (landmarks[LANDMARK.RIGHT_ANKLE]?.visibility ?? 0);
  return rightVis >= leftVis ? "right" : "left";
}

export function sidePoints(landmarks: Point[], side: Side) {
  const isLeft = side === "left";
  return {
    shoulder: landmarks[isLeft ? LANDMARK.LEFT_SHOULDER : LANDMARK.RIGHT_SHOULDER],
    elbow: landmarks[isLeft ? LANDMARK.LEFT_ELBOW : LANDMARK.RIGHT_ELBOW],
    wrist: landmarks[isLeft ? LANDMARK.LEFT_WRIST : LANDMARK.RIGHT_WRIST],
    hip: landmarks[isLeft ? LANDMARK.LEFT_HIP : LANDMARK.RIGHT_HIP],
    ankle: landmarks[isLeft ? LANDMARK.LEFT_ANKLE : LANDMARK.RIGHT_ANKLE],
  };
}
