import { cn } from "@/lib/utils";

const METHODS = ["Vipps", "Visa", "Mastercard"];

export function PaymentBadges({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-2", className)} aria-label="Betalingsmåter">
      {METHODS.map((m) => (
        <li
          key={m}
          className={cn(
            "border px-3 py-1.5 text-[10px] font-semibold tracking-[0.15em] uppercase",
            dark ? "border-paper/20 text-paper/80" : "border-line text-stone",
          )}
        >
          {m}
        </li>
      ))}
    </ul>
  );
}
