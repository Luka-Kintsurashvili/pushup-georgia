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

const BREAK_PAGE = `<!doctype html><html lang="ka"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="30"><title>aizide.ge · მალე დავბრუნდებით</title>
<style>html,body{margin:0;height:100%;background:#08080c;color:#f4f4f6;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;box-sizing:border-box}
h1{font-size:28px;margin:0 0 12px}p{margin:6px 0;color:#a6a6b0;line-height:1.5;max-width:340px}b{color:#ff4d5a}.dot{width:14px;height:14px;border-radius:50%;background:#ff4d5a;margin-bottom:22px;animation:p 1.2s ease-in-out infinite}@keyframes p{50%{opacity:.25;transform:scale(.7)}}</style></head>
<body><main><div class="dot"></div><h1>რამდენიმე წუთში დავბრუნდებით</h1><p><b>aizide.ge</b> უფრო სწრაფ სერვერზე გადადის. შენი აჯიმანიები და მოსასხამები შენახულია.</p><p>Back in a few minutes: moving to a faster server.</p></main></body></html>`;

/**
 * While the database moves, everyone sees a short break page. The owner gets in by opening
 * any page once with ?pass=<MAINTENANCE_PASS>, which leaves a cookie.
 */
function breakPage(request: NextRequest): NextResponse | null {
  if (process.env.MAINTENANCE !== "on") return null;
  const pass = process.env.MAINTENANCE_PASS;
  if (pass && request.cookies.get("aizide-pass")?.value === pass) return null;
  if (pass && request.nextUrl.searchParams.get("pass") === pass) {
    const url = request.nextUrl.clone();
    url.searchParams.delete("pass");
    const res = NextResponse.redirect(url);
    res.cookies.set("aizide-pass", pass, { path: "/", httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 6 });
    return res;
  }
  return new NextResponse(BREAK_PAGE, {
    status: 503,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": "300" },
  });
}

export async function proxy(request: NextRequest) {
  const paused = breakPage(request);
  if (paused) return paused;
  const moved = movedTo(request);
  // Permanent for Google, but browsers shouldn't remember it, so it can be undone.
  if (moved) return NextResponse.redirect(moved, { status: 308, headers: { "Cache-Control": "no-store" } });
  return await updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
