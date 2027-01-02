import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatDayLabel } from "@/features/field/rules";
import {
  FLOW_LEFTOVER_MAX,
  dayPlanReasonLine,
  flowDays,
  flowFreeDay,
  flowLeftovers,
  ownCaseCleanUp,
  path23Leftovers,
  path23Names,
  path24Names,
  path25Names,
  path26Names,
  PATH25_SLOT,
  PATH26_SLOT,
  residueCounts,
  residueNotCleaned,
  slotOpenVisits,
  type OwnCases,
  type TeamCaseCard,
} from "../staging-smoke/target";

// SMK-RESIDUE-2526 (`po` 2026-12-23 20:39, brief docs/agents/briefs/SMK-RESIDUE-2526.md). Red probe #2951 at 9a4beb1e
// (the five cases named «was red» below), then the fix. Proposal by `eng` on #2949 (15:09 review note, 2026-12-23):
// paths 25 and 26 leave their open case and its planned visit behind when they abort; the next run plans its visit
// into the same slot on the same day, the day proposal refuses with `not_found_reason = overlap` (the double-booking
// rule working), and the path fails again. Read on navora-staging 15:10 to 15:12 (read only): on 2026-12-25, 14:00 four
// and 13:00 three open visits of earlier runs. Test code only; no `src/`, no `supabase/`.
const root = join(__dirname, "..", "..");
const spec = readFileSync(join(root, "tests/staging-smoke/founder-click-paths.spec.ts"), "utf8");
const bodyOf = (path: number) => {
  const start = spec.indexOf(`test("path ${path}:`);
  return spec.slice(start, spec.indexOf("\n});\n", start));
};
const p25 = bodyOf(25);
const p26 = bodyOf(26);

const NOW = Date.UTC(2026, 11, 23, 10, 0); // 11:00 Zurich
const TODAY = formatDayLabel("2026-12-23");
const LATER = formatDayLabel("2026-12-25");

describe("SMK-RESIDUE-2526 (a): an aborted path 25 or 26 leaves its case open and nothing closes it", () => {
  it("documents the cause (green): path 23's clean-up leaves the cases of paths 25 and 26 untouched by design", () => {
    const own = path23Names(1950, 1, NOW);
    const residue: TeamCaseCard[] = [
      { name: `Fall Test ${path25Names(1940, 1, NOW).last}`, visits: [`${LATER} ${PATH25_SLOT.from}–${PATH25_SLOT.to} · Geplant`] },
      { name: `Fall Test ${path26Names(1940, 1, NOW).last}`, visits: [`${LATER} ${PATH26_SLOT.from}–${PATH26_SLOT.to} · Geplant`] },
    ];
    expect(path23Leftovers(residue, own, TODAY)).toEqual({ close: [], found: 0, foundToday: 0 });
  });

  it("(was red) path 25 closes leftover «Wochenvorschlag» cases of earlier runs before it plans", () => {
    expect(p25, "path 25 has no clean-up of its own earlier cases").toMatch(/\[smoke-residue\] path 25: .*case/);
  });

  it("(was red) path 26 closes leftover «Abwesenheitsvorschlag» cases of earlier runs, not only the absences", () => {
    expect(p26, "path 26 withdraws earlier absences but leaves their cases and visits open").toMatch(/\[smoke-residue\] path 26: .*case/);
  });
});

describe("SMK-RESIDUE-2526 (b): the day choice ignores visits already planned in the path's slot", () => {
  it("(was red) path 25 does not plan into a fixed day +2 without looking at the slot", () => {
    expect(p25, "path 25 always plans on day +2, whatever already lies at 13:00").not.toContain("const planDay = zurichDay(Date.now(), 2);");
  });

  it("(was red) path 26 skips a day with an open team visit in its slot, not only a day with a take of the nurse", () => {
    const choice = p26.slice(p26.indexOf("for (const candidate of path26Days("), p26.indexOf("if (day === null)"));
    expect(choice, "the loop checks only TAKE_HEADING").toMatch(/PATH26_SLOT|slot\.from/);
  });
});

describe("SMK-RESIDUE-2526 (c): a refusal says why before the assertion (AUT-438)", () => {
  it("(was red) paths 25 and 26 print the day plan's reason line before they assert «one proposed line»", () => {
    expect(p25, "path 25 prints no day-plan-reason").toMatch(/console\.log\([^)]*day-plan-reason|dayPlanReason/);
    expect(p26, "path 26 prints no day-plan-reason").toMatch(/console\.log\([^)]*day-plan-reason|dayPlanReason/);
  });
});

// ── The helpers behind (a) to (c) and R1 to R3 ─────────────────────────────────────────────────────────────────────────
const OWN25 = path25Names(1950, 1, NOW);
const OWN26 = path26Names(1950, 1, NOW);
const card = (last: string, ...visits: string[]): TeamCaseCard => ({ name: `Fall Test ${last}`, visits });
const at = (day: string, from: string, to: string, status = "Geplant") => `${formatDayLabel(day)} ${from}–${to} · ${status}`;

describe("SMK-RESIDUE-2526 (a): which cases paths 25 and 26 close", () => {
  it("closes the path's own cases of earlier runs, oldest first, and nothing else", () => {
    const cards = [
      card(path25Names(1949, 1, NOW).last, at("2026-12-25", "13:00", "13:30")),
      card(path25Names(1940, 2, NOW).last),
      card(path26Names(1940, 1, NOW).last, at("2026-12-25", "14:00", "14:30")), // path 26's: not path 25's to close
      card(path23Names(1940, 1, NOW).last), card(path24Names(1940, 1, NOW).last), // other paths
      card(path25Names(1951, 1, NOW).last), // a later run: untouched
      card(OWN25.last), // its own case: untouched
      { name: `Abgeschlossen Test ${path25Names(1930, 1, NOW).last}`, visits: [] }, { name: "Fall Anna Muster", visits: [] },
    ];
    expect(flowLeftovers(25, cards, OWN25)).toEqual({
      close: [{ client: `Test ${path25Names(1940, 2, NOW).last}`, run: 1940 }, { client: `Test ${path25Names(1949, 1, NOW).last}`, run: 1949 }],
      found: 2,
    });
    expect(flowLeftovers(26, cards, OWN26)).toEqual({ close: [{ client: `Test ${path26Names(1940, 1, NOW).last}`, run: 1940 }], found: 1 });
  });

  it("closes at most FLOW_LEFTOVER_MAX per run and counts the rest as found", () => {
    const cards = Array.from({ length: FLOW_LEFTOVER_MAX + 3 }, (_, k) => card(path25Names(1900 + k, 1, NOW).last));
    const pick = flowLeftovers(25, cards, OWN25);
    expect(pick.close).toHaveLength(FLOW_LEFTOVER_MAX);
    expect(pick.close[0].run).toBe(1900);
    expect(pick.found).toBe(FLOW_LEFTOVER_MAX + 3);
  });

  it("closes nothing without a readable key of its own (outside a workflow run)", () => {
    expect(flowLeftovers(25, [card(path25Names(1940, 1, NOW).last)], path25Names(0, 1, NOW))).toEqual({ close: [], found: 0 });
  });
});

describe("SMK-RESIDUE-2526 (b) and R3: the day is free in the slot, or the path fails named", () => {
  const days = flowDays(NOW);

  it("offers days 2 to 7 ahead, as path 26 does", () => {
    expect(days).toEqual(["2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30"]);
  });

  it("counts only open visits that overlap the slot on that day", () => {
    const cards = [card("x",
      at("2026-12-25", "13:00", "13:30"), at("2026-12-25", "12:45", "13:15"), // overlap
      at("2026-12-25", "13:30", "14:00"), at("2026-12-25", "12:30", "13:00"), // touch only
      at("2026-12-25", "13:00", "13:30", "Abgesagt"), at("2026-12-25", "13:00", "13:30", "Abgeschlossen"), // final
      at("2026-12-26", "13:00", "13:30"), // another day
    )];
    expect(slotOpenVisits(cards, formatDayLabel("2026-12-25"), PATH25_SLOT)).toBe(2);
  });

  it("passes over busy days, names each one, and chooses the first free day", () => {
    const cards = [card("x", at("2026-12-25", "13:00", "13:30"), at("2026-12-25", "13:00", "13:30"), at("2026-12-26", "13:10", "13:20"))];
    expect(flowFreeDay(cards, days, PATH25_SLOT)).toEqual({ day: "2026-12-27", passed: [{ day: "2026-12-25", open: 2 }, { day: "2026-12-26", open: 1 }] });
    expect(flowFreeDay([], days, PATH25_SLOT)).toEqual({ day: "2026-12-25", passed: [] });
  });

  it("R3: no free day gives null and «residue not cleaned» with counts, never a later day", () => {
    const cards = [card("x", ...days.map((d) => at(d, "14:00", "14:30")))];
    const free = flowFreeDay(cards, days, PATH26_SLOT);
    expect(free.day).toBeNull();
    expect(free.passed).toHaveLength(6);
    const message = residueNotCleaned(26, PATH26_SLOT, free.passed);
    expect(message).toContain("residue not cleaned");
    expect(message).toContain("2026-12-30: 1");
    expect(message).not.toMatch(/Test |Wochenvorschlag|Abwesenheitsvorschlag/);
  });

  it("R3: both paths throw it when no day is left (source check)", () => {
    expect(p25).toContain("if (free.day === null) throw new Error(residueNotCleaned(25, slot, free.passed));");
    expect(p26).toContain("residueNotCleaned(26, slot, passed)");
  });
});

describe("SMK-RESIDUE-2526 (c) and R2: what is logged carries counts and fixed texts, never a name", () => {
  it("prints the reason and the slot's counts", () => {
    const line = dayPlanReasonLine(25, PATH25_SLOT, { reasons: ["kein Vorschlag: die passenden Mitglieder haben zu dieser Zeit schon einen Einsatz"], lines: 4, proposed: 1, noProposal: 3, overlaps: 2, openBefore: 0 });
    expect(line).toBe("[smoke-note] path 25: day-plan-reason «kein Vorschlag: die passenden Mitglieder haben zu dieser Zeit schon einen Einsatz»; slot 13:00–13:30: 4 line(s), 1 proposed, 3 «kein Vorschlag», 2 overlap note(s); open team visits in the slot before planning: 0");
    expect(dayPlanReasonLine(26, PATH26_SLOT, { reasons: [], lines: 0, proposed: 0, noProposal: 0, overlaps: 0, openBefore: 1 })).toContain("(no line of this run in the slot)");
  });

  it("R2: the count line has numbers only", () => {
    expect(residueCounts({ closed: 2, found: 3, ms: 4100 })).toBe("2 of 3 closed in 4100 ms, 1 left");
  });

  it("R2: the reason log reads no member name (only reason texts and counts)", () => {
    const helper = spec.slice(spec.indexOf("async function dayPlanReasonLog("), spec.indexOf("\n}\n", spec.indexOf("async function dayPlanReasonLog(")));
    expect(helper).not.toMatch(/day-plan-member|member_name|day-plan-overlap"\)\.allTextContents/);
    expect(helper).toContain('getByTestId("day-plan-reason")');
  });
});

describe("SMK-RESIDUE-2526 R1: the path's own case is closed after a failed assertion or a time-out", () => {
  it("closes the recorded case once, after the body threw, and logs a count", async () => {
    const own: OwnCases = new Map();
    const closed: string[] = [];
    const body = async () => {
      own.set(25, "Test Wochenvorschlagbjfb");
      throw new Error("path 25: the visit has one proposed line");
    };
    await expect(body()).rejects.toThrow("one proposed line");
    const line = await ownCaseCleanUp(25, own, async (client) => { closed.push(client); return true; });
    expect(closed).toEqual(["Test Wochenvorschlagbjfb"]);
    expect(line).toMatch(/^\[smoke-residue\] path 25: own clean-up: 1 case\(s\) closed in \d+ ms$/);
    expect(line).not.toContain("Wochenvorschlag");
    expect(own.has(25)).toBe(false);
    expect(await ownCaseCleanUp(25, own, async () => { throw new Error("must not be called"); })).toBe("[smoke-residue] path 25: own clean-up: 0 case(s) to close");
  });

  it("never throws: a failed clean-up is logged and left to the next run's (a)", async () => {
    const own: OwnCases = new Map([[26, "Test Abwesenheitsvorschlagbjfb"]]);
    const line = await ownCaseCleanUp(26, own, async () => { throw new Error("Timeout 20000ms exceeded.\nCall log: …"); });
    expect(line).toMatch(/^\[smoke-residue\] path 26: own clean-up FAILED after \d+ ms: Timeout 20000ms exceeded\.; the next run's clean-up closes it$/);
    expect(line).not.toContain("Abwesenheitsvorschlag");
  });

  it("the path records its case after it opened it and clears it only after its own closing landed", () => {
    for (const [body, n] of [[p25, 25], [p26, 26]] as const) {
      const set = body.indexOf(`ownCases.set(${n}, client)`);
      const cleared = body.indexOf(`ownCases.delete(${n})`);
      expect(set, `path ${n} records its case`).toBeGreaterThan(body.indexOf("the referral became a case"));
      expect(cleared, `path ${n} clears it after its closing`).toBeGreaterThan(body.indexOf("the case left her active list"));
    }
  });

  it("an afterEach step (it runs also after a time-out) closes what is still recorded, in a context of its own", () => {
    const hook = spec.slice(spec.indexOf("test.afterEach(async ({ browser }, info)"));
    expect(hook).toMatch(/^test\.afterEach\(async \(\{ browser \}, info\) => \{\n  const match = \/\^path \(25\|26\):\//);
    expect(hook.slice(0, hook.indexOf("\n});\n"))).toContain("browser.newContext(");
    expect(hook.slice(0, hook.indexOf("\n});\n"))).toContain("ownCaseCleanUp(path, ownCases,");
  });
});

describe("SMK-RESIDUE-2526 R4: no assertion of paths 25 and 26 is weakened", () => {
  it("keeps «a colleague is named» and «one proposed line» in both paths", () => {
    expect(p25).toContain('await expect(line, "path 25: the visit has one proposed line").toHaveCount(1);');
    expect(p25).toContain('"path 25: someone is proposed (not «kein Vorschlag»)"');
    expect(p26).toContain('await expect(line, "path 26: the released visit has one proposed line").toHaveCount(1);');
    expect(p26).toContain('"path 26: a colleague is named (not «kein Vorschlag»)"');
  });
});
