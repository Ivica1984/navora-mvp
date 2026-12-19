// HD-3c-0-S1 (founder decision 2026-12-01 ca. 14:10, #1994 7311856050; `cra` CGR-308 (b), CGR-309): the value a box or
// form showed travels with the request; the plain form's «bisher → neu» request round-trips through the URL. Fail closed.
// Synthetic; fixed rule; no AI.
import { describe, expect, it } from "vitest";
import { parseLowerRequest, parseRuleLowerRequest, parseShownRule, shownRuleValue, withLowerRequest, withRuleLowerRequest } from "@/features/home-plan/rule-notes";
import { messageText } from "@/features/home-plan/rules";

const ST = "00000000-0000-4000-b3c1-000000000001";
const SH = "00000000-0000-4000-b3c1-000000000002";
const NOTE = "00000000-0000-4000-b3c1-000000000003";
const query = (url: string) => { const u = new URL(url, "http://x"); return (k: string) => u.searchParams.get(k) ?? undefined; };

describe("the value a form showed (p_expected_previous)", () => {
  it("round-trips a rule and «keine Vorgabe»", () => {
    const rule = { required_total: 4, required_grade: "nurse_hf_fh", required_grade_count: 1 };
    expect(shownRuleValue(rule)).toBe("4.nurse_hf_fh.1");
    expect(parseShownRule(shownRuleValue(rule))).toEqual({ ok: true, value: rule });
    expect(shownRuleValue({ required_total: 2, required_grade: null, required_grade_count: 0 })).toBe("2.-.0");
    expect(parseShownRule("2.-.0")).toEqual({ ok: true, value: { required_total: 2, required_grade: null, required_grade_count: 0 } });
    expect(shownRuleValue(null)).toBe("none");
    expect(shownRuleValue({ required_total: null, required_grade: null, required_grade_count: 0 })).toBe("none");
    expect(parseShownRule("none")).toEqual({ ok: true, value: null });
  });
  it("anything else is refused (never a guessed previous value)", () => {
    for (const bad of [null, "", "4", "4.hf.1", "51.-.0", "-1.-.0", "4.nurse_hf_fh", "4.nurse_hf_fh.1.2", "x.-.0"]) {
      expect(parseShownRule(bad)).toEqual({ ok: false });
    }
  });
});

describe("the «bisher → neu» request of the plain form", () => {
  it("round-trips station, shift and values; both codes", () => {
    const r = { station: ST, shift: SH, total: 2, grade: "nurse_hf_fh", count: 1 };
    for (const code of ["rule_would_lower", "rule_lower_stale"] as const) {
      const url = withRuleLowerRequest("/heim?ansicht=einstellungen", r, code);
      expect(parseRuleLowerRequest(query(url))).toEqual(r);
    }
  });
  it("another message, a bad id or value: no box", () => {
    const url = withRuleLowerRequest("/heim", { station: ST, shift: SH, total: 2, grade: null, count: 0 }, "rule_would_lower");
    expect(parseRuleLowerRequest(query(url.replace("rule_would_lower", "rule_saved")))).toBeNull();
    expect(parseRuleLowerRequest(query(url.replace(ST, "nope")))).toBeNull();
    expect(parseRuleLowerRequest(query(url.replace("2.-.0", "99.-.0")))).toBeNull();
  });
  it("the note box is shown again after stale", () => {
    const r = { note: NOTE, station: ST, shift: SH, total: 2, grade: null, count: 0 };
    expect(parseLowerRequest(query(withLowerRequest("/heim", r, "note_lower_stale")))).toEqual(r);
  });
});

describe("texts: nothing written, and what to do next", () => {
  it("would_lower and stale of the plain form, and the lowered save", () => {
    expect(messageText("rule_would_lower")).toEqual({ kind: "error", text: expect.stringContaining("Nichts wurde gespeichert") });
    expect(messageText("rule_lower_stale")?.text).toContain("inzwischen geändert");
    expect(messageText("note_lower_stale")?.text).toContain("Nichts wurde bestätigt");
    expect(messageText("rule_lowered")).toEqual({ kind: "ok", text: expect.stringContaining("gesenkt") });
  });
});
