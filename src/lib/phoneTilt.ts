// How upright the phone stands, from its tilt sensor.
//
// 0° = lying on its back, 90° = straight up, over 90° = leaning towards the player.
// The same number comes out in portrait and landscape.

/** The phone is fine between these. First guess from geometry (feet leave the picture around 60°), to be set from phone tests. */
export const LEAN_OK_MIN = 68;
export const LEAN_OK_MAX = 93;
/** Once green, stay green for this many degrees more, so the light doesn't flicker at the edge. */
const LEAN_STICKY = 2;

export type LeanVerdict = "ok" | "too_flat" | "forward";

const RAD = Math.PI / 180;

/** `beta` and `gamma` are the angles of a deviceorientation event. */
export function leanFrom(beta: number, gamma: number): number {
  const c = Math.cos(beta * RAD) * Math.cos(gamma * RAD);
  return Math.acos(Math.max(-1, Math.min(1, c))) / RAD;
}

export function judgeLean(lean: number, before: LeanVerdict | null): LeanVerdict {
  const slack = before === "ok" ? LEAN_STICKY : 0;
  if (lean < LEAN_OK_MIN - slack) return "too_flat";
  if (lean > LEAN_OK_MAX + slack) return "forward";
  return "ok";
}

type AskableEvent = { requestPermission?: () => Promise<"granted" | "denied"> };

/**
 * iPhones only share the sensor after the player says yes, and only ask from a tap.
 * "needs_tap" = it wasn't asked, because this call didn't come from one.
 */
export async function askForTilt(): Promise<"granted" | "denied" | "needs_tap" | "unavailable"> {
  if (typeof DeviceOrientationEvent === "undefined") return "unavailable";
  const ask = (DeviceOrientationEvent as unknown as AskableEvent).requestPermission;
  if (!ask) return "granted";
  try {
    return await ask.call(DeviceOrientationEvent);
  } catch {
    return "needs_tap";
  }
}
