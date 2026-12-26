// HD-3b (brief docs/agents/briefs/HD-3b.md scope (1), (2), (4), (9)): the pure parts of the stored proposal screen.
// Synthetic data only; fixed rules plus mathematical optimization; no AI.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDraft, describeDraft, verifyDraft, type DraftRow } from "@/features/home-plan/draft";
import {
  CLASS_HELD_TEXT, computeProposal, diffCounts, editedRows, handChangeText, handChoices, openPlaces, parseStoredProposal, recordArgs,
} from "@/features/home-plan/proposal";
import type { BenchHome } from "../bench/planner/generate";

const FIX = join(__dirname, "..", "bench", "planner", "fixtures");
const home = (key: string) => JSON.parse(readFileSync(join(FIX, `${key}.json`), "utf8")) as BenchHome;
const ID = "00000000-0000-4000-b3b0-000000000001";
const ST = "00000000-0000-4000-b3b0-000000000002";
const TY = "00000000-0000-4000-b3b0-000000000003";
const P1 = "00000000-0000-4000-b3b0-000000000011";
const P2 = "00000000-0000-4000-b3b0-000000000012";
const row = (staff: string, date = "2026-12-07"): DraftRow => ({ date, station_id: ST, shift_type_id: TY, staff_id: staff });

describe("computeProposal and recordArgs", () => {
  it("home-08-dst: the proposal is the guarded one, deterministic, and its record carries counts and four-key rows only", { timeout: 60_000 }, () => {
    const i = home("home-08-dst").input;
    const a = computeProposal(i);
    const b = computeProposal(i);
    if (a.result !== "ok" || b.result !== "ok") throw new Error("no proposal");
    expect(a.outcome.rows).toEqual(b.outcome.rows);
    const args = recordArgs(ID, ID, i, a.outcome, a.ms);
    expect(Object.keys(args).sort()).toEqual(
      ["p_class_held", "p_class_missing", "p_compute_ms", "p_from", "p_institution_id", "p_proposal_id", "p_reason", "p_rows", "p_solver", "p_to"]);
    for (const r of args.p_rows) expect(Object.keys(r).sort()).toEqual(["date", "shift_type_id", "staff_id", "station_id"]);
    for (const v of Object.values(args.p_class_missing)) expect(Number.isInteger(v)).toBe(true);
    // AUT-270: no name of a person anywhere in what is recorded.
    const text = JSON.stringify(args);
    for (const p of i.staff) expect(text).not.toContain(p.display_name);
  });
  it("no weekly target: no proposal (fail closed)", () => {
    const i = home("home-08-dst").input;
    expect(computeProposal({ ...i, limits: { ...i.limits, fullTimeMinutesPerWeek: null } })).toEqual({ result: "pensum_reference_missing" });
  });
});

describe("parseStoredProposal (fail closed)", () => {
  const ok = {
    result: "ok", proposal_id: ID, from: "2026-12-07", to: "2026-12-13", solver: "optimizer", reason: "improved",
    class_held: true, class_missing: { early: 1 }, applied: false, diff: null, compute_ms: 120, newer_proposal_id: null,
    rows: [row(P1)],
  };
  it("reads a valid proposal", () => {
    expect(parseStoredProposal(ok)).toEqual({
      id: ID, from: "2026-12-07", to: "2026-12-13", solver: "optimizer", reason: "improved", class_held: true, applied: false, diff: null,
      compute_ms: 120, newer_proposal_id: null, created_at: null, newer_from: null, rows: [row(P1)],
    });
  });
  it("reads the id of a newer proposal of the same week (review 7267669143 (3))", () => {
    expect(parseStoredProposal({ ...ok, newer_proposal_id: P2 })?.newer_proposal_id).toBe(P2);
  });
  for (const [label, bad] of [
    ["not found", { result: "not_found" }],
    ["unknown solver", { ...ok, solver: "model" }],
    ["unknown reason", { ...ok, reason: "weil" }],
    ["row with a fifth key", { ...ok, rows: [{ ...row(P1), note: "x" }] }],
    ["malformed id", { ...ok, rows: [row("nope")] }],
    ["no compute time", { ...ok, compute_ms: null }],
    ["no newer-proposal field (database without the review fix)", Object.fromEntries(Object.entries(ok).filter(([k]) => k !== "newer_proposal_id"))],
    ["malformed newer-proposal id", { ...ok, newer_proposal_id: "neuer" }],
  ] as const) {
    it(`refuses ${label}`, () => expect(parseStoredProposal(bad)).toBeNull());
  }
  it("rows of a fifth key are never passed on (four keys only)", () => {
    const p = parseStoredProposal({ ...ok, rows: [{ ...row(P1) }] });
    expect(Object.keys(p!.rows[0]).sort()).toEqual(["date", "shift_type_id", "staff_id", "station_id"]);
  });
});

describe("editedRows (rows from the STORED proposal, never from the form)", () => {
  const stored = [row(P1), row(P2, "2026-12-08")];
  const form = (v: Record<string, string>) => (k: string) => (k in v ? v[k] : null);
  it("no field: every row kept", () => expect(editedRows(stored, form({}))).toEqual({ ok: true, rows: stored }));
  it("changed and removed", () => {
    expect(editedRows(stored, form({ r0: P2, r1: "" }))).toEqual({ ok: true, rows: [row(P2)] });
  });
  it("an open place filled by hand", () => {
    const r = editedRows(stored, form({ pc0: `2026-12-09|${ST}|${TY}`, p0: P1 }));
    expect(r).toEqual({ ok: true, rows: [...stored, row(P1, "2026-12-09")] });
  });
  it("an open place left open adds nothing", () => {
    expect(editedRows(stored, form({ pc0: `2026-12-09|${ST}|${TY}`, p0: "" }))).toEqual({ ok: true, rows: stored });
  });
  it("a malformed person id is refused", () => expect(editedRows(stored, form({ r0: "x" }))).toEqual({ ok: false, error: "input_not_valid" }));
  it("a malformed cell is refused", () => {
    expect(editedRows(stored, form({ pc0: "2026-12-09|x|y", p0: P1 }))).toEqual({ ok: false, error: "input_not_valid" });
  });
  it("the same person twice in one shift is refused before the database", () => {
    expect(editedRows(stored, form({ pc0: `2026-12-07|${ST}|${TY}`, p0: P1 }))).toEqual({ ok: false, error: "duplicate_row" });
  });
  it("everything removed: nothing to apply", () => {
    expect(editedRows(stored, form({ r0: "", r1: "" }))).toEqual({ ok: false, error: "nothing_to_apply" });
  });
});

describe("handChoices (convenience; the database decides)", () => {
  it("home-08-dst: every offered person passes the rule source in that cell", { timeout: 60_000 }, () => {
    const i = home("home-08-dst").input;
    const g = buildDraft(i);
    if (g.result !== "ok") throw new Error(g.result);
    const rows = g.rows.filter((r) => r.date <= `${i.from.slice(0, 8)}${String(Number(i.from.slice(8)) + 6).padStart(2, "0")}`);
    const d = describeDraft(i, rows);
    if (d.result !== "ok") throw new Error(d.result);
    const places = openPlaces(d.gaps);
    const c = handChoices(i, rows, places);
    rows.forEach((r, k) => {
      expect(c.rows[k][0]).toBe(r.staff_id);
      for (const id of c.rows[k].slice(1)) {
        const changed = rows.map((x, j) => (j === k ? { ...x, staff_id: id } : x));
        expect(verifyDraft(i, changed), `row ${k} -> ${id}`).toEqual([]);
      }
    });
    for (const p of places) {
      for (const id of c.places.get(p.key) ?? []) {
        const added = [...rows, { date: p.date, station_id: p.station_id, shift_type_id: p.shift_type_id, staff_id: id }];
        expect(verifyDraft(i, added), `${p.key} + ${id}`).toEqual([]);
      }
    }
  });
});

describe("texts (counts only)", () => {
  it("diffCounts refuses a malformed answer", () => {
    expect(diffCounts({ kept: 1 })).toBeNull();
    expect(diffCounts({ kept: 1, changed: -1, removed: 0, added: 0, refused_unchanged: 0, refused_hand: 0 })).toBeNull();
  });
  it("one change by hand", () => {
    expect(handChangeText({ kept: 4, changed: 1, removed: 0, added: 0, refused_unchanged: 0, refused_hand: 0 })).toBe("1 Zeile von Hand geändert.");
  });
  it("refusals are named apart from hand changes", () => {
    expect(handChangeText({ kept: 4, changed: 0, removed: 1, added: 2, refused_unchanged: 1, refused_hand: 1 }))
      .toBe("3 Zeilen von Hand geändert. 2 Zeilen vom System abgelehnt (bleiben offen).");
  });
  it("a stale proposal taken over unchanged: the refused row is no hand change (review 7267669143 (1), pgTAP 193 §7b)", () => {
    // HD-3b-F1 UXR-342: one refused row «bleibt offen» (`cra` confirms the word «offen» in the gate).
    expect(handChangeText({ kept: 2, changed: 0, removed: 0, added: 0, refused_unchanged: 1, refused_hand: 0 }))
      .toBe("Keine Zeile von Hand geändert. 1 Zeile vom System abgelehnt (bleibt offen).");
  });
  it("the class guard line carries no clinical label and no weight", () => {
    expect(CLASS_HELD_TEXT).not.toMatch(/HF-kritisch|kritisch|Gewicht|gefährlich|Risiko/i);
  });
});

describe("URL helpers and log code (no person, no row in the URL)", async () => {
  const { parseHandChanges, parseProposalId, withHandChanges, withProposal, withoutProposal } = await import("@/features/home-plan/rules");
  const { proposedCode } = await import("@/features/home-plan/proposal");
  it("withProposal carries only the id and the week", () => {
    expect(withProposal("/heim?datum=2026-12-01&meldung=x", "2026-12-07", ID)).toBe(`/heim?datum=2026-12-07&ansicht=vorschlag&bereich=woche&vorschlag=${ID}`);
    expect(withProposal("/heim", "2026-12-07", "nope")).toBe("/heim?ansicht=vorschlag&bereich=woche&datum=2026-12-07");
  });
  it("withoutProposal returns to the week plan", () => {
    expect(withoutProposal(`/heim?ansicht=vorschlag&bereich=woche&datum=2026-12-07&vorschlag=${ID}`)).toBe("/heim?ansicht=woche&datum=2026-12-07");
  });
  it("parseProposalId refuses anything but a uuid", () => {
    expect(parseProposalId(ID)).toBe(ID);
    expect(parseProposalId("x")).toBeNull();
    expect(parseProposalId(undefined)).toBeNull();
  });
  it("hand counts round-trip as whole numbers only", () => {
    const d = { kept: 4, changed: 1, removed: 0, added: 2, refused_unchanged: 0, refused_hand: 1 };
    const url = withHandChanges("/heim", d);
    expect(url).toBe("/heim?hand=4.1.0.2.0.1");
    expect(parseHandChanges("4.1.0.2.0.1")).toEqual(d);
    expect(parseHandChanges("4.1.0")).toBeNull();
    expect(parseHandChanges("a.b.c.d.e.f")).toBeNull();
  });
  it("the log code names solver, reason and the guard only", () => {
    expect(proposedCode({ solver: "optimizer", reason: "improved", class_held: true })).toBe("optimizer:improved:held");
    expect(proposedCode({ solver: "greedy", reason: "class_worse", class_held: false })).toBe("greedy:class_worse");
  });
});
