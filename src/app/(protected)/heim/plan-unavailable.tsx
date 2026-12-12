"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { PLAN_RELOAD_LABEL, PLAN_UNAVAILABLE_TEXT } from "@/features/home-plan/views";

// STG-DB-57014 criterion 6 (ADR-243 (3); `uxa` gate): when `institution_plan` cannot be read, /heim (A1 overview,
// station day/week/month, a person's month) shows the reason and one action «Neu laden». The action reads the page again
// on the server (router.refresh), once per press: no automatic or silent retry, and no older plan is ever shown as
// current (the page renders no plan, no «Zu erledigen» and no rule note while the read fails). The alert line is the
// live region; the button sits outside it (UXR-276 pattern of HintsUnavailableNotice). While the read runs the button
// is disabled and `aria-busy`, so a second press cannot start a second read. Display only: no data, no write.
export function PlanUnavailable() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div data-testid="heim-plan-unavailable" className="grid justify-items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800">
      <p role="alert" data-testid="heim-plan-unavailable-text" className="font-semibold">{PLAN_UNAVAILABLE_TEXT}</p>
      <button type="button" disabled={pending} aria-busy={pending || undefined} data-testid="heim-plan-reload"
        onClick={() => startTransition(() => router.refresh())}
        className="inline-flex min-h-11 items-center rounded-lg border border-stone-400 bg-white px-3 font-semibold text-stone-900 disabled:opacity-60">
        {PLAN_RELOAD_LABEL}
      </button>
    </div>
  );
}
