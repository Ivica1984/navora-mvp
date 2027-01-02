"use client";

import { QUALIFICATION_NOT_RECORDED_TEXT, snapshotAuthor, type SnapshotObservation } from "@/features/field/authorship";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  correctReport,
  countersignReport,
  createReportDraft,
  returnReport,
  signAtCompletion,
  updateReportDraft,
  withdrawReportCorrection,
} from "@/features/field/report-commands";
import { returnConfirmation, reportView, type FieldReport } from "@/features/field/report";
import { signWaitText, type SignGate } from "@/features/field/report-assist";
import ReportAssistPanel from "./report-assist-panel";
import {
  RELOAD_PAGE_LABEL,
  reportInterruptionView,
  reportStateKey,
  settleFieldAction,
  type FieldActionResult,
  type ReportActionKind,
} from "@/features/field/action-failure";
import type { TakeInvoiceState } from "@/features/invoices/queries";
import { fieldInvoiceLine } from "@/features/invoices/rules";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { REPORT_ACT } from "@/features/field/write-acts";
import { REACH_READ_LABEL } from "@/features/field/reach";
import { useReloadPage } from "@/lib/ui/page-read";
import { useInterruptionPhase } from "@/lib/ui/reach";
import { WriteCommittedLine, joinDescribedBy, useWriteGuard } from "@/lib/ui/write-guard";
import { UnsentForm, heldText, useUnsent } from "@/lib/ui/unsent-text";

const TONE_CLASS = {
  open: "border-amber-500 bg-amber-50",
  waiting: "border-blue-500 bg-blue-50",
  final: "border-emerald-600 bg-emerald-50",
} as const;

function formatStamp(iso: string | null) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("de-CH", {
    timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(iso));
}

/**
 * F6: the visit report on a completed /field card. The draft is built by the server from
 * times, planned minutes, services and observations (no re-entry); the nurse may add a summary.
 */
export default function ReportSection({
  visitId,
  visitDate,
  visitStatus,
  report,
  invoice,
}: {
  /** BK-f (0156): the newest invoice row of a signed taken shift; one line, nothing to type. */
  invoice?: TakeInvoiceState;
  visitId: string;
  /** BK-e2a part 2: the day the report-draft command reads the report from. */
  visitDate?: string | null;
  visitStatus: string | null;
  report: FieldReport | null;
}) {
  const hydrated = useHydrated(); // TEAM-1-F3: write buttons not tappable before hydration
  const router = useRouter();
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();
  const reloadPage = useReloadPage();
  // FIELD-TEXT-KEEP: each form belongs to this version of the report; it opens again only where its act is still offered.
  const unsent = useUnsent();
  const placeOf = (kind: ReportActionKind) => (kind === "create" ? "report-create" : `report-${kind}:${report?.report_id ?? ""}:${report?.version ?? ""}`);
  const [mode, setMode] = useState<"idle" | "edit" | "correct" | "withdraw" | "return">(() => {
    const offered: readonly string[] = reportView(visitStatus, report)?.actions ?? [];
    return (["correct", "return"] as const).find((kind) => offered.includes(kind) && unsent.held(placeOf(kind)) !== null) ?? "idle";
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // FIELD-ERR-F1: an action that threw; `key` is the stored state the card showed when it threw (CGR-297 (1)).
  const [interrupted, setInterrupted] = useState<{ kind: ReportActionKind; key: string } | null>(null);
  const { phase, unreachable, checking } = useInterruptionPhase(interrupted);
  // BK-e2a part 2 (ADR-207): the summary in the sign form, so a decided draft can be placed into it;
  // whether signing waits for the draft: lines or sentences undecided, or decided but not yet placed (UXR-251).
  const [signSummary, setSignSummary] = useState<string | null>(() => heldText(unsent.held(placeOf("sign")), "summary"));
  const [draftGate, setDraftGate] = useState<SignGate>({ kind: "clear" });
  const draftWait = signWaitText(draftGate);

  const view = reportView(visitStatus, report);
  if (!view) return null;

  async function run(kind: ReportActionKind, call: () => Promise<FieldActionResult>) {
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    setInterrupted(null);
    const failedKey = reportStateKey(report);
    const tap = guard.tap();
    const outcome = await settleFieldAction(() => guard.track(call), "Bericht konnte nicht gespeichert werden.");
    setPending(false);
    if (outcome.kind === "interrupted") {
      // FIELD-ERR-F1: the button is free again, nothing is claimed, the stored state is reloaded; the form keeps its text
      // (AUT-256: the forms submit through onSubmit, so React's form-action reset never clears it).
      setInterrupted({ kind, key: failedKey });
      guard.read(() => router.refresh()); // FIELD-57014a reload-after-failure: no action render came back
      return;
    }
    if (outcome.kind === "refused") {
      setError(outcome.error);
      // CSR1 / CGR-02: a refusal means the report or its facts are not what the card shows; reload them.
      guard.read(() => router.refresh()); // FIELD-57014a reload-after-failure: no action render came back
      return;
    }
    guard.committed(tap, REPORT_ACT[kind]);
    setMode("idle");
  }

  /** AUT-256: submit without a form action, so a failed save never resets the typed text. */
  const submitWith = (kind: ReportActionKind, call: (form: FormData) => Promise<FieldActionResult>) =>
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      void run(kind, () => unsent.send(placeOf(kind), () => call(form)));
    };
  const shownInterruption = interrupted ? reportInterruptionView(interrupted.kind, interrupted.key, reportStateKey(report), phase, unreachable) : null;

  const summaryOf = (form: FormData) => {
    const text = String(form.get("summary") ?? "").trim();
    return text.length > 0 ? text : null;
  };

  return (
    <section
      aria-label="Bericht"
      data-testid="visit-report"
      className={`mt-3 grid gap-2 rounded-xl border-l-4 p-3 text-sm ${TONE_CLASS[view.tone]}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">Bericht</h3>
        <p data-testid="report-status" className="text-xs font-bold">{view.label}</p>
      </div>
      <WriteCommittedLine guard={guard} />

      {report?.summary && mode === "idle" && !(report.status === "draft" && view.actions.includes("sign")) && (
        <p className="whitespace-pre-wrap">{report.summary}</p>
      )}
      {report?.correction_reason && (
        <p className="text-xs text-secondary">Korrektur: {report.correction_reason}</p>
      )}
      {report?.signed_at && (
        <p className="text-xs text-secondary">
          Unterschrieben {formatStamp(report.signed_at)}
          {report.i_signed ? " von dir" : report.signed_by_name ? ` von ${report.signed_by_name}` : ""}
          {report.countersigned_at
            ? ` · gegengezeichnet ${formatStamp(report.countersigned_at)}${report.countersigned_by_name ? ` von ${report.countersigned_by_name}` : ""}`
            : ""}
        </p>
      )}
      {view.hint && <p className="text-xs text-secondary">{view.hint}</p>}
      {report?.status === "final" && invoice && fieldInvoiceLine(invoice.state, invoice.refusal_reason) && (
        <p data-testid="report-invoice-line" role="status" className="text-xs font-semibold">
          {fieldInvoiceLine(invoice.state, invoice.refusal_reason)}
        </p>
      )}
      {report?.returned && report.return_reason && (
        // F6R-7: the reason is shown only to the performer and the team's registered nurses (the database nulls it otherwise).
        <div data-testid="return-reason" className="grid gap-1 rounded-lg border border-amber-300 bg-white p-2 text-xs">
          <p>
            <span className="font-semibold">Zurückgegeben</span>
            {report.returned_at ? ` ${formatStamp(report.returned_at)}` : ""}
            {report.returned_by_name ? ` von ${report.returned_by_name}` : ""}:
          </p>
          <p className="whitespace-pre-wrap">{report.return_reason}</p>
          {report.returned_snapshot != null && (
            <details>
              <summary className="min-h-11 cursor-pointer content-center font-semibold underline underline-offset-4">
                Zurückgegebene Fassung ansehen
              </summary>
              <ReportFacts snapshot={report.returned_snapshot} />
            </details>
          )}
        </div>
      )}

      {shownInterruption && (
        <div role="alert" data-testid="command-interrupted" data-phase={phase}
          className={`grid gap-2 rounded-lg border p-2 font-semibold ${phase === "now" ? "border-rose-300 bg-rose-50 text-rose-800" : "border-amber-800 bg-amber-50 text-stone-900"}`}>
          <p>{shownInterruption.text}</p>
          {shownInterruption.reload && (
            <button
              type="button"
              data-testid="command-interrupted-reload"
              aria-disabled={checking || undefined}
              onClick={() => { if (!checking) reloadPage(); }}
              className="min-h-11 rounded-lg border border-rose-400 bg-white font-semibold"
            >
              {phase === "now" ? RELOAD_PAGE_LABEL : REACH_READ_LABEL}
            </button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 font-semibold text-rose-800">
          {error}
        </p>
      )}

      {view.actions.includes("create") && (
        <UnsentForm method="post"
          place={placeOf("create")}
          field="Zusammenfassung"
          onSubmit={submitWith("create", (form) => createReportDraft({ visitId, summary: summaryOf(form), idempotencyKey: crypto.randomUUID() }))}
          className="grid gap-2"
        >
          <SummaryField />
          <button type="submit" disabled={pending || guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">
            {pending ? "Wird gespeichert …" : "Berichtsentwurf erstellen"}
          </button>
          <p className="text-xs text-secondary">
            Zeiten, geplante Minuten, Leistungen und Beobachtungen übernimmt der Entwurf automatisch.
          </p>
        </UnsentForm>
      )}

      {mode === "edit" && report && (
        <UnsentForm method="post"
          place={placeOf("edit")}
          field="Zusammenfassung"
          onSubmit={submitWith("edit", (form) =>
            updateReportDraft({ reportId: report.report_id, summary: summaryOf(form), idempotencyKey: crypto.randomUUID() }),
          )}
          className="grid gap-2"
        >
          <SummaryField initial={report.summary ?? ""} />
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={pending || guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">
              {pending ? "Wird gespeichert …" : "Entwurf speichern"}
            </button>
            <button type="button" onClick={() => setMode("idle")} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
              Abbrechen
            </button>
          </div>
        </UnsentForm>
      )}

      {mode === "correct" && report && (
        <UnsentForm method="post"
          place={placeOf("correct")}
          field="Korrektur des Berichts"
          onSubmit={submitWith("correct", (form) =>
            correctReport({
              reportId: report.report_id,
              reason: String(form.get("reason") ?? ""),
              summary: summaryOf(form),
              idempotencyKey: crypto.randomUUID(),
            }),
          )}
          className="grid gap-2"
        >
          <label className="grid gap-1">
            <span className="text-xs font-semibold">Begründung der Korrektur</span>
            <textarea name="reason" required minLength={3} maxLength={300} rows={2} className="rounded-lg border border-stone-300 bg-white p-2" />
          </label>
          <SummaryField initial={report.summary ?? ""} />
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={pending || guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">
              {pending ? "Wird gespeichert …" : "Neue Fassung anlegen"}
            </button>
            <button type="button" onClick={() => setMode("idle")} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
              Abbrechen
            </button>
          </div>
          <p className="text-xs text-secondary">
            Die abgeschlossene Fassung bleibt unverändert; die neue Fassung wird erneut unterschrieben.
          </p>
        </UnsentForm>
      )}

      {mode === "idle" && report && view.actions.includes("sign") && (
        // F7: review and sign at completion, one confirmation; the summary is optional.
        <UnsentForm method="post"
          place={placeOf("sign")}
          field="Zusammenfassung"
          watch={signSummary}
          aria-label="Bericht prüfen und unterschreiben"
          onSubmit={submitWith("sign", (form) =>
            signAtCompletion({
              reportId: report.report_id,
              summary: summaryOf(form),
              previousSummary: report.summary ?? null,
              // CSR1 / CGR-02: the hash of exactly the facts shown below; the database signs only those.
              snapshotHash: report.snapshot_hash,
              idempotencyKey: crypto.randomUUID(),
            }),
          )}
          className="grid gap-2"
        >
          <ReportFacts snapshot={report.snapshot} />
          {visitDate && report.status === "draft" && report.i_am_performer && (
            <ReportAssistPanel
              visitId={visitId}
              reportId={report.report_id}
              day={visitDate}
              summary={signSummary ?? report.summary ?? ""}
              onSummary={setSignSummary}
              onSignGate={setDraftGate}
            />
          )}
          <SummaryField value={signSummary ?? report.summary ?? ""} onChange={setSignSummary} />
          <p className="text-xs text-secondary">
            Mit der Unterschrift bestätigst du die Angaben. Danach ist der Bericht nicht mehr änderbar. Du kannst auch später unterschreiben.
          </p>
          {/* UXR-254 (a): a live region that stays in the page, so a change of the wait line is announced, and the sign
              button is described by it. */}
          <div id={`report-sign-wait-${report.report_id}`} role="status" aria-live="polite">
            {draftWait && (
              <p data-testid="report-assist-sign-wait" className="text-xs font-semibold text-amber-900">
                {draftWait}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={pending || guard.blocked || draftWait !== null}
            aria-describedby={joinDescribedBy(draftWait && `report-sign-wait-${report.report_id}`, guard.describedBy)}
            className="min-h-12 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60"
          >
            {pending ? "Wird gespeichert …" : "Bericht unterschreiben"}
          </button>
        </UnsentForm>
      )}

      {mode === "idle" && report && view.actions.includes("withdraw") && (
        // CSR1 / CGR-24-W: one tap with a confirmation; no reason (nothing changed).
        <button
          type="button"
          data-testid="withdraw-correction"
          onClick={() => setMode("withdraw")} disabled={guard.blocked} aria-describedby={guard.describedBy}
          className="min-h-11 rounded-lg border border-stone-300 bg-white font-semibold disabled:opacity-60"
        >
          Korrektur zurückziehen
        </button>
      )}

      {mode === "withdraw" && report && (
        <div role="group" aria-label="Korrektur zurückziehen" className="grid gap-2">
          <p className="text-xs text-emerald-900/80">
            Die Korrektur wird zurückgezogen, ohne dass sich etwas ändert. Die abgeschlossene Fassung bleibt gültig; Zeiten
            und Beobachtungen sind wieder gesperrt. Nur möglich, solange in der Korrektur nichts geändert wurde.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="withdraw-correction-confirm"
              disabled={pending || guard.blocked} aria-describedby={guard.describedBy}
              onClick={() => run("withdraw", () => withdrawReportCorrection({ reportId: report.report_id, idempotencyKey: crypto.randomUUID() }))}
              className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60"
            >
              {pending ? "Wird gespeichert …" : "Zurückziehen"}
            </button>
            <button type="button" onClick={() => setMode("idle")} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
              Abbrechen
            </button>
          </div>
        </div>
      )}

      {mode === "return" && report && (
        // F6R-8: required reason; the confirmation names what happens.
        <UnsentForm method="post"
          place={placeOf("return")}
          field="Grund der Rückgabe"
          aria-label="Bericht zurückgeben"
          onSubmit={submitWith("return", (form) =>
            returnReport({ reportId: report.report_id, reason: String(form.get("reason") ?? ""), idempotencyKey: crypto.randomUUID() }),
          )}
          className="grid gap-2"
        >
          <label className="grid gap-1">
            <span className="text-xs font-semibold">Was muss korrigiert werden?</span>
            <textarea name="reason" required minLength={10} maxLength={500} rows={3} className="rounded-lg border border-stone-300 bg-white p-2" />
          </label>
          <p data-testid="return-confirmation" className="text-xs text-emerald-900/80">{returnConfirmation(report.signed_by_name, report.performer_access_ended === true)}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={pending || guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-amber-700 font-bold text-white disabled:opacity-60">
              {pending ? "Wird gespeichert …" : "Zurückgeben"}
            </button>
            <button type="button" onClick={() => setMode("idle")} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
              Abbrechen
            </button>
          </div>
        </UnsentForm>
      )}

      {mode === "idle" && report && view.actions.includes("countersign") && (
        // OBS1-4: the registered nurse sees the facts she countersigns, with the author of each observation.
        <ReportFacts snapshot={report.snapshot} />
      )}
      {mode === "idle" && report && view.actions.some((a) => a === "countersign" || a === "correct") && (
        <div className="grid grid-cols-2 gap-2">
          {view.actions.includes("countersign") && (
            <button
              type="button"
              disabled={pending || guard.blocked || !hydrated} aria-describedby={guard.describedBy}
              onClick={() => run("countersign", () => countersignReport({ reportId: report.report_id, idempotencyKey: crypto.randomUUID() }))}
              className="col-span-2 min-h-11 rounded-lg bg-blue-800 font-bold text-white disabled:opacity-60"
            >
              {pending ? "Wird gespeichert …" : "Gegenzeichnen"}
            </button>
          )}
          {view.actions.includes("return") && (
            <button
              type="button"
              onClick={() => setMode("return")} disabled={guard.blocked} aria-describedby={guard.describedBy}
              className="col-span-2 min-h-11 rounded-lg border border-amber-600 bg-white font-semibold text-amber-900 disabled:opacity-60"
            >
              Zurückgeben
            </button>
          )}
          {view.actions.includes("correct") && (
            <button type="button" onClick={() => setMode("correct")} disabled={guard.blocked} aria-describedby={guard.describedBy} className="col-span-2 min-h-11 rounded-lg border border-stone-300 bg-white font-semibold disabled:opacity-60">
              Bericht korrigieren
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** F7: what the draft took over from the visit, so the nurse can check it before signing (no re-entry). */
function ReportFacts({ snapshot }: { snapshot: unknown }) {
  const snap = (snapshot ?? {}) as {
    planned?: { start?: string | null; end?: string | null; a?: number | null; b?: number | null; c?: number | null };
    services?: string[];
    events?: { type: string; at: string }[];
    observations?: SnapshotObservation[];
  };
  const at = (type: string) => snap.events?.find((e) => e.type === type)?.at ?? null;
  const time = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)) : "–";
  const minutes = [["A", snap.planned?.a], ["B", snap.planned?.b], ["C", snap.planned?.c]]
    .filter(([, m]) => typeof m === "number" && m > 0).map(([k, m]) => `${k} ${m} min`).join(" · ");
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs" data-testid="report-facts">
      <dt className="font-semibold">Zeit</dt><dd>{time(at("started"))}–{time(at("completed"))}</dd>
      <dt className="font-semibold">Geplant</dt><dd>{minutes || "–"}</dd>
      <dt className="font-semibold">Leistungen</dt><dd>{snap.services?.length ? snap.services.join(", ") : "–"}</dd>
      <dt className="font-semibold">Beobachtungen</dt>
      <dd>
        {snap.observations?.length ? (
          <ul className="grid gap-1" aria-label="Beobachtungen im Bericht">
            {snap.observations.map((o, i) => {
              // OBS1-3/-4: who wrote it, as this version stored it; an older version says so, never a guessed name.
              const author = snapshotAuthor(o);
              return (
                <li key={i} className="whitespace-pre-wrap" data-testid="report-observation">
                  <span className="font-semibold">{time(o.recorded_at)}{o.handover ? " · Übergabe" : " · Beobachtung"}{o.edited ? " · geändert" : ""}:</span> {o.content}
                  <span className="block text-secondary" data-testid="report-observation-author">{author.stored ? `von ${author.text}` : author.text}</span>
                  {author.marker && (
                    <span className="block text-stone-700" data-testid="report-observation-marker">{QUALIFICATION_NOT_RECORDED_TEXT}</span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : "keine"}
      </dd>
    </dl>
  );
}

function SummaryField({ initial = "", value, onChange }: { initial?: string; value?: string; onChange?: (text: string) => void }) {
  const controlled = value !== undefined && onChange !== undefined;
  return (
    <label className="grid gap-1">
      <span className="text-xs font-semibold">Zusammenfassung (optional)</span>
      <textarea
        name="summary"
        maxLength={4000}
        rows={3}
        {...(controlled ? { value, onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value) } : { defaultValue: initial })}
        className="rounded-lg border border-stone-300 bg-white p-2"
      />
    </label>
  );
}
