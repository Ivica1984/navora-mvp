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

// ── The step itself (proposal (i) on #3104, `eng` 2026-12-31 04:09; `aia` AUT-479 supports it). ─────────────────────
// It talks to the staging project's own API as a person, never with a service key and never through the database
// secret: first it reads `agent_health` as the Operations account of Testorganisation S (a coordinator; that read also
// runs the stop check, AIG1-15), and only when the decision above says «switch-on» it signs in as the organisation's
// administrator adminbs.test and calls `set_agent_state`. The password proves that the administrator acts (the audit
// row names her). Until migration 0251 is on navora-staging the agent is not stopped, so the step only reads and needs
// no new secret. Fail closed: an unreadable answer, a missing administrator secret or a refused switch-on throws a
// named message (the path is red, nothing is guessed); a person's «off» and a threshold stop are left alone.

/** Testorganisation S, the synthetic simulation organisation of paths 23 to 26 (seed; accounts-create-cec.sql). */
export const SMOKE_ORG_S = Object.freeze({ id: "00000000-0000-4000-b000-000000000019", name: "Testorganisation S" });
/** The administrator of org S, created by `staging-accounts` only when the founder set its secret (STG-CEC-ADMIN). */
export const ADMIN_S_EMAIL = "adminbs.test@navora.test";
export const ADMIN_S_PASSWORD_VAR = "STAGING_SMOKE_PW_ADMINBS";
/**
 * navora-staging (project ref qpmdryxkktbqqkqpsnkj, the only project the smoke may reach; target.ts pins the app host).
 * The publishable key is public by design: it only identifies the project and grants nothing beyond RLS and the
 * grants of the signed-in person (it is the key the app itself uses). It is not a secret and not the service key.
 */
export const STAGING_SUPABASE_URL = "https://qpmdryxkktbqqkqpsnkj.supabase.co";
export const STAGING_PUBLISHABLE_KEY = "sb_publishable__PC5b-pJ-j9XETrl-yDDsA_rh9ekqkD";
const CALL_TIMEOUT_MS = 30_000;

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) =>
  Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
type Account = { email: string; password: string };

/** Message for a missing administrator secret; names the variable only, never a value. */
export const ADMIN_SECRET_MISSING =
  `agent restart: plan3_day_proposal in ${SMOKE_ORG_S.name} is stopped by its version change, but `
  + `${ADMIN_S_PASSWORD_VAR} is not set, so its administrator cannot switch it on again (FE-177 (c)); `
  + `the founder sets the secret and eng starts staging-accounts once`;

async function call(fetchImpl: Fetch, path: string, body: unknown, token: string | null, what: string): Promise<unknown> {
  const headers: Record<string, string> = { apikey: STAGING_PUBLISHABLE_KEY, "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Awaited<ReturnType<Fetch>>;
  try {
    res = await fetchImpl(`${STAGING_SUPABASE_URL}${path}`, {
      method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
  } catch (e) {
    throw new Error(`agent restart: ${what} not answered (${e instanceof Error ? e.name : "error"})`);
  }
  // Only the status reaches the message: an error body may echo input (never the password, but stay strict).
  if (!res.ok) throw new Error(`agent restart: ${what} answered HTTP ${res.status}`);
  try {
    return await res.json();
  } catch {
    throw new Error(`agent restart: ${what} answer not readable`);
  }
}

async function signInToken(fetchImpl: Fetch, account: Account, who: string): Promise<string> {
  const out = await call(fetchImpl, "/auth/v1/token?grant_type=password",
    { email: account.email, password: account.password }, null, `sign-in of ${who}`);
  const token = (out as { access_token?: unknown } | null)?.access_token;
  if (typeof token !== "string" || token.length < 20) throw new Error(`agent restart: sign-in of ${who} gave no session`);
  return token;
}

async function healthLines(fetchImpl: Fetch, token: string, who: string): Promise<AgentHealthLine[]> {
  const out = await call(fetchImpl, "/rest/v1/rpc/agent_health", { p_organization_id: SMOKE_ORG_S.id }, token,
    `agent_health as ${who}`);
  if (!Array.isArray(out)) throw new Error(`agent restart: agent_health as ${who} is not a list`);
  // A coordinator always gets one line per agent definition (left join); an empty list means the account is no
  // coordinator of org S (any more), so nothing about the agent is known: fail closed instead of «leave».
  if (out.length === 0) throw new Error(`agent restart: agent_health as ${who} gave no line (no coordinator of ${SMOKE_ORG_S.name}?)`);
  return out as AgentHealthLine[];
}

/**
 * The restart step for org S. `ops` is the Operations account (reads), `env` holds the administrator secret, `newKey`
 * makes the command's idempotency key (one per call; no automatic retry, so a lost answer is never sent twice under a
 * new key). Returns the log line; throws a named message when it cannot leave the agent usable as the rules allow.
 */
export async function ensureDayProposalRestarted(
  ops: Account, env: Record<string, string | undefined>, fetchImpl: Fetch, newKey: () => string,
): Promise<string> {
  const opsToken = await signInToken(fetchImpl, ops, "the Operations account");
  const decision = restartDecision(await healthLines(fetchImpl, opsToken, "the Operations account"));
  if (decision.action === "leave") return restartLogLine(SMOKE_ORG_S.name, decision);

  const password = (env[ADMIN_S_PASSWORD_VAR] ?? "").trim();
  if (!password) throw new Error(ADMIN_SECRET_MISSING);
  const adminToken = await signInToken(fetchImpl, { email: ADMIN_S_EMAIL, password }, "the administrator");
  const out = await call(fetchImpl, "/rest/v1/rpc/set_agent_state", {
    p_organization_id: SMOKE_ORG_S.id, p_agent_key: DAY_PROPOSAL_AGENT, p_on: true,
    p_stop_share: decision.stopShare, p_stop_min_proposals: decision.stopMinProposals,
    p_stop_window_days: decision.stopWindowDays, p_idempotency_key: newKey(),
  }, adminToken, "set_agent_state as the administrator");
  const result = (out as { result?: unknown } | null)?.result;
  const reason = (out as { reason?: unknown } | null)?.reason;
  if (result !== "ok") {
    throw new Error(`agent restart: set_agent_state as the administrator answered ${typeof result === "string" ? result : "nothing"}`
      + `${typeof reason === "string" ? ` (${reason})` : ""}; the day proposal of ${SMOKE_ORG_S.name} stays stopped`);
  }
  // Read back as the administrator: the switch-on counts only when the health line says «on».
  const after = restartDecision(await healthLines(fetchImpl, adminToken, "the administrator"));
  if (after.action !== "leave" || after.reason !== "on") {
    throw new Error(`agent restart: after set_agent_state the day proposal of ${SMOKE_ORG_S.name} reads `
      + `${after.action === "leave" ? after.reason : "stopped"}, not on`);
  }
  return restartLogLine(SMOKE_ORG_S.name, decision, "ok");
}
