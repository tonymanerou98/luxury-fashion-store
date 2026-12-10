import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CartDrawer } from "@/components/layout/cart-drawer";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#innhold"
        className="sr-only z-[100] bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Hopp til innhold
      </a>
      <AnnouncementBar />
      <Header />
      <main id="innhold">{children}</main>
      <Footer />
      <CartDrawer />
    </>
  );
}
