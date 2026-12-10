"use client";

import Link from "next/link";
import { Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { deleteProduct, toggleProductActive } from "@/app/actions/admin";

export function ProductRowActions({ id, name, active }: { id: string; name: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className={`flex items-center justify-end gap-1 ${pending ? "opacity-50" : ""}`}>
      <Link href={`/admin/produkter/${id}`} className="p-2 hover:text-gold" aria-label={`Rediger ${name}`} title="Rediger">
        <Pencil className="size-4" />
      </Link>
      <button
        type="button"
        onClick={() => start(() => toggleProductActive(id))}
        className="p-2 hover:text-gold"
        aria-label={active ? `Skjul ${name}` : `Publiser ${name}`}
        title={active ? "Skjul i butikken" : "Publiser"}
      >
        {active ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
      <button
        type="button"
        onClick={() => {
          if (confirm(`Slette «${name}» permanent? Eksisterende ordrer beholdes.`)) start(() => deleteProduct(id));
        }}
        className="p-2 hover:text-danger"
        aria-label={`Slett ${name}`}
        title="Slett"
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}
