"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { usePageRead } from "@/lib/ui/page-read";
import {
  VISIT_ALERTS_RELOAD_LABEL,
  VISIT_ALERTS_UNAVAILABLE_MISSING,
  VISIT_ALERTS_UNAVAILABLE_NEXT,
  VISIT_ALERTS_UNAVAILABLE_NOTICE,
} from "@/features/team/aux-list";

// PERF1 (CGR-272): one visible block in place of the visit hint list while it cannot be loaded; sits where the list
// would be and above the visit cards. The text is a `role="status"` line (announced once, never steals focus); the
// «Erneut laden» control sits outside the live region (UXR-276). It re-reads the page on the server (router.refresh), so
// the day view, its scroll position and any open form stay; the notice disappears only when the list loads again.
// Wording and placement are for the `uxa` gate; `cra` checks the content (CGR-277).
// UXR-486 (FIELD-DEGRADE-1-F1, ADR-279): on /field the same line and button behaviour as the box of FIELD-DEGRADE-1b:
// `onTap` is told of her tap, `line` («Um hh:mm erneut versucht: …») stands in the live region after a failed second try,
// and while it reads the button stays focusable (aria-disabled, not disabled), so the focus does not fall to the page.
export default function HintsUnavailableNotice({ onTap, line }: { onTap?: () => void; line?: string | null } = {}) {
  const router = useRouter();
  const page = usePageRead(); // FIELD-NO-NET: on /field only once Yunelora answers
  const [pending, startTransition] = useTransition();
  return (
    <div data-testid="visit-alerts-unavailable" data-tone="warning"
      className="mb-4 rounded-xl border border-amber-600 bg-amber-50 p-3 text-sm text-amber-900">
      <p role="status">
        <strong className="font-semibold">{VISIT_ALERTS_UNAVAILABLE_NOTICE}</strong>{" "}
        {VISIT_ALERTS_UNAVAILABLE_MISSING} {VISIT_ALERTS_UNAVAILABLE_NEXT}
        {line && <span className="mt-1 block">{line}</span>}
      </p>
      <button type="button" aria-disabled={pending || undefined} aria-busy={pending || undefined}
        onClick={() => {
          if (pending) return;
          onTap?.();
          const reload = () => startTransition(() => router.refresh()); // FIELD-57014a user-reload: the person asks for it, no write
          if (page) page.read(reload);
          else reload();
        }}
        className="mt-2 inline-flex min-h-11 items-center rounded-lg border border-amber-700 bg-white px-3 font-semibold text-amber-900 aria-disabled:opacity-60">
        {VISIT_ALERTS_RELOAD_LABEL}
      </button>
    </div>
  );
}
