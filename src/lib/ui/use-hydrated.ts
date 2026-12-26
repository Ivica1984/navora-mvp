"use client";

import { useSyncExternalStore } from "react";

// TEAM-1-F3 (PO decision #2269 7479443051, product rule: a write tap on /team or /field is never lost silently).
// A tap on a server-rendered button before React has hydrated it runs no handler and is never replayed (measured in
// probe #2269: document still `loading`, no React props on the button, no POST within 60 s). Write buttons therefore
// render `disabled` until this hook reports `true`.
//
// How: the server snapshot is `false` (server HTML and the hydration pass render the button disabled, so hydration
// matches), the client snapshot is `true`. After hydration React compares the snapshots and re-renders once with
// `true`. A component mounted later on the client (a form opened by a tap) reads `true` at once, so nothing changes
// after hydration (F3-4). The store never changes, so the subscription is a no-op.
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
}
