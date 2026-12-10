"use client";

import { useTransition } from "react";
import { toggleMessageHandled } from "@/app/actions/admin";

export function MessageToggle({ id, handled }: { id: string; handled: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => toggleMessageHandled(id))}
      className="border border-line px-3 py-1.5 text-xs hover:border-ink disabled:opacity-50"
    >
      {handled ? "Merk som ubehandlet" : "Merk som behandlet"}
    </button>
  );
}
