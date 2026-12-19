// PAUSE-MOVE-F2 (CGR-394; brief docs/agents/briefs/PAUSE-MOVE-F2.md; ADR-281): the card of a still open visit of a closed case
// says that the case is closed, also after a death. Display only: starting and recording stay possible (`cra`, #2772 point 2),
// so care that was given is never lost. The date comes from public.field_visits (case_closed_on, migration 0239), read with
// her own rights. Words PROPOSED until `uxa` decides at the gate.

const OPEN = new Set(["planned", "started", "paused"]);

/** «Fall abgeschlossen am TT.MM.JJJJ» for an open visit of a closed case; null otherwise or when the date is not a date. */
export function caseClosedLine(caseClosedOn: unknown, status: string | null | undefined): string | null {
  if (typeof caseClosedOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(caseClosedOn)) return null;
  if (!OPEN.has(status ?? "")) return null;
  return `Fall abgeschlossen am ${caseClosedOn.split("-").reverse().join(".")}`;
}
