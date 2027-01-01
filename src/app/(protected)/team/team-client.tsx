"use client";

import NotLoaded from "@/components/feedback/NotLoaded";
import CardHead, { CARD_BADGE_CLASS } from "@/components/layout/CardHead";
import PartNotLoaded from "@/components/feedback/PartNotLoaded";
import { markSavedAct, useSavedAct } from "@/lib/ui/saved-act";
import { CONTINUITY_NOT_LOADED, GP_NOTICES_NOT_LOADED, PLAN_BASIS_NOT_LOADED, casePartLines, type CasePart } from "@/features/team/section-reads";
import { SIDE_LIST_NAME, teamNoticeLines, type SideList } from "@/features/team/side-lists";
import AdmissionSection from "./admission-section";
import { ErrorText } from "./error-text";
import { SuccessorItems, TeamHandover } from "./contract-end-section";
import { caseRefLabel, caseReference, continuityAnchorId, type Leaver, type SuccessorItem } from "@/features/contract-end/rules";
import type { LeaverOpenReport } from "@/features/contract-end/queries";
import type { TeamAdmissionView } from "@/features/admission/queries";
import Link from "next/link";
import { PAGE_LABEL } from "@/lib/auth/nav";
import { memberNumbers, pickerMemberLabel, teamPickerOptions } from "@/features/team/member-label";
import { suggestionsLink, teamLookbackEntry, type TeamLookbackStop } from "@/features/ai/labels";
import SignalBanner from "@/components/signals/SignalBanner";
import { SignalRunLineView, useSignalRunState } from "@/components/signals/SignalRunLine";
import type { TeamRunState } from "@/features/signals/run-health";
import OverlapNote, { OverlapAfterSave, slotFromForm, useOverlapNote, type OverlapSlot } from "@/components/visits/OverlapNote";
import { SavedAfterSave } from "@/components/visits/SavedAfterSave";
import { clientOverlapLine, overlapAfterSave, overlapNote, savedSentence } from "@/features/visits/overlap-rules";
import MemberOverlapNote, { MemberOverlapAfterSave, useMemberOverlapNote } from "@/components/visits/MemberOverlapNote";
import { memberOverlapAfterSave, memberOverlapNote } from "@/features/visits/member-overlap-rules";
import type { OutsideWatchedVisit, SignalRow } from "@/features/signals/rules";
import type { SignalLoad } from "@/features/signals/banner-state";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import ShiftOffersSection from "./shift-offers-section";
import InvoiceDraftsSection from "./invoice-drafts-section";
import type { TeamInvoiceRow, TeamPriceRow } from "@/features/invoices/queries";
import type { TeamShiftOffer } from "@/features/orders/team-queries";
import { addCarePlanItem, completeCaseTask, decideMatchingRequest, planVisit, removePlannedVisit, rescheduleVisit, retireCarePlanItem, setPrimaryNurse } from "@/features/team/commands";
import { settleAction } from "@/features/team/settle-action";
import { returnReferralFacts, returningOfferText, reviewTaskLabel, type ReturnReferralFacts } from "@/features/returning/rules";
import {
  DECLINE_REASONS,
  DECLINE_REASON_LABEL,
  PLAN_FLAG_LABEL,
  QUALIFICATION_LABEL,
  declineError,
  formatContinuity,
  formatMinutesByCategory,
  formatResponseDue,
  formatWeeklyHours,
  memberLabel,
  minutesFromForm,
  sortVisitAlerts,
  visitAlertHandling,
  CLEARANCE_SUMMARY,
  CLEARANCE_TEXT,
  PROVISIONAL_NOTE,
  SIGNAL_POINTER,
  VISIT_ALERT_FRAME_CLASS,
  alertRepeatsSignal,
  visitAlertFrame,
} from "@/features/team/rules";
import { splitSignals } from "@/features/signals/rules";
import { SETTINGS_ITEM } from "@/lib/auth/nav";
import { PRIORITY_LABEL, alertFlagLabels, formatAge } from "@/features/operations/exceptions";
import { MEDICAL_ORDER_LABEL, TASK_LABEL, needChangedText, servicesWithSource, urgencyBadgeClass, urgencyWithSource } from "@/features/intake/rules";
import type { ClientOverlapRow, ContinuityRow, TeamCase, TeamOffer, TeamVisitAlert } from "@/features/team/queries";
import type { BillingPreviewRow } from "@/features/billing/queries";
import BillingPreview from "@/components/billing/billing-preview";
import InterruptionFollowupForm from "@/components/lifecycle/InterruptionFollowupForm";
import CaseLifecycleControls, { ClosedCases } from "./case-lifecycle";
import AutoPlan, { type ScheduledItem } from "./auto-plan";
import AssessmentSection from "./assessment-section";
import PlanAssessmentBasis from "./plan-assessment-basis";
import PlanReviewButton from "./plan-review-button";
import { RECORD_ANCHOR_PREFIX, currentRecord, formatDate, reviewOffered, type CaseAssessments, type Instrument } from "@/features/assessment/rules";
import type { PlanStatus } from "@/features/planning/queries";
import type { CaseLifecycle } from "@/features/lifecycle/queries";
import { RESPONSIBLE_ABSENT_NOTE } from "@/features/lifecycle/rules";
import { RELEASED_ON_MOVE, formatDayLabel, shiftDay, todayInZurich } from "@/features/field/rules";
import { getVisitStatusLabel } from "@/features/visits/types";
import { recordGpInformed } from "@/features/gp/commands";
import { OUTSIDE_LABEL, REACH_GAP_TEXT, TEAM_STATUS_NOTE, allReachable, statusText } from "@/features/push/rules";
import type { TeamPushRow } from "@/features/push/queries";
import OutsideWatchedVisits from "@/components/signals/OutsideWatchedVisits";
import { GP_CHANNELS, GP_CHANNEL_LABEL, GP_MESSAGES, gpInformedText, informedOnProblem, latestNoticeByCase, type GpNotice } from "@/features/gp/rules";
import { TEAM_OFFERS_ANCHOR, TEAM_OFFERS_HEADING } from "@/features/field/todo";
import HintsUnavailableNotice from "@/components/visits/HintsUnavailableNotice";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { markCommittedWrite, useElapsed } from "@/lib/ui/committed-write";
import { StaleViewLine } from "@/components/layout/stale-view-line";
import { WRITE_ACT } from "@/features/field/write-acts";
import { RenderMarkerProvider, WriteCommittedLine, joinDescribedBy, useWriteGuard } from "@/lib/ui/write-guard";
import { instantOrClock, useServerInstant } from "@/lib/ui/use-render-instant";
import { OFFER_DECLINED_LINE, OFFER_TAKEN_LINE, STALE_AFTER_WRITE_SECONDS, WRITE_UNKNOWN_LINE } from "@/lib/ui/stale-view-text";

// TEAM-HOURS-HYDRATE: `now` is the server's render instant until hydration (`useServerInstant`), then the device clock.
function hoursSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 3_600_000));
}

const CASE_PARTS_ID = "case-parts";

export default function TeamClient({
  offers,
  cases,
  continuity,
  billing,
  month,
  lifecycle,
  planStatus,
  visitAlerts = [],
  visitAlertsUnavailable = false,
  signals,
  runState = [],
  gpNotices = [],
  pushStatus = [],
  outsideWatched = [],
  admissions = [],
  leavers = [],
  leaverReports = {},
  successorItems = [],
  assessments = {},
  instruments = [],
  openSuggestions = null,
  lookbackStops = [],
  missingLists = [],
  shiftOffers = [],
  invoiceDrafts = [],
  teamPrices = [],
  clientOverlaps = [],
  renderedAt,
}: {
  offers: TeamOffer[];
  cases: TeamCase[];
  /** TEAM-DEGRADE 2 (ADR-266): here and below, null = could not be read; the part says so and the page stays. */
  continuity: ContinuityRow[] | null;
  billing: BillingPreviewRow[] | null;
  month: string;
  lifecycle: CaseLifecycle[] | null;
  planStatus: PlanStatus[];
  visitAlerts?: TeamVisitAlert[];
  /** PERF1 (CGR-272): team_visit_alerts could not be loaded; show the notice line instead of the list. */
  visitAlertsUnavailable?: boolean;
  /** SIG1: the caller's open P1 safety signals, or that they could not be read (S-1: never silently empty). */
  signals: SignalLoad;
  /** SIG-RUN-HEALTH (A5): the team's evaluator line, booleans per organisation; null = could not be read. */
  runState?: TeamRunState[] | null;
  /** ORD0-3: "Hausärztin/Hausarzt informiert" records of the team's cases. */
  gpNotices?: GpNotice[] | null;
  /** SIG2-2: per member, whether delivery outside the app is active (null: could not be loaded). */
  pushStatus?: TeamPushRow[] | null;
  /** SIG2-C1 (2): planned visits of the team's next 7 days outside the watched hours (null: could not be loaded). */
  outsideWatched?: OutsideWatchedVisit[] | null;
  /** ADM2-10: the team's admission proposals (empty when team admission is off). */
  admissions?: TeamAdmissionView[];
  /** ADM2-12 / ADM2-15 (a): colleagues whose contract ends in the next 14 days (registered nurses only). */
  leavers?: Leaver[];
  leaverReports?: Record<string, LeaverOpenReport[]>;
  /** ADM2-15 (b): open cases still naming a person whose access ended. */
  successorItems?: SuccessorItem[];
  /** ASM1 (0100): per case, the assessment records, the care plan's basis and the marker. */
  assessments?: Record<string, CaseAssessments> | null;
  /** ASM1-6: the organisation's instrument entries. */
  instruments?: Instrument[] | null;
  /** PLAN3-12 (ADR-148): open proposals of the caller's teams; null when unknown (the link then reads plain "Vorschläge"). */
  openSuggestions?: number | null;
  /** PLAN3-11 (ADR-149): stops with open look-back lines of the caller's own teams. */
  lookbackStops?: TeamLookbackStop[];
  /** TEAM-DEGRADE 1 (UXR-450): the side lists that could not be loaded; one notice names them all. */
  missingLists?: readonly SideList[];
  /** BK-c2 (ADR-200): the shift-order offers of the caller's teams (`team_order_offers()`). */
  shiftOffers?: TeamShiftOffer[] | null;
  /** BK-f (0156): invoice drafts of the caller's teams (drafts, sent, void after sending, newest refusal). */
  invoiceDrafts?: TeamInvoiceRow[] | null;
  /** BK-f (0155): the current price per hour of each of the caller's teams. */
  teamPrices?: TeamPriceRow[] | null;
  /** SAVED-SAID (CGR-396): planned visits of the next 14 days that overlap another visit of the same client (empty when unread). */
  clientOverlaps?: ClientOverlapRow[];
  /** F1-GUARD: the instant the server rendered the page (the render marker of the committed-write guard). */
  renderedAt?: number;
}) {
  const suggestionsEntry = suggestionsLink(openSuggestions);
  const gpByCase = latestNoticeByCase(gpNotices ?? []);
  // TEAM-DEGRADE 2: the parts of the case cards that could not be read; one box with one button above the cards.
  const missingParts: CasePart[] = [
    ...(gpNotices === null ? ["gpNotices" as const] : []),
    ...(lifecycle === null ? ["lifecycle" as const] : []),
    ...(continuity === null ? ["continuity" as const] : []),
    ...(assessments === null ? ["assessments" as const] : []),
    ...(instruments === null ? ["instruments" as const] : []),
  ];
  // The link of /field to one record (ASM1-C1): without the records its case is not known, so it lands on the box that says so.
  const assessmentsFailed = assessments === null;
  useEffect(() => {
    if (assessmentsFailed && window.location.hash.startsWith(`#${RECORD_ANCHOR_PREFIX}`)) document.getElementById(CASE_PARTS_ID)?.scrollIntoView();
  }, [assessmentsFailed]);
  const open = offers.filter((o) => !o.my_team_declined);
  const declined = offers.filter((o) => o.my_team_declined);
  // UX1-22: the cards the banner shows now (polled), so a pointer line never points at a card that is gone.
  const [liveSignals, setLiveSignals] = useState<SignalRow[]>(signals.rows);
  const run = useSignalRunState(runState, renderedAt);

  return (
    // F1-GUARD: the render marker for the committed-write guard of every write site on the page.
    <RenderMarkerProvider marker={renderedAt}>
    <div className="min-h-screen bg-stone-100 text-emerald-950">
      <header className="bg-emerald-950 px-4 pb-4 pt-3 text-white">
        <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-1">
          <Link href="/analytics" className="ml-auto flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold underline underline-offset-4">
            {PAGE_LABEL.analytics}
          </Link>
          <Link href="/field" className="flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold underline underline-offset-4">
            {PAGE_LABEL.field}
          </Link>
          {/* AIG1 part (b) (ADR-129): the team's open proposals, confirmed value by value. PLAN3-12 (ADR-148): with their count. */}
          <Link href="/team/vorschlaege" aria-label={suggestionsEntry.ariaLabel} data-testid="suggestions-link" className="flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold underline underline-offset-4">
            {suggestionsEntry.text}
          </Link>
          {/* PLAN3 part (b) (ADR-147): the team asks for a day plan and confirms it line by line. */}
          <Link href="/team/tagesplan" className="flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold underline underline-offset-4">
            Tagesvorschlag
          </Link>
          {/* BK-b1s (AUT-117 (c), ADR-195 addendum 11:10): the team sets its own service postcodes and maximum distance. */}
          <Link href="/team/einsatzgebiet" data-testid="reach-link" className="flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold underline underline-offset-4">
            Einsatzgebiet
          </Link>
        </div>
        <h1 className="mx-auto mt-1 max-w-xl text-xl font-bold">{PAGE_LABEL.team}</h1>
        <p className="mx-auto max-w-xl text-sm text-emerald-100">
          Ihr entscheidet selbst, welche Klientinnen und Klienten ihr übernehmt. Der erste Zusage-Entscheid eines Teams gilt.
        </p>
      </header>

      <main className="mx-auto grid max-w-xl gap-3 px-4 py-4">
        <SignalBanner initial={signals} onRows={setLiveSignals}
                      after={run.line && <SignalRunLineView line={run.line} onRetry={() => void run.retry()} retrying={run.retrying} retryFailed={run.retryFailed} retryFailedAt={run.retryFailedAt} />} />
        {/* PERF1 (CGR-272): where the list would be, on every render while it fails. */}
        {visitAlertsUnavailable ? <HintsUnavailableNotice /> : <VisitAlerts alerts={visitAlerts} openSignals={splitSignals(liveSignals).open} />}
        {/* UXR-450: one box, below the safety signals and the overdue visits, where the first of these lists stands. */}
        <NotLoaded testId="side-lists-unavailable" lines={teamNoticeLines(missingLists, pushStatus === null)} />
        <TeamLookback stops={lookbackStops} />
        <SuccessorItems items={successorItems} />
        <TeamHandover leavers={leavers} openReports={leaverReports} />
        <OutsideDeliveryStatus rows={pushStatus ?? []} />
        <OutsideWatchedVisits rows={outsideWatched} />

        {/* BK-c2 (ADR-200; template §3): the named person's card first, then by shift start. */}
        <ShiftOffersSection offers={shiftOffers} />
        <InvoiceDraftsSection rows={invoiceDrafts} prices={teamPrices} />

        {/* BD / UXR-155 (ADR-179): the /field "Zu erledigen" link lands here, named by the same constant. */}
        <h2 id={TEAM_OFFERS_ANCHOR} className="text-lg font-bold">{TEAM_OFFERS_HEADING}</h2>
        {open.length === 0 && (
          <p className="rounded-2xl border border-dashed border-emerald-900/20 bg-white/70 p-6 text-center">
            Keine offenen Anfragen für deine Teams.
          </p>
        )}
        <ul className="grid gap-3" aria-label="Offene Anfragen">
          {open.map((offer) => (
            <li key={`${offer.matching_request_id}-${offer.team_id}`}>
              <OfferCard offer={offer} />
            </li>
          ))}
        </ul>

        {declined.length > 0 && (
          <section aria-label="Abgelehnt" className="mt-4 grid gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wide text-secondary">Von deinem Team abgelehnt</h2>
            {declined.map((o) => (
              <p key={`${o.matching_request_id}-${o.team_id}`} className="min-w-0 wrap-anywhere rounded-xl bg-white/60 p-3 text-sm">
                {o.request_title} · {o.region}
              </p>
            ))}
          </section>
        )}

        <section aria-label="Unsere Klientinnen und Klienten" className="mt-6 grid gap-3">
          <h2 className="text-lg font-bold">Unsere Klientinnen und Klienten</h2>
          {cases.length > 0 && (
            <div id={CASE_PARTS_ID} className={missingParts.length > 0 ? "scroll-mt-4" : "hidden"}>
              <NotLoaded testId="case-parts-unavailable" lines={casePartLines(missingParts)} />
            </div>
          )}
          {cases.length === 0 && (
            <p className="rounded-2xl border border-dashed border-emerald-900/20 bg-white/70 p-6 text-center">
              Dein Team betreut noch keine Fälle.
            </p>
          )}
          <ul className="grid gap-3">
            {cases.map((c) => (
              <li key={`${c.case_id}-${c.team_id}`}>
                <CaseCard
                  teamCase={c}
                  continuity={continuity?.find((r) => r.case_id === c.case_id) ?? null}
                  lifecycle={lifecycle?.find((l) => l.case_id === c.case_id) ?? null}
                  planStatus={planStatus.find((p) => p.case_id === c.case_id) ?? null}
                  gpNotice={gpByCase.get(c.case_id) ?? null}
                  assessment={assessments?.[c.case_id] ?? null}
                  instruments={instruments}
                  missing={missingParts}
                  clientOverlaps={clientOverlaps}
                />
              </li>
            ))}
          </ul>
        </section>

        <AdmissionSection views={admissions} />

        <ClosedCases items={lifecycle && lifecycle.filter((l) => l.lifecycle === "closed")} />

        <div className="mt-6">
          <BillingPreview rows={billing} month={month} />
        </div>

        <p className="mt-4 text-xs leading-relaxed text-secondary">
          Angeboten werden Anfragen aus der Region deines aktiven Teams. Kompetenzen, Kapazität und
          Sicherheitsvorbehalte werden noch nicht automatisch geprüft (Qualifikation schon) – bitte im Team beurteilen. Namen und Kontaktdaten
          sind erst nach der Zusage sichtbar.
        </p>
      </main>
    </div>
    </RenderMarkerProvider>
  );
}

// CSR1 / CGR-04: a visit that did not happen, or is stuck, stays visible to the whole team until it moves on or a
// person closes it. CSR1 / CGR-25: a visit ended as not completed stays until someone records the follow-up decision. CSR1 / CGR-24: a report correction not final after the report_not_final threshold stays until it is final. Thresholds are PROVISIONAL (D-28, clinical); no clinical instruction is given here.
function VisitAlerts({ alerts, openSignals }: { alerts: TeamVisitAlert[]; openSignals: SignalRow[] }) {
  const now = useServerInstant(); // TEAM-HOURS-HYDRATE: «seit N min» hydrates as the server rendered it
  // UX2-16 (`cra` 17:30 answer 3; ADR-133): red while a P1 entry is shown in full, amber otherwise; empty list as before.
  const frame = visitAlertFrame(alerts, openSignals);
  if (frame === null) return null;
  const muted = frame === "red" ? "text-rose-900/80" : "text-amber-900";
  return (
    <section aria-label="Einsätze mit Handlungsbedarf" data-testid="visit-alerts" data-frame={frame}
      className={`grid gap-2 rounded-2xl border p-3 ${VISIT_ALERT_FRAME_CLASS[frame]}`}>
      <h2 className={`text-lg font-bold ${frame === "red" ? "text-rose-950" : "text-amber-950"}`}>Einsätze mit Handlungsbedarf</h2>
      <ul className="grid gap-2">
        {sortVisitAlerts(alerts).map((a) =>
          // UX1-22 / `cra` C-1: an entry that only repeats an open signal card above shows one pointer line; an entry with
          // its own action, flags or handling state stays in full (`alertRepeatsSignal`, fail-safe).
          alertRepeatsSignal(a, openSignals) ? (
            <li key={a.exception_key} data-testid="visit-alert" data-pointer="signal" className="rounded-xl bg-white px-3 py-2 text-sm shadow-sm">
              <p>
                <span className="font-semibold">{a.label}</span>
                {" · "}{a.client_name ?? "Klient:in"}
                {" · "}<span data-testid="visit-alert-pointer">{SIGNAL_POINTER}</span>
              </p>
            </li>
          ) : (
            <li key={a.exception_key} data-testid="visit-alert" className="rounded-xl bg-white p-3 text-sm shadow-sm">
              <p className="font-semibold">
                <span className={a.priority === "P1" ? "text-rose-800" : "text-amber-800"}>{a.priority} {PRIORITY_LABEL[a.priority] ?? ""}</span>
                {" · "}{a.label}
              </p>
              <p>{a.client_name ?? "Klient:in"} · {a.detail}</p>
              {alertFlagLabels(a.flags).map((label) => (
                // CSR1 / CGR-32: computed from the absence (fixed label, no reason); the visit keeps its responsible member.
                <p key={label} data-testid="visit-alert-flag" className="font-semibold text-rose-900">{label}</p>
              ))}
              <p className="text-xs text-stone-600">{formatAge(a.since, instantOrClock(now))} · {a.team_name} · {visitAlertHandling(a.taken)}</p>
              {a.exception_type === "visit_interrupted" && (
                // CSR1 / CGR-25: ends only with this decision (PROVISIONAL, D-31).
                <div className="mt-2"><InterruptionFollowupForm visitId={a.visit_id} /></div>
              )}
            </li>
          ),
        )}
      </ul>
      {/* UX1-22 / C-1: the clearance explanation behind one tap; its last sentence stays visible. */}
      <details data-testid="visit-alert-clearance" className={`text-xs ${muted}`}>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{CLEARANCE_SUMMARY}</summary>
        <p>{CLEARANCE_TEXT}</p>
      </details>
      <p data-testid="visit-alert-provisional" className={`text-xs ${muted}`}>{PROVISIONAL_NOTE}</p>
    </section>
  );
}

/**
 * TEAM-HYDRATE H4: the offer after its decision committed, until the refreshed list no longer carries it. It never
 * offers the buttons again. When the refresh does not arrive within the bound (a hanging or failed reload), one line
 * says the view is not current, with «Erneut laden».
 */
function OfferDone({ title, done }: { title: string; done: { decision: "accept" | "decline"; at: number } }) {
  const stale = useElapsed(done.at, STALE_AFTER_WRITE_SECONDS);
  return (
    <article aria-label={`Anfrage ${title}`} data-testid="offer-done" className="grid gap-2 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="wrap-anywhere font-bold">{title}</h2>
      <p role="status" data-testid="offer-done-line" className="text-sm font-semibold text-emerald-900">
        {done.decision === "accept" ? OFFER_TAKEN_LINE : OFFER_DECLINED_LINE}
      </p>
      {stale && <StaleViewLine saved testId="offer-stale" />}
    </article>
  );
}

function OfferCard({ offer }: { offer: TeamOffer }) {
  const now = useServerInstant(); // TEAM-HOURS-HYDRATE: «seit N h offen» hydrates as the server rendered it
  const hydrated = useHydrated(); // TEAM-1-F3: write buttons not tappable before hydration
  const router = useRouter();
  const [pending, setPending] = useState<"accept" | "decline" | null>(null);
  const [declining, setDeclining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reasonCode, setReasonCode] = useState("");
  const [done, setDone] = useState<{ decision: "accept" | "decline"; at: number } | null>(null);

  async function decide(decision: "accept" | "decline") {
    if (decision === "decline") {
      const problem = declineError(reasonCode, reason);
      if (problem) {
        setError(problem);
        return;
      }
    }
    setPending(decision);
    setError(null);
    let result: Awaited<ReturnType<typeof decideMatchingRequest>>;
    try {
      result = await decideMatchingRequest({
        requestId: offer.matching_request_id,
        teamId: offer.team_id,
        decision,
        reason: decision === "decline" ? reason : "",
        reasonCode: decision === "decline" ? reasonCode : null,
        idempotencyKey: crypto.randomUUID(),
      });
    } catch {
      // TEAM-HYDRATE H4: no answer (network, server): never a silent «Wird gespeichert …» or a card that looks open.
      setPending(null);
      setError(WRITE_UNKNOWN_LINE);
      return;
    }
    setPending(null);
    if (result.ok) {
      // TEAM-HYDRATE H4: the decision is committed. The card never shows the open offer again; the route's error
      // boundary can say «gespeichert» if the following reload fails.
      markCommittedWrite();
      setDone({ decision, at: Date.now() });
    } else setError(result.error);
    if (!result.ok) router.refresh(); // FIELD-57014a reload-after-failure: no action render came back
  }

  if (done) return <OfferDone title={offer.request_title} done={done} />;

  return (
    <article aria-label={`Anfrage ${offer.request_title}`} className="rounded-2xl bg-white p-4 shadow-sm">
      <CardHead badge={
        <span className={`${CARD_BADGE_CLASS} rounded-full ${urgencyBadgeClass(offer.urgency)}`}>{offer.urgency}</span>
      }>
        <h2 className="font-bold">{offer.request_title}</h2>
        <p className="text-sm text-secondary">
          {offer.region} · für {offer.team_name} · seit {hoursSince(offer.created_at, instantOrClock(now))} h offen
        </p>
      </CardHead>
      {/* IPA1-7: the level is never shown without who set it. */}
      <p data-testid="urgency-source" className="mt-1 text-sm text-secondary">
        {urgencyWithSource(offer.urgency, offer.urgency_source)}
      </p>
      {offer.returning_client && (
        // RET1: only the previous team sees this; other teams get the plain J2 offer after the window.
        <p data-testid="returning-client" className="mt-2 rounded-lg bg-emerald-50 p-2 text-sm font-semibold text-emerald-900">
          {returningOfferText(offer.first_refusal_until)}
        </p>
      )}
      {/* AG-2 AUT-485: the need is never shown without who stated it. */}
      <p data-testid="services-source" className="mt-2 text-sm">
        {servicesWithSource(offer.required_services, offer.required_services_source)}
      </p>
      {/* AG-2 AUT-484: a need changed after the search opened is marked for a team that has not decided. */}
      {needChangedText(offer.required_services_changed_at, offer.my_team_declined) && (
        <p data-testid="need-changed" className="mt-1 rounded-lg bg-amber-50 p-2 text-sm font-semibold text-amber-900">
          {needChangedText(offer.required_services_changed_at, offer.my_team_declined)}
        </p>
      )}
      <dl className="mt-2 grid grid-cols-[9rem_1fr] gap-x-2 gap-y-0.5 text-sm" aria-label="Eckdaten">
        <dt className="text-secondary">Beginn</dt>
        <dd>{offer.requested_start ? formatDayLabel(offer.requested_start) : "nicht erfasst"}</dd>
        {/* IPA1-8: the referrer's date, shown only (never orders, filters or escalates). */}
        <dt className="text-secondary">Gewünschter Beginn (laut Zuweiser)</dt>
        <dd data-testid="referrer-start">
          {offer.referrer_requested_start ? formatDayLabel(offer.referrer_requested_start) : "nicht angegeben"}
        </dd>
        <dt className="text-secondary">Umfang</dt>
        <dd>{formatWeeklyHours(offer.expected_hours_per_week)}</dd>
        <dt className="text-secondary">Qualifikation</dt>
        <dd>
          {offer.required_qualification
            ? `${QUALIFICATION_LABEL[offer.required_qualification] ?? offer.required_qualification} nötig`
            : "keine besondere"}
        </dd>
        <dt className="text-secondary">Antwortfrist</dt>
        <dd data-testid="response-due">{formatResponseDue(offer.response_due_at, instantOrClock(now))}</dd>
      </dl>
      <ul className="mt-2 grid gap-0.5 text-xs" aria-label="Prüfkriterien">
        <li>✓ Aktives Team · ✓ Region · ✓ Qualifikation</li>
        <li className="text-amber-800">○ Kompetenz, Kapazität, Sicherheitsvorbehalte: nicht automatisch geprüft</li>
      </ul>

      {error && (
        <p role="alert" data-testid="command-error" className="mt-3 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-800">
          {error}
        </p>
      )}

      {!declining ? (
        <div className="mt-4 grid grid-cols-[2fr_1fr] gap-2">
          <button
            type="button"
            onClick={() => decide("accept")}
            disabled={pending !== null || !hydrated}
            className="min-h-12 rounded-xl bg-emerald-800 font-bold text-white disabled:opacity-60"
          >
            {pending === "accept" ? "Wird gespeichert …" : "Fall übernehmen"}
          </button>
          <button
            type="button"
            onClick={() => setDeclining(true)}
            disabled={pending !== null}
            className="min-h-12 rounded-xl border-2 border-emerald-800 font-bold text-emerald-900"
          >
            Ablehnen
          </button>
        </div>
      ) : (
        <div className="mt-3 grid gap-2">
          <label className="grid gap-1 text-sm">
            <span className="font-semibold">Grund der Ablehnung</span>
            <select
              value={reasonCode}
              onChange={(e) => setReasonCode(e.target.value)}
              className="min-h-11 rounded-lg border border-stone-300 bg-white px-3"
            >
              <option value="">– bitte wählen –</option>
              {DECLINE_REASONS.map((code) => (
                <option key={code} value={code}>{DECLINE_REASON_LABEL[code]}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-semibold">Bemerkung {reasonCode === "other" ? "(nötig)" : "(optional)"}</span>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              className="min-h-11 rounded-lg border border-stone-300 bg-white px-3"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => decide("decline")}
              disabled={pending !== null}
              className="min-h-11 rounded-xl bg-stone-700 font-bold text-white disabled:opacity-60"
            >
              {pending === "decline" ? "Wird gespeichert …" : "Ablehnung speichern"}
            </button>
            <button type="button" onClick={() => setDeclining(false)} className="min-h-11 rounded-xl border border-stone-300 font-semibold">
              Abbrechen
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

type Upcoming = {
  visit_id: string;
  date: string;
  start: string | null;
  end: string | null;
  status: string | null;
  a: number | null;
  b: number | null;
  c: number | null;
  needs_assessment: boolean;
  generated?: boolean;   // PLAN2: created from the care plan
  responsible_me: boolean;
  responsible_set: boolean;
  covered_by_team?: string | null;   // COVER1
  responsible_id?: string | null;    // ADM1
  flags: string[] | null;
  last_change: { change: string; reason: string | null; own: boolean; responsible_absent?: boolean } | null;
};
type PlanItem = {
  id: string; service: string; category: string; minutes: number; frequency: string; review_date: string; goal?: string | null;
  // PLAN2 (migration 0025)
  freq_times?: number | null; freq_period?: string | null; freq_weekdays?: number[] | null; window_start?: string | null; window_end?: string | null;
};
const toScheduled = (i: PlanItem): ScheduledItem => ({
  id: i.id, service: i.service, category: i.category, minutes: i.minutes,
  freq_times: i.freq_times ?? null, freq_period: i.freq_period ?? null, freq_weekdays: i.freq_weekdays ?? null,
  window_start: i.window_start ?? null, window_end: i.window_end ?? null,
});
type Member = { user_id: string; qualification: string | null; me: boolean; name?: string | null };

function arr<T>(raw: unknown, key: string): T[] {
  return Array.isArray(raw) ? raw.filter((v): v is T => typeof v === "object" && v !== null && key in v) : [];
}

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "–");

/** PLAN3-16: the member the overlap line speaks of, labelled as every picker labels her (PLAN3-17), no suffix. */
function overlapMember(members: Member[], userId: string | null | undefined): { id: string; label: string; me: boolean } | null {
  const m = userId ? members.find((x) => x.user_id === userId) : undefined;
  if (!m) return null;
  return { id: m.user_id, me: m.me, label: pickerMemberLabel({ name: m.name, me: m.me, no: memberNumbers(members).get(m.user_id) ?? null }) };
}
const field = "min-h-11 rounded-lg border border-stone-300 bg-white px-2";

function SlotFields({ date, start, end }: { date: string; start: string; end: string }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <label className="grid gap-1 text-xs font-semibold">
        Datum
        <input name="date" type="date" required defaultValue={date} className={field} />
      </label>
      <label className="grid gap-1 text-xs font-semibold">
        Von
        <input name="start" type="time" required defaultValue={start} className={field} />
      </label>
      <label className="grid gap-1 text-xs font-semibold">
        Bis
        <input name="end" type="time" required defaultValue={end} className={field} />
      </label>
    </div>
  );
}

function Flags({ flags }: { flags: string[] | null | undefined }) {
  if (!flags || flags.length === 0) return null;
  return (
    <ul aria-label="Hinweise" className="mt-1 grid gap-0.5 text-xs font-semibold text-amber-800">
      {flags.map((f) => (
        <li key={f}>⚠ {PLAN_FLAG_LABEL[f] ?? f}</li>
      ))}
    </ul>
  );
}

function CaseCard({ teamCase, continuity, lifecycle, planStatus, gpNotice, assessment = null, instruments = [], missing = [], clientOverlaps = [] }: {
  teamCase: TeamCase; continuity: ContinuityRow | null; lifecycle: CaseLifecycle | null; planStatus: PlanStatus | null;
  gpNotice: GpNotice | null; assessment?: CaseAssessments | null; instruments?: Instrument[] | null;
  /** SAVED-SAID (CGR-396): the rows of `team_client_overlaps`; a visit of this case with a row carries the line. */
  clientOverlaps?: readonly ClientOverlapRow[];
  /** TEAM-DEGRADE 2: what could not be read; a null above is «none» only when the part is not named here. */
  missing?: readonly CasePart[];
}) {
  const upcoming = arr<Upcoming>(teamCase.upcoming, "visit_id");
  const plan = arr<PlanItem>(teamCase.care_plan, "category");
  const members = arr<Member>(teamCase.members, "user_id");
  const needs = teamCase.care_needs ?? [];
  const gpSaved = useSavedAct(`gp:${teamCase.case_id}`, missing.includes("gpNotices"));
  const order = teamCase.medical_order_status as keyof typeof MEDICAL_ORDER_LABEL | null;

  return (
    <article aria-label={`Fall ${teamCase.client_name ?? ""}`} className="rounded-2xl bg-white p-4 shadow-sm">
      <h3 className="font-bold">{teamCase.client_name ?? "Klient:in"}</h3>
      <p className="text-sm text-secondary" data-testid="case-ref">{caseRefLabel(caseReference(teamCase.case_id))}</p>
      <p className="text-sm text-secondary">
        {teamCase.region} · {teamCase.team_name}
        {needs.length > 0 ? ` · ${needs.join(", ")}` : ""}
      </p>
      <p className="mt-1 text-xs text-secondary">
        Verordnung: {order ? MEDICAL_ORDER_LABEL[order] ?? order : "nicht erfasst"}
        {teamCase.medical_order_valid_until ? ` (gültig bis ${formatDate(teamCase.medical_order_valid_until)})` : ""}
        {" · "}
        {teamCase.needs_assessment_done ? "Bedarfsabklärung erfolgt" : "Bedarfsabklärung ausstehend"}
      </p>
      {teamCase.open_tasks.length > 0 && (
        <ul aria-label="Offene Aufgaben" className="mt-2 grid gap-0.5 text-sm">
          {teamCase.open_tasks.map((t) =>
            t === "review_after_pause" ? (
              <ReviewTask
                key={t}
                caseId={teamCase.case_id}
                reason={teamCase.review_after_pause_reason}
                facts={returnReferralFacts(teamCase)}
              />
            ) : t === "inform_gp" ? (
              <GpInformedTask key={t} caseId={teamCase.case_id} />
            ) : (
              <li key={t}>☐ {TASK_LABEL[t] ?? t}</li>
            ),
          )}
        </ul>
      )}

      {gpNotice && (
        // ORD0-3: the recorded fact (date and channel), shown also after the task closed.
        <p data-testid="gp-informed" className="mt-1 text-xs font-semibold text-emerald-900">{gpInformedText(gpNotice)}</p>
      )}

      {missing.includes("gpNotices") && <PartNotLoaded testId="gp-unavailable" text={GP_NOTICES_NOT_LOADED} saved={gpSaved} />}

      <CaseLifecycleControls item={lifecycle} unavailable={missing.includes("lifecycle")} />

      <Continuity teamCase={teamCase} members={members} continuity={continuity} unavailable={missing.includes("continuity")} />

      <AssessmentSection
        caseId={teamCase.case_id}
        view={assessment}
        unavailable={missing.includes("assessments")}
        instruments={instruments}
        members={members}
        canVoid={members.some((m) => m.me && m.qualification === "registered_nurse")}
      />

      <CarePlan
        caseId={teamCase.case_id}
        items={plan}
        assessment={assessment}
        assessmentUnavailable={missing.includes("assessments")}
        // ASM1-C4: offered to a registered nurse of the team (provisional set; the database decides).
        canReview={members.some((m) => m.me && m.qualification === "registered_nurse")}
      />

      <AutoPlan caseId={teamCase.case_id} status={planStatus} items={plan.map(toScheduled)} />

      <h4 className="mt-3 text-xs font-bold uppercase tracking-wide text-secondary">Geplante Einsätze</h4>
      {upcoming.length === 0 ? (
        <p className="text-sm italic text-secondary">Noch keine Einsätze geplant.</p>
      ) : (
        <ul className="mt-1 grid gap-2" aria-label="Geplante Einsätze">
          {upcoming.map((v) => (
            <li key={v.visit_id}>
              <PlannedVisit visit={v} members={members} clientOverlap={clientOverlaps.find((o) => o.visit_id === v.visit_id) ?? null} />
            </li>
          ))}
        </ul>
      )}

      <PlanForm caseId={teamCase.case_id} assessmentDone={teamCase.needs_assessment_done} members={members} />
    </article>
  );
}

// RET1: non-blocking task after a resumed pause; the team decides and closes it.
// COND2-4 (ADR-102): the returning referral's level with its source and the referrer's date, shown only (no order).
function ReviewTask({ caseId, reason, facts }: { caseId: string; reason: string | null; facts: ReturnReferralFacts | null }) {
  const hydrated = useHydrated(); // TEAM-1-F3: write buttons not tappable before hydration
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();
  async function done() {
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    const tap = guard.tap();
    const result = await completeCaseTask({ caseId, kind: "review_after_pause", idempotencyKey: crypto.randomUUID() });
    setPending(false);
    if (!result.ok) setError(result.error);
    else guard.committed(tap, WRITE_ACT.reviewTask);
  }
  return (
    <li data-testid="review-after-pause" className="grid gap-1">
      <span>☐ {reviewTaskLabel(reason)}</span>
      {facts && (
        <span className="grid gap-0.5 pl-5 text-xs text-emerald-900/80">
          <span data-testid="return-urgency">{facts.urgencyLine}</span>
          <span data-testid="return-referrer-start">
            Gewünschter Beginn (laut Zuweiser): {facts.referrerStart ? formatDayLabel(facts.referrerStart) : "nicht angegeben"}
          </span>
        </span>
      )}
      <button type="button" onClick={done} disabled={pending || guard.blocked || !hydrated} aria-describedby={guard.describedBy} className="justify-self-start min-h-11 px-1 font-semibold underline underline-offset-4 disabled:opacity-60">
        {pending ? "Wird gespeichert …" : "Entschieden – erledigt"}
      </button>
      {error && <ErrorText message={error} />}
      <WriteCommittedLine guard={guard} />
    </li>
  );
}

// ORD0-1/2: one step records that the doctor was informed (date, channel code; no free text) and closes the task.
function GpInformedTask({ caseId }: { caseId: string }) {
  const today = todayInZurich();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();
  const field = "min-h-11 rounded-lg border border-stone-300 bg-white px-2";

  async function save(form: FormData) {
    const informedOn = String(form.get("informed_on") ?? "");
    const channel = String(form.get("channel") ?? "");
    const problem = informedOnProblem(informedOn, today);
    if (problem || !channel) {
      setError(problem === "future" ? GP_MESSAGES.future : GP_MESSAGES.invalid);
      return;
    }
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    const tap = guard.tap();
    const result = await recordGpInformed({ caseId, informedOn, channel, idempotencyKey: crypto.randomUUID() });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    guard.committed(tap, WRITE_ACT.gpInformed);
    markSavedAct(`gp:${caseId}`, WRITE_ACT.gpInformed, tap);
    setOpen(false);
  }

  return (
    <li data-testid="inform-gp-task" className="grid gap-1">
      <span>☐ {TASK_LABEL.inform_gp}</span>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} disabled={guard.blocked} aria-describedby={guard.describedBy} className="justify-self-start min-h-11 px-1 font-semibold underline underline-offset-4 disabled:opacity-60">
          Informiert – erfassen
        </button>
      ) : (
        <form action={save} aria-label="Hausärztin/Hausarzt informiert" className="grid gap-2 rounded-xl bg-stone-50 p-3">
          <label className="grid gap-1 text-sm">
            Informiert am
            <input type="date" name="informed_on" defaultValue={today} max={today} required className={field} />
          </label>
          <fieldset className="grid gap-1 text-sm">
            <legend>Kanal</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {GP_CHANNELS.map((c) => (
                <label key={c} className="flex min-h-11 items-center gap-2">
                  <input type="radio" name="channel" value={c} required /> {GP_CHANNEL_LABEL[c]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending || guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-emerald-800 px-4 font-semibold text-white disabled:opacity-60">
              {pending ? "Wird gespeichert …" : "Informiert speichern"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 px-2 font-semibold underline underline-offset-4">
              Abbrechen
            </button>
          </div>
          <p className="text-xs text-secondary" data-ref="D-22">Nur Datum und Kanal, keine Inhalte. Frist und Inhalt der Information sind offen.</p>
        </form>
      )}
      {error && <ErrorText message={error} />}
      <WriteCommittedLine guard={guard} />
    </li>
  );
}

// J6 (PO brief): primary nurse and deputy per case; changing needs a reason; the measure is per client only.
function Continuity({ teamCase, members, continuity, unavailable }: { teamCase: TeamCase; members: Member[]; continuity: ContinuityRow | null; unavailable: boolean }) {
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();
  const savedAct = useSavedAct(`continuity:${teamCase.case_id}`, unavailable);
  const hasPrimary = !!teamCase.primary_nurse_id;
  const field = "min-h-11 rounded-lg border border-stone-300 bg-white px-2";

  async function save(form: FormData) {
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    const deputy = String(form.get("deputy") ?? "");
    const tap = guard.tap();
    const result = await setPrimaryNurse({
      caseId: teamCase.case_id,
      primaryId: String(form.get("primary") ?? ""),
      deputyId: deputy || null,
      reason: String(form.get("reason") ?? ""),
      idempotencyKey: crypto.randomUUID(),
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    guard.committed(tap, WRITE_ACT.continuity);
    markSavedAct(`continuity:${teamCase.case_id}`, WRITE_ACT.continuity, tap);
    setEditing(false);
  }

  return (
    <section
      id={continuityAnchorId(teamCase.case_id)}
      tabIndex={-1}
      aria-label="Kontinuität"
      className="mt-3 grid scroll-mt-4 gap-1 rounded-xl bg-stone-50 p-3 text-sm focus:outline-2 focus:outline-offset-2 focus:outline-emerald-700"
    >
      <h4 className="text-xs font-bold uppercase tracking-wide text-secondary">Kontinuität</h4>
      {!hasPrimary && <p className="font-semibold text-amber-800" data-testid="primary-missing">Bezugspflege noch nicht bestimmt.</p>}
      {!hasPrimary && teamCase.proposed_primary_nurse_id && (
        // RET1: the previous primary nurse of a returning client is proposed; the team confirms or changes it.
        <p data-testid="primary-proposal">
          Vorschlag: frühere Bezugspflege {memberLabel(members, teamCase.proposed_primary_nurse_id)} (bitte bestätigen oder ändern)
        </p>
      )}
      {hasPrimary && (
        <p>
          Bezugspflege: <span data-testid="primary-nurse">{memberLabel(members, teamCase.primary_nurse_id)}</span>
          {" · "}Stellvertretung: {memberLabel(members, teamCase.deputy_nurse_id)}
        </p>
      )}
      {continuity && <p className="text-xs text-secondary" data-testid="continuity">Diesen Monat: {formatContinuity(continuity)}</p>}
      {unavailable && <PartNotLoaded testId="continuity-unavailable" text={CONTINUITY_NOT_LOADED} saved={savedAct} />}
      {error && <ErrorText message={error} />}
      <WriteCommittedLine guard={guard} />
      {!editing ? (
        <button type="button" onClick={() => setEditing(true)} disabled={guard.blocked} aria-describedby={guard.describedBy} className="justify-self-start min-h-11 px-1 font-semibold underline underline-offset-4 disabled:opacity-60">
          {hasPrimary ? "Bezugspflege ändern" : "Bezugspflege bestimmen"}
        </button>
      ) : (
        <form action={save} aria-label="Bezugspflege" className="grid gap-2">
          <label className="grid gap-1 text-xs font-semibold">
            Bezugspflegende
            <select name="primary" required defaultValue={teamCase.primary_nurse_id ?? teamCase.proposed_primary_nurse_id ?? members.find((m) => m.me)?.user_id ?? ""} className={field}>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>{memberLabel(members, m.user_id)}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Stellvertretung (optional)
            <select name="deputy" defaultValue={teamCase.deputy_nurse_id ?? ""} className={field}>
              <option value="">keine</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>{memberLabel(members, m.user_id)}</option>
              ))}
            </select>
          </label>
          {hasPrimary && (
            <label className="grid gap-1 text-xs font-semibold">
              Begründung des Wechsels
              <input name="reason" maxLength={300} className={field} />
            </label>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={pending || guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">
              {pending ? "Wird gespeichert …" : "Speichern"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
              Abbrechen
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function CarePlan({ caseId, items, assessment = null, assessmentUnavailable = false, canReview = false }: {
  caseId: string; items: PlanItem[]; assessment?: CaseAssessments | null; assessmentUnavailable?: boolean; canReview?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  // F1-GUARD-UX (UXR-426 variant 2): one guard for the care plan lines, section-wide (add and retire are not refused
  // per line by the server for a sibling line); the line says so.
  const guard = useWriteGuard({ holdsSection: true });

  async function add(form: FormData) {
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    const tap = guard.tap();
    const result = await addCarePlanItem({
      caseId,
      service: String(form.get("service") ?? ""),
      category: String(form.get("category") ?? ""),
      minutes: Number.parseInt(String(form.get("minutes") ?? ""), 10),
      frequency: String(form.get("frequency") ?? ""),
      reviewDate: String(form.get("review_date") ?? ""),
      goal: String(form.get("goal") ?? ""),
      idempotencyKey: crypto.randomUUID(),
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    guard.committed(tap, WRITE_ACT.carePlanAdd);
    setAdding(false);
  }

  const [retiring, setRetiring] = useState<string | null>(null);

  async function retire(form: FormData) {
    if (!retiring) return;
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    const tap = guard.tap();
    const result = await retireCarePlanItem({ itemId: retiring, reason: String(form.get("reason") ?? ""), idempotencyKey: crypto.randomUUID() });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    guard.committed(tap, WRITE_ACT.carePlanRetire);
    setRetiring(null);
  }

  return (
    <section aria-label="Pflegeplan" className="mt-3 rounded-xl bg-stone-50 p-2 text-sm">
      <h4 className="text-xs font-bold uppercase tracking-wide text-secondary">Pflegeplan (Leistungen nach KLV)</h4>
      {assessmentUnavailable ? <PartNotLoaded testId="plan-basis-unavailable" text={PLAN_BASIS_NOT_LOADED} /> : <PlanAssessmentBasis
        view={assessment}
        items={items}
        reviewAction={(() => {
          const current = currentRecord(assessment);
          return canReview && current && items.length > 0 && reviewOffered(assessment) ? <PlanReviewButton caseId={caseId} current={current} /> : null;
        })()}
      />}
      {items.length === 0 ? (
        <p className="italic text-secondary">Noch keine Leistungen erfasst.</p>
      ) : (
        <ul className="mt-1 grid gap-1">
          {items.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-2">
              <span>
                <strong>{i.category}</strong> · {i.service} · {i.minutes} min · {i.frequency} · Überprüfung {i.review_date}
                {i.goal && <span className="block text-xs text-secondary">Ziel: {i.goal}</span>}
              </span>
              <button type="button" onClick={() => setRetiring(i.id)} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 px-2 text-xs font-semibold underline disabled:opacity-60">
                Beenden
              </button>
            </li>
          ))}
        </ul>
      )}
      {retiring && (
        <form action={retire} aria-label="Leistung beenden" className="mt-2 grid grid-cols-[2fr_1fr_1fr] items-end gap-2">
          <label className="grid gap-1 text-xs font-semibold">
            Grund für das Beenden
            <input name="reason" required minLength={3} maxLength={300} className={field} />
          </label>
          <button type="submit" disabled={pending || guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-rose-800 font-bold text-white disabled:opacity-60">
            Beenden
          </button>
          <button type="button" onClick={() => setRetiring(null)} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
            Abbrechen
          </button>
        </form>
      )}
      <ErrorText message={error} />
      <WriteCommittedLine guard={guard} />
      {!adding ? (
        <button type="button" onClick={() => setAdding(true)} disabled={guard.blocked} aria-describedby={guard.describedBy} className="mt-1 min-h-11 px-2 font-semibold underline disabled:opacity-60">
          Leistung hinzufügen
        </button>
      ) : (
        <form action={add} aria-label="Leistung hinzufügen" className="mt-2 grid gap-2">
          <div className="grid grid-cols-[2fr_1fr] gap-2">
            <label className="grid gap-1 text-xs font-semibold">
              Leistung
              <input name="service" required minLength={2} maxLength={120} className={field} />
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              Kategorie
              <select name="category" required defaultValue="" className={field}>
                <option value="" disabled>–</option>
                <option value="A">A – Abklärung/Beratung</option>
                <option value="B">B – Untersuchung/Behandlung</option>
                <option value="C">C – Grundpflege</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              Minuten pro Einsatz
              <input name="minutes" type="number" min={1} max={600} required className={field} />
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              Häufigkeit
              <input name="frequency" required maxLength={60} placeholder="z. B. 3x pro Woche" className={field} />
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              Überprüfung am
              <input name="review_date" type="date" required className={field} />
            </label>
            <label className="col-span-2 grid gap-1 text-xs font-semibold">
              Pflegeziel (optional, erscheint auf der Einsatzkarte)
              <input name="goal" maxLength={300} className={field} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={pending || guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 rounded-lg bg-emerald-800 font-bold text-white disabled:opacity-60">
              Leistung speichern
            </button>
            <button type="button" onClick={() => setAdding(false)} className="min-h-11 rounded-lg border border-stone-300 font-semibold">
              Abbrechen
            </button>
          </div>
          <p className="text-xs text-secondary" data-ref="D-15">
            Die Zuordnung zur KLV-Kategorie trifft das Team; die fachliche Freigabe der Zuordnung ist offen.
          </p>
        </form>
      )}
    </section>
  );
}

function PlanForm({ caseId, assessmentDone, members }: { caseId: string; assessmentDone: boolean; members: Member[] }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();
  const [flags, setFlags] = useState<string[]>([]);
  // VIS2-1: the slot as she types it, for the overlap sentence (the inputs stay uncontrolled).
  const initialSlot = { date: shiftDay(todayInZurich(), 1), start: "08:00", end: "08:45" };
  const [slot, setSlot] = useState<OverlapSlot>(initialSlot);
  const today = todayInZurich();
  const overlap = useOverlapNote(caseId, null, slot, today, open, pending);
  // VIS2-5 (2): the server's overlap the form did not show, stated after the save.
  const [after, setAfter] = useState<string | null>(null);
  // PLAN3-16: the chosen responsible member, for the member-overlap line under "Verantwortlich".
  const initialResponsible = members.find((m) => m.me)?.user_id ?? "";
  const [responsibleId, setResponsibleId] = useState<string>(initialResponsible);
  const chosen = overlapMember(members, responsibleId);
  const memberOverlap = useMemberOverlapNote(caseId, null, chosen, slot, open, pending);
  const [memberAfter, setMemberAfter] = useState<string | null>(null);
  // SAVED-SAID (UXR-475): the saved sentence with day and time, from the values she sent; it stays until she opens the form.
  const [saved, setSaved] = useState<string | null>(null);
  // SAVED-SAID-F1 (UXR-502): after an ok save the form goes; the saved sentence takes the focus once (as after a move),
  // so the keyboard focus does not fall to <body>. Never on a refusal (the open form keeps her focus).
  const savedRef = useRef<HTMLParagraphElement>(null);
  const focusAfterSave = useRef(false);
  useEffect(() => {
    if (!focusAfterSave.current || open || !saved) return;
    const frame = requestAnimationFrame(() => {
      const el = savedRef.current;
      if (!el) return;
      focusAfterSave.current = false;
      if (document.activeElement !== el) el.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [saved, open]);

  async function plan(form: FormData) {
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    setAfter(null);
    setMemberAfter(null);
    setSaved(null);
    const shown = overlap.shown;
    const memberShown = memberOverlap.shown;
    const savedDay = String(form.get("date") ?? "");
    const savedStart = String(form.get("start") ?? "");
    const savedEnd = String(form.get("end") ?? "");
    const m = minutesFromForm((k) => String(form.get(k) ?? ""));
    const responsible = String(form.get("responsible") ?? "");
    // Review (e) on #1825: a thrown call (lost connection) ends in a neutral sentence and re-enables the button.
    const tap = guard.tap();
    const result = await settleAction(() => planVisit({
      caseId,
      date: String(form.get("date") ?? ""),
      start: String(form.get("start") ?? ""),
      end: String(form.get("end") ?? ""),
      minutesA: m.a,
      minutesB: m.b,
      minutesC: m.c,
      needsAssessment: !assessmentDone,
      responsibleUserId: responsible || null,
      idempotencyKey: crypto.randomUUID(),
      overlapShown: shown,
      memberOverlapShown: responsible ? memberShown : undefined,
    }));
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    guard.committed(tap, WRITE_ACT.planVisit);
    setFlags(result.flags);
    setSaved(savedSentence("plan", savedDay, savedStart, savedEnd, today));
    setAfter(overlapNote(savedDay, overlapAfterSave(shown, result.overlap), today));
    setMemberAfter(memberOverlapNote(memberOverlapAfterSave(memberShown, result.memberOverlap), overlapMember(members, responsible)));
    focusAfterSave.current = true;
    setOpen(false);
  }

  // SAVED-SAID (UXR-475): one region, always mounted: saved sentence first, then the overlap sentences.
  // SAVED-SAID-F1 (UXR-501): the region keeps one position (slot 2 of the fragment, open or closed), so React keeps the
  // same `role="status"` node and the sentence is announced as a change, not inserted with its content.
  const savedRegion = (
    <SavedAfterSave key="saved-region" saved={open ? null : saved} sentenceRef={savedRef}>
      {!open && <OverlapAfterSave note={after} region={false} />}
      {!open && <MemberOverlapAfterSave note={memberAfter} region={false} />}
    </SavedAfterSave>
  );

  if (!open) {
    return (
      <>
        <WriteCommittedLine guard={guard} />
        <Flags flags={flags} />
        {savedRegion}
        <button type="button" onClick={() => { setSlot(initialSlot); setResponsibleId(initialResponsible); setAfter(null); setMemberAfter(null); setSaved(null); setOpen(true); }} disabled={guard.blocked} aria-describedby={guard.describedBy} className="mt-3 min-h-11 w-full rounded-xl border-2 border-emerald-800 font-bold text-emerald-900 disabled:opacity-60">
          {assessmentDone ? "Einsatz planen" : "Abklärungsbesuch planen"}
        </button>
      </>
    );
  }

  return (
    <>
    {null /* slot 0 (WriteCommittedLine when closed) */}
    {null /* slot 1 (Flags when closed) */}
    {savedRegion}
    {/* HD-3s-F2-F1 (CGR-289 (c)): onSubmit, not a form action, so a rejection keeps what the lead entered (a React form
        action resets the inputs to their defaults after it returns); she then changes only the person or the time. */}
    <form method="post" onSubmit={(e) => { e.preventDefault(); void plan(new FormData(e.currentTarget)); }} onChange={(e) => {
      setSlot(slotFromForm(e.currentTarget, slot));
      setResponsibleId(String(new FormData(e.currentTarget).get("responsible") ?? ""));
    }} aria-label="Einsatz planen" className="mt-3 grid gap-2 rounded-xl bg-stone-50 p-3">
      {!assessmentDone && (
        <p className="rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-900">
          Erster Einsatz = Bedarfsabklärung durch eine Pflegefachperson (Kategorie A). Bis sie erfolgt ist, sind keine anderen Einsätze planbar.
        </p>
      )}
      <SlotFields date={initialSlot.date} start={initialSlot.start} end={initialSlot.end} />
      {/* VIS2-1 / VIS2-2 (ADR-121): a fact before saving, `info`; the save is never refused for it. */}
      <OverlapNote id={`overlap-plan-${caseId}`} note={overlap.note} answered={overlap.answered} />
      <fieldset className="grid grid-cols-3 gap-2">
        <legend className="text-xs font-semibold">Geplante Minuten pro KLV-Kategorie</legend>
        <label className="grid gap-1 text-xs font-semibold">
          A
          <input name="minutes_a" type="number" min={0} max={600} defaultValue={assessmentDone ? "" : "45"} className={field} />
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          B
          <input name="minutes_b" type="number" min={0} max={600} disabled={!assessmentDone} className={field} />
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          C
          <input name="minutes_c" type="number" min={0} max={600} disabled={!assessmentDone} className={field} />
        </label>
      </fieldset>
      <label className="grid gap-1 text-xs font-semibold">
        Verantwortlich
        <select name="responsible" defaultValue={members.find((m) => m.me)?.user_id ?? ""} className={field}>
          <option value="">Team (noch niemand)</option>
          {/* UXR-113 / CGR-139 (ADR-154): the same label as every other picker that assigns a visit. */}
          {teamPickerOptions(members).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </label>
      {/* PLAN3-16 (ADR-161): information under "Verantwortlich"; the save is never refused or delayed for it. */}
      <MemberOverlapNote id={`member-overlap-plan-${caseId}`} note={memberOverlap.note} answered={memberOverlap.answered} kind={memberOverlap.kind} />
      <ErrorText message={error} />
      <div className="grid grid-cols-[2fr_1fr] gap-2">
        <button type="submit" disabled={pending || guard.blocked}
          aria-describedby={joinDescribedBy(overlap.note && `overlap-plan-${caseId}`, memberOverlap.note && `member-overlap-plan-${caseId}`, guard.describedBy)} className="min-h-11 rounded-xl bg-emerald-800 font-bold text-white disabled:opacity-60">
          {pending ? "Wird gespeichert …" : "Einsatz speichern"}
        </button>
        {/* SAVED-SAID (UXR-477): while the save runs «Abbrechen» does nothing, so a refusal still reaches the open form;
            aria-disabled, not disabled, so the focus stays on it (pattern of NotLoaded). */}
        <button type="button" aria-disabled={pending ? "true" : undefined} onClick={() => { if (pending) return; setOpen(false); setError(null); }}
          className="min-h-11 rounded-xl border border-stone-300 font-semibold aria-disabled:opacity-60">
          Abbrechen
        </button>
      </div>
    </form>
    </>
  );
}

function PlannedVisit({ visit, members, clientOverlap = null }: { visit: Upcoming; members: Member[]; clientOverlap?: ClientOverlapRow | null }) {
  const [mode, setMode] = useState<"view" | "move" | "remove">("view");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();
  const [released, setReleased] = useState(false);
  const isPlanned = visit.status === "planned";
  // VIS2-1: the chosen slot of a move, for the overlap sentence.
  const visitSlot = { date: visit.date, start: hhmm(visit.start), end: hhmm(visit.end) };
  const [slot, setSlot] = useState<OverlapSlot>(visitSlot);
  const today = todayInZurich();
  const overlap = useOverlapNote(null, visit.visit_id, slot, today, mode === "move", pending);
  // VIS2-5 (2): the server's overlap the form did not show, stated after the move.
  const [after, setAfter] = useState<string | null>(null);
  // PLAN3-16: a move keeps the responsible member; the line says when she is busy at the new time (any team).
  const holder = visit.responsible_set ? overlapMember(members, visit.responsible_id) : null;
  const memberOverlap = useMemberOverlapNote(null, visit.visit_id, holder, slot, mode === "move", pending);
  const [memberAfter, setMemberAfter] = useState<string | null>(null);
  // SAVED-SAID (UXR-475, UXR-476): «Einsatz verschoben auf …» from the values she sent; after the move the sentence takes the
  // focus once and its card is scrolled into view, again when the new render has landed (the card may have moved in the list).
  const [saved, setSaved] = useState<string | null>(null);
  const savedRef = useRef<HTMLParagraphElement>(null);
  const focusAfterMove = useRef(false);
  useEffect(() => {
    if (!focusAfterMove.current || !saved) return;
    const landed = !guard.blocked;
    const frame = requestAnimationFrame(() => {
      const el = savedRef.current;
      if (!el) return;
      if (landed) focusAfterMove.current = false;
      el.scrollIntoView({ block: "nearest" });
      if (document.activeElement !== el) el.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [saved, guard.blocked, visit.date, visit.start]);

  async function submit(form: FormData) {
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setPending(true);
    setError(null);
    setReleased(false);
    setAfter(null);
    setMemberAfter(null);
    setSaved(null);
    const shown = overlap.shown;
    const memberShown = memberOverlap.shown;
    const savedDay = String(form.get("date") ?? "");
    const savedStart = String(form.get("start") ?? "");
    const savedEnd = String(form.get("end") ?? "");
    const reason = String(form.get("reason") ?? "");
    // Review (e) on #1825: a thrown call (lost connection) ends in a neutral sentence and re-enables the button.
    const tap = guard.tap();
    const result = await settleAction(() =>
      mode === "move"
        ? rescheduleVisit({
            visitId: visit.visit_id,
            date: String(form.get("date") ?? ""),
            start: String(form.get("start") ?? ""),
            end: String(form.get("end") ?? ""),
            reason,
            idempotencyKey: crypto.randomUUID(),
            overlapShown: shown,
            memberOverlapShown: holder ? memberShown : undefined,
          })
        : removePlannedVisit({ visitId: visit.visit_id, reason, idempotencyKey: crypto.randomUUID() }));
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    guard.committed(tap, mode === "move" ? WRITE_ACT.plannedVisitMove : WRITE_ACT.plannedVisitRemove);
    setReleased(result.released);
    if (mode === "move") {
      setSaved(savedSentence("move", savedDay, savedStart, savedEnd, today));
      focusAfterMove.current = true;
      setAfter(overlapNote(savedDay, overlapAfterSave(shown, result.overlap), today));
      setMemberAfter(memberOverlapNote(memberOverlapAfterSave(memberShown, result.memberOverlap), holder));
    }
    setMode("view");
  }

  return (
    <div className="@container rounded-lg bg-stone-50 p-2 text-sm">
      {/* TEAM-WIDTH-390-F1: at 320 px the two buttons go below the visit instead of widening the whole page. */}
      <div className="flex flex-wrap items-start justify-between gap-x-2">
        <div className="w-min min-w-0 grow wrap-break-word">
          <p>
            <span className="font-semibold">{formatDayLabel(visit.date)}</span>{" "}
            <span className="tabular-nums" data-testid="planned-visit-time">
              {hhmm(visit.start)}–{hhmm(visit.end)}
            </span>{" "}
            <span className="text-secondary">· {getVisitStatusLabel(visit.status)}</span>
          </p>
          <p className="text-xs text-secondary">
            {visit.generated ? <span data-testid="generated-visit">aus Pflegeplan · </span> : null}
            {visit.needs_assessment ? "Bedarfsabklärung · " : ""}
            {formatMinutesByCategory(visit)} · {visit.responsible_me
              ? "verantwortlich: ich"
              : visit.covered_by_team
                ? `übernommen von Team ${visit.covered_by_team}`
                : visit.responsible_set
                  ? `verantwortlich: ${members.find((m) => m.user_id === visit.responsible_id)?.name?.trim() || "Teammitglied"}`
                  : "noch niemand verantwortlich"}
          </p>
          {visit.last_change?.reason && (
            <p className="text-xs text-secondary">
              {visit.last_change.change === "moved" ? "Verschoben" : "Geändert"} {visit.last_change.own ? "von dir" : "im Team"}: {visit.last_change.reason}
              {/* AN2 / CGR-35: stored by the server on the `moved` row (migration 0056), never chosen here. */}
              {visit.last_change.change === "moved" && visit.last_change.responsible_absent === true && (
                <span data-testid="moved-responsible-absent"> · {RESPONSIBLE_ABSENT_NOTE}</span>
              )}
            </p>
          )}
          {/* SAVED-SAID (CGR-396, ADR-282): a fact at the visit after a reload and for every member of the team; never a
              refusal, never the other team or its visit. */}
          {isPlanned && clientOverlap && (
            <p data-testid="client-overlap" data-tone="info" className="text-xs font-semibold text-stone-800">
              {clientOverlapLine({ timeStart: clientOverlap.time_start, timeEnd: clientOverlap.time_end })}
            </p>
          )}
          <Flags flags={visit.flags} />
        </div>
        {isPlanned && mode === "view" && (
          <div className="flex max-w-full shrink-0 flex-wrap gap-x-1">
            <button type="button" onClick={() => { setSlot(visitSlot); setAfter(null); setMemberAfter(null); setSaved(null); setMode("move"); }} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 px-2 font-semibold underline underline-offset-4 disabled:opacity-60">
              Verschieben
            </button>
            <button type="button" onClick={() => { setAfter(null); setMemberAfter(null); setSaved(null); setMode("remove"); }} disabled={guard.blocked} aria-describedby={guard.describedBy} className="min-h-11 px-2 font-semibold text-rose-800 underline underline-offset-4 disabled:opacity-60">
              Entfernen
            </button>
          </div>
        )}
      </div>
      {mode !== "view" && (
        // HD-3s-F2-F1 (CGR-289 (c)): onSubmit, not a form action, as in the plan form: a rejected move (for example
        // `member_take_window`) keeps the new date, times and «Grund», so the fields and the overlap note read the same slot.
        <form method="post" onSubmit={(e) => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }}
          onChange={(e) => { if (mode === "move") setSlot(slotFromForm(e.currentTarget, slot)); }}
          aria-label={mode === "move" ? "Einsatz verschieben" : "Einsatz entfernen"} className="mt-2 grid gap-2">
          {mode === "move" && <SlotFields date={visit.date} start={hhmm(visit.start)} end={hhmm(visit.end)} />}
          {/* VIS2-1 / VIS2-2 (ADR-121): the moved visit itself is excluded by the database. */}
          {mode === "move" && <OverlapNote id={`overlap-move-${visit.visit_id}`} note={overlap.note} answered={overlap.answered} />}
          {/* PLAN3-16 (ADR-161): the responsible member at the new time; information, never a refusal. */}
          {mode === "move" && holder && (
            <MemberOverlapNote id={`member-overlap-move-${visit.visit_id}`} note={memberOverlap.note} answered={memberOverlap.answered} kind={memberOverlap.kind} />
          )}
          <label className="grid gap-1 text-xs font-semibold">
            Grund
            <input name="reason" required minLength={3} maxLength={300} className={field} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={pending || guard.blocked}
              aria-describedby={joinDescribedBy(
                mode === "move" && overlap.note && `overlap-move-${visit.visit_id}`,
                mode === "move" && memberOverlap.note && `member-overlap-move-${visit.visit_id}`,
                guard.describedBy,
              )}
              className={`min-h-11 rounded-lg font-bold text-white disabled:opacity-60 ${mode === "move" ? "bg-emerald-800" : "bg-rose-800"}`}>
              {/* SAVED-SAID (UXR-478): the same pending word as the plan form. */}
              {pending ? "Wird gespeichert …" : mode === "move" ? "Verschieben" : "Entfernen"}
            </button>
            {/* SAVED-SAID (UXR-477): nothing happens while the move or the removal runs; the refusal reaches the open form. */}
            <button type="button" aria-disabled={pending ? "true" : undefined} onClick={() => { if (!pending) setMode("view"); }}
              className="min-h-11 rounded-lg border border-stone-300 font-semibold aria-disabled:opacity-60">
              Abbrechen
            </button>
          </div>
        </form>
      )}
      <SavedAfterSave saved={mode === "view" ? saved : null} sentenceRef={savedRef}>
        {mode === "view" && <OverlapAfterSave note={after} region={false} />}
        {mode === "view" && <MemberOverlapAfterSave note={memberAfter} region={false} />}
      </SavedAfterSave>
      {released && (
        <p role="status" data-testid="moved-into-absence" className="mt-1 text-xs font-semibold text-amber-900">
          {RELEASED_ON_MOVE}
        </p>
      )}
      <ErrorText message={error} />
      <WriteCommittedLine guard={guard} />
    </div>
  );
}

// SIG2-2: whose delivery outside the app works. Active / not active only; nothing else about the member.
function OutsideDeliveryStatus({ rows }: { rows: TeamPushRow[] }) {
  if (rows.length === 0) return null;
  const teams = [...new Set(rows.map((r) => r.team_id))];
  // UX1-24 (`uxa` UXR-7; `cra` C-3 "confirm with change"): while not every active member receives P1 signals outside
  // the app, the line is open, in amber (not the P1 colour), with the fixed text and a link to "Meine Einstellungen";
  // collapsed and neutral when all are on. No per-member detail beyond SIG2-2 (active / not active).
  const gap = !allReachable(rows);
  // UX2-15 (`uxa` UXR-27; `cra` 17:30 answer 2; ADR-133): the gap sentence and the "Meine Einstellungen" link sit outside
  // the `details`, so folding the member list never hides them; they stay in this status block, before any member list,
  // in amber. The `summary` is at least 44 px high.
  return (
    <section
      className={gap ? "rounded-2xl border border-amber-800 bg-amber-50 p-4" : "rounded-2xl border border-emerald-900/10 bg-white p-4"}
      aria-label={OUTSIDE_LABEL}
      data-testid="push-team-status"
      data-reach={gap ? "gap" : "all"}
    >
      {gap && (
        <p data-testid="push-team-gap" className="mb-1 text-sm font-semibold text-amber-900">
          {REACH_GAP_TEXT}{" "}
          <Link href={SETTINGS_ITEM.href} className="inline-flex min-h-11 items-center underline underline-offset-4">
            {SETTINGS_ITEM.label}
          </Link>
        </p>
      )}
      <details open={gap} data-testid="push-team-details">
        <summary data-testid="push-team-summary" className="flex min-h-11 cursor-pointer items-center text-sm font-bold">
          {OUTSIDE_LABEL}: {rows.filter((r) => r.active).length} von {rows.length} aktiv
        </summary>
        <p className="mt-2 text-xs text-stone-600">{TEAM_STATUS_NOTE}</p>
        {teams.map((teamId) => (
          <ul key={teamId} data-testid="push-team-members" className="mt-2 grid gap-1 text-sm" aria-label={rows.find((r) => r.team_id === teamId)?.team_name}>
            {rows.filter((r) => r.team_id === teamId).map((r) => (
              <li key={r.user_id} className="flex justify-between gap-2">
                <span>{r.member_name}</span>
                <span className={r.active ? "font-semibold text-emerald-800" : "text-stone-700"}>{statusText(r.active).replace(`${OUTSIDE_LABEL}: `, "")}</span>
              </li>
            ))}
          </ul>
        ))}
      </details>
    </section>
  );
}

/**
 * PLAN3-11 (ADR-149): after a stop, the team's own look-back lines where it plans. One entry per stop and team with at
 * least one open line; the link opens the list narrowed to the member's own teams. Counts only: no person, no outcome,
 * no colour above `info` (H-20). Nothing is shown when there is no such stop or the read failed.
 */
function TeamLookback({ stops }: { stops: TeamLookbackStop[] }) {
  const entries = stops
    .map((s) => ({ s, e: teamLookbackEntry(s) }))
    .filter((x): x is { s: TeamLookbackStop; e: NonNullable<ReturnType<typeof teamLookbackEntry>> } => x.e !== null);
  if (entries.length === 0) return null;
  return (
    <section aria-labelledby="team-lookback-title" className="grid gap-2 rounded-xl border border-stone-200 bg-white p-3">
      <h2 id="team-lookback-title" className="text-base font-bold">
        {SIDE_LIST_NAME.lookback}
      </h2>
      <ul className="grid gap-2">
        {entries.map(({ s, e }) => (
          <li key={`${s.stop_id}:${s.team_name}`} data-testid="team-lookback-entry" className="grid gap-1 text-sm">
            <span>
              {e.text} · {s.team_name}
            </span>
            <Link href={e.href} className="flex min-h-11 items-center font-semibold underline underline-offset-4">
              {e.linkText}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** SAVED-SAID-F1: exported for its component test only (tests/unit/team-followups-saved-said-f1.test.ts). */
export { PlanForm };
