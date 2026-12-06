import { login } from "./actions";
import AuthShell, { Field } from "@/components/AuthShell";

export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <AuthShell
      title="შესვლა"
      subtitle="Welcome back — your region needs you."
      error={error}
      footer={
        <>
          არ გაქვთ ანგარიში?{" "}
          <a href="/signup" className="font-bold text-foreground underline decoration-accent underline-offset-4">
            რეგისტრაცია
          </a>
        </>
      }
    >
      <form action={login} className="card flex flex-col gap-4 p-5">
        <Field label="ელ. ფოსტა / Email" htmlFor="email">
          <input id="email" name="email" type="email" autoComplete="email" required className="field" />
        </Field>
        <Field label="პაროლი / Password" htmlFor="password">
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="field"
          />
        </Field>
        <button type="submit" className="btn btn-primary mt-1">
          შესვლა / Log in
        </button>
      </form>
    </AuthShell>
  );
}
