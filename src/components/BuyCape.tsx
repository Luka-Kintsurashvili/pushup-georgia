"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CAPES, type CapeKey } from "@/lib/character";
import { CAPE_PRICE_GEL, PAYMENT, type CapeOrder, type MyCapes } from "@/lib/capeShop";

/** Buying a region cape by bank transfer: who may buy, the code, and where to send the money. */
export default function BuyCape({ cape, mine }: { cape: CapeKey; mine: MyCapes }) {
  const router = useRouter();
  const info = CAPES.find((c) => c.key === cape);
  const [order, setOrder] = useState<CapeOrder | null>(mine.orders.find((o) => o.cape === cape) ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const ownRegion = info?.region === mine.region;
  const inTop = mine.top.includes(mine.region);

  async function ask() {
    setBusy(true);
    setError(null);
    const { data, error: e } = await createClient().rpc("order_cape", { p_cape: cape });
    setBusy(false);
    if (e || !data) {
      setError(e?.message.includes("top 3") ? "შენი რეგიონი ახლა ტოპ 3-ში არ არის." : "ვერ მოხერხდა. სცადე თავიდან.");
      return;
    }
    setOrder(data as CapeOrder);
  }

  function copy(text: string, what: string) {
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(what);
        setTimeout(() => setCopied(null), 1500);
      },
      () => {},
    );
  }

  const box = "mt-3 rounded-xl border border-border bg-black/30 p-3 text-sm leading-snug";

  if (order?.status === "paid") return <p className={box + " text-success"}>ეს მოსასხამი შენია. აირჩიე ზემოთ.</p>;

  if (!ownRegion)
    return (
      <p className={box + " text-muted"}>
        <span className="font-bold text-foreground">{info?.ka} მოსასხამი</span> მხოლოდ {info?.ka} მოთამაშეებისთვისაა.
      </p>
    );

  if (!order && !inTop)
    return (
      <p className={box + " text-muted"}>
        მოსასხამის ყიდვა შეუძლიათ მხოლოდ იმ რეგიონების მოთამაშეებს, რომლებიც ბოლო 7 დღის <span className="font-bold text-foreground">ტოპ 3-ში</span> არიან. შეიყვანე შენი რეგიონი ტოპ 3-ში!
      </p>
    );

  if (!order)
    return (
      <div className={box}>
        <p>
          შენი რეგიონი ტოპ 3-შია. <span className="font-bold">{info?.ka} მოსასხამი</span> შენი იქნება სამუდამოდ, ბრძოლის დაწყებისას კი მოწინააღმდეგე მას ზურგიდან დაინახავს.
        </p>
        <button type="button" onClick={ask} disabled={busy} className="btn-primary mt-3 w-full">
          {busy ? "…" : `იყიდე ${CAPE_PRICE_GEL} ლარად`}
        </button>
        {error && <p className="mt-2 text-accent">{error}</p>}
      </div>
    );

  return (
    <div className={box}>
      <p className="font-bold">
        {info?.ka} მოსასხამისთვის გადმორიცხე {CAPE_PRICE_GEL} ლარი:
      </p>
      {PAYMENT.iban ? (
        <>
          <button type="button" onClick={() => copy(PAYMENT.iban!, "iban")} className="mt-2 flex w-full items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-2 text-left">
            <span className="min-w-0 break-all font-mono text-[13px]">{PAYMENT.iban}</span>
            <span className="shrink-0 text-xs text-gold">{copied === "iban" ? "დაკოპირდა" : "კოპირება"}</span>
          </button>
          {PAYMENT.payee && <p className="mt-1 text-xs text-muted">მიმღები: {PAYMENT.payee}</p>}
        </>
      ) : (
        <p className="mt-2 text-muted">ანგარიშის ნომერი მალე გამოჩნდება.</p>
      )}
      <p className="mt-3 font-bold">დანიშნულებაში ჩაწერე ეს კოდი:</p>
      <button type="button" onClick={() => copy(order.code, "code")} className="mt-2 flex w-full items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-2">
        <span className="font-mono text-2xl font-black tracking-[0.3em] text-gold">{order.code}</span>
        <span className="text-xs text-gold">{copied === "code" ? "დაკოპირდა" : "კოპირება"}</span>
      </button>
      <p className="mt-3 text-muted">თანხის მიღების შემდეგ მოსასხამი აქ გაიხსნება. ეს შეიძლება რამდენიმე საათი გაგრძელდეს.</p>
      <button type="button" onClick={() => router.refresh()} className="mt-2 text-sm font-bold text-gold">
        შეამოწმე ახლა ›
      </button>
    </div>
  );
}
