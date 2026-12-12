"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { changePassword, changeUsername, logOut } from "@/app/account/actions";
import type { AuthFormState } from "@/lib/authErrors";

const plainText = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

function Submit({ children, pendingText, className = "btn btn-primary" }: { children: React.ReactNode; pendingText: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className + " disabled:opacity-70"}>
      {pending && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
      {pending ? pendingText : children}
    </button>
  );
}

function Message({ state }: { state: AuthFormState }) {
  if (state.error)
    return (
      <p role="alert" className="rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm font-medium text-[#ff8a8f]">
        {state.error}
      </p>
    );
  if (state.info)
    return (
      <p role="status" className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm font-medium text-success">
        {state.info}
      </p>
    );
  return null;
}

function Section({ title, en, children }: { title: string; en: string; children: React.ReactNode }) {
  return (
    <section className="card flex flex-col gap-3 p-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-extrabold">{title}</h2>
        <span className="eyebrow">{en}</span>
      </div>
      {children}
    </section>
  );
}

/** Username, once a week. `next` is when the player may rename again (null = now), already in Georgian. */
export function NameForm({ username, next }: { username: string; next: string | null }) {
  const [state, action] = useActionState(changeUsername, {});
  const current = state.info ? state.values?.username ?? username : username;
  return (
    <Section title="სახელი" en="Username">
      <form action={action} className="flex flex-col gap-3">
        <input
          name="username"
          defaultValue={state.values?.username ?? current}
          key={current}
          required
          minLength={3}
          maxLength={24}
          autoComplete="username"
          className="field"
          aria-label="ახალი სახელი · New username"
          {...plainText}
        />
        <p className="text-xs text-muted">
          {next ? `შემდეგი შეცვლა: ${next} · Next change: ${next}` : "სახელს კვირაში ერთხელ შეცვლი · You can change it once a week"}
        </p>
        <Message state={state} />
        <Submit pendingText="ინახება…">სახელის შეცვლა</Submit>
      </form>
    </Section>
  );
}

function PasswordField({ name, label, autoComplete }: { name: string; label: string; autoComplete: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={"pw-" + name} className="text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <input id={"pw-" + name} name={name} type={shown ? "text" : "password"} autoComplete={autoComplete} required minLength={name === "current" ? undefined : 6} className="field pr-20" {...plainText} />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-muted transition hover:bg-white/5 hover:text-foreground"
        >
          {shown ? "დამალე" : "ჩვენება"}
        </button>
      </div>
    </div>
  );
}

/** Password change for email players; Google players get a short note instead. */
export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, action] = useActionState(changePassword, {});
  if (!hasPassword)
    return (
      <Section title="პაროლი" en="Password">
        <p className="text-sm text-muted">შენ Google-ით შედიხარ, ამიტომ პაროლი არ გჭირდება · You sign in with Google, so there&apos;s no password.</p>
      </Section>
    );
  return (
    <Section title="პაროლი" en="Password">
      {/* React empties the fields after each try, so a password never stays on screen. */}
      <form action={action} className="flex flex-col gap-3">
        <PasswordField name="current" label="ახლანდელი პაროლი · Current" autoComplete="current-password" />
        <PasswordField name="password" label="ახალი პაროლი · New (min. 6)" autoComplete="new-password" />
        <PasswordField name="again" label="გაიმეორე ახალი · Repeat new" autoComplete="new-password" />
        <Message state={state} />
        <Submit pendingText="ინახება…">პაროლის შეცვლა</Submit>
      </form>
    </Section>
  );
}

export function LogOutButton() {
  return (
    <form action={logOut}>
      <Submit pendingText="გამოდის…" className="btn btn-ghost w-full">
        გასვლა · Log out
      </Submit>
    </form>
  );
}
