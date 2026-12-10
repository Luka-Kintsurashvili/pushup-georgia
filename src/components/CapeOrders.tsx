"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CAPES } from "@/lib/character";
import { REGIONS } from "@/lib/regions";

export type AdminOrder = { id: number; code: string; cape: string; status: "pending" | "paid" | "cancelled"; price_gel: number; created_at: string; paid_at: string | null; username: string; region: string };

const MONTHS = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];
const pad = (n: number) => String(n).padStart(2, "0");
/** Tbilisi time (UTC+4, no summer time), written the same on the server and the phone. */
function when(iso: string) {
  const d = new Date(new Date(iso).getTime() + 4 * 3600_000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** The admin's list: find the code from the transfer, then mark the order paid (or cancel it). */
export default function CapeOrders({ orders }: { orders: AdminOrder[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [find, setFind] = useState("");

  async function set(id: number, status: "paid" | "cancelled") {
    if (status === "cancelled" && !confirm("გავაუქმო ეს შეკვეთა?")) return;
    setBusy(id);
    setError(null);
    const { error: e } = await createClient().rpc("admin_set_cape_order", { p_id: id, p_status: status });
    setBusy(null);
    if (e) setError(e.message);
    router.refresh();
  }

  const q = find.trim().toUpperCase();
  const list = orders.filter((o) => !q || o.code.includes(q) || o.username.toUpperCase().includes(q));
  const pending = list.filter((o) => o.status === "pending");
  const done = list.filter((o) => o.status !== "pending");
  const paidSum = orders.filter((o) => o.status === "paid").reduce((s, o) => s + o.price_gel, 0);

  const row = (o: AdminOrder) => (
    <li key={o.id} className="card flex items-center gap-3 p-3">
      <div className="min-w-0 flex-1">
        <p className="font-mono text-xl font-black tracking-[0.25em] text-gold">{o.code}</p>
        <p className="truncate text-sm font-bold">{o.username}</p>
        <p className="text-xs text-muted">
          {CAPES.find((c) => c.key === o.cape)?.ka} მოსასხამი · {REGIONS.find((r) => r.key === o.region)?.ka} · {when(o.created_at)}
        </p>
      </div>
      {o.status === "pending" ? (
        <div className="flex shrink-0 flex-col gap-1.5">
          <button type="button" disabled={busy === o.id} onClick={() => set(o.id, "paid")} className="btn-primary px-3 py-2 text-sm">
            გადაიხადა ✓
          </button>
          <button type="button" disabled={busy === o.id} onClick={() => set(o.id, "cancelled")} className="text-xs text-muted">
            გაუქმება
          </button>
        </div>
      ) : (
        <div className="shrink-0 text-right">
          <p className={"text-sm font-bold " + (o.status === "paid" ? "text-success" : "text-muted")}>{o.status === "paid" ? "გადახდილი" : "გაუქმებული"}</p>
          {o.status === "paid" && (
            <button type="button" disabled={busy === o.id} onClick={() => set(o.id, "cancelled")} className="text-xs text-muted">
              დაბრუნება
            </button>
          )}
        </div>
      )}
    </li>
  );

  return (
    <>
      <div className="flex gap-3 text-sm">
        <p className="card flex-1 p-3">
          <span className="block text-2xl font-black">{orders.filter((o) => o.status === "pending").length}</span> ელოდება
        </p>
        <p className="card flex-1 p-3">
          <span className="block text-2xl font-black text-success">{paidSum} ₾</span> მიღებულია
        </p>
      </div>
      <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="კოდი ან სახელი" className="rounded-xl border border-border bg-black/30 px-3 py-2.5 font-mono uppercase" />
      {error && <p className="text-sm text-accent">{error}</p>}
      <h2 className="text-base font-extrabold">ელოდება გადახდას</h2>
      {pending.length ? <ul className="flex flex-col gap-2">{pending.map(row)}</ul> : <p className="text-sm text-muted">არცერთი.</p>}
      <h2 className="mt-2 text-base font-extrabold">ბოლოს დასრულებული</h2>
      {done.length ? <ul className="flex flex-col gap-2">{done.slice(0, 50).map(row)}</ul> : <p className="text-sm text-muted">არცერთი.</p>}
    </>
  );
}
