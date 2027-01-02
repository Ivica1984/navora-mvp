// FIELD-DRAFT-MISSING (ADR-261): the report draft is made in the request of «Einsatz abschliessen». The server action is
// called with a recorded database client; the same cases against the real database are in the e2e of the same name.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, requireUser, revalidatePath, logEvent } = vi.hoisted(() => ({
  rpc: vi.fn(), requireUser: vi.fn(), revalidatePath: vi.fn(), logEvent: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ requireUser }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/log", async (original) => ({ ...(await original<typeof import("@/lib/log")>()), logEvent }));

import { completeVisitWithReport } from "@/features/field/complete-command";

const VISIT = "00000000-0000-4000-a000-0000000fd001";
const KEY = "00000000-0000-4000-a000-0000000fd002";
const input = { visitId: VISIT, idempotencyKey: KEY };
const OK = { data: "ok", error: null };
type Answer = { data: unknown; error: { code?: string; message?: string } | null };

/** Answers of the two database commands, in the order they are asked. */
function database(complete: Answer, draft: () => Promise<Answer>) {
  rpc.mockImplementation((fn: string) => (fn === "complete_visit" ? Promise.resolve(complete) : draft()));
}
const asked = () => rpc.mock.calls.map(([fn]) => fn);

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ supabase: { rpc } });
});

describe("completeVisitWithReport: one request, the completion first, then its report draft", () => {
  it("stores the completion, then asks for the draft of the same visit with a key of its own", async () => {
    database(OK, async () => ({ data: { result: "ok" }, error: null }));
    expect(await completeVisitWithReport(input)).toEqual({ ok: true, draft: { ok: true } });
    expect(asked()).toEqual(["complete_visit", "create_report_draft"]);
    expect(rpc.mock.calls[0][1]).toEqual({ p_visit_id: VISIT, p_idempotency_key: KEY });
    expect(rpc.mock.calls[1][1]).toEqual({ p_visit_id: VISIT, p_summary: null, p_idempotency_key: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    expect(rpc.mock.calls[1][1].p_idempotency_key).not.toBe(KEY);
    expect(revalidatePath).toHaveBeenCalledWith("/field");
  });

  it.each([
    ["refused (status changed or not her team)", { data: "rejected", error: null }],
    ["refused by the state machine", { data: null, error: { code: "23514" } }],
    ["not stored in time", { data: null, error: { code: "57014" } }],
  ])("completion %s → no draft is asked for", async (_name, complete) => {
    database(complete, async () => ({ data: { result: "ok" }, error: null }));
    const answer = await completeVisitWithReport(input);
    expect(answer.ok).toBe(false);
    expect(answer.draft).toBeUndefined();
    expect(asked()).toEqual(["complete_visit"]);
  });

  it("invalid input reaches neither command", async () => {
    expect((await completeVisitWithReport({ visitId: "x" })).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("the draft is refused → the visit stays completed, the reason is said", async () => {
    database(OK, async () => ({ data: { result: "rejected", reason: "no_performer" }, error: null }));
    expect(await completeVisitWithReport(input)).toEqual({
      ok: true,
      draft: { ok: false, error: "Für diesen Einsatz ist kein Start erfasst; der Bericht braucht die ausführende Person." },
    });
    expect(logEvent).toHaveBeenCalledWith("warn", "command.failed", { op: "create_report_draft", code: "no_performer" });
  });

  it.each([
    ["times out", async () => ({ data: null, error: { code: "57014", message: "Testperson" } })],
    ["is answered without a code", async () => ({ data: null, error: { message: "Testperson" } })],
    ["throws", () => Promise.reject(new TypeError("Testperson"))],
    ["answers nothing readable", async () => ({ data: null, error: null })],
  ] as [string, () => Promise<Answer>][])("the draft %s → the visit stays completed, asked once, one log line without text", async (_name, draft) => {
    database(OK, draft);
    expect(await completeVisitWithReport(input)).toEqual({ ok: true, draft: { ok: false, error: "Bericht konnte nicht gespeichert werden." } });
    expect(asked()).toEqual(["complete_visit", "create_report_draft"]);
    expect(logEvent).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logEvent.mock.calls)).not.toContain("Testperson");
  });

  it.each([{ result: "rejected", reason: "draft_exists" }, { result: "duplicate" }])("a draft that is already there is a success: %o", async (data) => {
    database(OK, async () => ({ data, error: null }));
    expect(await completeVisitWithReport(input)).toEqual({ ok: true, draft: { ok: true } });
  });

  it("a replayed completion (`duplicate`) still makes sure that the draft is there", async () => {
    database({ data: "duplicate", error: null }, async () => ({ data: { result: "rejected", reason: "draft_exists" }, error: null }));
    expect(await completeVisitWithReport(input)).toEqual({ ok: true, draft: { ok: true } });
  });

  it("the session is checked before the first command, never first between the two", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(completeVisitWithReport(input)).rejects.toThrow("NEXT_REDIRECT");
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("the /field card", () => {
  it("completes through this one action and asks for no draft of its own", () => {
    const source = readFileSync("src/app/(protected)/field/field-client.tsx", "utf8");
    expect(source).toContain("complete: completeVisitWithReport,");
    expect(source).not.toContain("createReportDraft");
  });
});
