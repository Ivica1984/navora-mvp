"use client";

import { useEffect, useState } from "react";
import { readMemberBusyFact } from "@/features/visits/overlap-read";
import { memberBusyNote, type MemberBusyFact } from "@/features/visits/member-overlap-rules";
import type { OverlapSlot } from "@/components/visits/OverlapNote";
import { ATTENTION_LINE_CLASS } from "@/lib/ui/colors";

/**
 * PLAN3-16 (ADR-161, `cra` CGR-137): whether the chosen member already has a visit at the form's times, in any team.
 * Re-read whenever member or slot changes (debounced); an answer for an earlier member or slot is never used.
 * `shown` is whether the sentence is on screen now: the save sends it as `member_overlap_shown`.
 * OVERLAP-READ (ADR-270): while `saving`, nothing is asked and a running question is dropped, as in `useOverlapNote`.
 */
export function useMemberOverlapNote(
  caseId: string | null,
  visitId: string | null,
  member: { id: string; label: string; me: boolean } | null,
  slot: OverlapSlot,
  enabled = true,
  saving = false,
) {
  const [fact, setFact] = useState<{ key: string; value: MemberBusyFact } | null>(null);
  const memberId = member?.id ?? "";
  const key = `${caseId ?? ""}|${visitId ?? ""}|${memberId}|${slot.date}|${slot.start}|${slot.end}`;
  const active = enabled && memberId !== "";

  useEffect(() => {
    if (!active || saving) return;
    let live = true;
    const question = new AbortController();
    const timer = setTimeout(() => {
      void readMemberBusyFact({ caseId, visitId, memberId, date: slot.date, start: slot.start, end: slot.end }, question.signal).then(
        (value) => { if (live) setFact({ key, value }); },
        () => { if (live) setFact({ key, value: null }); },
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
      question.abort();
    };
  }, [active, saving, key, caseId, visitId, memberId, slot.date, slot.start, slot.end]);

  const answered = active && fact !== null && fact.key === key;
  const busy = answered ? memberBusyNote(fact.value, member) : null;
  const note = busy?.text ?? null;
  // HD-3s-F2-F1-F1 (UXR-302): `kind` = take_window when the save will be refused (the note states it before the click).
  return { note, shown: note !== null, answered, kind: busy?.kind ?? null };
}

/**
 * PLAN3-16: the one `info` line directly under "Verantwortlich"; a polite status region. It never blocks or delays
 * the save, adds no confirmation and no reason field. The save button points at it (`aria-describedby` = `id`).
 */
export default function MemberOverlapNote({ id, note, answered, kind = null }: {
  id: string;
  note: string | null;
  answered: boolean;
  kind?: "take_window" | "overlap" | null;
}) {
  const refusal = note !== null && kind === "take_window";
  return (
    // data-read: whether the answer for the current member and times has arrived (tests wait on it).
    // HD-3s-F2-F1-F1 (UXR-302): a take window is stated as the coming refusal (tone warning), still a polite status.
    // HD-3s-F2-F1-F2 (UXR-320): in the shared attention amber (ATTENTION_LINE_CLASS), not an own amber look.
    <p id={id} data-testid="member-overlap-note" data-tone={refusal ? "warning" : "info"} data-kind={kind ?? undefined}
      data-read={answered ? "yes" : "no"} role="status" aria-live="polite"
      className={note ? (refusal ? ATTENTION_LINE_CLASS
        : "rounded-lg border border-stone-300 bg-white p-2 text-sm text-stone-700") : "sr-only"}>
      {note ?? ""}
    </p>
  );
}

/** PLAN3-16: the server found the overlap the form did not show; stated after the save (`info`). */
/** SAVED-SAID (ADR-282): `region={false}` inside the saved region (`SavedAfterSave`), which is the one live region then. */
export function MemberOverlapAfterSave({ note, region = true }: { note: string | null; region?: boolean }) {
  if (!note) return null;
  return (
    <p role={region ? "status" : undefined} data-testid="member-overlap-after-save" data-tone="info" className="mt-1 rounded-lg border border-stone-300 bg-white p-2 text-sm text-stone-700">
      {note}
    </p>
  );
}
