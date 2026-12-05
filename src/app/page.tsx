import { REGIONS } from "@/lib/regions";

function FlagCross() {
  return (
    <svg
      viewBox="0 0 200 200"
      className="pointer-events-none absolute inset-0 -z-10 h-full w-full text-accent opacity-[0.07]"
      aria-hidden
    >
      <rect x="86" y="0" width="28" height="200" fill="currentColor" />
      <rect x="0" y="86" width="200" height="28" fill="currentColor" />
      {[
        [40, 40],
        [160, 40],
        [40, 160],
        [160, 160],
      ].map(([cx, cy]) => (
        <g key={`${cx}-${cy}`} transform={`translate(${cx} ${cy})`}>
          <rect x="-11" y="-28" width="22" height="56" fill="currentColor" />
          <rect x="-28" y="-11" width="56" height="22" fill="currentColor" />
        </g>
      ))}
    </svg>
  );
}

export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col items-center overflow-hidden px-6 py-16">
      <FlagCross />

      <div className="flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-8 text-center">
        <div className="flex flex-col gap-3">
          <span className="mx-auto rounded-full border border-border bg-surface px-4 py-1 text-xs font-medium tracking-wide text-muted">
            11 რეგიონი · ერთი ომი
          </span>
          <h1 className="text-5xl font-bold tracking-tight">
            რეგიონი <span className="text-accent">vs</span> რეგიონი
          </h1>
          <p className="text-lg text-muted">Region vs Region push-ups</p>
        </div>

        <p className="max-w-sm text-balance">
          აირჩიე შენი რეგიონი და შემატე გამოდუხება ლიდერბორდზე — პირდაპირ კამერით.
          <br />
          <span className="text-sm text-muted">
            Pick your region, count push-ups with your camera, climb the leaderboard.
          </span>
        </p>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <a
            href="/signup"
            className="rounded-xl bg-accent px-8 py-3 text-center font-semibold text-accent-foreground shadow-lg shadow-accent/20 transition hover:bg-accent-hover"
          >
            შემოგვიერთდი / Join
          </a>
          <a
            href="/login"
            className="rounded-xl border border-border bg-surface px-8 py-3 text-center font-semibold transition hover:bg-surface-raised"
          >
            შესვლა / Log in
          </a>
        </div>

        <a href="/leaderboard" className="text-sm font-medium text-muted underline hover:text-foreground">
          ლიდერბორდის ნახვა / View the leaderboard
        </a>

        <div className="mt-4 grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
          {REGIONS.map((r) => (
            <div
              key={r.key}
              className="rounded-lg border border-border bg-surface/60 px-3 py-2 text-left text-xs"
            >
              <div className="font-medium">{r.ka}</div>
              <div className="text-muted">{r.en}</div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
