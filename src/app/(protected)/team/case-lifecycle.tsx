"use client";

import { useState } from "react";
import { closeCase, extendPause, pauseCase, reopenCase, resumeCase } from "@/features/lifecycle/commands";
import { CLOSE_REASONS, PAUSE_REASONS, REASON_LABEL, reasonError } from "@/features/lifecycle/rules";
import type { CaseLifecycle } from "@/features/lifecycle/queries";
import { formatDate } from "@/features/assessment/rules";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { WRITE_ACT } from "@/features/field/write-acts";
import { WriteCommittedLine, useWriteGuard } from "@/lib/ui/write-guard";
import PartNotLoaded from "@/components/feedback/PartNotLoaded";
import { useLastLoaded } from "@/lib/ui/use-last-loaded";
import { markSavedAct, useSavedAct } from "@/lib/ui/saved-act";
import { CASE_STATUS_NOT_LOADED, CLOSED_CASES_NOT_LOADED, FORM_KEPT } from "@/features/team/section-reads";

const CLOSED_PLACE = "closed-cases";

/** C1 on the /team case card: pause, resume, close (with reasons). Closed cases are listed separately for reopening. */
/** `operations`: Operations closes (and, in the closed list, reopens); pausing stays with the team. */
/** TEAM-DEGRADE 2 (ADR-266): `unavailable`: the status could not be read. Nothing is claimed and no act is offered; a form that is already open keeps her entries and cannot be sent. */
export default function CaseLifecycleControls({ item: loaded, operations = false, unavailable = false }: { item: CaseLifecycle | null; operations?: boolean; unavailable?: boolean }) {
  const last = useLastLoaded(loaded);
  const item = unavailable ? last : loaded;
  const saved = useSavedAct(`status:${item?.case_id}`, unavailable);
  const hydrated = useHydrated(); // TEAM-1-F3: write buttons not tappable before hydration
  const [mode, setMode] = useState<"idle" | "pause" | "extend" | "close">("idle");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // UXR-470: her entry stays after a refusal; a form action empties a field React does not control.
  const [newEnd, setNewEnd] = useState("");
  // PAUSE-MOVE-F2 (UXR-473): reason, date and note of «Fall pausieren» and «Fall abschliessen» stay after a refusal (also when
  // only the note for «Anderer Grund» is missing); they are emptied only after a success or when a form is opened anew.
  const [code, setCode] = useState("");
  const [end, setEnd] = useState("");
  const [note, setNote] = useState("");
  function openForm(next: "pause" | "close") {
    setError(null);
    setCode("");
    setEnd("");
    setNote("");
    setMode(next);
  }
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();

  async function run(act: string, call: () => Promise<{ ok: boolean; error?: string }>) {
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    const tap = guard.tap();
    const result = await call();
    setPending(false);
    if (!result.ok) return setError(result.error ?? "Konnte nicht gespeichert werden.");
    guard.committed(tap, act);
    if (item) markSavedAct(`status:${item.case_id}`, act, tap);
    if (act === WRITE_ACT.caseClose) markSavedAct(CLOSED_PLACE, act, tap); // its card leaves the page
    setCode("");
    setEnd("");
    setNote("");
    setMode("idle");
  }

  // UXR-470: the refused sentence belongs to the form she leaves.
  function cancel() {
    setError(null);
    setMode("idle");
  }

  const field = "min-h-11 rounded-lg border border-stone-300 bg-white px-2";
  if (!item && !unavailable) return null;
  return (
    <section aria-label="Fallstatus" data-testid="case-lifecycle" className="mt-3 grid gap-2 text-sm">
      {unavailable && <PartNotLoaded testId="case-status-unavailable" text={CASE_STATUS_NOT_LOADED} saved={saved} hint={mode !== "idle" && FORM_KEPT} />}
      {!unavailable && item?.lifecycle === "paused" && (
        <p className="rounded-lg bg-amber-50 p-2 font-semibold text-amber-900" data-testid="case-paused">
          Pausiert: {REASON_LABEL[item.last_reason ?? ""] ?? item.last_reason}
          {item.expected_end ? ` bis voraussichtlich ${formatDate(item.expected_end)}` : ""} · {item.suspended_visits} Einsätze ausgesetzt
        </p>
      )}
      {error && <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 font-semibold text-rose-800">{error}</p>}
      <WriteCommittedLine guard={guard} />
      {mode === "idle" && item && !unavailable && (
        <div className="flex flex-wrap gap-2">
          {item.lifecycle === "active" && !operations && (
            <button type="button" onClick={() => openForm("pause")} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg border border-stone-400 bg-white px-3 font-semibold disabled:opacity-60">Pausieren</button>
          )}
          {item.lifecycle === "paused" && !operations && (
            <button type="button" disabled={pending || guard.blocked || !hydrated} aria-describedby={guard.describedBy} onClick={() => run(WRITE_ACT.caseResume, () => resumeCase({ caseId: item.case_id, idempotencyKey: crypto.randomUUID() }))}
              className="min-h-11 rounded-lg bg-emerald-800 px-3 font-bold text-white disabled:opacity-60">Fortsetzen</button>
          )}
          {/* PAUSE-MOVE (AUT-403): only where an end is recorded; without one the pause already covers every day. */}
          {item.lifecycle === "paused" && item.expected_end && !operations && (
            <button type="button" onClick={() => { setError(null); setNewEnd(""); setMode("extend"); }} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg border border-stone-400 bg-white px-3 font-semibold disabled:opacity-60">Neues Ende</button>
          )}
          <button type="button" onClick={() => openForm("close")} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg border border-stone-400 bg-white px-3 font-semibold disabled:opacity-60">Fall abschliessen</button>
        </div>
      )}
      {mode === "extend" && item && (
        <form
          aria-label="Neues Ende der Pause"
          action={() => run(WRITE_ACT.casePauseEnd, () => extendPause({ caseId: item.case_id, expectedEnd: newEnd, idempotencyKey: crypto.randomUUID() }))}
          className="grid gap-2"
        >
          <label className="grid gap-1 text-xs font-semibold">
            Neues voraussichtliches Ende
            <input name="end" type="date" required value={newEnd} onChange={(e) => setNewEnd(e.target.value)} className={field} />
          </label>
          <p className="text-xs text-stone-600">Geplante Einsätze bis und mit diesem Tag werden ausgesetzt, spätere bleiben geplant.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={pending || guard.blocked || unavailable} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">
              {pending ? "Wird gespeichert …" : "Ende speichern"}
            </button>
            <button type="button" onClick={cancel} className="min-h-11 rounded-lg border border-stone-300 font-semibold">Abbrechen</button>
          </div>
        </form>
      )}
      {(mode === "pause" || mode === "close") && item && (
        <form
          aria-label={mode === "pause" ? "Fall pausieren" : "Fall abschliessen"}
          // PAUSE-MOVE-F2 (UXR-473): onSubmit, not a function `action`. React resets a form after its action, and a reset
          // puts a controlled <select> on its first enabled option while React still holds her reason (seen in CI e2e
          // 155911133557: «Anderer Grund» became «Spitalaufenthalt»). Without the reset every field keeps her entry.
          onSubmit={(e) => {
            e.preventDefault();
            const allowed = mode === "pause" ? PAUSE_REASONS : CLOSE_REASONS;
            const problem = reasonError(code, note, allowed);
            if (problem) return setError(problem);
            run(mode === "pause" ? WRITE_ACT.casePause : WRITE_ACT.caseClose, () => mode === "pause"
              ? pauseCase({ caseId: item.case_id, reasonCode: code, note, expectedEnd: end || null, idempotencyKey: crypto.randomUUID() })
              : closeCase({ caseId: item.case_id, reasonCode: code, note, idempotencyKey: crypto.randomUUID() }));
          }}
          className="grid gap-2"
        >
          <label className="grid gap-1 text-xs font-semibold">
            Grund
            <select name="code" required value={code} onChange={(e) => setCode(e.target.value)} className={field}>
              <option value="" disabled>– bitte wählen –</option>
              {(mode === "pause" ? PAUSE_REASONS : CLOSE_REASONS).map((r) => <option key={r} value={r}>{REASON_LABEL[r] ?? r}</option>)}
            </select>
          </label>
          {mode === "pause" && (
            <label className="grid gap-1 text-xs font-semibold">
              Voraussichtliches Ende (optional)
              <input name="end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={field} />
            </label>
          )}
          <label className="grid gap-1 text-xs font-semibold">
            Notiz (bei «Anderer Grund» nötig)
            <input name="note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
          </label>
          {mode === "close" && (
            <p className="text-xs text-stone-600">Alle künftigen geplanten Einsätze werden abgesagt; Berichte, Qualitätsereignisse und Abrechnungsfakten bleiben unverändert.</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={pending || guard.blocked || unavailable} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">
              {pending ? "Wird gespeichert …" : mode === "pause" ? "Pausieren" : "Abschliessen"}
            </button>
            <button type="button" onClick={cancel} className="min-h-11 rounded-lg border border-stone-300 font-semibold">Abbrechen</button>
          </div>
        </form>
      )}
    </section>
  );
}

/** Closed cases of the team, each reopenable with a reason (the J1 readiness check runs again before planning). */
/** TEAM-DEGRADE 2: null = could not be read; the list says so, and only an entry with an open form stays. */
export function ClosedCases({ items }: { items: CaseLifecycle[] | null }) {
  const shown = useLastLoaded(items) ?? [];
  const saved = useSavedAct(CLOSED_PLACE, items === null);
  if (items !== null && shown.length === 0) return null;
  return (
    <section aria-label="Abgeschlossene Fälle" className="mt-6 grid gap-2">
      <h2 className="text-sm font-bold uppercase tracking-wide text-secondary">Abgeschlossene Fälle</h2>
      {items === null && <PartNotLoaded testId="closed-cases-unavailable" text={CLOSED_CASES_NOT_LOADED} saved={saved} />}
      <ul className="grid gap-2">
        {shown.map((c) => <ClosedCase key={c.case_id} item={c} unavailable={items === null} />)}
      </ul>
    </section>
  );
}

function ClosedCase({ item, unavailable }: { item: CaseLifecycle; unavailable: boolean }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // F1-GUARD: after an ok reopen, the saved line while the carried render has not landed.
  const guard = useWriteGuard();
  if (unavailable && !open) return null;
  return (
    <li><article aria-label={`Abgeschlossen ${item.client_name ?? ""}`} className="rounded-xl bg-white p-3 text-sm shadow-sm">
      <p className="font-semibold">{item.client_name ?? "Klient:in"} · {item.team_name}</p>
      <p className="text-xs text-stone-600">Abgeschlossen: {REASON_LABEL[item.last_reason ?? ""] ?? item.last_reason}</p>
      {unavailable && <PartNotLoaded testId="closed-case-form-kept" text={FORM_KEPT} />}
      {error && <p role="alert" className="font-semibold text-rose-800">{error}</p>}
      <WriteCommittedLine guard={guard} />
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} disabled={guard.blocked} aria-describedby={guard.describedBy} className="mt-1 min-h-11 px-1 font-semibold underline underline-offset-4 disabled:opacity-60">Wiedereröffnen</button>
      ) : (
        // REOPEN-FORM-KEEP (TEAM-FOLLOWUPS): onSubmit, not a function `action`: React resets a form after its action
        // returns, so after a refusal her «Begründung» was gone (same fault as UXR-473). Now a refusal keeps it.
        <form method="post" onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
          if (pending) return; // REOPEN-FORM-KEEP: a second submit while the first runs sends nothing
          setPending(true);
          setError(null);
          const tap = guard.tap();
          const result = await reopenCase({ caseId: item.case_id, reason: String(f.get("reason") ?? ""), idempotencyKey: crypto.randomUUID() });
          setPending(false);
          if (!result.ok) return setError(result.error);
          guard.committed(tap, WRITE_ACT.caseReopen);
          markSavedAct(CLOSED_PLACE, WRITE_ACT.caseReopen, tap);
          setOpen(false); // stored: nothing left to keep if the next read fails
        }} className="mt-1 grid gap-2">
          <label className="grid gap-1 text-xs font-semibold">
            Begründung
            <input name="reason" required minLength={3} maxLength={500} className="min-h-11 rounded-lg border border-stone-300 bg-white px-2" />
          </label>
          <button type="submit" disabled={pending || guard.blocked || unavailable} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">Wiedereröffnen</button>
        </form>
      )}
    </article></li>
  );
}
