import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RecordedTimes from "@/app/(protected)/field/recorded-times";
import type { VisitEvent } from "@/features/field/time";
import { renderInstant } from "@/lib/ui/use-render-instant";

// UX1-20 from /field (ci 48045319881, e2e job 147405175567, `ux1.spec.ts:299`): `tab-more-button` found, then
// `boundingBox()` null. Cause: a running visit's «Erfasste Zeit» minutes were computed during render from the clock of
// whoever rendered. The server renders at T, the browser hydrates some hundred ms later; when a full minute since the
// visit's start falls in between, the client text differs from the server HTML («12 min» / «13 min»). React 19 then
// discards the server HTML and renders the whole root again on the client (no Suspense boundary above the page), so every
// node of the shell, the tab bar's «Mehr» among them, is replaced once. React's hydration pass uses the server snapshot
// of `useHydrated` (false), the same value `renderToString` uses, so rendering the markup at two clock times is the
// hydration check: the markup must not depend on when it is rendered, only on the instant the server rendered at.

const RENDERED_AT = Date.parse("2026-12-08T11:12:50.900Z");
// Care started 12 min 59.95 s before the server render: the server shows «12 min», 50 ms later it is 13 min.
const running: VisitEvent[] = [
  { type: "departed", at: new Date(RENDERED_AT - 20 * 60_000).toISOString() },
  { type: "started", at: new Date(RENDERED_AT - 12 * 60_000 - 59_950).toISOString() },
];

function markupAt(clock: number, renderedAt: number) {
  vi.setSystemTime(clock);
  return renderToString(createElement(RecordedTimes, { events: running, renderedAt }));
}

describe("UX1-20 /field: the recorded minutes of a running visit hydrate as the server rendered them", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("server render and hydration pass give the same markup although the clock crossed a minute in between", () => {
    const server = markupAt(RENDERED_AT, RENDERED_AT);
    const hydration = markupAt(RENDERED_AT + 300, RENDERED_AT);
    expect(server).toContain("12 min");
    expect(hydration).toBe(server);
  });

  it("the same holds for a device clock minutes ahead of the server (phone clock not synchronised)", () => {
    const server = markupAt(RENDERED_AT, RENDERED_AT);
    expect(markupAt(RENDERED_AT + 7 * 60_000, RENDERED_AT)).toBe(server);
  });

  it("a later server render (router.refresh, reload) shows the minutes of its own instant", () => {
    const later = RENDERED_AT + 5 * 60_000;
    expect(markupAt(later, later)).toContain("17 min");
  });

  it("a completed visit does not depend on any clock", () => {
    const done: VisitEvent[] = [...running, { type: "completed", at: new Date(RENDERED_AT - 60_000).toISOString() }];
    vi.setSystemTime(RENDERED_AT);
    const a = renderToString(createElement(RecordedTimes, { events: done, renderedAt: RENDERED_AT }));
    vi.setSystemTime(RENDERED_AT + 3_600_000);
    const b = renderToString(createElement(RecordedTimes, { events: done, renderedAt: RENDERED_AT + 3_600_000 }));
    expect(b).toBe(a);
    expect(a).toContain("11 min");
  });

  it("no events, no section", () => {
    expect(renderToString(createElement(RecordedTimes, { events: [], renderedAt: RENDERED_AT }))).toBe("");
  });
});

describe("renderInstant: server instant until hydration, device clock afterwards", () => {
  it("not hydrated (server render, hydration pass): the server's instant", () => {
    expect(renderInstant(false, 1_000)).toBe(1_000);
  });
  it("hydrated (every later client render, a form opened by a tap): undefined = the device clock, as before the fix", () => {
    expect(renderInstant(true, 1_000)).toBeUndefined();
  });
  it("no or no usable server instant: undefined = the device clock (old behaviour, never a crash)", () => {
    expect(renderInstant(false, undefined)).toBeUndefined();
    expect(renderInstant(false, Number.NaN)).toBeUndefined();
  });
});
