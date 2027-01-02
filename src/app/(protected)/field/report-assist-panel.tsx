"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  applyLabel,
  composeSummary,
  decideLine,
  decideSegment,
  discardPrompt,
  inputRecord,
  type LineDecision,
  openCount,
  signGate,
  type ReportAssist,
  type SignGate,
  unplacedHeading,
} from "@/features/field/report-assist";
import { UnsentBackLine, heldText, useUnsent, useUnsentState } from "@/lib/ui/unsent-text";
import { catchInterruption } from "@/features/field/action-failure";
import { decideReportDraftLine, proposeReportDraft, recordReportInput } from "@/features/field/report-draft-command";

// FIELD-NO-NET (AUT-396): a call that got no answer. The panel stays usable, nothing is claimed, her notes and the draft
// stay. Words PROPOSED by `eng`; `uxa` and `cra` decide at the gate.
const NO_ANSWER = {
  propose: "Verbindung unterbrochen. Es ist kein Entwurf angekommen. Deine Notizen sind noch da.",
  decide: "Verbindung unterbrochen. Ob dein Entscheid zu dieser Zeile gespeichert wurde, ist nicht bestätigt. Die Zeile bleibt hier offen.",
  apply: "Verbindung unterbrochen. Ob deine Notizen und Entscheide gespeichert wurden, ist nicht bestätigt. Der Entwurf ist noch da und steht noch nicht in der Zusammenfassung.",
} as const;

/**
 * BK-e2a part 2 (ADR-207): «Entwurf aus Notizen» on the carer's open report.
 * She types her own words; the draft proposes lines with their source and lists every sentence it did not use
 * («Nicht übernommen»). Each line and each sentence is decided on its own; there is no accept-all.
 * The decided text goes into the summary field; signing waits while anything is still open (CGR-213 (b), `uxa` variant)
 * and while a decided draft is not yet placed into the summary (UXR-251).
 * 2b-1 (ADR-210): typed notes never proposed keep signing waiting and «Entwurf verwerfen» is confirmed with the count of
 * what is dropped (CGR-260); the panel stays open while notes or a draft exist (UXR-252); true counts and outlined
 * per-line buttons (UXR-253); the apply button says «Entwurf abschliessen» when nothing goes in (UXR-254 (b)).
 */
export default function ReportAssistPanel({
  visitId,
  reportId,
  day,
  summary,
  onSummary,
  onSignGate,
}: {
  visitId: string;
  reportId: string;
  day: string;
  summary: string;
  onSummary: (text: string) => void;
  onSignGate: (g: SignGate) => void;
}) {
  // FIELD-TEXT-KEEP: her notes and the draft she was deciding on come back together, with her decisions; signing then
  // waits as before.
  const unsent = useUnsent();
  const place = `report-notes:${reportId}`;
  const [kept] = useState(() => unsent.held(place));
  const [notes, setNotes] = useState(heldText(kept, "notes") ?? "");
  const [assist, setAssist] = useState<ReportAssist | null>((kept?.assist as ReportAssist | undefined) ?? null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(heldText(kept, "notice"));
  // AI1 (ADR-227 point 2): one key per request. A second tap while it runs reuses it, so the database reserves one call.
  const proposeKey = useRef<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const unfinished = assist !== null || notes.trim().length > 0;
  useUnsentState(place, "Deine Notizen", useMemo(() => (unfinished ? { notes, assist, notice } : null), [unfinished, notes, assist, notice]));

  // CGR-260 (a): the gate follows the draft and the notes field.
  useEffect(() => onSignGate(signGate(assist, notes)), [assist, notes, onSignGate]);
  // A panel that goes away (sign form closed) takes its draft with it, so it must not leave signing blocked.
  useEffect(() => () => onSignGate({ kind: "clear" }), [onSignGate]);

  function update(next: ReportAssist | null) {
    setAssist(next);
    setConfirmDiscard(false);
  }

  // UXR-252: while notes or a draft exist the panel cannot be collapsed, so nothing the wait line names is hidden.
  const locked = unfinished;

  async function propose() {
    proposeKey.current ??= crypto.randomUUID();
    setPending(true);
    setError(null);
    setNotice(null);
    const key = proposeKey.current;
    const caught = await catchInterruption(() => proposeReportDraft({ visitId, day, text: notes, idempotencyKey: key }));
    proposeKey.current = null;
    setPending(false);
    if (caught.interrupted) return setError(NO_ANSWER.propose);
    const result = caught.result;
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNotice(result.notice ?? null);
    update(result.assist);
  }

  // BK-e2b (ADR-219): her notes and every decision are stored with the open report first; only then does the draft go
  // into the summary. If storing fails, the draft stays on screen (fail closed).
  async function apply() {
    if (!assist || openCount(assist) > 0) return;
    const record = inputRecord(assist);
    if (!record) return;
    setPending(true);
    setError(null);
    const caught = await catchInterruption(() => recordReportInput({ visitId, day, record, idempotencyKey: crypto.randomUUID() }));
    setPending(false);
    if (caught.interrupted) return setError(NO_ANSWER.apply);
    const res = caught.result;
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onSummary(composeSummary(summary, assist));
    update(null);
    setNotes("");
  }

  // ADR-216: a model line with a ledger row is decided in the ledger first; if that fails it stays open (fail closed).
  async function decide(i: number, decision: LineDecision) {
    if (!assist) return;
    const line = assist.lines[i];
    if (line?.suggestionId && decision !== "open") {
      setPending(true);
      setError(null);
      const { suggestionId, text } = line;
      const caught = await catchInterruption(() => decideReportDraftLine({ suggestionId, decision, text, idempotencyKey: crypto.randomUUID() }));
      setPending(false);
      if (caught.interrupted) return setError(NO_ANSWER.decide);
      const res = caught.result;
      if (!res.ok) {
        setError(res.error);
        return;
      }
    }
    update(decideLine(assist, i, decision));
  }

  const open = assist ? openCount(assist) : 0;

  return (
    <details
      open={expanded || locked}
      onToggle={(e) => setExpanded(e.currentTarget.open)}
      className="grid gap-2 rounded-lg border border-stone-300 bg-white p-2"
      data-testid="report-assist"
    >
      <summary
        onClick={(e) => {
          if (locked) e.preventDefault();
        }}
        aria-disabled={locked || undefined}
        className="min-h-11 cursor-pointer content-center font-semibold"
      >
        Entwurf aus Notizen
      </summary>
      <UnsentBackLine place={place} />

      {!assist && (
        <div className="grid gap-2">
          <label className="grid gap-1">
            <span className="text-xs font-semibold">Deine Notizen (eigene Worte, auch per Tastatur-Diktat)</span>
            <textarea
              data-testid="report-assist-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={8000}
              rows={4}
              className="rounded-lg border border-stone-300 bg-white p-2"
            />
          </label>
          <button
            type="button"
            data-testid="report-assist-propose"
            disabled={pending || notes.trim().length === 0}
            onClick={propose}
            className="min-h-11 rounded-lg border border-emerald-800 font-semibold text-emerald-900 disabled:opacity-60"
          >
            {pending ? "Wird erstellt …" : "Entwurf vorschlagen"}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" data-testid="report-assist-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-xs font-semibold text-rose-800">
          {error}
        </p>
      )}

      {notice && assist && (
        <p role="status" data-testid="report-assist-notice" className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs font-semibold text-amber-900">
          {notice}
        </p>
      )}

      {assist && (
        <div className="grid gap-2">
          <p data-testid="report-assist-origin" className="text-xs text-secondary">
            Herkunft: {assist.label}. Nur ein Vorschlag: du entscheidest jede Zeile.
          </p>

          {/* AUT-151 (ADR-211): recorded facts are context, read-only, no buttons; they are not added to the summary. */}
          {assist.context.length > 0 && (
            <section aria-label="Aus den erfassten Daten" data-testid="report-assist-context" className="grid gap-1 rounded-lg border border-stone-200 bg-stone-50 p-2">
              <h4 className="text-xs font-bold">Aus den erfassten Daten (nur zur Ansicht)</h4>
              <ul className="grid gap-1 text-sm">
                {assist.context.map((text, i) => (
                  <li key={i} className="whitespace-pre-wrap">{text}</li>
                ))}
              </ul>
            </section>
          )}

          {assist.lines.length > 0 && (
            <ul className="grid gap-2" aria-label="Vorgeschlagene Zeilen">
              {assist.lines.map((line, i) => (
                <li key={i} data-testid="report-assist-line" data-decision={line.decision} className="grid gap-1 rounded-lg border border-stone-200 p-2">
                  <p className="whitespace-pre-wrap">{line.text}</p>
                  <p className="text-xs text-secondary" data-testid="report-assist-source">
                    Quelle: {line.sources.map((id) => (assist.sourceText[id] ? `«${assist.sourceText[id]}»` : "erfasste Daten")).join(", ")}
                  </p>
                  {line.decision === "open" ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" data-testid="report-assist-take" disabled={pending} onClick={() => decide(i, "taken")} className="min-h-11 rounded-lg border border-emerald-800 bg-white font-semibold text-emerald-900">
                        Übernehmen
                      </button>
                      <button type="button" disabled={pending} onClick={() => decide(i, "dropped")} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
                        Verwerfen
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => decide(i, "open")} className="min-h-11 text-left text-xs font-semibold underline underline-offset-4">
                      {line.decision === "taken" ? "Übernommen" : "Verworfen"} · ändern
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {assist.unplaced.length > 0 && (
            <section aria-label="Nicht übernommen" data-testid="report-assist-unplaced" className="grid gap-2 rounded-lg border border-amber-400 bg-amber-50 p-2">
              <h4 data-testid="report-assist-unplaced-heading" className="text-xs font-bold">{unplacedHeading(assist)}</h4>
              <ul className="grid gap-2">
                {assist.unplaced.map((u) => (
                  <li key={u.id} data-testid="report-assist-segment" data-decision={u.decision} className="grid gap-1">
                    <p className="whitespace-pre-wrap">{u.text}</p>
                    {u.decision === "open" ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" data-testid="report-assist-insert" onClick={() => update(decideSegment(assist, u.id, "inserted"))} className="min-h-11 rounded-lg border border-emerald-800 bg-white font-semibold text-emerald-900">
                          Einfügen
                        </button>
                        <button type="button" onClick={() => update(decideSegment(assist, u.id, "omitted"))} className="min-h-11 rounded-lg border border-stone-300 bg-white font-semibold">
                          Bewusst weglassen
                        </button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => update(decideSegment(assist, u.id, "open"))} className="min-h-11 text-left text-xs font-semibold underline underline-offset-4">
                        {u.decision === "inserted" ? "Eingefügt" : "Bewusst weggelassen"} · ändern
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <button
            type="button"
            data-testid="report-assist-apply"
            disabled={open > 0 || pending}
            onClick={apply}
            className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60"
          >
            {applyLabel(assist)}
          </button>
          {confirmDiscard ? (
            <div role="group" aria-label="Entwurf verwerfen bestätigen" data-testid="report-assist-discard-confirm" className="grid gap-2 rounded-lg border border-rose-300 bg-rose-50 p-2">
              <p className="text-xs font-semibold text-rose-900">{discardPrompt(assist)}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => update(null)} className="min-h-11 rounded-lg border border-rose-300 bg-white font-semibold text-rose-900">
                  Ja, verwerfen
                </button>
                <button type="button" onClick={() => setConfirmDiscard(false)} className="min-h-11 rounded-lg border border-stone-300 bg-white font-semibold">
                  Zurück
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDiscard(true)} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
              Entwurf verwerfen
            </button>
          )}
        </div>
      )}
    </details>
  );
}
