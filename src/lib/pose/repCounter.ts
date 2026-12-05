const UP_THRESHOLD_DEG = 150;
const DOWN_THRESHOLD_DEG = 100;
const MIN_REP_INTERVAL_MS = 350;

// A real push-up moves the torso (shoulders) a meaningful distance between
// the "up" and "down" states — whether that shows up as vertical travel in
// frame (a side-on-ish camera) or as a change in apparent shoulder width
// (a floor-propped camera facing the user, where going down means moving
// closer to the lens). Bending an arm while standing still, or walking,
// moves the elbow angle the same way a push-up does but moves the torso
// by neither measure — so requiring one of them is what actually tells a
// push-up apart from those false positives.
const MIN_BOB_RATIO = 0.15;
const MIN_ZOOM_RATIO = 0.15;

export type RepState = "up" | "down";

export type RepCounterResult = {
  state: RepState;
  reps: number;
  repJustCounted: boolean;
};

export class RepCounter {
  private state: RepState = "up";
  private reps = 0;
  private lastRepTime = 0;

  // Shoulder Y / scale recorded at the start of the current "down" phase
  // (i.e. the last confirmed "up" reading before it).
  private upShoulderY: number | null = null;
  private upScale: number | null = null;
  // Furthest shoulder Y / scale reached since entering "down".
  private peakShoulderY: number | null = null;
  private peakScale: number | null = null;

  /**
   * Feed one frame's smoothed elbow angle (degrees) plus the current
   * shoulder midpoint Y and scale (shoulder width) from upperBodyReading —
   * pass null for either if shoulders aren't confidently visible this frame.
   */
  update(elbowAngleDeg: number, shoulderMidY: number | null, scale: number | null, nowMs: number): RepCounterResult {
    let repJustCounted = false;

    if (this.state === "up" && elbowAngleDeg < DOWN_THRESHOLD_DEG) {
      this.state = "down";
      this.upShoulderY = shoulderMidY;
      this.upScale = scale;
      this.peakShoulderY = shoulderMidY;
      this.peakScale = scale;
    } else if (this.state === "down") {
      if (shoulderMidY !== null && (this.peakShoulderY === null || this.upShoulderY === null)) {
        this.peakShoulderY = shoulderMidY;
      } else if (
        shoulderMidY !== null &&
        this.peakShoulderY !== null &&
        this.upShoulderY !== null &&
        Math.abs(shoulderMidY - this.upShoulderY) > Math.abs(this.peakShoulderY - this.upShoulderY)
      ) {
        this.peakShoulderY = shoulderMidY;
      }
      if (scale !== null && (this.peakScale === null || this.upScale === null)) {
        this.peakScale = scale;
      } else if (
        scale !== null &&
        this.peakScale !== null &&
        this.upScale !== null &&
        Math.abs(scale - this.upScale) > Math.abs(this.peakScale - this.upScale)
      ) {
        this.peakScale = scale;
      }

      if (elbowAngleDeg > UP_THRESHOLD_DEG) {
        this.state = "up";

        const bobRatio =
          this.upShoulderY !== null && this.peakShoulderY !== null && this.upScale
            ? Math.abs(this.peakShoulderY - this.upShoulderY) / this.upScale
            : 0;
        const zoomRatio =
          this.upScale !== null && this.peakScale !== null
            ? Math.abs(this.peakScale - this.upScale) / this.upScale
            : 0;
        const torsoMoved = bobRatio >= MIN_BOB_RATIO || zoomRatio >= MIN_ZOOM_RATIO;

        const dt = nowMs - this.lastRepTime;
        if (dt >= MIN_REP_INTERVAL_MS && torsoMoved) {
          this.reps += 1;
          repJustCounted = true;
        }
        this.lastRepTime = nowMs;
      }
    }

    return { state: this.state, reps: this.reps, repJustCounted };
  }

  reset() {
    this.state = "up";
    this.reps = 0;
    this.lastRepTime = 0;
    this.upShoulderY = null;
    this.upScale = null;
    this.peakShoulderY = null;
    this.peakScale = null;
  }
}
