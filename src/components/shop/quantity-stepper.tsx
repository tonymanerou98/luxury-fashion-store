"use client";

import { Minus, Plus } from "lucide-react";
import { MAX_QUANTITY } from "@/store/cart";
import { cn } from "@/lib/utils";

export function QuantityStepper({
  value,
  onChange,
  size = "md",
  label = "Antall",
  max = MAX_QUANTITY,
}: {
  value: number;
  onChange: (value: number) => void;
  size?: "sm" | "md";
  label?: string;
  max?: number;
}) {
  const h = size === "sm" ? "h-9" : "h-12";
  return (
    <div className={cn("inline-flex items-center border border-line", h)} role="group" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        className={cn("flex items-center justify-center text-stone transition-colors hover:text-ink", size === "sm" ? "w-9" : "w-12")}
        aria-label="Reduser antall"
      >
        <Minus className="size-3.5" />
      </button>
      <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className={cn(
          "flex items-center justify-center text-stone transition-colors hover:text-ink disabled:opacity-30",
          size === "sm" ? "w-9" : "w-12",
        )}
        aria-label="Øk antall"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
