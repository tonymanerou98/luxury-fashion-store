"use client";

import { motion } from "motion/react";
import { FREE_SHIPPING_THRESHOLD_NOK } from "@/lib/shipping";
import { formatNOK } from "@/lib/utils";

export function FreeShippingProgress({ subtotal }: { subtotal: number }) {
  if (FREE_SHIPPING_THRESHOLD_NOK <= 0) return null;
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD_NOK - subtotal);
  const progress = Math.min(1, subtotal / FREE_SHIPPING_THRESHOLD_NOK);
  return (
    <div>
      <p className="text-xs text-stone">
        {remaining > 0 ? (
          <>
            Handle for <strong className="font-semibold text-ink">{formatNOK(remaining)}</strong> til for fri frakt
          </>
        ) : (
          <span className="text-gold">Gratulerer – du har fri frakt til hentested!</span>
        )}
      </p>
      <div className="mt-2 h-[2px] w-full bg-line">
        <motion.div
          className="h-full bg-gold-light"
          initial={false}
          animate={{ width: `${progress * 100}%` }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  );
}
