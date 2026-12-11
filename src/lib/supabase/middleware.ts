import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** The project the database lived in before it moved to Frankfurt (December 2026). */
const OLD_REF = "ggncppjcnhcjjqofyfoy";

const refOf = (url: string) => new URL(url).hostname.split(".")[0];

/** A sign-in cookie, whole or split into numbered parts. */
function cookieValue(request: NextRequest, name: string): string | null {
  const all = request.cookies.getAll();
  const whole = all.find((c) => c.name === name)?.value;
  if (whole) return whole;
  const parts: string[] = [];
  for (let i = 0; ; i++) {
    const part = all.find((c) => c.name === `${name}.${i}`);
    if (!part) break;
    parts.push(part.value);
  }
  return parts.length ? parts.join("") : null;
}

/** The refresh token inside a sign-in cookie written by @supabase/ssr. */
function refreshTokenIn(raw: string | null): string | null {
  if (!raw) return null;
  try {
    let text = raw;
    if (text.startsWith("base64-")) {
      const bin = atob(text.slice(7).replace(/-/g, "+").replace(/_/g, "/"));
      text = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    }
    const session = JSON.parse(text) as { refresh_token?: unknown };
    return typeof session.refresh_token === "string" ? session.refresh_token : null;
  } catch {
    return null;
  }
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabase = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options));
      },
    },
  });

  // After the move, phones still carry the sign-in of the old project. Its refresh token was
  // copied along with the accounts, so trade it for a sign-in here and forget the old one.
  const oldName = `sb-${OLD_REF}-auth-token`;
  const newName = `sb-${refOf(url)}-auth-token`;
  const oldCookies = request.cookies.getAll().filter((c) => c.name === oldName || c.name.startsWith(oldName + "."));
  const carried = oldCookies.length > 0 && newName !== oldName && !cookieValue(request, newName);
  if (carried) {
    const token = refreshTokenIn(cookieValue(request, oldName));
    if (token) await supabase.auth.refreshSession({ refresh_token: token });
  }

  await supabase.auth.getUser();

  if (carried) oldCookies.forEach((c) => supabaseResponse.cookies.set(c.name, "", { path: "/", maxAge: 0 }));
  return supabaseResponse;
}
