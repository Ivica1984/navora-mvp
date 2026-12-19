import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// SMK-P23-REOPEN (eng proposal on #2494, 2026-12-12 03:05 CET; placed by po 2026-12-12 13:39 in *Active now*).
// Reproduction: daily staging-smoke 48912131222 on f4fc0a69 (job 150429987918). Path 23, assessment visit, time
// correction «Losgefahren»: the row guard (`correction-committed`) went to «Seite neu laden» after 12191 ms, the smoke
// pressed it once (full page load), and the next assertion `expect(row).toContainText("korrigiert")` found no element:
// the time line is a <details> that renders closed on a fresh load (field-client.tsx `Timeline`, `open` default false),
// so its rows are not in the accessibility tree. The loop re-opened it only at the start of the *next* event.
// Side finding: `expect(row.getByLabel("Richtige Uhrzeit")).toHaveCount(0)` passed vacuously on the hidden row.
//
// The defect is in the Playwright call order of the spec, so these cases read the spec source (as smk-p23.test.ts
// does): (1) after a correction's guard wait returns `reloaded`, the time line is opened again before the event's
// assertions; (2) the saved-check is non-vacuous: the row must be visible before «Richtige Uhrzeit» is counted as 0.
// Both correction sites (path23Visit, used by paths 23–26, and path 3) go through one helper.
// On the base (recovery/main 213b83b6) this file is red: the helpers do not exist and neither site re-opens the line.

const spec = readFileSync(join(__dirname, "../staging-smoke/founder-click-paths.spec.ts"), "utf8");
const field = readFileSync(join(__dirname, "../../src/app/(protected)/field/field-client.tsx"), "utf8");

/** The source of one top-level function of the spec, from its `async function <name>(` to the next top-level `}`. */
function fnSource(name: string): string {
  const start = spec.indexOf(`async function ${name}(`);
  expect(start, `${name} exists in the spec`).toBeGreaterThanOrEqual(0);
  const end = spec.indexOf("\n}\n", start);
  return spec.slice(start, end + 2);
}

/** The correction loop of one site: from the event loop header to the page reload that follows it. */
function correctionLoop(src: string, header: string): string {
  const start = src.indexOf(header);
  expect(start, `correction loop «${header}» exists`).toBeGreaterThanOrEqual(0);
  // SMK-NAV-ROUTE-ERROR: the reload goes through `reloadChecked` (reload plus the route-error check), same place.
  const end = src.indexOf("await reloadChecked(page);", start);
  expect(end, "the loop is followed by the page reload before the report").toBeGreaterThan(start);
  return src.slice(start, end);
}

const PATH3_LOOP = 'for (const [event, back] of [["Losgefahren", 14], ["Gestartet", 12], ["Abgeschlossen", 2]] as const) {';
const PATH23_LOOP = "for (const [event, minutes] of steps) {";

describe("SMK-P23-REOPEN fact: the time line is closed after a fresh load", () => {
  it("Timeline renders a <details> whose open attribute defaults to closed", () => {
    expect(field).toMatch(/function Timeline\([^)]*open = false/);
    expect(field).toContain("<details open={open || undefined}");
    expect(field).toContain('aria-label="Zeitverlauf"');
  });
});

describe("SMK-P23-REOPEN (1): after a guard reload the time line is opened again before the event's assertions", () => {
  it("openTimeline opens the line only when it is not visible (no toggle-close on an open line, no write)", () => {
    const open = fnSource("openTimeline");
    const check = open.indexOf("isVisible()");
    const click = open.indexOf('getByText("Zeiten ansehen und korrigieren").click()');
    expect(check).toBeGreaterThanOrEqual(0);
    expect(click).toBeGreaterThan(check);
    expect(open, "then the line must really be visible").toContain("toBeVisible()");
    expect(open).not.toMatch(/tapWriteAndSettle|clickAndSettle/);
  });

  it("correctionSaved re-opens the line when the guard outcome is `reloaded`, before any assertion on the row", () => {
    const saved = fnSource("correctionSaved");
    const reloaded = saved.indexOf('outcome.kind === "reloaded"');
    const reopen = saved.indexOf("openTimeline(", reloaded);
    const firstExpect = saved.indexOf("expect(");
    expect(reloaded).toBeGreaterThanOrEqual(0);
    expect(reopen).toBeGreaterThan(reloaded);
    expect(firstExpect).toBeGreaterThan(reopen);
  });

  for (const [site, header, src] of [
    ["path23Visit (paths 23–26)", PATH23_LOOP, () => fnSource("path23Visit")],
    ["path 3", PATH3_LOOP, () => spec],
  ] as const) {
    it(`${site}: the correction's guard outcome goes into correctionSaved; no bare row assertion is left after the guard`, () => {
      const loop = correctionLoop(src(), header);
      const guard = loop.indexOf("guardedStored(");
      expect(guard).toBeGreaterThanOrEqual(0);
      expect(loop.slice(0, guard), "the guard outcome is kept").toMatch(/const \w+ = await $/);
      const after = loop.slice(guard);
      expect(after).toContain("await correctionSaved(");
      expect(after.slice(after.indexOf("await correctionSaved(")), "no assertion on the row outside the helper").not.toContain("expect(");
      expect(loop, "the loop head still opens the line through the same helper").toContain("await openTimeline(");
    });
  }
});

describe("SMK-P23-REOPEN (2): the saved-check is non-vacuous", () => {
  it("the row is asserted visible before «Richtige Uhrzeit» is counted 0, and «korrigiert» is asserted after", () => {
    const saved = fnSource("correctionSaved");
    const visible = saved.indexOf("toBeVisible()");
    const zero = saved.indexOf('getByLabel("Richtige Uhrzeit")');
    const corrected = saved.indexOf('toContainText("korrigiert")');
    expect(visible).toBeGreaterThanOrEqual(0);
    expect(zero).toBeGreaterThan(visible);
    expect(saved.slice(zero, zero + 80)).toContain("toHaveCount(0)");
    expect(corrected).toBeGreaterThan(zero);
  });
});
