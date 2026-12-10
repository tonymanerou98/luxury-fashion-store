"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Loader2, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { ALL_SIZES, CATEGORIES, CONDITIONS, LISTING_TYPES, SORT_OPTIONS, type ProductColor } from "@/lib/catalog";
import { PRICE_RANGES } from "@/lib/filters";
import { cn } from "@/lib/utils";

interface Props {
  resultCount: number;
  colors: ProductColor[];
  /** Which extra dimension can be filtered on this page. */
  facet?: "category" | "gender" | "both";
  /** Offer the "Ny / Brukt" choice. */
  showListingType?: boolean;
  /** Always offer the condition filter (second-hand page). */
  alwaysShowConditions?: boolean;
}

export function FilterBar({
  resultCount,
  colors,
  facet = "both",
  showListingType = true,
  alwaysShowConditions = false,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const get = (key: string) => params.get(key) ?? "";
  const getList = (key: string) => get(key).split(",").filter(Boolean);

  function update(mutate: (p: URLSearchParams) => void) {
    const next = new URLSearchParams(params.toString());
    mutate(next);
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  function toggle(key: string, value: string) {
    update((p) => {
      const current = new Set((p.get(key) ?? "").split(",").filter(Boolean));
      if (current.has(value)) current.delete(value);
      else current.add(value);
      if (current.size) p.set(key, [...current].join(","));
      else p.delete(key);
    });
  }

  function setSingle(key: string, value: string) {
    update((p) => (p.get(key) === value || !value ? p.delete(key) : p.set(key, value)));
  }

  const showConditions = alwaysShowConditions || get("tilstand") === "brukt";

  const active: { key: string; value: string; label: string }[] = [
    ...(get("tilstand")
      ? [{ key: "tilstand", value: get("tilstand"), label: LISTING_TYPES.find((t) => t.slug === get("tilstand"))?.plural ?? "" }]
      : []),
    ...getList("stand").map((v) => ({ key: "stand", value: v, label: CONDITIONS.find((c) => c.slug === v)?.label ?? v })),
    ...getList("str").map((v) => ({ key: "str", value: v, label: `Str. ${v}` })),
    ...getList("farge").map((v) => ({ key: "farge", value: v, label: v })),
    ...(get("pris")
      ? [{ key: "pris", value: get("pris"), label: PRICE_RANGES.find((r) => r.value === get("pris"))?.label ?? "" }]
      : []),
    ...(get("kategori")
      ? [{ key: "kategori", value: get("kategori"), label: CATEGORIES.find((c) => c.slug === get("kategori"))?.label ?? "" }]
      : []),
    ...(get("kjonn") ? [{ key: "kjonn", value: get("kjonn"), label: get("kjonn") === "herre" ? "Herre" : "Dame" }] : []),
  ];

  const chip = (selected: boolean) =>
    cn(
      "h-9 border px-3.5 text-xs transition-colors duration-300",
      selected ? "border-ink bg-ink text-paper" : "border-line hover:border-ink",
    );

  return (
    <div className="border-y border-line">
      <div className="flex h-14 items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex items-center gap-2 text-[11px] font-medium tracking-[0.2em] uppercase hover:text-gold"
        >
          <SlidersHorizontal className="size-4" strokeWidth={1.5} />
          Filtrer
          {active.length > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-gold-light text-[10px] text-ink">
              {active.length}
            </span>
          )}
        </button>

        <p className="hidden items-center gap-2 text-xs text-muted sm:flex" aria-live="polite">
          {pending && <Loader2 className="size-3.5 animate-spin" />}
          {resultCount} {resultCount === 1 ? "produkt" : "produkter"}
        </p>

        <label className="relative flex items-center gap-2 text-[11px] tracking-[0.2em] uppercase">
          <span className="hidden sm:inline">Sorter</span>
          <select
            value={get("sorter") || "nyeste"}
            onChange={(e) => setSingle("sorter", e.target.value === "nyeste" ? "" : e.target.value)}
            className="cursor-pointer appearance-none bg-transparent py-2 pr-6 text-xs tracking-normal normal-case focus:outline-none"
            aria-label="Sorter produkter"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-0 size-3.5" />
        </label>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="grid gap-8 border-t border-line py-8 sm:grid-cols-2 lg:grid-cols-4">
              {showListingType && (
                <fieldset>
                  <legend className="eyebrow mb-4 text-stone">Nytt eller brukt</legend>
                  <div className="flex flex-wrap gap-2">
                    {LISTING_TYPES.map((t) => (
                      <button
                        key={t.slug}
                        type="button"
                        className={chip(get("tilstand") === t.slug)}
                        aria-pressed={get("tilstand") === t.slug}
                        onClick={() =>
                          update((p) => {
                            if (p.get("tilstand") === t.slug) p.delete("tilstand");
                            else p.set("tilstand", t.slug);
                            if (p.get("tilstand") !== "brukt") p.delete("stand");
                          })
                        }
                      >
                        {t.plural}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              {showConditions && (
                <fieldset>
                  <legend className="eyebrow mb-4 text-stone">Stand</legend>
                  <div className="flex flex-wrap gap-2">
                    {CONDITIONS.map((c) => (
                      <button
                        key={c.slug}
                        type="button"
                        className={chip(getList("stand").includes(c.slug))}
                        aria-pressed={getList("stand").includes(c.slug)}
                        onClick={() => toggle("stand", c.slug)}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              {(facet === "category" || facet === "both") && (
                <fieldset>
                  <legend className="eyebrow mb-4 text-stone">Kategori</legend>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c.slug}
                        type="button"
                        className={chip(get("kategori") === c.slug)}
                        onClick={() => setSingle("kategori", c.slug)}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              {(facet === "gender" || facet === "both") && (
                <fieldset>
                  <legend className="eyebrow mb-4 text-stone">Herre / Dame</legend>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { v: "herre", l: "Herre" },
                      { v: "dame", l: "Dame" },
                    ].map((g) => (
                      <button key={g.v} type="button" className={chip(get("kjonn") === g.v)} onClick={() => setSingle("kjonn", g.v)}>
                        {g.l}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              <fieldset>
                <legend className="eyebrow mb-4 text-stone">Størrelse</legend>
                <div className="flex flex-wrap gap-2">
                  {ALL_SIZES.map((s) => (
                    <button key={s} type="button" className={cn(chip(getList("str").includes(s)), "min-w-11")} onClick={() => toggle("str", s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="eyebrow mb-4 text-stone">Farge</legend>
                <div className="flex flex-wrap gap-2">
                  {colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => toggle("farge", c.name)}
                      className={cn(chip(getList("farge").includes(c.name)), "flex items-center gap-2")}
                    >
                      <span className="size-3 rounded-full border border-ink/20" style={{ backgroundColor: c.hex }} />
                      {c.name}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="eyebrow mb-4 text-stone">Pris</legend>
                <div className="flex flex-wrap gap-2">
                  {PRICE_RANGES.map((r) => (
                    <button key={r.value} type="button" className={chip(get("pris") === r.value)} onClick={() => setSingle("pris", r.value)}>
                      {r.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {active.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line py-4">
          {active.map((a) => (
            <button
              key={`${a.key}-${a.value}`}
              type="button"
              onClick={() =>
                a.key === "str" || a.key === "farge" || a.key === "stand"
                  ? toggle(a.key, a.value)
                  : a.key === "tilstand"
                    ? update((p) => {
                        p.delete("tilstand");
                        p.delete("stand");
                      })
                    : setSingle(a.key, "")
              }
              className="flex items-center gap-1.5 bg-sand px-3 py-1.5 text-xs hover:bg-line"
              aria-label={`Fjern filter ${a.label}`}
            >
              {a.label}
              <X className="size-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              update((p) => {
                ["str", "farge", "pris", "kategori", "kjonn", "tilstand", "stand"].forEach((k) => p.delete(k));
              })
            }
            className="ml-2 text-xs text-muted underline underline-offset-4 hover:text-ink"
          >
            Nullstill alle
          </button>
        </div>
      )}
    </div>
  );
}
