// OVERLAP-READ (ADR-270): how a form asks for an overlap. An ordinary request, so it never stands in the queue of the
// server actions, where the save she taps would have to wait for it. Anything but a plain answer is null: the form then
// says nothing, saving stays possible, and the database checks again at the save.

import { parseMemberOverlap, type MemberBusyFact } from "@/features/visits/member-overlap-rules";
import { parseOverlapFact, type OverlapFact } from "@/features/visits/overlap-rules";

export const OVERLAP_READ_PATH = "/api/visits/overlap";

type Slot = { caseId: string | null; visitId: string | null; date: string; start: string; end: string };

async function ask(body: Slot & { check: "client" | "member"; memberId?: string }, signal: AbortSignal): Promise<unknown> {
  // An incomplete slot (still typing) has no answer: no sentence, no request.
  if (!body.date || !body.start || body.end <= body.start) return null;
  const res = await fetch(OVERLAP_READ_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    // Signed out meanwhile: the proxy answers with the way to /login. That is no answer to this question.
    redirect: "manual",
    signal,
  });
  if (!res.ok) return null;
  return ((await res.json()) as { fact?: unknown } | null)?.fact ?? null;
}

export async function readClientOverlapFact(slot: Slot, signal: AbortSignal): Promise<OverlapFact> {
  const fact = (await ask({ check: "client", ...slot }, signal)) as Partial<NonNullable<OverlapFact>> | null;
  return parseOverlapFact(fact && { overlap: fact.overlap, time_start: fact.timeStart, time_end: fact.timeEnd });
}

export async function readMemberBusyFact(slot: Slot & { memberId: string }, signal: AbortSignal): Promise<MemberBusyFact> {
  const fact = await ask({ check: "member", ...slot }, signal);
  return fact === "take_window" ? fact : parseMemberOverlap(fact);
}
