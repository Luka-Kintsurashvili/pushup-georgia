import Image from "next/image";

/** aizide.ge app icon (Georgia + push-up athlete). */
export function BrandMark({ size = 24, className = "" }: { size?: number; className?: string }) {
  return <Image src="/logo.svg" alt="" width={size} height={size} className={className} priority />;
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
