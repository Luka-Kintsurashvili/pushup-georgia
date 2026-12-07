"use client";

import { useState, useSyncExternalStore } from "react";
import { chromeLink, isInAppBrowser } from "@/lib/inAppBrowser";

const never = () => () => {};

/** True inside the Instagram/TikTok/Facebook browser. Always false while rendering on the server. */
export function useInAppBrowser(): boolean {
  return useSyncExternalStore(never, () => isInAppBrowser(navigator.userAgent), () => false);
}

/** Shown only inside app browsers: gets the player to a real browser, where the camera works. */
export default function OpenInBrowser({ path, className = "" }: { path: string; className?: string }) {
  const inApp = useInAppBrowser();
  const [copied, setCopied] = useState<"" | "yes" | "failed">("");
  if (!inApp) return null;

  const { host } = window.location;
  const href = chromeLink(navigator.userAgent, host, path);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`https://${host}${path}`);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <section className={`rounded-2xl border border-gold/50 bg-gold/10 p-4 text-center ${className}`}>
      <p className="font-extrabold">აქ კამერა შეიძლება არ ჩაირთოს</p>
      <p className="mt-0.5 text-xs text-muted">The camera may not work in this app&apos;s browser</p>
      {href ? (
        <a href={href} className="btn mt-3 w-full bg-gold text-[#08080c]">
          გახსენი Google-ში
        </a>
      ) : (
        <button type="button" onClick={copy} className="btn mt-3 w-full bg-gold text-[#08080c]">
          დააკოპირე ბმული
        </button>
      )}
      {copied && (
        <p role="status" className="mt-2 text-sm font-semibold text-gold">
          {copied === "yes" ? "✓ დაკოპირდა. ახლა გახსენი Google და ჩასვი" : `ჩაწერე Google-ში: ${host}`}
        </p>
      )}
      {href ? (
        <p className="mt-3 text-xs text-muted">
          არ გაიხსნა? დააჭირე ⋯ ეკრანის კუთხეში და აირჩიე „ბრაუზერში გახსნა“, ან{" "}
          <button type="button" onClick={copy} className="font-bold text-foreground underline">
            დააკოპირე ბმული
          </button>
        </p>
      ) : (
        !copied && (
          <p className="mt-3 text-xs text-muted">
            მერე გახსენი Google და ჩასვი. ან დააჭირე ⋯ ეკრანის კუთხეში და აირჩიე „ბრაუზერში გახსნა“
          </p>
        )
      )}
    </section>
  );
}
