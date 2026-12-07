import type { MyStats as Stats } from "@/lib/myStats";

/** The player's own numbers under the map, and the way to the full page. */
export default function MyStats({ stats }: { stats: Stats }) {
  const tiles = [
    { label: "დღეს", value: stats.today },
    { label: "სულ", value: stats.total },
    { label: "მოგება", value: stats.wins },
    { label: "წაგება", value: stats.losses },
  ];
  return (
    <a href="/stats" className="card block p-4 transition active:scale-[0.99]">
      <div className="flex items-center justify-between">
        <h2 className="font-extrabold">ჩემი სტატისტიკა</h2>
        <span className="text-sm font-bold text-gold">
          ნახე ყველა <span aria-hidden>›</span>
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-4 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="flex flex-col-reverse">
            <dt className="text-xs text-muted">{t.label}</dt>
            <dd className="text-2xl font-black leading-tight">{t.value}</dd>
          </div>
        ))}
      </dl>
    </a>
  );
}
