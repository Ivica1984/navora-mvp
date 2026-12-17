"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { recordQualityEvent, setQualityEventStatus, setQualityHold } from "@/features/quality/commands";
import { HOLD_MEANING, NO_TYPES_NOTICE, SEVERITIES, SEVERITY_LABEL, canTakeOver, eventStatusText, isSerious } from "@/features/quality/rules";
import type { FieldQuality, QualityEventType } from "@/features/quality/queries";
import { HOLD_CONSEQUENCE } from "@/features/field/rules";
import { fieldStateKey, runFieldStep, type FieldStepKind, type StepInterruption } from "@/features/field/action-failure";
import InterruptedAlert from "./interrupted-alert";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { QUALITY_TYPES_INSTEAD, QUALITY_TYPES_NOT_LOADED } from "@/features/field/not-loaded";
import { useLastLoaded } from "@/lib/ui/use-last-loaded";
import { WriteCommittedLine, useWriteGuard } from "@/lib/ui/write-guard";
import { UnsentForm, useUnsent } from "@/lib/ui/unsent-text";

/** AUT-256 / FIELD-ERR-F2: submit without a form action, so a throw or refusal never resets the typed text. */
const onSubmitForm = (handle: (form: FormData) => void) => (event: React.FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  handle(new FormData(event.currentTarget));
};

/**
 * QG1 on the /field card: events and holds of this visit, report an event (clinically approved
 * types only, D-16), and set a quality hold with a reason. Lifting a hold is for coach/admin.
 * CSR1 / CGR-13: the hold is labelled "Abrechnungssperre" (billing hold), so nobody reads it as a stop of care.
 */
export default function QualitySection({
  visitId,
  items,
  types: typesRead,
  holdRequested = false,
  onHoldClosed,
}: {
  visitId: string;
  items: FieldQuality[];
  /** null: the list could not be read (FIELD-DEGRADE-1b); an open form keeps the one read last. */
  types: QualityEventType[] | null;
  /** UX1-8 (ADR-104): "Abrechnungssperre setzen" was chosen in the card's "Mehr" menu (second tap). */
  holdRequested?: boolean;
  onHoldClosed?: () => void;
}) {
  const router = useRouter();
  const types = useLastLoaded(typesRead);
  // FIELD-TEXT-KEEP: a form she had open when the error page came opens again, where its act is still offered.
  const unsent = useUnsent();
  const [mode, setMode] = useState<"idle" | "event" | "hold">(() => {
    if (types && types.length > 0 && unsent.held("quality-event")) return "event";
    const held = items.some((i) => i.kind === "hold" && i.status === "open");
    return !held && unsent.held("quality-hold") ? "hold" : "idle";
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const events = items.filter((i) => i.kind === "event");
  const openHold = items.find((i) => i.kind === "hold" && i.status === "open");

  // FIELD-ERR-F2: a step that threw, and the stored events and holds of this visit at the failure (CGR-297 (1)).
  const [interrupted, setInterrupted] = useState<StepInterruption | null>(null);
  const stateKey = fieldStateKey(items.map((i) => [i.kind, i.id, i.status]));
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();

  async function run(kind: FieldStepKind, call: () => Promise<{ ok: boolean; error?: string }>) {
    const outcome = await runFieldStep(kind, stateKey, call, { setPending, setError, setInterrupted, refresh: () => router.refresh(), guard });
    if (outcome.kind !== "done") return;
    setMode("idle");
    onHoldClosed?.();
  }
  const showHold = (mode === "hold" || (holdRequested && mode === "idle")) && !openHold;
  const closeHold = () => { setMode("idle"); onHoldClosed?.(); };

  return (
    <section aria-label="Qualität" data-testid="quality" className="mt-3 grid gap-2 rounded-xl border border-stone-200 p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">Qualität</h3>
        {openHold && (
          <span data-testid="quality-hold" className="rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-900">
            Abrechnungssperre
          </span>
        )}
      </div>
      {openHold && (
        // CSR1 / CGR-13 (until D-16): a hold blocks billing only; it is never shown as a stop of care.
        <p className="text-xs text-rose-900" data-testid="quality-hold-meaning">
          Abrechnungssperre: {openHold.label} · {HOLD_MEANING} Aufheben: Coach oder Admin.
        </p>
      )}

      {events.length > 0 && (
        <ul className="grid gap-1" aria-label="Qualitätsereignisse">
          {events.map((e) => (
            <li key={e.id}>
              <EventRow event={e} onRun={(kind, call) => void run(kind, call)} pending={pending} blocked={guard.blocked} describedBy={guard.describedBy} />
            </li>
          ))}
        </ul>
      )}

      <InterruptedAlert interruption={interrupted} currentKey={stateKey} />
      <WriteCommittedLine guard={guard} />
      {error && (
        <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 font-semibold text-rose-800">
          {error}
        </p>
      )}

      {/* UX1-9 (PO decision): "Ereignis melden" stays one tap, an outline button on the card (QG1). UX1-8: the hold is set
          from the card's "Mehr" menu (two taps, consequence stated first); command, audit and refusals unchanged. */}
      {mode === "idle" && !showHold && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setMode("event")} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg border-2 border-emerald-800 bg-white font-semibold disabled:opacity-60">
            Ereignis melden
          </button>
        </div>
      )}

      {mode === "event" &&
        (types === null || types.length === 0 ? (
          <div className="grid gap-2">
            {types === null
              ? <p data-testid="types-not-loaded" data-tone="warning" className="rounded-lg bg-amber-50 p-2 text-amber-900">{QUALITY_TYPES_NOT_LOADED} {QUALITY_TYPES_INSTEAD}</p>
              : <p data-testid="no-types" className="rounded-lg bg-amber-50 p-2 text-amber-900">{NO_TYPES_NOTICE}</p>}
            <button type="button" onClick={() => setMode("idle")} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
              Schliessen
            </button>
          </div>
        ) : (
          <UnsentForm method="post"
            place="quality-event"
            field="Notiz zum Ereignis"
            onSubmit={onSubmitForm((form) =>
              void run("quality_event", () =>
                unsent.send("quality-event", () => recordQualityEvent({
                  visitId,
                  typeCode: String(form.get("type") ?? ""),
                  severity: String(form.get("severity") ?? ""),
                  note: String(form.get("note") ?? ""),
                  idempotencyKey: crypto.randomUUID(),
                })),
              ),
            )}
            className="grid gap-2"
          >
            <label className="grid gap-1">
              <span className="text-xs font-semibold">Ereignis</span>
              <select name="type" required className="min-h-11 rounded-lg border border-stone-300 bg-white px-2">
                {types.map((t) => (
                  <option key={t.code} value={t.code}>{t.label}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              <span className="text-xs font-semibold">Schweregrad</span>
              <select name="severity" required defaultValue="medium" className="min-h-11 rounded-lg border border-stone-300 bg-white px-2">
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>{SEVERITY_LABEL[s]}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              <span className="text-xs font-semibold">Notiz (optional)</span>
              <textarea name="note" maxLength={2000} rows={2} className="rounded-lg border border-stone-300 bg-white p-2" />
            </label>
            <FormButtons pending={pending} blocked={guard.blocked} describedBy={guard.describedBy} label="Ereignis speichern" onCancel={() => setMode("idle")} />
          </UnsentForm>
        ))}

      {showHold && (
        <UnsentForm method="post"
          place="quality-hold"
          field="Begründung für die Abrechnungssperre"
          aria-label="Abrechnungssperre setzen"
          ref={scrollNear}
          onSubmit={onSubmitForm((form) =>
            void run("quality_hold", () => unsent.send("quality-hold", () => setQualityHold({ visitId, reason: String(form.get("reason") ?? ""), idempotencyKey: crypto.randomUUID() }))),
          )}
          className="grid gap-2"
        >
          <p data-testid="more-consequence" className="font-semibold">{HOLD_CONSEQUENCE}</p>
          <label className="grid gap-1">
            <span className="text-xs font-semibold">Begründung für die Abrechnungssperre</span>
            <textarea name="reason" required minLength={3} maxLength={500} rows={2} className="rounded-lg border border-stone-300 bg-white p-2" />
          </label>
          <FormButtons pending={pending} blocked={guard.blocked} describedBy={guard.describedBy} label="Sperre setzen" onCancel={closeHold} />
          <p className="text-xs text-secondary">{HOLD_MEANING} Aufheben: Coach oder Admin, mit Begründung.</p>
        </UnsentForm>
      )}
    </section>
  );
}

/** UX1-8: the form opened from "Mehr" may sit above the menu; bring it into view once (stable ref callback). */
function scrollNear(el: HTMLElement | null) {
  el?.scrollIntoView({ block: "nearest" });
}

function EventRow({
  event,
  onRun,
  pending,
  blocked = false,
  describedBy,
}: {
  event: FieldQuality;
  onRun: (kind: FieldStepKind, call: () => Promise<{ ok: boolean; error?: string }>) => void;
  pending: boolean;
  /** AUT-363: the section's saved line shows; the event's write controls are held back. */
  blocked?: boolean;
  /** F1-FOCUS-ROW (UXR-428): the section guard's `describedBy` (the saved line while `blocked`). */
  describedBy?: string;
}) {
  const hydrated = useHydrated(); // TEAM-1-F3: write buttons not tappable before hydration
  const unsent = useUnsent();
  const place = `quality-close:${event.id}`;
  const [closing, setClosing] = useState(() => event.status !== "closed" && unsent.held(place) !== null);
  return (
    <div data-testid="quality-event" className={`rounded-lg p-2 ${isSerious(event.severity) ? "bg-rose-50" : "bg-stone-50"}`}>
      <p>
        <span className="font-semibold">{event.label}</span> · {SEVERITY_LABEL[event.severity as keyof typeof SEVERITY_LABEL] ?? event.severity} ·{" "}
        <span data-testid="event-status">{eventStatusText(event)}</span>
        {event.own ? " · von dir" : event.person_name ? ` · von ${event.person_name}` : ""}
      </p>
      {event.status !== "closed" && !closing && (
        <div className="mt-1 flex gap-2">
          {event.status === "open" && (
            <button type="button" disabled={pending || blocked || !hydrated} aria-describedby={describedBy} className="min-h-10 px-2 font-semibold underline underline-offset-4 disabled:opacity-60"
              onClick={() => onRun("quality_status", () => setQualityEventStatus({ eventId: event.id, status: "in_review", note: "", idempotencyKey: crypto.randomUUID() }))}>
              In Prüfung nehmen
            </button>
          )}
          {canTakeOver(event) && (
            <button type="button" disabled={pending || blocked || !hydrated} aria-describedby={describedBy} data-testid="event-take-over" className="min-h-10 px-2 font-semibold underline underline-offset-4 disabled:opacity-60"
              onClick={() => onRun("quality_status", () => setQualityEventStatus({ eventId: event.id, status: "in_review", note: "", idempotencyKey: crypto.randomUUID() }))}>
              Übernehmen
            </button>
          )}
          <button type="button" onClick={() => setClosing(true)} disabled={blocked} aria-describedby={describedBy} className="min-h-10 px-2 font-semibold underline underline-offset-4 disabled:opacity-60">
            Abschliessen
          </button>
        </div>
      )}
      {closing && (
        <UnsentForm method="post"
          place={place}
          field="Abschlussnotiz"
          onSubmit={onSubmitForm((form) =>
            onRun("quality_status", () =>
              unsent.send(place, () => setQualityEventStatus({ eventId: event.id, status: "closed", note: String(form.get("note") ?? ""), idempotencyKey: crypto.randomUUID() })),
            ),
          )}
          className="mt-1 grid gap-1"
        >
          <label className="grid gap-1">
            <span className="text-xs font-semibold">Abschlussnotiz</span>
            <textarea name="note" required minLength={3} maxLength={1000} rows={2} className="rounded-lg border border-stone-300 bg-white p-2" />
          </label>
          <FormButtons pending={pending} blocked={blocked} describedBy={describedBy} label="Ereignis abschliessen" onCancel={() => setClosing(false)} />
        </UnsentForm>
      )}
    </div>
  );
}

function FormButtons({ pending, blocked = false, describedBy, label, onCancel }: {
  pending: boolean;
  blocked?: boolean;
  /** F1-FOCUS-ROW (UXR-428): the section guard's `describedBy` (the saved line while `blocked`). */
  describedBy?: string;
  label: string;
  onCancel: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {/* AUT-363: held back while the saved line of the section shows (the stored act is not rendered yet). */}
      <button type="submit" disabled={pending || blocked} aria-describedby={describedBy} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">
        {pending ? "Wird gespeichert …" : label}
      </button>
      <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
        Abbrechen
      </button>
    </div>
  );
}
