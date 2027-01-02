"use server";

// ABS1 (migration 0046): record, withdraw or shorten an absence; take an open visit of the team (one tap, first
// wins). The database checks team membership, qualification and overlap; no reason exists to send.

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { qualificationRefusal, type CommandResult } from "@/lib/commands/result";
import { errorFields, logEvent } from "@/lib/log";
import { parseMemberOverlap, type MemberOverlapFact } from "@/features/visits/member-overlap-rules";
import { ABSENCE_MESSAGES, TAKE_MESSAGES, pastPlannedOf, resultOf } from "./rules";
import { absenceIdOf, afterAbsenceOf, releasedOf, type AfterAbsence } from "./after-absence";
import { isTakeWindowError, parseTakeWindow, TAKE_WINDOW_REASON, takeWindowText } from "@/features/team/take-window";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^\d{2}:\d{2}$/);

const recordSchema = z.object({
  teamId: z.uuid(),
  userId: z.uuid().nullable(),
  from: day.nullable(),
  until: day.nullable(),
  fromTime: time.nullable(),
  untilTime: time.nullable(),
  idempotencyKey: z.uuid(),
});

function done(): CommandResult {
  revalidatePath("/field");
  revalidatePath("/team");
  return { ok: true };
}

/**
 * ABS1-C6: a recorded absence also says how many planned visits before today it covers (CGR-32 `past_planned`).
 * TEAM-AUTOPLAN-3 R6: and how many visits it released in the caller's teams (`released`, ABS1-N1), with the absence
 * group for the second command (null on a replay: no second run, the night proposes).
 */
export type RecordAbsenceResult =
  | { ok: true; pastPlanned: number; released: number; absenceId: string | null }
  | { ok: false; error: string };

export async function recordAbsence(input: unknown): Promise<RecordAbsenceResult> {
  const p = recordSchema.safeParse(input);
  if (!p.success) return { ok: false, error: ABSENCE_MESSAGES.invalid };
  const { supabase } = await requireUser();
  // The generated RPC type marks every argument as required; null means "default" (herself, today, whole day).
  const { data, error } = await supabase.rpc("record_absence", {
    p_team_id: p.data.teamId,
    p_user_id: p.data.userId as string,
    p_from: p.data.from as string,
    p_until: p.data.until as string,
    p_from_time: p.data.fromTime as string,
    p_until_time: p.data.untilTime as string,
    p_idempotency_key: p.data.idempotencyKey,
  });
  if (error) {
    logEvent("warn", "command.failed", { op: "record_absence", ...errorFields(error) });
    return { ok: false, error: error.code === "22023" ? ABSENCE_MESSAGES.invalid : ABSENCE_MESSAGES.failed };
  }
  const r = resultOf(data);
  if (r === "ok" || r === "duplicate") {
    done();
    return { ok: true, pastPlanned: pastPlannedOf(data), released: releasedOf(data), absenceId: r === "ok" ? absenceIdOf(data) : null };
  }
  return { ok: false, error: ABSENCE_MESSAGES[r] ?? ABSENCE_MESSAGES.failed };
}

const proposeSchema = z.object({ absenceId: z.uuid(), idempotencyKey: z.uuid() });

/**
 * TEAM-AUTOPLAN-3 R3: the proposal right after an absence, as its own command (public.propose_after_absence, 0220)
 * called by the dialog after `recordAbsence` returned ok. Its own transaction: a refusal, an error or a lost connection
 * never touches the recorded absence or the release; the released visits stay open and the night run proposes them
 * (R4). `null` means «not run» (the dialog says so and names the night). Counts only; no person, no client.
 */
export async function proposeAfterAbsence(input: unknown): Promise<AfterAbsence | null> {
  const p = proposeSchema.safeParse(input);
  if (!p.success) return null;
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("propose_after_absence", {
    p_absence_id: p.data.absenceId,
    p_idempotency_key: p.data.idempotencyKey,
  });
  if (error) {
    logEvent("warn", "command.failed", { op: "propose_after_absence", ...errorFields(error) });
    return null;
  }
  const result = afterAbsenceOf(data);
  if (result === null) {
    logEvent("warn", "command.failed", { op: "propose_after_absence", code: resultOf(data) });
    return null;
  }
  revalidatePath("/team/tagesplan");
  revalidatePath("/team");
  // FIELD-57014a: the proposal is asked from the /field absence dialog; that page renders with this answer.
  revalidatePath("/field");
  return result;
}

const changeSchema = z.object({
  absenceId: z.uuid(),
  withdraw: z.boolean(),
  until: day.nullable(),
  untilTime: time.nullable(),
  idempotencyKey: z.uuid(),
});

export async function changeAbsence(input: unknown): Promise<CommandResult> {
  const p = changeSchema.safeParse(input);
  if (!p.success || (!p.data.withdraw && !p.data.until)) return { ok: false, error: ABSENCE_MESSAGES.invalid };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("change_absence", {
    p_absence_id: p.data.absenceId,
    p_withdraw: p.data.withdraw,
    p_until: p.data.until as string,
    p_until_time: p.data.untilTime as string,
    p_idempotency_key: p.data.idempotencyKey,
  });
  if (error) {
    logEvent("warn", "command.failed", { op: "change_absence", ...errorFields(error) });
    return { ok: false, error: error.code === "22023" ? ABSENCE_MESSAGES.invalid : ABSENCE_MESSAGES.failed };
  }
  const r = resultOf(data);
  if (r === "ok" || r === "duplicate") return done();
  return { ok: false, error: ABSENCE_MESSAGES[r] ?? ABSENCE_MESSAGES.failed };
}

/** PLAN3-16: `memberOverlap` is the server's fact after the take (she already has a visit at that time, any team). */
export type TakeResult = { ok: true; memberOverlap: MemberOverlapFact } | { ok: false; error: string };

export async function takeOpenVisit(input: unknown): Promise<TakeResult> {
  const p = z
    .object({ visitId: z.uuid(), idempotencyKey: z.uuid(), memberOverlapShown: z.boolean().optional() })
    .safeParse(input);
  if (!p.success) return { ok: false, error: TAKE_MESSAGES.failed };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("take_open_visit", {
    p_visit_id: p.data.visitId,
    p_idempotency_key: p.data.idempotencyKey,
    // PLAN3-16: whether the list showed her overlap line at the take (recorded on the audit row).
    p_member_overlap_shown: p.data.memberOverlapShown,
  });
  if (error) {
    logEvent("warn", "command.failed", { op: "take_open_visit", ...errorFields(error) });
    // QUAL1-10 (0121): the take itself asks the check; the backstop answers a race (evidence changed meanwhile).
    if (isTakeWindowError(error)) return { ok: false, error: takeWindowText(null, "take") };  // HD-3s-F2-F1 backstop
    return { ok: false, error: qualificationRefusal(error, { subject: { kind: "self" }, context: "take" }) ?? TAKE_MESSAGES.failed };
  }
  const r = resultOf(data);
  // HD-3s-F2-F1 (CGR-289 (c)): inside the window of her own live take; the server names the take.
  const res = (data ?? {}) as { reason?: unknown; take?: unknown };
  if (res.reason === TAKE_WINDOW_REASON) return { ok: false, error: takeWindowText(parseTakeWindow(res.take), "take") };
  if (r === "ok" || r === "duplicate") {
    done();
    return { ok: true, memberOverlap: parseMemberOverlap((data as { member_overlap?: unknown } | null)?.member_overlap) };
  }
  return { ok: false, error: TAKE_MESSAGES[r] ?? TAKE_MESSAGES.failed };
}
