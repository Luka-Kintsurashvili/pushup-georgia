export const UP_THRESHOLD_DEG = 150;
export const DOWN_THRESHOLD_DEG = 100;
const MIN_REP_INTERVAL_MS = 350;

// How many recent per-phase samples to average over. Averaging (instead of
// comparing single frames at the exact up/down transition) is what makes
// this resistant to one noisy landmark frame — a single bad reading can no
// longer wreck the whole rep.
const MOTION_SAMPLE_CAP = 10;

// Minimum nose-Y movement between the "up" phase and the "down" phase,
// normalized by shoulder width (a depth-invariant scale reference). A real
// push-up moves the whole body — and so the head — a meaningful amount
// relative to shoulder width between top and bottom. Lying still on the
// floor and only waving an arm (or standing and bending an elbow) moves the
// head/torso almost not at all, so it fails this check even though the
// elbow-angle and posture gates alone can't tell the difference.
const MIN_MOTION_RATIO = 0.15;

export type RepState = "up" | "down";

export type RepCounterResult = {
  state: RepState;
  reps: number;
  repJustCounted: boolean;
};

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export class RepCounter {
  private state: RepState = "up";
  private reps = 0;
  private lastRepTime = 0;

  private upNoseSamples: number[] = [];
  private downNoseSamples: number[] = [];
  private upBaselineNoseY: number | null = null;
  private lastScale: number | null = null;

  /**
   * Feed one frame's smoothed elbow angle (degrees), plus the nose Y
   * (normalized image coords) and scale (shoulder width) from the same
   * frame's pose reading, when confidently tracked. Returns current status.
   */
  update(elbowAngleDeg: number, nowMs: number, noseY: number | null, scale: number | null): RepCounterResult {
    let repJustCounted = false;

    if (scale !== null) this.lastScale = scale;

    if (this.state === "up") {
      if (noseY !== null) this.pushSample(this.upNoseSamples, noseY);

      if (elbowAngleDeg < DOWN_THRESHOLD_DEG) {
        // Entering the down phase: freeze where the head was during the up
        // phase we're leaving, as the baseline to compare the down phase against.
        this.upBaselineNoseY = average(this.upNoseSamples);
        this.downNoseSamples = [];
        this.state = "down";
      }
    } else {
      if (noseY !== null) this.pushSample(this.downNoseSamples, noseY);

      if (elbowAngleDeg > UP_THRESHOLD_DEG) {
        this.state = "up";

        const dt = nowMs - this.lastRepTime;
        if (dt >= MIN_REP_INTERVAL_MS && this.hasGenuineMotion()) {
          this.reps += 1;
          repJustCounted = true;
        }
        this.lastRepTime = nowMs;
        this.upNoseSamples = [];
      }
    }

    return { state: this.state, reps: this.reps, repJustCounted };
  }

  private pushSample(arr: number[], value: number) {
    arr.push(value);
    if (arr.length > MOTION_SAMPLE_CAP) arr.shift();
  }

  /**
   * Whether the head/torso actually moved a meaningful amount between the
   * up and down phases. Falls back to "yes" when we don't have confident
   * nose/scale data for this cycle — better to rely on the angle signal
   * alone than to block real reps on sparse data.
   */
  private hasGenuineMotion(): boolean {
    if (this.upBaselineNoseY === null || this.lastScale === null) return true;
    const downAvg = average(this.downNoseSamples);
    if (downAvg === null) return true;

    const delta = Math.abs(downAvg - this.upBaselineNoseY) / Math.max(this.lastScale, 0.02);
    return delta >= MIN_MOTION_RATIO;
  }

  reset() {
    this.state = "up";
    this.reps = 0;
    this.lastRepTime = 0;
    this.upNoseSamples = [];
    this.downNoseSamples = [];
    this.upBaselineNoseY = null;
    this.lastScale = null;
  }
}
