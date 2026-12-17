import "server-only";

import { requireUser } from "@/lib/auth/session";
import { errorFields, logEvent } from "@/lib/log";
import { toCaseAssessments, type CaseAssessments, type Instrument } from "./rules";

/**
 * ASM1 (migration 0100, ADR-123): per case of the caller's teams the assessment records, the care plan's basis, the
 * "Neuere Bedarfsabklärung" date and the dated facts since the current assessment (public.team_case_assessments,
 * pgTAP 100). Members of the case's assigned team only.
 */
export async function getTeamCaseAssessments(): Promise<Record<string, CaseAssessments> | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("team_case_assessments");
  if (error) {
    logEvent("error", "assessment.load_failed", errorFields(error));
    return null; // TEAM-DEGRADE 2: every case card of /team says so
  }
  return toCaseAssessments(data);
}

/** ASM1-6: the organisation's instrument entries (names only, no personal data; RLS: members of the organisation). */
export async function getAssessmentInstruments(): Promise<Instrument[] | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("assessment_instruments")
    .select("id, name, version, valid_from, valid_to, third_party_mark")
    .order("name")
    .order("valid_from");
  if (error) {
    logEvent("error", "assessment.instruments_load_failed", errorFields(error));
    return null; // TEAM-DEGRADE 2: /team says so and offers no recording
  }
  return (data ?? []) as Instrument[];
}

/**
 * ASM1-C1 (UXR-59): how many records name the signed-in nurse and wait for her confirmation, and the oldest one, for her
 * "Zu erledigen" row on /field. FIELD-ASSESS-COUNT (ADR-254): public.my_assessments_to_confirm() returns only this number
 * and id, the same as recordsToConfirm() over her team_case_assessments() (pgTAP 242); nothing is counted for anyone else.
 * No row means that nothing waits. A failed read shows no line rather than breaking her day view; the log line names it.
 */
export async function getMyAssessmentsToConfirm(): Promise<{ count: number; firstId: string | null }> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("my_assessments_to_confirm");
  if (error) {
    logEvent("error", "assessment.to_confirm_load_failed", errorFields(error));
    return { count: 0, firstId: null };
  }
  const row = data?.[0];
  return { count: row?.open_count ?? 0, firstId: row?.first_record_id ?? null };
}
