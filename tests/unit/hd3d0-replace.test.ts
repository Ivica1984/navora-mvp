// HD-3d-0 (founder decision 2026-11-30; ADR-240): replacement options for one shift of an absent person. Synthetic data.
// Contract (PO brief HD-3d-0): no hard rule and no rest warning is ever offered; options without a warning first, by the
// score tuple; a move with refill only when no option brings the missing grade; options with a planning warning last;
// every option passes `verifyDraft` (its confirmed warnings excepted); at most three options with the external order;
// fail closed without the home's weekly target; deterministic; the answers of the command as message codes.
import { describe, expect, it } from "vitest";
import { draftContextRange, verifyDraft, type DraftInput, type DraftShiftType, type DraftStaff, type DraftWish } from "@/features/home-plan/draft";
import {
  MAX_OPTIONS, blockedText, personReasonText, replacementOptions, replacementOutcome, warningText, type ReplacementOption,
} from "@/features/home-plan/replace";
import { addDays, messageText, type Absence, type AssignedPerson, type PlanCell } from "@/features/home-plan/rules";

const HF = "nurse_hf_fh";
const FAGE = "fage_efz";
const TYPES: DraftShiftType[] = [
  { id: "F", code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:30", shift_class: "early" },
  { id: "N", code: "N", label: "Nacht", starts_at: "22:00", ends_at: "07:00", shift_class: "night" },
];
const LIMITS = { minRestHours: 11, maxConsecutiveDays: 6, fullTimeMinutesPerWeek: 42 * 60 };
const DAY = "2027-03-10"; // a Wednesday

const person = (id: string, grade = FAGE, over: Partial<DraftStaff> = {}): DraftStaff =>
  ({ id, display_name: id, grade, home_station_id: null, active: true, pensum_pct: 100, shift_model: "any", ...over });

type Fx = {
  staff: DraftStaff[];
  absences?: Absence[];
  existing?: Array<{ id: string; date: string; station?: string; type: string; staff: string; absent?: boolean }>;
  rule?: { total: number; grade: string | null; gradeCount: number };
  /** A rule per station (else `rule`). */
  rules?: Record<string, { total: number; grade: string | null; gradeCount: number }>;
  limits?: Partial<DraftInput["limits"]>;
  wishes?: DraftWish[];
};

function input(f: Fx): DraftInput {
  const limits = { ...LIMITS, ...f.limits };
  const ctx = draftContextRange(DAY, DAY, limits);
  const fallback = f.rule ?? { total: 1, grade: null, gradeCount: 0 };
  const staff = new Map(f.staff.map((s) => [s.id, s]));
  const cells: PlanCell[] = [];
  for (let d = ctx.from; d <= ctx.to; d = addDays(d, 1)) {
    for (const st of ["S1", "S2"]) {
      const rule = f.rules?.[st] ?? fallback;
      for (const t of TYPES) {
        const assigned: AssignedPerson[] = (f.existing ?? [])
          .filter((e) => e.date === d && (e.station ?? "S1") === st && e.type === t.id)
          .map((e) => {
            const p = staff.get(e.staff)!;
            return { assignment_id: e.id, staff_id: p.id, display_name: p.id, grade: p.grade, absent: e.absent ?? false, inactive: !p.active };
          });
        const counted = assigned.filter((a) => !a.absent && !a.inactive);
        const gp = counted.filter((a) => a.grade === rule.grade).length;
        cells.push({
          date: d, station_id: st, shift_type_id: t.id, required_total: rule.total, required_grade: rule.grade,
          required_grade_count: rule.gradeCount, example: true, assigned, present: counted.length, grade_present: gp,
          missing: Math.max(rule.total - counted.length, 0),
          status: counted.length >= rule.total && gp >= rule.gradeCount ? "ok" : "gap", external_covered: 0, order: null,
        });
      }
    }
  }
  return { from: DAY, to: DAY, shiftTypes: TYPES, staff: f.staff, absences: f.absences ?? [], cells, limits, wishes: f.wishes };
}

const cellOf = (i: DraftInput, type = "F", station = "S1", date = DAY) =>
  i.cells.find((c) => c.date === date && c.station_id === station && c.shift_type_id === type)!;
const absentA = { id: "x-a", date: DAY, type: "F", staff: "A", absent: true };
const absenceA: Absence = { id: "ab-a", staff_id: "A", starts_on: DAY, ends_on: DAY };

function okOptions(i: DraftInput, external = false, id = "x-a", type = "F") {
  const r = replacementOptions(i, cellOf(i, type), id, external);
  if (r.result !== "ok") throw new Error(r.result);
  return r;
}

const ids = (o: ReplacementOption[]) => o.map((x) => (x.kind === "person" ? x.staff_id : `${x.mover.staff_id}>${x.refill.staff_id}`));

describe("HD-3d-0 replacement options", () => {
  it("offers nothing for a shift whose person is not absent, and fails closed without input or weekly target", () => {
    const i = input({ staff: [person("A"), person("B")], existing: [{ id: "x-b", date: DAY, type: "F", staff: "B" }] });
    expect(replacementOptions(i, cellOf(i), "x-b", false).result).toBe("not_absent");
    expect(replacementOptions(i, cellOf(i), "unknown", false).result).toBe("not_absent");
    const j = input({ staff: [person("A"), person("B")], existing: [absentA], absences: [absenceA] });
    expect(replacementOptions(null, cellOf(j), "x-a", false).result).toBe("no_input");
    const k = input({ staff: [person("A"), person("B")], existing: [absentA], absences: [absenceA], limits: { fullTimeMinutesPerWeek: null } });
    expect(replacementOptions(k, cellOf(k), "x-a", false).result).toBe("no_input");
  });

  it("never offers a hard block or a rest warning, never the absent person, and counts why", () => {
    const i = input({
      staff: [
        person("A"), person("Free"), person("Busy"), person("Rest"), person("Away"), person("Model", FAGE, { shift_model: "night_only" }),
        person("Gone", FAGE, { active: false }), person("NoPensum", FAGE, { pensum_pct: null }),
      ],
      absences: [absenceA, { id: "ab-w", staff_id: "Away", starts_on: DAY, ends_on: DAY }],
      existing: [
        absentA,
        { id: "x-busy", date: DAY, station: "S2", type: "F", staff: "Busy" },
        { id: "x-rest", date: addDays(DAY, -1), type: "N", staff: "Rest" },
      ],
    });
    const r = okOptions(i);
    expect(ids(r.options)).toEqual(["Free"]);
    expect(r.absence_ids).toEqual(["ab-a"]);
    expect(r.blocked).toEqual({ busy: 1, rest: 1, absent: 1, shift_model: 1, inactive: 1, pensum_missing: 1 });
    expect(blockedText(r.blocked)).toBe(
      "Nicht angeboten (Regel des Heims verletzt oder gesperrt): 1 nicht mehr aktiv, 1 ohne Pensum oder Monatssoll, "
      + "1 Schichtmodell passt nicht, 1 abwesend, 1 bereits im Dienst, 1 Ruhezeit zu kurz.");
  });

  it("offers a Pensum or days-in-a-row warning only after every option without a warning, with its codes", () => {
    const week = [-2, -1, 1].map((n, k) => ({ id: `p${k}`, date: addDays(DAY, n), type: "F", staff: "Part" }));
    const run = [-6, -5, -4, -3, -2, -1].map((n, k) => ({ id: `r${k}`, date: addDays(DAY, n), type: "F", staff: "Run" }));
    const i = input({
      staff: [person("A"), person("Part", FAGE, { pensum_pct: 40 }), person("Run"), person("Zed")],
      absences: [absenceA], existing: [absentA, ...week, ...run],
    });
    const r = okOptions(i);
    expect(ids(r.options)).toEqual(["Zed", "Part", "Run"]);
    const warned = r.options.slice(1).map((o) => (o.kind === "person" ? o.warnings : []));
    expect(warned).toEqual([["pensum_full"], ["consecutive"]]);
    expect(r.options[0].kind === "person" && r.options[0].warnings).toEqual([]);
    expect(warningText(["pensum_full"])).toBe("Warnung: Pensum der Woche überschritten.");
    expect(warningText([])).toBe("");
  });

  it("keeps at most three options in total, two when the external order is offered", () => {
    const staff = [person("A"), ...["P1", "P2", "P3", "P4", "P5"].map((n) => person(n))];
    const i = input({ staff, absences: [absenceA], existing: [absentA] });
    expect(okOptions(i, false).options).toHaveLength(MAX_OPTIONS);
    const withOrder = okOptions(i, true);
    expect(withOrder.options).toHaveLength(MAX_OPTIONS - 1);
    expect(withOrder.external).toBe(true);
  });

  it("orders by the score tuple: the missing grade first, then a met wish; facts as a fixed template", () => {
    const i = input({
      staff: [person("A", HF), person("Zoe", HF), person("Bea"), person("Cem")],
      rule: { total: 1, grade: HF, gradeCount: 1 },
      absences: [absenceA],
      existing: [{ ...absentA }],
      wishes: [{ staff_id: "Cem", weekday: 3, kind: "work", shift_type_id: "F" }],
    });
    const r = okOptions(i);
    expect(r.missing_grade).toBe(HF);
    expect(ids(r.options)).toEqual(["Zoe", "Cem", "Bea"]);
    const [zoe, cem] = r.options;
    expect(zoe.kind === "person" && personReasonText(zoe)).toBe("HF · bringt die fehlende Fachstufe · 0 Std. in dieser Woche geplant");
    expect(cem.kind === "person" && personReasonText(cem)).toBe(
      "FaGe · Fachstufe fehlt danach weiterhin · Wunsch: arbeitet an diesem Tag · 0 Std. in dieser Woche geplant");
  });

  it("offers a move with refill only when no option brings the missing grade, keeping the left cell's grade", () => {
    // Hana (HF) works S2 Früh; Fio (FaGe) is free; nobody HF is free. S2 needs one person of any grade, so Fio may refill.
    const i = input({
      staff: [person("A", HF), person("Hana", HF), person("Fio")],
      rules: { S1: { total: 1, grade: HF, gradeCount: 1 }, S2: { total: 1, grade: null, gradeCount: 0 } },
      absences: [absenceA],
      existing: [absentA, { id: "x-h", date: DAY, station: "S2", type: "F", staff: "Hana" }],
    });
    const r = okOptions(i);
    expect(ids(r.options)).toEqual(["Fio", "Hana>Fio"]);
    const mv = r.options[1];
    expect(mv.kind === "move" && [mv.from_assignment_id, mv.from_station_id, mv.from_shift_type_id]).toEqual(["x-h", "S2", "F"]);
    // When a free person brings the grade, no move is offered.
    const j = input({
      staff: [person("A", HF), person("Hana", HF), person("Fio"), person("Ida", HF)],
      rules: { S1: { total: 1, grade: HF, gradeCount: 1 }, S2: { total: 1, grade: null, gradeCount: 0 } }, absences: [absenceA],
      existing: [absentA, { id: "x-h", date: DAY, station: "S2", type: "F", staff: "Hana" }],
    });
    expect(okOptions(j).options.some((o) => o.kind === "move")).toBe(false);
  });

  it("offers no move whose refill would drop the left cell's required grade", () => {
    // Same, but S2 Früh needs one HF itself: Fio (FaGe) cannot refill Hana's place.
    const base = input({
      staff: [person("A", HF), person("Hana", HF), person("Fio")],
      rule: { total: 1, grade: HF, gradeCount: 1 }, absences: [absenceA],
      existing: [absentA, { id: "x-h", date: DAY, station: "S2", type: "F", staff: "Hana" }],
    });
    const r = okOptions(base);
    expect(r.options.some((o) => o.kind === "move")).toBe(false);
  });

  it("treats the night into an absence day as absent and checks the night's rules (HD-1 R3)", () => {
    const next = addDays(DAY, 1);
    const i = input({
      staff: [person("A"), person("Early"), person("Free")],
      absences: [{ id: "ab", staff_id: "A", starts_on: next, ends_on: next }],
      existing: [
        { id: "x-n", date: DAY, type: "N", staff: "A", absent: true },
        // Early works the next morning 07:00: no rest after the night, so not offered.
        { id: "x-e", date: next, type: "F", staff: "Early" },
      ],
    });
    const r = okOptions(i, false, "x-n", "N");
    expect(ids(r.options)).toEqual(["Free"]);
    expect(r.absence_ids).toEqual(["ab"]);
    expect(r.blocked).toEqual({ rest: 1 });
  });

  it("every offered option passes the independent check (its warnings excepted) and the result is deterministic", () => {
    for (let seed = 0; seed < 25; seed++) {
      const staff = [person("A"), ...Array.from({ length: 12 }, (_, k) => person(`P${k}`, (k + seed) % 3 === 0 ? HF : FAGE, { pensum_pct: 20 + 7 * ((k + seed) % 11) }))];
      const existing = [absentA, ...Array.from({ length: 24 }, (_, k) => ({
        id: `e${k}`, date: addDays(DAY, ((k * 5 + seed) % 7) - 3), type: (k + seed) % 2 ? "F" : "N", staff: `P${(k * 7 + seed) % 12}`,
        station: (k + seed) % 3 ? "S2" : "S1",
      }))].filter((e, idx, arr) => arr.findIndex((o) => o.staff === e.staff && o.date === e.date) === idx);
      const i = input({ staff, absences: [absenceA], existing, rule: { total: 1, grade: HF, gradeCount: 1 } });
      const a = okOptions(i);
      expect(okOptions(i)).toEqual(a);
      const day = { ...i, from: DAY, to: DAY };
      for (const o of a.options) {
        if (o.kind === "person") {
          const v = verifyDraft(day, [{ date: DAY, station_id: "S1", shift_type_id: "F", staff_id: o.staff_id }]);
          expect(v.filter((x) => !(o.warnings as string[]).includes(x.rule))).toEqual([]);
          expect(v.some((x) => x.rule === "rest")).toBe(false);
        }
      }
      // Warning-free options never stand after an option with a warning.
      const flags = a.options.map((o) => (o.kind === "person" ? o.warnings.length > 0 : false));
      expect(flags.indexOf(true) === -1 || flags.slice(flags.indexOf(true)).every(Boolean)).toBe(true);
    }
  });
});

describe("HD-3d-0 command answers", () => {
  it("maps every answer of institution_apply_replacement to a message with a text", () => {
    const cases: Array<[unknown, string]> = [
      [{ result: "ok" }, "replaced"],
      [{ result: "already_applied" }, "replaced"],
      [{ result: "rejected" }, "rejected"],
      [{ result: "stale", problems: ["already_replaced"] }, "replacement_already_replaced"],
      [{ result: "stale", problems: ["planning_rule"], rules: ["rest"] }, "replacement_rule_changed"],
      [{ result: "warning", problems: ["planning_rule"], rules: ["pensum_full"] }, "replacement_rule_changed"],
      [{ result: "invalid", problems: ["rest_not_offered"] }, "replacement_rest"],
      [{ result: "invalid", problems: ["confirm_not_valid"] }, "confirm_not_valid"],
      [{ result: "invalid", problems: ["move_not_valid"] }, "move_not_valid"],
      [{ result: "invalid", problems: ["absence_ids_missing"] }, "absence_ids_missing"],
      [{ result: "stale", problems: ["absence_changed"] }, "replacement_stale"],
      [{ result: "stale", problems: ["refill_grade"] }, "replacement_stale"],
      [{ result: "stale", problems: ["refill_rule"] }, "replacement_rule_changed"],
      [{ result: "stale", problems: ["not_absent"] }, "replacement_not_absent"],
      [{ result: "stale", problems: ["assignment_gone"] }, "replacement_stale"],
      [{ result: "invalid", problems: ["cell_has_order"] }, "replacement_has_order"],
      [{ result: "invalid", problems: ["same_person"] }, "same_person"],
      [{ result: "invalid", problems: ["staff_absent"] }, "staff_absent"],
      [{ result: "invalid", problems: ["already_assigned"] }, "already_assigned"],
      [{ result: "invalid", problems: ["staff_overlap"] }, "staff_overlap"],
      [{ result: "invalid", problems: ["staff_inactive"] }, "staff_inactive"],
      [{ result: "invalid", problems: ["not_found"] }, "not_found"],
      [null, "failed"],
    ];
    for (const [data, code] of cases) {
      expect(replacementOutcome(data)).toBe(code);
      expect(messageText(code)?.text, code).toBeTruthy();
    }
    expect(messageText("replaced")).toEqual({ kind: "ok", text: "Ersatz eingeteilt. Der Dienst der abwesenden Person ist freigegeben." });
    expect(messageText("replacement_rule_changed")?.kind).toBe("error");
  });
});
