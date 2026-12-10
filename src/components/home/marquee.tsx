"use client";

import { motion, useReducedMotion } from "motion/react";

const WORDS = ["Italiensk ull", "Peruansk pimabomull", "Kasjmir", "Ansvarlig dun", "Lammeskinn", "Silke", "Skandinavisk design"];

export function Marquee() {
  const reduce = useReducedMotion();
  const row = [...WORDS, ...WORDS];
  return (
    <div className="overflow-hidden border-y border-line bg-paper py-6" aria-hidden>
      <motion.div
        className="flex w-max gap-12"
        animate={reduce ? undefined : { x: ["0%", "-50%"] }}
        transition={{ duration: 40, ease: "linear", repeat: Infinity }}
      >
        {row.map((w, i) => (
          <span key={i} className="flex items-center gap-12 font-serif text-2xl font-light italic text-stone sm:text-3xl">
            {w}
            <span className="size-1.5 rotate-45 bg-gold-light" />
          </span>
        ))}
      </motion.div>
    </div>
  );
}
