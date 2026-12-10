import { db } from "@/lib/db";
import { MessageToggle } from "@/components/admin/message-toggle";
import { cn, formatDate } from "@/lib/utils";

export default async function MessagesPage() {
  const messages = await db.contactMessage.findMany({ orderBy: [{ handled: "asc" }, { createdAt: "desc" }], take: 200 });
  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <p className="eyebrow text-gold">Kundeservice</p>
        <h1 className="heading-serif mt-2 text-4xl">Meldinger</h1>
      </div>
      {messages.length === 0 && <p className="text-sm text-muted">Ingen meldinger ennå.</p>}
      <ul className="space-y-4">
        {messages.map((m) => (
          <li key={m.id} className={cn("border border-line bg-paper p-6", m.handled && "opacity-60")}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">{m.subject}</p>
                <p className="text-xs text-muted">
                  {m.name} · <a href={`mailto:${m.email}`} className="hover:text-gold">{m.email}</a> · {formatDate(m.createdAt)}
                </p>
              </div>
              <MessageToggle id={m.id} handled={m.handled} />
            </div>
            <p className="mt-4 text-sm whitespace-pre-line">{m.message}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
