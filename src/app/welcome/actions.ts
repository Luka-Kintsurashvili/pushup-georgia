"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { cleanUsername, createProfile, regionError, usernameError } from "@/lib/profileRules";
import type { AuthFormState } from "@/lib/authErrors";

/** Last step for players who signed in with Google: pick a username and a region. */
export async function completeProfile(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const username = cleanUsername(formData.get("username"));
  const region = String(formData.get("region") ?? "");
  const values = { username, region };

  const invalid = usernameError(username) ?? regionError(region);
  if (invalid) return { error: invalid, values };

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  // Already set up, e.g. in another tab or after a double tap.
  const { data: existing } = await supabase.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
  if (existing) redirect("/workout");

  const error = await createProfile(supabase, { id: data.user.id, username, region });
  if (error) return { error, values };

  redirect("/workout");
}
