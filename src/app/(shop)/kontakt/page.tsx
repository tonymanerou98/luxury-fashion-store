import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/shop/contact-form";
import { Reveal } from "@/components/ui/reveal";
import { FREE_SHIPPING_THRESHOLD_NOK, SHIPPING_METHODS } from "@/lib/shipping";
import { formatNOK } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Kontakt oss",
  description: "Kontakt kundeservice hos LUXURY FASHION. Spørsmål om ordre, levering, retur eller størrelser.",
};

// TODO before launch: replace with the company's real contact details and org.nr.
const CONTACT = [
  { icon: Mail, label: "E-post", value: "kundeservice@luxuryfashion.no", href: "mailto:kundeservice@luxuryfashion.no" },
  { icon: Phone, label: "Telefon", value: "+47 00 00 00 00", href: "tel:+4700000000" },
  { icon: MapPin, label: "Showroom", value: "Oslo, Norge" },
  { icon: Clock, label: "Åpningstider", value: "Man–fre 09–17" },
];

export default function ContactPage() {
  return (
    <>
      <section className="bg-cream">
        <div className="container-luxe py-16 text-center sm:py-24">
          <Reveal>
            <p className="eyebrow text-gold">Kundeservice</p>
            <h1 className="heading-serif mt-5 text-5xl sm:text-7xl">Kontakt oss</h1>
            <div className="gold-rule mx-auto mt-8 w-24" />
            <p className="mx-auto mt-8 max-w-xl text-sm leading-relaxed text-stone">
              Vi hjelper deg gjerne med spørsmål om bestillinger, størrelser, levering og retur.
            </p>
          </Reveal>
        </div>
      </section>

      <div className="container-luxe grid gap-16 py-20 lg:grid-cols-12">
        <Reveal className="lg:col-span-4">
          <ul className="space-y-8">
            {CONTACT.map(({ icon: Icon, label, value, href }) => (
              <li key={label} className="flex gap-4">
                <Icon className="mt-0.5 size-5 text-gold" strokeWidth={1.25} />
                <div>
                  <p className="eyebrow text-stone">{label}</p>
                  {href ? (
                    <a href={href} className="mt-1 block text-sm hover:text-gold">{value}</a>
                  ) : (
                    <p className="mt-1 text-sm">{value}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={0.1} className="lg:col-span-7 lg:col-start-6">
          <h2 className="heading-serif mb-8 text-4xl">Send oss en melding</h2>
          <ContactForm />
        </Reveal>
      </div>

      <div className="border-t border-line bg-cream">
        <div className="container-luxe grid gap-16 py-20 lg:grid-cols-2">
          <Reveal>
            <section id="levering" className="scroll-mt-28">
              <h2 className="heading-serif text-4xl">Levering og retur</h2>
              <ul className="mt-6 space-y-4 text-sm leading-relaxed text-stone">
                {SHIPPING_METHODS.map((m) => (
                  <li key={m.id}>
                    <strong className="font-medium text-ink">{m.label}</strong> ({m.carrier}) – {formatNOK(m.priceNok)}, {m.eta}.
                  </li>
                ))}
                <li>Fri frakt til hentested ved kjøp over {formatNOK(FREE_SHIPPING_THRESHOLD_NOK)}.</li>
                <li>Vi leverer til hele Norge, inkludert Svalbard (lengre leveringstid).</li>
                <li>30 dagers åpent kjøp. Plaggene må være ubrukte og med merkelapper.</li>
              </ul>
            </section>
          </Reveal>
          <Reveal delay={0.1}>
            <section id="vilkar" className="scroll-mt-28">
              <h2 className="heading-serif text-4xl">Kjøpsvilkår i korte trekk</h2>
              <ul className="mt-6 space-y-4 text-sm leading-relaxed text-stone">
                <li>Alle priser er i norske kroner (NOK) og inkluderer 25 % merverdiavgift.</li>
                <li>Du har 14 dagers angrerett etter angrerettloven, fra du mottar varene.</li>
                <li>Reklamasjon gjelder etter forbrukerkjøpsloven (inntil 2 år, 5 år for varer ment å vare vesentlig lenger).</li>
                <li>Vipps-betalinger reserveres ved kjøp og trekkes først når ordren sendes.</li>
                <li>Personopplysninger behandles i tråd med GDPR og brukes kun for å levere bestillingen din.</li>
              </ul>
            </section>
          </Reveal>
        </div>
      </div>
    </>
  );
}
