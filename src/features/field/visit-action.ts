// FIELD-ERR-F2 (brief docs/agents/briefs/FIELD-ERR-F2.md, PO amendment 2026-11-30 09:39, decision 2): the status
// buttons of a /field visit card (depart, start, pause, resume, complete). Kept out of the component so the rule is
// tested without React. Fixed, checkable rule; no AI.
//
// FIELD-DRAFT-MISSING (PO 2026-12-16 16:22): the report draft that `complete` opens (F7) is created on the server, in the
// same request (`complete-command.ts`). The browser sends one command and reads one answer.
//
// - The status command throws → nothing is claimed (neither «begonnen» nor «nicht begonnen»); the page is read again.
// - The status command is refused → its text, reload, as before.
// - `complete` answered ok without a draft → the existing text; no navigation, so she sees the button on the card.
// - Otherwise: navigation to the visit's own day where BK-e1c says so; else nothing more: the command's response already
//   carries the re-rendered page (`revalidatePath`, FIELD-57014a), so no second render.
import { runFieldStep, type FieldActionResult, type FieldStepHooks, type FieldStepOutcome } from "./action-failure";
import { committedAt, type FieldCommitted } from "./committed-guard";
import type { FieldAction } from "./rules";

/** The answer of a status command; `complete` on /field also says what became of the report draft. */
export type VisitAnswer = FieldActionResult & { draft?: FieldActionResult };

export type VisitActionDeps = {
  command: (input: { visitId: string; idempotencyKey: string }) => Promise<VisitAnswer>;
  visitId: string;
  /** `fieldStateKey` of the card's stored visit facts at the tap. */
  stateKey: string;
  /** BK-e1c: where a completed carried visit goes (its own day), or null. */
  afterCompleteHref: string | null;
  hooks: FieldStepHooks;
  push: (href: string) => void;
  mintKey: () => string;
  /** FIELD-57014a-F1: the card guard after an ok answer, keyed on the stored state at the tap (null clears it). */
  setCommitted: (committed: FieldCommitted | null) => void;
};

export const DRAFT_REFUSED_PREFIX = "Einsatz abgeschlossen, aber der Bericht konnte nicht automatisch entstehen: ";
const DRAFT_REFUSED_FALLBACK = "Bericht konnte nicht angelegt werden.";

export async function runVisitAction(action: FieldAction, deps: VisitActionDeps): Promise<FieldStepOutcome<VisitAnswer>> {
  const { hooks } = deps;
  deps.setCommitted(null);
  const outcome = await runFieldStep<VisitAnswer>(
    action,
    deps.stateKey,
    // One idempotency key per tap: a retried request is applied at most once (T10); a second tap is refused by the state
    // machine (pgTAP 009, 194 §1–§3).
    () => deps.command({ visitId: deps.visitId, idempotencyKey: deps.mintKey() }),
    hooks,
    { refreshOnRefusal: true },
  );
  if (outcome.kind !== "done") return outcome;
  const draft = action === "complete" ? outcome.result.draft : undefined;
  const draftMissing = draft !== undefined && draft.ok !== true;
  const ownDay = action === "complete" && !draftMissing ? deps.afterCompleteHref : null;
  // FIELD-57014a-F1: the step is stored (answered ok). Until the card shows a newer stored state, the guard marks it and
  // hides the old buttons; it reloads once itself only where nothing below navigates already.
  deps.setCommitted(committedAt(action, deps.stateKey, ownDay === null));
  if (draftMissing) hooks.setError(`${DRAFT_REFUSED_PREFIX}${draft.error ?? DRAFT_REFUSED_FALLBACK}`);
  if (ownDay) deps.push(ownDay);
  return outcome;
}
