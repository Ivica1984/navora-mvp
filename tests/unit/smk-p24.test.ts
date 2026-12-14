import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { OFFER_TAKEN_LINE, STALE_AFTER_WRITE_SECONDS } from "@/lib/ui/stale-view-text";
import { TAKE_POLL_MS, TAKE_WAIT_MS, awaitOfferTaken, offerTakeState, type TakePort, type TakeState } from "../staging-smoke/target";

// SMK-P24 (PO decision 2026-12-14 13:39 on #2563, comment 7699998143; `eng` proposal in journal 2026-12-14 13:09).
// Staging case: push smoke 49277866451, path 24 «take case»: the take was committed (`matching_requests` accepted), the
// card switched to `OfferDone` («Fall übernommen. Gespeichert.»), which keeps the accessible name `Anfrage <title>`,
// so `expect(offer).toHaveCount(0)` waited for the refreshed list only and failed. The take step now passes when the
// offer is gone OR shows the done line without the take button; it fails at once on `offer-stale`; the next assertion
// (the case card) is unchanged and still catches a refresh that never arrives. Fixed rule; no AI.

function fakePort(states: (t: number) => TakeState) {
  let t = 0;
  const port: TakePort = { now: () => t, sleep: async (ms) => { t += ms; }, state: async () => states(t) };
  return port;
}

describe("SMK-P24: the take step reads the committed take, not only the refreshed list", () => {
  it("passes at once when the card shows the done line without the button (refresh still late)", async () => {
    const outcome = await awaitOfferTaken("path 24 take case", fakePort(() => "done"));
    expect(outcome).toEqual({ state: "done", ms: 0 });
  });

  it("passes when the refreshed list no longer carries the offer", async () => {
    const outcome = await awaitOfferTaken("path 24 take case", fakePort((t) => (t >= 1_000 ? "gone" : "open")));
    expect(outcome).toEqual({ state: "gone", ms: 1_000 });
  });

  it("fails at once, named, when «Ansicht nicht aktuell» (offer-stale) is visible", async () => {
    await expect(awaitOfferTaken("path 24 take case", fakePort((t) => (t >= STALE_AFTER_WRITE_SECONDS * 1_000 ? "stale" : "open"))))
      .rejects.toThrow(/^SMK-P24: path 24 take case: «Ansicht nicht aktuell» \(offer-stale\) nach 8000 ms$/);
  });

  it("fails, named, when the offer still offers «Fall übernehmen» after the step budget", async () => {
    await expect(awaitOfferTaken("path 23 take case", fakePort(() => "open")))
      .rejects.toThrow(new RegExp(`^SMK-P24: path 23 take case: Angebot nach ${TAKE_WAIT_MS} ms weder weg noch übernommen$`));
  });

  it("keeps the step budget of the smoke and polls fast enough to measure the delay", () => {
    expect(TAKE_WAIT_MS).toBe(20_000);
    expect(TAKE_POLL_MS).toBeLessThanOrEqual(250);
  });
});

describe("SMK-P24: offerTakeState reads the card the way the spec sees it", () => {
  const card = (o: Partial<{ count: number; stale: boolean; doneLine: string | null; takeButtons: number }>) => ({
    count: 1, stale: false, doneLine: null, takeButtons: 1, ...o,
  });

  it("gone: no article with the offer's name", () => {
    expect(offerTakeState(card({ count: 0 }))).toBe("gone");
  });
  it("done: the taken line and no take button", () => {
    expect(offerTakeState(card({ doneLine: OFFER_TAKEN_LINE, takeButtons: 0 }))).toBe("done");
  });
  it("stale wins over the done line", () => {
    expect(offerTakeState(card({ doneLine: OFFER_TAKEN_LINE, takeButtons: 0, stale: true }))).toBe("stale");
  });
  it("open: still the button, or a line other than «übernommen» (a decline is not a take)", () => {
    expect(offerTakeState(card({}))).toBe("open");
    expect(offerTakeState(card({ doneLine: "Anfrage abgelehnt. Gespeichert.", takeButtons: 0 }))).toBe("open");
    expect(offerTakeState(card({ doneLine: OFFER_TAKEN_LINE, takeButtons: 1 }))).toBe("open");
  });
});

describe("SMK-P24: every take step of the smoke goes through the one helper", () => {
  const spec = readFileSync(join(__dirname, "..", "staging-smoke", "founder-click-paths.spec.ts"), "utf8");

  it("has no bare `expect(offer).toHaveCount(0)` after a take any more", () => {
    expect(spec).not.toMatch(/"take case"\);\n\s*await expect\(offer\)\.toHaveCount\(0\);/);
  });

  it.each(["path 23", "path 24", "path 25", "path 26"])("%s takes through offerTaken and keeps its case-card assertion", (path) => {
    expect(spec).toContain(`const take = await offerTaken(page, offer, "${path} take case");`);
  });

  it("keeps the case-card assertion right after each take, then logs the take (a refresh that never arrives stays red)", () => {
    const after = spec.split(/await offerTaken\(page, offer, "path 2[3-6] take case"\);/).slice(1);
    expect(after).toHaveLength(4);
    for (const rest of after) {
      const head = rest.slice(0, 600);
      expect(head).toContain('toContainText("Bedarfsabklärung ausstehend");\n  await logTake(take, offer);');
    }
  });
});
