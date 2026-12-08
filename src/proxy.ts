import { NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/site";
import { updateSession } from "@/lib/supabase/middleware";

const OLD_HOST = "aizide.vercel.app";
/** aizide.ge was connected on 8 December 2026. Until this time some networks still remembered that it didn't exist. */
const MOVED_AT = Date.parse("2026-12-09T00:00:00Z");

/**
 * Visitors and Google go from the old address to the new one. Players who are signed in
 * (or in the middle of it) stay: a sign-in doesn't carry over to another address.
 */
function movedTo(request: NextRequest): URL | null {
  if (request.headers.get("host") !== OLD_HOST || request.method !== "GET" || Date.now() < MOVED_AT) return null;
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/auth/") || pathname.startsWith("/api/")) return null;
  if (request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return null;
  return new URL(pathname + search, SITE_URL);
}

export async function proxy(request: NextRequest) {
  const moved = movedTo(request);
  // Permanent for Google, but browsers shouldn't remember it, so it can be undone.
  if (moved) return NextResponse.redirect(moved, { status: 308, headers: { "Cache-Control": "no-store" } });
  return await updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
