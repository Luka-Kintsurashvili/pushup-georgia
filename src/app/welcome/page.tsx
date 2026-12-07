import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { WelcomeForm } from "@/components/AuthForms";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function WelcomePage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
  if (profile) redirect("/workout");

  return (
    <AuthShell title="თითქმის მზადაა!" subtitle="Pick a name and your region." footer={data.user.email}>
      <WelcomeForm />
    </AuthShell>
  );
}
