"use client";

import { startTransition, useActionState } from "react";
import { FileDown, Loader2, PackageCheck, Truck, XCircle } from "lucide-react";
import { preservedSubmit } from "@/hooks/use-preserved-form-action";
import {
  bookShipmentAction,
  cancelShipmentAction,
  shipOrderAction,
  type FormState,
} from "@/app/actions/admin";
import { Button } from "@/components/ui/button";

interface Props {
  orderId: string;
  orderStatus: string;
  paymentStatus: string;
  carrierName: string | null;
  canBook: boolean;
  bookingBlockedReason: string | null;
  defaults: { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number };
  shipment: {
    status: string;
    testMode: boolean;
    shipmentNumber: string | null;
    trackingNumber: string | null;
    trackingUrl: string | null;
    lastError: string | null;
  } | null;
}

function Message({ state }: { state: FormState }) {
  if (state.error) return <p className="text-sm text-danger" role="alert">{state.error}</p>;
  if (state.success) return <p className="text-sm text-success" role="status">{state.success}</p>;
  return null;
}

function NumberField({ label, name, value, unit }: { label: string; name: string; value: number; unit: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] tracking-[0.12em] text-stone uppercase">{label}</span>
      <span className="flex items-center gap-2">
        <input name={name} type="number" min={1} required defaultValue={value} className="input-luxe" />
        <span className="text-xs text-muted">{unit}</span>
      </span>
    </label>
  );
}

export function ShipmentPanel(props: Props) {
  const { orderId, shipment } = props;
  const [bookState, book, booking] = useActionState<FormState, FormData>(bookShipmentAction.bind(null, orderId), {});
  const [cancelState, cancel, cancelling] = useActionState<FormState>(cancelShipmentAction.bind(null, orderId), {});
  const [shipState, ship, shipping] = useActionState<FormState>(shipOrderAction.bind(null, orderId), {});

  const booked = shipment?.status === "BOOKED";
  const shipped = props.orderStatus === "SHIPPED" || props.orderStatus === "DELIVERED";
  const closed = props.orderStatus === "CANCELLED" || props.orderStatus === "REFUNDED";
  const canShip = ["PAID", "PROCESSING"].includes(props.orderStatus);

  return (
    <div className="space-y-5 text-sm">
      <p className="text-muted">
        Transportør: <span className="text-ink">{props.carrierName ?? "Ikke valgt"}</span>
      </p>

      {/* Results stay visible even when the form that sent them is replaced. */}
      <Message state={bookState} />

      {booked && shipment && (
        <div className="space-y-2 bg-cream p-4">
          {shipment.testMode && (
            <p className="text-xs font-medium text-gold">TESTBESTILLING – ingen ekte pakke, ingen faktura.</p>
          )}
          {shipment.shipmentNumber && (
            <p className="text-xs text-muted">
              Sendingsnr.: <span className="font-mono text-ink">{shipment.shipmentNumber}</span>
            </p>
          )}
          {shipment.trackingNumber && (
            <p className="text-xs text-muted">
              Sporingsnr.:{" "}
              {shipment.trackingUrl ? (
                <a href={shipment.trackingUrl} target="_blank" rel="noopener noreferrer" className="font-mono text-ink underline">
                  {shipment.trackingNumber}
                </a>
              ) : (
                <span className="font-mono text-ink">{shipment.trackingNumber}</span>
              )}
            </p>
          )}
          <a
            href={`/api/admin/orders/${orderId}/label`}
            target="_blank"
            rel="noopener"
            className="mt-2 inline-flex items-center gap-2 text-xs underline underline-offset-4 hover:text-gold"
          >
            <FileDown className="size-4" /> Last ned etikett (PDF)
          </a>
        </div>
      )}

      {!booked && !shipped && !closed && (
        props.canBook ? (
          <form onSubmit={preservedSubmit(book)} className="space-y-3">
            {shipment?.status === "FAILED" && shipment.lastError && (
              <p className="text-xs text-danger">Forrige forsøk feilet: {shipment.lastError}</p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Vekt" name="weightGrams" value={props.defaults.weightGrams} unit="g" />
              <NumberField label="Lengde" name="lengthCm" value={props.defaults.lengthCm} unit="cm" />
              <NumberField label="Bredde" name="widthCm" value={props.defaults.widthCm} unit="cm" />
              <NumberField label="Høyde" name="heightCm" value={props.defaults.heightCm} unit="cm" />
            </div>
            <p className="text-xs text-muted">
              Vei pakken og juster målene. Bestillingen registreres hos transportøren og faktureres etter avtalen din.
            </p>
            <Button type="submit" size="sm" disabled={booking}>
              {booking ? <Loader2 className="size-4 animate-spin" /> : <Truck className="size-4" />} Bestill frakt og lag etikett
            </Button>
          </form>
        ) : (
          props.bookingBlockedReason && <p className="text-xs text-muted">{props.bookingBlockedReason}</p>
        )
      )}

      {canShip && (
        <form onSubmit={(e) => { e.preventDefault(); startTransition(() => ship()); }} className="space-y-2 border-t border-line pt-4">
          <p className="text-xs text-muted">
            {props.paymentStatus === "AUTHORIZED"
              ? "Når pakken er levert til transportøren: det reserverte beløpet trekkes, og kunden får e-post med sporing."
              : "Kunden får e-post med sporing."}
          </p>
          <Button type="submit" size="sm" variant={booked ? "primary" : "outline"} disabled={shipping}>
            {shipping ? <Loader2 className="size-4 animate-spin" /> : <PackageCheck className="size-4" />} Merk som sendt
          </Button>
        </form>
      )}
      <Message state={shipState} />

      {booked && !shipped && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (confirm("Kansellere fraktbestillingen?")) startTransition(() => cancel());
          }}
        >
          <button
            type="submit"
            disabled={cancelling}
            className="inline-flex items-center gap-2 text-xs text-muted underline underline-offset-4 hover:text-danger"
          >
            <XCircle className="size-3.5" /> Kanseller fraktbestilling
          </button>
        </form>
      )}
      <Message state={cancelState} />
    </div>
  );
}
