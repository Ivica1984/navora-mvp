// HD-3b acceptance «Gleicher Vorschlag» (brief docs/agents/briefs/HD-3b.md): the page never runs the optimizer while it
// renders. The week proposal is computed only by the POST action (`proposePlan`) and read back from the database; the
// month keeps the HD-3a render path (greedy, `timedDraft`) until HD-3b-F-MONAT. A source guard: it fails when /heim
// imports the optimizer or calls a solver inside the stored proposal view.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
const page = readFileSync(join(ROOT, "src", "app", "(protected)", "heim", "page.tsx"), "utf8");
const body = (name: string) => {
  const start = page.indexOf(`async function ${name}(`);
  expect(start, name).toBeGreaterThan(-1);
  const next = page.indexOf("\nfunction ", start + 1);
  const nextAsync = page.indexOf("\nasync function ", start + 1);
  const end = Math.min(...[next, nextAsync].filter((i) => i > 0));
  return page.slice(start, end);
};

describe("HD-3b: no solver while /heim renders the week proposal", () => {
  it("the page imports neither the optimizer, the repair pass nor proposeDraft", () => {
    expect(page).not.toMatch(/from "@\/features\/home-plan\/(optimize|repair|propose)"/);
    expect(page).not.toMatch(/\b(optimizeDraft|repairDraft|proposeDraft|computeProposal)\b/);
  });
  it("the stored proposal view calls no solver (only describeDraft and the read-back)", () => {
    const view = body("StoredProposalView");
    expect(view).not.toMatch(/\btimedDraft\(/);
    expect(view).toContain("getDraftProposal(");
    expect(view).toContain("describeStored(");
    // buildDraft only for its fail-closed first check (no weekly target), never for the rows.
    expect(view).toMatch(/fullTimeMinutesPerWeek === null \? buildDraft\(input\) : null/);
  });
  it("the week proposal is computed only in the POST action", () => {
    const commands = readFileSync(join(ROOT, "src", "features", "home-plan", "commands.ts"), "utf8");
    expect(commands).toMatch(/export async function proposePlan\(form: FormData\)[\s\S]*computeProposal\(input\)/);
  });
});
