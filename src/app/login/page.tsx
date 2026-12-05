import { login } from "./actions";

export const instant = false;

const inputClass =
  "rounded-lg border border-border bg-surface px-3 py-2.5 text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-12">
      <div>
        <h1 className="text-2xl font-bold">შესვლა</h1>
        <p className="text-sm text-muted">Log in</p>
      </div>

      {error && (
        <p className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
          {error}
        </p>
      )}

      <form
        action={login}
        className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-raised p-6"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="email" className="text-sm font-medium">
            ელ. ფოსტა / Email
          </label>
          <input id="email" name="email" type="email" required className={inputClass} />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="password" className="text-sm font-medium">
            პაროლი / Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          className="mt-2 rounded-lg bg-accent px-4 py-2.5 font-semibold text-accent-foreground transition hover:bg-accent-hover"
        >
          შესვლა / Log in
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        არ გაქვთ ანგარიში?{" "}
        <a href="/signup" className="font-medium text-foreground underline">
          რეგისტრაცია
        </a>
      </p>
    </main>
  );
}
