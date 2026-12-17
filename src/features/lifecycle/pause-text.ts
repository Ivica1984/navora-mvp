// PAUSE-MOVE (CGR-385, CGR-386, AUT-403; brief docs/agents/briefs/PAUSE-MOVE.md; ADR-268): why the database refused to plan or
// move a visit of a case, in words she can act on. Fixed texts; the database decides, nothing is judged here.
// PROPOSED: the words are confirmed by `cra` and `uxa` at the gate.

const dateText = (iso: string) => iso.split("-").reverse().join(".");

/**
 * `reschedule_visit` refused with `case_paused` (migration 0236): the day lies inside the pause.
 * PAUSE-MOVE-F1: every call to resume names when that is right (CGR-390); `toToday`: «Heute machen» has no day to choose (UXR-468).
 */
export function casePausedMoveText(expectedEnd: unknown, endPassed: unknown, toToday = false): string {
  const end = typeof expectedEnd === "string" && /^\d{4}-\d{2}-\d{2}$/.test(expectedEnd) ? dateText(expectedEnd) : null;
  if (!end) return "Nicht verschoben: Der Fall ist pausiert, und es ist kein Ende erfasst. Ist die Person zurück, setze den Fall auf der Teamseite fort. Danach kannst du den Einsatz verschieben.";
  if (endPassed === true) {
    return `Nicht verschoben: Der Fall ist noch pausiert, obwohl das voraussichtliche Ende (${end}) vorbei ist. Ist die Person zurück, setze den Fall auf der Teamseite fort. Ist sie noch nicht zurück, trage dort ein neues Ende ein.`;
  }
  const next = toToday
    ? "Der Einsatz bleibt am geplanten Tag. Ist die Person schon zurück, setze den Fall auf der Teamseite fort."
    : "Wähle einen späteren Tag.";
  return `Nicht verschoben: Der Fall ist voraussichtlich bis ${end} pausiert, dieser Tag eingeschlossen. ${next}`;
}

/** PAUSE-MOVE-F1 (CGR-391, migration 0237): no move to today or later on a closed case, or on a reopened one that is not ready. */
export const CASE_MOVE_REFUSED: Record<string, string> = {
  case_closed: "Nicht verschoben: Der Fall ist abgeschlossen. Wird die Person wieder betreut, eröffne den Fall zuerst auf der Teamseite wieder.",
  case_not_ready: "Nicht verschoben: Nach der Wiedereröffnung fehlen im Fall noch Angaben. Ergänzt sie zuerst, dann könnt ihr den Einsatz verschieben.",
};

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
