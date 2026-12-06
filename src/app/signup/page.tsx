import { signup } from "./actions";
import { SIGNUP_REGIONS } from "@/lib/regions";
import AuthShell, { Field } from "@/components/AuthShell";

export const instant = false;

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <AuthShell
      title="რეგისტრაცია"
      subtitle="Pick your side. Every rep counts for your region."
      error={error}
      footer={
        <>
          უკვე გაქვთ ანგარიში?{" "}
          <a href="/login" className="font-bold text-foreground underline decoration-accent underline-offset-4">
            შესვლა
          </a>
        </>
      }
    >
      <form action={signup} className="card flex flex-col gap-4 p-5">
        <Field label="მომხმარებლის სახელი / Username" htmlFor="username">
          <input
            id="username"
            name="username"
            autoComplete="username"
            required
            minLength={3}
            maxLength={24}
            className="field"
          />
        </Field>
        <Field label="ელ. ფოსტა / Email" htmlFor="email">
          <input id="email" name="email" type="email" autoComplete="email" required className="field" />
        </Field>
        <Field label="პაროლი / Password" htmlFor="password">
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            className="field"
          />
        </Field>
        <Field
          label="რეგიონი / Region"
          htmlFor="region"
          hint={
            <p className="text-xs text-gold/90">
              რეგიონს შემდეგ ვეღარ შეცვლი · Region can&apos;t be changed later.
            </p>
          }
        >
          <div className="relative">
            <select id="region" name="region" required defaultValue="" className="field appearance-none pr-10">
              <option value="" disabled>
                აირჩიე რეგიონი…
              </option>
              {SIGNUP_REGIONS.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.ka} / {r.en}
                </option>
              ))}
            </select>
            <svg
              viewBox="0 0 24 24"
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              fill="none"
              aria-hidden
            >
              <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
        </Field>
        <button type="submit" className="btn btn-primary mt-1">
          შექმენი ანგარიში
        </button>
      </form>
    </AuthShell>
  );
}
