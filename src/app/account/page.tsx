import type { Metadata } from "next";
import { requireProfile } from "@/lib/supabase/getProfile";
import { BottomNav, TopBar } from "@/components/AppNav";
import { LogOutButton, NameForm, PasswordForm } from "@/components/AccountForms";
import { ArrowLeftIcon } from "@/components/icons";
import { hasPassword } from "@/lib/account";

export const metadata: Metadata = { title: "პარამეტრები · Settings", robots: { index: false } };
export const instant = false;

/** Change username (once a week), change password (email players), log out. */
export default async function AccountPage() {
  const { supabase, profile } = await requireProfile();

  const [{ data: userData }, { data: next }] = await Promise.all([supabase.auth.getUser(), supabase.rpc("my_next_username_change")]);
  const nextText = next
    ? new Intl.DateTimeFormat("ka-GE", { timeZone: "Asia/Tbilisi", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(next as string))
    : null;

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-32">
        <TopBar />
        <div className="flex items-center gap-3">
          <a href="/workout" aria-label="უკან · Back" className="rounded-xl p-2 text-muted transition hover:bg-white/5 hover:text-foreground">
            <ArrowLeftIcon className="h-5 w-5" />
          </a>
          <div>
            <h1 className="text-xl font-black leading-tight">პარამეტრები</h1>
            <p className="eyebrow">Settings</p>
          </div>
        </div>
        <NameForm username={profile.username} next={nextText} />
        <PasswordForm hasPassword={userData.user ? hasPassword(userData.user) : false} />
        <LogOutButton />
        {userData.user?.email && <p className="text-center text-xs text-muted">{userData.user.email}</p>}
      </main>
      <BottomNav />
    </>
  );
}
