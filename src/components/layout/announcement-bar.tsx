"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { FREE_SHIPPING_THRESHOLD_NOK } from "@/lib/shipping";
import { formatNOK } from "@/lib/utils";

const MESSAGES = [
  ...(FREE_SHIPPING_THRESHOLD_NOK > 0 ? [`Fri frakt til hentested over ${formatNOK(FREE_SHIPPING_THRESHOLD_NOK)}`] : []),
  "Sikker betaling med Vipps, Visa og Mastercard",
  "30 dagers åpent kjøp og enkel retur",
];

export function AnnouncementBar() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % MESSAGES.length), 4500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="relative z-50 flex h-9 items-center justify-center overflow-hidden bg-ink text-paper">
      <AnimatePresence mode="wait">
        <motion.p
          key={index}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="eyebrow text-[10px] text-paper/90"
        >
          {MESSAGES[index]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
