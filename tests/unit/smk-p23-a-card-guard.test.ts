import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMMITTED_RELOAD_AFTER_MS, COMMITTED_STALE_AFTER_MS, committedAdvance, committedAt, committedText } from "@/features/field/committed-guard";
import { awaitGuardedStored, type GuardPhase, type GuardPort } from "../staging-smoke/target";

// SMK-P23 probe (a), red reproduction (PO decision 2026-12-11 06:39 on #2468: two red probes may start now; unmerged
// probe branch, no fix here).
// Staging smoke 48710431540 on 4d87a861, job 149734384932, path 23 «Assistenzeinsatz: Einsatz starten»:
// - `start_visit` was stored (`visit_events` `started` 04:58:13.545 UTC, `care_visits.status` `started`; read only on
//   navora-staging), the answer was HTTP 200 after 2 704 ms (body not finished after 2 s, smoke log line 1740).
// - The card then showed the FIELD-57014a-F1 card guard, not a silent stale view. The failure text in the job log holds
//   both phases: 15 polls «Beginn gespeichert. Die Anzeige wird aktualisiert …», then 28 polls «Beginn gespeichert. Die
//   Anzeige oben ist noch nicht aktuell. Bitte Seite neu laden.» with the button «Seite neu laden».
// - The smoke waited 20 s for «Gestartet» and failed. It never pressed «Seite neu laden»: `path23Visit` does not call
//   `guardedStored` after a status tap, and `guardedStored` reads only the F1-GUARD line `write-committed`
//   (useWriteGuard), not the card guard `step-committed` / the row guard `correction-committed` (committed-line.tsx).
// So signature (a) is a gap in the test instrument, not a lost write and not an unmarked stale view (correction of the
// `eng` comment 2026-12-11 06:20 on #2468, which said «no line»). Why the carried render and the guard's one refresh both
// stayed stale for ~20 s is UNKNOWN (no app error logged 04:57–04:59 UTC; staging capacity PLAUSIBLE).
// This file is red while the smoke treats the card guard's stale line as a failure instead of pressing reload once.

const spec = readFileSync(join(__dirname, "../staging-smoke/founder-click-paths.spec.ts"), "utf8");

/** The source of one top-level function of the spec, from its `async function <name>(` to the next top-level `}`. */
function fnSource(name: string): string {
  const start = spec.indexOf(`async function ${name}(`);
  expect(start, `${name} exists in the spec`).toBeGreaterThanOrEqual(0);
  const end = spec.indexOf("\n}\n", start);
  return spec.slice(start, end + 2);
}

describe("SMK-P23 (a): the smoke reads the /field card guard after a status tap (red)", () => {
  it("fact: the card guard's sentences are the ones in the failed run's card text", () => {
    const waiting = committedAt("start", "k", true);
    expect(committedText(waiting)).toBe("Beginn gespeichert. Die Anzeige wird aktualisiert …");
    const stale = committedAdvance(committedAdvance(waiting).next).next;
    expect(stale.phase).toBe("stale");
    expect(committedText(stale)).toBe("Beginn gespeichert. Die Anzeige oben ist noch nicht aktuell. Bitte Seite neu laden.");
    // The stale line comes 14 s after the answer: inside the 20 s step budget, so the smoke can still press reload.
    expect(COMMITTED_RELOAD_AFTER_MS + COMMITTED_STALE_AFTER_MS).toBeLessThan(20_000);
  });

  it("guardedStored reads the card guard (`step-committed`) and the row guard (`correction-committed`), not only `write-committed`", () => {
    const helper = fnSource("guardedStored");
    expect(helper).toContain("write-committed");
    expect(helper, "card guard of /field status steps (committed-line.tsx)").toContain("step-committed");
    expect(helper, "row guard of /field time corrections (F1-CORR)").toContain("correction-committed");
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

  it("control (green): the existing helper passes the recorded case once the card guard's phases reach it", async () => {
    // Recorded case: the stored status shows only after a full page load; the guard goes waiting → reloaded → stale.
    let t = 0;
    let reloads = 0;
    const STALE_AT = COMMITTED_RELOAD_AFTER_MS + COMMITTED_STALE_AFTER_MS;
    const port: GuardPort = {
      now: () => t,
      sleep: async (ms) => { t += ms; },
      phase: async (): Promise<GuardPhase> => (reloads > 0 ? "none" : t >= STALE_AT ? "stale" : t >= COMMITTED_RELOAD_AFTER_MS ? "reloaded" : "waiting"),
      stored: async () => reloads > 0,
      reload: async () => { reloads++; },
    };
    const outcome = await awaitGuardedStored("path 23 Assistenzeinsatz Einsatz starten", port);
    expect(outcome.kind).toBe("reloaded");
    expect(reloads).toBe(1);
  });
});
