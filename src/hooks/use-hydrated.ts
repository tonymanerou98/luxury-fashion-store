"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True once the component runs in the browser (avoids hydration mismatches with persisted state). */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
