"use client";

import { usePathname } from "next/navigation";
import { BoltIcon, CrossMark, MapIcon, TrophyIcon } from "@/components/icons";

export function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 -mx-4 mb-1 flex items-center justify-between border-b border-border bg-background/75 px-4 py-3 backdrop-blur-xl">
      <a href="/workout" className="flex items-center gap-2">
        <CrossMark className="h-5 w-auto rounded-[3px] shadow-[0_0_0_1px_rgba(255,255,255,0.15)]" />
        <span className="text-sm font-extrabold tracking-tight">
          რეგიონი <span className="text-accent">vs</span> რეგიონი
        </span>
      </a>
      {right}
    </header>
  );
}

const TABS = [
  { href: "/workout", match: (p: string) => p === "/workout", ka: "რუკა", en: "Map", Icon: MapIcon },
  { href: "/leaderboard", match: (p: string) => p.startsWith("/leaderboard"), ka: "რეიტინგი", en: "Ranks", Icon: TrophyIcon },
];

export function BottomNav() {
  const pathname = usePathname();
  const [left, right] = TABS;

  const tab = (t: (typeof TABS)[number]) => {
    const active = t.match(pathname);
    return (
      <a
        key={t.href}
        href={t.href}
        aria-current={active ? "page" : undefined}
        className={
          "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition " +
          (active ? "text-foreground" : "text-muted hover:text-foreground")
        }
      >
        <t.Icon className={"h-6 w-6 " + (active ? "text-accent" : "")} />
        {t.ka}
      </a>
    );
  };

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-md items-end px-6">
        {tab(left)}
        <a
          href="/workout/session?start=1"
          className="group -mt-6 flex flex-col items-center gap-1 px-4 pb-2 text-[11px] font-bold"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-[#f0343d] to-accent text-white shadow-[0_8px_24px_-6px_rgba(229,38,47,0.8)] ring-4 ring-background transition group-active:scale-95">
            <BoltIcon className="h-7 w-7" />
          </span>
          ბრძოლა
        </a>
        {tab(right)}
      </div>
    </nav>
  );
}
