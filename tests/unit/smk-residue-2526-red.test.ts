import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatDayLabel } from "@/features/field/rules";
import { path23Leftovers, path23Names, path25Names, path26Names, PATH25_SLOT, PATH26_SLOT, type TeamCaseCard } from "../staging-smoke/target";

// probe(SMK-RESIDUE-2526), RED BY DESIGN, do not merge. Proposal by `eng` on #2949 (15:09 review note, 2026-12-23):
// paths 25 and 26 leave their open case and its planned visit behind when they abort; the next run plans its visit
// into the same slot on the same day, the day proposal refuses with `not_found_reason = overlap` (the double-booking
// rule working), and the path fails again. Read on navora-staging 15:10 to 15:12 (read only): on 2026-12-25, 14:00 four
// and 13:00 three open visits of earlier runs. Test code only; no `src/`, no `supabase/`. Each `it` below is red on
// `recovery/main` and names the gap it shows; the fix (PLANNED, not built) makes them green.
const root = join(__dirname, "..", "..");
const spec = readFileSync(join(root, "tests/staging-smoke/founder-click-paths.spec.ts"), "utf8");
const bodyOf = (path: number) => {
  const start = spec.indexOf(`test("path ${path}:`);
  return spec.slice(start, spec.indexOf("\n});\n", start));
};
const p25 = bodyOf(25);
const p26 = bodyOf(26);

const NOW = Date.UTC(2026, 11, 23, 10, 0); // 11:00 Zurich
const TODAY = formatDayLabel("2026-12-23");
const LATER = formatDayLabel("2026-12-25");

describe("SMK-RESIDUE-2526 (a): an aborted path 25 or 26 leaves its case open and nothing closes it", () => {
  it("documents the cause (green): path 23's clean-up leaves the cases of paths 25 and 26 untouched by design", () => {
    const own = path23Names(1950, 1, NOW);
    const residue: TeamCaseCard[] = [
      { name: `Fall Test ${path25Names(1940, 1, NOW).last}`, visits: [`${LATER} ${PATH25_SLOT.from}–${PATH25_SLOT.to} · Geplant`] },
      { name: `Fall Test ${path26Names(1940, 1, NOW).last}`, visits: [`${LATER} ${PATH26_SLOT.from}–${PATH26_SLOT.to} · Geplant`] },
    ];
    expect(path23Leftovers(residue, own, TODAY)).toEqual({ close: [], found: 0, foundToday: 0 });
  });

  it("RED: path 25 closes leftover «Wochenvorschlag» cases of earlier runs before it plans", () => {
    expect(p25, "path 25 has no clean-up of its own earlier cases").toMatch(/\[smoke-residue\] path 25: .*case/);
  });

  it("RED: path 26 closes leftover «Abwesenheitsvorschlag» cases of earlier runs, not only the absences", () => {
    expect(p26, "path 26 withdraws earlier absences but leaves their cases and visits open").toMatch(/\[smoke-residue\] path 26: .*case/);
  });
});

describe("SMK-RESIDUE-2526 (b): the day choice ignores visits already planned in the path's slot", () => {
  it("RED: path 25 does not plan into a fixed day +2 without looking at the slot", () => {
    expect(p25, "path 25 always plans on day +2, whatever already lies at 13:00").not.toContain("const planDay = zurichDay(Date.now(), 2);");
  });

  it("RED: path 26 skips a day with an open team visit in its slot, not only a day with a take of the nurse", () => {
    const choice = p26.slice(p26.indexOf("for (const candidate of path26Days("), p26.indexOf("if (day === null)"));
    expect(choice, "the loop checks only TAKE_HEADING").toMatch(/PATH26_SLOT|slot\.from/);
  });
});

describe("SMK-RESIDUE-2526 (c): a refusal says why before the assertion (AUT-438)", () => {
  it("RED: paths 25 and 26 print the day plan's reason line before they assert «one proposed line»", () => {
    expect(p25, "path 25 prints no day-plan-reason").toMatch(/console\.log\([^)]*day-plan-reason|dayPlanReason/);
    expect(p26, "path 26 prints no day-plan-reason").toMatch(/console\.log\([^)]*day-plan-reason|dayPlanReason/);
  });
});
