import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMMITTED_RELOAD_AFTER_MS, COMMITTED_STALE_AFTER_MS, committedAdvance, committedAt, committedText } from "@/features/field/committed-guard";
import { TAKE_HEADING } from "@/features/field/heading";
import { TAKE_ENDED_STATUS } from "@/features/field/take-end";
import { cardAccessibleName } from "@/features/visits/overlap-rules";
import { getVisitStatusLabel } from "@/features/visits/types";
import { ASSESSMENT_MINUTES, CARE_MINUTES, LAST_SLOT_END_MINUTE, durchgangSlots } from "../e2e/support/durchgang-time";
import {
  DELEGATED_MINUTES,
  GUARD_LINE_TEST_IDS,
  PATH23_SPAN_MINUTES,
  awaitGuardedStored,
  path23BusyFromFieldCards,
  path23CareBusyFromFieldCards,
  path23DelegatedSlot,
  path23Slots,
  type FieldCardFacts,
  type GuardPhase,
  type GuardPort,
} from "../staging-smoke/target";

// SMK-P23 (PO decision 2026-12-11 06:39 on #2468; placed 16:39; changes requested 18:39 on #2486: the probe cases must
// be on the head). This file carries the two red probes unchanged in substance and tests every new export:
// - probe (a) `probe/smk-p23-a-card-guard-red` 13a7edda (tests/unit/smk-p23-a-card-guard.test.ts): staging smoke
//   48710431540, path 23 «Einsatz starten» stored, the /field card guard (`step-committed`) reached its stale line, the
//   smoke read only `write-committed` and never pressed «Seite neu laden».
// - probe (b) `probe/smk-p23-b-take-window-red` d53283e5 (tests/unit/smk-p23-b-take-window.test.ts): staging smoke
//   48692082748, path 23 planned its assessment 03:45–04:30 inside the Basel nurse's live path-3 take 03:41–03:51;
//   `public.plan_visit` refuses that correctly (`member_take_window`, CGR-289 (c)). The probe called
//   `durchgangSlots` with no busy input; here the same four start times go through `path23Slots` with that take as
//   her /field card (signed, so «Abgeschlossen»), which is the input the smoke now reads.
// On the base (recovery/main e3a76f48) this file is red: the new exports are missing and guardedStored / path23Visit
// do not read the card guard.

const spec = readFileSync(join(__dirname, "../staging-smoke/founder-click-paths.spec.ts"), "utf8");

/** The source of one top-level function of the spec, from its `async function <name>(` to the next top-level `}`. */
function fnSource(name: string): string {
  const start = spec.indexOf(`async function ${name}(`);
  expect(start, `${name} exists in the spec`).toBeGreaterThanOrEqual(0);
  const end = spec.indexOf("\n}\n", start);
  return spec.slice(start, end + 2);
}

const minute = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const overlaps = (a: { from: string; to: string }, b: { from: string; to: string }) =>
  minute(a.from) < minute(b.to) && minute(b.from) < minute(a.to);
const zurich = (hhmm: string) => Date.parse(`2026-12-11T${hhmm}:00+01:00`); // CET on 2026-12-11

const card = (time: string, client: string, status: string, responsible = "du", pos?: { index: number; total: number }): FieldCardFacts => ({
  name: cardAccessibleName(time, client, pos),
  status,
  responsible,
});
const takeCard = (time: string, status: string, pos?: { index: number; total: number }) => card(time, TAKE_HEADING, status, "", pos);

// ── Probe (a) ─────────────────────────────────────────────────────────────────────────────────────────────────────

describe("SMK-P23 (a): the smoke reads every guard line of the app after a write", () => {
  it("fact: the card guard's sentences are the ones in the failed run's card text", () => {
    const waiting = committedAt("start", "k", true);
    expect(committedText(waiting)).toBe("Beginn gespeichert. Die Anzeige wird aktualisiert …");
    const stale = committedAdvance(committedAdvance(waiting).next).next;
    expect(stale.phase).toBe("stale");
    expect(committedText(stale)).toBe("Beginn gespeichert. Die Anzeige oben ist noch nicht aktuell. Bitte Seite neu laden.");
    // The stale line comes 14 s after the answer: inside the 20 s step budget, so the smoke can still press reload.
    expect(COMMITTED_RELOAD_AFTER_MS + COMMITTED_STALE_AFTER_MS).toBeLessThan(20_000);
  });

  it("GUARD_LINE_TEST_IDS are exactly the three guard lines the app renders, each with data-phase and its own reload button", () => {
    expect([...GUARD_LINE_TEST_IDS]).toEqual(["write-committed", "step-committed", "correction-committed"]);
    const writeGuard = readFileSync(join(__dirname, "../../src/lib/ui/write-guard.tsx"), "utf8");
    expect(writeGuard).toContain('data-testid="write-committed"');
    expect(writeGuard).toContain('data-testid="write-committed-reload"');
    const line = readFileSync(join(__dirname, "../../src/app/(protected)/field/committed-line.tsx"), "utf8");
    expect(line).toContain('testId = "step-committed"');
    expect(line).toContain("data-phase={committed.phase}");
    expect(line).toContain("data-testid={`${testId}-reload`}");
    const field = readFileSync(join(__dirname, "../../src/app/(protected)/field/field-client.tsx"), "utf8");
    expect(field).toContain('testId="correction-committed"');
  });

  it("guardedStored reads the card guard (`step-committed`) and the row guard (`correction-committed`), not only `write-committed`", () => {
    const helper = fnSource("guardedStored");
    expect(helper, "all three lines through GUARD_LINE_TEST_IDS").toContain("GUARD_LINE_TEST_IDS");
    expect(helper, "the stale line's own button is pressed").toContain("-reload`");
  });

  it("path23Visit waits through the guard after each status tap before asserting the new status", () => {
    const visit = fnSource("path23Visit");
    const loop = visit.slice(visit.indexOf("for (const [button, status]"), visit.indexOf("const now = Date.now()"));
    const tap = loop.indexOf("tapWriteAndSettle(");
    const assert = loop.indexOf("toContainText(status)");
    expect(tap).toBeGreaterThanOrEqual(0);
    expect(assert).toBeGreaterThan(tap);
    expect(loop.slice(tap, assert), "a guarded wait between the tap and the status assertion").toContain("guardedStored(");
  });

  it("path23Visit waits through the row guard after each time correction, with a write tap (i)", () => {
    const visit = fnSource("path23Visit");
    const corr = visit.slice(visit.indexOf("for (const [event, minutes]"), visit.indexOf("await page.reload()"));
    const tap = corr.indexOf('tapWriteAndSettle(page, row.getByRole("button", { name: "Korrektur speichern" })');
    // SMK-P23-REOPEN: the saved-check (non-vacuous «Richtige Uhrzeit» count 0) and the re-open now live in the helpers
    // `correctionSaved` and `openTimeline`; their content is asserted in tests/unit/smk-p23-reopen.test.ts.
    const assert = corr.indexOf("correctionSaved(");
    expect(tap).toBeGreaterThanOrEqual(0);
    expect(assert).toBeGreaterThan(tap);
    expect(corr.slice(tap, assert)).toContain("guardedStored(");
    expect(fnSource("correctionSaved")).toContain("toHaveCount(0)");
    expect(corr, "the closed time line is opened again after a guard reload").toContain("openTimeline(");
    expect(fnSource("openTimeline")).toContain("isVisible()");
  });

  it("the recorded case: waiting → reloaded → stale, the stored status only after a full page load: one reload press", async () => {
    let t = 0;
    let reloads = 0;
    const STALE_AT = COMMITTED_RELOAD_AFTER_MS + COMMITTED_STALE_AFTER_MS;
    const port: GuardPort = {
      now: () => t,
      sleep: async (ms) => { t += ms; },
      phase: async (): Promise<GuardPhase> => (reloads > 0 ? "none" : t >= STALE_AT ? "stale" : t >= COMMITTED_RELOAD_AFTER_MS ? "reloaded" : "waiting"),
      stored: async () => reloads > 0,
      reload: async () => { reloads++; },
      refusal: async () => null,
    };
    const outcome = await awaitGuardedStored("path 23 Assistenzeinsatz Einsatz starten", port);
    expect(outcome.kind).toBe("reloaded");
    expect(reloads).toBe(1);
  });
});

describe("SMK-P23 (b): a visible refusal fails the step at once, named", () => {
  const port = (refusalText: string | null, phases: GuardPhase[] = ["none"]) => {
    let t = 0;
    let i = 0;
    let reloads = 0;
    const p: GuardPort & { reloads: () => number } = {
      now: () => t,
      sleep: async (ms) => { t += ms; i++; },
      phase: async () => phases[Math.min(i, phases.length - 1)],
      stored: async () => false,
      reload: async () => { reloads++; },
      refusal: async () => refusalText,
      reloads: () => reloads,
    };
    return p;
  };

  it("a refusal text with no guard line throws at once with the site and the text, not the generic message", async () => {
    await expect(awaitGuardedStored("path 23 plan assessment", port("Zu dieser Zeit hast du eine übernommene Schicht.")))
      .rejects.toThrow("STG-SMK-GUARD: path 23 plan assessment: Ablehnung sichtbar nach 0 ms: «Zu dieser Zeit hast du eine übernommene Schicht.»");
  });

  it("an empty or whitespace refusal is no refusal: the wait runs to its own bound", async () => {
    await expect(awaitGuardedStored("s", port("   "))).rejects.toThrow("weder gespeicherter Zustand noch Hinweiszeile");
    await expect(awaitGuardedStored("s", port(null))).rejects.toThrow("weder gespeicherter Zustand noch Hinweiszeile");
  });

  it("while a guard line shows, the refusal is not read; the stale line still gets its one reload", async () => {
    const p = port("Fehler", ["waiting", "waiting", "stale"]);
    const outcome = await awaitGuardedStored("s", p);
    expect(outcome.kind).toBe("reloaded");
    expect(p.reloads()).toBe(1);
  });
});

// ── Probe (b) ─────────────────────────────────────────────────────────────────────────────────────────────────────

// The live take of the Basel nurse at the moment of the refusal (staging, read only, recorded in probe (b)); signed by
// path 3, so its /field card reads «Abgeschlossen» and nurseBusyFromFieldCards alone drops it.
const PATH3_TAKE = { from: "03:41", to: "03:51" };
const PATH3_TAKE_CARD = takeCard(`${PATH3_TAKE.from} – ${PATH3_TAKE.to}`, getVisitStatusLabel("completed"));

describe("SMK-P23 (b): path 23 plans after the nurse's live path-3 take (probe d53283e5)", () => {
  for (const start of ["03:30", "03:34", "03:35", "03:36"]) {
    it(`a path-23 start at ${start} Zurich: assessment, delegated visit and care visit are free of her live take`, () => {
      const base = durchgangSlots(zurich(start));
      expect(base, "inside the path-23 window").not.toBeNull();
      expect(overlaps(base!.assessment, PATH3_TAKE), "the recorded collision is real without the busy input").toBe(true);
      const slots = path23Slots(zurich(start), path23BusyFromFieldCards([PATH3_TAKE_CARD]));
      expect(slots).not.toBeNull();
      const delegated = path23DelegatedSlot(slots!);
      expect(delegated, "the 15-minute care-assistant gap stays").not.toBeNull();
      expect(overlaps(slots!.assessment, PATH3_TAKE), `assessment ${slots!.assessment.from}–${slots!.assessment.to}`).toBe(false);
      expect(overlaps(delegated!, PATH3_TAKE)).toBe(false);
      expect(overlaps(slots!.care, PATH3_TAKE), `care ${slots!.care.from}–${slots!.care.to}`).toBe(false);
      expect(slots!.assessment.from, "first five-minute start after the take").toBe("03:55");
    });
  }
});

describe("path23BusyFromFieldCards", () => {
  it("counts a signed take («Abgeschlossen») and a take in any other visit status", () => {
    expect(path23BusyFromFieldCards([PATH3_TAKE_CARD])).toEqual([[3 * 60 + 41, 3 * 60 + 51]]);
    expect(path23BusyFromFieldCards([takeCard("10:00 – 10:10", getVisitStatusLabel("planned"))])).toEqual([[600, 610]]);
  });

  it("drops a take that no longer holds («Nicht mehr deine Schicht»)", () => {
    expect(path23BusyFromFieldCards([takeCard("10:00 – 10:10", TAKE_ENDED_STATUS)])).toEqual([]);
  });

  it("counts a signed take that shares its slot with another card (accessible name with «i von n zu dieser Zeit»)", () => {
    const shared = takeCard("10:00 – 10:10", getVisitStatusLabel("completed"), { index: 2, total: 2 });
    expect(shared.name).toBe(`Einsatz 10:00 – 10:10, ${TAKE_HEADING}, 2 von 2 zu dieser Zeit`);
    expect(path23BusyFromFieldCards([shared])).toEqual([[600, 610]]);
  });

  it("keeps the path-3 rule for every other card: her open visits count, finished ones and other members' do not", () => {
    const cards = [
      card("17:40 – 18:25", "Test Teamablauf", getVisitStatusLabel("started")),
      card("09:00 – 09:30", "Test Teamablauf", getVisitStatusLabel("completed")),
      card("12:00 – 12:30", "Test Teamablauf", getVisitStatusLabel("planned"), "Andere Pflegekraft"),
    ];
    expect(path23BusyFromFieldCards(cards)).toEqual([[17 * 60 + 40, 18 * 60 + 25]]);
  });

  it("a client whose name merely contains the take heading is not read as a take", () => {
    const c = card("09:00 – 09:30", `${TAKE_HEADING} Test`, getVisitStatusLabel("completed"));
    expect(path23BusyFromFieldCards([c])).toEqual([]);
  });
});

describe("path23Slots", () => {
  it("spans assessment, the 15-minute gap and the care visit", () => {
    expect(PATH23_SPAN_MINUTES).toBe(ASSESSMENT_MINUTES + DELEGATED_MINUTES + CARE_MINUTES);
    expect(LAST_SLOT_END_MINUTE).toBe(23 * 60 + 40);
  });

  it("with no busy interval equals durchgangSlots (same window, same refusal as null)", () => {
    for (const t of ["02:19", "02:20", "08:03", "12:00", "21:59", "22:04", "22:05", "23:00"]) {
      expect(path23Slots(zurich(t), []), t).toEqual(durchgangSlots(zurich(t)));
    }
    expect(path23Slots(zurich("01:00"), [])).toBeNull();
    expect(path23Slots(zurich("23:00"), [])).toBeNull();
  });

  it("a busy interval before or after the span does not move it", () => {
    const base = durchgangSlots(zurich("08:03"))!;
    expect(base).toEqual({ assessment: { from: "08:10", to: "08:55" }, care: { from: "09:10", to: "09:40" } });
    // Touching ends do not overlap: busy until 08:10 and from 09:40.
    expect(path23Slots(zurich("08:03"), [[7 * 60, 8 * 60 + 10], [9 * 60 + 40, 11 * 60]])).toEqual(base);
  });

  it("moves past chained intervals to the next five-minute start and keeps durations and gap", () => {
    // 08:10 start; busy 08:20–08:33 → 08:35; then 09:50–10:02 meets 08:35 + 90 = 10:05 → 10:05.
    const s = path23Slots(zurich("08:03"), [[8 * 60 + 20, 8 * 60 + 33], [9 * 60 + 50, 10 * 60 + 2]])!;
    expect(s).toEqual({ assessment: { from: "10:05", to: "10:50" }, care: { from: "11:05", to: "11:35" } });
    expect(path23DelegatedSlot(s)).toEqual({ from: "10:50", to: "11:05" });
  });

  it("an all-day card (Zeit offen) or a span past 23:40 is a named refusal, never a skip", () => {
    expect(() => path23Slots(zurich("08:03"), [[0, 24 * 60]])).toThrow(/^staging-smoke path 23: Vorbedingung fehlt: kein freies Zeitfenster von 90 Minuten mehr heute vor 23:40/);
    expect(() => path23Slots(zurich("21:00"), [[21 * 60, 22 * 60 + 15]])).toThrow(/kein freies Zeitfenster/);
    // Exactly fitting: 22:10 + 90 = 23:40.
    expect(path23Slots(zurich("21:00"), [[21 * 60, 22 * 60 + 10]])!.care.to).toBe("23:40");
  });
});

// ── SMK-P23-FINISHED (R6 window 36) ───────────────────────────────────────────────────────────────────────────────

// staging-smoke 49738717140 (2026-12-16 08:32 Zurich): an earlier run had finished its care visit 12:10–12:40. The day
// proposal counts every visit of hers that is not cancelled as busy (`private.plan3_lines`), so it correctly proposed
// this run's care visit 12:10–12:40 to the care assistant, not to her, and path 23 waited for a line that never came.
describe("SMK-P23-FINISHED: the care visit is planned where the day proposal can give it to her", () => {
  const day = [
    card("09:10 – 09:40", "Test Teamablauf", getVisitStatusLabel("planned")),
    card("10:40 – 11:10", "Test Teamablauf", getVisitStatusLabel("planned")),
    card("11:10 – 11:55", "Test Teamablauf", getVisitStatusLabel("completed")),
    card("12:10 – 12:40", "Test Teamablauf", getVisitStatusLabel("completed")),
  ];
  const slotsOf = (cards: typeof day, at = "08:32") => path23Slots(zurich(at), path23BusyFromFieldCards(cards), path23CareBusyFromFieldCards(cards));

  it("the recorded day: without the finished visits the collision is real, with them the care visit moves behind it", () => {
    expect(path23Slots(zurich("08:32"), path23BusyFromFieldCards(day))!.care).toEqual({ from: "12:10", to: "12:40" });
    expect(slotsOf(day)).toEqual({ assessment: { from: "11:40", to: "12:25" }, care: { from: "12:40", to: "13:10" } });
  });

  it("the assessment may still lie over a finished visit (plan_visit allows it), so the day does not fill up faster", () => {
    expect(overlaps(slotsOf(day)!.assessment, { from: "12:10", to: "12:40" })).toBe(true);
  });

  it("no show and not completed count as the day proposal counts them; cancelled and other members' visits do not", () => {
    const at = (status: string, responsible?: string) => path23CareBusyFromFieldCards([card("12:10 – 12:40", "Test Teamablauf", status, responsible)]);
    for (const s of ["no_show", "interrupted", "completed", "planned"]) expect(at(getVisitStatusLabel(s)), s).toEqual([[730, 760]]);
    expect(at(getVisitStatusLabel("cancelled"))).toEqual([]);
    expect(at(getVisitStatusLabel("completed"), "Andere Pflegekraft")).toEqual([]);
  });

  it("no finished visit: the slots are the ones of today", () => {
    expect(path23Slots(zurich("08:32"), [], [])).toEqual(path23Slots(zurich("08:32"), []));
  });

  it("a day whose finished visits leave no free care slot is a named refusal, never a skip", () => {
    expect(() => path23Slots(zurich("08:32"), [], [[0, 1440]])).toThrow(/path 23: Vorbedingung fehlt/);
  });
});
