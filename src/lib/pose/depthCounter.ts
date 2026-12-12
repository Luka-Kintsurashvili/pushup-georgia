// Counts push-ups by how far down the player really goes: 0% = arms straight,
// 100% = chest at the floor. The meter on screen and the count use the same number.
//
// The shoulders' drop alone can't say that: with the phone closer or leaning
// differently, the same push-up covers more or less of the picture. But the phone
// and the feet are both at floor level, so the feet mark the floor's height in the
// picture wherever the phone stands. Measured on recordings from two setups, the
// shoulders are 1.0–1.4 shoulder widths above the feet with straight arms and
// about 0.45 with the chest at the floor.

/** Shoulder height above the feet (× shoulder width) with the chest at the floor. */
const CHEST_AT_FLOOR = 0.45;
/** Limits for the full way down (× shoulder width), in case the feet are misread. */
const FULL_MIN = 0.45;
const FULL_MAX = 1.2;

/** How deep a push-up has to go to count: halfway. Tiny dips measured 20–41%, proper push-ups 57–94%. */
export const TARGET_DEPTH = 0.5;
/** Coming back up to here completes it. */
const UP_DEPTH = 0.3;
/** Going down this much from the highest point means the next push-up has started. */
const TURN_DEPTH = 0.04;
/** Shoulders at least this high above the feet (× shoulder width): arms nearly straight, not resting at the bottom. */
const HIGH = 0.9;
/** Holding still that high for this long is the start position, so 0% is set there again. */
const HOLD_MS = 400;
const HOLD_DEPTH = 0.05;
const MIN_REP_INTERVAL_MS = 350;
const SHOULDER_TAU_MS = 50;
/** Shoulder width and feet barely change, so they are smoothed much more. */
const BODY_TAU_MS = 250;

/** All in units of the picture's height; Y grows downward. */
export type DepthFrame = { shoulderY: number; shoulderWidth: number; feetY: number };
export type DepthResult = {
  state: "up" | "down";
  repJustCounted: boolean;
  depth: number;
  /** Where this push-up started (its 0%): shoulders above the feet, × shoulder width. Arms straight is about 1.0–1.4. */
  topHeight: number;
};

type Top = { y: number; full: number };

export class DepthCounter {
  private state: "up" | "down" = "up";
  private lastRepMs = -Infinity;
  private lastMs = 0;
  private body: DepthFrame | null = null;
  /** Where 0% is. */
  private top: Top = { y: 0, full: 1 };
  /** Highest point since the last push-up: becomes the new 0% once the player goes down again. */
  private nextTop: Top | null = null;
  private bottomY = 0;
  /** Where and since when the shoulders have been still. */
  private hold = { y: 0, ms: 0 };

  /** Feed one frame where the body is readable. */
  update(frame: DepthFrame, nowMs: number): DepthResult {
    if (!this.body) {
      this.body = { ...frame };
      this.top = this.topHere();
    } else {
      const smooth = (from: number, to: number, tau: number) => from + (1 - Math.exp(-(nowMs - this.lastMs) / tau)) * (to - from);
      this.body.shoulderY = smooth(this.body.shoulderY, frame.shoulderY, SHOULDER_TAU_MS);
      // Deep down the head hides the body, so only measure it near the top.
      if ((frame.feetY - frame.shoulderY) / frame.shoulderWidth >= HIGH) {
        this.body.shoulderWidth = smooth(this.body.shoulderWidth, frame.shoulderWidth, BODY_TAU_MS);
        this.body.feetY = smooth(this.body.feetY, frame.feetY, BODY_TAU_MS);
      }
    }
    this.lastMs = nowMs;
    const y = this.body.shoulderY;

    if (this.nextTop) {
      if (y <= this.nextTop.y) this.nextTop = this.topHere();
      else if ((y - this.nextTop.y) / this.nextTop.full > TURN_DEPTH) {
        this.top = this.nextTop;
        this.nextTop = null;
      }
    } else if (y < this.top.y) {
      this.top = this.topHere();
    }

    if (Math.abs(y - this.hold.y) / this.top.full > HOLD_DEPTH) {
      this.hold = { y, ms: nowMs };
    } else if (nowMs - this.hold.ms >= HOLD_MS && (this.body.feetY - y) / this.body.shoulderWidth >= HIGH) {
      // Getting down from kneeling leaves 0% far too high, and the meter stuck near 100%.
      this.state = "up";
      this.top = this.topHere();
      this.nextTop = null;
    }

    const depth = (y - this.top.y) / this.top.full;
    let repJustCounted = false;
    if (this.state === "up") {
      if (depth >= TARGET_DEPTH && !this.nextTop) {
        this.state = "down";
        this.bottomY = y;
      }
    } else {
      this.bottomY = Math.max(this.bottomY, y);
      const rise = (this.bottomY - y) / this.top.full;
      // The second way is for a 0% set too high, e.g. before getting down into
      // position: the player can't get back there, but a big enough rise is enough.
      if ((depth <= UP_DEPTH && rise >= TARGET_DEPTH - UP_DEPTH) || rise >= TARGET_DEPTH) {
        this.state = "up";
        this.nextTop = this.topHere();
        if (nowMs - this.lastRepMs >= MIN_REP_INTERVAL_MS) {
          this.lastRepMs = nowMs;
          repJustCounted = true;
        }
      }
    }
    const topHeight = (this.body.feetY - this.top.y) / this.body.shoulderWidth;
    return { state: this.state, repJustCounted, depth: Math.min(1, Math.max(0, depth)), topHeight };
  }

  /** Call when the player leaves push-up position or tracking is lost. */
  interrupt() {
    this.state = "up";
    this.body = null;
    this.nextTop = null;
  }

  reset() {
    this.interrupt();
    this.lastRepMs = -Infinity;
  }

  private topHere(): Top {
    const { shoulderY, shoulderWidth, feetY } = this.body!;
    const full = (feetY - shoulderY) / shoulderWidth - CHEST_AT_FLOOR;
    return { y: shoulderY, full: Math.min(FULL_MAX, Math.max(FULL_MIN, full)) * shoulderWidth };
  }
}
