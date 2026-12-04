import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  RUN_DOWN_TEAM,
  RUN_LATE,
  RUN_LATE_CONSEQUENCE,
  RUN_LATE_TODAY,
  RUN_LATE_TODAY_CONSEQUENCE,
  RUN_STATE_RETRY_NAME,
  RUN_STATE_UNKNOWN,
  evaluatorDelayConsequences,
  evaluatorDelayText,
  evaluatorKind,
  evaluatorLines,
  mergeEvaluatorState,
  teamRunLine,
  type EvaluatorOrgState,
  type RunDelayRow,
  type TeamRunState,
} from "@/features/signals/run-health";

// SIG-RUN-HEALTH (brief docs/agents/briefs/SIG-RUN-HEALTH.md, A4–A7; migration 0206, pgTAP 211). The database decides
// late_live / late_today; these tests pin the state order, the words and the fail-closed read (null ≠ []).

const A = "00000000-0000-4000-b000-000000000011";
const B = "00000000-0000-4000-b000-000000000012";
const delay = (over: Partial<RunDelayRow> = {}): RunDelayRow => ({
  organization_id: A, late_live: false, last_evaluated_at: null, late_today: false, delays_today: 0,
  last_late_from: null, last_late_to: null, ...over,
});
const org = (over: Partial<EvaluatorOrgState> = {}): EvaluatorOrgState => ({
  organization_id: A, last_run_at: "2026-11-19T08:00:00Z", running: true, delay: delay(), ...over,
});
const team = (over: Partial<TeamRunState> = {}): TeamRunState => ({
  organization_id: A, running: true, late_live: false, late_today: false, ...over,
});

describe("A4: state order per organisation (Operations and administrators)", () => {
  it("«läuft nicht» wins over «verzögert» and «heute verzögert»", () => {
    expect(evaluatorKind(org({ running: false, delay: delay({ late_live: true, late_today: true }) }))).toBe("down");
  });
  it("«verzögert» (live) wins over «heute verzögert»", () => {
    expect(evaluatorKind(org({ delay: delay({ late_live: true, late_today: true }) }))).toBe("late");
  });
  it("«heute verzögert» before normal; normal without any delay or without a delay row", () => {
    expect(evaluatorKind(org({ delay: delay({ late_today: true, delays_today: 1 }) }))).toBe("late_today");
    expect(evaluatorKind(org())).toBe("normal");
    expect(evaluatorKind(org({ delay: null }))).toBe("normal");
  });
  it("A7: a failed read (null) is «Status unbekannt», never an empty list", () => {
    expect(evaluatorLines(null)).toEqual({ kind: "unknown" });
    const empty = evaluatorLines([]);
    expect(empty.kind).toBe("states");
  });
  it("each organisation is in exactly one group", () => {
    const l = evaluatorLines([org({ organization_id: A, delay: delay({ late_live: true }) }), org({ organization_id: B, delay: delay({ organization_id: B }) })]);
    if (l.kind !== "states") throw new Error("expected states");
    expect(l.late.map((r) => r.organization_id)).toEqual([A]);
    expect(l.normal.map((r) => r.organization_id)).toEqual([B]);
    expect(l.down).toEqual([]);
    expect(l.lateToday).toEqual([]);
  });
});

describe("A3: words of the delay items (Zurich wall time, no number of minutes)", () => {
  it("live: names the last committed evaluation", () => {
    // 2026-11-19 09:02 Europe/Zurich = 08:02 UTC.
    expect(evaluatorDelayText(org({ delay: delay({ late_live: true, last_evaluated_at: "2026-11-19T08:02:00Z" }) })))
      .toBe(`${RUN_LATE}: letzte abgeschlossene Prüfung um 09:02.`);
  });
  it("after the fact: the last span and how often today", () => {
    const d = delay({ late_today: true, delays_today: 1, last_late_from: "2026-11-19T20:00:00Z", last_late_to: "2026-11-19T20:13:00Z" });
    expect(evaluatorDelayText(org({ delay: d }))).toBe(`${RUN_LATE_TODAY}: zuletzt zwischen 21:00 und 21:13.`);
    expect(evaluatorDelayText(org({ delay: { ...d, delays_today: 3 } }))).toBe(`${RUN_LATE_TODAY}: zuletzt zwischen 21:00 und 21:13 (3-mal).`);
  });
  it("no number of minutes or seconds appears in any delay text (the limit belongs to the database)", () => {
    for (const t of [RUN_LATE, RUN_LATE_TODAY, RUN_LATE_CONSEQUENCE, RUN_LATE_TODAY_CONSEQUENCE, RUN_STATE_UNKNOWN, RUN_DOWN_TEAM]) {
      expect(t).not.toMatch(/\d/);
    }
  });
});

describe("UXR-398: one consequence line per delay kind present", () => {
  it("live only, today only, both (live first), none", () => {
    expect(evaluatorDelayConsequences([org()], [])).toEqual([RUN_LATE_CONSEQUENCE]);
    expect(evaluatorDelayConsequences([], [org()])).toEqual([RUN_LATE_TODAY_CONSEQUENCE]);
    expect(evaluatorDelayConsequences([org()], [org({ organization_id: B })])).toEqual([RUN_LATE_CONSEQUENCE, RUN_LATE_TODAY_CONSEQUENCE]);
    expect(evaluatorDelayConsequences([], [])).toEqual([]);
  });
  it("EvaluatorHealth renders the list, not a single either-or line", () => {
    const src = readFileSync("src/components/signals/EvaluatorHealth.tsx", "utf8");
    expect(src).toMatch(/evaluatorDelayConsequences\(late, lateToday\)\.map/);
    expect(src).not.toMatch(/late\.length > 0 \? RUN_LATE_CONSEQUENCE : RUN_LATE_TODAY_CONSEQUENCE/);
  });
});

describe("UXR-399: the run line's «Erneut laden» has a name of its own that contains the visible words (WCAG 2.5.3)", () => {
  it("the name contains «erneut laden»; both retry buttons carry it", () => {
    expect(RUN_STATE_RETRY_NAME.toLowerCase()).toContain("erneut laden");
    for (const p of ["src/components/signals/SignalRunLine.tsx", "src/components/signals/EvaluatorHealth.tsx"]) {
      expect(readFileSync(p, "utf8")).toMatch(/aria-label=\{RUN_STATE_RETRY_NAME\}/);
    }
  });
});

describe("A5: merge of the two readers by organisation", () => {
  it("takes the delay row of the same organisation only", () => {
    const merged = mergeEvaluatorState(
      [{ organization_id: A, last_run_at: null, running: true }, { organization_id: B, last_run_at: null, running: true }],
      [delay({ organization_id: B, late_live: true })]);
    expect(merged.find((r) => r.organization_id === A)?.delay).toBeNull();
    expect(merged.find((r) => r.organization_id === B)?.delay?.late_live).toBe(true);
  });
});

describe("A5–A7: the team line (booleans only)", () => {
  it("null (read failed) → «Status unbekannt», never nothing", () => {
    expect(teamRunLine(null)).toEqual({ kind: "unknown", text: RUN_STATE_UNKNOWN, consequence: null });
  });
  it("every organisation normal → no line; an empty membership list → no line", () => {
    expect(teamRunLine([team()])).toBeNull();
    expect(teamRunLine([])).toBeNull();
  });
  it("order: «läuft nicht» → «verzögert» → «heute verzögert», over all of the caller's organisations", () => {
    expect(teamRunLine([team({ late_today: true }), team({ organization_id: B, running: false })])?.kind).toBe("down");
    expect(teamRunLine([team({ late_today: true }), team({ organization_id: B, late_live: true })])).toEqual(
      { kind: "late", text: `${RUN_LATE}.`, consequence: RUN_LATE_CONSEQUENCE });
    expect(teamRunLine([team({ late_today: true })])).toEqual(
      { kind: "late_today", text: `${RUN_LATE_TODAY}.`, consequence: RUN_LATE_TODAY_CONSEQUENCE });
  });
});

describe("wiring in the source (fail closed by type, AUT-188 / UXR-394)", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  it("the evaluator reads return null on error, never []", () => {
    const src = read("src/features/signals/queries.ts");
    const health = src.slice(src.indexOf("export async function getSignalEvaluatorHealth"), src.indexOf("export async function getMySignalRunState"));
    expect(health).toMatch(/Promise<EvaluatorOrgState\[\] \| null>/);
    expect(health).toMatch(/return null;/);
    expect(health).not.toMatch(/return \[\]/);
    const team = src.slice(src.indexOf("export async function getMySignalRunState"), src.indexOf("export async function getVisitsOutsideWatchedHours"));
    expect(team).toMatch(/Promise<TeamRunState\[\] \| null>/);
    expect(team).toMatch(/return null;/);
    expect(team).not.toMatch(/return \[\]/);
  });
  it("A6: the delay items are role=status and amber, never role=alert or the P1 colour", () => {
    const src = read("src/components/signals/EvaluatorHealth.tsx");
    const late = src.slice(src.indexOf('data-testid="signal-evaluator-late"') - 40, src.indexOf('data-testid="signal-evaluator-late"') + 200);
    expect(late).toMatch(/role="status"/);
    expect(late).toMatch(/amber/);
    expect(late).not.toMatch(/rose/);
  });
  it("A6: on /team the line is the banner's `after`, rendered after the open P1 cards", () => {
    const banner = read("src/components/signals/SignalBanner.tsx");
    const cards = banner.indexOf('aria-label="Offene Sicherheitssignale"');
    const lastAfter = banner.lastIndexOf("{after}");
    expect(cards).toBeGreaterThan(0);
    expect(lastAfter).toBeGreaterThan(cards);
    expect(read("src/app/(protected)/team/team-client.tsx")).toMatch(/<SignalBanner initial=\{signals\} onRows=\{setLiveSignals\}\s+after=/);
  });
});
