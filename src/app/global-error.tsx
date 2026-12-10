"use client";

import "./globals.css";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="nb">
      <body className="flex min-h-dvh items-center justify-center bg-ink px-6 text-center text-paper">
        <title>Noe gikk galt | LUXURY FASHION</title>
        <div>
          <p className="font-serif text-3xl tracking-[0.34em]">LUXURY</p>
          <p className="mt-1 text-[9px] tracking-[0.6em] text-gold-light">FASHION</p>
          <h1 className="mt-12 font-serif text-4xl font-light">Noe gikk galt</h1>
          <p className="mt-4 text-sm text-paper/70">Vi beklager. Prøv å laste inn siden på nytt.</p>
          <button
            type="button"
            onClick={() => retry()}
            className="mt-10 h-12 bg-gold-light px-8 text-xs tracking-[0.22em] text-ink uppercase"
          >
            Prøv igjen
          </button>
        </div>
      </body>
    </html>
  );
}
