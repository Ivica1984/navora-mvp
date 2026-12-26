"use client";

import { StaleViewLine } from "@/components/layout/stale-view-line";

// SIGNED-OUT-SAID (ADR-278, review F1 of 2026-12-18 21:13): a page under the protected layout threw and has no error
// page of its own (/field and /team have theirs). The commonest case now: the sign-in service did not answer, so the
// page's requireUser() refused to read (fail closed). Without this boundary Next.js replaced the whole screen, shell and
// all. Now the shell stays (this boundary does not catch the protected layout itself), nothing of the old page is shown,
// and one line offers «Erneut laden». No error detail is shown; the server already logged it (`auth.unavailable`).
export default function ProtectedError() {
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-4" data-testid="route-error">
      <StaleViewLine />
    </div>
  );
}
