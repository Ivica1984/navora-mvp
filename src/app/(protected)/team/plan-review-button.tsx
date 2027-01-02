"use client";

// ASM1-C4 (migration 0101, ADR-125, `aia` AUT-26): one review act re-bases the care plan on the current assessment;
// no care-plan item is inserted, retired or changed. Offered while the marker, "vor jeder erfassten Bedarfsabklärung" or
// the ASM1-C5 sentence shows, to a registered nurse of the team (the database decides; provisional set, PO 09:15).
// ASM1-C4 (d) (`uxa` UXR-60, PO 12:14): rendered last in the care-plan block, labelled as a command, and asks once
// (UX2-23 confirm-step pattern): "Abbrechen" runs nothing, so no act and no audit row.
// No due date, reminder or colour above `info` (ASM1 negative).

import { useState } from "react";
import ConfirmStep from "@/app/(protected)/admin/confirm-step";
import { ErrorText } from "./error-text";
import { WRITE_ACT } from "@/features/field/write-acts";
import { WriteCommittedLine, useWriteGuard } from "@/lib/ui/write-guard";
import { markSavedAct } from "@/lib/ui/saved-act";
import { reviewCarePlan } from "@/features/assessment/commands";
import { REVIEW_CONFIRM_ACTION, assessmentPlace, reviewConfirmSentence, reviewLabel, type AssessmentRecord } from "@/features/assessment/rules";

export default function PlanReviewButton({ caseId, current }: { caseId: string; current: AssessmentRecord }) {
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();

  async function review() {
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    const tap = guard.tap();
    const result = await reviewCarePlan({ caseId, recordId: current.id, idempotencyKey: crypto.randomUUID() });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    guard.committed(tap, WRITE_ACT.planReview);
    markSavedAct(assessmentPlace(caseId), WRITE_ACT.planReview, tap);
    setAsking(false);
  }

  return (
    <div data-testid="plan-review-command" className="mt-1 grid gap-1">
      {asking ? (
        <ConfirmStep
          sentence={reviewConfirmSentence(current)}
          actionLabel={REVIEW_CONFIRM_ACTION}
          pending={pending}
          onConfirm={review}
          onCancel={() => setAsking(false)}
          testId="plan-review-confirm"
        />
      ) : (
        <button
          type="button"
          onClick={() => setAsking(true)}
          disabled={guard.blocked} aria-describedby={guard.describedBy}
          className="min-h-11 rounded-lg border border-stone-400 bg-white px-3 text-left text-xs font-semibold disabled:opacity-60"
        >
          {reviewLabel(current)}
        </button>
      )}
      <p className="text-xs text-secondary">Leistungen, die nicht mehr passen, änderst du wie bisher einzeln.</p>
      {/* UX2-30 (3) (UXR-58): the screen's one error line (UX2-14 changes it in one place). */}
      <ErrorText message={error} testId="plan-review-error" />
      <WriteCommittedLine guard={guard} />
    </div>
  );
}
