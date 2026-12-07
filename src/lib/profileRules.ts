import type { SupabaseClient } from "@supabase/supabase-js";
import { SIGNUP_REGIONS } from "@/lib/regions";

const USERNAME_RE = /^[\p{L}\p{N}_. -]{3,24}$/u;
export const USERNAME_TAKEN = "ეს სახელი დაკავებულია · Username is taken";

/** Trims the name and turns any run of spaces into one, so two names can't differ only by invisible spaces. */
export function cleanUsername(value: FormDataEntryValue | null): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

/** Returns a message for the player, or null when the username is fine. */
export function usernameError(username: string): string | null {
  return USERNAME_RE.test(username)
    ? null
    : "სახელი: 3–24 სიმბოლო, მხოლოდ ასოები, ციფრები, გამოტოვება და _ . - · Username: 3–24 letters, numbers, spaces, _ . -";
}

export function regionError(region: string): string | null {
  return SIGNUP_REGIONS.some((r) => r.key === region) ? null : "აირჩიე რეგიონი · Pick your region";
}

/** Creates the player's profile. Returns a message for the player, or null on success. */
export async function createProfile(
  supabase: SupabaseClient,
  profile: { id: string; username: string; region: string }
): Promise<string | null> {
  const { error } = await supabase.from("profiles").insert(profile);
  if (!error) return null;
  return error.code === "23505" ? USERNAME_TAKEN : error.message;
}
