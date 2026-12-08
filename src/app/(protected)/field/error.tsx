"use client";

import { StaleViewLine } from "@/components/layout/stale-view-line";

// TEAM-HYDRATE H4: a load of /field threw, for example `57014` while a field write re-renders the page
// inside its own server-action response. Without this boundary Next.js replaced the whole screen with its default
// error page. Now the shell stays, the old cards are gone (never shown as open), and one line says whether a write of
// this tab was saved and offers «Erneut laden». The server already logged the failing read (for example
// `field.load_failed`); nothing new is logged here, and no error detail is shown.
export default function FieldError() {
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-4" data-testid="route-error">
      <StaleViewLine />
    </div>
  );
}
