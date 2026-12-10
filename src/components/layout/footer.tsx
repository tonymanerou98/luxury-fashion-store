import Link from "next/link";
import { Logo } from "./logo";
import { PaymentBadges } from "@/components/ui/payment-badges";
import { NewsletterForm } from "./newsletter-form";
import { CurrentYear } from "./current-year";
import { MAIN_NAV } from "@/lib/navigation";
import { COMPANY } from "@/lib/company";

const SERVICE_LINKS = [
  { href: "/kontakt", label: "Kontakt oss" },
  { href: "/handlekurv", label: "Handlekurv" },
  { href: "/kontakt#levering", label: "Levering og retur" },
  { href: "/vilkar", label: "Kjøpsvilkår" },
  { href: "/personvern", label: "Personvern" },
];

export function Footer() {
  return (
    <footer className="bg-ink text-paper">
      <div className="container-luxe grid gap-14 py-20 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Logo light className="items-start" />
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-paper/60">
            Tidløs, skandinavisk eleganse. Plagg i edle materialer, laget for å vare – og levert raskt i hele Norge.
          </p>
          <PaymentBadges dark className="mt-8" />
        </div>
        <div className="grid grid-cols-2 gap-10 lg:col-span-4">
          <div>
            <h3 className="eyebrow text-gold-light">Butikk</h3>
            <ul className="mt-5 space-y-3 text-sm text-paper/70">
              {MAIN_NAV.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition-colors hover:text-gold-light">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="eyebrow text-gold-light">Kundeservice</h3>
            <ul className="mt-5 space-y-3 text-sm text-paper/70">
              {SERVICE_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition-colors hover:text-gold-light">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="lg:col-span-4">
          <h3 className="eyebrow text-gold-light">Nyhetsbrev</h3>
          <p className="mt-5 text-sm text-paper/70">
            Få tidlig tilgang til nye kolleksjoner og eksklusive arrangementer.
          </p>
          <NewsletterForm />
        </div>
      </div>
      <div className="border-t border-paper/10">
        <div className="container-luxe flex flex-col gap-3 py-6 text-xs text-paper/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© <CurrentYear /> LUXURY FASHION. Alle rettigheter forbeholdt.</p>
          <p>
            {COMPANY.orgNumber ? `Org.nr. ${COMPANY.orgNumber} · ` : ""}Alle priser er oppgitt i NOK inkl. 25 % mva.
          </p>
        </div>
      </div>
    </footer>
  );
}
