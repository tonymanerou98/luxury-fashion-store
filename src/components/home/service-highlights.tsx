import { CreditCard, Gift, RotateCcw, Truck } from "lucide-react";
import { Stagger, StaggerItem } from "@/components/ui/reveal";

const ITEMS = [
  { icon: Truck, title: "Fri frakt over kr 1 500", text: "Levering med Posten og Bring i hele Norge." },
  { icon: RotateCcw, title: "30 dagers retur", text: "Ombestemt deg? Returen er enkel." },
  { icon: CreditCard, title: "Trygg betaling", text: "Vipps, Visa og Mastercard via sikre løsninger." },
  { icon: Gift, title: "Elegant innpakning", text: "Hver ordre pakkes med omhu." },
];

export function ServiceHighlights() {
  return (
    <section className="border-t border-line bg-cream">
      <Stagger className="container-luxe grid grid-cols-2 gap-10 py-16 lg:grid-cols-4">
        {ITEMS.map(({ icon: Icon, title, text }) => (
          <StaggerItem key={title} className="text-center">
            <Icon className="mx-auto size-7 text-gold" strokeWidth={1} />
            <h3 className="mt-5 text-xs font-medium tracking-[0.18em] uppercase">{title}</h3>
            <p className="mt-2 text-sm text-muted">{text}</p>
          </StaggerItem>
        ))}
      </Stagger>
    </section>
  );
}
