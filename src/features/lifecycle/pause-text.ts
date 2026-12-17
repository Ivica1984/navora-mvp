// PAUSE-MOVE (CGR-385, CGR-386, AUT-403; brief docs/agents/briefs/PAUSE-MOVE.md; ADR-268): why the database refused to plan or
// move a visit of a case, in words she can act on. Fixed texts; the database decides, nothing is judged here.
// PROPOSED: the words are confirmed by `cra` and `uxa` at the gate.

const dateText = (iso: string) => iso.split("-").reverse().join(".");

/** `reschedule_visit` refused with `case_paused` (migration 0236): the day lies inside the pause. */
export function casePausedMoveText(expectedEnd: unknown, endPassed: unknown): string {
  const end = typeof expectedEnd === "string" && /^\d{4}-\d{2}-\d{2}$/.test(expectedEnd) ? dateText(expectedEnd) : null;
  if (!end) return "Nicht verschoben: Der Fall ist pausiert, und es ist kein Ende erfasst. Setze den Fall zuerst auf der Teamseite fort.";
  if (endPassed === true) {
    return `Nicht verschoben: Der Fall ist noch pausiert, obwohl das voraussichtliche Ende (${end}) vorbei ist. Setze den Fall auf der Teamseite fort oder trage dort ein neues Ende ein.`;
  }
  return `Nicht verschoben: Der Fall ist voraussichtlich bis ${end} pausiert, dieser Tag eingeschlossen. Wähle einen späteren Tag.`;
}

/** The insert guard of 0024 (`guard_visit_planning`): no new visit on a paused, closed or not ready case. */
export function caseNotPlannableText(error: { code?: string; message?: string } | null | undefined): string | null {
  if (error?.code === "NV003") {
    return "Nicht gespeichert: Nach der Wiedereröffnung fehlen im Fall noch Angaben. Ergänzt sie zuerst, dann könnt ihr wieder planen.";
  }
  if (error?.code !== "NV002") return null;
  if (error.message === "the case is paused") {
    return "Nicht gespeichert: Der Fall ist pausiert. Neue Einsätze könnt ihr planen, sobald der Fall fortgesetzt ist.";
  }
  if (error.message === "the case is closed") {
    return "Nicht gespeichert: Der Fall ist abgeschlossen. Für neue Einsätze muss er zuerst wiedereröffnet werden.";
  }
  return null;
}
