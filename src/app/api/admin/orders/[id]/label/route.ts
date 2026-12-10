import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { shipmentLabel } from "@/lib/fulfilment";

/** Shipping label (PDF) for an order, for the logged-in admin only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Ikke autorisert" }, { status: 401 });
  const { id } = await params;
  try {
    const pdf = await shipmentLabel(id);
    if (!pdf) return NextResponse.json({ error: "Ingen etikett for denne ordren." }, { status: 404 });
    const order = await db.order.findUnique({ where: { id }, select: { number: true } });
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="etikett-${order?.number ?? id}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[label]", error);
    return NextResponse.json({ error: "Kunne ikke hente etiketten fra transportøren." }, { status: 502 });
  }
}
