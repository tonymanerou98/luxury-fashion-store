import type { Metadata } from "next";
import { CartView } from "@/components/shop/cart-view";

export const metadata: Metadata = { title: "Handlekurv", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="container-luxe py-14 sm:py-20">
      <p className="eyebrow text-gold">Din bestilling</p>
      <h1 className="heading-serif mt-4 mb-12 text-5xl sm:text-6xl">Handlekurv</h1>
      <CartView />
    </div>
  );
}
