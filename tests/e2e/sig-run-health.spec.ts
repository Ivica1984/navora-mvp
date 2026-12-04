import { expect, test, type Page } from "@playwright/test";
import { breakReaders, restoreReaders } from "./support/sig-run-health";
import { RUN_STATE_RETRY_NAME } from "@/features/signals/run-health";

// SIG-RUN-HEALTH (brief docs/agents/briefs/SIG-RUN-HEALTH.md, A7, A9; AUT-188 #1679, UXR-394). A failed read of the
// evaluator health is never «all is well»: /operations and /admin (public.signal_run_delay) and /team
// (public.my_signal_run_state) show «Zustand der Signalprüfung konnte nicht gelesen werden.» with «Erneut laden»
// (≥ 44 px), at 390 × 844 without horizontal scroll; after the read works again, «Erneut laden» clears the line.
// The late states with a real open P1 card above the line: sigrun-a6-p1-order.spec.ts (runs after signals.spec.ts).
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

