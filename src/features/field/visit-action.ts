// FIELD-ERR-F2 (brief docs/agents/briefs/FIELD-ERR-F2.md, PO amendment 2026-11-30 09:39, decision 2): the status
// buttons of a /field visit card (depart, start, pause, resume, complete) and the report draft that `complete` opens
// (F7). Kept out of the component so the rule is tested without React. Fixed, checkable rule; no AI.
//
// - The status command throws → nothing is claimed (neither «begonnen» nor «nicht begonnen»); the draft is not asked.
// - The status command is refused → its text, reload, as before.
// - `complete` answered ok, the draft call throws → «Einsatz beendet. Ob der Bericht … ist nicht bestätigt.»; no
//   navigation; the «Bericht anlegen» step stays on the card (the report section shows it while no draft is stored).
// - `complete` answered ok, the draft is refused → the existing text; no navigation (as before).
// - Otherwise: navigation to the visit's own day where BK-e1c says so; else nothing more: the command's response already
//   carries the re-rendered page (`revalidatePath`, FIELD-57014a), so no second render.
import {
  COMPLETE_DRAFT_INTERRUPTED_TEXT,
  COMPLETE_DRAFT_RELOADED_TEXT,
  refreshAfterFailure,
  runFieldStep,
  settleFieldAction,
  type FieldActionOutcome,
  type FieldActionResult,
  type FieldStepHooks,
  type FieldStepOutcome,
} from "./action-failure";
import { committedAt, type FieldCommitted } from "./committed-guard";
import type { FieldAction } from "./rules";

export type VisitActionDeps = {
  command: (input: { visitId: string; idempotencyKey: string }) => Promise<FieldActionResult>;
  createDraft: (input: { visitId: string; summary: null; idempotencyKey: string }) => Promise<FieldActionResult>;
  visitId: string;
  /** `fieldStateKey` of the card's stored visit facts at the tap. */
  stateKey: string;
  /** `reportStateKey` of the visit's report at the tap (the draft case compares against the report). */
  reportKey: string;
  /** BK-e1c: where a completed carried visit goes (its own day), or null. */
  afterCompleteHref: string | null;
  hooks: FieldStepHooks;
  push: (href: string) => void;
  mintKey: () => string;
  /** FIELD-57014a-F1: the card guard after an ok answer, keyed on the stored state at the tap (null clears it). */
  setCommitted: (committed: FieldCommitted | null) => void;
};

export const DRAFT_REFUSED_PREFIX = "Einsatz abgeschlossen, aber der Bericht konnte nicht automatisch entstehen: ";

type Answer = FieldActionResult & { draft: FieldActionOutcome | null };

export async function runVisitAction(action: FieldAction, deps: VisitActionDeps): Promise<FieldStepOutcome<Answer>> {
  const { hooks } = deps;
  const createDraft = () => deps.createDraft({ visitId: deps.visitId, summary: null, idempotencyKey: deps.mintKey() });
  deps.setCommitted(null);
  const outcome = await runFieldStep<Answer>(
    action,
    deps.stateKey,
    async () => {
      // One idempotency key per tap: a retried request is applied at most once (T10); a second tap is refused by the
      // state machine (pgTAP 009, 194 §1–§3).
      const result = await deps.command({ visitId: deps.visitId, idempotencyKey: deps.mintKey() });
      if (!result.ok || action !== "complete") return { ...result, draft: null };
      // F7: completing opens the report draft at once. A throw here is caught: `complete` itself answered ok.
      const draft = await settleFieldAction(
        // GUARD-NO-PILEUP: a second command with its own page read; started after the first answer, so tracked on its own.
        () => (hooks.track ? hooks.track(createDraft) : createDraft()),
        "Bericht konnte nicht angelegt werden.",
      );
      return { ok: true, draft };
    },
    hooks,
    { refreshOnRefusal: true },
  );
  if (outcome.kind !== "done") return outcome;
  const draft = outcome.result.draft;
  // FIELD-57014a-F1: the step is stored (answered ok). Until the card shows a newer stored state, the guard marks it and
  // hides the old buttons; it reloads once itself only where nothing below reloads or navigates already.
  const callerReloads = draft?.kind === "interrupted" || draft?.kind === "refused";
  const navigates = !callerReloads && action === "complete" && deps.afterCompleteHref !== null;
  deps.setCommitted(committedAt(action, deps.stateKey, !callerReloads && !navigates));
  if (draft?.kind === "interrupted") {
    hooks.setInterrupted({
      kind: "complete",
      key: deps.reportKey,
      scope: "report",
      text: COMPLETE_DRAFT_INTERRUPTED_TEXT,
      reloadedText: COMPLETE_DRAFT_RELOADED_TEXT,
    });
    refreshAfterFailure(hooks);
    return outcome;
  }
  if (draft?.kind === "refused") {
    hooks.setError(`${DRAFT_REFUSED_PREFIX}${draft.error}`);
    refreshAfterFailure(hooks);
    return outcome;
  }
  // FIELD-57014a: the status commands and the draft revalidate /field, so their answer already carries the fresh page;
  // a client reload here would render it a second time.
  if (deps.afterCompleteHref && action === "complete") deps.push(deps.afterCompleteHref);
  return outcome;
}
