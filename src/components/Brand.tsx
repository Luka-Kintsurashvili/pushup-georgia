import Image from "next/image";

/** aizide.ge app icon (Georgia + push-up athlete). */
export function BrandMark({ size = 24, className = "" }: { size?: number; className?: string }) {
  return <Image src="/logo.svg" alt="" width={size} height={size} className={className} priority />;
}

/** Attribution for the Georgia map shapes (used in the app, the logo and promo videos). */
export function MapCredit({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center text-[10px] text-muted/70 ${className}`}>
      რუკა / Map data:{" "}
      <a href="https://www.geoboundaries.org" target="_blank" rel="noopener noreferrer" className="underline">
        geoBoundaries
      </a>{" "}
      (
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline">
        CC BY 4.0
      </a>
      )
    </p>
  );
}

/** Icon + "aizide.ge" wordmark. */
export function BrandLockup({ size = 24, textClass = "text-base" }: { size?: number; textClass?: string }) {
  return (
    <span className="flex items-center gap-2">
      <BrandMark size={size} />
      <span className={`${textClass} font-black tracking-tight`}>
        aizide<span className="text-accent">.ge</span>
      </span>
    </span>
  );
}
