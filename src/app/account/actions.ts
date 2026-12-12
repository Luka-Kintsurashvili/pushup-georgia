"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { cleanUsername, usernameError, USERNAME_TAKEN } from "@/lib/profileRules";
import { friendlyAuthError, type AuthFormState } from "@/lib/authErrors";
import { hasPassword } from "@/lib/account";

/** "14 დეკემბერი, 19:30" in Georgian time. */
function whenGeorgian(iso: string): string {
  return new Intl.DateTimeFormat("ka-GE", { timeZone: "Asia/Tbilisi", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

type RenameResult = { ok: true; username: string } | { ok: false; error: string; next?: string };

/** New username, once a week. The database checks the rules again and keeps the old name in its history. */
export async function changeUsername(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const username = cleanUsername(formData.get("username"));
  const values = { username };
  const invalid = usernameError(username);
  if (invalid) return { error: invalid, values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("change_username", { new_name: username });
  if (error) return { error: friendlyAuthError(error.message), values };
  const r = data as RenameResult;
  if (r.ok) {
    revalidatePath("/", "layout");
    return { info: `სახელი შეიცვალა: ${r.username} · Username changed`, values: { username: r.username } };
  }
  switch (r.error) {
    case "not_signed_in":
      redirect("/login");
    case "no_profile":
      redirect("/welcome");
    case "same":
      return { error: "ეს უკვე შენი სახელია · That's already your username", values };
    case "taken":
      return { error: USERNAME_TAKEN, values };
    case "too_soon":
      return {
        error: `სახელს კვირაში ერთხელ შეცვლი. შემდეგი: ${whenGeorgian(r.next!)} · You can change it once a week`,
        values,
      };
    default:
      return { error: usernameError("") ?? r.error, values };
  }
}

/** New password for email players. Asks for the current one first, so an unlocked phone isn't enough. */
export async function changePassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("password") ?? "");
  const again = String(formData.get("again") ?? "");
  if (!current || !next || !again) return { error: "ყველა ველი აუცილებელია · All fields are required" };
  if (next.length < 6) return { error: friendlyAuthError("Password should be at least 6 characters") };
  if (next !== again) return { error: "ახალი პაროლები არ ემთხვევა · The new passwords don't match" };
  if (next === current) return { error: "ახალი პაროლი ძველისგან უნდა განსხვავდებოდეს · Pick a different password" };

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  if (!hasPassword(data.user) || !data.user.email) {
    return { error: "შენ Google-ით შედიხარ, პაროლი არ გაქვს · You sign in with Google, there's no password" };
  }

  const { error: wrong } = await supabase.auth.signInWithPassword({ email: data.user.email, password: current });
  if (wrong) {
    const m = wrong.message.toLowerCase();
    return { error: m.includes("invalid login credentials") ? "ახლანდელი პაროლი არასწორია · Current password is wrong" : friendlyAuthError(wrong.message) };
  }
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { error: friendlyAuthError(error.message) };
  return { info: "პაროლი შეიცვალა · Password changed" };
}

/** Logs out on this device only; other devices stay signed in. */
export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
