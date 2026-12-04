import { expect, test, type Page } from "@playwright/test";
import {
  backdateEvaluation,
  breakReaders,
  clearTodayDelay,
  evaluateNow,
  holdEvaluationLock,
  restoreReaders,
  untilDelayRecorded,
  type HeldLock,
} from "./support/sig-run-health";
import { RUN_LATE, RUN_LATE_TODAY, RUN_STATE_RETRY_NAME } from "@/features/signals/run-health";

// SIG-RUN-HEALTH (brief docs/agents/briefs/SIG-RUN-HEALTH.md, A7, A9; AUT-188 #1679, UXR-394). A failed read of the
// evaluator health is never «all is well»: /operations and /admin (public.signal_run_delay) and /team
// (public.my_signal_run_state) show «Zustand der Signalprüfung konnte nicht gelesen werden.» with «Erneut laden»
// (≥ 44 px), at 390 × 844 without horizontal scroll; after the read works again, «Erneut laden» clears the line.
// The failure is forced deterministically by revoking EXECUTE from `authenticated` (42501), as the S-1 spec does: the
// same app code path as a statement timeout (a PostgREST error). The grant is restored in `finally` and again in
// afterAll (one worker, serial run). Fixtures: tests/e2e/support/sig-run-health.ts (local Supabase only, port 54322).
const PASSWORD = "navora-local-only";
const OPS = "ops.test@navora.test"; // org A, operations
const ADMIN = "admin.test@navora.test"; // org A, admin
const NURSE = "pflege.test@navora.test"; // org A, nurse, Testteam Nord
// Working wording (src/features/signals/run-health.ts); final wording at the `uxa` gate, content check by `cra`.
const UNKNOWN = "Zustand der Signalprüfung konnte nicht gelesen werden.";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "no horizontal scroll at 390 px").toBeLessThanOrEqual(0);
}

const places = [
  { path: "/operations", email: OPS, line: "signal-evaluator-unknown" },
  { path: "/admin", email: ADMIN, line: "signal-evaluator-unknown" },
  { path: "/team", email: NURSE, line: "signal-run-line" },
] as const;

test.describe("SIG-RUN-HEALTH A7: a failed evaluator health read is «Status unbekannt», never silence", () => {
  test.afterAll(() => {
    restoreReaders();
  });

  for (const place of places) {
    test(`${place.path} at 390 × 844: the line and «Erneut laden», cleared once the read works again`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await signIn(page, place.email);
      await page.goto(place.path);
      // Control: with the read working there is no «unknown» line.
      await expect(page.getByText(UNKNOWN)).toHaveCount(0);

      breakReaders();
      try {
        await page.reload();
        const line = page.getByTestId(place.line);
        await expect(line).toBeVisible();
        await expect(line).toContainText(UNKNOWN);
        await expect(line).toHaveAttribute("role", "status");
        if (place.line === "signal-run-line") await expect(line).toHaveAttribute("data-state", "unknown");
        // Never green, never «läuft» while the state is unknown.
        await expect(page.getByTestId("signal-evaluator")).toHaveCount(0);
        const retry = line.getByRole("button", { name: "Erneut laden" });
        await expect(retry).toBeVisible();
        // UXR-399 (WCAG 2.5.3): visible «Erneut laden», a name of its own that contains it.
        await expect(retry).toHaveText("Erneut laden");
        await expect(retry).toHaveAccessibleName(RUN_STATE_RETRY_NAME);
        const box = await retry.boundingBox();
        expect(box, "retry button has a box").not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        const lineBox = await line.boundingBox();
        expect(lineBox!.x).toBeGreaterThanOrEqual(0);
        expect(lineBox!.x + lineBox!.width).toBeLessThanOrEqual(390);
        await noHorizontalScroll(page);
        if (place.path === "/team") {
          // A6 / UXR-395 P-3: the line stands inside «Sicherheitssignale», after any open P1 card, never above one.
          const section = page.getByTestId("safety-signals");
          await expect(section).toContainText(UNKNOWN);
          const firstCardAboveLine = await page.evaluate(() => {
            const cardEl = document.querySelector('[data-testid="safety-signal"]');
            const lineEl = document.querySelector('[data-testid="signal-run-line"]');
            if (!lineEl) return false;
            if (!cardEl) return true; // no open card: the line stands alone in the section
            return Boolean(cardEl.compareDocumentPosition(lineEl) & Node.DOCUMENT_POSITION_FOLLOWING);
          });
          expect(firstCardAboveLine, "the first safety-signal card stays above the line").toBe(true);
        }
      } finally {
        restoreReaders();
      }
      // The read works again: «Erneut laden» clears the line.
      await page.getByTestId(place.line).getByRole("button", { name: "Erneut laden" }).click();
      await expect(page.getByText(UNKNOWN)).toHaveCount(0, { timeout: 15_000 });
    });
  }
});

// A3, A6, A9 (UXR-395 P-3; `uxa` 2026-12-04 18:01): the real chain, no reader stubbed. While organisation A's evaluation
// cannot take its lock (a second session holds the SIG1 lock, CGR-325's case), the team line and the Operations line
// say «verzögert» live; once an evaluation commits again, the deferred recorder writes today's delay and both say
// «heute verzögert». On /team the first open P1 card stays above the line in both states (DOM order and on screen).
// The open P1 card is the seed's overdue visit of Testteam Nord (supabase/seed.sql, visit …532, yesterday 07:00, never
// started; visit_overdue escalates to P1 after 1 h and is delivered to every present member of the team).
test.describe("SIG-RUN-HEALTH A3 / A6: a late evaluation, live and after the fact, below the open P1 cards", () => {
  let lock: HeldLock | null = null;
  test.afterAll(async () => {
    await lock?.release();
    clearTodayDelay();
  });

  test("/team and /operations at 390 × 844: «verzögert» while the lock is held, «heute verzögert» after the next commit", async ({ browser }) => {
    test.setTimeout(180_000);
    const nurseContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const opsContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const team = await nurseContext.newPage();
    const ops = await opsContext.newPage();
    try {
      // Start from a normal state: no delay recorded today, a fresh committed evaluation (it also opens the P1 cards).
      clearTodayDelay();
      evaluateNow();
      await signIn(team, NURSE);
      await team.goto("/team");
      const card = team.getByTestId("safety-signal").first();
      await expect(card, "precondition: an open P1 card on /team (seed visit …532 overdue)").toBeVisible();
      await expect(team.getByTestId("signal-run-line")).toHaveCount(0);
      await signIn(ops, OPS);
      await ops.goto("/operations");
      await expect(ops.getByTestId("signal-evaluator-late")).toHaveCount(0);

      // Live: the evaluation cannot run; its last commit is 10 minutes old (> 2 × the 60-s interval).
      lock = await holdEvaluationLock();
      backdateEvaluation();
      await team.reload();
      const line = team.getByTestId("signal-run-line");
      await expect(line).toHaveAttribute("data-state", "late");
      await expect(line).toContainText(`${RUN_LATE}.`);
      await expect(line).toHaveAttribute("role", "status");
      await expectCardAboveLine(team);
      await noHorizontalScroll(team);
      await ops.reload();
      const opsLine = ops.getByTestId("signal-evaluator-late");
      await expect(opsLine).toHaveAttribute("data-state", "late");
      await expect(opsLine).toContainText(`${RUN_LATE}: letzte abgeschlossene Prüfung um`);
      await noHorizontalScroll(ops);

      // After the fact: the lock is free, an evaluation commits, the recorder writes today's delay (A1 commit to commit).
      await lock.release();
      lock = null;
      expect(await untilDelayRecorded(), "today's delay recorded by the deferred trigger").toBeGreaterThan(0);
      await team.reload();
      await expect(line).toHaveAttribute("data-state", "late_today");
      await expect(line).toContainText(`${RUN_LATE_TODAY}.`);
      await expectCardAboveLine(team);
      await ops.reload();
      await expect(opsLine).toHaveAttribute("data-state", "late_today");
      await expect(opsLine).toContainText(new RegExp(`${RUN_LATE_TODAY}: zuletzt zwischen \\d{2}:\\d{2} und \\d{2}:\\d{2}`));
    } finally {
      await lock?.release();
      lock = null;
      clearTodayDelay();
      await nurseContext.close();
      await opsContext.close();
    }
  });
});

/** A6: inside «Sicherheitssignale» the first open P1 card precedes the run line in the document and on screen. */
async function expectCardAboveLine(page: Page) {
  const section = page.getByTestId("safety-signals");
  const card = section.getByTestId("safety-signal").first();
  const line = section.getByTestId("signal-run-line");
  await expect(card).toBeVisible();
  await expect(line).toBeVisible();
  const following = await page.evaluate(() => {
    const cardEl = document.querySelector('[data-testid="safety-signals"] [data-testid="safety-signal"]');
    const lineEl = document.querySelector('[data-testid="safety-signals"] [data-testid="signal-run-line"]');
    return Boolean(cardEl && lineEl && cardEl.compareDocumentPosition(lineEl) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(following, "the run line follows the first open P1 card").toBe(true);
  const cardBox = await card.boundingBox();
  const lineBox = await line.boundingBox();
  expect(cardBox!.y + cardBox!.height, "the first P1 card ends above the run line").toBeLessThanOrEqual(lineBox!.y);
}
