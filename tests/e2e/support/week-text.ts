// HD-PEN-HAND-F1-F2 UXR-326 (b): the expected week words of a shown week that is not the current one, for the e2e specs
// and the staging smoke. Written out from the ISO week and the ISO week-numbering year (not from `weekRangeText`, the
// function under test), so a spec fails when the page drops or adds the year. `today` is the Zurich day of the run.
import { isoWeek, isoWeekYear } from "@/features/home-plan/rules";
import { zurichDay } from "./durchgang-time";

export function otherWeekText(day: string, today: string = zurichDay()): string {
  const year = isoWeekYear(day);
  return year === isoWeekYear(today) ? `in KW ${isoWeek(day)}` : `in KW ${isoWeek(day)}/${year}`;
}

// HD-TXT-F1 (`uxa` UXR-328): the expected start of the week title on /heim («KW 1/2028 · …»), written out the same way.
export function otherWeekTitleStart(day: string, today: string = zurichDay()): string {
  const year = isoWeekYear(day);
  return year === isoWeekYear(today) ? `KW ${isoWeek(day)} · ` : `KW ${isoWeek(day)}/${year} · `;
}
