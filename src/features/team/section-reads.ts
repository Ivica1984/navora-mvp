// TEAM-DEGRADE 2 (brief docs/agents/briefs/TEAM-DEGRADE-2.md, ADR-266): the words for a part of /team or /operations that
// could not be read. The part says so in its own place and the rest of the page stays. Pure; no I/O. The three sentences
// about amounts are from `uxa` (#2623, 2026-12-16); the others are PROPOSED by `eng`, `cra` and `uxa` confirm at the gate.

import type { NoticeLine } from "@/components/feedback/NotLoaded";

export const ESTIMATE_NOT_LOADED = "Die Schätzung für diesen Monat konnte nicht geladen werden.";
/** Why «Abrechnungsfakten erzeugen» is not offered (contract: she could not see its result). */
export const FACTS_NOT_OFFERED = "Abrechnungsfakten lassen sich erst erzeugen, wenn sie wieder da ist.";
export const INVOICE_DRAFTS_NOT_LOADED = "Die Rechnungsentwürfe konnten nicht geladen werden.";
export const PRICES_NOT_LOADED = "Die Stundenpreise konnten nicht geladen werden.";

export const CASE_STATUS_NOT_LOADED = "Fallstatus unbekannt: Er konnte nicht geladen werden. Der Fall kann pausiert sein.";
export const CLOSED_CASES_NOT_LOADED = "Die abgeschlossenen Fälle konnten nicht geladen werden.";
export const CONTINUITY_NOT_LOADED = "Die Kontinuität für diesen Monat konnte nicht geladen werden.";
export const ASSESSMENTS_NOT_LOADED = "Die Bedarfsabklärungen konnten nicht geladen werden.";
export const PLAN_BASIS_NOT_LOADED = "Auf welcher Bedarfsabklärung der Pflegeplan beruht, konnte nicht geladen werden.";
export const INSTRUMENTS_NOT_LOADED =
  "Erfassen und Ersetzen sind zurzeit nicht möglich, weil die Liste der Instrumente nicht geladen werden konnte.";
export const GP_NOTICES_NOT_LOADED = "Ob die Hausärztin oder der Hausarzt informiert wurde, konnte nicht geladen werden.";
/** Shown with the line of the part while a form with her entries is open there. */
export const FORM_KEPT = "Deine Eingaben bleiben stehen. Speichern geht wieder, sobald die Angaben geladen sind.";

/** The parts of a case card in the order of the card. */
export const CASE_PART_NAME = {
  gpNotices: "Hausärztin/Hausarzt informiert",
  lifecycle: "Fallstatus",
  continuity: "Kontinuität",
  assessments: "Bedarfsabklärung",
  instruments: "Liste der Instrumente",
} as const;
export type CasePart = keyof typeof CASE_PART_NAME;

export const CASE_PARTS_HINT = "Was fehlt, steht auch bei jedem Fall.";

/** The one box above the case cards (one «Erneut laden» for all of them); none when nothing is missing. */
export function casePartLines(missing: readonly CasePart[]): NoticeLine[] {
  const names = (Object.keys(CASE_PART_NAME) as CasePart[]).filter((k) => missing.includes(k)).map((k) => CASE_PART_NAME[k]);
  return names.length === 0 ? [] : [{ text: `Nicht geladen: ${names.join(" · ")}`, hint: CASE_PARTS_HINT }];
}
