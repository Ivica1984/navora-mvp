import { beforeEach, describe, expect, it, vi } from "vitest";

// PAUSE-MOVE (CGR-385, CGR-386, AUT-403; migration 0236): the form says why the database refused, and a new end is one act.
const rpc = vi.fn();
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: { rpc } }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { extendPause } from "@/features/lifecycle/commands";
import { CASE_MOVE_REFUSED, caseNotPlannableText, casePausedMoveText } from "@/features/lifecycle/pause-text";
import { LIFECYCLE_MESSAGES } from "@/features/lifecycle/rules";
import { entryLines } from "@/features/handover/rules";
import { moveVisitToToday, planVisit, rescheduleVisit } from "@/features/team/commands";

const ID = "00000000-0000-4000-a000-000000000208";
const KEY = "00000000-0000-4000-a000-0000000000aa";
const plan = { caseId: ID, date: "2026-12-20", start: "08:00", end: "08:30", minutesA: 30, minutesB: 0, minutesC: 0, needsAssessment: false, responsibleUserId: null, idempotencyKey: KEY };
const move = { visitId: ID, date: "2026-12-20", start: "08:00", end: "08:30", reason: "Synthetischer Grund", idempotencyKey: KEY };

beforeEach(() => rpc.mockReset());

describe("planning a visit on a case that can not be planned", () => {
  it.each([
    ["NV002", "the case is paused", "Der Fall ist pausiert"],
    ["NV002", "the case is closed", "Der Fall ist abgeschlossen"],
    ["NV003", "the reopened case is not ready (J1 readiness check)", "Nach der Wiedereröffnung fehlen im Fall noch Angaben"],
  ])("%s «%s» is named in the form", async (code, message, text) => {
    rpc.mockResolvedValue({ data: null, error: { code, message } });
    const result = await planVisit(plan);
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining(text) });
  });

  it("any other failure keeps its neutral sentence and claims no reason", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } });
    expect(await planVisit(plan)).toEqual({ ok: false, error: "Planung konnte nicht gespeichert werden." });
    expect(caseNotPlannableText({ code: "NV002", message: "something new" })).toBeNull();
    expect(caseNotPlannableText(null)).toBeNull();
  });
});

describe("moving a visit into a pause", () => {
  it("names the end of the pause, for a move on /team and for «Heute machen»", async () => {
    rpc.mockResolvedValue({ data: { result: "rejected", reason: "case_paused", expected_end: "2026-12-23", end_passed: false }, error: null });
    for (const result of [await rescheduleVisit(move), await moveVisitToToday(move)]) {
      expect(result).toMatchObject({ ok: false, error: expect.stringContaining("bis 23.12.2026 pausiert, dieser Tag eingeschlossen") });
    }
  });

  it("after a passed end it names both ways on: resume, or a new end", () => {
    const text = casePausedMoveText("2026-12-15", true);
    expect(text).toContain("15.12.2026");
    expect(text).toContain("fort");
    expect(text).toContain("neues Ende");
  });

  it("without a recorded end, or with a value it does not know, it names no date", () => {
    for (const end of [null, undefined, "bald", 7]) {
      const text = casePausedMoveText(end, false);
      expect(text).toContain("kein Ende erfasst");
      expect(text).not.toMatch(/\d/);
    }
  });
});

// PAUSE-MOVE-F1 (CGR-390, CGR-391, UXR-468; migration 0237)
describe("the sentences say when to resume, and only what the form can do", () => {
  const every = [true, false].flatMap((toToday) => [casePausedMoveText(null, false, toToday), casePausedMoveText("2026-12-15", true, toToday), casePausedMoveText("2026-12-23", false, toToday)]);

  it("a call to resume always comes with its condition", () => {
    const calls = every.filter((t) => /setze den Fall/i.test(t));
    expect(calls).toHaveLength(5); // all but the move on /team while the end is still ahead
    for (const text of calls) expect(text).toMatch(/Ist die Person (schon )?zurück, setze den Fall auf der Teamseite fort\./);
    for (const text of every) expect(text).not.toMatch(/(^|\. )Setze den Fall/);
  });

  it("«Heute machen» never asks for a later day; the move on /team does", async () => {
    rpc.mockResolvedValue({ data: { result: "rejected", reason: "case_paused", expected_end: "2026-12-23", end_passed: false }, error: null });
    const today = await moveVisitToToday(move);
    expect(today).toMatchObject({ ok: false, error: expect.stringContaining("Der Einsatz bleibt am geplanten Tag.") });
    expect(JSON.stringify(today)).not.toContain("Wähle einen späteren Tag");
    expect(await rescheduleVisit(move)).toMatchObject({ ok: false, error: expect.stringContaining("Wähle einen späteren Tag.") });
  });

  it.each([
    ["case_closed", "Der Fall ist abgeschlossen"],
    ["case_not_ready", "Nach der Wiedereröffnung fehlen im Fall noch Angaben"],
  ])("%s is named for both moves", async (reason, text) => {
    rpc.mockResolvedValue({ data: { result: "rejected", reason }, error: null });
    for (const result of [await rescheduleVisit(move), await moveVisitToToday(move)]) {
      expect(result).toEqual({ ok: false, error: CASE_MOVE_REFUSED[reason] });
      expect(CASE_MOVE_REFUSED[reason]).toContain(`Nicht verschoben: ${text}`);
    }
  });
});

describe("a new end of the pause", () => {
  it("is sent once with the case and the date", async () => {
    rpc.mockResolvedValue({ data: "ok", error: null });
    expect(await extendPause({ caseId: ID, expectedEnd: "2026-12-23", idempotencyKey: KEY })).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("extend_pause", { p_case_id: ID, p_expected_end: "2026-12-23", p_idempotency_key: KEY });
  });

  it("without a date nothing is sent", async () => {
    expect(await extendPause({ caseId: ID, expectedEnd: "", idempotencyKey: KEY })).toEqual({ ok: false, error: LIFECYCLE_MESSAGES.end_required });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("a refused end says what is allowed", async () => {
    rpc.mockResolvedValue({ data: "end_not_later", error: null });
    expect(await extendPause({ caseId: ID, expectedEnd: "2026-12-01", idempotencyKey: KEY })).toMatchObject({ ok: false, error: expect.stringContaining("nach dem bisherigen") });
  });

  it("«Seit deinem letzten Einsatz» shows both dates", () => {
    expect(entryLines("case_pause_extended", { reason_code: "hospital_stay", note: null, expected_end: "2026-12-23", previous_end: "2026-12-19" }))
      .toEqual(["Spitalaufenthalt", "voraussichtlich bis 23.12.2026 (bisher 19.12.2026)"]);
  });
});
