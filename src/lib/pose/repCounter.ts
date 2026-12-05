const UP_THRESHOLD_DEG = 150;
const DOWN_THRESHOLD_DEG = 100;
const MIN_REP_INTERVAL_MS = 350;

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

  /** Feed one frame's smoothed elbow angle (degrees). Returns current status. */
  update(elbowAngleDeg: number, nowMs: number): RepCounterResult {
    let repJustCounted = false;

    if (this.state === "up" && elbowAngleDeg < DOWN_THRESHOLD_DEG) {
      this.state = "down";
    } else if (this.state === "down" && elbowAngleDeg > UP_THRESHOLD_DEG) {
      this.state = "up";

      const dt = nowMs - this.lastRepTime;
      if (dt >= MIN_REP_INTERVAL_MS) {
        this.reps += 1;
        repJustCounted = true;
      }
      this.lastRepTime = nowMs;
    }

    return { state: this.state, reps: this.reps, repJustCounted };
  }

  reset() {
    this.state = "up";
    this.reps = 0;
    this.lastRepTime = 0;
  }
}
