"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cancelVisit, endVisitNotCompleted, recordNoShow, recordNoShowOutcome } from "@/features/lifecycle/commands";
import {
  CANCEL_REASONS, DISCLOSURE_BASES, DISCLOSURE_BASIS_LABEL, INTERRUPT_NOTICE, INTERRUPT_REASONS, NO_SHOW_NOTICE, NO_SHOW_OUTCOMES, REASON_LABEL, atDoorText, basisText,
  canEndNotCompleted, cancellationText, followupOf, outcomeError, outcomeNeedsBasis, reasonError, RESPONSIBLE_ABSENT_NOTE, recordedByLabel, recordedBySomeoneElse,
} from "@/features/lifecycle/rules";

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
import type { VisitStatusNote } from "@/features/lifecycle/queries";
import { CANCEL_CONSEQUENCE } from "@/features/field/rules";
import InterruptionFollowupForm from "@/components/lifecycle/InterruptionFollowupForm";
import { fieldStateKey, runFieldStep, type FieldStepKind, type StepInterruption } from "@/features/field/action-failure";
import InterruptedAlert from "./interrupted-alert";
import { WriteCommittedLine, useWriteGuard } from "@/lib/ui/write-guard";
import { UnsentForm, heldText, useUnsent } from "@/lib/ui/unsent-text";

/**
 * C1 on the /field card: cancel before start, record a no-show after arrival, and its outcome.
 * CSR1 / CGR-20: end a started or paused visit as not completed, with a reason, so "complete" is never the only way out.
 * CSR1 / CGR-25: until someone records the follow-up decision, the card says so and offers it.
 */
export default function VisitLifecycle({ visitId, status, notes, afterToday = false, cancelRequested = false, onCancelClosed }: {
  visitId: string; status: string | null; notes: VisitStatusNote[];
  /** VIS1-3 (ADR-111): a visit dated after today offers no no-show and no not-completed end (migration 0089). */
  afterToday?: boolean;
  /** UX1-8 (ADR-104): "Einsatz absagen" was chosen in the card's "Mehr" menu (second tap). */
  cancelRequested?: boolean; onCancelClosed?: () => void;
}) {
  const router = useRouter();
  // FIELD-TEXT-KEEP: a form she had open when the error page came opens again, only where its act is still offered.
  const unsent = useUnsent();
  const [mode, setMode] = useState<"idle" | "cancel" | "no_show" | "outcome" | "interrupt">(() => {
    if ((status === "planned" || status === "on_the_way") && unsent.held("cancel")) return "cancel";
    if (status === "on_the_way" && !afterToday && unsent.held("no-show")) return "no_show";
    if (status === "no_show" && !notes.some((n) => n.kind === "no_show_outcome") && unsent.held("no-show-outcome")) return "outcome";
    return canEndNotCompleted(status) && !afterToday && unsent.held("interrupt") ? "interrupt" : "idle";
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelled = notes.find((n) => n.kind === "cancelled");
  const noShow = notes.find((n) => n.kind === "no_show");
  const outcome = notes.find((n) => n.kind === "no_show_outcome");
  const interrupted = notes.find((n) => n.kind === "interrupted");
  const followup = followupOf(notes);

  // FIELD-ERR-F2: a step that threw, and the stored status and notes of this visit at the failure (CGR-297 (1)).
  const [stepInterrupted, setStepInterrupted] = useState<StepInterruption | null>(null);
  const stateKey = fieldStateKey(status, notes.map((n) => [n.kind, n.reason_code, n.note, n.created_at]));
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();

  async function run(kind: FieldStepKind, call: () => Promise<{ ok: boolean; error?: string }>) {
    const outcome = await runFieldStep(kind, stateKey, call, { setPending, setError, setInterrupted: setStepInterrupted, refresh: () => router.refresh(), guard });
    // A throw or a refusal keeps the form open with its typed text; Escape and «Abbrechen» are never held (UX1-28).
    if (outcome.kind !== "done") return;
    setMode("idle");
    onCancelClosed?.();
  }

  const canCancel = status === "planned" || status === "on_the_way";
  const canNoShow = status === "on_the_way" && !afterToday;
  const needsOutcome = status === "no_show" && !outcome;
  const canInterrupt = canEndNotCompleted(status) && !afterToday;
  if (!canCancel && !canInterrupt && !cancelled && !noShow && !interrupted && !guard.shown) return null;
  const showCancel = canCancel && (mode === "cancel" || (cancelRequested && mode === "idle"));
  const closeCancel = () => { setMode("idle"); onCancelClosed?.(); };

  return (
    <section aria-label="Absage und Nichtantreffen" data-testid="visit-lifecycle" className="mt-3 grid gap-2 text-sm">
      {cancelled && (
        <p className="rounded-lg bg-stone-100 p-2" data-testid="cancel-reason">
          {/* CSR1 / CGR-34: responsible_absent is stored by the server (migration 0054), never chosen here. */}
          {cancellationText(cancelled.reason_code, cancelled.note, false)}
          {cancelled.responsible_absent && <span data-testid="cancel-responsible-absent"> · {RESPONSIBLE_ABSENT_NOTE}</span>}
        </p>
      )}
      {noShow && (
        <div className="rounded-lg border-l-4 border-rose-600 bg-rose-50 p-2" data-testid="no-show">
          <p className="font-bold text-rose-900">Klient:in nicht angetroffen</p>
          {/* DOOR1-5 (migration 0072): whether she was at the door; rows recorded before read "nicht erfasst". */}
          <p data-testid="no-show-at-door" className="font-semibold">{atDoorText(noShow.at_door)}</p>
          <p>{noShow.note}</p>
          {outcome ? (
            <p data-testid="no-show-outcome">
              Ergebnis: {REASON_LABEL[outcome.reason_code ?? ""] ?? outcome.reason_code}
              {/* DOOR1-6: the basis of a disclosure to the emergency contact. */}
              {basisText(outcome.reason_code, outcome.disclosure_basis) ? ` (${basisText(outcome.reason_code, outcome.disclosure_basis)})` : ""} – {outcome.note}
            </p>
          ) : (
            <p className="text-xs text-rose-900">Offen bei Operations (P1), bis das Ergebnis erfasst ist. {NO_SHOW_NOTICE}</p>
          )}
        </div>
      )}
      {interrupted && (
        <div className="rounded-lg border-l-4 border-amber-600 bg-amber-50 p-2">
          <p data-testid="interrupt-reason">
            <span className="font-bold">Nicht abgeschlossen · {REASON_LABEL[interrupted.reason_code ?? ""] ?? interrupted.reason_code}</span>
            {interrupted.note ? ` – ${interrupted.note}` : ""}
          </p>
          {/* CSR1 / CGR-26: who ended it, so an end recorded by someone else is seen at once. Correction of an end in error: D-31. */}
          <p
            data-testid="interrupt-ended-by"
            className={recordedBySomeoneElse(interrupted) ? "mt-1 font-semibold text-amber-950" : "mt-1 text-xs text-stone-700"}
          >
            Beendet von {recordedByLabel(interrupted)} · {formatTime(interrupted.created_at)}
          </p>
        </div>
      )}
      {interrupted && status === "interrupted" && (followup ? (
        <p className="rounded-lg bg-stone-100 p-2" data-testid="interrupt-followup">
          Entscheid: {REASON_LABEL[followup.reason_code ?? ""] ?? followup.reason_code}{followup.note ? ` – ${followup.note}` : ""}
        </p>
      ) : (
        <div className="grid gap-2 rounded-lg border border-amber-300 bg-white p-2" data-testid="interrupt-followup-open">
          <p className="text-xs font-semibold text-amber-900">
            Entscheid offen: Wie geht es mit der noch fälligen Pflege weiter? Bis dahin bleibt der Einsatz im Team und bei Operations sichtbar.
          </p>
          <InterruptionFollowupForm visitId={visitId} />
        </div>
      ))}
      <InterruptedAlert interruption={stepInterrupted} currentKey={stateKey} />
      <WriteCommittedLine guard={guard} />
      {error && (
        <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 font-semibold text-rose-800">{error}</p>
      )}
      {/* UX1-8: "Einsatz absagen" is in the card's "Mehr" menu (two taps, consequence stated first); command unchanged. */}
      {mode === "idle" && !showCancel && (canNoShow || needsOutcome || canInterrupt) && (
        <div className="flex flex-wrap gap-2">
          {canNoShow && (
            <button type="button" onClick={() => setMode("no_show")} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg border border-rose-500 bg-white px-3 font-semibold text-rose-900 disabled:opacity-60">
              Nicht angetroffen
            </button>
          )}
          {canInterrupt && (
            <button type="button" onClick={() => setMode("interrupt")} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg border border-amber-600 bg-white px-3 font-semibold text-amber-900 disabled:opacity-60">
              Nicht abgeschlossen beenden
            </button>
          )}
          {needsOutcome && (
            <button type="button" onClick={() => setMode("outcome")} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-rose-800 px-3 font-bold text-white disabled:opacity-60">
              Ergebnis erfassen
            </button>
          )}
        </div>
      )}
      {showCancel && (
        <div role="group" aria-label="Einsatz absagen" ref={scrollNear} className="grid gap-2">
        <p data-testid="more-consequence" className="font-semibold">{CANCEL_CONSEQUENCE}</p>
        <ReasonForm
          place="cancel" field="Notiz zur Absage"
          title="Grund der Absage" reasons={CANCEL_REASONS} pending={pending} submitLabel="Absage speichern" onCancel={closeCancel}
          onSubmit={(code, note) => {
            const problem = reasonError(code, note, CANCEL_REASONS);
            if (problem) return setError(problem);
            void run("cancel", () => unsent.send("cancel", () => cancelVisit({ visitId, reasonCode: code, note, idempotencyKey: crypto.randomUUID() })));
          }}
        />
        </div>
      )}
      {mode === "interrupt" && (
        <div role="form" aria-label="Einsatz nicht abgeschlossen beenden" className="grid gap-2">
          <p className="text-xs text-amber-900">{INTERRUPT_NOTICE}</p>
          <ReasonForm
            place="interrupt" field="Notiz zum nicht abgeschlossenen Einsatz"
            title="Warum endet der Einsatz?" reasons={INTERRUPT_REASONS} pending={pending} submitLabel="Nicht abgeschlossen speichern"
            onCancel={() => setMode("idle")}
            onSubmit={(code, note) => {
              const problem = reasonError(code, note, INTERRUPT_REASONS);
              if (problem) return setError(problem);
              void run("end_not_completed", () => unsent.send("interrupt", () => endVisitNotCompleted({ visitId, reasonCode: code, note, idempotencyKey: crypto.randomUUID() })));
            }}
          />
        </div>
      )}
      {mode === "no_show" && (
        <UnsentForm method="post"
          place="no-show"
          field="Was ist passiert?"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            // DOOR1-5: "an der Tür: ja/nein" is required (the database refuses a no-show without it).
            const door = String(f.get("at_door") ?? "");
            if (door !== "yes" && door !== "no") return setError("Bitte angeben, ob du an der Tür warst.");
            void run("no_show", () => unsent.send("no-show", () => recordNoShow({ visitId, atDoor: door === "yes", note: String(f.get("note") ?? ""), idempotencyKey: crypto.randomUUID() })));
          }}
          className="grid gap-2"
        >
          <fieldset className="grid gap-1">
            <legend className="text-xs font-semibold">Warst du an der Tür? (nötig)</legend>
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" name="at_door" value="yes" required className="h-5 w-5" /> Ja, an der Tür
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" name="at_door" value="no" className="h-5 w-5" /> Nein (z. B. nur telefonisch versucht)
            </label>
          </fieldset>
          <label className="grid gap-1">
            <span className="text-xs font-semibold">Was ist passiert? (nötig)</span>
            <textarea name="note" required minLength={3} maxLength={1000} rows={2} className="rounded-lg border border-stone-300 bg-white p-2" />
          </label>
          <p className="text-xs text-rose-900">{NO_SHOW_NOTICE}</p>
          <Buttons pending={pending} label="Nichtantreffen melden" onCancel={() => setMode("idle")} />
        </UnsentForm>
      )}
      {mode === "outcome" && (
        <OutcomeForm
          pending={pending} onCancel={() => setMode("idle")}
          onSubmit={(code, note, basis) => {
            const problem = outcomeError(code, note, basis);
            if (problem) return setError(problem);
            void run("no_show_outcome", () => unsent.send("no-show-outcome", () => recordNoShowOutcome({ visitId, outcome: code, note, basis, idempotencyKey: crypto.randomUUID() })));
          }}
        />
      )}
    </section>
  );
}

/** UX1-8: the form opened from "Mehr" may sit above the menu; bring it into view once (stable ref callback). */
function scrollNear(el: HTMLElement | null) {
  el?.scrollIntoView({ block: "nearest" });
}

/** C1 + DOOR1-6: the outcome of a no-show; "Notfallkontakt informiert" asks for the basis of the disclosure. */
function OutcomeForm({ pending, onSubmit, onCancel }: {
  pending: boolean; onSubmit: (code: string, note: string, basis: string | null) => void; onCancel: () => void;
}) {
  const unsent = useUnsent();
  const [code, setCode] = useState(() => heldText(unsent.held("no-show-outcome"), "code") ?? "");
  const needsBasis = outcomeNeedsBasis(code);
  return (
    // AUT-256 / FIELD-ERR-F2: no form action, so a throw or refusal never resets the typed note.
    <UnsentForm method="post"
      place="no-show-outcome"
      field="Notiz zum Ergebnis"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        onSubmit(code, String(f.get("note") ?? ""), needsBasis ? String(f.get("basis") ?? "") || null : null);
      }}
      className="grid gap-2"
    >
      <label className="grid gap-1">
        <span className="text-xs font-semibold">Ergebnis</span>
        <select name="code" required value={code} onChange={(e) => setCode(e.target.value)} className="min-h-11 rounded-lg border border-stone-300 bg-white px-2">
          <option value="" disabled>– bitte wählen –</option>
          {NO_SHOW_OUTCOMES.map((r) => <option key={r} value={r}>{REASON_LABEL[r] ?? r}</option>)}
        </select>
      </label>
      {needsBasis && (
        <label className="grid gap-1">
          <span className="text-xs font-semibold">Grundlage der Information (nötig)</span>
          <select name="basis" required defaultValue="" className="min-h-11 rounded-lg border border-stone-300 bg-white px-2">
            <option value="" disabled>– bitte wählen –</option>
            {DISCLOSURE_BASES.map((b) => <option key={b} value={b}>{DISCLOSURE_BASIS_LABEL[b]}</option>)}
          </select>
          <span className="text-xs text-stone-700">Bei «andere» in der Notiz sagen, welche.</span>
        </label>
      )}
      <label className="grid gap-1">
        <span className="text-xs font-semibold">Notiz (nötig)</span>
        <textarea name="note" maxLength={1000} rows={2} className="rounded-lg border border-stone-300 bg-white p-2" />
      </label>
      <Buttons pending={pending} label="Ergebnis speichern" onCancel={onCancel} />
    </UnsentForm>
  );
}

function ReasonForm({ place, field, title, reasons, pending, submitLabel, onSubmit, onCancel, noteRequired = false }: {
  /** FIELD-TEXT-KEEP: which form of the visit this is, and the name of its text. */
  place: string; field: string;
  title: string; reasons: readonly string[]; pending: boolean; submitLabel: string; noteRequired?: boolean;
  onSubmit: (code: string, note: string) => void; onCancel: () => void;
}) {
  return (
    // AUT-256 / FIELD-ERR-F2: no form action, so a throw or refusal never resets the chosen reason and the typed note.
    <UnsentForm method="post"
      place={place}
      field={field}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        onSubmit(String(f.get("code") ?? ""), String(f.get("note") ?? ""));
      }}
      className="grid gap-2"
    >
      <label className="grid gap-1">
        <span className="text-xs font-semibold">{title}</span>
        <select name="code" required defaultValue="" className="min-h-11 rounded-lg border border-stone-300 bg-white px-2">
          <option value="" disabled>– bitte wählen –</option>
          {reasons.map((r) => <option key={r} value={r}>{REASON_LABEL[r] ?? r}</option>)}
        </select>
      </label>
      <label className="grid gap-1">
        <span className="text-xs font-semibold">Notiz {noteRequired ? "(nötig)" : "(bei «Anderer Grund» nötig)"}</span>
        <textarea name="note" maxLength={1000} rows={2} className="rounded-lg border border-stone-300 bg-white p-2" />
      </label>
      <Buttons pending={pending} label={submitLabel} onCancel={onCancel} />
    </UnsentForm>
  );
}

function Buttons({ pending, label, onCancel }: { pending: boolean; label: string; onCancel: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">
        {pending ? "Wird gespeichert …" : label}
      </button>
      <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-stone-300 font-semibold">Abbrechen</button>
    </div>
  );
}
