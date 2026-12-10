"use client";

import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";

// Front-end only for now: connect to an e-mail provider (e.g. Mailchimp/Klaviyo) before launch.
export function NewsletterForm() {
  const [done, setDone] = useState(false);
  return done ? (
    <p className="mt-6 flex items-center gap-2 text-sm text-gold-light">
      <Check className="size-4" /> Takk! Du hører snart fra oss.
    </p>
  ) : (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setDone(true);
      }}
      className="mt-6 flex border-b border-paper/30 focus-within:border-gold-light"
    >
      <label htmlFor="newsletter-email" className="sr-only">
        E-postadresse
      </label>
      <input
        id="newsletter-email"
        type="email"
        required
        placeholder="Din e-postadresse"
        className="w-full bg-transparent py-3 text-sm placeholder:text-paper/40 focus:outline-none"
      />
      <button type="submit" aria-label="Meld deg på nyhetsbrevet" className="px-2 text-paper/80 hover:text-gold-light">
        <ArrowRight className="size-5" strokeWidth={1.25} />
      </button>
    </form>
  );
}
