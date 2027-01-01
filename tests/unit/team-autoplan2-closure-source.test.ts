import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { planTeamMeasureCells, type PlanTeamMeasure } from "@/features/ai/labels";

// TEAM-AUTOPLAN-2 W5 (migration 0252; `aia` AUT-345, AUT-352, AUT-353): lines closed by a run or an absence end are
// counted apart from «Neu angefragt», never as a request. Synthetic values only.
const row: PlanTeamMeasure = {
  team_id: "t1",
  team_name: "Testteam",
  month: "2026-12-01",
  enabled_since: "2026-12-01",
  day_plans: 4,
  lines: 12,
  decided_lines: 8,
  confirmed_unchanged_share: 75,
  corrected_share: 12.5,
  rejected_share: 12.5,
  confirm_actions_per_plan: 2,
  minutes_to_last_decision_median: 30,
  no_proposal: 1,
  no_proposal_share: 8.3,
  no_proposal_not_active: 0,
  no_proposal_needs_rn: 1,
  no_proposal_absent: 0,
  no_proposal_overlap: 0,
  proposal_suppressed: false,
  continuity_before_share: 40,
  continuity_before_base: 10,
  continuity_after_share: 60,
  continuity_after_base: 15,
  continuity_suppressed: false,
  requests_closing: 1,
  lines_closed: 3,
  run_lines_closed: 4,
  absence_end_lines_closed: 1,
};
const migration = readFileSync("supabase/migrations/20261021000252_team_autoplan2_closure_source.sql", "utf8");

describe("TEAM-AUTOPLAN-2 W5: closures without a member's request", () => {
  it("shows them in their own cell right after «Neu angefragt»", () => {
    const cells = planTeamMeasureCells(row);
    const i = cells.findIndex((c) => c.key === "replaced");
    expect(cells[i]?.value).toBe("1 Anfrage · 3 Zeilen ersetzt");
    expect(cells[i + 1]).toEqual({
      key: "closed_without_request",
      label: "Ohne Anfrage geschlossen",
      value: "Vorschlagslauf 4 Zeilen · Abwesenheit beendet 1 Zeile",
    });
  });

  it("says «keine» when nothing was closed without a request, and is not hidden for a small team", () => {
    const none = planTeamMeasureCells({ ...row, run_lines_closed: 0, absence_end_lines_closed: 0, proposal_suppressed: true });
    expect(none.find((c) => c.key === "closed_without_request")?.value).toBe("keine");
  });

  it("shows no cell for a row without the 0252 columns", () => {
    const old: PlanTeamMeasure = { ...row };
    delete old.run_lines_closed;
    delete old.absence_end_lines_closed;
    expect(planTeamMeasureCells(old).some((c) => c.key === "closed_without_request")).toBe(false);
  });

  it("counts a request only when the closure is not a run and not an absence end (pre-0252 rows as before)", () => {
    expect(migration).toMatch(/check \(closure_source in \('request', 'run', 'absence_end'\)\)/);
    expect(migration).toMatch(/x\.closure_source is distinct from 'run' and x\.closure_source is distinct from 'absence_end'/);
    expect(migration).not.toMatch(/pg_get_functiondef|replace\(/i);
  });
});
