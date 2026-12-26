import { connection } from "next/server";
import { getContinuity, getTeamCases, getTeamClientOverlaps, getTeamOffers, getTeamVisitAlerts } from "@/features/team/queries";
import { shiftDay, todayInZurich } from "@/features/field/rules";
import { getBillingPreview } from "@/features/billing/queries";
import { monthStart } from "@/features/billing/rules";
import { getCaseLifecycle } from "@/features/lifecycle/queries";
import { getPlanStatus } from "@/features/planning/queries";
import { getMySignalRunState, getMySignals, getVisitsOutsideWatchedHours } from "@/features/signals/queries";
import { getGpNotices } from "@/features/gp/queries";
import { getTeamPushStatus } from "@/features/push/queries";
import { getMyTeamAdmissions } from "@/features/admission/queries";
import { getContractEndHandover, getLeaverOpenReports, getSuccessorItems } from "@/features/contract-end/queries";
import { getAssessmentInstruments, getTeamCaseAssessments } from "@/features/assessment/queries";
import { getOpenSuggestionCount, getTeamLookbackStops, toTeamLookbackStops } from "@/features/ai/queries";
import { getTeamShiftOffers } from "@/features/orders/team-queries";
import { getMyTeamInvoiceDrafts, getMyTeamPrices } from "@/features/invoices/queries";
import type { SideList } from "@/features/team/side-lists";
import { boundedNamed, PAGE_READS_AT_ONCE } from "@/lib/bounded-all";
import TeamClient from "./team-client";
import { HydrationGate } from "@/components/layout/hydration-gate";
import { instantNow } from "@/features/field/time";

// J2: requests offered to the caller's teams — the team decides (Teamautonomie).
// J3: the team plans visits for its own cases.
export default async function TeamPage() {
  await connection();
  // F1-GUARD: the instant this render ran; a write site compares it to the one at its tap (committed-write guard).
  const renderedAt = instantNow();
  // J6: continuity per client for the current month.
  // J5: monthly billing estimate for the team.
  const month = monthStart(todayInZurich());
  // PLAN2: refresh the four-week series first, so the case cards show the generated visits.
  const planStatus = await getPlanStatus();
  // CSR1 / CGR-04: overdue and stuck visits of the team, after the plan refresh.
  // ORD0-3: "Hausärztin/Hausarzt informiert" records of the team's cases.
  // SIG2-2: per member, whether delivery outside the app is active.
  // SIG2-C1 (2): planned visits of the team's next 7 days outside the watched hours (own teams only).
  // ADM2-10: the team's admission proposals (only when the organisation switched team admission on).
  // ADM2-12 / ADM2-15: colleagues whose contract ends in the next 14 days (registered nurses) and open responsibilities of
  // a person whose access ended.
  // ASM1 (0100): the assessment records of the team's cases and the organisation's instrument list.
  // READ-COST-2 (ADR-290): the same reads, at most PAGE_READS_AT_ONCE in flight; the safety-first group starts first (a
  // start order, not a clinical rule; P3). Every read still runs with its own fallback and time limit (P2).
  // READ-COST-2-F1b (CGR-414 (a), `cra`'s remedy): the reads that carry safety or continuity meaning (visit alerts, signals,
  // the evaluator's run state, cases, visits outside watched hours, GP notices, successor items, contract-end handover)
  // start before offers, continuity, billing, lifecycle, admissions, assessments and push status. Results by name, so a
  // later reorder can never swap two of them.
  const {
    visitAlerts, signals, runState, cases, outsideWatched, gpNotices, successorItems, leavers,
    offers, continuity, billing, lifecycle, admissions, assessments, instruments, pushStatus,
  } = await boundedNamed({
    visitAlerts: () => getTeamVisitAlerts(),
    signals: () => getMySignals(),
    runState: () => getMySignalRunState(), // SIG-RUN-HEALTH (A5): the team's own evaluator line
    cases: () => getTeamCases(),
    outsideWatched: () => getVisitsOutsideWatchedHours(true),
    gpNotices: () => getGpNotices(),
    successorItems: () => getSuccessorItems(),
    leavers: () => getContractEndHandover(),
    offers: () => getTeamOffers(),
    continuity: () => getContinuity(month),
    billing: () => getBillingPreview(month),
    lifecycle: () => getCaseLifecycle(),
    admissions: () => getMyTeamAdmissions(),
    assessments: () => getTeamCaseAssessments(),
    instruments: () => getAssessmentInstruments(),
    pushStatus: () => getTeamPushStatus(),
  }, PAGE_READS_AT_ONCE, { page: "team", group: "1" });
  // PLAN3-12 (ADR-148): the count on the "Vorschläge" link, from the proposals of the teams in the caller's own case list.
  // PLAN3-11 (ADR-149): the stops with open look-back lines of the caller's own teams.
  // BK-c2 (ADR-200): the shift-order offers of the caller's teams.
  // BK-f (0156): the invoice drafts of the caller's teams, built from signed take reports.
  // SAVED-SAID (CGR-396, ADR-282): the planned visits of the next 14 days that overlap another visit of the same client.
  // READ-COST-2-F1b (CGR-414 (a)): client overlaps and the leavers' open reports start before shift offers, invoice
  // drafts and prices.
  const today = todayInZurich();
  const { clientOverlaps, leaverReports, openSuggestions, lookbackStops, shiftOffers, invoiceDrafts, teamPrices } = await boundedNamed({
    clientOverlaps: () => getTeamClientOverlaps(cases.map((c) => c.team_id), today, shiftDay(today, 13)),
    leaverReports: () => getLeaverOpenReports(leavers ?? []),
    openSuggestions: () => getOpenSuggestionCount(cases.map((c) => c.team_id)),
    lookbackStops: () => getTeamLookbackStops(),
    shiftOffers: () => getTeamShiftOffers(),
    invoiceDrafts: () => getMyTeamInvoiceDrafts(),
    teamPrices: () => getMyTeamPrices(),
  }, PAGE_READS_AT_ONCE, { page: "team", group: "2" });
  // TEAM-DEGRADE 1 (UXR-450, ADR-265): a side list that could not be read is named in one notice, never left out silently.
  const missingLists: SideList[] = [
    ...(lookbackStops === null ? ["lookback" as const] : []),
    ...(successorItems === null ? ["successors" as const] : []),
    ...(leavers === null ? ["leavers" as const] : []),
    ...(admissions.incomplete ? ["admissions" as const] : []),
    ...(clientOverlaps === null ? ["clientOverlaps" as const] : []),
  ];
  // TEAM-HYDRATE H1–H3: nothing on the page is tappable before hydration; the «nicht bereit» line after 8 s.
  return (
    <HydrationGate notReadyLine>
      <TeamClient offers={offers} cases={cases} continuity={continuity} billing={billing} month={month} lifecycle={lifecycle} planStatus={planStatus} visitAlerts={visitAlerts.rows} visitAlertsUnavailable={visitAlerts.unavailable} signals={signals} runState={runState} gpNotices={gpNotices} pushStatus={pushStatus} outsideWatched={outsideWatched} admissions={admissions.views} missingLists={missingLists} leavers={leavers ?? []} leaverReports={leaverReports} successorItems={successorItems ?? []} assessments={assessments} instruments={instruments} openSuggestions={openSuggestions} lookbackStops={toTeamLookbackStops(lookbackStops)} shiftOffers={shiftOffers} invoiceDrafts={invoiceDrafts} teamPrices={teamPrices} clientOverlaps={clientOverlaps ?? []} renderedAt={renderedAt} />
    </HydrationGate>
  );
}
