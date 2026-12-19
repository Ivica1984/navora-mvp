import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formOpeningTags, topLevelAttributes, ungatedTeamPages, unsafeNativeForms } from "../../scripts/hydration-guard-check.mjs";
import { NOT_READY_DELAY_SECONDS } from "@/lib/ui/hydration-gate-text";

// TEAM-HYDRATE H2, H3 (brief `docs/agents/briefs/TEAM-HYDRATE.md`): the static check that keeps «no button left
// unexamined» true for later pull requests, and the one 8 s value of H1.
describe("hydration guard check (TEAM-HYDRATE)", () => {
  it("reads a multi-line opening tag with JSX expressions whole", () => {
    const src = `x\n<form\n  aria-label={\`a > b\`}\n  onSubmit={(e) => { e.preventDefault(); if (a > b) go(); }}\n  className="grid">\n<input/></form>`;
    const tags = formOpeningTags(src);
    expect(tags).toHaveLength(1);
    expect(tags[0].line).toBe(2);
    expect(tags[0].tag.endsWith('className="grid">')).toBe(true);
    expect([...topLevelAttributes(tags[0].tag)].sort()).toEqual(["aria-label", "className", "onSubmit"]);
  });

  it("does not take an attribute name from inside a handler body or a string", () => {
    const tag = `<form onSubmit={() => send({ action: "x", method: 1 })} title="action=y">`;
    const attrs = topLevelAttributes(tag);
    expect(attrs.has("action")).toBe(false);
    expect(attrs.has("method")).toBe(false);
  });

  it("is red for an onSubmit form without action or method (the /field observation leak of probe #2297)", () => {
    const content = `<form aria-label="Beobachtung" onSubmit={(e) => { e.preventDefault(); save(); }}><textarea name="content" /></form>`;
    const problems = unsafeNativeForms([{ name: "src/x.tsx", content }]);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("src/x.tsx:1");
  });

  it("is green with method=\"post\", with an action, and for a form without onSubmit", () => {
    const files = [
      { name: "a.tsx", content: `<form method="post" onSubmit={(e) => e.preventDefault()}>` },
      { name: "b.tsx", content: `<form action={save}>` },
      { name: "c.tsx", content: `<form className="grid">` },
    ];
    expect(unsafeNativeForms(files)).toEqual([]);
  });

  it("is red for a team-route page without HydrationGate, green with it or with a stated exemption", () => {
    expect(ungatedTeamPages([{ name: "p.tsx", content: "return <TeamClient />;" }])).toHaveLength(1);
    expect(ungatedTeamPages([{ name: "p.tsx", content: "return <HydrationGate><TeamClient /></HydrationGate>;" }])).toEqual([]);
    expect(ungatedTeamPages([{ name: "p.tsx", content: "// hydrate-exempt: read-only page, no form control\nreturn <p />;" }])).toEqual([]);
    expect(ungatedTeamPages([{ name: "p.tsx", content: "// hydrate-exempt:\nreturn <p />;" }]), "an exemption needs a reason").toHaveLength(1);
  });

  it("H1: the CSS delay of the «nicht bereit» line is the one 8 s value", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const rule = /\.not-ready-delayed\s*\{[^}]*animation:\s*not-ready-reveal\s+0s\s+linear\s+(\d+)s\s+forwards/.exec(css);
    expect(rule, "globals.css carries the .not-ready-delayed rule").not.toBeNull();
    expect(Number(rule![1])).toBe(NOT_READY_DELAY_SECONDS);
    expect(NOT_READY_DELAY_SECONDS).toBe(8);
  });
});
