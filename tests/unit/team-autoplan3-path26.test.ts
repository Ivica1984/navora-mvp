import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AFTER_ABSENCE_PROPOSED, isPath24AbsenceText, isPath26AbsenceText, path23Names, path24Names, path25Names, path26Days, path26Names,
  PATH24_SLOT, PATH25_SLOT, PATH26_SLOT, PATH26_WINDOW_REFUSAL,
} from "../staging-smoke/target";
import { proposalLines } from "@/features/absence/after-absence";

// TEAM-AUTOPLAN-3 R7 (brief docs/agents/briefs/TEAM-AUTOPLAN-3.md R7; contract input §5): staging-smoke path 26. The
// path runs only against navora-staging after the merge; these checks keep its names, slot, days, clean-up matcher and
// place in the serial file honest in CI.
const root = join(__dirname, "..", "..");
const spec = readFileSync(join(root, "tests/staging-smoke/founder-click-paths.spec.ts"), "utf8");
const titles = [...spec.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]);
const start = spec.indexOf('test("path 26:');
const body = spec.slice(start, spec.indexOf("\n});\n", start)); // path 26 only: the home paths follow it (SMK-ORDER)

describe("path 26 names and slot", () => {
  it("are the run's own and differ from paths 23, 24 and 25", () => {
    const now = Date.parse("2026-12-08T11:41:00+01:00");
    const d = path26Names(4711, 1, now);
    expect(d.title).toMatch(/^Testlauf Abwesenheitsvorschlag \d+$/);
    expect(d.last).toMatch(/^Abwesenheitsvorschlag[a-j]+$/);
    expect(d.first).toBe("Test");
    for (const other of [path23Names(4711, 1, now), path24Names(4711, 1, now), path25Names(4711, 1, now)]) {
      expect(d.title).not.toBe(other.title);
      expect(d.last).not.toBe(other.last);
    }
  });
  it("uses 14:00–14:30, away from path 24's and path 25's slots", () => {
    expect(PATH26_SLOT).toEqual({ from: "14:00", to: "14:30" });
    expect(PATH26_SLOT.from).not.toBe(PATH24_SLOT.from);
    expect(PATH26_SLOT.from).not.toBe(PATH25_SLOT.from);
  });
  it("picks days +2..+7 only: inside the proposal window of propose_after_absence", () => {
    const now = Date.parse("2026-12-08T11:41:00+01:00");
    expect(path26Days(now)).toEqual(["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"]);
  });
  it("withdraws only its own absences (one day, its slot), never path 24's or another one", () => {
    expect(isPath26AbsenceText("Du · Do., 10.12. 14:00 – Do., 10.12. 14:30")).toBe(true);
    expect(isPath26AbsenceText("Du · Do., 10.12. 12:00 – Do., 10.12. 12:30")).toBe(false);
    expect(isPath26AbsenceText("Du · Do., 10.12. 14:00 – Fr., 11.12. 14:30")).toBe(false);
    expect(isPath26AbsenceText("Du · Do., 10.12.")).toBe(false);
    expect(isPath24AbsenceText("Du · Do., 10.12. 14:00 – Do., 10.12. 14:30")).toBe(false);
  });
  it("reads the proposal line the app writes", () => {
    const [line] = proposalLines({ kind: "done", result: { proposal: "ok", proposed: 1, without: 0, today: 0, later: 0 } });
    expect(line).toMatch(AFTER_ABSENCE_PROPOSED);
    expect(proposalLines({ kind: "not_run" })[0]).not.toMatch(AFTER_ABSENCE_PROPOSED);
  });
});

describe("path 26 in the spec file", () => {
  it("comes right after path 25 and before the home month path 18 (SMK-ORDER)", () => {
    const at = titles.findIndex((t) => t.startsWith("path 26: "));
    expect(titles[at - 1]).toMatch(/^path 25: /);
    expect(titles[at + 1]).toMatch(/^path 18: /);
  });
  it("refuses outside its day window with the named precondition, never a skip", () => {
    // SMK-P24-BUSY: before her /field day is read, and again on the slot chosen from it.
    expect(body).toContain("if (durchgangSlots() === null) throw new Error(PATH26_WINDOW_REFUSAL);");
    expect(body).toContain("if (assessment === null) throw new Error(PATH26_WINDOW_REFUSAL);");
    expect(PATH26_WINDOW_REFUSAL).toContain("Vorbedingung fehlt: zu nahe an Mitternacht");
    expect(body).not.toMatch(/test\.skip|test\.fixme/);
  });
  it("reads both dialog states, confirms the line, withdraws the absence and closes the case", () => {
    expect(body).toContain('absence.getByTestId("absence-released")');
    expect(body).toContain('toHaveAttribute("data-state", "ok")');
    expect(body).toContain("/^Vorschlag nach Abwesenheit, \\d{2}:\\d{2}$/");
    expect(body).toContain('"Bestätigen", exact: true');
    expect(body).toContain("withdrawPath26Absences(page)");
    expect(body).toContain('"Fall abschliessen"');
  });
});
