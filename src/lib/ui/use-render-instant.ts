"use client";

import { useHydrated } from "./use-hydrated";

// UX1-20 from /field (ci 48045319881): text derived from "now" during render (the running minutes of a visit) must be
// the same in the server HTML and in React's hydration pass, or React discards the server HTML and renders the whole
// root again on the client (every shell node replaced once). The server passes the instant it rendered at; until
// hydration the component uses that instant. After hydration it returns `undefined`, and the caller keeps its old path
// (the device clock read by the helper's own default, as before this fix). Display only: no command, rule or stored
// time reads this value.

/** The server's instant while not hydrated; `undefined` (= the caller's own clock, as before) once hydrated. Pure. */
export function renderInstant(hydrated: boolean, renderedAt: number | undefined): number | undefined {
  if (hydrated || renderedAt === undefined || !Number.isFinite(renderedAt)) return undefined;
  return renderedAt;
}

export function useRenderInstant(renderedAt: number | undefined): number | undefined {
  return renderInstant(useHydrated(), renderedAt);
}
