"use server";

// PLAN3 part (b) (ADR-147): the two commands of /team/tagesplan. The database decides (0109, 0110): who may switch the
// team's "Tagesvorschlag" (an active member of that team only, audited, actor in the audit row only) and who may ask,
// for which day, with which refusal. Confirming lines goes through the AIG1 commands unchanged (features/ai/commands).

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { qualificationRefusal, type CommandResult } from "@/lib/commands/result";
import { errorFields, logEvent } from "@/lib/log";
import { dayPlanRefusalText, WEEK_REFUSAL_CODES, weekRefusalText } from "./day-plan-labels";

const MESSAGES = {
  invalid: "Ungültige Eingabe.",
  rejected: "Nicht gespeichert: Das geht nur in deinem eigenen Team.",
  failed: "Konnte nicht gespeichert werden.",
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function setTeamDayProposal(input: unknown): Promise<CommandResult> {
  const p = z.object({ teamId: z.uuid(), on: z.boolean(), idempotencyKey: z.uuid() }).safeParse(input);
  if (!p.success) return { ok: false, error: MESSAGES.invalid };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("set_team_day_proposal", {
    p_team_id: p.data.teamId,
    p_on: p.data.on,
    p_idempotency_key: p.data.idempotencyKey,
  });
  if (error) {
    logEvent("warn", "command.failed", { op: "set_team_day_proposal", ...errorFields(error) });
    return { ok: false, error: error.code === "22023" ? MESSAGES.invalid : MESSAGES.failed };
  }
  if (data === "ok" || data === "duplicate" || data === "unchanged") {
    revalidatePath("/team/tagesplan");
    return { ok: true };
  }
  return { ok: false, error: data === "rejected" ? MESSAGES.rejected : MESSAGES.failed };
}

/**
 * `heldByTake` (HD-TXT-F2, 0194): the number of the day's visits the request left out because they belong to a take
 * (they stay with the taking person). The database sends it only when at least 1; a missing key reads as 0.
 */
export type ProposeResult =
  | { ok: true; lines: number; notFound: number; heldByTake: number }
  | { ok: false; error: string; reason?: string; heldByTake?: number };

function heldCount(v: unknown): number {
  const n = Number(v ?? 0);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export async function proposeDayPlan(input: unknown): Promise<ProposeResult> {
  const p = z
    .object({ teamId: z.uuid(), date: z.string().regex(ISO_DATE), includeAssigned: z.boolean(), idempotencyKey: z.uuid() })
    .safeParse(input);
  if (!p.success) return { ok: false, error: MESSAGES.invalid };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("propose_day_plan", {
    p_team_id: p.data.teamId,
    p_date: p.data.date,
    p_include_assigned: p.data.includeAssigned,
    p_idempotency_key: p.data.idempotencyKey,
  });
  if (error) {
    logEvent("warn", "command.failed", { op: "propose_day_plan", ...errorFields(error) });
    // QUAL1-21 (2), ADR-166: the QUAL1 refusal before the generic 42501 (the proposal writes no visit; defence in depth).
    const qual = qualificationRefusal(error);
    if (qual) return { ok: false, error: qual };
    if (error.code === "42501") return { ok: false, error: MESSAGES.rejected };
    return { ok: false, error: error.code === "22023" ? MESSAGES.invalid : MESSAGES.failed };
  }
  const r = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
  if (r.result === "ok" || r.result === "duplicate") {
    revalidatePath("/team/tagesplan");
    revalidatePath("/team/vorschlaege");
    return { ok: true, lines: Number(r.lines ?? 0), notFound: Number(r.not_found ?? 0), heldByTake: heldCount(r.held_by_take) };
  }
  if (r.result === "nothing_open") {
    return { ok: false, error: dayPlanRefusalText("nothing_open", p.data.date), reason: "nothing_open", heldByTake: heldCount(r.held_by_take) };
  }
  if (r.result === "refused") {
    const reason = typeof r.reason === "string" ? r.reason : "";
    return { ok: false, error: dayPlanRefusalText(reason), reason };
  }
  return { ok: false, error: r.result === "rejected" ? MESSAGES.rejected : MESSAGES.failed };
}

/**
 * TEAM-AUTOPLAN-1 R5 «Woche jetzt vorschlagen» (migration 0213, `public.propose_week`): an active member runs the night
 * proposal of her own team now (days +1..+7, mode night: unchanged lines are kept, only changed ones re-written). The
 * database decides who may (PLAN3-8, LEAVE1-3) and refuses with codes; `too_soon` is the per-team repeat limit (one run
 * that did work per 60 seconds). Counts only reach the screen; no person.
 */
export type ProposeWeekResult =
  | { ok: true; duplicate: boolean; days: number; lines: number; kept: number; notFound: number }
  | { ok: false; error: string; reason?: string };

export async function proposeWeek(input: unknown): Promise<ProposeWeekResult> {
  const p = z.object({ teamId: z.uuid(), idempotencyKey: z.uuid() }).safeParse(input);
  if (!p.success) return { ok: false, error: MESSAGES.invalid };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("propose_week", {
    p_team_id: p.data.teamId,
    p_idempotency_key: p.data.idempotencyKey,
  });
  if (error) {
    logEvent("warn", "command.failed", { op: "propose_week", ...errorFields(error) });
    if (error.code === "42501") return { ok: false, error: MESSAGES.rejected };
    return { ok: false, error: error.code === "22023" ? MESSAGES.invalid : MESSAGES.failed };
  }
  const r = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
  if (r.result === "ok" || r.result === "duplicate") {
    revalidatePath("/team/tagesplan");
    revalidatePath("/team/vorschlaege");
    // AUT-335 / `eng` R5 review finding 2: a duplicate key reports no counts of its own; the screen shows the state row.
    return {
      ok: true,
      duplicate: r.result === "duplicate",
      days: Number(r.days ?? 0),
      lines: Number(r.lines ?? 0),
      kept: Number(r.kept ?? 0),
      notFound: Number(r.not_found ?? 0),
    };
  }
  if (typeof r.result === "string" && WEEK_REFUSAL_CODES.includes(r.result)) {
    // `eng` R5 review finding 1: after `too_soon` a colleague's run is there; the week pages show it on the next read.
    if (r.result === "too_soon") revalidatePath("/team/tagesplan");
    return { ok: false, error: weekRefusalText(r.result), reason: r.result };
  }
  return { ok: false, error: r.result === "rejected" ? MESSAGES.rejected : MESSAGES.failed };
}
