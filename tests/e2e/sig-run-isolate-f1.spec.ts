import { expect, test, type Page } from "@playwright/test";
import { SIGNAL_NOT_CURRENT_LABEL, SIGNALS_PARTIAL_TEXT } from "@/features/signals/banner-state";
import { fixtureSignalOpen, installFault, letNextReadEvaluate, openFixtureSignal, restore } from "./support/sig-run-isolate-f1";

// SIG-RUN-ISOLATE-F1 (brief docs/agents/briefs/SIG-RUN-ISOLATE-F1.md, F2; migration 0208; CGR-331 (b), H-73, PS-274).
// Before 0208 a fault in one organisation's evaluation made the whole read of public.my_signals fail: the page showed
// S-1 «nicht geladen» and the P1 signal already open for the nurse was gone from /field and /team. Now the read returns
// it marked «nicht aktuell», and one line in the S-1 pattern says the signals are not completely checked; the page never
// reads «no open signal» while an organisation is not current. The S-1 read-failure line itself keeps its meaning
// (tests/e2e/s1-safety-signals-unavailable.spec.ts, unchanged).
// The fault is real, not a stub: a trigger raises after organisation A's evaluation row is written (fixtures in
// ./support/sig-run-isolate-f1.ts, local Supabase only), installed for the seconds of one check and removed in `finally`.
// Synthetic seed accounts only. Working wording (banner-state.ts); final wording at the `uxa` gate.
const PASSWORD = "navora-local-only";
const NURSE = "pflege.test@navora.test"; // org A, nurse, Testteam Nord (supabase/seed.sql)

async function signIn(page: Page, email: string, landing: RegExp) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(landing);
}

const partialLine = (page: Page) => page.getByTestId("safety-signals-not-current");
const fixtureCard = (page: Page) => page.getByTestId("safety-signal").filter({ hasText: "Klientin öffnet nicht" });

test.describe("SIG-RUN-ISOLATE-F1: open safety signals stay visible when one organisation's evaluation fails", () => {
  test.afterAll(() => {
    restore();
  });

  for (const [route, width, height] of [["/field", 390, 844], ["/team", 390, 844], ["/team", 1440, 900]] as const) {
    test(`${route} at ${width} px: the open P1 stays, marked «nicht aktuell», with one partial line; never «nothing open»`, async ({ page }) => {
      // F1-FLAKE: installFault waits up to 20 s for an in-flight scheduler run to end (fixture header); room for it.
      test.setTimeout(60_000);
      await page.setViewportSize({ width, height });
      await signIn(page, NURSE, /\/field$/);
      // Fault first: from then on no evaluation of A (the scheduler's either) can end the fixture signal or move A's last
      // evaluation forward before the page read. installFault also pauses the scheduler job and waits until no run of it
      // holds A's SIG1 lock (F1-FLAKE): such a run keeps the lock after A failed, and the page read would skip A.
      installFault();
      try {
        openFixtureSignal();
        letNextReadEvaluate();
        await page.goto(route);
        await expect(page.getByTestId("safety-signals")).toBeVisible();
        // The read did not fail: no S-1 «nicht geladen» line, but the partial line in the same place.
        await expect(page.getByTestId("safety-signals-unavailable")).toHaveCount(0);
        const line = partialLine(page);
        await expect(line).toBeVisible();
        await expect(line).toHaveAttribute("role", "alert");
        await expect(line).toHaveAttribute("data-status", "partial");
        await expect(line).toContainText(SIGNALS_PARTIAL_TEXT);
        await expect(page.getByTestId("safety-signals-empty")).toHaveCount(0);
        // The open P1 is still shown, with its button, in the rose card, marked not current.
        const card = fixtureCard(page).first();
        await expect(card).toBeVisible();
        // Every card of the nurse is one of organisation A (her only organisation), so every card is marked.
        const cards = page.getByTestId("safety-signal");
        await expect(cards.filter({ has: page.getByTestId("safety-signal-not-current") })).toHaveCount(await cards.count());
        await expect(card.getByTestId("safety-signal-not-current")).toHaveText(SIGNAL_NOT_CURRENT_LABEL);
        await expect(card.getByRole("button", { name: "Ich übernehme" })).toBeVisible();
        await expect(card).toHaveClass(/border-rose-700/);
        // The line stands first in the signal section, above the cards (S-1 order).
        const section = page.getByTestId("safety-signals");
        await expect(section.locator(":scope > *").first()).toHaveAttribute("data-testid", "safety-signals-not-current");
        if (width === 390) {
          for (const el of [line, card]) {
            const box = await el.boundingBox();
            expect(box, "element has a box").not.toBeNull();
            expect(box!.x).toBeGreaterThanOrEqual(0);
            expect(box!.x + box!.width).toBeLessThanOrEqual(390);
          }
        }
      } finally {
        restore();
      }
      // Recovery without a reload: with the fault gone, «Erneut laden» reads again, A is evaluated, the line goes.
      expect(fixtureSignalOpen(), "the first evaluation after the fault ended the fixture signal").toBe(false);
      await partialLine(page).getByRole("button", { name: "Erneut laden" }).click();
      await expect(partialLine(page)).toHaveCount(0);
      await expect(page.getByTestId("safety-signal-not-current")).toHaveCount(0);
    });
  }
});
