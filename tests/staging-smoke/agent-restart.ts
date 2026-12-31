// TEAM-AUTOPLAN-2, agent version bump, Phase A option (B) (FE-177 (c), `po` 2026-12-31 04:39 on #3104; `aia` AUT-477;
// AIG1-8 / CR-143 unchanged). After migration 0251 the day proposal `plan3_day_proposal` is at version 2, so an
// organisation that switched it on at version 1 is stopped with `version_changed` at its next check. The restart step
// switches it on again exactly once, as the organisation's administrator, through the existing audited command
// `set_agent_state`, with the thresholds the organisation already wrote. It never acts on any other state: an agent
// switched off by a person stays off, and a threshold stop needs the look-back (AIG1-12) before a person decides.
// This module is the step's decision only (pure, no network); the caller reads `agent_health` and calls the command.
// Proven on the database by pgTAP 262. Fixed rule on synthetic data; no AI.

export const DAY_PROPOSAL_AGENT = "plan3_day_proposal";

/** The columns of one `public.agent_health` line the step reads (AIG1-10, AIG1-16 (2)). */
export type AgentHealthLine = {
  agent_key: string;
  state: string;
  stop_reason: string | null;
  stop_share: number | string | null;
  stop_min_proposals: number | null;
  stop_window_days: number | null;
};

export type RestartDecision =
  | { action: "switch-on"; stopShare: number; stopMinProposals: number; stopWindowDays: number }
  | { action: "leave"; reason: "on" | "off" | "no-line" | "stopped-by-threshold" | "thresholds-unreadable" | "unknown-state" };

/** What the step does for one agent, from the coordinator's health lines. Fail closed: anything unclear is «leave». */
export function restartDecision(lines: readonly AgentHealthLine[], agentKey: string = DAY_PROPOSAL_AGENT): RestartDecision {
  const line = lines.find((l) => l.agent_key === agentKey);
  if (!line) return { action: "leave", reason: "no-line" };
  if (line.state === "on") return { action: "leave", reason: "on" };
  if (line.state === "off") return { action: "leave", reason: "off" };
  if (line.state !== "stopped") return { action: "leave", reason: "unknown-state" };
  if (line.stop_reason !== "version_changed") return { action: "leave", reason: "stopped-by-threshold" };
  const share = Number(line.stop_share);
  const min = line.stop_min_proposals;
  const days = line.stop_window_days;
  // The same bounds set_agent_state checks (AIG1-8, AIG1-16 (1)); a value outside them is never «corrected» here.
  if (line.stop_share === null || !Number.isFinite(share) || share < 0 || share >= 100
      || !Number.isInteger(min) || (min as number) < 1 || (min as number) > 100000
      || !Number.isInteger(days) || (days as number) < 1 || (days as number) > 366) {
    return { action: "leave", reason: "thresholds-unreadable" };
  }
  return { action: "switch-on", stopShare: share, stopMinProposals: min as number, stopWindowDays: days as number };
}

/** The one log line of the step (no person, no password, no foreign text). */
export function restartLogLine(org: string, decision: RestartDecision, result?: string): string {
  if (decision.action === "leave") return `[smoke-action] agent restart: ${DAY_PROPOSAL_AGENT} in ${org} left as it is (${decision.reason})`;
  return `[smoke-action] agent restart: ${DAY_PROPOSAL_AGENT} in ${org} was stopped by its version change; switched on again `
    + `by the organisation administrator with its thresholds ${decision.stopShare} / ${decision.stopMinProposals} / `
    + `${decision.stopWindowDays} (set_agent_state: ${result ?? "not called"})`;
}
