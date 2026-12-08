"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { askForTilt, judgeLean, leanFrom, type LeanVerdict } from "@/lib/phoneTilt";

/** "off" = not asked yet, "none" = this phone or browser won't tell us (or the player said no). */
export type TiltState = "off" | "needs_tap" | "on" | "none";
export type Tilt = { state: TiltState; lean: number; verdict: LeanVerdict };

/** No reading after this long means there is no sensor. */
const NO_SENSOR_MS = 1500;
const SMOOTH_MS = 150;

export function usePhoneTilt() {
  const [tilt, setTilt] = useState<Tilt>({ state: "off", lean: 0, verdict: "ok" });
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);

  const listen = useCallback(() => {
    if (stopRef.current) return;
    let lean: number | null = null;
    let lastMs = 0;
    let verdict: LeanVerdict | null = null;
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      const now = performance.now();
      const raw = leanFrom(e.beta, e.gamma);
      lean = lean === null ? raw : lean + (raw - lean) * (1 - Math.exp(-(now - lastMs) / SMOOTH_MS));
      lastMs = now;
      verdict = judgeLean(lean, verdict);
      const next: Tilt = { state: "on", lean: Math.round(lean), verdict };
      // Sensors report 60 times a second: only redraw when something visible changes.
      setTilt((t) => (t.state === "on" && t.lean === next.lean && t.verdict === next.verdict ? t : next));
    };
    window.addEventListener("deviceorientation", onTilt);
    const noSensor = setTimeout(() => {
      if (lean === null) setTilt((t) => ({ ...t, state: "none" }));
    }, NO_SENSOR_MS);
    stopRef.current = () => {
      window.removeEventListener("deviceorientation", onTilt);
      clearTimeout(noSensor);
      stopRef.current = null;
    };
  }, []);

  /** Call straight from a tap when possible: iPhones only show their question then. */
  const enable = useCallback(async () => {
    const answer = await askForTilt();
    if (answer === "granted") listen();
    else setTilt((t) => (t.state === "on" ? t : { ...t, state: answer === "needs_tap" ? "needs_tap" : "none" }));
  }, [listen]);

  return { tilt, enable };
}
