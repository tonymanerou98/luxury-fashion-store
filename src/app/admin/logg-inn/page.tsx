import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Admin – logg inn", robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ink px-5">
      <div className="w-full max-w-sm">
        <div className="text-center text-paper">
          <p className="font-serif text-3xl tracking-[0.34em]">LUXURY</p>
          <p className="mt-1 text-[9px] tracking-[0.6em] text-gold-light">FASHION</p>
          <p className="eyebrow mt-10 text-paper/60">Administrasjon</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
