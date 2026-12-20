import { beforeEach, describe, expect, it, vi } from "vitest";

// SAVED-SAID (CGR-396, ADR-282; TEAM-DEGRADE 1 rule): the new side read of /team keeps «failed» apart from «empty». One
// read per team of her case list, none per visit; any failed team answer makes the whole list unread (null), which /team
// names in its one notice. Synthetic values only.
type Answer = { data: unknown; error: { code: string; message: string } | null };
const FAILED: Answer = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
let answers: Record<string, Answer> = {};
const calls: { name: string; args: Record<string, string> }[] = [];
const logged: string[] = [];

const fakeClient = {
  rpc: (name: string, args: Record<string, string>) => {
    calls.push({ name, args });
    return Promise.resolve(answers[`${name}:${args.p_team_id}`] ?? answers[name]);
  },
};

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: fakeClient, user: { id: "me" } }) }));
vi.mock("@/lib/log", () => ({ logEvent: (_level: string, name: string) => logged.push(name), errorFields: () => ({}) }));

beforeEach(() => {
  answers = {};
  calls.length = 0;
  logged.length = 0;
});

const row = (id: string) => ({ visit_id: id, visit_date: "2026-12-22", time_start: "08:15", time_end: "08:40" });

describe("getTeamClientOverlaps", () => {
  it("reads once per distinct team with the bounded range and joins the rows", async () => {
    const { getTeamClientOverlaps } = await import("@/features/team/queries");
    answers = { "team_client_overlaps:A": { data: [row("v1")], error: null }, "team_client_overlaps:B": { data: [row("v2")], error: null } };
    const rows = await getTeamClientOverlaps(["A", "B", "A", ""], "2026-12-20", "2027-01-02");
    expect(rows?.map((r) => r.visit_id)).toEqual(["v1", "v2"]);
    expect(calls).toEqual([
      { name: "team_client_overlaps", args: { p_team_id: "A", p_from: "2026-12-20", p_to: "2027-01-02" } },
      { name: "team_client_overlaps", args: { p_team_id: "B", p_from: "2026-12-20", p_to: "2027-01-02" } },
    ]);
  });

  it("no team: no read, an empty list", async () => {
    const { getTeamClientOverlaps } = await import("@/features/team/queries");
    expect(await getTeamClientOverlaps([], "2026-12-20", "2027-01-02")).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it("one failed team answer: null (unread), logged; an empty answer stays an empty list", async () => {
    const { getTeamClientOverlaps } = await import("@/features/team/queries");
    answers = { "team_client_overlaps:A": { data: [row("v1")], error: null }, "team_client_overlaps:B": FAILED };
    expect(await getTeamClientOverlaps(["A", "B"], "2026-12-20", "2027-01-02")).toBeNull();
    expect(logged).toContain("team.client_overlaps_unavailable");
    answers = { team_client_overlaps: { data: [], error: null } };
    expect(await getTeamClientOverlaps(["A"], "2026-12-20", "2027-01-02")).toEqual([]);
  });

  it("a thrown call (no answer) is unread too", async () => {
    const { getTeamClientOverlaps } = await import("@/features/team/queries");
    fakeClient.rpc = () => Promise.reject(new Error("fetch failed"));
    expect(await getTeamClientOverlaps(["A"], "2026-12-20", "2027-01-02")).toBeNull();
  });
});
