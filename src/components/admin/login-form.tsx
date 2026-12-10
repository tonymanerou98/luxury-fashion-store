"use client";

import { preservedSubmit } from "@/hooks/use-preserved-form-action";
import { Loader2 } from "lucide-react";
import { useActionState } from "react";
import { login } from "@/app/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  return (
    <form onSubmit={preservedSubmit(action)} className="mt-8 space-y-4 bg-paper p-8">
      <label className="block">
        <span className="mb-2 block text-xs tracking-[0.12em] text-stone uppercase">E-post</span>
        <input name="email" type="email" autoComplete="username" required className="input-luxe" />
      </label>
      <label className="block">
        <span className="mb-2 block text-xs tracking-[0.12em] text-stone uppercase">Passord</span>
        <input name="password" type="password" autoComplete="current-password" required className="input-luxe" />
      </label>
      {state.error && <p className="text-sm text-danger" role="alert">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="flex h-12 w-full items-center justify-center gap-2 bg-ink text-xs tracking-[0.22em] text-paper uppercase transition-colors hover:bg-gold disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />} Logg inn
      </button>
    </form>
  );
}
