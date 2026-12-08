"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LOOKS } from "@/components/Cape";
import { bodyFor, f, limb, Part, type Pt } from "@/components/Character";
import type { CapeKey } from "@/lib/character";
import type { Look } from "@/lib/look";

// The opponent's character from the side, facing right, with the same body
// sizes and colours as Character. Each pose is a set of joint positions; the
// figure tweens between poses so it really stands up, drops into a plank, and
// does push-ups. No blur or glow filters in here: it is redrawn on every frame
// while the phone is busy watching the player.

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

/** Character is drawn about 200 high, this figure about 119. */
const SCALE = 0.58;
const LINE = 2.2;

const add = (p: Pt, q: Pt, k = 1): Pt => [f(p[0] + q[0] * k), f(p[1] + q[1] * k)];
const at = (p: Pt) => `${p[0]} ${p[1]}`;

/** The cape lies on the back, and its end hangs down when the body is level. */
function SideCape({ cape, shoulder, hip, thick, id }: { cape: CapeKey; shoulder: Pt; hip: Pt; thick: number; id: string }) {
  const look = LOOKS[cape];
  const long = Math.hypot(hip[0] - shoulder[0], hip[1] - shoulder[1]);
  const along: Pt = [(hip[0] - shoulder[0]) / long, (hip[1] - shoulder[1]) / long];
  const out: Pt = [-along[1], along[0]]; // Away from the back.
  const level = Math.abs(along[0]); // 0 standing, 1 lying flat.
  const spot = (down: number, off: number, fall = 0): Pt => [
    f(shoulder[0] + along[0] * down + out[0] * off),
    f(Math.min(shoulder[1] + along[1] * down + out[1] * off + fall * level, GROUND - 2)),
  ];

  const neck = spot(-thick * 0.75, thick * 0.35);
  const front = spot(thick * 0.1, -thick * 0.55);
  const top = spot(long * 0.45, thick * 1.25 + 3);
  const endTop = spot(long * 1.6, thick * 1.1 + 13 - level * 4, 6);
  const endLow = spot(long * 1.42, thick * 0.1 + 1, 17);
  const under = spot(long * 0.6, -thick * 0.1, 3);

  // The hem, cut the same way as on the front view.
  const n = look.hem === "wave" ? 2 : 4;
  let hem = "";
  for (let i = 0; i < n; i++) {
    const p = (k: number, o = 0) => at([f(endTop[0] + (endLow[0] - endTop[0]) * k + along[0] * o), f(endTop[1] + (endLow[1] - endTop[1]) * k + along[1] * o)]);
    const a = i / n;
    const b = (i + 1) / n;
    if (look.hem === "wave") hem += `Q${p((a + b) / 2, i % 2 ? -4 : 5)} ${p(b)}`;
    else if (look.hem === "torn") hem += `L${p(a + 0.45 / n, -6)}L${p(b)}`;
    else hem += `Q${p(a + 0.15 / n, 3)} ${p((a + b) / 2, 10)}Q${p(a + 0.7 / n, 0)} ${p(b)}`;
  }
  const shape = `M${at(neck)}Q${at(top)} ${at(endTop)}${hem}Q${at(under)} ${at(front)}Z`;
  const fold = (k: number) => {
    const a = add([neck[0] * (1 - k), neck[1] * (1 - k)], front, k);
    const c = add([top[0] * (1 - k), top[1] * (1 - k)], under, k);
    const b = add([endTop[0] * (1 - k), endTop[1] * (1 - k)], endLow, k);
    return `M${at(a)}Q${at(c)} ${at(b)}`;
  };
  return (
    <g>
      <linearGradient id={`${id}-cape`} gradientUnits="userSpaceOnUse" x1={neck[0]} y1={neck[1]} x2={f(endTop[0] * 1.35 - neck[0] * 0.35)} y2={f(endTop[1] * 1.35 - neck[1] * 0.35)}>
        {look.cloth.map((c, i) => (
          <stop key={i} offset={i / 2} stopColor={c} />
        ))}
      </linearGradient>
      {look.glow && <path d={shape} fill="none" stroke={look.glow} strokeWidth="6" strokeLinejoin="round" opacity=".28" />}
      <path d={shape} fill={`url(#${id}-cape)`} stroke={look.trim ?? look.cloth[2]} strokeWidth="1" strokeLinejoin="round" />
      <path d={fold(0.35) + fold(0.7)} fill="none" stroke="#000" strokeWidth="1.6" opacity=".25" />
      {look.trim && <path d={`M${at(endTop)}${hem}`} fill="none" stroke={look.trim} strokeWidth="2.4" strokeLinejoin="round" />}
      {cape === "stars" &&
        [[0.2, 0.3], [0.45, 0.6], [0.6, 0.25], [0.75, 0.7], [0.85, 0.4], [0.35, 0.8]].map(([d, k]) => {
          const p = spot(long * 1.45 * d, (1 - k) * thick * 1.1 + 2, 10 * d * k);
          return <circle key={d} cx={p[0]} cy={p[1]} r="1" fill="#fff" />;
        })}
    </g>
  );
}

export default function OpponentFigure({
  pose,
  durationMs = 350,
  look,
  color,
}: {
  pose: PoseName;
  durationMs?: number;
  look: Look;
  color: string;
}) {
  const id = useId();
  const p = usePoseTween(pose, durationMs);
  const b = bodyFor(look.level);
  const fill = `url(#${id}-body)`;
  const edge = `color-mix(in srgb, ${color} ${f(45 + b.t * 30)}%, #ffffff)`;
  const cloth = `color-mix(in srgb, ${color} 26%, #0b0b12)`;
  const far = `color-mix(in srgb, ${color} 12%, #08080d)`;
  const farEdge = `color-mix(in srgb, ${color} 45%, #08080d)`;
  const r = (size: number, least = 0) => f(Math.max(size * SCALE, least));
  const mid = (a: Pt, c: Pt, k: number): Pt => [f(a[0] + (c[0] - a[0]) * k), f(a[1] + (c[1] - a[1]) * k)];

  // From the side a chest is about half as deep as it is wide.
  const chest = r(b.chest * 0.56, 5.4);
  const waist = r(b.waist * 0.56, 4);
  const hips = r(b.hip * 0.56, 4.6);
  const rib = mid(p.shoulder, p.hip, 0.22);
  const belly = mid(p.shoulder, p.hip, 0.68);

  const arm = [
    limb(p.shoulder, r(b.delt, 3.4), mid(p.shoulder, p.elbow, 0.5), r(b.arm, 2.7)),
    limb(mid(p.shoulder, p.elbow, 0.5), r(b.arm, 2.7), p.elbow, r(b.elbow, 2.2)),
    limb(p.elbow, r(b.elbow, 2.2), mid(p.elbow, p.hand, 0.3), r(b.fore, 2.5)),
    limb(mid(p.elbow, p.hand, 0.3), r(b.fore, 2.5), p.hand, r(b.wrist, 2)),
  ];
  const leg = [
    limb(p.hip, r(b.thigh, 4), mid(p.hip, p.knee, 0.4), r(b.thigh, 3.8)),
    limb(mid(p.hip, p.knee, 0.4), r(b.thigh, 3.8), p.knee, r(b.knee, 2.8)),
    limb(p.knee, r(b.knee, 2.8), mid(p.knee, p.foot, 0.35), r(b.calf, 3)),
    limb(mid(p.knee, p.foot, 0.35), r(b.calf, 3), p.foot, r(b.ankle, 2.2)),
  ];
  const torso = [limb(p.shoulder, f(chest * 0.8), rib, chest), limb(rib, chest, belly, waist), limb(belly, waist, p.hip, hips)];
  const shorts = [limb(belly, f(waist + 0.4), p.hip, f(hips + 0.5)), limb(p.hip, r(b.thigh + 1, 4.6), mid(p.hip, p.knee, 0.55), r(b.thigh + 1, 4.4))];
  const boot = limb(mid(p.knee, p.foot, 0.72), r(b.ankle + 2, 3.2), p.foot, r(b.ankle + 2, 3.2));
  const muscle = Math.min(1, Math.max(0, (b.t - 0.08) / 0.45));
  const tilt = f((Math.atan2(p.head[0] - p.shoulder[0], p.shoulder[1] - p.head[1]) * 180) / Math.PI);

  return (
    // Fitted to the plank. Standing up reaches above the box for a moment, so nothing is cut off.
    <svg viewBox="42 42 156 97" className="h-full max-h-full w-full overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="10" x2="0" y2={GROUND} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={`color-mix(in srgb, ${color} 30%, #1b1b26)`} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${color} 14%, #12121b)`} />
        </linearGradient>
        <radialGradient id={`${id}-halo`}>
          <stop offset="0" stopColor={color} stopOpacity={f(0.16 + b.t * 0.3)} />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="112" cy="92" rx="88" ry="56" fill={`url(#${id}-halo)`} />
      <ellipse cx={p.hip[0] + 10} cy={GROUND + 3} rx={70} ry={4} fill="black" opacity={0.45} />
      <line x1="8" y1={GROUND + 0.5} x2="192" y2={GROUND + 0.5} stroke="white" strokeOpacity={0.12} strokeWidth={1} />

      <g transform="translate(5 -2)">
        <Part d={leg} fill={far} edge={farEdge} line={LINE} />
        <Part d={arm} fill={far} edge={farEdge} line={LINE} />
      </g>
      <Part d={leg} fill={fill} edge={edge} line={LINE} />
      <Part d={[boot]} fill={cloth} edge={edge} line={LINE} />
      <Part d={[limb(p.shoulder, r(b.neck, 3), p.head, r(b.neck, 3)), ...torso]} fill={fill} edge={edge} line={LINE} />
      <Part d={shorts} fill={cloth} edge={edge} line={LINE} />
      {look.cape && <SideCape cape={look.cape} shoulder={p.shoulder} hip={p.hip} thick={chest} id={id} />}
      <Part d={arm} fill={fill} edge={edge} line={LINE} />
      {muscle > 0 && (
        <path
          d={`M${at(add(p.shoulder, [-r(b.arm) * 0.8, r(b.delt) * 0.7]))}Q${at(add(p.shoulder, [0, r(b.delt) * 1.25]))} ${at(add(p.shoulder, [r(b.arm) * 0.8, r(b.delt) * 0.6]))}`}
          fill="none"
          stroke={edge}
          strokeWidth="1"
          strokeLinecap="round"
          opacity={f(muscle * 0.7)}
        />
      )}
      <g transform={`translate(${at(p.head)}) rotate(${tilt})`}>
        <Part d={["M-4 8Q4 12 8 7L9.5 2L8 -4H-4Z"]} fill={fill} edge={edge} line={LINE} />
        <Part d={["M-9 8V-1A9.6 10.4 0 0 1 9.6 -2L2 0.5L1 8Q-4 10 -9 8Z"]} fill={cloth} edge={edge} line={LINE} />
        <path d="M4.2 2L8.4 1.2L7.6 3.4Z" fill="#fff" />
      </g>
    </svg>
  );
}
