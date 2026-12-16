"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { StaleViewContext, StaleViewLine } from "@/components/layout/stale-view-line";
import { savedStepReload } from "@/features/field/saved-step-reload";
import { UNSENT_HELD_TEXT, unsentText } from "@/features/field/unsent-text";

/** A reload that is still not back after this time no longer holds «Erneut laden» back (a screen timing; the server's own limit is 8 s per read). */
const RELOAD_STUCK_AFTER_MS = 30_000;

// TEAM-HYDRATE H4: a load of /field threw, for example `57014` while a field write re-renders the page
// inside its own server-action response. Without this boundary Next.js replaced the whole screen with its default
// error page. Now the shell stays, the old cards are gone (never shown as open), and one line says whether a write of
// this tab was saved and offers «Erneut laden». The server already logged the failing read (for example
// `field.load_failed`); nothing new is logged here, and no error detail is shown.
//
// GUARD-NO-PILEUP, option A: after a saved step whose read failed, the page loads once by itself (`retry`: a refresh of
// the route that also resets this boundary). The rule is in `saved-step-reload.ts`; if that load fails too, the line
// stays with «Erneut laden».
//
// FIELD-TEXT-KEEP: this page holds what she typed and did not send (`unsent-text.ts`), in the memory of the tab. With
// such text «Erneut laden» uses `retry`, because a full document load would empty that memory; without it, the full load
// stays as before. While a reload runs, a tap starts no second one.
export default function FieldError({ retry }: { retry: () => void }) {
  const retryRef = useRef(retry);
  useEffect(() => {
    retryRef.current = retry;
  });
  const [reloading, startReload] = useTransition();
  const [stuck, setStuck] = useState(false);
  const saved = useSyncExternalStore(savedStepReload.subscribe, savedStepReload.isSaved, () => false);
  const holdsText = useSyncExternalStore(unsentText.subscribe, unsentText.anyHeld, () => false);
  const waiting = reloading && !stuck;

  // Before the first paint, so that the line does not change its words at once.
  useLayoutEffect(() => {
    const attempt = () => {
      if (savedStepReload.claim()) startReload(() => retryRef.current());
    };
    attempt();
    return savedStepReload.subscribe(attempt);
  }, []);
  useEffect(() => unsentText.hold(), []);
  useEffect(() => {
    if (!reloading) return;
    const timer = setTimeout(() => setStuck(true), RELOAD_STUCK_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setStuck(false);
    };
  }, [reloading]);

  const reload = useCallback(() => {
    if (waiting) return;
    if (unsentText.anyHeld()) startReload(() => retryRef.current());
    else window.location.reload();
  }, [waiting]);
  const view = useMemo(() => ({ saved, reloading, waiting, reload }), [saved, reloading, waiting, reload]);
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-4" data-testid="route-error">
      <StaleViewContext value={view}>
        <StaleViewLine />
      </StaleViewContext>
      {holdsText && (
        <p data-testid="unsent-held" className="rounded-lg border border-stone-300 bg-white p-3 text-sm font-semibold text-stone-900">
          {UNSENT_HELD_TEXT}
        </p>
      )}
    </div>
  );
}
