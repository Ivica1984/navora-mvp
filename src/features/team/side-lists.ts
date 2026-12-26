// TEAM-DEGRADE 1 (UXR-450, CGR-377, AUT-398, ADR-265): the names and words for a side list that could not be read. A failed
// read is never shown as «nothing to do». Pure; no I/O. Words of `uxa` (#2623, 2026-12-16); `cra` and `uxa` confirm at the gate.

import type { NoticeLine } from "@/components/feedback/NotLoaded";

/** The side lists of /team in the order of the page. Their headings use the same names. */
export const SIDE_LIST_NAME = {
  lookback: "Rückblick nach einem Stopp",
  successors: "Offene Verantwortung nach Austritt",
  leavers: "Austritte in den nächsten 14 Tagen",
  admissions: "Aufnahme ins Team",
  // SAVED-SAID (CGR-396, ADR-282; words PROPOSED, `uxa` decides): the line at a planned visit that overlaps another visit
  // of the same client. When it could not be read, the notice names it; the visits never read as «no overlap».
  clientOverlaps: "Überschneidungen bei derselben Person",
} as const;
export type SideList = keyof typeof SIDE_LIST_NAME;

export const SIDE_LISTS_HINT = "Hier können Punkte fehlen, die ihr noch erledigen müsst.";
/** Its own sentence, because it concerns the safety signals (`uxa`); in the same box (`po` 2026-12-17). */
export const OUTSIDE_DELIVERY_NOT_LOADED = "Ob alle im Team Signale ausserhalb der App erhalten, konnte nicht geladen werden.";

/** One line that names every missing list, in page order; none when nothing is missing. */
export function sideListLines(missing: readonly SideList[]): NoticeLine[] {
  const names = (Object.keys(SIDE_LIST_NAME) as SideList[]).filter((k) => missing.includes(k)).map((k) => SIDE_LIST_NAME[k]);
  return names.length === 0 ? [] : [{ text: `Nicht geladen: ${names.join(" · ")}`, hint: SIDE_LISTS_HINT }];
}

/** The lines of the one box on /team. */
export function teamNoticeLines(missing: readonly SideList[], outsideDeliveryMissing: boolean): NoticeLine[] {
  return [...sideListLines(missing), ...(outsideDeliveryMissing ? [{ text: OUTSIDE_DELIVERY_NOT_LOADED }] : [])];
}
