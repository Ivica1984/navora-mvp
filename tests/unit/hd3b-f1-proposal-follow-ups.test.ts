// HD-3b-F1 (founder decision 2026-12-01 ca. 01:30, #1994 7296174841): the follow-ups of HD-3b in the pure parts of the
// stored proposal screen. CGR-301 (a) (b), UXR-337, UXR-338 (b), UXR-339, UXR-341, UXR-342. Synthetic data only; fixed,
// checkable rules; no AI.
import { describe, expect, it } from "vitest";
import type { DraftGap, DraftInput, DraftRow } from "@/features/home-plan/draft";
import {
  CLASS_HELD_TEXT, WITHOUT_GRADE_MARK, appliedRows, gradeDelta, gradeDeltaText, handChangeParts, openPlaces, parseStoredProposal,
  placeGradeNeeds, proposedAtText, rowGradeNeeds, withoutGrade,
} from "@/features/home-plan/proposal";
import { messageText, parseGradeDelta, withGradeDelta } from "@/features/home-plan/rules";

const ST = "00000000-0000-4000-b3f1-000000000002";
const NIGHT = "00000000-0000-4000-b3f1-000000000003";
const EARLY = "00000000-0000-4000-b3f1-000000000004";
const HF = "00000000-0000-4000-b3f1-000000000011";
const HF2 = "00000000-0000-4000-b3f1-000000000013";
const FAGE = "00000000-0000-4000-b3f1-000000000012";
const D = "2026-12-07";
const row = (staff: string, type = NIGHT, date = D): DraftRow => ({ date, station_id: ST, shift_type_id: type, staff_id: staff });

/** A minimal input: only the fields the grade counts read (cells, staff grades, shift classes, period). */
function input(cells: Array<{ type: string; total: number; grade: string | null; count: number; gradePresent?: number }>): DraftInput {
  return {
    from: D, to: D,
    shiftTypes: [{ id: NIGHT, code: "N", shift_class: "night" }, { id: EARLY, code: "F", shift_class: "early" }],
    staff: [{ id: HF, grade: "nurse_hf_fh" }, { id: HF2, grade: "nurse_hf_fh" }, { id: FAGE, grade: "fage_efz" }],
    absences: [], limits: { minRestHours: 11, maxConsecutiveDays: 6, fullTimeMinutesPerWeek: 2520 },
    cells: cells.map((c) => ({
      date: D, station_id: ST, shift_type_id: c.type, required_total: c.total, required_grade: c.grade,
      required_grade_count: c.count, grade_present: c.gradePresent ?? 0, present: 0, order: null,
    })),
  } as unknown as DraftInput;
}

describe("CGR-301 (b): the grade a row's cell still needs", () => {
  const night = input([{ type: NIGHT, total: 1, grade: "nurse_hf_fh", count: 1 }]);
  it("the only HF of a night 1 / 1 HF: the cell needs the HF from this row", () => {
    expect(rowGradeNeeds(night, [row(HF)])).toEqual(["nurse_hf_fh"]);
  });
  it("a second HF in the same cell: neither row alone is needed for the grade", () => {
    const two = input([{ type: NIGHT, total: 2, grade: "nurse_hf_fh", count: 1 }]);
    expect(rowGradeNeeds(two, [row(HF), row(HF2)])).toEqual([null, null]);
  });
  it("the grade already present from a stored assignment: no need", () => {
    expect(rowGradeNeeds(input([{ type: NIGHT, total: 2, grade: "nurse_hf_fh", count: 1, gradePresent: 1 }]), [row(FAGE)])).toEqual([null]);
  });
  it("a cell without a required grade: no need", () => {
    expect(rowGradeNeeds(input([{ type: EARLY, total: 1, grade: null, count: 0 }]), [row(FAGE, EARLY)])).toEqual([null]);
  });
  it("the mark goes on a person without that grade only", () => {
    expect(withoutGrade("nurse_hf_fh", "fage_efz")).toBe(true);
    expect(withoutGrade("nurse_hf_fh", "nurse_hf_fh")).toBe(false);
    expect(withoutGrade(null, "fage_efz")).toBe(false);
    expect(WITHOUT_GRADE_MARK).toBe("ohne verlangte Stufe");
  });
  it("open places: the grade of a cell that still misses it, also when the total is missing too", () => {
    const gaps: DraftGap[] = [
      { date: D, station_id: ST, shift_type_id: NIGHT, kind: "unfilled", missing_total: 1, missing_grade: 1, grade: "nurse_hf_fh", pool_active: 0, blocked: {} as DraftGap["blocked"] },
      { date: D, station_id: ST, shift_type_id: EARLY, kind: "unfilled", missing_total: 1, missing_grade: 0, grade: null, pool_active: 0, blocked: {} as DraftGap["blocked"] },
    ];
    const places = openPlaces(gaps);
    const needs = placeGradeNeeds(gaps, places);
    expect(needs.get(places[0].key)).toBe("nurse_hf_fh");
    expect(needs.get(places[1].key)).toBeNull();
  });
});

describe("CGR-301 (a): more places without the required grade than in the proposal, per shift class", () => {
  const night = input([{ type: NIGHT, total: 1, grade: "nurse_hf_fh", count: 1 }, { type: EARLY, total: 1, grade: null, count: 0 }]);
  it("the HF of the night changed to a FaGe by hand: night + 1 (pgTAP 197 §2 shows the database accepts it today)", () => {
    const d = gradeDelta(night, [row(HF)], [row(FAGE)]);
    expect(d).toEqual({ night: 1 });
    expect(gradeDeltaText(d)).toBe("Nach Ihren Änderungen sind mehr Plätze ohne verlangte Stufe als im Vorschlag: Nacht 1. Die Dienste sind in der Woche markiert.");  // HD-TXT-F4 UXR-366
  });
  it("no class worse: no line", () => {
    expect(gradeDelta(night, [row(HF)], [row(HF)])).toEqual({});
    expect(gradeDeltaText({})).toBeNull();
    // A better plan by hand is not reported as a delta (only classes that got worse).
    expect(gradeDelta(night, [row(FAGE)], [row(HF)])).toEqual({});
  });
  it("applied rows are the sent rows minus the database's refusals (ids case-insensitive)", () => {
    const sent = [row(HF), row(FAGE, EARLY)];
    expect(appliedRows(sent, [{ ...row(HF.toUpperCase()), reason: "staff_absent" }])).toEqual([row(FAGE, EARLY)]);
    expect(appliedRows(sent, null)).toEqual(sent);
    expect(appliedRows(sent, "nonsense")).toEqual(sent);
  });
  it("the URL carries class codes and whole numbers only, and anything else is no line", () => {
    const url = withGradeDelta("/heim?ansicht=woche", { night: 1, early: 2, late: 0 });
    expect(url).toBe("/heim?ansicht=woche&stufe=early%3A2.night%3A1");
    expect(parseGradeDelta(new URL(url, "http://x").searchParams.get("stufe") ?? undefined)).toEqual({ early: 2, night: 1 });
    expect(withGradeDelta("/heim?stufe=night%3A1", {})).toBe("/heim");
    for (const bad of ["night:0", "nacht:1", "night:1.night:2", "night:-1", "night:1;x", "", "night"]) expect(parseGradeDelta(bad)).toBeNull();
    expect(parseGradeDelta(undefined)).toBeNull();
  });
});

describe("UXR-337 / UXR-342: hand changes and refusals as two parts", () => {
  it("no refusal: the refusal part is null", () => {
    expect(handChangeParts({ kept: 3, changed: 1, removed: 0, added: 0, refused_unchanged: 0, refused_hand: 0 }))
      .toEqual({ hand: "1 Zeile von Hand geändert.", refused: null });
  });
  it("one refused row «bleibt offen», several «bleiben offen»", () => {
    expect(handChangeParts({ kept: 3, changed: 0, removed: 0, added: 0, refused_unchanged: 1, refused_hand: 0 }).refused)
      .toBe("1 Zeile vom System abgelehnt (bleibt offen).");
    expect(handChangeParts({ kept: 3, changed: 0, removed: 0, added: 1, refused_unchanged: 1, refused_hand: 1 }))
      .toEqual({ hand: "1 Zeile von Hand geändert.", refused: "2 Zeilen vom System abgelehnt (bleiben offen)." });
  });
});

describe("UXR-338 (b): the class guard line names the simple plan as its reference", () => {
  it("no earlier proposal, no clinical word", () => {
    expect(CLASS_HELD_TEXT).toContain("als der einfache Plan");
    expect(CLASS_HELD_TEXT).not.toMatch(/bisherige|kritisch|Gewicht|Risiko|zurückgehalten/);
  });
});

describe("UXR-339: when the proposal was made", () => {
  const base = {
    result: "ok", proposal_id: "00000000-0000-4000-b3f1-000000000001", from: D, to: "2026-12-13", solver: "optimizer",
    reason: "improved", class_held: false, applied: false, diff: null, compute_ms: 12, newer_proposal_id: null, rows: [],
  };
  it("read back from 0198, absent before 0198, refused when not a time", () => {
    expect(parseStoredProposal({ ...base, created_at: "2026-12-01T00:40:00+00:00" })?.created_at).toBe("2026-12-01T00:40:00+00:00");
    expect(parseStoredProposal(base)?.created_at).toBeNull();
    expect(parseStoredProposal({ ...base, created_at: "gestern" })).toBeNull();
    expect(parseStoredProposal({ ...base, created_at: 5 })).toBeNull();
  });
  it("the line in Swiss time, winter and summer", () => {
    expect(proposedAtText("2026-12-01T00:40:00Z")).toBe("Vorgeschlagen am Di 1.12., 01:40");
    expect(proposedAtText("2026-07-05T21:05:00Z")).toBe("Vorgeschlagen am So 5.7., 23:05");
    expect(proposedAtText(null)).toBeNull();
    expect(proposedAtText("kein Datum")).toBeNull();
  });
});

describe("UXR-341: a refused older proposal", () => {
  it("on the newest proposal the message says that step is done; the week fallback names facts only", () => {
    expect(messageText("proposal_superseded")?.text).toContain("Hier ist der neueste Vorschlag");
    const week = messageText("proposal_superseded_week");
    expect(week?.kind).toBe("error");
    expect(week?.text).not.toMatch(/öffnen|Hier ist/);
    expect(week?.text).toContain("es wurde nichts eingeteilt");
  });
});
