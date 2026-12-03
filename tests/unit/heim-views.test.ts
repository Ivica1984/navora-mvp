// HEIM-VIEWS (founder order 2026-12-02, ADR-245): the derivations behind the canvas views A1, A2, A3, P1 and P2.
// The database decides every status; these tests pin how the views order and word it (synthetic data only).
import { describe, expect, it } from "vitest";
import type { Plan, PlanCell } from "@/features/home-plan/rules";
import {
  cellNames, chosenStation, focusPanel, gapCountText, panelOpens, parseShiftKey, personMonth, personMonthSummary, printRows,
  shiftBoxId, shiftKey, stationDays, stationGapCount, stationPlan, todoItems,
} from "@/features/home-plan/views";

const F = "11111111-1111-4111-8111-111111111111";
const S = "22222222-2222-4222-8222-222222222222";
const cell = (date: string, station: string, shift: string, p: Partial<PlanCell> = {}): PlanCell => ({
  date, station_id: station, shift_type_id: shift, required_total: 1, required_grade: null, required_grade_count: 0,
  example: false, assigned: [], present: 0, grade_present: 0, missing: 1, status: "gap", ...p,
});
const ok = (date: string, station: string, shift: string, name = "Lea M.", id = "p1"): PlanCell => cell(date, station, shift, {
  assigned: [{ assignment_id: `a-${date}-${station}-${shift}`, staff_id: id, display_name: name, grade: "fage_efz", absent: false, inactive: false, rules: [] }],
  present: 1, missing: 0, status: "ok",
});

const base = (cells: PlanCell[], from = "2026-11-30", to = "2026-12-06"): Plan => ({
  institution: { id: "i", display_name: "Testheim", simulation: true, role: "lead", station_id: null },
  from, to,
  stations: [{ id: "r1", name: "Rhein 1" }, { id: "r2", name: "Rhein 2" }],
  shift_types: [
    { id: F, code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:30" },
    { id: S, code: "S", label: "Spät", starts_at: "14:30", ends_at: "23:00" },
  ],
  staff: [{ id: "p1", display_name: "Lea M.", grade: "fage_efz", home_station_id: "r2", active: true }],
  absences: [],
  cells,
});

describe("HEIM-VIEWS station choice and filter", () => {
  it("keeps only the chosen station's cells and station, never the others", () => {
    const p = stationPlan(base([ok("2026-11-30", "r1", F), cell("2026-11-30", "r2", F)]), "r2");
    expect(p.stations.map((s) => s.id)).toEqual(["r2"]);
    expect(p.cells.every((c) => c.station_id === "r2")).toBe(true);
  });

  it("falls back for a station the plan does not contain (a forged URL reads no more)", () => {
    const p = base([]);
    expect(chosenStation(p, "r2")).toBe("r2");
    expect(chosenStation(p, "foreign")).toBe("r1");
    expect(chosenStation({ ...p, institution: { ...p.institution, role: "station_lead", station_id: "r2" } }, undefined)).toBe("r2");
    expect(chosenStation({ ...p, stations: [] }, "r1")).toBeNull();
  });

  it("reads only a well-formed shift key", () => {
    expect(parseShiftKey(shiftKey("2026-12-02", S))).toEqual({ date: "2026-12-02", shiftTypeId: S });
    expect(parseShiftKey("2026-12-02~x")).toBeNull();
    expect(parseShiftKey("x~" + S)).toBeNull();
    expect(parseShiftKey(undefined)).toBeNull();
  });
});

describe("HEIM-VIEWS A1 «Zu erledigen»", () => {
  it("lists gaps by day, station and shift start, and nothing that is staffed", () => {
    const t = todoItems(base([
      cell("2026-12-03", "r1", S), ok("2026-12-02", "r2", F), cell("2026-12-02", "r2", S), cell("2026-12-02", "r1", F),
    ]));
    expect(t.map((x) => x.title)).toEqual(["Mi 2.12. · Rhein 1 · Früh", "Mi 2.12. · Rhein 2 · Spät", "Do 3.12. · Rhein 1 · Spät"]);
    expect(t.every((x) => x.kind === "gap")).toBe(true);
    expect(t[0].sub).toBe("0 von 1 · Lücke: 1 fehlt");
  });

  it("names an absent person instead of a bare gap, without the absence kind", () => {
    const c = cell("2026-12-04", "r2", S, {
      assigned: [{ assignment_id: "a9", staff_id: "p1", display_name: "Anna B.", grade: "nurse_hf_fh", absent: true, inactive: false, rules: [] }],
    });
    const [x] = todoItems(base([c]));
    expect(x.kind).toBe("absent");
    expect(x.assignment_id).toBe("a9");
    expect(x.title).toBe("Anna B. abwesend · Fr 4.12. · Rhein 2 · Spät");
    expect(x.sub).toContain("ohne Ersatz");
    expect(JSON.stringify(x)).not.toMatch(/Ferien|Weiterbildung|Kompensation/);
  });

  it("shows a sent order that does not cover yet as the open step, and never a covered one", () => {
    const order = { gap_order_id: "g", state: "sent" as const, order_id: "o", grade: null, grade_fixed: false, starts_at: null,
      cover_state: null, cover_detail: null, latest_cover_at: null };
    const sent = todoItems(base([cell("2026-12-05", "r2", F, { order })]));
    expect(sent).toHaveLength(1);
    expect(sent[0].kind).toBe("order");
    expect(sent[0].sub).toBe("Externer Auftrag: Angebot versandt · noch nicht gedeckt");
    const covered = todoItems(base([ok("2026-12-05", "r2", F)].map((c) => ({ ...c, order: { ...order, cover_state: "covered" } }))));
    expect(covered).toHaveLength(0);
  });
});

describe("HEIM-VIEWS A1 day fields", () => {
  it("marks ✓ for a staffed day, the number of gap shifts otherwise, and «–» without any rule", () => {
    const p = base([
      ok("2026-11-30", "r2", F), ok("2026-11-30", "r2", S),
      cell("2026-12-01", "r2", F), cell("2026-12-01", "r2", S),
      cell("2026-12-02", "r2", F, { status: "no_rule", required_total: null }),
    ]);
    const d = stationDays(p, "r2");
    expect(d).toHaveLength(7);
    expect(d.slice(0, 3).map((x) => [x.weekday, x.mark, x.tone])).toEqual([["Mo", "✓", "ok"], ["Di", "2", "gap"], ["Mi", "–", "none"]]);
    expect(stationGapCount(p, "r2")).toBe(2);
    expect(stationGapCount(p, "r1")).toBe(0);
    expect(gapCountText(0)).toBe("Keine Lücke");
    expect(gapCountText(1)).toBe("1 Dienst mit Lücke");
    expect(gapCountText(3)).toBe("3 Dienste mit Lücke");
  });

  it("words the names of a cell with the database's absent and inactive flags", () => {
    const c = ok("2026-11-30", "r2", F);
    expect(cellNames(c)).toBe("Lea M. FaGe");
    expect(cellNames({ ...c, assigned: [{ ...c.assigned[0], absent: true }] })).toBe("Lea M. FaGe (abwesend)");
  });
});

describe("HEIM-VIEWS P1 and P2", () => {
  const month = () => base([ok("2026-12-01", "r2", F), ok("2026-12-02", "r2", S)], "2026-12-01", "2026-12-31");

  it("builds a Monday-first month grid with the person's shifts and sums", () => {
    const p = { ...month(), absences: [{ id: "ab", staff_id: "p1", starts_on: "2026-12-10", ends_on: "2026-12-11" }] };
    const m = personMonth(p, "p1");
    // 1 December 2026 is a Tuesday: one blank before it.
    expect(m.days[0]).toEqual({ blank: true });
    const first = m.days[1];
    expect(first.blank === false && first.day === 1 && first.shifts[0].label === "Früh" && first.shifts[0].station === "Rhein 2").toBe(true);
    expect(m.workDays).toBe(2);
    expect(m.hours).toBe(17);
    expect(m.absentDays).toBe(2);
    expect(personMonthSummary(m)).toBe("2 Diensttage · 17 Std. geplant · 2 Tage abwesend");
  });

  it("prints one row per day: shift with time and station, «frei», «abwesend» without a kind", () => {
    const p = { ...month(), absences: [{ id: "ab", staff_id: "p1", starts_on: "2026-12-03", ends_on: "2026-12-03" }] };
    const rows = printRows(p, "p1");
    expect(rows).toHaveLength(31);
    expect(rows[0]).toMatchObject({ dateText: "01.12.", weekday: "Di", shift: "Früh", time: "07:00–15:30", station: "Rhein 2", worked: true });
    expect(rows[2]).toMatchObject({ dateText: "03.12.", shift: "abwesend", time: "", station: "" });
    expect(rows[3]).toMatchObject({ shift: "frei", worked: false });
    expect(rows[4].weekend || rows[5].weekend).toBe(true);
  });
});

// UXR-380 (#2124): the opened shift is brought into view on the phone only when it is actually rendered, and never when a
// safety line at the top of the page must stay where the person reads first.
describe("HEIM-VIEWS UXR-380 opened shift in view", () => {
  const plan = base([cell("2026-12-02", "r2", F), ok("2026-12-02", "r1", S)]);
  const opened = { date: "2026-12-02", shiftTypeId: F };

  it("opens the panel only for a day or week view with a cell of that station, day and shift", () => {
    expect(panelOpens(plan, "woche", "r2", opened)).toBe(true);
    expect(panelOpens(plan, "tag", "r2", opened)).toBe(true);
    expect(panelOpens(plan, "monat", "r2", opened)).toBe(false);
    expect(panelOpens(plan, "uebersicht", "r2", opened)).toBe(false);
    expect(panelOpens(plan, "personal", "r2", opened)).toBe(false);
    expect(panelOpens(plan, "woche", null, opened)).toBe(false);
    expect(panelOpens(plan, "woche", "r2", null)).toBe(false);
  });

  it("opens nothing for a key of another station, another day or another shift (a forged or stale key)", () => {
    expect(panelOpens(plan, "woche", "r1", opened)).toBe(false);
    expect(panelOpens(plan, "woche", "r2", { date: "2026-12-03", shiftTypeId: F })).toBe(false);
    expect(panelOpens(plan, "woche", "r2", { date: "2026-12-02", shiftTypeId: S })).toBe(false);
  });

  it("never moves the page away from a safety line at the top", () => {
    expect(focusPanel(true, false)).toBe(true);
    expect(focusPanel(true, true)).toBe(false);
    expect(focusPanel(false, false)).toBe(false);
    expect(focusPanel(false, true)).toBe(false);
  });

  it("gives each shift box one id per day and shift (the anchor «Dienst schliessen» returns to)", () => {
    expect(shiftBoxId("2026-12-02", F)).toBe(`heim-box-2026-12-02-${F}`);
    expect(shiftBoxId("2026-12-02", F)).not.toBe(shiftBoxId("2026-12-02", S));
    expect(shiftBoxId("2026-12-02", F)).not.toBe(shiftBoxId("2026-12-03", F));
  });
});
