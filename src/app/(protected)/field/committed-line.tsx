"use client";

import { useEffect, useRef } from "react";
import { RELOAD_PAGE_LABEL } from "@/features/field/action-failure";
import { committedAdvance, committedDelay, committedShown, committedText, type FieldCommitted } from "@/features/field/committed-guard";

/**
 * FIELD-57014a-F1: runs the card guard's timers. Only while the card still shows the stored state of the tap; once the
 * key differs, no timer runs and nothing is shown. `refresh` is called at most once per committed step.
 */
export function useCommittedGuard(
  committed: FieldCommitted | null,
  setCommitted: (next: FieldCommitted | null) => void,
  currentKey: string,
  refresh: () => void,
): FieldCommitted | null {
  const shown = committedShown(committed, currentKey);
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });
  useEffect(() => {
    if (!shown) return;
    const delay = committedDelay(shown);
    if (delay === null) return;
    const timer = setTimeout(() => {
      const step = committedAdvance(shown);
      if (step.refresh) refreshRef.current();
      setCommitted(step.next);
    }, delay);
    return () => clearTimeout(timer);
  }, [shown, setCommitted]);
  return shown;
}

/** The visible line of the guard (status role: it reports, it does not interrupt). */
export default function CommittedLine({
  committed,
  className = "",
  testId = "step-committed",
}: {
  committed: FieldCommitted | null;
  className?: string;
  /** F1-CORR: the row guard has its own test id, so card and row locators never match each other. */
  testId?: string;
}) {
  if (!committed) return null;
  const stale = committed.phase === "stale";
  return (
    <div
      role="status"
      data-testid={testId}
      data-step={committed.kind}
      data-phase={committed.phase}
      className={`grid gap-2 rounded-lg border border-stone-300 bg-stone-50 p-2 text-sm font-semibold text-stone-900 ${className}`}
    >
      <p>{committedText(committed)}</p>
      {stale && (
        <button
          type="button"
          data-testid={`${testId}-reload`}
          onClick={() => window.location.reload()}
          className="min-h-11 rounded-lg border border-stone-400 bg-white font-semibold"
        >
          {RELOAD_PAGE_LABEL}
        </button>
      )}
    </div>
  );
}
