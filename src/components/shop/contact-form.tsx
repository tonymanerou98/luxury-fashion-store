"use client";

import { preservedSubmit } from "@/hooks/use-preserved-form-action";
import { motion } from "motion/react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useActionState } from "react";
import { sendContactMessage, type ContactState } from "@/app/actions/contact";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SUBJECTS = ["Spørsmål om en ordre", "Retur og bytte", "Størrelse og passform", "Annet"];

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactMessage, { ok: false });

  if (state.ok) {
    return (
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-cream p-10 text-center">
        <CheckCircle2 className="mx-auto size-10 text-gold" strokeWidth={1} />
        <p className="heading-serif mt-4 text-3xl">Takk for meldingen</p>
        <p className="mt-3 text-sm text-stone">Vi svarer deg innen én virkedag.</p>
      </motion.div>
    );
  }

  const err = state.fieldErrors ?? {};
  const label = "mb-2 block text-xs tracking-[0.12em] text-stone uppercase";
  return (
    <form onSubmit={preservedSubmit(action)} className="grid gap-5 sm:grid-cols-2" noValidate>
      <label className="block">
        <span className={label}>Navn</span>
        <input name="name" autoComplete="name" className={cn("input-luxe", err.name && "border-danger")} />
        {err.name && <span className="mt-1 block text-xs text-danger">{err.name}</span>}
      </label>
      <label className="block">
        <span className={label}>E-post</span>
        <input name="email" type="email" autoComplete="email" className={cn("input-luxe", err.email && "border-danger")} />
        {err.email && <span className="mt-1 block text-xs text-danger">{err.email}</span>}
      </label>
      <label className="block sm:col-span-2">
        <span className={label}>Emne</span>
        <select name="subject" defaultValue={SUBJECTS[0]} className="input-luxe">
          {SUBJECTS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="block sm:col-span-2">
        <span className={label}>Melding</span>
        <textarea name="message" rows={6} className={cn("input-luxe resize-none", err.message && "border-danger")} />
        {err.message && <span className="mt-1 block text-xs text-danger">{err.message}</span>}
      </label>
      {state.error && <p className="text-sm text-danger sm:col-span-2" role="alert">{state.error}</p>}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending} size="lg">
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          Send melding
        </Button>
      </div>
    </form>
  );
}
