import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Google sign-in lands here with a one-time code, which we swap for a session. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) redirect("/login?error=google");

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("Google sign-in failed:", error.message);
    redirect("/login?error=google");
  }

  // Players without a profile yet are sent on to /welcome from there.
  redirect("/workout");
}
