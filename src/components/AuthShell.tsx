import Link from "next/link";
import { ArrowLeftIcon } from "@/components/icons";
import { BrandMark } from "@/components/Brand";

export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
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
        <BrandMark size={52} className="shadow-[0_10px_28px_-10px_rgba(229,38,47,0.7)] rounded-[12px]" />
        <div>
          <h1 className="text-3xl font-black tracking-tight">{title}</h1>
          <p className="text-sm text-muted">{subtitle}</p>
        </div>
      </div>

      <div className="mt-6">{children}</div>

      <div className="mt-6 text-center text-sm text-muted">{footer}</div>
      <a href="/privacy" className="mt-4 text-center text-[11px] text-muted underline">
        კონფიდენციალურობა / Privacy
      </a>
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
