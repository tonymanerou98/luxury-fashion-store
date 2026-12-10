"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ProductImage } from "@/components/ui/product-image";
import { categoryLabel } from "@/lib/catalog";
import { formatNOK } from "@/lib/utils";

interface Result {
  slug: string;
  name: string;
  price: number;
  image: string;
  category: string;
}

const SUGGESTIONS = ["Frakk", "Hettegenser", "Kasjmir", "Skinnjakke", "Bukse"];

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 150);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/sok?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const data = (await res.json()) as { results: Result[] };
        setResults(data.results);
      } catch {
        /* aborted */
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [query]);

  const visibleResults = query.trim().length >= 2 ? results : [];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    onClose();
    router.push(`/sok?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          role="dialog"
          aria-modal="true"
          aria-label="Søk i butikken"
        >
          <div className="absolute inset-0 bg-ink/60 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            className="relative bg-paper"
            initial={{ y: "-100%" }}
            animate={{ y: 0 }}
            exit={{ y: "-100%" }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="container-luxe py-8 sm:py-12">
              <div className="flex items-center justify-between">
                <span className="eyebrow text-gold">Søk</span>
                <button type="button" onClick={onClose} aria-label="Lukk søk" className="-mr-2 p-2 hover:text-gold">
                  <X className="size-5" strokeWidth={1.5} />
                </button>
              </div>
              <form onSubmit={submit} className="mt-6 flex items-center gap-4 border-b border-ink pb-3">
                <Search className="size-6 shrink-0 text-muted" strokeWidth={1.25} />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Hva leter du etter?"
                  aria-label="Søkeord"
                  className="w-full bg-transparent font-serif text-3xl font-light placeholder:text-muted/50 focus:outline-none sm:text-5xl"
                />
                <button type="submit" aria-label="Søk" className="p-2 hover:text-gold">
                  <ArrowRight className="size-6" strokeWidth={1.25} />
                </button>
              </form>

              {visibleResults.length === 0 && (
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <span className="text-xs text-muted">
                    {query.trim().length >= 2 && !loading ? "Ingen treff. Prøv for eksempel:" : "Populære søk:"}
                  </span>
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setQuery(s)}
                      className="border border-line px-4 py-2 text-xs tracking-wide transition-colors hover:border-ink"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {visibleResults.length > 0 && (
                <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  {visibleResults.map((r, i) => (
                    <motion.li
                      key={r.slug}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05, duration: 0.4 }}
                    >
                      <Link href={`/produkt/${r.slug}`} onClick={onClose} className="group block">
                        <div className="relative aspect-[4/5] overflow-hidden bg-sand">
                          <ProductImage
                            src={r.image}
                            alt={r.name}
                            fill
                            sizes="200px"
                            className="object-cover transition-transform duration-700 ease-luxe group-hover:scale-105"
                          />
                        </div>
                        <p className="mt-3 text-[10px] uppercase tracking-[0.2em] text-muted">{categoryLabel(r.category)}</p>
                        <p className="mt-1 text-sm">{r.name}</p>
                        <p className="text-sm text-stone">{formatNOK(r.price)}</p>
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
