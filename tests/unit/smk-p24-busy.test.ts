import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TAKE_HEADING } from "@/features/field/heading";
import { cardAccessibleName } from "@/features/visits/overlap-rules";
import { getVisitStatusLabel } from "@/features/visits/types";
import { ASSESSMENT_MINUTES, durchgangSlots, type Slot } from "../e2e/support/durchgang-time";
import * as target from "../staging-smoke/target";

// SMK-P24-BUSY (brief docs/agents/briefs/SMK-P24-BUSY.md; PO decision 2026-12-15 09:55 on #2623), red probe.
// Staging case, R6 window 16 (smoke 49481438697, job 152333624273): path 24 chose its assessment with `durchgangSlots()`
// at 07:30:16 UTC = 08:40–09:25 Zurich, while path 3 of the same run had left the Basel nurse a live take 08:50–09:00.
// `public.plan_visit` refuses that correctly (`member_take_window`, CGR-289 (c)); the smoke named neither the collision
// nor the refusal. Path 23 reads her busy times first (SMK-P23 (b)); paths 24, 25 and 26 do not.
// Contract of the fix, as tested here: `assessmentSlot(path, nowMs, busy)` in target.ts. Fixed rule, no AI.

type AssessmentSlot = (path: number, nowMs: number, busy: readonly target.BusyMinutes[]) => Slot | null;
/** The function the package adds; on the base it is missing, so each case that calls it is red by name. */
function assessmentSlot(...args: Parameters<AssessmentSlot>): Slot | null {
  const fn = (target as unknown as { assessmentSlot?: AssessmentSlot }).assessmentSlot;
  if (!fn) throw new Error("SMK-P24-BUSY: target.ts has no assessmentSlot; paths 24 to 26 choose their slot without looking");
  return fn(...args);
}

const WINDOW_16 = Date.parse("2026-12-15T07:30:16Z");
const TAKE = { from: "08:50", to: "09:00" };
// Signed by path 3, so the card reads «Abgeschlossen» although the take stays live.
const TAKE_CARD = { name: cardAccessibleName(`${TAKE.from} – ${TAKE.to}`, TAKE_HEADING, undefined), status: getVisitStatusLabel("completed"), responsible: "" };
const zurich = (hhmm: string) => Date.parse(`2026-12-15T${hhmm}:00+01:00`);
const minute = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const overlaps = (a: Slot, b: Slot) => minute(a.from) < minute(b.to) && minute(b.from) < minute(a.to);

const spec = readFileSync(join(__dirname, "../staging-smoke/founder-click-paths.spec.ts"), "utf8");
/** The source of one click path, from its `test("path <n>:` to the next top-level `});`. */
function pathSource(path: number): string {
  const start = spec.indexOf(`test("path ${path}: `);
  expect(start, `path ${path} exists in the spec`).toBeGreaterThanOrEqual(0);
  return spec.slice(start, spec.indexOf("\n});\n", start));
}

describe("SMK-P24-BUSY: the recorded collision of R6 window 16", () => {
  it("control: without the busy input the slot lies over her live take", () => {
    const base = durchgangSlots(WINDOW_16)!.assessment;
    expect(base).toEqual({ from: "08:40", to: "09:25" });
    expect(overlaps(base, TAKE)).toBe(true);
  });

  it("control: path 23's card reader sees the signed take as busy", () => {
    expect(target.path23BusyFromFieldCards([TAKE_CARD])).toEqual([[minute(TAKE.from), minute(TAKE.to)]]);
  });

  for (const path of [24, 25, 26]) {
    it(`path ${path}: the assessment starts after the take, same duration`, () => {
      const slot = assessmentSlot(path, WINDOW_16, target.path23BusyFromFieldCards([TAKE_CARD]))!;
      expect(slot).toEqual({ from: "09:00", to: "09:45" });
      expect(minute(slot.to) - minute(slot.from)).toBe(ASSESSMENT_MINUTES);
    });
  }
});

describe("SMK-P24-BUSY: window and refusals stay as they are", () => {
  it("with no busy interval the slot and the midnight window equal durchgangSlots", () => {
    for (const t of ["02:19", "02:20", "08:30", "12:00", "21:59", "22:05", "23:00"]) {
      expect(assessmentSlot(24, zurich(t), []), t).toEqual(durchgangSlots(zurich(t))?.assessment ?? null);
    }
  });

  it("no free slot left today is a named failure with the number of the path, never a skip", () => {
    for (const path of [24, 25, 26]) {
      expect(() => assessmentSlot(path, zurich("08:30"), [[0, 24 * 60]]))
        .toThrow(new RegExp(`^staging-smoke path ${path}: Vorbedingung fehlt: kein freies Zeitfenster`));
    }
  });
});

describe("SMK-P24-BUSY: wiring of paths 24 to 26 in the spec", () => {
  for (const path of [24, 25, 26]) {
    it(`path ${path} reads her /field day before it chooses the slot`, () => {
      const src = pathSource(path);
      const read = src.indexOf(`nurseBusyOn(page, zurichDay(), "path ${path}", path23BusyFromFieldCards)`);
      const choose = src.indexOf(`assessmentSlot(${path}, Date.now(), busy)`);
      expect(read, "her busy times are read, signed takes included").toBeGreaterThanOrEqual(0);
      expect(choose, "the slot is chosen from them").toBeGreaterThan(read);
      expect(src, "the choice without looking is gone").not.toContain("const slots = durchgangSlots()");
    });

    it(`path ${path}: a refused save fails with the refusal text of the form`, () => {
      const line = pathSource(path).split("\n").find((l) => l.includes(`"path ${path} plan assessment"`));
      expect(line, "the guarded wait of the save").toBeDefined();
      expect(line).toContain('plan.getByTestId("command-error")');
    });
  }
});
