import type { Metadata } from "next";
import { LegalPage, SellerDetails } from "@/components/shop/legal-page";
import { CARRIERS_TEXT, FREE_SHIPPING_THRESHOLD_NOK } from "@/lib/shipping";
import { formatNOK } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Kjøpsvilkår",
  description: "Kjøpsvilkår for netthandel hos LUXURY FASHION: priser, levering, angrerett, retur og reklamasjon.",
};

// Based on Forbrukertilsynets standard sales conditions for consumer purchases online.
export default function TermsPage() {
  return (
    <LegalPage eyebrow="Kundeservice" title="Kjøpsvilkår" updated="desember 2026">
      <section>
        <h2>1. Avtalen</h2>
        <p className="mt-3">
          Avtalen består av disse kjøpsvilkårene, opplysninger gitt i bestillingsløsningen og eventuelt særskilt avtalte
          vilkår. Ved motstrid går det som er særskilt avtalt foran. Avtalen reguleres av forbrukerkjøpsloven,
          angrerettloven, avtaleloven og ehandelsloven, som gir deg som forbruker rettigheter som ikke kan fravikes.
        </p>
      </section>
      <section>
        <h2>2. Partene</h2>
        <div className="mt-3"><SellerDetails /></div>
        <p className="mt-3">Kjøper er den forbrukeren som foretar bestillingen.</p>
      </section>
      <section>
        <h2>3. Pris</h2>
        <p className="mt-3">
          Alle priser er oppgitt i norske kroner (NOK) og inkluderer 25 % merverdiavgift. Fraktkostnader vises i kassen
          før du bekrefter bestillingen. Totalprisen du ser før betaling, er det du betaler.
        </p>
      </section>
      <section>
        <h2>4. Avtaleinngåelse og betaling</h2>
        <p className="mt-3">
          Avtalen er bindende når bestillingen er registrert. Du kan betale med Vipps eller med Visa/Mastercard. Ved
          betaling med Vipps reserveres beløpet ved kjøpet og trekkes først når varen sendes. Ved kortbetaling belastes
          beløpet når bestillingen bekreftes.
        </p>
      </section>
      <section>
        <h2>5. Levering</h2>
        <ul className="mt-3">
          <li>
            Vi sender med {CARRIERS_TEXT}. Hvilke leveringsmåter som er tilgjengelige (hentested, pakkeboks
            eller hjemlevering) avhenger av adressen din.
          </li>
          <li>Fraktprisen beregnes for din adresse og vises i kassen før du betaler. Den inngår i totalprisen.</li>
          {FREE_SHIPPING_THRESHOLD_NOK > 0 && (
            <li>Fri frakt til hentested og pakkeboks ved kjøp over {formatNOK(FREE_SHIPPING_THRESHOLD_NOK)}.</li>
          )}
          <li>Du får sporingsnummer på e-post når pakken er sendt.</li>
          <li>Vi leverer til adresser i Norge. Risikoen for varen går over på deg når du har mottatt den.</li>
        </ul>
      </section>
      <section>
        <h2>6. Angrerett</h2>
        <p className="mt-3">
          Du har 14 dagers angrerett fra dagen etter at du mottok varen. Gi oss beskjed innen fristen, for eksempel på
          e-post, og send varen tilbake uten unødig opphold. Du kan bruke angrerettskjemaet fra Forbrukertilsynet. Vi
          tilbakebetaler kjøpesummen, inkludert opprinnelige leveringskostnader for standardlevering, senest 14 dager
          etter at vi har mottatt melding om angring. Vi kan holde igjen betalingen til varen er mottatt. Du dekker de
          direkte kostnadene ved å returnere varen.
        </p>
        <p className="mt-3">
          I tillegg tilbyr vi 30 dagers åpent kjøp for ubrukte plagg med merkelapper, med samme vilkår for retur.
        </p>
      </section>
      <section>
        <h2>7. Brukte plagg (gjenbruk)</h2>
        <p className="mt-3">
          Brukte plagg selges med den standen som er oppgitt på produktsiden (Som ny, Svært god stand, God stand eller
          Akseptabel stand), sammen med eventuelle merknader. Normal slitasje som er beskrevet, regnes ikke som en mangel.
          Angrerett og reklamasjonsrett gjelder også for brukte plagg.
        </p>
      </section>
      <section>
        <h2>8. Reklamasjon</h2>
        <p className="mt-3">
          Hvis varen har en mangel, må du gi oss beskjed innen rimelig tid etter at du oppdaget den. Fristen er to år
          etter at du mottok varen, eller fem år for varer som er ment å vare vesentlig lenger. Du kan kreve retting,
          omlevering, prisavslag eller heving, i tråd med forbrukerkjøpsloven.
        </p>
      </section>
      <section>
        <h2>9. Personopplysninger</h2>
        <p className="mt-3">
          Vi behandler personopplysninger i tråd med personvernerklæringen vår, som du finner på{" "}
          <a href="/personvern" className="underline underline-offset-4">/personvern</a>.
        </p>
      </section>
      <section>
        <h2>10. Konfliktløsning</h2>
        <p className="mt-3">
          Klager rettes først til oss. Finner vi ikke en løsning, kan du kontakte Forbrukerrådet for mekling, og
          Forbrukerklageutvalget kan behandle saken. Du kan også bruke EUs klageportal for netthandel.
        </p>
      </section>
    </LegalPage>
  );
}
