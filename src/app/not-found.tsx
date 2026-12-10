import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import ShopLayout from "./(shop)/layout";

export default function NotFound() {
  return (
    <ShopLayout>
    <div className="container-luxe py-32 text-center">
      <p className="eyebrow text-gold">404</p>
      <h1 className="heading-serif mt-4 text-5xl sm:text-6xl">Siden finnes ikke</h1>
      <p className="mt-6 text-sm text-stone">Siden kan ha blitt flyttet, eller adressen er skrevet feil.</p>
      <Link href="/" className={buttonClasses("primary", "md", "mt-10")}>Til forsiden</Link>
    </div>
    </ShopLayout>
  );
}
