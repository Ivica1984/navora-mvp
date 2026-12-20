import "server-only";

import type { Database } from "@/lib/supabase/database.types";
import { requireUser } from "@/lib/auth/session";
import { errorFields, logEvent } from "@/lib/log";
import { loaded, unavailable, type AuxList } from "./aux-list";

export type TeamOffer = Database["public"]["Functions"]["team_offers"]["Returns"][number];
export type TeamCase = Database["public"]["Functions"]["team_cases"]["Returns"][number];
export type ContinuityRow = Database["public"]["Functions"]["continuity_by_case"]["Returns"][number];
export type TeamVisitAlert = Database["public"]["Functions"]["team_visit_alerts"]["Returns"][number];
export type ClientOverlapRow = Database["public"]["Functions"]["team_client_overlaps"]["Returns"][number];

/** Open matching requests offered to the caller's active teams (J2, public.team_offers, pgTAP 013). */
export async function getTeamOffers(): Promise<TeamOffer[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("team_offers");
  if (error) {
    logEvent("error", "team.offers_load_failed", errorFields(error));
    throw new Error("Anfragen konnten nicht geladen werden.");
  }
  return data ?? [];
}

/** Running cases of the caller's teams with upcoming visits (J3, public.team_cases, pgTAP 014). */
export async function getTeamCases(): Promise<TeamCase[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("team_cases");
  if (error) {
    logEvent("error", "team.cases_load_failed", errorFields(error));
    throw new Error("Fälle konnten nicht geladen werden.");
  }
  return data ?? [];
}

/** J6: continuity per client this month (team: own cases; coordination roles: organisation). Never per nurse. */
export async function getContinuity(month: string): Promise<ContinuityRow[] | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("continuity_by_case", { p_month: month });
  if (error) {
    logEvent("error", "team.continuity_load_failed", errorFields(error));
    return null; // TEAM-DEGRADE 2: every case card of /team and /operations say so
  }
  return data ?? [];
}

/** CSR1 / CGR-04: overdue and stuck visits of the caller's teams (public.team_visit_alerts, pgTAP 038).
 * PERF1 (CGR-272): an auxiliary hint list, so a failed load degrades instead of throwing: the page keeps its day view
 * and commands and shows VISIT_ALERTS_UNAVAILABLE_NOTICE; the failure is logged and counted per team and day
 * (public.record_aux_list_failure → private.aux_list_failures, migration 0165). Never used for a safety list (CGR-273). */
export async function getTeamVisitAlerts(): Promise<AuxList<TeamVisitAlert>> {
  const { supabase } = await requireUser();
  try {
    const { data, error } = await supabase.rpc("team_visit_alerts");
    if (!error) return loaded(data);
    logEvent("error", "team.visit_alerts_unavailable", errorFields(error));
  } catch (e) {
    // A transport failure (no PostgREST answer) degrades the same way; its code only, never its message.
    logEvent("error", "team.visit_alerts_unavailable", errorFields(e));
  }
  // Best effort: the count must never take the page down either (its own failure is logged, not thrown).
  try {
    const counted = await supabase.rpc("record_aux_list_failure", { p_list: "team_visit_alerts" });
    if (counted.error) logEvent("warn", "team.visit_alerts_failure_not_counted", errorFields(counted.error));
  } catch (e) {
    logEvent("warn", "team.visit_alerts_failure_not_counted", errorFields(e));
  }
  return unavailable();
}

/**
 * SAVED-SAID (CGR-396, ADR-282): the planned visits of the caller's teams, from today (Zurich) for 14 days, that overlap
 * another visit of the same client (`team_client_overlaps`, pgTAP 249). One read per team of her case list (no read per
 * visit). Null when any of them could not be read: /team then names the list in its one notice (TEAM-DEGRADE 1) and never
 * reads as «no overlap».
 */
export async function getTeamClientOverlaps(teamIds: readonly string[], today: string, last: string): Promise<ClientOverlapRow[] | null> {
  const teams = [...new Set(teamIds.filter(Boolean))];
  if (teams.length === 0) return [];
  const { supabase } = await requireUser();
  try {
    const answers = await Promise.all(teams.map((t) => supabase.rpc("team_client_overlaps", { p_team_id: t, p_from: today, p_to: last })));
    const failed = answers.find((a) => a.error);
    if (!failed) return answers.flatMap((a) => a.data ?? []);
    logEvent("warn", "team.client_overlaps_unavailable", errorFields(failed.error));
  } catch (e) {
    logEvent("warn", "team.client_overlaps_unavailable", errorFields(e));
  }
  return null;
}
