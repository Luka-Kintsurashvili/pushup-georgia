import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireProfile() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();

  if (!userData.user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username, region")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (!profile) {
    redirect("/welcome");
  }

  return { supabase, profile: profile!, userId: userData.user.id };
}
