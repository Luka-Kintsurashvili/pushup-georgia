"use client";

import { Suspense, useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useFormStatus } from "react-dom";
import { signInWithGoogle } from "@/app/auth/actions";
import { login } from "@/app/login/actions";
import { signup } from "@/app/signup/actions";
import { completeProfile } from "@/app/welcome/actions";
import { GoogleIcon } from "@/components/icons";
import type { AuthFormState } from "@/lib/authErrors";
import { GEORGIA_MAP_PATHS, GEORGIA_MAP_VIEWBOX } from "@/lib/georgiaMap";
import { SIGNUP_REGIONS, type RegionKey } from "@/lib/regions";

/** Keyboard hints so phones don't capitalize or autocorrect emails and usernames. */
const plainText = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-semibold">
      {children}
    </label>
  );
}

function PasswordInput({ id, autoComplete, minLength }: { id: string; autoComplete: string; minLength?: number }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        name="password"
        type={shown ? "text" : "password"}
        autoComplete={autoComplete}
        required
        minLength={minLength}
        className="field pr-20"
        {...plainText}
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-muted transition hover:bg-white/5 hover:text-foreground"
      >
        {shown ? "დამალე" : "ჩვენება"}
      </button>
    </div>
  );
}

function Submit({ children, pendingText }: { children: React.ReactNode; pendingText: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-primary mt-1 disabled:opacity-70">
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

/** Google refuses to sign people in inside app browsers (TikTok, Instagram, Facebook…). */
function isInAppBrowser(ua: string) {
  if (/musical_ly|Bytedance|TikTok|trill|Instagram|FBAN|FBAV|FB_IAB|Messenger|Snapchat|; wv\)/i.test(ua)) return true;
  return /iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua);
}

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn w-full bg-white text-[#1f1f1f] hover:bg-white/90 disabled:opacity-70">
      <GoogleIcon className="h-5 w-5" />
      {pending ? "იხსნება…" : "Google-ით გაგრძელება"}
    </button>
  );
}

function GoogleReturnError() {
  if (useSearchParams().get("error") !== "google") return null;
  return <Message state={{ error: "Google-ით შესვლა ვერ მოხერხდა, სცადე ისევ · Google sign-in failed, try again" }} />;
}

function GoogleSignIn() {
  const [blockedHost, setBlockedHost] = useState("");
  return (
    <div className="mb-4 flex flex-col gap-4">
      <Suspense>
        <GoogleReturnError />
      </Suspense>
      <form
        action={signInWithGoogle}
        onSubmit={(e) => {
          if (!isInAppBrowser(navigator.userAgent)) return;
          e.preventDefault();
          setBlockedHost(window.location.host);
        }}
      >
        <GoogleButton />
      </form>
      {blockedHost && (
        <Message
          state={{
            error: `Google აქ არ მუშაობს. გახსენი ${blockedHost} Safari-ში ან Chrome-ში, ან გამოიყენე ელ. ფოსტა · Open this site in Safari or Chrome, or use email below`,
          }}
        />
      )}
      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-border-strong" />
        ან / or
        <span className="h-px flex-1 bg-border-strong" />
      </div>
    </div>
  );
}

export function LoginForm() {
  const [state, action] = useActionState(login, {} as AuthFormState);
  return (
    <>
      <GoogleSignIn />
      <form action={action} className="card flex flex-col gap-4 p-5">
        <Message state={state} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">ელ. ფოსტა / Email</Label>
          <input
            key={state.values?.email}
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            defaultValue={state.values?.email}
            required
            className="field"
            {...plainText}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">პაროლი / Password</Label>
          <PasswordInput id="password" autoComplete="current-password" />
        </div>
        <Submit pendingText="შესვლა…">შესვლა / Log in</Submit>
      </form>
    </>
  );
}

const regionEntries = Object.entries(GEORGIA_MAP_PATHS) as [RegionKey, { d: string; cx: number; cy: number }][];

function RegionPicker({ initial }: { initial?: string }) {
  const [region, setRegion] = useState<RegionKey | "">(
    SIGNUP_REGIONS.some((r) => r.key === initial) ? (initial as RegionKey) : ""
  );
  const picked = SIGNUP_REGIONS.find((r) => r.key === region);

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name="region" value={region} />
      <div className="rounded-xl border border-border-strong bg-black/30 p-2">
        <svg viewBox={GEORGIA_MAP_VIEWBOX} className="h-auto w-full" role="group" aria-label="Pick your region on the map">
          {regionEntries.map(([key, r]) => (
            <path
              key={key}
              d={r.d}
              fill={key === region ? "#e5262f" : "#353544"}
              stroke={key === region ? "#fff" : "#08080c"}
              strokeWidth={key === region ? 2.5 : 1.5}
              strokeLinejoin="round"
              onClick={() => setRegion(key)}
              className="cursor-pointer transition-colors hover:fill-[#4a4a5c]"
              style={key === region ? { fill: "#e5262f" } : undefined}
            />
          ))}
        </svg>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {SIGNUP_REGIONS.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={() => setRegion(r.key)}
            aria-pressed={r.key === region}
            className={
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 " +
              (r.key === region
                ? "border-accent bg-accent text-white shadow-[0_4px_14px_-4px_rgba(229,38,47,0.8)]"
                : "border-border-strong bg-white/[0.03] text-muted hover:text-foreground")
            }
          >
            {r.ka}
          </button>
        ))}
      </div>
      <p className="text-xs">
        {picked ? (
          <span className="font-semibold text-foreground">
            ✓ {picked.ka} <span className="font-normal text-muted">· {picked.en}</span>
          </span>
        ) : (
          <span className="text-muted">შეეხე რუკას ან აირჩიე სიიდან · Tap the map or pick below</span>
        )}
      </p>
    </div>
  );
}

function UsernameField({ username }: { username?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="username">მომხმარებლის სახელი / Username</Label>
      <input
        key={`u-${username}`}
        id="username"
        name="username"
        autoComplete="username"
        defaultValue={username}
        required
        minLength={3}
        maxLength={24}
        className="field"
        {...plainText}
      />
    </div>
  );
}

function RegionField({ region }: { region?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">რეგიონი / Region</span>
      <RegionPicker key={`r-${region}`} initial={region} />
      <p className="text-[11px] text-gold/90">რეგიონს შემდეგ ვეღარ შეცვლი · Region can&apos;t be changed later</p>
    </div>
  );
}

export function SignupForm() {
  const [state, action] = useActionState(signup, {} as AuthFormState);
  const v = state.values ?? {};
  return (
    <>
      <GoogleSignIn />
      <form action={action} className="card flex flex-col gap-4 p-5">
        <Message state={state} />
        <UsernameField username={v.username} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">ელ. ფოსტა / Email</Label>
          <input
            key={`e-${v.email}`}
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            defaultValue={v.email}
            required
            className="field"
            {...plainText}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">პაროლი / Password</Label>
          <PasswordInput id="password" autoComplete="new-password" minLength={6} />
          <p className="text-[11px] text-muted">მინიმუმ 6 სიმბოლო · At least 6 characters</p>
        </div>
        <RegionField region={v.region} />
        <Submit pendingText="იქმნება…">შექმენი ანგარიში</Submit>
      </form>
    </>
  );
}

export function WelcomeForm() {
  const [state, action] = useActionState(completeProfile, {} as AuthFormState);
  return (
    <form action={action} className="card flex flex-col gap-4 p-5">
      <Message state={state} />
      <UsernameField username={state.values?.username} />
      <RegionField region={state.values?.region} />
      <Submit pendingText="ინახება…">დაწყება</Submit>
    </form>
  );
}
