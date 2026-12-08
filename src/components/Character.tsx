import { useId } from "react";
import Cape, { CapeShoulders } from "@/components/Cape";
import { LEVELS, type CapeKey } from "@/lib/character";

type Pt = [number, number];
const f = (x: number) => Math.round(x * 100) / 100;

/** Sizes of the thin beginner and of the 100 000 push-up giant. Every level is one equal step between them. */
const THIN = { size: 0.86, joint: 15.5, delt: 4.6, arm: 3.7, elbow: 3.1, fore: 3.5, wrist: 2.5, hand: 3.8, chest: 14.5, waist: 10.5, hip: 12, thigh: 5.6, knee: 4.1, calf: 4.3, ankle: 2.9, neck: 3.8, trap: 0, out: 4 };
const GIANT = { size: 1.07, joint: 50, delt: 23, arm: 20, elbow: 12.5, fore: 16, wrist: 8.5, hand: 9.5, chest: 53, waist: 31, hip: 32, thigh: 20.5, knee: 12.5, calf: 15.5, ankle: 8.5, neck: 15.5, trap: 15, out: 23 };

function bodyFor(level: number) {
  const t = (Math.min(Math.max(level, 1), LEVELS.length) - 1) / (LEVELS.length - 1);
  const b = { ...THIN };
  for (const k of Object.keys(THIN) as (keyof typeof THIN)[]) b[k] = f(THIN[k] + (GIANT[k] - THIN[k]) * t);
  return { ...b, t };
}

/** Outline of a limb that is ra thick at a and rb thick at b. */
function limb(a: Pt, ra: number, b: Pt, rb: number) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const phi = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / Math.hypot(b[0] - a[0], b[1] - a[1]))));
  const at = (c: Pt, r: number, t: number) => `${f(c[0] + r * Math.cos(t))} ${f(c[1] + r * Math.sin(t))}`;
  return (
    `M${at(a, ra, ang + phi)}L${at(b, rb, ang + phi)}A${rb} ${rb} 0 ${phi > Math.PI / 2 ? 1 : 0} 0 ${at(b, rb, ang - phi)}` +
    `L${at(a, ra, ang - phi)}A${ra} ${ra} 0 ${phi < Math.PI / 2 ? 1 : 0} 0 ${at(a, ra, ang + phi)}Z`
  );
}
const between = (a: Pt, b: Pt, k: number): Pt => [f(a[0] + (b[0] - a[0]) * k), f(a[1] + (b[1] - a[1]) * k)];

/** Several shapes drawn as one, with a single line of light around all of them. */
function Part({ d, fill, edge }: { d: string[]; fill: string; edge: string }) {
  return (
    <>
      {d.map((p, i) => (
        <path key={`e${i}`} d={p} fill={edge} stroke={edge} strokeWidth="3.2" strokeLinejoin="round" />
      ))}
      {d.map((p, i) => (
        <path key={i} d={p} fill={fill} />
      ))}
    </>
  );
}

/** The player's character, from the front or from behind. `locked` draws only a dark shape. */
export default function Character({
  level,
  color,
  cape = null,
  back = false,
  locked = false,
  className,
}: {
  level: number;
  color: string;
  cape?: CapeKey | null;
  back?: boolean;
  locked?: boolean;
  className?: string;
}) {
  const id = useId();
  const b = bodyFor(level);
  const fill = locked ? "#20202d" : `url(#${id}-body)`;
  const edge = locked ? "#4a4a5e" : `color-mix(in srgb, ${color} ${f(45 + b.t * 30)}%, #ffffff)`;
  const cloth = locked ? "#20202d" : `color-mix(in srgb, ${color} 26%, #0b0b12)`;
  const half = f(b.joint + b.delt * 0.35);

  const sides = [-1, 1].map((s) => {
    const p = (x: number, y: number): Pt => [f(s * x), y];
    const joint = p(b.joint, f(75 + b.delt * 0.45));
    const elbow = p(b.joint + b.out, 112);
    const wrist = p(b.joint + b.out * 1.02 + 1, 139);
    const hip = p(b.hip - b.thigh * 0.86, 143);
    const knee = p(b.hip * 0.72 + 1.5, 181);
    const ankle = p(b.hip * 0.8 + 2, 213);
    const hem = between(hip, knee, 0.58);
    return {
      s,
      // Where the shoulder, the biceps and the forearm meet.
      cuts: [
        `M${f(joint[0] - s * b.arm * 0.75)} ${f(joint[1] + b.delt * 0.55)}Q${f(joint[0] + s * b.arm * 0.35)} ${f(joint[1] + b.delt * 1.1)} ${f(joint[0] + s * b.arm * 0.9)} ${f(joint[1] + b.delt * 0.2)}`,
        `M${f(elbow[0] - s * b.elbow * 0.75)} ${f(elbow[1] - 3)}Q${elbow[0]} ${f(elbow[1] + 3)} ${f(elbow[0] + s * b.elbow * 0.55)} ${f(elbow[1] - 2)}`,
      ].join(""),
      arm: [
        limb(joint, b.delt, between(joint, elbow, 0.45), b.arm),
        limb(between(joint, elbow, 0.45), b.arm, elbow, b.elbow),
        limb(elbow, b.elbow, between(elbow, wrist, 0.3), b.fore),
        limb(between(elbow, wrist, 0.3), b.fore, wrist, b.wrist),
        limb(wrist, b.wrist, p(b.joint + b.out * 1.02 + 1, f(139 + b.hand)), b.hand),
      ],
      leg: [
        limb(hip, b.thigh, between(hip, knee, 0.35), f(b.thigh * 1.02)),
        limb(between(hip, knee, 0.35), f(b.thigh * 1.02), knee, b.knee),
        limb(knee, b.knee, between(knee, ankle, 0.32), b.calf),
        limb(between(knee, ankle, 0.32), b.calf, ankle, b.ankle),
      ],
      // Shorts: outside of the leg, hem, inside of the leg.
      short:
        `M0 ${f(133 + b.t * 2)}H${f(s * (b.waist + 0.8))}Q${f(s * (b.hip + b.thigh * 0.16 + 1))} 141 ${f(hem[0] + s * (b.thigh + 1.6))} ${f(hem[1] + 1)}` +
        `Q${hem[0]} ${f(hem[1] + 4)} ${f(s * Math.max(1.4, Math.abs(hem[0]) - b.thigh - 1))} ${f(hem[1] + 2)}L0 ${f(150 + b.t * 3)}Z`,
      boot: `M${f(ankle[0] - s * (b.ankle + 2))} 224V208H${f(ankle[0] + s * (b.ankle + 2))}V214Q${f(ankle[0] + s * (b.ankle + 8))} 216 ${f(ankle[0] + s * (b.ankle + 9))} 224Z`,
    };
  });

  const line = (s: number) =>
    `${f(s * b.neck)} 66 ${f(s * b.joint * 0.5)} ${f(71 - b.trap * 0.75)} ${f(s * b.joint)} 74`;
  const torso =
    `M${-b.neck} 52V60C${line(-1)}C${f(-b.chest * 1.05)} 92 ${-b.chest} 100 ${f(-b.chest * 0.93)} 106Q${-b.waist} 120 ${-b.waist} 131L${-b.hip} 144` +
    `H${b.hip}L${b.waist} 131Q${b.waist} 120 ${f(b.chest * 0.93)} 106C${b.chest} 100 ${f(b.chest * 1.05)} 92 ${b.joint} 74` +
    `C${f(b.joint * 0.5)} ${f(71 - b.trap * 0.75)} ${b.neck} 66 ${b.neck} 60V52Z`;
  const muscle = Math.min(1, Math.max(0, (b.t - 0.08) / 0.45));
  const helmet = back
    ? "M-17 54V42A17 18.5 0 0 1 17 42V54Q0 59 -17 54Z"
    : "M-17 52V42A17 18.5 0 0 1 17 42V52L12 54V46Q0 42 -12 46V54Z";

  return (
    <svg viewBox="-120 0 240 240" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="20" x2="0" y2="225" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={`color-mix(in srgb, ${color} 22%, #1b1b26)`} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${color} 8%, #0e0e15)`} />
        </linearGradient>
        <radialGradient id={`${id}-halo`}>
          <stop offset="0" stopColor={color} stopOpacity={f(0.12 + b.t * 0.4)} />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      {!locked && <circle cy="120" r="118" fill={`url(#${id}-halo)`} />}
      <ellipse cy="226" rx={b.hip + 30} ry="6" fill="#000" opacity=".5" />

      <g transform={`translate(0 ${f(224 * (1 - b.size))}) scale(${b.size})`}>
        <g className={locked ? undefined : "char-breathe"}>
          {cape && !back && <Cape cape={cape} half={half} />}
          <g style={locked ? undefined : { filter: `drop-shadow(0 0 ${f(1.5 + b.t * 5)}px ${color})` }}>
            {sides.map((x) => (
              <g key={x.s}>
                <Part d={x.leg} fill={fill} edge={edge} />
                <Part d={[x.boot]} fill={cloth} edge={edge} />
              </g>
            ))}
            <Part d={[torso]} fill={fill} edge={edge} />
            <Part d={[sides[0].short, sides[1].short]} fill={cloth} edge={edge} />
            {!locked && !back && muscle > 0 && (
              <g fill="none" stroke={edge} strokeWidth="1.4" strokeLinecap="round" opacity={f(muscle * 0.7)}>
                <path d={`M0 82V130M${f(-b.chest * 0.78)} 94Q${f(-b.chest * 0.42)} ${f(101 + b.t * 7)} 0 ${f(98 + b.t * 3)}Q${f(b.chest * 0.42)} ${f(101 + b.t * 7)} ${f(b.chest * 0.78)} 94`} />
                <path d={[109, 116.5, 124].map((y) => `M${f(-b.waist * 0.6)} ${y}Q0 ${y + 2.5} ${f(b.waist * 0.6)} ${y}`).join("")} />
              </g>
            )}
            {sides.map((x) => (
              <g key={x.s}>
                <Part d={x.arm} fill={fill} edge={edge} />
                {!locked && muscle > 0 && <path d={x.cuts} fill="none" stroke={edge} strokeWidth="1.4" strokeLinecap="round" opacity={f(muscle * 0.6)} />}
              </g>
            ))}
          </g>
          {cape && back && <Cape cape={cape} half={half} />}
          {cape && <CapeShoulders cape={cape} half={half} neck={b.neck} trap={b.trap} back={back} />}
          <Part d={back ? [helmet] : ["M-13 42V50Q-12 61 0 63Q12 61 13 50V42Z"]} fill={back ? cloth : fill} edge={edge} />
          {!back && (
            <>
              <Part d={[helmet]} fill={cloth} edge={edge} />
              {!locked && <path d="M-9.5 49L-3 51.5L-8.5 52.3ZM9.5 49L3 51.5L8.5 52.3Z" fill="#fff" />}
            </>
          )}
        </g>
      </g>
    </svg>
  );
}
