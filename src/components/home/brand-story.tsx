import { Reveal, Stagger, StaggerItem } from "@/components/ui/reveal";
import { ButtonLink } from "@/components/ui/button";

const STATS = [
  { value: "100 %", label: "Naturlige og sertifiserte fibre i nøkkelplagg" },
  { value: "1–2", label: "Virkedager før pakken din sendes" },
  { value: "30", label: "Dagers åpent kjøp og enkel retur" },
];

export function BrandStory() {
  return (
    <section className="bg-ink text-paper">
      <div className="container-luxe grid gap-16 py-24 sm:py-32 lg:grid-cols-12">
        <Reveal className="lg:col-span-6">
          <p className="eyebrow text-gold-light">Vår filosofi</p>
          <h2 className="heading-serif mt-6 text-4xl leading-tight sm:text-6xl">
            Færre plagg. <span className="italic text-gold-pale">Bedre plagg.</span>
          </h2>
        </Reveal>
        <Reveal delay={0.1} className="lg:col-span-5 lg:col-start-8">
          <p className="text-sm leading-relaxed text-paper/70 sm:text-base">
            LUXURY FASHION ble skapt for de som setter pris på det som varer. Vi samarbeider med anerkjente vevere og
            verksteder i Europa og Sør-Amerika, og velger materialer som blir vakrere med tiden. Resultatet er en
            garderobe med ro, kvalitet og personlighet.
          </p>
          <ButtonLink href="/kontakt" variant="outline-light" className="mt-10">
            Ta kontakt
          </ButtonLink>
        </Reveal>
        <Stagger className="grid gap-10 border-t border-paper/15 pt-12 sm:grid-cols-3 lg:col-span-12">
          {STATS.map((s) => (
            <StaggerItem key={s.label}>
              <p className="font-serif text-6xl font-light text-gold-light">{s.value}</p>
              <p className="mt-3 max-w-[16rem] text-sm text-paper/60">{s.label}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
