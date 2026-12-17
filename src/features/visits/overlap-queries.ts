import "server-only";

// OVERLAP-READ (ADR-270): the two overlap checks behind the forms «Einsatz planen», «Verschieben» and «Heute machen».
// Read by POST /api/visits/overlap with her own session, not by server actions: Next.js sends one server action at a
// time, so a slow check held back the save she tapped (staging window 72). The database answers only a caller who may
// already read the client or belongs to the team, and never shows another team's visit in detail. This file validates
// the input and parses the answer. It writes nothing and logs no id.

import { z } from "zod";
import { errorFields, logEvent } from "@/lib/log";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseOverlapFact, type OverlapFact } from "@/features/visits/overlap-rules";
import { combineMemberBusy, parseMemberOverlap, type MemberBusyFact } from "@/features/visits/member-overlap-rules";

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const slot = {
  caseId: z.uuid().nullable(),
  visitId: z.uuid().nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: time,
  end: time,
};

/** What a form may ask: VIS2-1 / VIS2-2 (ADR-121), the client's other visits; PLAN3-16 (ADR-161), the member's. */
export const overlapCheckSchema = z
  .discriminatedUnion("check", [
    z.object({ check: z.literal("client"), ...slot }),
    z.object({ check: z.literal("member"), ...slot, memberId: z.uuid() }),
  ])
  .refine((d) => d.caseId !== null || d.visitId !== null);

export type OverlapCheck = z.infer<typeof overlapCheckSchema>;

/** `ok: false` = the read failed; `fact: null` = no answer (not hers to read, or an end that is not after the start). */
export type OverlapAnswer<T> = { ok: true; fact: T } | { ok: false };

export async function readOverlap(supabase: Client, d: OverlapCheck): Promise<OverlapAnswer<OverlapFact | MemberBusyFact>> {
  if (d.end <= d.start) return { ok: true, fact: null };
  return d.check === "client" ? readClientOverlap(supabase, d) : readMemberOverlap(supabase, d);
}

async function readClientOverlap(supabase: Client, d: OverlapCheck): Promise<OverlapAnswer<OverlapFact>> {
  const { data, error } = await supabase.rpc("client_visit_overlap", {
    // Generated RPC types mark every argument as required; null = not given (the database derives the case).
    p_case_id: d.caseId as string,
    p_visit_id: d.visitId as string,
    p_visit_date: d.date,
    p_time_start: d.start,
    p_time_end: d.end,
  });
  if (error) {
    logEvent("warn", "query.failed", { op: "client_visit_overlap", ...errorFields(error) });
    return { ok: false };
  }
  return { ok: true, fact: parseOverlapFact(data) };
}

// PLAN3-16 (ADR-161, migration 0118): the member-overlap read behind the "Verantwortlich" line of the /team planning
// form and the /team move. yes/no only; the database answers only a member of the visit's or case's team about a member
// of that team. Writes nothing.
async function readMemberOverlap(
  supabase: Client,
  d: Extract<OverlapCheck, { check: "member" }>,
): Promise<OverlapAnswer<MemberBusyFact>> {
  const { data, error } = await supabase.rpc("member_slot_overlap", {
    // Generated RPC types mark every argument as required; null = not given (the database derives the team).
    p_case_id: d.caseId as string,
    p_visit_id: d.visitId as string,
    p_member_id: d.memberId,
    p_visit_date: d.date,
    p_time_start: d.start,
    p_time_end: d.end,
  });
  if (error) {
    logEvent("warn", "query.failed", { op: "member_slot_overlap", ...errorFields(error) });
    return { ok: false };
  }
  const overlap = parseMemberOverlap(data);
  if (overlap !== true) return { ok: true, fact: overlap };
  // HD-3s-F2-F1-F1 (UXR-302, migration 0192): is the busy answer her live take window (the save will be refused)?
  // A failed read keeps the information sentence; the server still refuses the save (fail closed there, not here).
  const take = await supabase.rpc("member_slot_take_window", {
    p_case_id: d.caseId as string,
    p_visit_id: d.visitId as string,
    p_member_id: d.memberId,
    p_visit_date: d.date,
    p_time_start: d.start,
    p_time_end: d.end,
  });
  if (take.error) {
    logEvent("warn", "query.failed", { op: "member_slot_take_window", ...errorFields(take.error) });
    return { ok: true, fact: overlap };
  }
  return { ok: true, fact: combineMemberBusy(overlap, take.data) };
}
