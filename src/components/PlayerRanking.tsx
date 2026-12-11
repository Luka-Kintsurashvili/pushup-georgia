import { REGIONS } from "@/lib/regions";
import { topGroup, type MyPlace, type TopPlayer } from "@/lib/players";

const MEDALS = ["var(--gold)", "var(--silver)", "var(--bronze)"];
const regionKa = (key: string) => REGIONS.find((r) => r.key === key)?.ka ?? key;

function Place({ place }: { place: number }) {
  return (
    <span
      className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black"
      style={place <= 3 ? { background: MEDALS[place - 1], color: "#08080c" } : { border: "1px solid var(--border-strong)", color: "var(--muted)" }}
    >
      {place}
    </span>
  );
}

/** "You are #47 · in the top 50", and how many push-ups to the next place. */
export function MyPlaceLine({ me }: { me: MyPlace }) {
  if (!me.place) return <p className="text-xs text-muted">გააკეთე პირველი აჯიმანია და რეიტინგში მოხვდები</p>;
  const group = topGroup(me.place);
  return (
    <p className="text-xs text-muted">
      შენი ადგილი: <span className="font-extrabold text-gold">#{me.place}</span> საქართველოში
      {group && <span className="font-bold text-foreground"> · ტოპ {group}-ში ხარ</span>}
      {me.toNext && <span> · კიდევ {me.toNext} და წინ წახვალ</span>}
    </p>
  );
}

/** Georgia's ten strongest players, and the signed-in player under them when not among them. */
export default function PlayerRanking({ top, me, myName, myRegion }: { top: TopPlayer[]; me: MyPlace | null; myName: string; myRegion: string }) {
  const inTop = !!me?.place && me.place <= 10 && top.some((p) => p.username === myName);
  return (
    <section id="players" className="flex scroll-mt-20 flex-col gap-2">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="text-base font-extrabold">ტოპ 10 მებრძოლი</h2>
        <span className="eyebrow">Strongest players</span>
      </div>
      <ol className="card divide-y divide-border overflow-hidden">
        {top.map((p) => {
          const mine = p.username === myName;
          return (
            <li key={p.place + p.username} className={"flex items-center gap-3 px-4 py-3 " + (mine ? "bg-gold/10" : "")}>
              <Place place={p.place} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{p.username}</p>
                <p className="truncate text-[11px] text-muted">{regionKa(p.region)}</p>
              </div>
              <span className="tabular shrink-0 text-sm font-extrabold">{p.reps}</span>
            </li>
          );
        })}
        {me?.place && !inTop && (
          <li className="flex items-center gap-3 bg-gold/10 px-4 py-3">
            <span className="tabular flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full border border-gold px-1.5 text-xs font-black text-gold">
              {me.place}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{myName} <span className="text-gold">· შენ</span></p>
              <p className="truncate text-[11px] text-muted">{regionKa(myRegion)}</p>
            </div>
            <span className="tabular shrink-0 text-sm font-extrabold">{me.reps}</span>
          </li>
        )}
      </ol>
      {me && (
        <div className="px-1">
          <MyPlaceLine me={me} />
        </div>
      )}
      <p className="px-1 text-center text-xs text-muted">ყველა დროის ჩათვლილი აჯიმანია · {me?.players ?? 0} მებრძოლი</p>
    </section>
  );
}
