import type { Metadata } from "next";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { paymentAvailability } from "@/lib/config";
import { Suspense } from "react";
import { connection } from "next/server";

export const metadata: Metadata = { title: "Kasse", robots: { index: false } };
type Props = { searchParams: Promise<{ avbrutt?: string }> };

async function Checkout({ searchParams }: Props) {
  await connection(); // payment availability is read from env at request time
  const { avbrutt } = await searchParams;
  return <CheckoutForm availability={paymentAvailability()} cancelled={avbrutt === "1"} />;
}

export default function CheckoutPage({ searchParams }: Props) {
  return (
    <div className="container-luxe py-14 sm:py-20">
      <p className="eyebrow text-gold">Sikker utsjekk</p>
      <h1 className="heading-serif mt-4 mb-12 text-5xl sm:text-6xl">Kasse</h1>
      <Suspense fallback={<div className="h-96 animate-pulse bg-cream" />}>
        <Checkout searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
