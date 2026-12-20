// FIELD-DEGRADE-1b (contract docs/agents/briefs/FIELD-DEGRADE-1.md, ADR-272): the words for what could not be read on /field.
// Her day stays; one box above her visits names everything that is missing and has the one «Erneut laden». Pure; no I/O.
// Wording PROPOSED by `eng`; `uxa` and `cra` decide at the gate.

import type { NoticeLine } from "@/components/feedback/NotLoaded";
import { CONFIRM_TODO_LABEL } from "@/features/assessment/rules";
import { SINCE_LAST_MISSING_TEXT } from "@/features/handover/rules";
import {
  VISIT_ALERTS_UNAVAILABLE_MISSING, VISIT_ALERTS_UNAVAILABLE_NEXT, VISIT_ALERTS_UNAVAILABLE_NOTICE,
} from "@/features/team/aux-list";
import { zurichTime } from "./time";
import { COUNTERSIGN_HEADING, TEAM_OFFERS_HEADING } from "./todo";

/** UXR-483 (FIELD-DEGRADE-1-F1): in the box the returned list says what was returned; its own heading stays «Zurückgegeben». */
export const RETURNED_BOX_NAME = "Zurückgegebene Berichte";
/** The side lists of /field in the order of the page, each with the name it has there (the returned list: UXR-483). */
export const FIELD_LIST_NAME = {
  returned: RETURNED_BOX_NAME,
  countersign: COUNTERSIGN_HEADING,
  assessments: CONFIRM_TODO_LABEL,
  teamOffers: TEAM_OFFERS_HEADING,
  openVisits: "Offen im Team",
  cover: "Übernahmen im Netzwerk",
  teamOpenReports: "Offene Berichte im Team",
  absences: "Abwesenheiten im Team",
} as const;
export type FieldList = keyof typeof FIELD_LIST_NAME;
/** Everything that may be missing while her day stays. Visits, reports, her memberships and the alerts' read are not here. */
export type FieldMissing = FieldList | "visitAlerts" | "safetyAlerts" | "sinceLast" | "colleagues" | "qualityTypes";

export const FIELD_LISTS_HINT = "Hier können Punkte fehlen, die du noch erledigen musst.";
/**
 * CGR-402 (S2, PS-332; FIELD-DEGRADE-1-F1): an accepted cover stands only in «Übernahmen im Netzwerk», never among her
 * visits, so when that list is missing a visit she took over may be missing from her day. Words of `uxa`; PROPOSED until
 * `cra` confirms them in the gate window (brief B1).
 */
export const COVER_MISSING_HINT = "Auch ein Einsatz, den du übernommen hast, kann fehlen.";
// UXR-483 (brief B3, default «drop»): «Das steht auch beim Einsatz.» is gone from the box. It stood twice and could be read as
// if the safety notes stood at the visit. `uxa` may still choose «Beim Einsatz steht, was du tun kannst.» in the gate window.
export const COLLEAGUES_NOT_LOADED = "Die Teammitglieder für «Ich kann nicht arbeiten» konnten nicht geladen werden.";
export const COLLEAGUES_HINT = "Wenn du nicht arbeiten kannst, melde dich direkt bei deinem Team.";
export const QUALITY_TYPES_NOT_LOADED = "Die Liste der Qualitätsereignisse konnte nicht geladen werden.";
/** In the section of the card, where the form for an event would stand. */
export const QUALITY_TYPES_INSTEAD = "Ein Ereignis melden geht erst wieder, wenn sie geladen ist. Beobachtungen kannst du erfassen.";

/** UXR-482: she tapped «Erneut laden» and something is still missing. `at` is the instant the server read the page. */
export const triedAgainText = (at: number) => `Um ${zurichTime(new Date(at).toISOString())} erneut versucht: Das fehlt weiterhin.`;

/**
 * UXR-485 (FIELD-DEGRADE-1-F1): her tap on «Erneut laden», and the read that answered it. `answer` is the render marker of
 * the first read after the tap (the instant the server read the page); `day` the day shown at the tap.
 */
export type ReadAgainTap = { marker: number | undefined; missing: readonly FieldMissing[]; day: string; answer?: number };
/** The read now on screen is the one that answered her tap (not a later carried read, not another day). */
export const answersTap = (tap: ReadAgainTap | null, marker: number | undefined, day: string): tap is ReadAgainTap & { answer: number } =>
  tap !== null && tap.answer !== undefined && marker === tap.answer && day === tap.day;
/**
 * UXR-485: the line «erneut versucht» only in the read that answered her tap, on the day of the tap, and only when something
 * that was missing at her tap is still missing (a list that failed for the first time is not «weiterhin» missing).
 */
export function triedAgainLine(tap: ReadAgainTap | null, marker: number | undefined, day: string, missing: readonly FieldMissing[]): string | null {
  if (!answersTap(tap, marker, day)) return null;
  return missing.some((m) => tap.missing.includes(m)) ? triedAgainText(tap.answer) : null;
}
/** UXR-484: after a good «Erneut laden» the focus goes to the first link under «Zu erledigen», otherwise to her first visit. */
export const BACK_FOCUS_AT = ['[data-testid="todo-links"] a', 'ol[aria-label="Einsätze"] article'] as const;

/** CGR-363: a visit of a case without any alert row. The database gives one row per category, also when nothing is recorded. */
export const SAFETY_ALERTS_NOT_LOADED = "Die Sicherheitshinweise zu diesem Einsatz konnten nicht geladen werden.";
export const SAFETY_ALERTS_HINT = "Es kann etwas erfasst sein, das du hier nicht siehst. Frag im Zweifel im Team nach.";
export const SAFETY_ALERTS_BOX = "Sicherheitshinweise konnten nicht für jeden Einsatz geladen werden.";
export const ALERT_VALUE_NOT_LOADED = "nicht geladen";
/** First day with an active category (`active_from`, migration 0073). Visits before it have no rows by right. */
export const ALERTS_SINCE = "2026-10-24";

/** The visits whose safety alerts are missing (CGR-363). */
export function visitsWithoutAlerts(
  visits: readonly { visit_id: string; case_id: string | null; visit_date: string }[],
  alerts: readonly { visit_id: string | null }[],
): string[] {
  const read = new Set(alerts.map((a) => a.visit_id));
  return visits.filter((v) => v.case_id && v.visit_date >= ALERTS_SINCE && !read.has(v.visit_id)).map((v) => v.visit_id);
}

/** The lines of the one box, the ones about safety first; none when nothing is missing. */
export function fieldNoticeLines(missing: readonly FieldMissing[]): NoticeLine[] {
  const has = (m: FieldMissing) => missing.includes(m);
  const names = (Object.keys(FIELD_LIST_NAME) as FieldList[]).filter(has).map((k) => FIELD_LIST_NAME[k]);
  return [
    ...(has("safetyAlerts") ? [{ text: SAFETY_ALERTS_BOX }] : []),
    ...(has("visitAlerts") ? [{ text: VISIT_ALERTS_UNAVAILABLE_NOTICE, hint: `${VISIT_ALERTS_UNAVAILABLE_MISSING} ${VISIT_ALERTS_UNAVAILABLE_NEXT}` }] : []),
    ...(has("sinceLast") ? [{ text: SINCE_LAST_MISSING_TEXT }] : []),
    ...(names.length > 0 ? [{ text: `Nicht geladen: ${names.join(" · ")}`, hint: has("cover") ? `${FIELD_LISTS_HINT} ${COVER_MISSING_HINT}` : FIELD_LISTS_HINT }] : []),
    ...(has("colleagues") ? [{ text: COLLEAGUES_NOT_LOADED, hint: COLLEAGUES_HINT }] : []),
    ...(has("qualityTypes") ? [{ text: QUALITY_TYPES_NOT_LOADED }] : []),
  ];
}
