import { cn } from "@/lib/utils";
import Link from "next/link";
import type { ComponentProps } from "react";

const variants = {
  primary: "bg-ink text-paper hover:bg-gold",
  gold: "bg-gold-light text-ink hover:bg-gold-pale",
  outline: "border border-ink text-ink hover:bg-ink hover:text-paper",
  "outline-light": "border border-paper/70 text-paper hover:bg-paper hover:text-ink",
  ghost: "text-ink hover:text-gold",
} as const;

const sizes = {
  sm: "h-10 px-5 text-[11px]",
  md: "h-12 px-8 text-xs",
  lg: "h-14 px-10 text-xs",
} as const;

type Variant = keyof typeof variants;
type Size = keyof typeof sizes;

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex cursor-pointer items-center justify-center gap-2 font-medium uppercase tracking-[0.22em] transition-colors duration-300 ease-luxe disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({
  variant,
  size,
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClasses(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
