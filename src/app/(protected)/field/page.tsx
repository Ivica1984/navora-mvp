import { connection } from "next/server";
import { getCountersignQueue, getDoorNotes, getSafetyAlertHistory, getSafetyAlerts, getFieldNotes, getFieldReports, getFieldVisits, getReturnedReports, getSinceLast, getLookBackSeen, getTeamOpenReports, getOwnQualificationGaps, getOpenTeamOfferCount } from "@/features/field/queries";
import { parseDayParam, parseMovedNotice, shiftDay, todayInZurich } from "@/features/field/rules";
import { parseOverlapParam } from "@/features/visits/overlap-rules";
import { PLAN_FLAG_LABEL } from "@/features/team/rules";
import { instantNow, parseFocusInstant } from "@/features/field/time";
import { getFieldQuality, getQualityEventTypes } from "@/features/quality/queries";
import { getVisitStatusNotes } from "@/features/lifecycle/queries";
import { getCover } from "@/features/cover/queries";
import { getTeamVisitAlerts } from "@/features/team/queries";
import { getAbsenceView } from "@/features/absence/queries";
import { getMySignals } from "@/features/signals/queries";
import { recordPushTap } from "@/features/push/queries";
import { getMyAssessmentsToConfirm } from "@/features/assessment/queries";
import { carriedVisitIds, withCarriedRows } from "@/features/field/carried";
import { visitsWithoutAlerts, type FieldMissing } from "@/features/field/not-loaded";
import { getTakeInvoiceStates } from "@/features/invoices/queries";
import { requireUser } from "@/lib/auth/session";
import { boundedNamed, PAGE_READS_AT_ONCE } from "@/lib/bounded-all";
import FieldClient from "./field-client";
import { HydrationGate } from "@/components/layout/hydration-gate";

// F1: the nurse's day. Mobile-first; visits of her own teams only (public.field_visits).
export default async function FieldPage({ searchParams }: PageProps<"/field">) {
  // Care data is never prerendered or cached (ADR-010, SR-05).
  await connection();
  // UX1-20 from /field (ci 48045319881): the one instant this render counts running visit minutes to; the client's
  // hydration pass uses the same instant, so its text matches the server HTML (display only).
  const renderedAt = instantNow();

  // FIELD-TEXT-KEEP: whose page this is, so text typed here never comes back for another person (memoised, no extra call).
  const { user } = await requireUser();

  const today = todayInZurich();
  const { datum, von, zeit, verschoben, offen, hinweise, ueberschneidung } = await searchParams;
  // VIS1-3d / VIS1-3e (ADR-112): the result of a "Heute machen" move, shown once on today's view (display only).
  const moved = parseMovedNotice(verschoben, offen, hinweise, Object.keys(PLAN_FLAG_LABEL));
  // VIS2-5 (2): an overlap the server found at that move and the confirmation did not show (display only).
  const movedOverlap = moved ? parseOverlapParam(ueberschneidung) : null;
  // SIG2-8: opened from the push message: record the tap (never display on the device).
  if (von === "push") await recordPushTap();
  const day = parseDayParam(datum, today);
  // READ-COST-2 (ADR-290): the same reads, at most PAGE_READS_AT_ONCE in flight, so one open no longer fills the database
  // pool by itself. The safety-first group starts first (a start order, not a clinical rule; P3); every read still runs
  // and keeps its own fallback, and its own time limit starts only when it starts (P2).
  // READ-COST-2-F1b (CGR-414 (b)): after the five safety reads and the day's own notes and reports, the continuity reads
  // (since last, status notes, cover, absences, and what of the look-back is recorded as shown) start before the
  // documentation queues (quality, quality types, countersign, returned reports). Results by name (scope 1).
  const {
    visits, safetyAlerts, doorNotes, signals, visitAlerts, notes, reports, sinceLast, statusNotes, cover, absence,
    lookBackSeen, quality, qualityTypes, countersign, returned, alertHistory, teamOpenReports, unqualifiedTeams,
    assessments, teamOffers,
  } = await boundedNamed({
    visits: () => getFieldVisits(day),
    safetyAlerts: () => getSafetyAlerts(day),
    doorNotes: () => getDoorNotes(day),
    signals: () => getMySignals(),
    visitAlerts: () => getTeamVisitAlerts(),
    notes: () => getFieldNotes(day),
    reports: () => getFieldReports(day),
    sinceLast: () => getSinceLast(day),
    statusNotes: () => getVisitStatusNotes(day),
    cover: () => getCover(),
    absence: () => getAbsenceView(day),
    // LOOK-BACK-UNSEEN (ADR-283): what is already recorded as shown to her, so the closed section stays right after a reload.
    lookBackSeen: () => getLookBackSeen(day),
    quality: () => getFieldQuality(day),
    qualityTypes: () => getQualityEventTypes(),
    countersign: () => getCountersignQueue(),
    returned: () => getReturnedReports(),
    alertHistory: () => getSafetyAlertHistory(day),
    teamOpenReports: () => getTeamOpenReports(),
    // UX2-22 (ADR-124): her own membership rows only; the teams where her qualification is not yet recorded.
    unqualifiedTeams: () => getOwnQualificationGaps(),
    // ASM1-C1 (UXR-59): the assessment records that name her and wait for her confirmation.
    assessments: () => getMyAssessmentsToConfirm(),
    // BD / UXR-155 (ADR-179): referrals waiting for her teams' decision; the number only, the decision stays on /team.
    teamOffers: () => getOpenTeamOfferCount(),
  }, PAGE_READS_AT_ONCE, { page: "field", group: "1" });

  // BK-e1c (C1, ADR-203 (22)): a running night visit of the previous day is on this day's list (field_visits, 0149);
  // its notes, report, quality events, status notes, door facts, since-last and alert history are dated by its own day,
  // so they are read for the previous day and only the carried visits' rows are kept. Its safety alerts come with the
  // day itself (field_safety_alerts, same predicate). Display only.
  const carried = carriedVisitIds(visits);
  const carriedCases = new Set(visits.filter((v) => carried.has(v.visit_id) && v.case_id).map((v) => v.case_id as string));
  const prevDay = shiftDay(day, -1);
  const prev = carried.size === 0 ? null : await boundedNamed({
    notes: () => getFieldNotes(prevDay),
    reports: () => getFieldReports(prevDay),
    quality: () => getFieldQuality(prevDay),
    statusNotes: () => getVisitStatusNotes(prevDay),
    sinceLast: () => getSinceLast(prevDay),
    doorNotes: () => getDoorNotes(prevDay),
    alertHistory: () => getSafetyAlertHistory(prevDay),
    lookBackSeen: () => getLookBackSeen(prevDay),
  }, PAGE_READS_AT_ONCE, { page: "field", group: "carried" });
  const byVisit = (r: { visit_id: string | null }) => r.visit_id;
  // BK-f (0156): the one invoice line under a signed taken shift (display only; never blocks the card or the signature).
  // READ-COST-2-F1b (AUT-437 (b)): one set read for all taken visits, inside the bound, with its own settled line; only
  // when the day has a taken visit with a final report (before, an empty list sent no request either).
  const allReports = withCarriedRows(reports, prev?.reports ?? [], carried, byVisit);
  const takenFinal = visits
    .filter((v) => v.from_take === true && allReports.some((r) => r.visit_id === v.visit_id && r.status === "final"))
    .map((v) => v.visit_id);
  const invoiceStates = takenFinal.length === 0 ? {} : (await boundedNamed({
    invoiceStates: () => getTakeInvoiceStates(takenFinal),
  }, PAGE_READS_AT_ONCE, { page: "field", group: "invoice" })).invoiceStates;

  // TEAM-HYDRATE H1–H3: nothing on the page is tappable before hydration; the «nicht bereit» line after 8 s.
  // FIELD-DEGRADE-1a: the cards whose look-back could not be read (a carried card reads the previous day).
  const sinceLastMissing = visits
    .filter((v) => v.case_id && (carried.has(v.visit_id) ? prev?.sinceLast.unavailable === true : sinceLast.unavailable))
    .map((v) => v.visit_id);
  // LOOK-BACK-UNSEEN: the cards whose record of what was shown could not be read; they count every entry not hers as unseen.
  // Not a box of its own: nothing is missing from her screen, the line only names more entries.
  const lookBackSeenMissing = visits
    .filter((v) => v.case_id && (carried.has(v.visit_id) ? prev?.lookBackSeen.unavailable === true : lookBackSeen.unavailable))
    .map((v) => v.visit_id);

  // FIELD-DEGRADE-1b (ADR-272): what could not be read. Her day stays and the one box above her visits names all of it.
  const alertsMissing = visitsWithoutAlerts(visits, safetyAlerts);
  const missing: Record<FieldMissing, boolean> = {
    safetyAlerts: alertsMissing.length > 0,
    visitAlerts: visitAlerts.unavailable,
    sinceLast: sinceLastMissing.length > 0,
    returned: returned.unavailable,
    countersign: countersign.unavailable,
    assessments: assessments === null,
    teamOffers: teamOffers === null,
    openVisits: absence.open === null,
    cover: cover === null,
    teamOpenReports: teamOpenReports.unavailable,
    absences: absence.absences === null,
    colleagues: absence.colleagues === null,
    qualityTypes: qualityTypes === null,
  };
  const notLoaded = (Object.keys(missing) as FieldMissing[]).filter((m) => missing[m]);
  const assessmentsToConfirm = assessments ?? undefined;
  const openTeamOffers = teamOffers ?? undefined;

  return (
    <HydrationGate notReadyLine>
    <FieldClient
      day={day}
      person={user.id}
      renderedAt={renderedAt}
      isToday={day === today}
      today={today}
      previousDay={shiftDay(day, -1)}
      nextDay={shiftDay(day, 1)}
      visits={visits}
      notes={withCarriedRows(notes, prev?.notes ?? [], carried, byVisit)}
      reports={allReports}
      quality={withCarriedRows(quality, prev?.quality ?? [], carried, byVisit)}
      qualityTypes={qualityTypes}
      statusNotes={withCarriedRows(statusNotes, prev?.statusNotes ?? [], carried, byVisit)}
      countersign={countersign.rows}
      returned={returned.rows}
      cover={cover}
      sinceLast={withCarriedRows(sinceLast.rows, prev?.sinceLast.rows ?? [], carried, byVisit)}
      sinceLastMissing={sinceLastMissing}
      lookBackSeen={withCarriedRows(lookBackSeen.rows, prev?.lookBackSeen.rows ?? [], carried, byVisit)}
      lookBackSeenMissing={lookBackSeenMissing}
      openFollowups={visitAlerts.rows.filter((a) => a.exception_type === "visit_interrupted")}
      // PERF1 (CGR-272): the hint list failed; the day view and its commands stay, one notice line replaces the list.
      notLoaded={notLoaded}
      absence={{ today, ...absence }}
      signals={signals}
      doorNotes={withCarriedRows(doorNotes, prev?.doorNotes ?? [], carried, byVisit)}
      safetyAlerts={safetyAlerts}
      alertsMissing={alertsMissing}
      alertHistory={withCarriedRows(alertHistory, prev?.alertHistory ?? [], carriedCases, (r) => r.case_id)}
      teamOpenReports={teamOpenReports.rows}
      focusAt={parseFocusInstant(zeit)}
      moved={moved}
      movedOverlap={movedOverlap}
      unqualifiedTeams={unqualifiedTeams}
      assessmentsToConfirm={assessmentsToConfirm}
      openTeamOffers={openTeamOffers}
      invoiceStates={invoiceStates}
    />
    </HydrationGate>
  );
}
