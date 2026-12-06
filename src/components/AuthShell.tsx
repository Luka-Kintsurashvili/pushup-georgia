import Link from "next/link";
import { ArrowLeftIcon, CrossMark } from "@/components/icons";

export default function AuthShell({
  title,
  subtitle,
  error,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  error?: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-10 pt-5">
      <Link
        href="/"
        aria-label="Back"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white/5 text-muted transition hover:text-foreground"
      >
        <ArrowLeftIcon className="h-5 w-5" />
      </Link>

      <div className="rise-in mt-8 flex flex-col items-start gap-3">
        <CrossMark className="h-8 w-auto rounded-md shadow-[0_0_0_1px_rgba(255,255,255,0.15),0_8px_24px_-8px_rgba(229,38,47,0.6)]" />
        <div>
          <h1 className="text-3xl font-black tracking-tight">{title}</h1>
          <p className="text-sm text-muted">{subtitle}</p>
        </div>
      </div>

      {error && (
        <p className="mt-6 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm font-medium text-[#ff7b80]">
          {error}
        </p>
      )}

      <div className="mt-6">{children}</div>

      <div className="mt-6 text-center text-sm text-muted">{footer}</div>
    </main>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint}
    </div>
  );
}
