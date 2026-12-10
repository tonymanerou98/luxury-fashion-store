"use client";

import { useHydrated } from "@/hooks/use-hydrated";

export function CurrentYear() {
  const hydrated = useHydrated();
  return <>{hydrated ? new Date().getFullYear() : 2026}</>;
}
