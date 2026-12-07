"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { cleanUsername, createProfile, regionError, usernameError, USERNAME_TAKEN } from "@/lib/profileRules";
import { friendlyAuthError, type AuthFormState } from "@/lib/authErrors";

export async function signup(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const username = cleanUsername(formData.get("username"));
  const region = String(formData.get("region") ?? "");
  const values = { email, username, region };

  if (!email || !password || !username) {
    return { error: "ყველა ველი აუცილებელია · All fields are required", values };
  }
  const badUsername = usernameError(username);
  if (badUsername) return { error: badUsername, values };
  if (password.length < 6) {
    return { error: friendlyAuthError("Password should be at least 6 characters"), values };
  }
  const badRegion = regionError(region);
  if (badRegion) return { error: badRegion, values };

  const supabase = await createClient();

  // Check the username BEFORE creating the auth account. Otherwise a taken
  // username would leave an account with no profile behind, and the next
  // attempt would fail with "already registered".
  const { data: taken } = await supabase.from("profiles").select("id").eq("username", username).maybeSingle();
  if (taken) return { error: USERNAME_TAKEN, values };

  let userId: string | null = null;
  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    // An earlier attempt may have created the account but not the profile.
    // If the password matches, sign in and finish setting it up.
    if (!/already (been )?registered/i.test(error.message)) {
      return { error: friendlyAuthError(error.message), values };
    }
    const { data: signIn, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError || !signIn.user) return { error: friendlyAuthError(error.message), values };
    const { data: existing } = await supabase.from("profiles").select("id").eq("id", signIn.user.id).maybeSingle();
    if (existing) redirect("/workout");
    userId = signIn.user.id;
  } else {
    if (!data.user || !data.session) {
      return { info: "შეამოწმე ელ. ფოსტა დასადასტურებლად, შემდეგ შედი · Check your email to confirm, then log in", values };
    }
    userId = data.user.id;
  }

  const profileError = await createProfile(supabase, { id: userId, username, region });
  if (profileError) return { error: profileError, values };

  redirect("/workout");
}
