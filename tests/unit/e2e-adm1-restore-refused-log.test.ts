import { beforeEach, describe, expect, it, vi } from "vitest";
import { formatLogLine } from "@/lib/log";

/**
 * E2E-ADM1-RESTORE (po 2026-12-14 09:39, *Active now*; `eng` classification on #2580): the ADM1 restore step went red
 * once in CI and could not be classified, because a business refusal of an administration command left no server log
 * line. `interpret()` in `src/features/admin/commands.ts` now logs a non-ok business answer as `command.refused` with the
 * operation and the outcome code only: no person, no value, no message text. A database error still logs
 * `command.failed`; a success logs nothing. Synthetic ids only; the fake client returns the RPC answer.
 */

type Logged = { level: string; event: string; fields: Record<string, unknown> };
const logged: Logged[] = [];
let answer: { data: unknown; error: { code?: string } | null } = { data: "ok", error: null };

const fakeClient = { rpc: () => Promise.resolve(answer) };

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: fakeClient }) }));
vi.mock("@/lib/log", async (original) => {
  const real = await original<typeof import("@/lib/log")>();
  return {
    ...real,
    logEvent: (level: string, event: string, fields: Record<string, unknown> = {}) => logged.push({ level, event, fields }),
  };
});

const ID = (n: number) => `e2ea0000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const reset = async () => {
  const { resetExceptionRule } = await import("@/features/admin/commands");
  return resetExceptionRule({ organizationId: ID(1), exceptionType: "prescription_expiring", idempotencyKey: ID(2) });
};

describe("E2E-ADM1-RESTORE: a refused administration command leaves one code-only log line", () => {
  beforeEach(() => {
    logged.length = 0;
    answer = { data: "ok", error: null };
  });

  it("a business refusal of the reset logs command.refused with op and outcome code, and nothing else", async () => {
    answer = { data: "wrong_state", error: null };
    const res = await reset();
    expect(res).toEqual({ ok: false, error: "Nicht mehr im passenden Zustand." });
    expect(logged).toEqual([{ level: "warn", event: "command.refused", fields: { op: "reset_exception_rule", code: "wrong_state" } }]);
    // The printed line carries exactly these keys (the logger's allowlist adds no others).
    const line = JSON.parse(formatLogLine("warn", logged[0].event, logged[0].fields, new Date("2026-12-14T09:00:00Z")));
    expect(Object.keys(line).sort()).toEqual(["code", "event", "level", "op", "ts"].sort());
  });

  it("a known refusal code is logged as such, and a non-code answer never reaches the line", async () => {
    answer = { data: "rejected", error: null };
    await reset();
    answer = { data: { name: "Erika Muster", note: "Diagnose" }, error: null };
    const res = await reset();
    expect(res).toEqual({ ok: false, error: "Die Änderung konnte nicht gespeichert werden." });
    expect(logged.map((l) => l.fields)).toEqual([
      { op: "reset_exception_rule", code: "rejected" },
      { op: "reset_exception_rule", code: "unknown_outcome" },
    ]);
    expect(JSON.stringify(logged)).not.toContain("Erika");
    expect(JSON.stringify(logged)).not.toContain("Diagnose");
  });

  it("a string that is not a known outcome code (free text, a bare name) is logged as unknown_outcome, never itself", async () => {
    answer = { data: "Erika Muster hat keine Rechte", error: null };
    await reset();
    answer = { data: "muster", error: null };
    await reset();
    answer = { data: "toString", error: null };
    await reset();
    expect(logged.map((l) => l.fields.code)).toEqual(["unknown_outcome", "unknown_outcome", "unknown_outcome"]);
    const line = formatLogLine("warn", logged[0].event, logged[0].fields, new Date("2026-12-14T09:00:00Z"));
    expect(line).not.toContain("Erika");
    expect(JSON.stringify(logged)).not.toContain("muster");
  });

  it("a success logs nothing, and a database error still logs command.failed (unchanged)", async () => {
    answer = { data: "ok", error: null };
    expect(await reset()).toEqual({ ok: true });
    answer = { data: "duplicate", error: null };
    expect(await reset()).toEqual({ ok: true });
    expect(logged).toEqual([]);
    answer = { data: null, error: { code: "57014" } };
    await reset();
    expect(logged).toEqual([{ level: "warn", event: "command.failed", fields: { op: "reset_exception_rule", code: "57014" } }]);
  });
});
