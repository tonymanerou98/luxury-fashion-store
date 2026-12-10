"use client";

import { preservedSubmit } from "@/hooks/use-preserved-form-action";
import { Loader2 } from "lucide-react";
import { useActionState } from "react";
import { updateOrder, type FormState } from "@/app/actions/admin";
import { ORDER_STATUSES } from "@/lib/order-status";
import { Button } from "@/components/ui/button";

export function OrderStatusForm({
  orderId,
  status,
  trackingNumber,
  provider,
}: {
  orderId: string;
  status: string;
  trackingNumber: string | null;
  provider: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateOrder.bind(null, orderId), {});
  return (
    <form onSubmit={preservedSubmit(action)} className="space-y-4">
      <label className="block">
        <span className="mb-2 block text-xs tracking-[0.12em] text-stone uppercase">Status</span>
        <select name="status" defaultValue={status} className="input-luxe">
          {Object.entries(ORDER_STATUSES).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-2 block text-xs tracking-[0.12em] text-stone uppercase">Sporingsnummer (ved manuell forsendelse)</span>
        <input name="trackingNumber" defaultValue={trackingNumber ?? ""} className="input-luxe" />
      </label>
      {(provider === "vipps" || provider === "stripe") && (
        <p className="text-xs text-muted">
          Reservert beløp trekkes når status settes til «Sendt». «Kansellert» frigir en reservasjon; «Refundert»
          tilbakebetaler et trukket beløp.
        </p>
      )}
      {state.error && <p className="text-sm text-danger" role="alert">{state.error}</p>}
      {state.success && <p className="text-sm text-success" role="status">{state.success}</p>}
      <Button type="submit" size="sm" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" />} Oppdater ordre
      </Button>
    </form>
  );
}
