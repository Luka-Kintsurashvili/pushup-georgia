import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireProfile } from "@/lib/supabase/getProfile";
import { isTester } from "@/lib/testers";
import CapeOrders, { type AdminOrder } from "@/components/CapeOrders";

export const instant = false;
export const metadata: Metadata = { title: "მოსასხამის შეკვეთები", robots: { index: false } };

/** Only the admin: orders waiting for a bank transfer, and the ones already paid. */
export default async function CapeOrdersPage() {
  const { supabase, userId } = await requireProfile();
  if (!isTester(userId)) notFound();
  const { data } = await supabase.rpc("admin_cape_orders");
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-6">
      <a href="/workout" className="text-sm text-muted">‹ უკან</a>
      <h1 className="text-2xl font-black">მოსასხამის შეკვეთები</h1>
      <p className="text-sm leading-snug text-muted">
        ნახე Bank of Georgia-ს აპში შემოსული 5 ლარი და მის დანიშნულებაში ჩაწერილი კოდი. იპოვე იგივე კოდი აქ და დააჭირე „გადაიხადა“. მოსასხამი მყისიერად გაეხსნება.
      </p>
      <CapeOrders orders={(data as AdminOrder[] | null) ?? []} />
    </main>
  );
}
