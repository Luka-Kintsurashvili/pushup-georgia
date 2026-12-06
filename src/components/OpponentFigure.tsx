"use client";

import { useEffect, useRef, useState } from "react";

// Side-view stick athlete, facing right. Each pose is a set of joint
// positions; the figure tweens between poses so it really stands up, drops
// into a plank, and does push-ups.

type Pt = [number, number];
type Pose = {
  head: Pt;
  shoulder: Pt;
  hip: Pt;
  knee: Pt;
  foot: Pt;
  elbow: Pt;
  hand: Pt;
};

// Ground line. Limb lengths are kept constant across poses (torso 40,
// thigh/shin 26, upper arm 21, forearm 23, neck 17) so the body never stretches.
const GROUND = 132;

export const POSES = {
  stand: {
    head: [100, 23],
    shoulder: [100, 40],
    hip: [100, 80],
    knee: [100, 106],
    foot: [100, GROUND],
    elbow: [102, 61],
    hand: [104, 84],
  },
  cheer: {
    head: [100, 23],
    shoulder: [100, 40],
    hip: [100, 80],
    knee: [100, 106],
    foot: [100, GROUND],
    elbow: [114, 24],
    hand: [126, 6],
  },
  kneel: {
    head: [150, 74],
    shoulder: [136, 84],
    hip: [100, 101],
    knee: [95, 126],
    foot: [70, 130],
    elbow: [141, 106],
    hand: [146, 130],
  },
  plankUp: {
    head: [161, 78],
    shoulder: [146, 86],
    hip: [111, 105],
    knee: [88, 118],
    foot: [65, 130],
    elbow: [146, 107],
    hand: [146, 130],
  },
  plankDown: {
    head: [172, 109],
    shoulder: [155, 112],
    hip: [116, 120],
    knee: [90, 125],
    foot: [65, 130],
    elbow: [135, 110],
    hand: [146, 130],
  },
} satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function mix(a: Pose, b: Pose, t: number): Pose {
  const out = {} as Pose;
  for (const k of Object.keys(a) as (keyof Pose)[]) {
    out[k] = [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t)];
  }
  return out;
}

/** Tween toward `target` over `durationMs`; returns the pose to draw this frame. */
function usePoseTween(target: PoseName, durationMs: number): Pose {
  const [pose, setPose] = useState<Pose>(POSES[target]);
  const current = useRef<Pose>(POSES[target]);

  useEffect(() => {
    const from = current.current;
    const to = POSES[target];
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / Math.max(durationMs, 1));
      const next = mix(from, to, ease(t));
      current.current = next;
      setPose(next);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return pose;
}

export default function OpponentFigure({
  pose,
  durationMs = 350,
  color = "#f6c945",
}: {
  pose: PoseName;
  durationMs?: number;
  color?: string;
}) {
  const p = usePoseTween(pose, durationMs);
  const line = (a: Pt, b: Pt, w: number) => (
    <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={w} strokeLinecap="round" />
  );
  return (
    <svg viewBox="0 0 200 140" className="h-full max-h-full w-full" aria-hidden>
      <ellipse cx={p.hip[0] + 10} cy={GROUND + 3} rx={70} ry={4} fill="black" opacity={0.45} />
      <line x1="8" y1={GROUND + 0.5} x2="192" y2={GROUND + 0.5} stroke="white" strokeOpacity={0.12} strokeWidth={1} />
      <g style={{ filter: `drop-shadow(0 0 10px ${color}66)` }}>
        {line(p.hip, p.knee, 9)}
        {line(p.knee, p.foot, 8)}
        {line(p.shoulder, p.hip, 14)}
        {line(p.shoulder, p.elbow, 7.5)}
        {line(p.elbow, p.hand, 7)}
        <circle cx={p.head[0]} cy={p.head[1]} r={10} fill={color} />
      </g>
    </svg>
  );
}
