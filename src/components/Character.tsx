import { useId } from "react";
import type { Skin } from "@/lib/character";

type Pt = [number, number];

/** One body per level. Half-widths and limb radii, in a 240 × 240 picture. */
const BODIES = [
  { size: 0.84, shoulder: 21, waist: 13, hip: 14, arm: 5.2, forearm: 4.4, delt: 6, thigh: 7.2, calf: 5, neck: 5, muscle: 0, pose: "down" },
  { size: 0.89, shoulder: 26, waist: 14.5, hip: 15.5, arm: 7.2, forearm: 5.8, delt: 8.5, thigh: 9, calf: 6.4, neck: 6.2, muscle: 0.3, pose: "down" },
  { size: 0.94, shoulder: 32, waist: 16.5, hip: 17.5, arm: 9.6, forearm: 7.4, delt: 11.5, thigh: 11.2, calf: 7.8, neck: 8, muscle: 0.6, pose: "hips" },
  { size: 0.97, shoulder: 38, waist: 18.5, hip: 20, arm: 12.4, forearm: 9.4, delt: 14.5, thigh: 13.6, calf: 9.4, neck: 10, muscle: 0.85, pose: "flex" },
  { size: 1, shoulder: 44, waist: 20.5, hip: 22.5, arm: 15, forearm: 11.2, delt: 17.5, thigh: 15.8, calf: 10.8, neck: 12.5, muscle: 1, pose: "flex" },
  { size: 1.03, shoulder: 47, waist: 21, hip: 23.5, arm: 16.2, forearm: 12, delt: 18.8, thigh: 16.8, calf: 11.4, neck: 13.5, muscle: 1, pose: "flex" },
] as const;

const f = (x: number) => Math.round(x * 100) / 100;

/** Outline of a limb that is ra thick at a and rb thick at b. */
function limb(a: Pt, ra: number, b: Pt, rb: number) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const phi = Math.acos((ra - rb) / Math.hypot(b[0] - a[0], b[1] - a[1]));
  const at = (c: Pt, r: number, t: number) => `${f(c[0] + r * Math.cos(t))} ${f(c[1] + r * Math.sin(t))}`;
  return (
    `M${at(a, ra, ang + phi)}L${at(b, rb, ang + phi)}A${rb} ${rb} 0 ${phi > Math.PI / 2 ? 1 : 0} 0 ${at(b, rb, ang - phi)}` +
    `L${at(a, ra, ang - phi)}A${ra} ${ra} 0 ${phi < Math.PI / 2 ? 1 : 0} 0 ${at(a, ra, ang + phi)}Z`
  );
}

/** Flames behind the body: x, height, width, delay. */
const FLAMES = [
  [-82, 78, 30, 0], [-62, 122, 38, 0.35], [-38, 158, 42, 0.7], [-13, 186, 44, 0.2],
  [13, 190, 44, 0.55], [38, 160, 42, 0.1], [62, 124, 38, 0.8], [82, 80, 30, 0.45],
];
const flame = (x: number, h: number, w: number) =>
  `M${x} 228C${f(x - w)} 226 ${f(x - w * 0.6)} ${f(224 - h * 0.4)} ${f(x - w * 0.08)} ${f(224 - h)}C${f(x + w * 0.2)} ${f(224 - h * 0.6)} ${f(x + w * 1.05)} 226 ${x} 228Z`;
const BOLTS = ["M-96 30l14 30-12 4 18 34", "M98 24l-16 32 13 3-19 36", "M-104 128l17 20-11 5 15 24", "M106 124l-17 22 11 5-16 24"];

/** The player's character: it gets bigger with each level. `locked` draws only a dark shape. */
export default function Character({
  level,
  color,
  skin = "region",
  locked = false,
  className,
}: {
  level: number;
  color: string;
  skin?: Skin;
  locked?: boolean;
  className?: string;
}) {
  const id = useId();
  const b = BODIES[Math.min(Math.max(level, 1), BODIES.length) - 1];
  const robot = skin === "robot" && !locked;
  const tone = level >= 6 ? "#ffd75a" : color;
  const glow = robot ? "#ff3b46" : tone;
  const fill = locked ? "#20202d" : `url(#${id}-body)`;
  // Dark body, lit edges. Level 1 hasn't got its light yet.
  const edge = locked ? "#4a4a5e" : robot ? "#12151c" : level === 1 ? `color-mix(in srgb, ${tone} 30%, #7a7a88)` : `color-mix(in srgb, ${tone} 72%, #ffffff)`;
  const cloth = locked ? "#15151e" : robot ? "#2a303c" : `color-mix(in srgb, ${tone} ${level === 1 ? 18 : 42}%, #0b0b12)`;
  const { shoulder: sh, waist: wa, hip } = b;

  const sides = [-1, 1].map((s) => {
    const p = (x: number, y: number): Pt => [s * x, y];
    const joint = p(sh - b.delt * 0.35, 82);
    const [elbow, hand] =
      b.pose === "flex"
        ? [p(sh + 27, 88), p(sh + 19, 50)]
        : b.pose === "hips"
          ? [p(sh + 17, 112), p(wa + 5, 139)]
          : [p(sh + b.arm * 0.7 + 1, 113), p(sh + b.arm * 0.8, 143)];
    const knee = p(hip * 0.72 + 3, 187);
    const foot = p(hip * 0.78 + 6, 217);
    return { s, joint, elbow, hand, hipJoint: p(hip * 0.5, 156), knee, foot };
  });

  const torso =
    `M${-b.neck} 64Q${-sh * 0.55} 67 ${-sh} 78Q${-sh * 1.04} 98 ${f(-wa - (sh - wa) * 0.4)} 117Q${-wa} 130 ${-wa} 142L${-hip} 158` +
    `H${hip}L${wa} 142Q${wa} 130 ${f(wa + (sh - wa) * 0.4)} 117Q${sh * 1.04} 98 ${sh} 78Q${sh * 0.55} 67 ${b.neck} 64Z`;

  return (
    <svg viewBox="-120 0 240 240" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="20" x2="0" y2="225" gradientUnits="userSpaceOnUse">
          {robot ? (
            <>
              <stop offset="0" stopColor="#d5dce7" />
              <stop offset=".5" stopColor="#7c879a" />
              <stop offset="1" stopColor="#343b49" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor={`color-mix(in srgb, ${tone} ${8 + level * 2}%, #16161f)`} />
              <stop offset="1" stopColor={`color-mix(in srgb, ${tone} ${level * 2}%, #0c0c13)`} />
            </>
          )}
        </linearGradient>
        <linearGradient id={`${id}-fire`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={glow} stopOpacity=".7" />
          <stop offset=".55" stopColor={glow} stopOpacity=".42" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}-halo`}>
          <stop offset="0" stopColor={glow} stopOpacity={[0.12, 0.3, 0.5, 0.5, 0.6, 0.7][level - 1]} />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>

      {!locked && (
        <>
          <circle cy="120" r="118" fill={`url(#${id}-halo)`} />
          {level >= 6 && (
            <g className="char-rays" opacity=".28">
              {Array.from({ length: 12 }, (_, i) => (
                <path key={i} d="M-7 -118L7 -118L2 -40L-2 -40Z" fill="#ffe08a" transform={`translate(0 112) rotate(${i * 30})`} opacity=".55" />
              ))}
            </g>
          )}
          {level >= 4 &&
            FLAMES.map(([x, h, w, d]) => (
              <path key={x} d={flame(x, h * (level >= 5 ? 1.08 : 0.92), w)} fill={`url(#${id}-fire)`} className="char-flame" style={{ animationDelay: `-${d}s` }} />
            ))}
          {level >= 5 &&
            BOLTS.map((d, i) => (
              <path key={d} d={d} fill="none" stroke="#fff" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" className="char-bolt" style={{ animationDelay: `${i * 0.55}s`, filter: `drop-shadow(0 0 5px ${glow})` }} />
            ))}
        </>
      )}
      <ellipse cy="226" rx={hip + 34} ry="6" fill="#000" opacity=".5" />

      <g transform={`translate(0 ${f(224 * (1 - b.size))}) scale(${b.size})`}>
        <g
          className={locked ? undefined : "char-breathe"}
          stroke={edge}
          strokeWidth="1.8"
          strokeLinejoin="round"
          fill={fill}
          style={locked || level === 1 ? undefined : { filter: `drop-shadow(0 0 ${level >= 3 ? 7 : 4}px ${glow})` }}
        >
          {sides.map(({ s, hipJoint, knee, foot }) => (
            <g key={s}>
              <path d={limb(knee, b.calf * 1.08, foot, b.calf * 0.72)} />
              <path d={limb(hipJoint, b.thigh * 1.12, knee, b.thigh * 0.76)} />
              <path d={limb(hipJoint, b.thigh * 1.2, [hipJoint[0] + (knee[0] - hipJoint[0]) * 0.5, 172], b.thigh * 1.06)} fill={cloth} />
              <path d={`M${f(foot[0] - s * 7)} 224V213H${f(foot[0] + s * 7)}Q${f(foot[0] + s * 15)} 215 ${f(foot[0] + s * 16)} 224Z`} fill={cloth} />
            </g>
          ))}
          <path d={torso} />
          <path d={`M${-wa - 0.5} 143L${-hip - 1} 160Q0 172 ${hip + 1} 160L${wa + 0.5} 143Z`} fill={cloth} />
          <path d={`M${-b.neck} 54V70H${b.neck}V54Z`} stroke="none" />
          <path d={`M${-b.neck} 56V65M${b.neck} 56V65`} />

          {!locked && b.muscle > 0 && !robot && (
            <g fill="none" stroke={edge} strokeWidth="1.5" strokeLinecap="round" opacity={b.muscle * 0.75}>
              <path d={`M0 80V139M${f(-sh * 0.8)} 93Q${f(-sh * 0.45)} 108 0 101Q${f(sh * 0.45)} 108 ${f(sh * 0.8)} 93`} />
              {b.muscle > 0.5 && <path d={`M${-wa * 0.62} 113Q0 116 ${wa * 0.62} 113M${-wa * 0.62} 123Q0 126 ${wa * 0.62} 123M${-wa * 0.58} 133Q0 136 ${wa * 0.58} 133`} />}
            </g>
          )}
          {robot && (
            <g>
              <path d={`M${f(-sh * 0.78)} 78H${f(sh * 0.78)}L${f(sh * 0.5)} 108H${f(-sh * 0.5)}Z`} fill="#5d6778" />
              <circle cy="92" r={5 + level} fill="#ff3b46" stroke="#ffd0d3" className="char-core" />
              <path d={`M${-wa * 0.7} 117H${wa * 0.7}M${-wa * 0.7} 125H${wa * 0.7}M${-wa * 0.7} 133H${wa * 0.7}`} stroke="#2a303c" strokeWidth="2.6" />
            </g>
          )}

          {sides.map(({ s, joint, elbow, hand }) => {
            const mid: Pt = [(joint[0] + elbow[0]) / 2, (joint[1] + elbow[1]) / 2];
            return (
              <g key={s}>
                <path d={limb(elbow, b.forearm, hand, b.forearm * 0.66)} />
                <path d={limb(joint, b.arm, elbow, b.arm * 0.74)} />
                {b.pose === "flex" && <ellipse cx={f(mid[0] + s * 4)} cy={f(mid[1] - b.arm * 0.55)} rx={f(b.arm * 0.95)} ry={f(b.arm * 0.72)} />}
                <circle cx={f(joint[0])} cy={joint[1]} r={b.delt} />
                <circle cx={f(hand[0])} cy={hand[1]} r={f(b.forearm * 0.62 + 2.6)} fill={robot || locked ? cloth : undefined} />
                {robot && (
                  <>
                    <circle cx={f(joint[0])} cy={joint[1]} r={f(b.delt * 0.42)} fill="#2a303c" />
                    <circle cx={f(elbow[0])} cy={elbow[1]} r={f(b.forearm * 0.6)} fill="#2a303c" />
                  </>
                )}
              </g>
            );
          })}

          {robot ? (
            <g>
              <path d="M0 30V17" strokeWidth="3" stroke="#98a3b5" />
              <circle cy="15" r="3.6" fill="#ff3b46" className="char-core" />
              <rect x="-15" y="30" width="30" height="29" rx="7" />
              <rect x="-12" y="40" width="24" height="8" rx="4" fill="#12151c" />
              <rect x="-9" y="42.4" width="18" height="3.2" rx="1.6" fill="#ff3b46" stroke="none" className="char-core" />
            </g>
          ) : (
            <g>
              <path d="M-13 42V50Q-12 60 0 62Q12 60 13 50V42Z" />
              <path d="M-17.5 51V42A17.5 19 0 0 1 17.5 42V51L12.5 53V45.5Q0 41.5 -12.5 45.5V53Z" fill={cloth} />
              {!locked && (
                <path
                  d="M-9.5 48.2L-3 50.8L-8.5 51.6ZM9.5 48.2L3 50.8L8.5 51.6Z"
                  fill={level === 1 ? "#b9b9c6" : "#fff"}
                  stroke="none"
                  style={level === 1 ? undefined : { filter: `drop-shadow(0 0 3px ${glow})` }}
                />
              )}
              {level >= 6 && !locked && <path d="M0 27l2.2 4.6 5 .6-3.7 3.4 1 5L0 38.2l-4.5 2.4 1-5-3.7-3.4 5-.6Z" fill="#fff" stroke="none" />}
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}
