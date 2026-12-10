import type { Metadata } from "next";
import { LegalPage, SellerDetails } from "@/components/shop/legal-page";

export const metadata: Metadata = {
  title: "Personvernerklæring",
  description: "Hvordan LUXURY FASHION behandler personopplysninger.",
};

export default function PrivacyPage() {
  return (
    <LegalPage eyebrow="Personvern" title="Personvernerklæring" updated="desember 2026">
      <section>
        <h2>Behandlingsansvarlig</h2>
        <div className="mt-3"><SellerDetails /></div>
      </section>
      <section>
        <h2>Hvilke opplysninger vi behandler</h2>
        <ul className="mt-3">
          <li>Navn, e-post, mobilnummer og leveringsadresse når du bestiller.</li>
          <li>Ordreinnhold, beløp og betalingsstatus (vi lagrer aldri kortnummer).</li>
          <li>Navn, e-post og innhold når du sender oss en melding.</li>
        </ul>
      </section>
      <section>
        <h2>Formål og rettslig grunnlag</h2>
        <p className="mt-3">
          Opplysningene brukes for å levere bestillingen, håndtere betaling, retur og reklamasjon, og for å svare på
          henvendelser (avtale, GDPR art. 6 nr. 1 b). Regnskapsopplysninger oppbevares i fem år etter bokføringsloven
          (rettslig plikt, art. 6 nr. 1 c).
        </p>
      </section>
      <section>
        <h2>Hvem vi deler med</h2>
        <ul className="mt-3">
          <li>Betaling: Vipps MobilePay AS og Stripe (kortbetaling).</li>
          <li>Frakt: Posten Norge / Bring, for å levere pakken.</li>
          <li>E-post og drift: leverandører av e-postutsending og nettsidedrift, som databehandlere.</li>
        </ul>
        <p className="mt-3">Vi selger aldri personopplysninger. Vi bruker ikke sporings- eller markedsføringscookies.</p>
      </section>
      <section>
        <h2>Lagring</h2>
        <p className="mt-3">
          Handlekurven lagres bare i nettleseren din. Ordreopplysninger lagres så lenge det er nødvendig for formålene
          over og for å oppfylle lovpålagte krav.
        </p>
      </section>
      <section>
        <h2>Dine rettigheter</h2>
        <p className="mt-3">
          Du har rett til innsyn, retting, sletting, begrensning, dataportabilitet og til å protestere. Kontakt oss på
          e-post. Du kan klage til Datatilsynet (datatilsynet.no).
        </p>
      </section>
    </LegalPage>
  );
}
