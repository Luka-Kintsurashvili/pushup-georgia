import type { Metadata } from "next";
import { REGIONS } from "@/lib/regions";
import { SITE_URL } from "@/lib/site";
import { GEORGIA_MAP_PATHS, GEORGIA_MAP_VIEWBOX } from "@/lib/georgiaMap";
import { BoltIcon, PhoneStandIcon, TrophyIcon } from "@/components/icons";
import { BrandLockup, MapCredit } from "@/components/Brand";
import OpenInBrowser from "@/components/OpenInBrowser";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Tells Google the site's name and the other ways people write it. */
const SITE_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "aizide.ge",
  alternateName: ["აიზიდე", "aizidege", "aizide"],
  url: `${SITE_URL}/`,
  inLanguage: "ka",
});

function MapArt() {
  const shapes = Object.entries(GEORGIA_MAP_PATHS);
  return (
    <svg viewBox={GEORGIA_MAP_VIEWBOX} className="h-auto w-full" aria-hidden>
      <defs>
        <linearGradient id="home-map" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff4a52" />
          <stop offset="55%" stopColor="#c81d26" />
          <stop offset="100%" stopColor="#5c1119" />
        </linearGradient>
        <filter id="home-glow" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <g filter="url(#home-glow)" opacity={0.6}>
        {shapes.map(([k, r]) => (
          <path key={k} d={r.d} fill="#e5262f" />
        ))}
      </g>
      {shapes.map(([k, r], i) => (
        <path
          key={k}
          d={r.d}
          fill="url(#home-map)"
          fillOpacity={0.55 + ((i * 37) % 45) / 100}
          stroke="#08080c"
          strokeWidth={2}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

const STEPS = [
  { Icon: PhoneStandIcon, ka: "დადე ტელეფონი იატაკზე", en: "Prop your phone on the floor" },
  { Icon: BoltIcon, ka: "30 წამი — რაც შეიძლება მეტი", en: "30 seconds, as many as you can" },
  { Icon: TrophyIcon, ka: "აიყვანე შენი რეგიონი პირველზე", en: "Push your region to #1" },
];

export default function Home() {
  return (
    <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-10 pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: SITE_JSON_LD }} />
      <header className="flex items-center justify-between">
        <BrandLockup size={28} textClass="text-lg" />
        <a href="/login" className="text-sm font-semibold text-muted transition hover:text-foreground">
          შესვლა
        </a>
      </header>

      <OpenInBrowser path="/" className="mt-5" />

      <section className="rise-in mt-8 flex flex-col items-center text-center">
        <span className="chip text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_2px_rgba(229,38,47,0.7)]" />
          {REGIONS.length} რეგიონი · ერთი ქვეყანა
        </span>
        <h1 className="mt-5 flex flex-col items-center text-[2.75rem] font-black leading-[1.02] tracking-tight">
          <span>რეგიონი</span>
          <span className="my-1 flex items-center gap-3 text-xl font-black italic text-accent">
            <span className="h-px w-10 bg-gradient-to-r from-transparent to-accent" />
            VS
            <span className="h-px w-10 bg-gradient-to-l from-transparent to-accent" />
          </span>
          <span>რეგიონი</span>
        </h1>
        <p className="mt-3 max-w-xs text-balance text-[15px] text-muted">
          აჯიმანიას კამერა ითვლის. ყოველი შენი ქულა შენს რეგიონს მიდის.
        </p>
      </section>

      <div className="relative -mx-2 mt-6">
        <MapArt />
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <a href="/signup" className="btn btn-primary py-4 text-base">
          დაიწყე · Join the fight
        </a>
        <div className="grid grid-cols-2 gap-3">
          <a href="/login" className="btn btn-ghost">
            შესვლა
          </a>
          <a href="/leaderboard" className="btn btn-ghost">
            რეიტინგი
          </a>
        </div>
      </div>

      <ol className="mt-8 flex flex-col gap-2">
        {STEPS.map(({ Icon, ka, en }, i) => (
          <li key={ka} className="card flex items-center gap-3 px-4 py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold">
                <span className="tabular mr-1.5 text-muted">{i + 1}.</span>
                {ka}
              </p>
              <p className="text-xs text-muted">{en}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="mt-8 text-center">
        <h2 className="text-base font-extrabold">რა არის აიზიდე?</h2>
        <p className="mt-2 text-balance text-sm text-muted">
          აიზიდე, იგივე aizide.ge ან aizidege, არის ქართული თამაში, სადაც რეგიონები ერთმანეთს აჯიმანიაში ეჯიბრებიან. კამერა
          ითვლის და ყოველი აჯიმანია შენი რეგიონის ქულაა.
        </p>
        <p lang="en" className="mt-2 text-balance text-xs text-muted">
          Aizide is a push-up game where the regions of Georgia compete against each other.
        </p>
      </section>
      <MapCredit className="mt-8" />
      <a href="/privacy" className="mt-2 text-center text-[11px] text-muted underline">
        კონფიდენციალურობა / Privacy
      </a>
    </main>
  );
}
