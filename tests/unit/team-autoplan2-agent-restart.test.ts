// TEAM-AUTOPLAN-2 agent version bump, Phase A step (B) (FE-177 (c)): the restart decision acts only on «stopped by
// version change» and keeps the organisation's own thresholds; everything else is left as it is (fail closed).
import { describe, expect, it } from "vitest";
import { restartDecision, restartLogLine, type AgentHealthLine } from "../staging-smoke/agent-restart";

const line = (over: Partial<AgentHealthLine> = {}): AgentHealthLine => ({
  agent_key: "plan3_day_proposal", state: "stopped", stop_reason: "version_changed",
  stop_share: "50.00", stop_min_proposals: 10, stop_window_days: 30, ...over,
});

describe("restartDecision", () => {
  it("switches on again after a version stop, with the existing thresholds", () => {
    expect(restartDecision([line()])).toEqual({ action: "switch-on", stopShare: 50, stopMinProposals: 10, stopWindowDays: 30 });
  });
  it("leaves an agent that is on (a second run changes nothing)", () => {
    expect(restartDecision([line({ state: "on", stop_reason: null })])).toEqual({ action: "leave", reason: "on" });
  });
  it("never switches on an agent a person switched off", () => {
    expect(restartDecision([line({ state: "off", stop_reason: null })])).toEqual({ action: "leave", reason: "off" });
  });
  it("never restarts after a threshold stop (the look-back comes first)", () => {
    expect(restartDecision([line({ stop_reason: "threshold" })])).toEqual({ action: "leave", reason: "stopped-by-threshold" });
    expect(restartDecision([line({ stop_reason: null })])).toEqual({ action: "leave", reason: "stopped-by-threshold" });
  });
  it("leaves it when no health line is readable for the agent", () => {
    expect(restartDecision([])).toEqual({ action: "leave", reason: "no-line" });
    expect(restartDecision([line({ agent_key: "aig1_test_primary_nurse" })])).toEqual({ action: "leave", reason: "no-line" });
  });
  it("never invents or corrects a threshold", () => {
    for (const bad of [{ stop_share: null }, { stop_share: "100" }, { stop_share: "x" }, { stop_min_proposals: null },
      { stop_min_proposals: 0 }, { stop_window_days: 367 }, { stop_window_days: 1.5 }] as Partial<AgentHealthLine>[]) {
      expect(restartDecision([line(bad)])).toEqual({ action: "leave", reason: "thresholds-unreadable" });
    }
  });
  it("leaves an unknown state", () => {
    expect(restartDecision([line({ state: "paused" })])).toEqual({ action: "leave", reason: "unknown-state" });
  });
  it("logs one plain line without a person", () => {
    expect(restartLogLine("Testorganisation S", { action: "leave", reason: "on" }))
      .toBe("[smoke-action] agent restart: plan3_day_proposal in Testorganisation S left as it is (on)");
    expect(restartLogLine("Testorganisation S", restartDecision([line()]), "ok")).toContain("thresholds 50 / 10 / 30 (set_agent_state: ok)");
  });
});
