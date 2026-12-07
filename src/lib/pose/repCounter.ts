// Push-up rep counter driven by shoulder movement, not elbow angle.
//
// Why: replaying real recordings through MediaPipe showed the elbow angle at
// the bottom of genuine reps sits around 90–112°, right on top of any fixed
// threshold, so an angle-based counter missed over half of real reps. What
// separates a push-up from everything else is simpler: the shoulders drop a
// clear distance toward the floor while the hands stay planted, then come back
// up. Waving, standing, kneeling and fidgeting move the hands (or nothing).
//
// All distances are normalized by shoulder width (measured at the top of the
// rep) so the thresholds hold at different distances from the camera, and all
// smoothing is time-based so it behaves the same at 10 fps or 30 fps.

/** Shoulder drop (× shoulder width) that counts as reaching the bottom. */
export const DOWN_DROP_RATIO = 0.14;
/** Fraction of the way back up (from the lowest point) that completes the rep. */
const RETURN_FRACTION = 0.6;
/** Hands may drift this far (× shoulder width) from where they were at the top. */
const WRIST_DRIFT_MAX = 0.3;
const MIN_REP_INTERVAL_MS = 350;
/** Time constant of the shoulder-height smoothing filter. */
const SMOOTH_TAU_MS = 80;

export type RepState = "up" | "down";

export type RepFrame = {
  /** Mid-shoulder Y, normalized image coords (grows downward). */
  shoulderY: number;
  /** Horizontal distance between shoulders, normalized image coords. */
  shoulderWidth: number;
  /** Average position of the visible wrists. Leave out to count without watching the hands. */
  wrist?: { x: number; y: number };
};

export type RepCounterResult = {
  state: RepState;
  reps: number;
  repJustCounted: boolean;
  /** 0 at the top, 1 once the shoulders have dropped deep enough to count. */
  depth: number;
};

export class RepCounter {
  private state: RepState = "up";
  private reps = 0;
  private lastRepTime = -Infinity;

  private smoothY: number | null = null;
  private lastFrameMs: number | null = null;

  private started = false;
  private anchorWrist: { x: number; y: number } | undefined;
  private topY = 0;
  private topScale = 0;
  private bottomY = 0;

  /** Feed one frame taken while the user is in push-up posture. */
  update(frame: RepFrame, nowMs: number): RepCounterResult {
    const alpha = this.lastFrameMs === null ? 1 : 1 - Math.exp(-(nowMs - this.lastFrameMs) / SMOOTH_TAU_MS);
    this.smoothY = this.smoothY === null ? frame.shoulderY : this.smoothY + alpha * (frame.shoulderY - this.smoothY);
    this.lastFrameMs = nowMs;
    const y = this.smoothY;
    const width = Math.max(frame.shoulderWidth, 0.05);

    if (!this.started) {
      this.startTop(y, width, frame.wrist);
      return this.result(false, 0);
    }

    const drift =
      frame.wrist && this.anchorWrist
        ? Math.hypot(frame.wrist.x - this.anchorWrist.x, frame.wrist.y - this.anchorWrist.y) / this.topScale
        : 0;
    if (drift > WRIST_DRIFT_MAX) {
      // Hands moved: whatever this was, it wasn't a push-up. Start over here.
      this.state = "up";
      this.startTop(y, width, frame.wrist);
      return this.result(false, 0);
    }

    let repJustCounted = false;
    if (this.state === "up") {
      if (y < this.topY) {
        this.topY = y;
        this.topScale = width;
      }
      if ((y - this.topY) / this.topScale > DOWN_DROP_RATIO) {
        this.state = "down";
        this.bottomY = y;
      }
    } else {
      this.bottomY = Math.max(this.bottomY, y);
      // Never ask for a bigger rise than the drop that starts a rep. A player who
      // gets down into position after the clock starts has a "top" from before
      // the plank, too high to return to, and used to be stuck here for good.
      const rise = Math.min(RETURN_FRACTION * (this.bottomY - this.topY), DOWN_DROP_RATIO * this.topScale);
      if (this.bottomY - y >= rise) {
        this.state = "up";
        if (nowMs - this.lastRepTime >= MIN_REP_INTERVAL_MS) {
          this.reps += 1;
          this.lastRepTime = nowMs;
          repJustCounted = true;
        }
        this.startTop(y, width, frame.wrist);
      }
    }

    const drop = (y - this.topY) / this.topScale;
    return this.result(repJustCounted, Math.min(1, Math.max(0, drop / DOWN_DROP_RATIO)));
  }

  /** Call when the user leaves push-up posture or tracking is lost. */
  interrupt() {
    this.state = "up";
    this.started = false;
    this.smoothY = null;
    this.lastFrameMs = null;
  }

  reset() {
    this.interrupt();
    this.reps = 0;
    this.lastRepTime = -Infinity;
  }

  private startTop(y: number, width: number, wrist: RepFrame["wrist"]) {
    this.started = true;
    this.topY = y;
    this.topScale = width;
    this.anchorWrist = wrist;
  }

  private result(repJustCounted: boolean, depth: number): RepCounterResult {
    return { state: this.state, reps: this.reps, repJustCounted, depth };
  }
}
