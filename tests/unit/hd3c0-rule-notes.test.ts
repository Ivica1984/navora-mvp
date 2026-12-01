// HD-3c-0 (brief docs/agents/briefs/HD-3c-0.md; migration 0196; ADR-239): the note list is read and worded only; whether
// a note acts is the database's `effective`, and a malformed answer can only hide «wirksam», never invent it.
// The planner reads no note: buildDraft's input is built from the plan alone, so the same plan gives the same draft.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  NOTE_TEXT, confirmedText, drafts, lowerText, notMappable, noteScope, parseLowerRequest, parseRuleNotes, withLowerRequest,
} from "@/features/home-plan/rule-notes";
import { messageText } from "@/features/home-plan/rules";

const ST = "00000000-0000-4000-a000-0000000000a1";
const SH = "00000000-0000-4000-a000-0000000000b1";
const PX = "00000000-0000-4000-a000-0000000000c1";
const names = {
  stations: [{ id: ST, name: "Station Rhein" }],
  shift_types: [{ id: SH, code: "F", label: "Früh", starts_at: "07:00", ends_at: "15:30" }],
  staff: [{ id: PX, display_name: "Xenia Test", grade: "fage_efz", home_station_id: null, active: true }],
};
const rule = { station_id: ST, shift_type_id: SH, required_total: 2, required_grade: "nurse_hf_fh", required_grade_count: 1 };
const note = (o: Record<string, unknown>) => ({ id: "n1", body: "Am Wochenende zwei HF", status: "draft", station_id: null,
  shift_type_id: null, target: null, confirmed_values: null, current_rule: null, effective: false, ...o });

describe("HD-3c-0 parseRuleNotes", () => {
  it("refuses anything but an ok answer with a list (the page then says the read failed)", () => {
    expect(parseRuleNotes(null)).toBeNull();
    expect(parseRuleNotes({ result: "rejected" })).toBeNull();
    expect(parseRuleNotes({ result: "ok", notes: {} })).toBeNull();
    expect(parseRuleNotes({ result: "ok", notes: [] })).toEqual([]);
  });
  it("reads the three statuses and drops an unknown status", () => {
    const r = parseRuleNotes({ result: "ok", notes: [note({}), note({ id: "n2", status: "not_mappable" }), note({ id: "n3", status: "active" })] });
    expect(r?.map((n) => n.status)).toEqual(["draft", "not_mappable"]);
  });
  it("a draft or not_mappable note is never effective, even if the answer says so", () => {
    const r = parseRuleNotes({ result: "ok", notes: [note({ effective: true }), note({ id: "n2", status: "not_mappable", effective: true })] });
    expect(r?.every((n) => n.effective === false)).toBe(true);
  });
  it("a confirmed note without a well-formed snapshot is dropped, not shown as acting", () => {
    const r = parseRuleNotes({ result: "ok", notes: [
      note({ status: "confirmed", target: "staffing_rule", confirmed_values: { station_id: ST }, effective: true }),
      note({ id: "n2", status: "confirmed", target: "magic", confirmed_values: rule, effective: true }),
    ] });
    expect(r).toEqual([]);
  });
  it("effective must be literally true", () => {
    const r = parseRuleNotes({ result: "ok", notes: [note({ status: "confirmed", target: "staffing_rule", confirmed_values: rule, effective: "true" })] });
    expect(r?.[0].effective).toBe(false);
  });
});

describe("HD-3c-0 wording", () => {
  it("an effective staffing note names station, shift and the confirmed rule", () => {
    const [n] = parseRuleNotes({ result: "ok", notes: [note({ status: "confirmed", target: "staffing_rule", confirmed_values: rule, effective: true })] })!;
    // CGR-305 (a): the line says the rule applies on every day and that nothing else of the text acts.
    expect(confirmedText(names, n)).toEqual({ effective: true,
      text: "Wirksam als Mindestbesetzung an jedem Tag: Station Rhein · Früh: 2 Personen, davon mindestens 1 HF. Der Plan beachtet nur diese Werte, nichts anderes aus dem Text." });
  });
  it("a staffing note whose rule changed later is not shown as acting and names the current rule", () => {
    const [n] = parseRuleNotes({ result: "ok", notes: [note({ status: "confirmed", target: "staffing_rule", confirmed_values: rule,
      current_rule: { required_total: 3, required_grade: null, required_grade_count: 0 }, effective: false })] })!;
    const t = confirmedText(names, n);
    expect(t.effective).toBe(false);
    expect(t.text).toBe("Nicht mehr wie bestätigt wirksam (Station Rhein · Früh: bestätigt 2 Personen, davon mindestens 1 HF). Aktuell gilt: 3 Personen.");
  });
  it("a staffing note whose rule is gone says no rule acts", () => {
    const [n] = parseRuleNotes({ result: "ok", notes: [note({ status: "confirmed", target: "staffing_rule", confirmed_values: rule })] })!;
    expect(confirmedText(names, n).text).toMatch(/Aktuell gilt keine Vorgabe\.$/);
  });
  it("a wish note names person, weekday and kind; a wish never breaks a mandatory rule", () => {
    const [n] = parseRuleNotes({ result: "ok", notes: [note({ status: "confirmed", target: "staff_wish",
      confirmed_values: { staff_id: PX, weekday: 3, kind: "off", shift_type_id: null }, effective: true })] })!;
    expect(confirmedText(names, n).text).toBe("Wirksam als Wunsch: Xenia Test, Mittwoch: frei. Ein Wunsch ordnet nur, er bricht keine Pflichtregel.");
  });
  it("scope and lists", () => {
    const r = parseRuleNotes({ result: "ok", notes: [note({ station_id: ST, shift_type_id: SH }), note({ id: "n2", status: "not_mappable" })] })!;
    expect(noteScope(names, r[0])).toBe("Station Rhein · Früh");
    expect(noteScope(names, r[1])).toBeNull();
    expect(drafts(r).map((n) => n.id)).toEqual(["n1"]);
    expect(notMappable(r).map((n) => n.id)).toEqual(["n2"]);
  });
  it("the brief's fixed sentences", () => {
    expect(NOTE_TEXT.noAi).toBe("Keine KI. Formular selbst ausfüllen.");
    expect(NOTE_TEXT.notConsidered).toBe("Der Plan beachtet diese Punkte nicht.");
  });
  it("every note result code has a message; refusals are errors that say the note stays as it was", () => {
    for (const c of ["note_added", "note_already_added", "note_confirmed", "note_wish_confirmed", "note_already_confirmed", "note_marked", "note_already_marked", "note_deleted"]) {
      expect(messageText(c)?.kind, c).toBe("ok");
    }
    for (const c of ["note_text_not_valid", "note_key_missing", "note_rule_not_valid", "note_not_draft", "note_not_found",
      "station_not_found", "shift_type_not_found", "staff_not_found", "wishes_not_valid", "wish_duplicate", "wish_conflict"]) {
      expect(messageText(c)?.kind, c).toBe("error");
    }
    expect(messageText("note_rule_not_valid")?.text).toMatch(/die Notiz bleibt Entwurf/);
  });
});

describe("CGR-305: every day, and no silent lowering", () => {
  const req = { note: "00000000-0000-4000-a000-0000000000c1", station: ST, shift: SH, total: 2, grade: "nurse_hf_fh", count: 1 };
  const back = "/heim?ansicht=einstellungen&datum=2026-12-01";
  const fromUrl = (url: string) => {
    const q = new URLSearchParams(url.slice(url.indexOf("?") + 1));
    return (k: string) => q.get(k) ?? undefined;
  };
  it("(a) the form text says every day and that the plan ignores the rest of the text", () => {
    expect(NOTE_TEXT.everyDay).toMatch(/an jedem Tag/);
    expect(NOTE_TEXT.everyDay).toMatch(/nichts anderes aus dem Text/);
  });
  it("(b) the would_lower return path round-trips the entered values and nothing else", () => {
    const url = withLowerRequest(back, req);
    expect(url.startsWith("/heim?")).toBe(true);
    expect(url).not.toMatch(/Rhein|HF|Wochenende/);
    expect(parseLowerRequest(fromUrl(url))).toEqual(req);
    expect(parseLowerRequest(fromUrl(withLowerRequest(back, { ...req, grade: null, count: 0 })))).toEqual({ ...req, grade: null, count: 0 });
  });
  it("(b) a malformed or foreign request shows no box (fail closed)", () => {
    const good = new URLSearchParams(withLowerRequest(back, req).split("?")[1]);
    const variant = (k: string, v: string) => { const q = new URLSearchParams(good); q.set(k, v); return (x: string) => q.get(x) ?? undefined; };
    expect(parseLowerRequest(variant("meldung", "note_confirmed"))).toBeNull();
    expect(parseLowerRequest(variant("senken", "x"))).toBeNull();
    expect(parseLowerRequest(variant("senken_wert", "51.-.0"))).toBeNull();
    expect(parseLowerRequest(variant("senken_wert", "2.chief.1"))).toBeNull();
    expect(parseLowerRequest(variant("senken_wert", "2.nurse_hf_fh"))).toBeNull();
    expect(parseLowerRequest(() => undefined)).toBeNull();
  });
  it("(b) «bisher → neu» names the current rule and the new values", () => {
    expect(lowerText(names, req, { required_total: 4, required_grade: "nurse_hf_fh", required_grade_count: 1 }))
      .toBe("Station Rhein · Früh: bisher 4 Personen, davon mindestens 1 HF → neu 2 Personen, davon mindestens 1 HF.");
    expect(lowerText(names, { ...req, grade: null, count: 0 }, null)).toBe("Station Rhein · Früh: bisher keine Vorgabe → neu 2 Personen.");
  });
  it("(b) the two new codes: would_lower is an error that says nothing was confirmed; lowered is ok", () => {
    expect(messageText("note_would_lower")).toEqual({ kind: "error", text: expect.stringMatching(/^Nichts wurde bestätigt: .*an jedem Tag/) });
    expect(messageText("note_lowered")?.kind).toBe("ok");
    expect(messageText("note_confirmed")?.text).toMatch(/ab sofort an jedem Tag/);  // R3 (UXR-369)
  });
});

describe("HD-3c-0 planner isolation (source check)", () => {
  it("no planner, draft, verify or apply module imports the note module or names the note command", () => {
    for (const f of ["draft.ts", "draft-screen.ts", "propose.ts", "optimize.ts", "repair.ts", "score.ts", "robustness.ts", "proposal.ts", "split.ts"]) {
      const src = readFileSync(`src/features/home-plan/${f}`, "utf8");
      expect(src, f).not.toMatch(/rule-notes|institution_rule_notes|RuleNote/);
    }
  });
  it("the app sends nothing to an AI service from the note path", () => {
    for (const f of ["src/features/home-plan/rule-notes.ts", "src/app/(protected)/heim/rule-notes-view.tsx"]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/fetch\(|anthropic|openai|mistral|https?:\/\//i);
    }
  });
});
