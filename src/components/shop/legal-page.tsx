import type { ReactNode } from "react";
import { COMPANY } from "@/lib/company";

export function LegalPage({ eyebrow, title, updated, children }: { eyebrow: string; title: string; updated: string; children: ReactNode }) {
  return (
    <div className="container-luxe max-w-3xl py-16 sm:py-24">
      <p className="eyebrow text-gold">{eyebrow}</p>
      <h1 className="heading-serif mt-4 text-5xl">{title}</h1>
      <p className="mt-4 text-xs text-muted">Sist oppdatert: {updated}</p>
      <div className="gold-rule mt-8 w-24" />
      <div className="mt-10 space-y-8 text-sm leading-relaxed text-stone [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
    </div>
  );
}

export function SellerDetails() {
  return (
    <ul>
      <li>Selger: {COMPANY.legalName || COMPANY.name}</li>
      {COMPANY.orgNumber && <li>Organisasjonsnummer: {COMPANY.orgNumber}</li>}
      {COMPANY.address && <li>Adresse: {COMPANY.address}</li>}
      <li>
        E-post: <a href={`mailto:${COMPANY.email}`} className="underline underline-offset-4">{COMPANY.email}</a>
      </li>
      {COMPANY.phone && <li>Telefon: {COMPANY.phone}</li>}
    </ul>
  );
}
