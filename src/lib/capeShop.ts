import type { CapeKey } from "@/lib/character";
import { CAPES } from "@/lib/character";
import type { RegionKey } from "@/lib/regions";

/** What my_capes() returns: the player's region, the week's top 3 regions, and the player's own orders. */
export type CapeOrder = { cape: CapeKey; code: string; status: "pending" | "paid"; created_at: string };
export type MyCapes = { region: RegionKey; top: RegionKey[]; orders: CapeOrder[] };

export const CAPE_PRICE_GEL = 5;

/** Where to send the money. The owner sets these in Vercel's settings, so the account number is not in the code. */
export const PAYMENT = {
  iban: process.env.NEXT_PUBLIC_CAPE_IBAN?.trim() || null,
  payee: process.env.NEXT_PUBLIC_CAPE_PAYEE?.trim() || null,
};

/** my_capes() comes from the database, so check its shape before trusting it. */
export function parseMyCapes(value: unknown): MyCapes | null {
  const v = (value ?? {}) as Record<string, unknown>;
  if (typeof v.region !== "string" || !Array.isArray(v.top) || !Array.isArray(v.orders)) return null;
  const known = new Set(CAPES.map((c) => c.key));
  const orders = (v.orders as Record<string, unknown>[]).filter(
    (o) => known.has(o.cape as CapeKey) && typeof o.code === "string" && (o.status === "pending" || o.status === "paid"),
  ) as CapeOrder[];
  return { region: v.region as RegionKey, top: v.top as RegionKey[], orders };
}

export const paidCapes = (mine: MyCapes | null): CapeKey[] => mine?.orders.filter((o) => o.status === "paid").map((o) => o.cape) ?? [];
