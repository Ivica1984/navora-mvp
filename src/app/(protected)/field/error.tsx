"use client";

import { useEffect, useRef } from "react";
import { StaleViewLine } from "@/components/layout/stale-view-line";
import { savedStepReload } from "@/features/field/saved-step-reload";

// TEAM-HYDRATE H4: a load of /field threw, for example `57014` while a field write re-renders the page
// inside its own server-action response. Without this boundary Next.js replaced the whole screen with its default
// error page. Now the shell stays, the old cards are gone (never shown as open), and one line says whether a write of
// this tab was saved and offers «Erneut laden». The server already logged the failing read (for example
// `field.load_failed`); nothing new is logged here, and no error detail is shown.
//
// GUARD-NO-PILEUP, option A: after a saved step whose read failed, the page loads once by itself (`retry`: a refresh of
// the route that also resets this boundary). The rule is in `saved-step-reload.ts`; if that load fails too, the line
// stays with «Erneut laden».
export default function FieldError({ retry }: { retry: () => void }) {
  const retryRef = useRef(retry);
  useEffect(() => {
    retryRef.current = retry;
  });
  useEffect(() => {
    const attempt = () => {
      if (savedStepReload.claim()) retryRef.current();
    };
    attempt();
    return savedStepReload.subscribe(attempt);
  }, []);
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-4" data-testid="route-error">
      <StaleViewLine />
    </div>
  );
}
