import "server-only";

// WORK1 (migration 0079): the signed-in person's own working day. The database returns only her own rows (WORK1-5);
// there is no person argument. A failure never blocks the page.
// EMPTY-FORM-GUARD (ADR-264): a read that failed returns null, never the empty value; the page then offers no form.

import { requireUser } from "@/lib/auth/session";
import { errorFields, logEvent } from "@/lib/log";
import { FACT_FAILED, type ReadFact } from "@/lib/read-fact";
import type { ConfirmedEntry, ProposalRow } from "./rules";

export type NoticeState = { textVersion: string; acknowledged: boolean };

export type DayVersion = {
  version: number;
  confirmed_at: string;
  day_start: string;
  day_end: string;
  breaks_answer: "none" | "listed";
  outside_answer: "none" | "listed";
  entries: ConfirmedEntry[];
  paid_minutes: number;
  care_minutes: number;
  break_minutes: number;
  reason_code: string | null;
  note: string | null;
};

/** WORK1-8: whether she acknowledged the current information text. null = could not be read. */
export async function getWorkingTimeNotice(): Promise<NoticeState | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("my_working_time_notice");
  if (error) {
    logEvent("error", "work.notice_failed", errorFields(error));
    return null;
  }
  const d = (data ?? {}) as { text_version?: string; acknowledged?: boolean };
  return { textVersion: String(d.text_version ?? ""), acknowledged: Boolean(d.acknowledged) };
}

/** WORK1-1: her proposal for a Zurich day (empty before the information text is acknowledged). null = could not be read. */
export async function getMyWorkingDay(day: string): Promise<ProposalRow[] | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("my_working_day", { p_date: day });
  if (error) {
    logEvent("error", "work.proposal_failed", errorFields(error));
    return null;
  }
  return (data ?? []) as ProposalRow[];
}

/** WORK1-3: every confirmed version of her day, newest first. null = could not be read. */
export async function getMyWorkingDayVersions(day: string): Promise<DayVersion[] | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("my_working_day_versions", { p_date: day });
  if (error) {
    logEvent("error", "work.versions_failed", errorFields(error));
    return null;
  }
  return (data ?? []).map((v) => ({
    ...v,
    entries: (Array.isArray(v.entries) ? v.entries : []) as ConfirmedEntry[],
    breaks_answer: v.breaks_answer as DayVersion["breaks_answer"],
    outside_answer: v.outside_answer as DayVersion["outside_answer"],
  }));
}

/** WORK1-C3 (d), migration 0083: her own number of confirmed days not yet exported (value null after her access end). */
export async function getMyUnexportedDays(): Promise<ReadFact<number>> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("my_unexported_working_days");
  if (error) {
    logEvent("error", "work.unexported_failed", errorFields(error));
    return FACT_FAILED;
  }
  return { value: typeof data === "number" ? data : null, failed: false };
}
