import Link from "next/link";
import { ProductImage } from "@/components/ui/product-image";
import { Reveal } from "@/components/ui/reveal";

const PANELS = [
  { href: "/dame", title: "Dame", text: "Flytende silhuetter og edle materialer.", image: "/images/dame.svg" },
  { href: "/herre", title: "Herre", text: "Skarpe snitt og tidløse klassikere.", image: "/images/herre.svg" },
];

export function GenderSplit() {
  return (
    <section className="grid md:grid-cols-2">
      {PANELS.map((p, i) => (
        <Link key={p.href} href={p.href} className="group relative block aspect-[4/5] overflow-hidden bg-ink md:aspect-auto md:h-[85vh]">
          <ProductImage
            src={p.image}
            alt={`Kolleksjon for ${p.title.toLowerCase()}`}
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover opacity-90 transition-transform duration-[1600ms] ease-luxe group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
          <Reveal delay={i * 0.1} className="absolute inset-x-0 bottom-0 p-8 text-paper sm:p-14">
            <p className="eyebrow text-gold-light">Kolleksjon</p>
            <h2 className="heading-serif mt-3 text-6xl sm:text-8xl">{p.title}</h2>
            <p className="mt-3 text-sm text-paper/75">{p.text}</p>
            <span className="mt-8 inline-flex items-center gap-3 text-[11px] tracking-[0.25em] uppercase">
              <span className="h-px w-10 bg-gold-light transition-all duration-700 ease-luxe group-hover:w-20" />
              Handle nå
            </span>
          </Reveal>
        </Link>
      ))}
    </section>
  );
}
