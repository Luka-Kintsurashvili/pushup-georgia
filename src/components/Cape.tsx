import { useId } from "react";
import type { CapeKey } from "@/lib/character";

/** top, middle and bottom colour; trim along the hem; how the hem is cut; what makes the rare ones special. */
export const LOOKS: Record<CapeKey, { cloth: [string, string, string]; trim?: string; hem: "torn" | "wave" | "flame"; sign?: string; glow?: string }> = {
  plain: { cloth: ["#7d7a74", "#5f5c57", "#45433f"], hem: "torn" },
  red: { cloth: ["#f0343d", "#c01822", "#7d0d15"], hem: "wave" },
  blue: { cloth: ["#4b8dff", "#2257d6", "#12307f"], trim: "#dbe7ff", hem: "wave" },
  silver: { cloth: ["#f4f7fb", "#a9b3c2", "#6a7485"], trim: "#ffffff", hem: "wave", sign: "#4d5768", glow: "#c9d6ea" },
  gold: { cloth: ["#ffe795", "#eeb021", "#9a5d06"], trim: "#fff3c4", hem: "wave", sign: "#7d1016", glow: "#ffc93d" },
  fire: { cloth: ["#5e0710", "#ef3a12", "#ffd43b"], trim: "#fff1a8", hem: "flame", sign: "#ffd43b", glow: "#ff6a1a" },
  stars: { cloth: ["#120b3a", "#4a1fa8", "#19a7d8"], trim: "#c8f4ff", hem: "wave", sign: "#ffffff", glow: "#8a5cff" },
};

const f = (x: number) => Math.round(x * 100) / 100;
/** Same "random" numbers on the server and the phone. */
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return f(v - Math.floor(v));
};

/** The hem from left to right, as the end of a path that is already at its left corner. */
function hemPath(kind: "torn" | "wave" | "flame", half: number, y: number) {
  const n = kind === "wave" ? 5 : 7;
  const w = (half * 2) / n;
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = -half + i * w;
    if (kind === "wave") d += `Q${f(x + w / 2)} ${f(y + (i % 2 ? -7 : 10))} ${f(x + w)} ${y}`;
    else if (kind === "torn") d += `L${f(x + w * 0.45)} ${f(y - 4 - 9 * rnd(i))}L${f(x + w)} ${f(y - 6 * rnd(i + 9))}`;
    else d += `Q${f(x + w * 0.1)} ${f(y + 2)} ${f(x + w * 0.5)} ${f(y + 14 + 8 * rnd(i))}Q${f(x + w * 0.62)} ${f(y - 2)} ${f(x + w)} ${f(i === n - 1 ? y : y - 8)}`;
  }
  return d;
}

/** Borjgali: the Georgian sun with seven turning wings. */
function Sign({ color, y, r }: { color: string; y: number; r: number }) {
  return (
    <g transform={`translate(0 ${y}) scale(${f(r / 22)})`} fill={color}>
      {Array.from({ length: 7 }, (_, i) => (
        <path key={i} d="M0 0C7 -5 8 -13 1 -21C9 -20 16 -12 12 -3C9 1 4 2 0 0Z" transform={`rotate(${f((i * 360) / 7)})`} />
      ))}
      <circle r="3.6" />
    </g>
  );
}

/** A cape hanging from the shoulders at y 70. `half` is half the width at the shoulders. */
export default function Cape({ cape, half, still = false }: { cape: CapeKey; half: number; still?: boolean }) {
  const id = useId();
  const look = LOOKS[cape];
  const wide = f(half * 1.12 + 27);
  const y = 208;
  const hem = hemPath(look.hem, wide, y);
  const shape = `M${-half} 72C${f(-half - 8)} 110 ${f(-wide + 2)} 160 ${-wide} ${y}${hem}C${f(wide - 2)} 160 ${f(half + 8)} 110 ${half} 72Q0 60 ${-half} 72Z`;

  return (
    <g className={still ? undefined : "cape-wave"}>
      <defs>
        <linearGradient id={`${id}-c`} x1="0" y1="66" x2="0" y2="216" gradientUnits="userSpaceOnUse">
          {look.cloth.map((c, i) => (
            <stop key={i} offset={i / 2} stopColor={c} />
          ))}
        </linearGradient>
        <clipPath id={`${id}-k`}>
          <path d={shape} />
        </clipPath>
      </defs>
      <path d={shape} fill={`url(#${id}-c)`} style={look.glow ? { filter: `drop-shadow(0 0 ${cape === "silver" ? 4 : 8}px ${look.glow})` } : undefined} />
      <g clipPath={`url(#${id}-k)`}>
        {/* Folds: dark valleys with a light edge. */}
        {[-0.82, -0.48, -0.16, 0.2, 0.52, 0.84].map((u, i) => (
          <g key={u}>
            <path d={`M${f(u * half)} 68Q${f(u * half * 1.1)} 140 ${f(u * wide - 6)} 226H${f(u * wide + 6 + (i % 2) * 4)}Q${f(u * half * 1.1 + 3)} 140 ${f(u * half)} 68Z`} fill="#000" opacity=".26" />
            <path d={`M${f(u * half + 1)} 68Q${f(u * half * 1.1 + 5)} 140 ${f(u * wide + 11)} 226`} fill="none" stroke="#fff" strokeWidth="1.6" opacity={cape === "plain" ? 0.1 : 0.26} />
          </g>
        ))}
        {cape === "stars" &&
          Array.from({ length: 34 }, (_, i) => (
            <circle
              key={i}
              cx={f((rnd(i) * 2 - 1) * wide)}
              cy={f(78 + rnd(i + 40) * 126)}
              r={f(0.6 + 1.5 * rnd(i + 80) ** 2)}
              fill="#fff"
              className={still || i % 2 ? undefined : "cape-twinkle"}
              style={{ animationDelay: `-${f(rnd(i + 7) * 2)}s` }}
            />
          ))}
        {cape === "stars" &&
          [[-0.62, 100], [0.55, 92], [-0.7, 168], [0.68, 152], [0.1, 186], [-0.25, 92]].map(([u, v], i) => (
            <path
              key={v + u}
              d="M0 -7Q.8 -.8 7 0Q.8 .8 0 7Q-.8 .8 -7 0Q-.8 -.8 0 -7Z"
              transform={`translate(${f(u * (half + (wide - half) * ((v - 72) / 136)))} ${v}) scale(${f(0.7 + 0.5 * rnd(i + 30))})`}
              fill="#fff"
              className={still ? undefined : "cape-twinkle"}
              style={{ animationDelay: `-${f(i * 0.37)}s` }}
            />
          ))}
        {cape === "gold" && <path d={`M${f(-wide * 0.72)} 226L${f(-half * 0.2)} 60H${f(half * 0.15)}L${f(-wide * 0.3)} 226Z`} fill="#fff" opacity=".2" />}
        {look.trim && (
          <g fill="none" stroke={look.trim}>
            <path d={`M${-wide} ${y}${hem}`} strokeWidth={look.hem === "flame" ? 3 : 7} />
            {(cape === "gold" || cape === "silver" || cape === "stars") && (
              <>
                <path d={`M${-wide} ${y}${hem}`} transform="translate(0 -11)" strokeWidth="1.6" />
                <path d={shape} strokeWidth="4" />
              </>
            )}
          </g>
        )}
      </g>
      {look.sign && <Sign color={look.sign} y={136} r={f(Math.min(half * 0.72, 30))} />}
      {cape === "fire" &&
        !still &&
        Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={f((rnd(i + 3) * 2 - 1) * wide)} cy={f(190 - rnd(i + 5) * 50)} r={f(1.1 + rnd(i) * 1.5)} fill="#ffd43b" className="cape-ember" style={{ animationDelay: `-${f(rnd(i + 20) * 2.4)}s` }} />
        ))}
    </g>
  );
}

/** The part that lies over the shoulders, from the front (with a clasp) or from behind. */
export function CapeShoulders({ cape, half, neck, trap, back = false }: { cape: CapeKey; half: number; neck: number; trap: number; back?: boolean }) {
  const id = useId();
  const look = LOOKS[cape];
  const out = f(half * 1.16);
  const top = (s: number) => `C${f(s * half * 0.95)} ${f(70 - trap * 0.12)} ${f(s * half * 0.6)} ${f(66 - trap * 0.62)} ${f(s * (neck + 1))} 59`;
  const half2 = (s: number) => `M${s * out} 79${top(s)}Q${f(s * neck * 0.8)} 72 0 76V84Q${f(s * half * 0.6)} 90 ${s * out} 79Z`;
  const whole = `M${-out} 79${top(-1)}Q0 63 ${f(neck + 1)} 59C${f(half * 0.6)} ${f(66 - trap * 0.62)} ${f(half * 0.95)} ${f(70 - trap * 0.12)} ${out} 79Q0 93 ${-out} 79Z`;
  const line = look.trim ?? look.cloth[2];
  return (
    <g>
      <linearGradient id={id} x1="0" y1="56" x2="0" y2="92" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor={look.cloth[cape === "fire" ? 1 : 0]} />
        <stop offset="1" stopColor={look.cloth[1]} />
      </linearGradient>
      <path d={back ? whole : half2(-1) + half2(1)} fill={`url(#${id})`} stroke={line} strokeWidth="1.4" strokeLinejoin="round" />
      {[-1, 1].map((s) => (
        <path key={s} d={`M${f(s * half * 0.8)} 82Q${f(s * half * 0.6)} 75 ${f(s * (neck + 2))} 65M${f(s * half * 0.45)} 85Q${f(s * half * 0.35)} 78 ${f(s * neck * 0.9)} 70`} fill="none" stroke="#000" strokeWidth="1.2" opacity=".28" />
      ))}
      {!back && <circle cy="80" r={f(3 + half * 0.05)} fill={line} stroke={look.sign ?? "#0b0b12"} strokeWidth="1.6" />}
    </g>
  );
}

/** A dark figure from behind wearing the cape, for choosing one. */
export function CapePicture({ cape, className }: { cape: CapeKey; className?: string }) {
  return (
    <svg viewBox="-104 18 208 212" className={className} aria-hidden>
      <g fill="#2b2b3a" stroke="#5d5d75" strokeWidth="1.6">
        <path d="M-26 200H-6V224H-30ZM26 200H6V224H30Z" />
        <path d="M-8 50H8V70H-8ZM-17 54V42A17 18.5 0 0 1 17 42V54Q0 59 -17 54Z" />
      </g>
      <Cape cape={cape} half={34} still />
      <CapeShoulders cape={cape} half={34} neck={8} trap={5} back />
    </svg>
  );
}
