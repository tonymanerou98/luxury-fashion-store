import { CONDITIONS, conditionInfo } from "@/lib/catalog";
import { cn } from "@/lib/utils";

/** Compact label used on product cards and in the cart: "Brukt · Som ny". */
export function ConditionBadge({ condition, className }: { condition: string | null; className?: string }) {
  const info = conditionInfo(condition);
  return (
    <span className={cn("bg-paper px-2.5 py-1 text-[10px] tracking-[0.18em] uppercase", className)}>
      Brukt{info ? ` · ${info.label}` : ""}
    </span>
  );
}

/** Four-step condition scale shown on the product page. */
export function ConditionScale({ condition, note }: { condition: string | null; note?: string | null }) {
  const info = conditionInfo(condition);
  if (!info) return null;
  return (
    <section aria-label="Plaggets stand" className="border border-gold-light/50 bg-cream p-5">
      <div className="flex items-center justify-between gap-4">
        <p className="eyebrow text-gold">Brukt plagg</p>
        <p className="text-sm font-medium">{info.label}</p>
      </div>
      <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-hidden>
        {[...CONDITIONS].reverse().map((c) => (
          <li key={c.slug} className={cn("h-1", c.level <= info.level ? "bg-gold-light" : "bg-line")} />
        ))}
      </ol>
      <div className="mt-1.5 grid grid-cols-4 gap-1.5 text-[10px] text-muted" aria-hidden>
        {[...CONDITIONS].reverse().map((c) => (
          <span key={c.slug} className={cn(c.slug === info.slug && "font-medium text-ink")}>
            {c.label.replace(" stand", "")}
          </span>
        ))}
      </div>
      <p className="mt-4 text-sm text-stone">{info.description}</p>
      {note && (
        <p className="mt-3 border-t border-line pt-3 text-sm text-stone">
          <span className="font-medium text-ink">Merknad: </span>
          {note}
        </p>
      )}
      <p className="mt-3 text-xs text-muted">Hvert brukte plagg er kontrollert og rengjort før salg.</p>
    </section>
  );
}
