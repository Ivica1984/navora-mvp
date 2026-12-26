// TEAM-2 (brief docs/agents/briefs/TEAM-2.md, A1–A3): candidate slots for the e2e chain absence → release → take.
// Pure TypeScript, no Playwright import, unit-tested in tests/unit/team2-slots.test.ts. Which candidate is free is asked
// of the local database by tests/e2e/support/team2-fixture.ts (absence, live take window, own visit of the people).

import { hhmm, zurichDay, zurichMinuteOfDay } from "./durchgang-time";

export type DaySlot = { day: string; from: string; to: string };

/** Length of every TEAM-2 visit in minutes (30 C or 30 A minutes fill it exactly; 0012 refuses more than the window). */
export const TEAM2_VISIT_MINUTES = 30;

/**
 * A1 visit: a weekday-independent morning slot 8 to 12 days ahead (inside the 14 days «Offen im Team» lists from the
 * shown day, far from the near-term rows other specs write), 09:00–09:30, in this order.
 */
export function farSlotCandidates(nowMs: number): DaySlot[] {
  return [8, 9, 10, 11, 12].map((d) => ({ day: zurichDay(nowMs, d), from: "09:00", to: "09:30" }));
}

/**
 * A2 visit: OPS1 raises `visit_uncovered` only for a visit that starts within 24 h (0019 rule, 24 hours). Candidates
 * start at the next quarter hour at least 2 h ahead (time for the run before the start passes), then every hour,
 * ten candidates, so the last starts at most 11 h 45 min ahead. A slot never crosses Zurich midnight.
 */
export function nearSlotCandidates(nowMs: number): DaySlot[] {
  const now = zurichMinuteOfDay(nowMs);
  const first = Math.ceil((now + 120) / 15) * 15;
  const out: DaySlot[] = [];
  for (let i = 0; i < 10; i++) {
    const start = first + i * 60;
    const dayOffset = Math.floor(start / 1440);
    const m = start % 1440;
    if (m + TEAM2_VISIT_MINUTES > 1439) continue; // would end at or after midnight
    out.push({ day: zurichDay(nowMs, dayOffset), from: hhmm(m), to: hhmm(m + TEAM2_VISIT_MINUTES) });
  }
  return out;
}

/** «05.12.» as OPS1 writes the date into an uncovered visit's detail (to_char 'DD.MM.'). */
export function ops1DayMonth(day: string): string {
  const [, m, d] = day.split("-");
  return `${d}.${m}.`;
}
