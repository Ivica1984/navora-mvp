import { beforeEach, describe, expect, it, vi } from "vitest";
import { WEEK_REFUSAL_CODES, weekRefusalText } from "@/features/planning/day-plan-labels";

/**
 * TEAM-AUTOPLAN-1 R5 «Woche jetzt vorschlagen» (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R5; migration 0213): the
 * server action passes the team and key to `propose_week` and maps the database codes to texts. The database decides
 * access (pgTAP 219). Synthetic ids only; the fake client returns what the database would.
 */

let rpcResult: { data: unknown; error: { code: string; message: string } | null } = { data: null, error: null };
const calls: { fn: string; args: unknown }[] = [];
const revalidated: string[] = [];
const fakeClient = {
  rpc: (fn: string, args: unknown) => {
    calls.push({ fn, args });
    return Promise.resolve(rpcResult);
  },
};

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidated.push(p) }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: fakeClient }) }));
vi.mock("@/lib/log", () => ({ logEvent: () => undefined, errorFields: () => ({}) }));

const input = { teamId: "d0d0f200-0000-4000-8000-000000000011", idempotencyKey: "d0d0f200-0000-4000-8000-000000000012" };

describe("TEAM-AUTOPLAN-1 R5 proposeWeek", () => {
  beforeEach(() => {
    calls.length = 0;
    revalidated.length = 0;
  });

  it("calls propose_week with the team and the key only", async () => {
    rpcResult = { data: { result: "ok", days: 7, lines: 4, kept: 2, closed: 1, not_found: 1 }, error: null };
    const { proposeWeek } = await import("@/features/planning/day-plan-commands");
    expect(await proposeWeek(input)).toEqual({ ok: true, duplicate: false, days: 7, lines: 4, kept: 2, notFound: 1 });
    expect(calls).toEqual([{ fn: "propose_week", args: { p_team_id: input.teamId, p_idempotency_key: input.idempotencyKey } }]);
    expect(revalidated).toContain("/team/tagesplan");
  });

  it("treats a duplicate key as done", async () => {
    rpcResult = { data: { result: "duplicate" }, error: null };
    const { proposeWeek } = await import("@/features/planning/day-plan-commands");
    expect(await proposeWeek(input)).toEqual({ ok: true, duplicate: true, days: 0, lines: 0, kept: 0, notFound: 0 });
  });

  it("maps every refusal code to its text and keeps the code", async () => {
    const { proposeWeek } = await import("@/features/planning/day-plan-commands");
    for (const code of ["too_soon", "team_off", "agent_off", "agent_stopped", "failed"]) {
      rpcResult = { data: { result: code, days: 0 }, error: null };
      expect(await proposeWeek(input)).toEqual({ ok: false, error: weekRefusalText(code), reason: code });
    }
    // Only too_soon re-reads the page (a colleague's run is there); the other refusals changed nothing to show.
    expect(revalidated).toEqual(["/team/tagesplan"]);
  });

  it("says «only in your own team» for 42501 and rejects bad input without calling the database", async () => {
    const { proposeWeek } = await import("@/features/planning/day-plan-commands");
    rpcResult = { data: null, error: { code: "42501", message: "x" } };
    expect(await proposeWeek(input)).toEqual({ ok: false, error: "Nicht gespeichert: Das geht nur in deinem eigenen Team." });
    calls.length = 0;
    expect(await proposeWeek({ teamId: "nope", idempotencyKey: input.idempotencyKey })).toEqual({ ok: false, error: "Ungültige Eingabe." });
    expect(calls).toEqual([]);
  });
});

describe("TEAM-AUTOPLAN-1 R5 refusal texts", () => {
  it("has a text for every code propose_week returns besides ok and duplicate", () => {
    expect([...WEEK_REFUSAL_CODES].sort()).toEqual(["agent_off", "agent_stopped", "failed", "team_off", "too_soon"]);
    expect(weekRefusalText("agent_stopped")).toBe("Vorschlag zurzeit nicht verfügbar");
    expect(weekRefusalText("team_off")).toBe("Der Tagesvorschlag ist für euer Team ausgeschaltet.");
  });

  it("names no person and no time of day", () => {
    for (const code of WEEK_REFUSAL_CODES) expect(weekRefusalText(code)).not.toMatch(/\d{1,2}:\d{2}/);
  });
});
