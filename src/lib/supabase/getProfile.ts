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
    .single();

  if (!profile) {
    redirect("/signup");
  }

  return { supabase, profile: profile! };
}
