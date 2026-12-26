"use client";

import { useState } from "react";
import { recordInterruptionFollowup } from "@/features/lifecycle/commands";
import { FOLLOWUP_DECISIONS, FOLLOWUP_NOTICE, REASON_LABEL, reasonError } from "@/features/lifecycle/rules";
import { WRITE_ACT } from "@/features/field/write-acts";
import { FORM_KEPT } from "@/features/team/section-reads";
import { WriteCommittedLine, useWriteGuard } from "@/lib/ui/write-guard";
import { UnsentForm, useUnsent } from "@/lib/ui/unsent-text";

/**
 * CSR1 / CGR-25: the one decision that ends the signal of a visit ended as not completed. Used on /field, /team and
 * /operations (team members and coordination roles; the database checks who may). PROVISIONAL until D-31.
 */
export default function InterruptionFollowupForm({ visitId, label = "Entscheid erfassen", place = "followup", kept = false, onTyped, onSending }: {
  visitId: string; label?: string;
  /** FIELD-TEXT-KEEP: /field offers this form at two places of one visit; unsent text comes back to its own. */
  place?: string;
  /** FIELD-DEGRADE-1-F1: the list that holds this form could not be read; her text stays, sending waits for the list. */
  kept?: boolean;
  /** FIELD-DEGRADE-1-F1: whether she has typed in this form (`useKeptRows`). */
  onTyped?: (on: boolean) => void;
  /** KEPT-ROW-GONE: her save is on its way (on) or answered (off), so her own save never reads as «someone else». */
  onSending?: (on: boolean) => void;
}) {
  const unsent = useUnsent();
  const [open, setOpen] = useState(() => unsent.held(place) !== null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // F1-GUARD (`aia` condition 1, gate `cra`): after an ok answer, the saved line next to the reopened button while the
  // carried render has not landed. It is added; the open signal and its next step are never hidden or replaced.
  const guard = useWriteGuard();
  const keptId = `form-kept-${place}-${visitId}`;

  async function submit(form: FormData) {
    const decision = String(form.get("decision") ?? "");
    const note = String(form.get("note") ?? "");
    const problem = reasonError(decision, note, FOLLOWUP_DECISIONS);
    if (problem) return setError(problem);
    if (kept) return; // FIELD-DEGRADE-1-F1: never sent while its list is missing
    if (guard.blocked) return; // AUT-363: the stored decision is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    const tap = guard.tap();
    onSending?.(true);
    let result: Awaited<ReturnType<typeof recordInterruptionFollowup>>;
    try {
      result = await unsent.send(place, () => recordInterruptionFollowup({ visitId, decision, note, idempotencyKey: crypto.randomUUID() }));
    } finally {
      setPending(false);
    }
    if (!result.ok) {
      onSending?.(false);
      return setError(result.error ?? "Konnte nicht gespeichert werden.");
    }
    guard.committed(tap, WRITE_ACT.interruptionFollowup);
    setOpen(false);
    onTyped?.(false);
    onSending?.(false);
  }

  if (!open) {
    return (
      <>
        <WriteCommittedLine guard={guard} />
        {/* AUT-363: not offered again while the saved line shows; the open signal stays as it is. */}
        <button type="button" onClick={() => setOpen(true)} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-amber-800 px-3 font-bold text-white disabled:opacity-60">
          {label}
        </button>
      </>
    );
  }
  return (
    // FOLLOWUP-FORM-RESET (TEAM-FOLLOWUPS): onSubmit, not a function `action`. React reset the form after its action
    // returned, so after a refusal (or a missing note) the chosen decision and her note were gone from the screen.
    <UnsentForm place={place} field="Notiz zum Entscheid" method="post"
      onSubmit={(e) => { e.preventDefault(); if (!pending) void submit(new FormData(e.currentTarget)); }} onTyped={onTyped} aria-label="Entscheid zur noch fälligen Pflege" className="grid gap-2 text-sm">
      {kept && <p id={keptId} data-testid="form-kept" className="font-semibold text-amber-900">{FORM_KEPT}</p>}
      <p className="text-xs text-amber-900">{FOLLOWUP_NOTICE}</p>
      <label className="grid gap-1">
        <span className="text-xs font-semibold">Wie geht es mit der noch fälligen Pflege weiter?</span>
        <select name="decision" required defaultValue="" className="min-h-11 rounded-lg border border-stone-300 bg-white px-2">
          <option value="" disabled>– bitte wählen –</option>
          {FOLLOWUP_DECISIONS.map((d) => <option key={d} value={d}>{REASON_LABEL[d] ?? d}</option>)}
        </select>
      </label>
      <label className="grid gap-1">
        <span className="text-xs font-semibold">Notiz (bei «Anderer Grund» nötig)</span>
        <textarea name="note" maxLength={1000} rows={2} className="rounded-lg border border-stone-300 bg-white p-2" />
      </label>
      {error && (
        <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 font-semibold text-rose-800">{error}</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="submit" disabled={pending || guard.blocked || kept} aria-describedby={kept ? keptId : guard.describedBy} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">
          {pending ? "Wird gespeichert …" : "Entscheid speichern"}
        </button>
        <button type="button" onClick={() => { setOpen(false); setError(null); onTyped?.(false); }} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
          Abbrechen
        </button>
      </div>
    </UnsentForm>
  );
}
