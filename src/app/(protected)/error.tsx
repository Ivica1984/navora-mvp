"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { StaleViewContext, StaleViewLine } from "@/components/layout/stale-view-line";
import { useRecentCommittedWrite } from "@/lib/ui/committed-write";
import { UNSENT_HELD_TEXT, unsentFieldText, unsentText, type LostText } from "@/features/field/unsent-text";
import { signedOutUnsentLine } from "@/features/auth/signed-out-words";

const NONE: readonly LostText[] = [];

// SIGNED-OUT-SAID (ADR-278, review F1 of 2026-12-18 21:13): a page under the protected layout threw and has no error
// page of its own (/field and /team have theirs). The commonest case now: the sign-in service did not answer, so the
// page's requireUser() refused to read (fail closed). Without this boundary Next.js replaced the whole screen, shell and
// all. Now the shell stays (this boundary does not catch the protected layout itself), nothing of the old page is shown,
// and one line offers «Erneut laden». No error detail is shown; the server already logged it (`auth.unavailable`).
//
// UXR-495 (TEAM-FOLLOWUPS): while this tab holds text she typed on /field and did not send (`unsent-text.ts`, memory of
// the tab), the page names each field and its visit time next to «Erneut laden» (never her text), says that a closed
// tab or a browser reload deletes it, and «Erneut laden» then reloads the route only (`retry`), as /field's own error
// page does (FIELD-TEXT-KEEP), so her text is not lost by the tap. Without held text: the full load as before.
export default function ProtectedError({ retry }: { retry?: () => void }) {
  const open = useSyncExternalStore(unsentText.subscribe, unsentText.openFields, () => NONE);
  const recent = useRecentCommittedWrite(); // unchanged meaning of the line («saved» after a recent write of this tab)
  const holds = open.length > 0;
  const reload = useCallback(() => {
    if (holds && retry) retry();
    else window.location.reload();
  }, [holds, retry]);
  const view = useMemo(() => ({ saved: recent, reloading: false, waiting: false, reload }), [recent, reload]);
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-4" data-testid="route-error">
      <StaleViewContext value={view}>
        <StaleViewLine />
      </StaleViewContext>
      {holds && (
        <div data-testid="unsent-held" className="grid gap-1 rounded-lg border border-stone-300 bg-white p-3 text-sm text-stone-900">
          {open.map((item, index) => (
            <p key={index} className="m-0 font-semibold">{signedOutUnsentLine(unsentFieldText(item), item.state)}</p>
          ))}
          <p className="m-0">{UNSENT_HELD_TEXT}</p>
        </div>
      )}
    </div>
  );
}
