import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { heldByTakeLine } from "@/features/planning/day-plan-labels";

/**
 * HD-TXT-F2 (PO brief docs/agents/briefs/HD-TXT-F2.md; `uxa` UXR-323; `cra` CLINICAL_GOVERNANCE 2026-11-29 answer 5,
 * CGR-137; ADR-235; migration 0194): «Tag vorschlagen» says how many visits it left out because they belong to a take.
 * Only the number reaches the screen. Synthetic ids only; the fake client returns what the database would.
 */

let rpcData: unknown = null;
const revalidated: string[] = [];
const fakeClient = { rpc: () => Promise.resolve({ data: rpcData, error: null }) };

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidated.push(p) }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: fakeClient }) }));
vi.mock("@/lib/log", () => ({ logEvent: () => undefined, errorFields: () => ({}) }));

const input = {
  teamId: "d0d0f200-0000-4000-8000-000000000001",
  date: "2026-11-19",
  includeAssigned: true,
  idempotencyKey: "d0d0f200-0000-4000-8000-000000000002",
};

describe("HD-TXT-F2 status line text", () => {
  it("uses the `uxa`/`cra` wording, with the singular for 1 (plural: HD-TXT-F3, CGR-296 (a))", () => {
    expect(heldByTakeLine(2)).toBe("2 Einsätze gehören je zu einer laufenden Übernahme und bleiben jeweils bei der Person, die ihn übernommen hat.");
    expect(heldByTakeLine(1)).toBe("1 Einsatz gehört zu einer laufenden Übernahme und bleibt bei der übernehmenden Person.");
  });

  it("shows no line for 0 or a value that is not a positive whole number", () => {
    for (const n of [0, -1, 1.5, Number.NaN]) expect(heldByTakeLine(n)).toBeNull();
  });

  it("says only the number: no time, no name placeholder (CGR-137)", () => {
    const t = heldByTakeLine(3) ?? "";
    expect(t).not.toMatch(/\d{1,2}:\d{2}/);
    expect(t.replace(/^3 /, "")).not.toMatch(/\d/);
  });
});

describe("HD-TXT-F2 proposeDayPlan reads held_by_take", () => {
  beforeEach(() => {
    revalidated.length = 0;
  });

  it("returns the count on ok", async () => {
    rpcData = { result: "ok", proposal_id: "p", lines: 3, not_found: 0, held_by_take: 2 };
    const { proposeDayPlan } = await import("@/features/planning/day-plan-commands");
    expect(await proposeDayPlan(input)).toEqual({ ok: true, lines: 3, notFound: 0, heldByTake: 2 });
  });

  it("reads a missing key as 0 (a request without a take returns the 0116 answer)", async () => {
    rpcData = { result: "ok", proposal_id: "p", lines: 1, not_found: 0 };
    const { proposeDayPlan } = await import("@/features/planning/day-plan-commands");
    expect(await proposeDayPlan(input)).toEqual({ ok: true, lines: 1, notFound: 0, heldByTake: 0 });
  });

  it("carries the count with nothing_open, when only take visits are left", async () => {
    rpcData = { result: "nothing_open", held_by_take: 1 };
    const { proposeDayPlan } = await import("@/features/planning/day-plan-commands");
    expect(await proposeDayPlan(input)).toEqual({
      ok: false,
      error: "Am 19.11.2026 ist kein Einsatz offen.",
      reason: "nothing_open",
      heldByTake: 1,
    });
  });

  it("never turns a malformed value into a line", async () => {
    rpcData = { result: "ok", proposal_id: "p", lines: 1, not_found: 0, held_by_take: "zwei" };
    const { proposeDayPlan } = await import("@/features/planning/day-plan-commands");
    expect(await proposeDayPlan(input)).toMatchObject({ ok: true, heldByTake: 0 });
  });
});

describe("HD-TXT-F2 wiring", () => {
  const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
  it("the line is a role=status element outside the alert, and the page keeps the count across the day remount", () => {
    const client = read("src/app/(protected)/team/tagesplan/day-plan-client.tsx");
    // HD-TXT-F3 (UXR-330): the line sits inside an always-rendered live region (not a role=status mounted with its text).
    expect(client).toMatch(/<div role="status" aria-live="polite" data-testid="day-plan-status">/);
    expect(client).toMatch(/<p data-testid="day-plan-held-by-take"/);
    const page = read("src/app/(protected)/team/tagesplan/page.tsx");
    expect(page.indexOf("<HeldByTakeProvider>")).toBeLessThan(page.indexOf("<DayPlanClient"));
  });
});
