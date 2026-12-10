import { trackingEvents } from "@/lib/carriers";

/**
 * Tracking events read from the carrier's API (PostNord, Helthjem). Bring
 * provides a tracking page link instead. Shows nothing if the API fails.
 */
export async function TrackingTimeline({ carrier, trackingNumber }: { carrier: string; trackingNumber: string }) {
  const events = await trackingEvents(carrier, trackingNumber).catch((error) => {
    console.warn("[tracking]", error);
    return [];
  });
  if (events.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="text-xs tracking-[0.12em] text-stone uppercase">Sporing</h3>
      <ol className="mt-3 space-y-3 border-l border-line pl-4 text-sm">
        {events.map((e, i) => (
          <li key={`${e.time ?? ""}-${i}`} className="relative">
            <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-gold" />
            <p>{e.description}</p>
            <p className="text-xs text-muted">
              {e.time && new Date(e.time).toLocaleString("nb-NO", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Oslo" })}
              {e.location && ` · ${e.location}`}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
