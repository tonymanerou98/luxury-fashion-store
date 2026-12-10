"use client";

import Link from "next/link";
import { useEffect } from "react";
import { buttonClasses } from "@/components/ui/button";

export default function ShopError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container-luxe py-32 text-center">
      <p className="eyebrow text-gold">Beklager</p>
      <h1 className="heading-serif mt-4 text-4xl sm:text-5xl">Noe gikk galt</h1>
      <p className="mt-6 text-sm text-stone">Siden kunne ikke vises akkurat nå. Prøv igjen om et øyeblikk.</p>
      <div className="mt-10 flex flex-wrap justify-center gap-4">
        <button type="button" onClick={() => retry()} className={buttonClasses("primary")}>
          Prøv igjen
        </button>
        <Link href="/" className={buttonClasses("outline")}>Til forsiden</Link>
      </div>
    </div>
  );
}
