import "server-only";
import type { Order, OrderItem, Shipment } from "@prisma/client";
import { COMPANY } from "./company";
import { siteUrl } from "./config";
import { conditionInfo } from "./catalog";
import { formatOre } from "./utils";

/**
 * Transactional e-mail through Resend (https://resend.com).
 * Active only when RESEND_API_KEY and EMAIL_FROM are set; otherwise the
 * message is skipped and logged, so nothing breaks before configuration.
 */
export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

async function send(to: string, subject: string, html: string) {
  if (!isEmailConfigured()) {
    console.info(`[email] Ikke konfigurert – hoppet over «${subject}» til ${to.replace(/(.).+@/, "$1***@")}`);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, html, reply_to: COMPANY.email }),
  });
  if (!res.ok) {
    console.error("[email] Resend feilet", res.status, (await res.text()).slice(0, 200));
    return false;
  }
  return true;
}

const escape = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, body: string) {
  return `<!doctype html><html lang="nb"><body style="margin:0;background:#faf8f5;font-family:Helvetica,Arial,sans-serif;color:#0c0a09">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff">
<tr><td style="background:#0c0a09;padding:28px;text-align:center;color:#ffffff;font-family:Georgia,serif;letter-spacing:8px;font-size:22px">LUXURY<div style="color:#c9a24b;font-size:10px;letter-spacing:6px;margin-top:6px">FASHION</div></td></tr>
<tr><td style="padding:32px 28px"><h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 16px">${title}</h1>${body}</td></tr>
<tr><td style="padding:20px 28px;border-top:1px solid #e7e2da;font-size:12px;color:#78716c">${escape(COMPANY.legalName || COMPANY.name)}${COMPANY.orgNumber ? ` · Org.nr. ${escape(COMPANY.orgNumber)}` : ""}<br>${escape(COMPANY.email)}</td></tr>
</table></td></tr></table></body></html>`;
}

function itemsTable(order: Order & { items: OrderItem[] }) {
  const rows = order.items
    .map((i) => {
      const cond = conditionInfo(i.condition);
      return `<tr><td style="padding:8px 0;font-size:14px">${i.quantity} × ${escape(i.name)}<br><span style="color:#78716c;font-size:12px">${escape(i.color)} · Str. ${escape(i.size)}${cond ? ` · Brukt, ${cond.label.toLowerCase()}` : ""}</span></td><td align="right" style="font-size:14px">${formatOre(i.unitPriceOre * i.quantity)}</td></tr>`;
    })
    .join("");
  return `<table width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e7e2da;margin-top:16px">${rows}
<tr><td style="padding:8px 0;border-top:1px solid #e7e2da;font-size:14px;color:#78716c">Frakt</td><td align="right" style="border-top:1px solid #e7e2da;font-size:14px">${order.shippingOre === 0 ? "Gratis" : formatOre(order.shippingOre)}</td></tr>
<tr><td style="padding:8px 0;font-size:16px"><strong>Totalt (inkl. mva.)</strong></td><td align="right" style="font-size:16px"><strong>${formatOre(order.totalOre)}</strong></td></tr></table>`;
}

function deliveryBlock(order: Order) {
  const service = order.shippingServiceName ? `<strong>Levering</strong><br>${escape(order.shippingServiceName)}` : "";
  const point = order.pickupPointName
    ? `<br><br><strong>Hentested</strong><br>${escape(order.pickupPointName)}${order.pickupPointAddress ? `<br>${escape(order.pickupPointAddress)}` : ""}`
    : "";
  return service || point ? `<p style="font-size:14px;line-height:1.6">${service}${point}</p>` : "";
}

function orderLink(order: Order) {
  return `${siteUrl()}/ordre/${order.id}?t=${order.accessToken ?? ""}`;
}

export async function sendOrderConfirmation(order: Order & { items: OrderItem[] }, paid: boolean) {
  const intro = paid
    ? order.paymentStatus === "AUTHORIZED"
      ? "Takk for handelen! Betalingen er godkjent. Beløpet er reservert og trekkes først når pakken sendes."
      : "Takk for handelen! Vi har mottatt betalingen din og gjør pakken klar."
    : "Takk for bestillingen! Nettbetaling er ikke aktivert ennå, så ingen beløp er trukket. Vi tar kontakt for å fullføre betalingen.";
  const html = layout(
    "Ordrebekreftelse",
    `<p style="font-size:14px;line-height:1.6">Hei ${escape(order.customerName.split(" ")[0])},</p>
<p style="font-size:14px;line-height:1.6">${intro}</p>
<p style="font-size:14px">Ordrenummer: <strong>${order.number}</strong></p>
${itemsTable(order)}
<p style="font-size:14px;line-height:1.6;margin-top:20px"><strong>Leveres til</strong><br>${escape(order.customerName)}<br>${escape(order.addressLine1)}${order.addressLine2 ? `<br>${escape(order.addressLine2)}` : ""}<br>${escape(order.postalCode)} ${escape(order.city)}</p>
${deliveryBlock(order)}
<p style="margin-top:24px"><a href="${orderLink(order)}" style="background:#0c0a09;color:#ffffff;padding:14px 24px;text-decoration:none;font-size:12px;letter-spacing:3px">SE ORDREN</a></p>
<p style="font-size:12px;color:#78716c;margin-top:24px">Du har 14 dagers angrerett fra du mottar varene. Se kjøpsvilkårene på ${siteUrl()}/vilkar.</p>`,
  );
  const ok = await send(order.email, `Ordrebekreftelse ${order.number} – LUXURY FASHION`, html);

  const notify = process.env.ORDER_NOTIFICATION_EMAIL;
  if (notify) {
    await send(
      notify,
      `Ny ordre ${order.number} (${paid ? "betalt" : "ikke betalt"}) – ${formatOre(order.totalOre)}`,
      layout(`Ny ordre ${order.number}`, `<p style="font-size:14px">${escape(order.customerName)} · ${escape(order.email)}</p>${itemsTable(order)}<p><a href="${siteUrl()}/admin/ordrer/${order.id}">Åpne i admin</a></p>`),
    );
  }
  return ok;
}

export async function sendShippedEmail(
  order: Order,
  shipment?: Pick<Shipment, "carrier" | "trackingNumber" | "trackingUrl"> | null,
) {
  const trackingNumber = shipment?.trackingNumber ?? order.trackingNumber;
  // Tracking links only from the carrier's API (Bring returns one when
  // booking). Orders sent with Posten/Bring by hand use Posten's tracking page.
  const postenManual = !shipment && (!order.shippingCarrier || ["bring", "fixed"].includes(order.shippingCarrier));
  const trackingUrl =
    shipment?.trackingUrl ??
    (trackingNumber && postenManual ? `https://sporing.posten.no/sporing/${encodeURIComponent(trackingNumber)}` : null);
  const tracking = trackingNumber
    ? `<p style="font-size:14px">Sporingsnummer: ${
        trackingUrl ? `<a href="${escape(trackingUrl)}">${escape(trackingNumber)}</a>` : `<strong>${escape(trackingNumber)}</strong>`
      }</p>`
    : "";
  const service = order.shippingServiceName ?? "Posten/Bring";
  const pickup = order.pickupPointName
    ? `<p style="font-size:14px;line-height:1.6">Du får beskjed fra transportøren når pakken kan hentes på<br><strong>${escape(order.pickupPointName)}</strong>${order.pickupPointAddress ? `<br>${escape(order.pickupPointAddress)}` : ""}</p>`
    : "";
  return send(
    order.email,
    `Ordren din ${order.number} er sendt`,
    layout(
      "Pakken er på vei",
      `<p style="font-size:14px;line-height:1.6">Hei ${escape(order.customerName.split(" ")[0])}, ordren din <strong>${order.number}</strong> er sendt med ${escape(service)}.</p>${tracking}${pickup}<p style="margin-top:24px"><a href="${orderLink(order)}" style="background:#0c0a09;color:#ffffff;padding:14px 24px;text-decoration:none;font-size:12px;letter-spacing:3px">FØLG PAKKEN</a></p>`,
    ),
  );
}
