"use client";

import { useEffect, useRef, type RefObject } from "react";
import { RELOAD_PAGE_LABEL } from "@/features/field/action-failure";
import { committedAdvance, committedDelay, committedShown, committedText, type FieldCommitted } from "@/features/field/committed-guard";
import { focusInView } from "@/lib/ui/focus-target";
import { usePageRead, useReloadPage } from "@/lib/ui/page-read";

/**
 * FIELD-57014a-F1: runs the card guard's timers. Only while the card still shows the stored state of the tap; once the
 * key differs, no timer runs and nothing is shown. `refresh` is called at most once per committed step.
 *
 * GUARD-NO-PILEUP: where the page knows its running reads (`PageReadProvider`), the reload is asked from the page, which
 * starts it only when no read is running and the card still shows the old state. Phases and texts keep their times.
 */
export function useCommittedGuard(
  committed: FieldCommitted | null,
  setCommitted: (next: FieldCommitted | null) => void,
  currentKey: string,
  refresh: () => void,
): FieldCommitted | null {
  const shown = committedShown(committed, currentKey);
  const page = usePageRead();
  const refreshRef = useRef(refresh);
  const shownRef = useRef(shown);
  useEffect(() => {
    refreshRef.current = refresh;
    shownRef.current = shown;
  });
  // A card that left the page asks for nothing any more.
  useEffect(() => () => {
    shownRef.current = null;
  }, []);
  useEffect(() => {
    if (!shown) return;
    const delay = committedDelay(shown);
    if (delay === null) return;
    const since = page?.started() ?? 0;
    const timer = setTimeout(() => {
      const step = committedAdvance(shown);
      if (step.refresh) {
        if (page) page.request({ since, wanted: () => shownRef.current !== null, reload: () => refreshRef.current() });
        else refreshRef.current();
      }
      setCommitted(step.next);
    }, delay);
    return () => clearTimeout(timer);
  }, [shown, setCommitted, page]);
  return shown;
}

/**
 * FIELD-57014a-F1-FOCUS (UXR-421): moves focus to the card heading when the guard first replaces the tapped button.
 * Only on the transition «no guard» → «guard», and only where focus was on <body> (the tapped button left the DOM) or
 * inside this card's <article>; focus put elsewhere by the person is never taken. Never moves focus into the live region.
 * F1-FOCUS-ROW (UXR-430): the heading is scrolled into view (`nearest`) only when it lies outside the viewport.
 */
export function useCommittedFocus(
  shown: FieldCommitted | null,
  articleRef: RefObject<HTMLElement | null>,
  headingRef: RefObject<HTMLElement | null>,
): void {
  const wasShown = useRef(false);
  useEffect(() => {
    const now = shown !== null;
    const first = now && !wasShown.current;
    wasShown.current = now;
    if (!first) return;
    const active = document.activeElement;
    const inCard = active !== null && articleRef.current !== null && articleRef.current.contains(active);
    if (active === null || active === document.body || inCard) focusInView(headingRef.current);
  }, [shown, articleRef, headingRef]);
}

/**
 * The guard's visible line (status role: it reports, it does not interrupt).
 *
 * FIELD-57014a-F1-FOCUS (UXR-421), card guard only (`mountedRegion`): the `role="status"` region is always mounted
 * (empty, no classes, so no layout change), so that the guard text appearing in it is announced; the visible line
 * inside it carries the classes and the margin and has no role of its own (no nested status). Without `mountedRegion`
 * the line itself carries the role and is mounted with its text.
 *
 * F1-FOCUS-ROW (UXR-423): the time-line row passes `mountedRegion` while its correction form is open or its guard shows,
 * so the row region (`correction-committed-region`) is mounted before the submitting tap; one region per open row, not
 * on every row.
 */
export default function CommittedLine({
  committed,
  className = "",
  testId = "step-committed",
  mountedRegion = false,
}: {
  committed: FieldCommitted | null;
  className?: string;
  /** F1-CORR: the row guard has its own test id, so card and row locators never match each other. */
  testId?: string;
  /** F1-FOCUS: keep an empty `role="status"` region mounted before the act (test id `<testId>-region`). */
  mountedRegion?: boolean;
}) {
  const reloadPage = useReloadPage();
  const line = committed ? (
    <div
      role={mountedRegion ? undefined : "status"}
      data-testid={testId}
      data-step={committed.kind}
      data-phase={committed.phase}
      className={`grid gap-2 rounded-lg border border-stone-300 bg-stone-50 p-2 text-sm font-semibold text-stone-900 ${className}`}
    >
      <p>{committedText(committed)}</p>
      {committed.phase === "stale" && (
        <button
          type="button"
          data-testid={`${testId}-reload`}
          onClick={reloadPage}
          className="min-h-11 rounded-lg border border-stone-400 bg-white font-semibold"
        >
          {RELOAD_PAGE_LABEL}
        </button>
      )}
    </div>
  ) : null;
  if (!mountedRegion) return line;
  return (
    <div role="status" data-testid={`${testId}-region`}>
      {line}
    </div>
  );
}
