"use client";

import { useEffect, useState } from "react";
import { readClientOverlapFact } from "@/features/visits/overlap-read";
import { overlapNote, type OverlapFact } from "@/features/visits/overlap-rules";

export type OverlapSlot = { date: string; start: string; end: string };

/** Reads date, start and end from a form whose inputs are named `date`, `start`, `end` (missing ones as given). */
export function slotFromForm(form: HTMLFormElement, fallback: OverlapSlot): OverlapSlot {
  const data = new FormData(form);
  const read = (k: keyof OverlapSlot) => {
    const v = data.get(k);
    return typeof v === "string" ? v : fallback[k];
  };
  return { date: read("date"), start: read("start"), end: read("end") };
}

/**
 * VIS2-1 / VIS2-2 / VIS2-5 (1) (ADR-121): the client's overlap for the times in the form. Re-read whenever the slot
 * changes (debounced) and whenever the form is offered again (mount); an answer for an earlier slot is never used.
 * `shown` is whether the sentence is on screen now: the save sends it as `overlap_shown` (VIS2-4).
 * OVERLAP-READ (ADR-270): while `saving`, nothing is asked and a running question is dropped. An answer that came later
 * could already count the visit she is just saving, and would stand there as an overlap with itself. What is on screen
 * stays. If the save is refused or its answer is lost, the form asks again.
 */
export function useOverlapNote(caseId: string | null, visitId: string | null, slot: OverlapSlot, today: string, enabled = true, saving = false) {
  const [fact, setFact] = useState<{ key: string; value: OverlapFact } | null>(null);
  const key = `${caseId ?? ""}|${visitId ?? ""}|${slot.date}|${slot.start}|${slot.end}`;

  useEffect(() => {
    if (!enabled || saving) return;
    let live = true;
    const question = new AbortController();
    const timer = setTimeout(() => {
      void readClientOverlapFact({ caseId, visitId, date: slot.date, start: slot.start, end: slot.end }, question.signal).then(
        (value) => { if (live) setFact({ key, value }); },
        () => { if (live) setFact({ key, value: null }); },
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
      question.abort();
    };
  }, [enabled, saving, key, caseId, visitId, slot.date, slot.start, slot.end]);

  const answered = enabled && fact !== null && fact.key === key;
  const note = answered ? overlapNote(slot.date, fact.value, today) : null;
  return { note, shown: note !== null, answered };
}

/**
 * VIS2-1: the sentence, `info`, below "Von"/"Bis"; a polite status region, so it is announced when it appears and
 * disappears with the times. It never blocks or delays the save and adds no field or colour above `info`. The save
 * button points at it (`aria-describedby` = `id`).
 */
export default function OverlapNote({ id, note, answered }: { id: string; note: string | null; answered: boolean }) {
  return (
    // data-read: whether the answer for the current times has arrived (tests wait on it; nothing else reads it).
    <p id={id} data-testid="overlap-note" data-tone="info" data-read={answered ? "yes" : "no"} role="status" aria-live="polite"
      className={note ? "rounded-lg border border-stone-300 bg-white p-2 text-sm text-stone-700" : "sr-only"}>
      {note ?? ""}
    </p>
  );
}

/** VIS2-5 (2): the server found an overlap the form did not show; shown on the card after the save (`info`). */
/** SAVED-SAID (ADR-282): `region={false}` inside the saved region (`SavedAfterSave`), which is the one live region then. */
export function OverlapAfterSave({ note, region = true }: { note: string | null; region?: boolean }) {
  if (!note) return null;
  return (
    <p role={region ? "status" : undefined} data-testid="overlap-after-save" data-tone="info" className="mt-1 rounded-lg border border-stone-300 bg-white p-2 text-sm text-stone-700">
      {note}
    </p>
  );
}
