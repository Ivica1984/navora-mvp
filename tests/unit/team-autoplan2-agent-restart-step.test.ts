// TEAM-AUTOPLAN-2, FE-177 (c) option (B), proposal (i) on #3104: the staging-smoke step that switches the day proposal
// of org S on again after its version stop. A fake API stands in for navora-staging; the step reads as Operations,
// acts only after a version stop, only as the administrator, with the organisation's own thresholds, and fails closed.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ADMIN_S_EMAIL, ADMIN_SECRET_MISSING, STAGING_PUBLISHABLE_KEY, STAGING_SUPABASE_URL, SMOKE_ORG_S,
  ensureDayProposalRestarted, type AgentHealthLine,
} from "../staging-smoke/agent-restart";

const ops = { email: "opsbs.test@navora.test", password: "ops-pass-not-real" };
const line = (over: Partial<AgentHealthLine> = {}): AgentHealthLine => ({
  agent_key: "plan3_day_proposal", state: "stopped", stop_reason: "version_changed",
  stop_share: "50.00", stop_min_proposals: 10, stop_window_days: 30, ...over,
});
type Call = { url: string; headers: Record<string, string>; body: Record<string, unknown> };

/** A fake staging API: tokens per e-mail, health lines before and after the switch-on, the command's answer. */
function fakeApi(opts: { before: AgentHealthLine[]; after?: AgentHealthLine[]; command?: unknown; status?: Record<string, number> }) {
  const calls: Call[] = [];
  let switched = false;
  const fetchImpl = async (url: string, init: { headers: Record<string, string>; body: string }) => {
    const body = JSON.parse(init.body) as Record<string, unknown>;
    calls.push({ url, headers: init.headers, body });
    const path = url.slice(STAGING_SUPABASE_URL.length);
    const status = opts.status?.[path.split("?")[0]] ?? 200;
    let out: unknown = null;
    if (path.startsWith("/auth/v1/token")) out = { access_token: `token-of-${String(body.email)}-xxxxxxxxxxxx` };
    else if (path === "/rest/v1/rpc/agent_health") out = switched ? (opts.after ?? [line({ state: "on", stop_reason: null })]) : opts.before;
    else if (path === "/rest/v1/rpc/set_agent_state") { out = opts.command ?? { result: "ok" }; switched = true; }
    return { ok: status < 300, status, json: async () => out };
  };
  return { calls, fetchImpl };
}

describe("ensureDayProposalRestarted", () => {
  it("only reads as Operations when the agent is on (no administrator secret needed; before 0251 on staging)", async () => {
    const api = fakeApi({ before: [line({ state: "on", stop_reason: null })] });
    const out = await ensureDayProposalRestarted(ops, {}, api.fetchImpl, () => "k");
    expect(out).toContain("left as it is (on)");
    expect(api.calls.map((c) => c.url.slice(STAGING_SUPABASE_URL.length))).toEqual(["/auth/v1/token?grant_type=password", "/rest/v1/rpc/agent_health"]);
    expect(api.calls[1].body).toEqual({ p_organization_id: SMOKE_ORG_S.id });
    expect(api.calls[1].headers.Authorization).toBe(`Bearer token-of-${ops.email}-xxxxxxxxxxxx`);
    expect(api.calls.every((c) => c.headers.apikey === STAGING_PUBLISHABLE_KEY)).toBe(true);
  });

  it("after a version stop switches it on as the administrator with the organisation's own thresholds, then reads it back", async () => {
    const api = fakeApi({ before: [line({ stop_share: "37.50", stop_min_proposals: 12, stop_window_days: 14 })] });
    const out = await ensureDayProposalRestarted(ops, { STAGING_SMOKE_PW_ADMINBS: " admin-pass-not-real " }, api.fetchImpl, () => "key-1");
    expect(out).toContain("thresholds 37.5 / 12 / 14 (set_agent_state: ok)");
    const paths = api.calls.map((c) => c.url.slice(STAGING_SUPABASE_URL.length).split("?")[0]);
    expect(paths).toEqual(["/auth/v1/token", "/rest/v1/rpc/agent_health", "/auth/v1/token", "/rest/v1/rpc/set_agent_state", "/rest/v1/rpc/agent_health"]);
    expect(api.calls[2].body).toEqual({ email: ADMIN_S_EMAIL, password: "admin-pass-not-real" });
    const cmd = api.calls[3];
    expect(cmd.headers.Authorization).toBe(`Bearer token-of-${ADMIN_S_EMAIL}-xxxxxxxxxxxx`);
    expect(cmd.body).toEqual({ p_organization_id: SMOKE_ORG_S.id, p_agent_key: "plan3_day_proposal", p_on: true,
      p_stop_share: 37.5, p_stop_min_proposals: 12, p_stop_window_days: 14, p_idempotency_key: "key-1" });
    expect(api.calls[4].headers.Authorization).toBe(cmd.headers.Authorization);
  });

  it("fails by name when the administrator secret is missing, without calling the command", async () => {
    const api = fakeApi({ before: [line()] });
    await expect(ensureDayProposalRestarted(ops, { STAGING_SMOKE_PW_ADMINBS: "  " }, api.fetchImpl, () => "k")).rejects.toThrow(ADMIN_SECRET_MISSING);
    expect(api.calls.some((c) => c.url.endsWith("/set_agent_state"))).toBe(false);
    expect(ADMIN_SECRET_MISSING).toContain("STAGING_SMOKE_PW_ADMINBS");
  });

  it("never touches an agent a person switched off or a threshold stop", async () => {
    for (const l of [line({ state: "off", stop_reason: null }), line({ stop_reason: "threshold" })]) {
      const api = fakeApi({ before: [l] });
      await ensureDayProposalRestarted(ops, { STAGING_SMOKE_PW_ADMINBS: "admin-pass-not-real" }, api.fetchImpl, () => "k");
      expect(api.calls.filter((c) => c.url.includes("/auth/")).length).toBe(1);
      expect(api.calls.some((c) => c.url.endsWith("/set_agent_state"))).toBe(false);
    }
  });

  it("fails closed on a refused command, a stopped read-back, an empty health list and an HTTP error", async () => {
    const env = { STAGING_SMOKE_PW_ADMINBS: "admin-pass-not-real" };
    await expect(ensureDayProposalRestarted(ops, env, fakeApi({ before: [line()], command: { result: "rejected" } }).fetchImpl, () => "k"))
      .rejects.toThrow(/answered rejected; the day proposal of Testorganisation S stays stopped/);
    await expect(ensureDayProposalRestarted(ops, env, fakeApi({ before: [line()], after: [line()] }).fetchImpl, () => "k"))
      .rejects.toThrow(/reads stopped, not on/);
    await expect(ensureDayProposalRestarted(ops, env, fakeApi({ before: [] }).fetchImpl, () => "k"))
      .rejects.toThrow(/gave no line/);
    await expect(ensureDayProposalRestarted(ops, env, fakeApi({ before: [line()], status: { "/auth/v1/token": 400 } }).fetchImpl, () => "k"))
      .rejects.toThrow("agent restart: sign-in of the Operations account answered HTTP 400");
  });

  it("never puts a password into an error message", async () => {
    const api = fakeApi({ before: [line()], status: { "/rest/v1/rpc/set_agent_state": 500 } });
    const err = await ensureDayProposalRestarted(ops, { STAGING_SMOKE_PW_ADMINBS: "admin-pass-not-real" }, api.fetchImpl, () => "k").catch((e: Error) => e);
    expect(String(err)).not.toContain("admin-pass-not-real");
    expect(String(err)).not.toContain(ops.password);
  });

  it("reaches only navora-staging with the publishable key, never a service key", () => {
    expect(STAGING_SUPABASE_URL).toBe("https://qpmdryxkktbqqkqpsnkj.supabase.co");
    expect(STAGING_PUBLISHABLE_KEY.startsWith("sb_publishable_")).toBe(true);
    const src = readFileSync("tests/staging-smoke/agent-restart.ts", "utf8");
    expect(src).not.toMatch(/service_role|sb_secret_|STAGING_DB_URL/);
  });

  it("runs before each of paths 23 to 26, and the workflow passes the administrator secret to both click-path steps", () => {
    const spec = readFileSync("tests/staging-smoke/founder-click-paths.spec.ts", "utf8");
    for (const n of [23, 24, 25, 26]) expect(spec).toContain(`await dayProposalReady("path ${n}");`);
    const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
    expect(wf.match(/STAGING_SMOKE_PW_ADMINBS: \$\{\{ secrets\.STAGING_SMOKE_PW_ADMINBS \}\}/g)?.length).toBe(2);
  });
});
