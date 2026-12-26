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

/**
 * PAUSE-MOVE-F2 (UXR-474, `po` decision D1 option (a)): who adds the missing entries after a reopening. The entries are edited
 * on «Aufnahme», which only `admin` and `operations` open (INTAKE_PAGE_ROLES); no right changes. PROPOSED until `cra` confirms.
 */
export const MISSING_ENTRIES_NEXT_STEP = "Admin oder Operations ergänzen sie auf der Seite «Aufnahme».";

/** CASE-CLOSED-WORDS: the page whose visit card cancels a visit (PAGE_LABEL.field). */
export const CANCEL_PAGE = "Mein Tag";

/**
 * PAUSE-MOVE-F1 (CGR-391, migration 0237): no move to today or later on a closed case, or on a reopened one that is not ready.
 * PAUSE-MOVE-F2: `case_not_ready` also on a paused case after its expected end (CGR-393, migration 0239); `case_closed` is the
 * neutral sentence of the `cra` gate comment on #2772 (CGR-392; also right after a death; PROPOSED, `uxa` has the last word).
 */
export const CASE_MOVE_REFUSED: Record<string, string> = {
  // CASE-CLOSED-WORDS (UXR-499, TEAM-FOLLOWUPS): one form of address («ihr», as `case_not_ready`), and the sentence names
  // the page and the control that cancel (/team has none). Words PROPOSED, `cra` confirms (also after a death).
  case_closed: `Nicht verschoben: Der Fall ist abgeschlossen. Solange er abgeschlossen ist, sind ab heute keine Einsätze möglich. Hat dieser Einsatz nicht stattgefunden, sagt ihn in «${CANCEL_PAGE}» auf der Einsatzkarte unter «Mehr» → «Einsatz absagen» ab.`,
  case_not_ready: `Nicht verschoben: Nach der Wiedereröffnung fehlen im Fall noch Angaben. ${MISSING_ENTRIES_NEXT_STEP} Danach könnt ihr den Einsatz verschieben.`,
};

/** The insert guard of 0024 (`guard_visit_planning`): no new visit on a paused, closed or not ready case. */
export function caseNotPlannableText(error: { code?: string; message?: string } | null | undefined): string | null {
  if (error?.code === "NV003") {
    return `Nicht gespeichert: Nach der Wiedereröffnung fehlen im Fall noch Angaben. ${MISSING_ENTRIES_NEXT_STEP} Danach könnt ihr wieder planen.`;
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
