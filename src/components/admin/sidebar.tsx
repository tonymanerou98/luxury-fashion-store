"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, LayoutDashboard, LogOut, Mail, Package, ShoppingCart } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/admin", label: "Oversikt", icon: LayoutDashboard, exact: true },
  { href: "/admin/produkter", label: "Produkter", icon: Package },
  { href: "/admin/ordrer", label: "Ordrer", icon: ShoppingCart },
  { href: "/admin/meldinger", label: "Meldinger", icon: Mail },
];

export function AdminSidebar({ email }: { email: string }) {
  const pathname = usePathname();
  return (
    <aside className="flex shrink-0 flex-col bg-ink text-paper md:sticky md:top-0 md:h-dvh md:w-64">
      <div className="flex items-center justify-between px-6 py-6 md:block">
        <div>
          <p className="font-serif text-xl tracking-[0.3em]">LUXURY</p>
          <p className="text-[8px] tracking-[0.6em] text-gold-light">FASHION · ADMIN</p>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0">
        {LINKS.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 text-sm whitespace-nowrap transition-colors",
                active ? "bg-paper/10 text-gold-light" : "text-paper/70 hover:text-paper",
              )}
            >
              <Icon className="size-4" strokeWidth={1.5} /> {label}
            </Link>
          );
        })}
        <Link href="/" target="_blank" className="flex items-center gap-3 px-3 py-2.5 text-sm whitespace-nowrap text-paper/70 hover:text-paper">
          <ExternalLink className="size-4" strokeWidth={1.5} /> Se butikken
        </Link>
      </nav>
      <div className="mt-auto hidden border-t border-paper/10 px-6 py-5 md:block">
        <p className="truncate text-xs text-paper/50">{email}</p>
        <form action={logout}>
          <button type="submit" className="mt-3 flex items-center gap-2 text-xs text-paper/70 hover:text-gold-light">
            <LogOut className="size-3.5" /> Logg ut
          </button>
        </form>
      </div>
    </aside>
  );
}
