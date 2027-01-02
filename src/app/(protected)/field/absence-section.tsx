"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type SyntheticEvent } from "react";
import { changeAbsence, proposeAfterAbsence, recordAbsence, takeOpenVisit } from "@/features/absence/commands";
import { proposalLines, releasedLine, type ProposalView } from "@/features/absence/after-absence";
import type { OpenVisit, TeamAbsence, TeamColleague } from "@/features/absence/queries";
import { ABSENCE_MESSAGES, absenceMemberLabel, earliestAbsenceStart, formatAbsencePeriod, knownByLabel, pastPlannedNotice } from "@/features/absence/rules";
import { offerMinutes } from "@/features/cover/rules";
import { MEMBER_OVERLAP_SELF_TEXT, memberOverlapAfterSave } from "@/features/visits/member-overlap-rules";
import { earliestTakeableToday, formatDayLabel, formatTime } from "@/features/field/rules";
import { OPEN_VISITS_UNQUALIFIED_TEXT, splitOpenVisits } from "@/features/field/qualification";
import { fieldStateKey, runFieldStep, type StepInterruption } from "@/features/field/action-failure";
import InterruptedAlert from "./interrupted-alert";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { WRITE_ACT } from "@/features/field/write-acts";
import { SavedActLine } from "@/components/feedback/PartNotLoaded";
import { markSavedAct, rememberingGuard, useSavedAct } from "@/lib/ui/saved-act";
import { useLastLoaded } from "@/lib/ui/use-last-loaded";
import { WriteCommittedLine, useWriteGuard } from "@/lib/ui/write-guard";

// FIELD-DEGRADE-1b: where the name of a saved act stands while the list that would show it could not be read.
const ABSENCE_PLACE = "field-absence";
const OPEN_VISITS_PLACE = "field-open-visits";

function useAbsenceRun() {
  const router = useRouter();
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // CGR-85 (cra 2026-10-28 09:30): a save that throws (lost connection) must not leave the dialog on
  // "Wird gespeichert …" with Escape and "Abbrechen" held (UX1-28). `pending` is reset in `finally`; the throw becomes
  // the generic `failed` refusal, shown where every refusal is shown. A retry is safe: an overlapping absence is
  // refused as `overlaps` (0046), so it cannot create a duplicate.
  async function run<R extends { ok: boolean; error?: string }>(act: string, fn: () => Promise<R>): Promise<R> {
    // AUT-363: the stored absence is not shown yet; nothing is sent again (the controls are disabled as well).
    if (guard.blocked) return { ok: false } as R;
    setPending(true);
    setError(null);
    const tap = guard.tap();
    let result: R;
    try {
      result = await guard.track(fn);
    } catch {
      result = { ok: false, error: ABSENCE_MESSAGES.failed } as R;
    } finally {
      setPending(false);
    }
    if (!result.ok) setError(result.error ?? null);
    if (!result.ok) guard.read(() => router.refresh()); // FIELD-57014a reload-after-failure: no action render came back
    else {
      guard.committed(tap, act);
      markSavedAct(ABSENCE_PLACE, act, tap);
    }
    return result;
  }
  return { pending, error, run, guard };
}

/**
 * ABS1 on /field: "Ich kann nicht arbeiten" in two taps (open, save; defaults: me, today, whole day), for a colleague of
 * the same team too. No reason field and no free text: NAVORA stores no reason for an absence.
 * ABS1-C6 (PO 2026-10-23 21:17): the start may be today or yesterday ("krank seit gestern"), no earlier. When the new
 * absence covers planned visits before today (`past_planned`, CGR-32), the confirmation names their number and links
 * to /team, where the team decides; they are not released.
 * UX1-6a (ADR-104): a compact outline control in the /field header (first viewport, two taps from the top); the form
 * opens over the page, so the next visit stays first on the page. UX1-25: as a native modal <dialog>.
 * UX1-28 (uxa UXR-18, ADR-107): while the save is pending the dialog cannot be dismissed (Escape and "Abbrechen" do
 * nothing), so the outcome (refusal or the CGR-32 notice) is always shown in the open dialog. UX1-29 (UXR-19): the
 * dialog is named by its visible heading, the words of the control that opened it. UX1-33 (UXR-25): focus follows
 * the result ("Schliessen" after the CGR-32 notice, "Speichern" after a refusal).
 * FIELD-DEGRADE-1b: `members` null means that they could not be read. What was read last stays offered, so an open dialog
 * keeps her entries (the database decides about every save); without any, the box on the page says whom to tell instead.
 */
export function AbsenceControl({ today, colleagues: members }: { today: string; colleagues: TeamColleague[] | null }) {
  const colleagues = useLastLoaded(members) ?? [];
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // TEAM-AUTOPLAN-3 R6: state 1 (released, at once) and state 2 (the proposal, its own command) of the result.
  const [released, setReleased] = useState<string | null>(null);
  const [proposal, setProposal] = useState<ProposalView | null>(null);
  const { pending, error, run, guard } = useAbsenceRun();
  const earliest = earliestAbsenceStart(today);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasPending = useRef(false);
  const headingId = useId();
  // UX1-28: while sending, Escape must not close the dialog. Cancelling the keydown stops the close request before
  // it starts (also where the browser would skip a repeated, cancelable "cancel" event); onCancel below is the
  // second guard.
  useEffect(() => {
    if (!pending) return;
    const holdEscape = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") e.preventDefault(); };
    window.addEventListener("keydown", holdEscape, true);
    return () => window.removeEventListener("keydown", holdEscape, true);
  }, [pending]);
  // UX1-33 (uxa UXR-25, ADR-109 addendum): focus follows the result. When the CGR-32 notice replaces the form, focus
  // moves to "Schliessen" in the open dialog, so a keyboard or screen-reader user lands on the notice, not the page.
  const showResult = notice !== null || released !== null;
  useEffect(() => {
    if (showResult) closeRef.current?.focus();
  }, [showResult]);
  // After a refused (or failed, CGR-85) save, focus returns to "Speichern", which was disabled while sending. `pending`
  // and `error` change in one render (useAbsenceRun), so the refusal is known when the save ends.
  useEffect(() => {
    if (pending) { wasPending.current = true; return; }
    if (!wasPending.current) return;
    wasPending.current = false;
    if (error) saveRef.current?.focus();
  }, [pending, error]);
  if (colleagues.length === 0) return null;
  // UX1-25 (uxa UXR-13): a native modal dialog. showModal() keeps Tab inside and makes the page inert; Escape closes it
  // without sending (the "cancel" event); every close returns focus to the trigger.
  const resetResult = () => { setNotice(null); setReleased(null); setProposal(null); };
  const openDialog = () => { resetResult(); setOpen(true); dialogRef.current?.showModal(); };
  const close = () => dialogRef.current?.close();
  const holdWhileSending = (e: SyntheticEvent<HTMLDialogElement>) => { if (pending) e.preventDefault(); };
  const onClosed = () => { setOpen(false); resetResult(); triggerRef.current?.focus(); };
  // The modal already makes the page inert; wrapping Tab at the ends keeps focus in the dialog instead of the browser UI.
  const keepTab = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key !== "Tab") return;
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea"))
      .filter((el) => !el.hasAttribute("disabled"));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  };

  return (
    <div data-testid="absence">
      {/* AUT-363: the trigger stays enabled. Every close returns focus to it (UX1-25), and a second, overlapping absence
          is refused by the database as `overlaps` (0046); in a reopened dialog «Speichern» is held back while the line
          shows. */}
      <button type="button" ref={triggerRef} onClick={openDialog} data-testid="absence-open"
        className="min-h-11 shrink-0 rounded-lg border border-white/80 px-3 text-sm font-semibold text-white">
        Ich kann nicht arbeiten
      </button>
      {/* F1-GUARD: an ok save without a notice closes the dialog; the saved line then stands next to the trigger.
          F1-FOCUS-ROW (UXR-427): its region stays mounted (quiet while the dialog shows the line), so the line is announced. */}
      <WriteCommittedLine guard={guard} className="mt-1" quiet={open} />
      <dialog ref={dialogRef} aria-labelledby={headingId} onClose={onClosed} onCancel={holdWhileSending} onKeyDown={keepTab}
        className="w-[calc(100%-2rem)] max-w-xl rounded-2xl bg-transparent p-0 backdrop:bg-black/50">
        {open && (
          <div className="grid gap-2 rounded-2xl border-l-4 border-sky-700 bg-sky-50 p-3 text-sm text-stone-900">
            <h2 id={headingId} className="text-base font-bold text-sky-950">Ich kann nicht arbeiten</h2>
            {!showResult ? (
              <form method="post" aria-label="Abwesenheit erfassen" className="grid gap-2" onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const [teamId, userId] = String(f.get("who") ?? "").split("|");
                const me = colleagues.find((c) => c.teamId === teamId && c.userId === userId)?.isMe ?? false;
                const v = (k: string) => (String(f.get(k) ?? "").trim() || null);
                void run(WRITE_ACT.absenceRecord, () => recordAbsence({
                  teamId, userId: me ? null : userId, from: v("from"), until: v("until"),
                  fromTime: v("fromTime"), untilTime: v("untilTime"), idempotencyKey: crypto.randomUUID(),
                })).then((r) => {
                  if (!r.ok) return;
                  const text = pastPlannedNotice(r.pastPlanned);
                  const freed = releasedLine(r.released);
                  if (!text && !freed) { close(); return; }
                  setNotice(text);
                  setReleased(freed);
                  // R3: the proposal is its own command; the dialog does not wait for it to show state 1. A replay
                  // (no absence id) runs no second proposal: the first one or the night run covers it.
                  if (!freed || !r.absenceId) return;
                  setProposal({ kind: "pending" });
                  proposeAfterAbsence({ absenceId: r.absenceId, idempotencyKey: crypto.randomUUID() })
                    .then((result) => setProposal(result ? { kind: "done", result } : { kind: "not_run" }))
                    .catch(() => setProposal({ kind: "not_run" }));
                });
              }}>
                <label className="grid gap-1">
                  <span className="font-semibold">Wer</span>
                  <select name="who" autoFocus className="min-h-11 rounded-lg border border-stone-300 bg-white px-2" defaultValue={colleagues[0] ? `${colleagues[0].teamId}|${colleagues[0].userId}` : ""}>
                    {colleagues.map((c) => (
                      <option key={`${c.teamId}|${c.userId}`} value={`${c.teamId}|${c.userId}`}>{c.name} · {c.teamName}</option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="grid gap-1"><span>Von</span>
                    <input type="date" name="from" defaultValue={today} min={earliest} className="min-h-11 rounded-lg border border-stone-300 bg-white px-2" /></label>
                  <label className="grid gap-1"><span>Bis</span>
                    <input type="date" name="until" defaultValue={today} min={today} className="min-h-11 rounded-lg border border-stone-300 bg-white px-2" /></label>
                  <label className="grid gap-1"><span>ab Uhrzeit (optional)</span>
                    <input type="time" name="fromTime" className="min-h-11 rounded-lg border border-stone-300 bg-white px-2" /></label>
                  <label className="grid gap-1"><span>bis Uhrzeit (optional)</span>
                    <input type="time" name="untilTime" className="min-h-11 rounded-lg border border-stone-300 bg-white px-2" /></label>
                </div>
                <p className="text-xs text-sky-950/80">Kein Grund nötig. Gilt für alle Teams der Person. Die Einsätze in dieser Zeit sind sofort im jeweiligen Team offen; Einsätze, die schon laufen, bleiben, wo sie sind.</p>
                <div className="flex gap-2">
                  <button type="submit" ref={saveRef} disabled={pending || guard.blocked} aria-describedby={guard.describedBy} data-testid="absence-save" className="min-h-11 flex-1 rounded-lg bg-sky-800 font-bold text-white disabled:opacity-60">
                    {pending ? "Wird gespeichert …" : "Speichern"}
                  </button>
                  <button type="button" onClick={close} disabled={pending} className="min-h-11 rounded-lg border border-sky-800 px-3 font-semibold disabled:opacity-60">Abbrechen</button>
                </div>
              </form>
            ) : (
              <>
                {notice !== null && (
                  <p role="status" data-testid="absence-past-planned" className="rounded-lg border border-amber-300 bg-amber-50 p-2 font-semibold text-amber-950">
                    {notice} · <Link href="/team" className="underline">Zum Team</Link>
                  </p>
                )}
                {released !== null && (
                  <div role="status" aria-live="polite" data-testid="absence-result" className="grid gap-1 rounded-lg border border-sky-300 bg-white p-2">
                    <p data-testid="absence-released" className="font-semibold">{released}</p>
                    {proposal !== null && (
                      <ul data-testid="absence-proposal" data-state={proposal.kind === "done" ? proposal.result.proposal : proposal.kind} className="grid gap-1">
                        {proposalLines(proposal).map((line) => <li key={line}>{line}</li>)}
                      </ul>
                    )}
                    <Link href="/team/tagesplan" className="flex min-h-11 items-center font-semibold underline underline-offset-4">Zum Tagesplan</Link>
                  </div>
                )}
                <button type="button" ref={closeRef} onClick={close} className="min-h-11 rounded-lg border border-sky-800 px-3 font-semibold">Schliessen</button>
              </>
            )}
            <WriteCommittedLine guard={guard} />
            {error && <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 font-semibold text-rose-800">{error}</p>}
          </div>
        )}
      </dialog>
    </div>
  );
}

/**
 * ABS1: the team's current and future absences; the absent member and the colleague who recorded it may withdraw or
 * shorten it. UX1-6 (ADR-104): below her visits of the day, unchanged in content.
 * FIELD-DEGRADE-1b: `all` null means that it could not be read; only what answers her last tap stays here.
 */
export function AbsenceList({ today, absences: all }: { today: string; absences: TeamAbsence[] | null }) {
  const absences = all ?? [];
  const saved = useSavedAct(ABSENCE_PLACE, all === null);
  const hydrated = useHydrated(); // TEAM-1-F3: write buttons not tappable before hydration
  const { pending, error, run, guard } = useAbsenceRun();
  const mine = absences.filter((a) => a.is_me);
  if (absences.length === 0 && !guard.shown && !saved && !(all === null && error)) return null;

  return (
    <section aria-label="Abwesenheit" data-testid="absence-list" className="mb-4 grid gap-2 rounded-2xl border-l-4 border-sky-700 bg-sky-50 p-3 text-sm">
      {mine.length > 0 && (
        <p data-testid="my-absence" className="font-semibold text-sky-950">
          Du bist abwesend: {mine.map((a) => formatAbsencePeriod(a.starts_at, a.ends_at)).join(", ")}. Deine Einsätze sind im Team offen.
        </p>
      )}
      <WriteCommittedLine guard={guard} />
      <SavedActLine act={saved} />
      {error && <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 font-semibold text-rose-800">{error}</p>}
      <ul aria-label="Abwesend im Team" className="grid gap-1">
        {absences.map((a) => (
          <li key={a.absence_id} className="grid gap-1 rounded-xl bg-white p-2">
            <span><strong>{absenceMemberLabel(a.member)}</strong> · {formatAbsencePeriod(a.starts_at, a.ends_at)}{!a.is_me && a.recorded_by_me ? " · von dir erfasst" : ""}{a.is_me && !a.recorded_by_me ? " · von einer Kollegin erfasst" : ""}</span>
            {a.may_change && (
              <form method="post" aria-label="Abwesenheit ändern" className="flex flex-wrap gap-2" onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const until = String(f.get("until") ?? "").trim() || null;
                const untilTime = String(f.get("untilTime") ?? "").trim() || null;
                void run(WRITE_ACT.absenceShorten, () => changeAbsence({ absenceId: a.absence_id, withdraw: false, until, untilTime, idempotencyKey: crypto.randomUUID() }));
              }}>
                <input type="date" name="until" required min={today} aria-label="Neues Ende" className="min-h-11 rounded-lg border border-stone-300 bg-white px-2" />
                <input type="time" name="untilTime" aria-label="Neues Ende Uhrzeit (optional)" className="min-h-11 rounded-lg border border-stone-300 bg-white px-2" />
                <button type="submit" disabled={pending || guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg border border-sky-800 px-3 font-semibold disabled:opacity-60">Verkürzen</button>
                <button type="button" disabled={pending || guard.blocked || !hydrated} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg border border-sky-800 px-3 font-semibold disabled:opacity-60"
                  onClick={() => void run(WRITE_ACT.absenceWithdraw, () => changeAbsence({ absenceId: a.absence_id, withdraw: true, until: null, untilTime: null, idempotencyKey: crypto.randomUUID() }))}>
                  Zurückziehen
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * ABS1 "Offen im Team": every planned visit of the team with nobody responsible (absence, removal, qualification
 * change, a plan without deputy, planned by hand). One tap to take, first wins. "kennt die Klientin" is a label,
 * not an assignment. A care assistant is not offered category B or needs-assessment visits.
 * FIELD-DEGRADE-1b: `stored` null means that it could not be read; only what answers her last tap stays here, no count.
 */
export function OpenVisitsSection({ open: stored, today, unqualifiedTeams = [] }: { open: OpenVisit[] | null; today: string; unqualifiedTeams?: string[] }) {
  const all = stored ?? [];
  const missing = stored === null;
  const saved = useSavedAct(OPEN_VISITS_PLACE, missing);
  const hydrated = useHydrated(); // TEAM-1-F3: write buttons not tappable before hydration
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [takenOverlap, setTakenOverlap] = useState(false);
  // FIELD-ERR-F2 (PO amendment 09:39, decision 3): a take that threw, and the stored open list at the failure.
  const [interrupted, setInterrupted] = useState<StepInterruption | null>(null);
  // F1-GUARD: after an ok take, the saved line while the carried render has not landed.
  // F1-GUARD-UX (UXR-426 variant 2): stays section-wide (no per-object server refusal confirmed for this list), and the
  // line says so.
  const guard = useWriteGuard({ holdsSection: true });
  // UX2-22 (uxa 16:10, po 16:24; ADR-124): visits of a team where her qualification is missing are not offered; when
  // nothing else is open, the section keeps its heading without a count, in `info`, and one line only.
  const { shown: open, withheld } = splitOpenVisits(all, unqualifiedTeams);
  if (open.length === 0 && withheld > 0) {
    return (
      <section aria-label="Offen im Team" data-testid="open-in-team" data-tone="info" className="mb-4 grid gap-1 rounded-2xl border border-stone-300 bg-stone-50 p-3 text-sm text-stone-700">
        <h2 className="font-bold text-stone-900">Offen im Team</h2>
        <p data-testid="open-in-team-unqualified">{OPEN_VISITS_UNQUALIFIED_TEXT}</p>
      </section>
    );
  }
  // FIELD-ERR-F2: the section stays while it shows an interruption, even when the reloaded list is empty.
  if (open.length === 0 && !interrupted && !guard.shown && !saved && !(missing && error)) return null;
  const openKey = fieldStateKey(all.map((o) => o.visit_id));
  // UX1-6a: while collapsed, the earliest visit of today she may take stays one tap away in the header.
  const first = expanded ? null : earliestTakeableToday(open, today);

  // PLAN3-16 (ADR-161): `shown` is whether her overlap line ("überschneidet sich mit deinem Einsatz …") was on screen
  // at the take; the server's fact (any team) is stated after the take when it was not. Never a refusal.
  async function take(visitId: string, shown: boolean) {
    setTakenOverlap(false);
    const outcome = await runFieldStep(
      "take",
      openKey,
      () => takeOpenVisit({ visitId, idempotencyKey: crypto.randomUUID(), memberOverlapShown: shown }),
      { setPending: (on) => setPending(on ? visitId : null), setError, setInterrupted, refresh: () => router.refresh(), guard: rememberingGuard(guard, OPEN_VISITS_PLACE) },
      { refreshOnRefusal: true },
    );
    if (outcome.kind === "done") {
      const result = outcome.result;
      if (result.ok) setTakenOverlap(memberOverlapAfterSave(shown, result.memberOverlap));
    }
  }

  return (
    <section aria-label="Offen im Team" data-testid="open-in-team" className="mb-4 grid gap-2 rounded-2xl border-l-4 border-orange-600 bg-orange-50 p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-orange-950">Offen im Team{missing ? "" : ` (${open.length})`}</h2>
        {!missing && <button type="button" aria-expanded={expanded} aria-controls="offen-im-team-liste" data-testid="open-in-team-toggle"
          onClick={() => setExpanded((x) => !x)} className="min-h-11 rounded-lg border border-orange-700 bg-white px-3 font-semibold text-orange-950">
          {expanded ? "Weniger anzeigen" : "Alle anzeigen"}
        </button>}
      </div>
      <SavedActLine act={saved} />
      <InterruptedAlert interruption={interrupted} currentKey={openKey} notLoaded={missing} />
      <WriteCommittedLine guard={guard} />
      {error && <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 font-semibold text-rose-800">{error}</p>}
      {takenOverlap && (
        <p role="status" data-testid="member-overlap-after-save" data-tone="info" className="rounded-lg border border-stone-300 bg-white p-2 text-stone-700">
          {MEMBER_OVERLAP_SELF_TEXT}
        </p>
      )}
      {first && (
        <div data-testid="open-visit-next" className="flex items-center justify-between gap-2 rounded-xl bg-white p-2">
          <p className="min-w-0 wrap-anywhere font-semibold">
            Heute · {formatTime(first.time_start) ?? "Zeit offen"}{first.time_end ? `–${formatTime(first.time_end)}` : ""} · {first.client_name ?? "Klient:in"}
          </p>
          <button type="button" disabled={pending !== null || guard.blocked || !hydrated} aria-describedby={guard.describedBy} onClick={() => take(first.visit_id, false)}
            className="min-h-11 shrink-0 rounded-lg bg-orange-700 px-3 font-bold text-white disabled:opacity-60">
            {pending === first.visit_id ? "Wird gespeichert …" : "Übernehmen"}
          </button>
        </div>
      )}
      {expanded && !missing && (
      <ul id="offen-im-team-liste" className="grid gap-2" aria-label="Offene Einsätze">
        {open.map((o) => {
          const known = knownByLabel(o.known_by);
          return (
            <li key={o.visit_id} className="grid gap-1 rounded-xl bg-white p-2" data-testid="open-visit">
              <p className="font-semibold">
                {formatDayLabel(o.visit_date)} · {formatTime(o.time_start) ?? "Zeit offen"}{o.time_end ? `–${formatTime(o.time_end)}` : ""}
              </p>
              <p>{o.client_name ?? "Klient:in"} · Team {o.team_name} · {o.services_provided?.join(", ") || "–"} · {offerMinutes(o.planned_minutes_a, o.planned_minutes_b, o.planned_minutes_c)}{o.is_needs_assessment ? " · Bedarfsabklärung" : ""}</p>
              {known && <p className="text-xs font-semibold text-emerald-800">{known}</p>}
              {o.overlaps_my_visit && (
                <p className="text-xs font-semibold text-amber-800">überschneidet sich mit deinem Einsatz {formatTime(o.overlaps_my_visit)}</p>
              )}
              {o.may_take ? (
                <button type="button" disabled={pending !== null || guard.blocked || !hydrated} aria-describedby={guard.describedBy} onClick={() => take(o.visit_id, Boolean(o.overlaps_my_visit))}
                  className="min-h-11 rounded-lg bg-orange-700 font-bold text-white disabled:opacity-60">
                  {pending === o.visit_id ? "Wird gespeichert …" : "Übernehmen"}
                </button>
              ) : (
                <p className="text-xs text-stone-600">Nur für eine Pflegefachperson, oder du bist zu dieser Zeit abwesend.</p>
              )}
            </li>
          );
        })}
      </ul>
      )}
    </section>
  );
}
