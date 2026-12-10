"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Menu, Search, ShoppingBag, X } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Logo } from "./logo";
import { SearchOverlay } from "./search-overlay";
import { MAIN_NAV } from "@/lib/navigation";
import { cartCount, useCart } from "@/store/cart";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";

export function Header() {
  // usePathname() is request data on dynamic routes, so the path-aware header
  // streams in; the fallback is the same header without active states.
  return (
    <Suspense fallback={<HeaderBar pathname="" />}>
      <PathAwareHeader />
    </Suspense>
  );
}

function PathAwareHeader() {
  return <HeaderBar pathname={usePathname()} />;
}

function HeaderBar({ pathname }: { pathname: string }) {
  const isHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const items = useCart((s) => s.items);
  const openCart = useCart((s) => s.open);
  const hydrated = useHydrated();
  const count = hydrated ? cartCount(items) : 0;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
  }, [menuOpen]);

  const transparent = isHome && !scrolled && !menuOpen;

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 transition-[background-color,border-color,color] duration-500 ease-luxe",
          transparent
            ? "border-b border-transparent bg-transparent text-paper"
            : "border-b border-line bg-paper/95 text-ink backdrop-blur-md",
          isHome && "-mb-[77px] sm:-mb-[85px] lg:-mb-[130px]",
        )}
      >
        <div className="container-luxe grid h-[76px] grid-cols-[1fr_auto_1fr] items-center sm:h-[84px]">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="-ml-2 p-2 lg:hidden"
              aria-label="Åpne meny"
            >
              <Menu className="size-5" strokeWidth={1.5} />
            </button>
          </div>

          <Logo light={transparent} />

          <div className="flex items-center justify-end gap-1 sm:gap-3">
            <Link
              href="/kontakt"
              className="hidden text-[11px] font-medium uppercase tracking-[0.2em] hover:text-gold-light lg:inline"
            >
              Kontakt oss
            </Link>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="p-2 transition-colors hover:text-gold-light"
              aria-label="Søk"
            >
              <Search className="size-5" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={openCart}
              className="relative -mr-2 p-2 transition-colors hover:text-gold-light"
              aria-label={`Handlekurv, ${count} varer`}
            >
              <ShoppingBag className="size-5" strokeWidth={1.5} />
              <AnimatePresence>
                {count > 0 && (
                  <motion.span
                    key={count}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 26 }}
                    className="absolute top-0.5 right-0 flex size-[18px] items-center justify-center rounded-full bg-gold-light text-[10px] font-semibold text-ink"
                  >
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>
        <nav
          aria-label="Hovedmeny"
          className={cn(
            "hidden border-t transition-colors duration-500 lg:block",
            transparent ? "border-paper/15" : "border-line",
          )}
        >
          <ul className="container-luxe flex h-11 items-center justify-center gap-9 xl:gap-12">
            {MAIN_NAV.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      "group relative whitespace-nowrap py-2 text-[11px] font-medium uppercase tracking-[0.2em]",
                      active && "text-gold-light",
                    )}
                  >
                    {item.label}
                    <span
                      className={cn(
                        "absolute -bottom-0.5 left-0 h-px bg-gold-light transition-all duration-500 ease-luxe",
                        active ? "w-full" : "w-0 group-hover:w-full",
                      )}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="fixed inset-0 z-50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-ink/50" onClick={() => setMenuOpen(false)} />
            <motion.nav
              aria-label="Mobilmeny"
              className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-ink px-8 py-6 text-paper"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex items-center justify-between">
                <span className="eyebrow text-gold-light">Meny</span>
                <button type="button" onClick={() => setMenuOpen(false)} aria-label="Lukk meny" className="-mr-2 p-2">
                  <X className="size-5" strokeWidth={1.5} />
                </button>
              </div>
              <ul className="mt-10 space-y-1">
                {[{ href: "/", label: "Hjem" }, ...MAIN_NAV, { href: "/handlekurv", label: "Handlekurv" }, { href: "/kontakt", label: "Kontakt oss" }].map(
                  (item, i) => (
                    <motion.li
                      key={item.href}
                      initial={{ opacity: 0, x: -16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.15 + i * 0.05, duration: 0.5 }}
                    >
                      <Link
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className="block py-3 font-serif text-3xl font-light transition-colors hover:text-gold-light"
                      >
                        {item.label}
                      </Link>
                    </motion.li>
                  ),
                )}
              </ul>
              <div className="mt-auto border-t border-paper/15 pt-6 text-xs text-paper/60">
                Fri frakt over kr 1 500 · Vipps · Visa · Mastercard
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
