import { describe, expect, it } from "vitest";
import {
  absenceIdOf, afterAbsenceOf, proposalLines, releasedLine, releasedOf, type AfterAbsence,
} from "@/features/absence/after-absence";

// TEAM-AUTOPLAN-3 R6: the two-state result after an absence (counts only; the database releases, proposes and scopes,
// pgTAP 224/225). Wording PROPOSED by `eng`, decided by `uxa` at the gate.
const ok = (over: Partial<AfterAbsence> = {}): AfterAbsence => ({ proposal: "ok", proposed: 3, without: 1, today: 0, later: 0, ...over });

describe("after an absence: state 1 (released)", () => {
  it("counts the released visits of record_absence, singular and plural", () => {
    expect(releasedOf({ result: "ok", released: 4 })).toBe(4);
    expect(releasedLine(4)).toBe("4 Einsätze freigegeben: sie sind jetzt im Team offen.");
    expect(releasedLine(1)).toBe("1 Einsatz freigegeben: er ist jetzt im Team offen.");
  });
  it("says nothing when nothing was released, and reads a missing or broken count as 0", () => {
    expect(releasedLine(0)).toBeNull();
    expect(releasedOf({ result: "duplicate" })).toBe(0);
    expect(releasedOf({ released: -1 })).toBe(0);
    expect(releasedOf({ released: "x" })).toBe(0);
    expect(releasedOf(null)).toBe(0);
  });
  it("takes the absence group only as a uuid (a replay has none: no second run)", () => {
    expect(absenceIdOf({ absence_id: "00000000-0000-4000-a000-000000000208" })).toBe("00000000-0000-4000-a000-000000000208");
    expect(absenceIdOf({ result: "duplicate" })).toBeNull();
    expect(absenceIdOf({ absence_id: "drop table" })).toBeNull();
  });
});

describe("after an absence: state 2 (proposal)", () => {
  it("reads a complete answer of propose_after_absence", () => {
    expect(afterAbsenceOf({ result: "ok", proposal: "ok", proposed: 7, without: 0, today: 1, later: 2, teams: 1, open: 10 }))
      .toEqual({ proposal: "ok", proposed: 7, without: 0, today: 1, later: 2 });
  });
  it("fails closed: a refusal, a duplicate, an unknown state or a missing count is «not run»", () => {
    expect(afterAbsenceOf({ result: "duplicate" })).toBeNull();
    expect(afterAbsenceOf({ result: "withdrawn" })).toBeNull();
    expect(afterAbsenceOf({ result: "ok", proposal: "assigned", proposed: 1, without: 0, today: 0, later: 0 })).toBeNull();
    expect(afterAbsenceOf({ result: "ok", proposal: "ok", proposed: 1, without: 0, today: 0 })).toBeNull();
    expect(afterAbsenceOf({ result: "ok", proposal: "ok", proposed: 1.5, without: 0, today: 0, later: 0 })).toBeNull();
    expect(afterAbsenceOf(undefined)).toBeNull();
  });
  it("never shows a silent spinner: pending has words", () => {
    expect(proposalLines({ kind: "pending" })).toEqual(["Vorschlag wird erstellt …"]);
  });
  it("names M with and K without a proposal", () => {
    expect(proposalLines({ kind: "done", result: ok() })).toEqual(["Vorschlag erstellt für 3 Einsätze, 1 ohne Vorschlag (nächste 7 Tage)."]);
    expect(proposalLines({ kind: "done", result: ok({ proposed: 1, without: 0 }) })[0]).toBe("Vorschlag erstellt für 1 Einsatz, 0 ohne Vorschlag (nächste 7 Tage).");
  });
  it("a not-run or failed proposal says so and names the night as the next try (R4)", () => {
    for (const lines of [proposalLines({ kind: "not_run" }), proposalLines({ kind: "done", result: ok({ proposal: "failed", proposed: 0 }) })]) {
      expect(lines[0]).toMatch(/^Kein Vorschlag erstellt/);
      expect(lines[0]).toContain("Nächster Versuch heute Nacht");
      expect(lines[0]).toContain("im Team offen");
    }
  });
  it("switch or agent off: the visits stay open, and no night promise (po decision 3)", () => {
    for (const proposal of ["team_off", "agent_off", "agent_stopped"] as const) {
      const [line] = proposalLines({ kind: "done", result: ok({ proposal, proposed: 0 }) });
      expect(line).toMatch(/^Kein Vorschlag: /);
      expect(line).toContain("bleiben im Team offen");
      expect(line).not.toContain("Nacht");
    }
  });
  it("day 0 points to «Offen im Team»; days after +7 to a later night (po decisions 1 and 2)", () => {
    const lines = proposalLines({ kind: "done", result: ok({ today: 1, later: 2 }) });
    expect(lines).toContain("1 Einsatz heute: kein Vorschlag, bitte unter «Offen im Team» übernehmen.");
    expect(lines).toContain("2 Einsätze nach den nächsten 7 Tagen: Vorschlag in der Nacht, wenn der Tag näher kommt.");
    expect(proposalLines({ kind: "done", result: ok({ proposal: "nothing_open", proposed: 0, without: 0, today: 1 }) })[0])
      .toBe("In den nächsten 7 Tagen ist kein freigegebener Einsatz mehr offen.");
  });
  it("names no person and no client (counts only)", () => {
    const all = [
      ...proposalLines({ kind: "pending" }), ...proposalLines({ kind: "not_run" }),
      ...(["ok", "team_off", "agent_off", "agent_stopped", "failed", "nothing_open"] as const)
        .flatMap((proposal) => proposalLines({ kind: "done", result: ok({ proposal, today: 1, later: 1 }) })),
    ].join(" ");
    expect(all).not.toMatch(/Test Pflege|Klient/);
  });
});
