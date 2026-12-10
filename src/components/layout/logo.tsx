import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="LUXURY FASHION – til forsiden"
      className={cn("group inline-flex flex-col items-center leading-none", className)}
    >
      <span
        className={cn(
          "font-serif text-[22px] font-medium tracking-[0.34em] transition-colors duration-500 sm:text-[26px]",
          light ? "text-paper" : "text-ink",
        )}
      >
        LUXURY
      </span>
      <span className="mt-1 flex items-center gap-2 text-[8px] font-medium tracking-[0.6em] text-gold-light sm:text-[9px]">
        <span className="h-px w-4 bg-gold-light transition-all duration-500 group-hover:w-6" />
        FASHION
        <span className="h-px w-4 bg-gold-light transition-all duration-500 group-hover:w-6" />
      </span>
    </Link>
  );
}
