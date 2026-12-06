"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SIGNUP_REGIONS, type RegionKey } from "@/lib/regions";

export async function signup(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const username = String(formData.get("username") ?? "").trim();
  const region = String(formData.get("region") ?? "") as RegionKey;

  if (!email || !password || !username) {
    redirect("/signup?error=" + encodeURIComponent("ყველა ველი აუცილებელია"));
  }
  if (!SIGNUP_REGIONS.some((r) => r.key === region)) {
    redirect("/signup?error=" + encodeURIComponent("აირჩიეთ რეგიონი"));
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    redirect("/signup?error=" + encodeURIComponent(error.message));
  }

  if (!data.user) {
    redirect(
      "/signup?error=" +
        encodeURIComponent("შეამოწმეთ ელ. ფოსტა დასტურისთვის, შემდეგ შედით სისტემაში.")
    );
  }

  const { error: profileError } = await supabase.from("profiles").insert({
    id: data.user!.id,
    username,
    region,
  });

  if (profileError) {
    redirect("/signup?error=" + encodeURIComponent(profileError.message));
  }

  redirect("/workout");
}
