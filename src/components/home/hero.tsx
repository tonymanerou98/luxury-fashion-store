"use client";

import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ChevronDown } from "lucide-react";
import { useRef } from "react";
import { ButtonLink } from "@/components/ui/button";

const EASE = [0.22, 1, 0.36, 1] as const;
const TITLE = ["Tidløs", "eleganse,", "skapt", "for", "Norden"];

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "18%"]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  return (
    <section ref={ref} className="relative isolate flex min-h-[100svh] items-end overflow-hidden bg-ink text-paper">
      {/* Replace /images/hero.svg with campaign photography (e.g. /images/hero.jpg) before launch. */}
      <motion.div className="absolute inset-0 -z-10" style={{ y }}>
        <motion.div
          className="absolute inset-0"
          initial={reduce ? false : { scale: 1.12, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 2.2, ease: EASE }}
        >
          <Image
            src="/images/hero.svg"
            alt="Frakker i kamel og svart på gullfargede kleshengere"
            fill
            priority
            unoptimized
            sizes="100vw"
            className="object-cover object-[78%_70%] sm:object-[70%_center]"
          />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/50 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/70 via-ink/30 to-transparent sm:hidden" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink/80 to-transparent" />
      </motion.div>

      <motion.div style={{ opacity: fade }} className="container-luxe pt-40 pb-24 sm:pb-32">
        <motion.p
          className="eyebrow text-gold-light"
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4, ease: EASE }}
        >
          Høst / Vinter 2026
        </motion.p>
        <h1 className="heading-serif mt-6 max-w-4xl text-[clamp(3rem,8vw,7.5rem)] leading-[0.95]">
          {TITLE.map((word, i) => (
            <span key={i} className="inline-block overflow-hidden pr-[0.22em] align-bottom">
              <motion.span
                className={i === TITLE.length - 1 ? "inline-block italic text-gold-pale" : "inline-block"}
                initial={reduce ? false : { y: "110%" }}
                animate={{ y: 0 }}
                transition={{ duration: 1, delay: 0.55 + i * 0.09, ease: EASE }}
              >
                {word}
              </motion.span>
            </span>
          ))}
        </h1>
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 1.2, ease: EASE }}
        >
          <p className="mt-8 max-w-md text-sm leading-relaxed text-paper/75 sm:text-base">
            Edle materialer, presise snitt og en stillferdig luksus som varer. Oppdag sesongens kolleksjon for herre og dame.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <ButtonLink href="/dame" variant="gold" size="lg">
              Handle dame
            </ButtonLink>
            <ButtonLink href="/herre" variant="outline-light" size="lg">
              Handle herre
            </ButtonLink>
          </div>
        </motion.div>
      </motion.div>

      <motion.a
        href="#kategorier"
        aria-label="Bla ned"
        className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-paper/60 sm:flex"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2 }}
      >
        <span className="text-[10px] tracking-[0.3em] uppercase">Utforsk</span>
        <motion.span animate={reduce ? undefined : { y: [0, 6, 0] }} transition={{ duration: 2, repeat: Infinity }}>
          <ChevronDown className="size-4" />
        </motion.span>
      </motion.a>
    </section>
  );
}
