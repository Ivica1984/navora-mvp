import { expect, test, type Page } from "@playwright/test";
import {
  backdateEvaluation,
  clearTodayDelay,
  evaluateNow,
  holdEvaluationLock,
  untilDelayRecorded,
  type HeldLock,
} from "./support/sig-run-health";
import { RUN_LATE, RUN_LATE_TODAY } from "@/features/signals/run-health";

// SIG-RUN-HEALTH (brief docs/agents/briefs/SIG-RUN-HEALTH.md, A3, A6, A9; UXR-395 P-3; `uxa` 2026-12-04 18:01): the real
// chain, no reader stubbed. While organisation A's evaluation cannot take its lock (a second session holds the SIG1
// lock, CGR-325's case), the team line and the Operations line say «verzögert» live; once an evaluation commits again,
// the deferred recorder writes today's delay and both say «heute verzögert». On /team the open P1 card stays above the
// line in both states (DOM order and on screen).
// The open P1 card is made the way a nurse makes one (as in signals.spec.ts): she plans a visit today at 04:12, sets
// off and finds nobody home → an untaken «Klientin öffnet nicht» (no_show, P1) for her. This file runs LAST (one
// worker, files in name order; hence the «zz-» prefix): signals.spec.ts expects no no-show card of today at its start,
// and a second no-show of Testfall 08 today made the later plan saves of vis1.spec.ts and vis2.spec.ts fail (e2e job
// 145312923511, cause not yet named, see the journal 2026-12-04 21:50). Fixtures:
// tests/e2e/support/sig-run-health.ts (local Supabase only). Synthetic seed accounts; the lock and today's delay row
// are undone in `finally`; the nurse takes her no-show at the end, as signals.spec.ts does.
const PASSWORD = "navora-local-only";
const OPS = "ops.test@navora.test"; // org A, operations
const NURSE = "pflege.test@navora.test"; // org A, nurse, Testteam Nord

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

/** A real open P1 card for the nurse: a no-show of a visit she planned today (the flow of signals.spec.ts, SIG1-3). */
// CI-RED-1213 (e2e 150903177968 on 3d841009, run started about 04:07 Zurich): the slot was 04:10–04:40, and vis1.spec.ts
// «Heute machen» prefills the next full 5 minutes after now with the card's 30 minutes (`prefillMoveTimes`), so a run
// around 04:05 left a second Testfall 08 visit at 04:10–04:40 today and the card locator found two «Losfahren». A start
// off the 5-minute grid (04:12) can never be a prefilled one; other specs plan Testfall 08 only at fixed other slots.
const SLOT = { from: "04:12", to: "04:42" } as const;

async function openNoShowCard(page: Page, day: string) {
  await page.goto("/team");
  const card = page.getByRole("article", { name: /Fall Testfall 08/ });
  await card.getByRole("button", { name: "Einsatz planen" }).click();
  const planForm = card.getByRole("form", { name: "Einsatz planen" });
  await planForm.getByLabel("Datum").fill(day);
  await planForm.getByLabel("Von").fill(SLOT.from);
  await planForm.getByLabel("Bis").fill(SLOT.to);
  await planForm.getByLabel("A", { exact: true }).fill("30");
  await planForm.getByRole("button", { name: "Einsatz speichern" }).click();
  await expect(card.getByRole("list", { name: "Geplante Einsätze" })).toContainText(`${SLOT.from}–${SLOT.to}`);

  await page.goto(`/field?datum=${day}`);
  const visit = page.getByRole("article", { name: new RegExp(`${SLOT.from} – ${SLOT.to}, Testfall 08`) });
  await visit.getByRole("button", { name: "Losfahren" }).click();
  await visit.getByRole("button", { name: "Nicht angetroffen" }).click();
  await visit.getByLabel("Ja, an der Tür").check();   // DOOR1-5: required fact
  await visit.locator("textarea[name=note]").fill("Synthetisch: niemand öffnet (SIG-RUN-HEALTH A6)");
  await visit.getByRole("button", { name: "Nichtantreffen melden" }).click();
  await expect(visit.getByRole("button", { name: "Ergebnis erfassen" })).toBeVisible();
}

/** A6: inside «Sicherheitssignale» the open P1 card precedes the run line in the document and on screen. */
async function expectCardAboveLine(page: Page, day: string) {
  const section = page.getByTestId("safety-signals");
  const card = section.locator(`[data-testid="safety-signal"][data-kind="no_show"][data-visit-date="${day}"]`);
  const line = section.getByTestId("signal-run-line");
  await expect(card).toHaveCount(1);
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
  expect(cardBox!.y + cardBox!.height, "the P1 card ends above the run line").toBeLessThanOrEqual(lineBox!.y);
}

test.describe("SIG-RUN-HEALTH A3 / A6: a late evaluation, live and after the fact, below an open P1 card", () => {
  let lock: HeldLock | null = null;
  test.afterAll(async () => {
    await lock?.release();
    clearTodayDelay();
  });

  test("/team and /operations at 390 × 844: «verzögert» while the lock is held, «heute verzögert» after the next commit", async ({ browser }) => {
    test.setTimeout(240_000);
    const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
    const nurseContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const opsContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const team = await nurseContext.newPage();
    const ops = await opsContext.newPage();
    try {
      // Start from a normal state: no delay recorded today, a fresh committed evaluation.
      clearTodayDelay();
      await signIn(team, NURSE);
      await openNoShowCard(team, day);
      evaluateNow();
      await team.goto("/team");
      const p1 = team.locator(`[data-testid="safety-signal"][data-kind="no_show"][data-visit-date="${day}"]`);
      await expect(p1, "the nurse's open P1 card on /team").toBeVisible({ timeout: 75_000 });
      await expect(team.getByTestId("signal-run-line")).toHaveCount(0);
      await signIn(ops, OPS);
      await ops.goto("/operations");
      await expect(ops.getByTestId("signal-evaluator-late")).toHaveCount(0);

      // Live: the evaluation cannot run; its last commit and start are 10 minutes old (> 2 × the 60-s interval).
      lock = await holdEvaluationLock();
      backdateEvaluation();
      await team.reload();
      const line = team.getByTestId("signal-run-line");
      await expect(line).toHaveAttribute("data-state", "late");
      await expect(line).toContainText(`${RUN_LATE}.`);
      await expect(line).toHaveAttribute("role", "status");
      await expectCardAboveLine(team, day);
      await noHorizontalScroll(team);
      await ops.reload();
      const opsLine = ops.getByTestId("signal-evaluator-late");
      await expect(opsLine).toHaveAttribute("data-state", "late");
      await expect(opsLine).toContainText(`${RUN_LATE}: letzte abgeschlossene Prüfung um`);
      await noHorizontalScroll(ops);

      // After the fact: the lock is free, an evaluation commits, the recorder writes today's delay (A1, commit to commit).
      await lock.release();
      lock = null;
      expect(await untilDelayRecorded(), "today's delay recorded by the deferred trigger").toBeGreaterThan(0);
      await team.reload();
      await expect(line).toHaveAttribute("data-state", "late_today");
      await expect(line).toContainText(`${RUN_LATE_TODAY}.`);
      await expectCardAboveLine(team, day);
      await ops.reload();
      await expect(opsLine).toHaveAttribute("data-state", "late_today");
      await expect(opsLine).toContainText(new RegExp(`${RUN_LATE_TODAY}: zuletzt zwischen \\d{2}:\\d{2} und \\d{2}:\\d{2}`));

      // Leave the stack as signals.spec.ts leaves it: the nurse takes her no-show (no step to Operations later).
      await p1.getByRole("button", { name: "Ich übernehme" }).click();
      await expect(p1).toHaveCount(0);
    } finally {
      await lock?.release();
      lock = null;
      clearTodayDelay();
      await nurseContext.close();
      await opsContext.close();
    }
  });
});
