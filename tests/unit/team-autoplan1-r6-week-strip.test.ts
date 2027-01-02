import { describe, expect, it } from "vitest";
import {
  buildWeekStrip,
  dayLabel,
  OVERLAP_FACT,
  overlapsOn,
  QUAL1_CATEGORY_LABEL,
  weekRunLine,
  weekState,
  type NightStateRow,
  type OverlapRow,
  type WeekPlanRow,
} from "@/features/planning/week-strip";

/**
 * TEAM-AUTOPLAN-1 R6 week strip (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R6; `aia` AUT-335 reading rule): the
 * screen model only. Counts come from `team_week_plan` (0214), runs from `team_plan_night_state` (0212); synthetic
 * values. Today is Monday 2026-12-07 (Zurich), so tomorrow is 2026-12-08.
 */
const today = "2026-12-07";

function run(p: Partial<NightStateRow>): NightStateRow {
  return {
    trigger: "night",
    status: "ok",
    failed_step: null as unknown as string,
    first_day: "2026-12-08",
    days: 7,
    lines_written: 3,
    lines_kept: 0,
    lines_closed: 0,
    not_found: 1,
    finished_at: "2026-12-07T01:15:42Z", // 02:15 Zurich (CET)
    ...p,
  };
}

function week(counts: [number, number, number][]): WeekPlanRow[] {
  return counts.map(([open, nf, dec], i) => ({
    plan_date: `2026-12-${String(8 + i).padStart(2, "0")}`,
    open_lines: open,
    not_found: nf,
    decided: dec,
  }));
}

describe("TEAM-AUTOPLAN-1 R6 state line (AUT-335)", () => {
  it("names last night's run and its Zurich time", () => {
    expect(weekState([run({})], today)).toEqual({ line: "Vorschlag von heute Nacht, 02:15", current: true });
  });

  it("prefers a newer member run of today and names no person", () => {
    const s = weekState([run({}), run({ trigger: "member", finished_at: "2026-12-07T08:05:00Z" })], today);
    expect(s).toEqual({ line: "Vorschlag von heute, 09:05 (im Team angefordert)", current: true });
  });

  it("TEAM-AUTOPLAN-3 R6: a newer run right after an absence names its trigger, no person", () => {
    const s = weekState([run({}), run({ trigger: "absence", finished_at: "2026-12-07T10:12:00Z" })], today);
    expect(s).toEqual({ line: "Vorschlag nach Abwesenheit, 11:12", current: true });
  });

  it("does not count a run of yesterday (first day today) as current", () => {
    const s = weekState([run({ first_day: "2026-12-07", finished_at: "2026-12-06T01:15:00Z" })], today);
    expect(s.current).toBe(false);
    expect(s.line).toBe("Heute Nacht nicht berechnet: kein Nachtlauf für euer Team erfasst");
  });

  it("names why last night did not propose", () => {
    const cases: [Partial<NightStateRow>, string][] = [
      [{ status: "team_off", days: 0 }, "der Tagesvorschlag ist für euer Team ausgeschaltet"],
      [{ status: "agent_off", days: 0 }, "Vorschlag zurzeit nicht verfügbar"],
      [{ status: "agent_stopped", days: 0 }, "Vorschlag zurzeit nicht verfügbar"],
      [{ status: "failed", failed_step: "plan2", days: 0 }, "der Einsatzplan eines Falls konnte nicht erstellt werden; die bisherigen Vorschläge bleiben"],
      [{ status: "failed", failed_step: "proposal", days: 0 }, "technischer Fehler; die bisherigen Vorschläge bleiben"],
    ];
    for (const [p, reason] of cases) {
      expect(weekState([run(p)], today)).toEqual({ line: `Heute Nacht nicht berechnet: ${reason}`, current: false });
    }
  });

  it("a failed night followed by a member run of today reads as the member's proposal", () => {
    const s = weekState([run({ status: "failed", failed_step: "proposal" }), run({ trigger: "member", finished_at: "2026-12-07T07:00:00Z" })], today);
    expect(s).toEqual({ line: "Vorschlag von heute, 08:00 (im Team angefordert)", current: true });
  });

  it("a refused member run never reads as a proposal", () => {
    const s = weekState([run({ trigger: "member", status: "team_off", days: 0, finished_at: "2026-12-07T07:00:00Z" })], today);
    expect(s.current).toBe(false);
  });

  it("a run just after midnight reads 00:mm, never 24:mm", () => {
    expect(weekState([run({ finished_at: "2026-12-06T23:05:00Z" })], today).line).toBe("Vorschlag von heute Nacht, 00:05");
  });

  it("no state line carries a person or an error code", () => {
    const rows = [run({}), run({ status: "failed", failed_step: "plan2" }), run({ trigger: "member" })];
    for (const r of rows) {
      const line = weekState([r], today).line;
      expect(line).not.toMatch(/[0-9A-Z]{5}|@|Teammitglied|null|undefined/);
    }
  });
});

describe("TEAM-AUTOPLAN-1 R6 days", () => {
  it("shows seven days from tomorrow with open / ohne Vorschlag / nichts zu entscheiden", () => {
    const s = buildWeekStrip(week([[2, 1, 0], [0, 0, 3], [0, 2, 0], [0, 0, 0], [1, 0, 1], [0, 0, 0], [0, 0, 0]]), [run({})], today);
    expect(s.days.map((d) => [d.date, d.label, d.text, d.attention])).toEqual([
      ["2026-12-08", "Di 08.12.", "2 offen · 1 ohne Vorschlag", true],
      ["2026-12-09", "Mi 09.12.", "nichts zu entscheiden", false],
      ["2026-12-10", "Do 10.12.", "2 ohne Vorschlag", true],
      ["2026-12-11", "Fr 11.12.", "nichts zu entscheiden", false],
      ["2026-12-12", "Sa 12.12.", "1 offen", true],
      ["2026-12-13", "So 13.12.", "nichts zu entscheiden", false],
      ["2026-12-14", "Mo 14.12.", "nichts zu entscheiden", false],
    ]);
  });

  it("an empty day without a current run reads «kein Vorschlag», never «nichts zu entscheiden»", () => {
    const s = buildWeekStrip(week([[1, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]), [], today);
    expect(s.current).toBe(false);
    expect(s.days[0].text).toBe("1 offen");
    expect(s.days.slice(1).every((d) => d.text === "kein Vorschlag")).toBe(true);
  });

  it("finding R6-1: without a current run a fully decided day reads «alles entschieden», not «kein Vorschlag»", () => {
    const failed = [run({ status: "failed", failed_step: "plan2", days: 0 })];
    const s = buildWeekStrip(week([[0, 0, 2], [0, 0, 0], [1, 0, 1], [0, 1, 3], [0, 0, 0], [0, 0, 0], [0, 0, 0]]), failed, today);
    expect(s.current).toBe(false);
    expect(s.days.slice(0, 4).map((d) => [d.text, d.attention])).toEqual([
      ["alles entschieden", false],
      ["kein Vorschlag", false],
      ["1 offen", true],
      ["1 ohne Vorschlag", true],
    ]);
    // With a current run the decided day keeps «nichts zu entscheiden» (unchanged wording).
    expect(buildWeekStrip(week([[0, 0, 2]]), [run({})], today).days[0].text).toBe("nichts zu entscheiden");
  });

  it("a day the reader did not return reads as zero; an empty read gives no days", () => {
    expect(buildWeekStrip(week([[1, 0, 0]]), [run({})], today).days.map((d) => d.text)).toEqual([
      "1 offen",
      ...Array(6).fill("nichts zu entscheiden"),
    ]);
    expect(buildWeekStrip([], [run({})], today).days).toEqual([]);
  });

  it("labels days across a month and a year end", () => {
    expect(dayLabel("2026-12-31")).toBe("Do 31.12.");
    expect(dayLabel("2027-01-01")).toBe("Fr 01.01.");
    expect(buildWeekStrip(week([]), [], "2026-12-28").days).toEqual([]);
  });
});

describe("TEAM-AUTOPLAN-1 R2 overlap fact on the strip and the day (CGR-144)", () => {
  const ov = (date: string, id: string): OverlapRow => ({
    visit_id: id,
    visit_date: date,
    time_start: "08:00:00",
    time_end: "08:30:00",
    member_id: "m1",
    member_name: "Pflegekraft Test",
  });
  it("counts the overlapping visits per day as a fact next to the decisions, never instead of them", () => {
    const s = buildWeekStrip(
      week([[0, 0, 1], [1, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
      [run({})],
      today,
      [ov("2026-12-08", "v1"), ov("2026-12-09", "v2"), ov("2026-12-09", "v3"), ov("2026-12-07", "v0"), ov("2026-12-20", "v9")],
    );
    expect(s.days.slice(0, 3).map((d) => [d.text, d.overlaps, d.attention])).toEqual([
      ["nichts zu entscheiden · 1 Überschneidung", 1, true],
      ["1 offen · 2 Überschneidungen", 2, true],
      ["nichts zu entscheiden", 0, false],
    ]);
  });
  it("lists one day's overlaps for the day list; the fact names no other visit", () => {
    const all = [ov("2026-12-08", "v1"), ov("2026-12-09", "v2")];
    expect(overlapsOn(all, "2026-12-09").map((o) => o.visit_id)).toEqual(["v2"]);
    expect(overlapsOn(all, "2026-12-10")).toEqual([]);
    expect(OVERLAP_FACT).toBe("überschneidet sich mit einem anderen Einsatz derselben Person");
  });
});

describe("TEAM-AUTOPLAN-1 R6 labels", () => {
  it("QUAL1 line label as ADR-249 (7) / P4", () => {
    expect(QUAL1_CATEGORY_LABEL).toContain("geprüft nach Kategorie, nicht nach Tätigkeit");
  });

  it("the press result counts written lines, the «ohne Vorschlag» lines among them, and kept lines", () => {
    expect(weekRunLine({ lines: 4, kept: 2, notFound: 1 })).toBe("Woche vorgeschlagen: 4 Zeilen neu (davon 1 ohne Vorschlag), 2 unverändert.");
    expect(weekRunLine({ lines: 1, kept: 0, notFound: 0 })).toBe("Woche vorgeschlagen: 1 Zeile neu.");
    expect(weekRunLine({ lines: 0, kept: 5, notFound: 0 })).toBe("Woche vorgeschlagen: 0 Zeilen neu, 5 unverändert.");
  });
});
