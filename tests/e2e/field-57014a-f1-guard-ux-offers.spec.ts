import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";

// FIELD-57014a-F1-GUARD-UX (contract `eng` on #2395 7587148035, approved by `po` 2026-12-10 14:39 with the 15:15 HOW 2
// correction): on /team the shift offers are held per order (UXR-426). After an ok take of offer A whose carried render
// is late, offer A is held and names its act («Übernahme gespeichert. …», UXR-429; noun per the founder instruction of
// 2026-12-10 21:15, PROPOSED, gate `uxa`), while offer B stays usable; B's take is sent and stored. The server refuses
// per order on its own (`take_order`: per-person lock, live-take re-check), so B's take never rests on A's unrendered
// state.
//
// Late render (pattern of field-57014a-f1-guard.spec.ts, /team case): a second database session holds an ACCESS
// EXCLUSIVE lock on `public.assessment_instruments`, which every /team render reads (getAssessmentInstruments) and
// neither write touches, from just before the first tap until LOCK_SECONDS later. 5 s, below the local statement timeout
// of the `authenticated` role, so the render waits and then lands instead of failing (as in the /team case there).
//
// Fixture: local Supabase only (port 54322); synthetic accounts of supabase/seed.sql (Testorganisation S, simulation):
// kundebs.test orders two HF day shifts on Zurich days 38 and 39 ahead (no other spec orders on those days), pflegebs.test
// (Testteam Basel) takes both for herself. Section-wide case: teamc.test (Testorganisation C, Testteam C) adds a care plan
// line to its own synthetic case «Testfall C-GUX» (no visits, no plan line yet; no other spec uses it). Rows are not
// removed (a local re-run needs `supabase db reset`).
const PASSWORD = "navora-local-only";
const LOCK_TAG = "f1-guard-ux-offers-lock";
const LOCK_SECONDS = 5;
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const UX_CASE = "00000000-0000-4000-a000-0000000f1a0d";
const UX_CASE_NAME = "Testfall C-GUX";
const HOLD_SENTENCE = "Bis dahin sind die Aktionen in diesem Bereich gesperrt.";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-GUARD-UX fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

/** A second session that holds the lock on `table` for `seconds`; resolves once the lock is taken. */
async function holdLock(table: string, seconds: number): Promise<ChildProcess> {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-GUARD-UX fixture: only the local Supabase database (port 54322)");
  const child = spawn("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c",
    `set application_name = '${LOCK_TAG}'; begin; lock table ${table} in access exclusive mode;
     select pg_sleep(${seconds}); commit;`], { stdio: "ignore" });
  for (let i = 0; i < 50; i += 1) {
    const held = psql(`select count(*) from pg_locks l join pg_stat_activity a on a.pid = l.pid
                       where a.application_name = '${LOCK_TAG}' and l.relation = '${table}'::regclass and l.granted`);
    if (held !== "0") return child;
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("F1-GUARD-UX fixture: the lock was not taken within 5 s");
}

const releaseLock = () =>
  psql(`select count(pg_terminate_backend(pid)) from pg_stat_activity where application_name = '${LOCK_TAG}'`);

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

const deDate = (iso: string) => iso.split("-").reverse().join(".");

/** kundebs orders one HF day shift on `day` (as bk-c2-colleague-take.spec.ts); returns the card's text key. */
async function orderShift(page: Page, day: string): Promise<string> {
  const when = `${deDate(day)} 07:00`;
  await page.goto("/order");
  const form = page.getByRole("form", { name: "Auftrag" });
  await form.getByLabel(/^Datum/).fill(deDate(day));
  await form.getByLabel("Beginn", { exact: true }).fill("07:00");
  await form.getByLabel("Ende", { exact: true }).fill("15:30");
  await form.getByLabel("Einsatzort (Postleitzahl)").selectOption("4051");
  await form.getByRole("radio", { name: "HF", exact: true }).check();
  await form.getByRole("checkbox", { name: "Grundpflege", exact: true }).check();
  await form.getByRole("button", { name: "Weiter zur Zusammenfassung" }).click();
  await page.getByTestId("order-summary").getByRole("button", { name: "Bestätigen & Absenden" }).click();
  await expect(page.getByTestId("order-done")).toContainText("Auftrag bestätigt");
  return when;
}

/**
 * Server-action requests (POST with `next-action`): when the first one was answered, and how many were sent after that
 * answer. The guard's one bounded reload is a GET and is not counted.
 */
function watchActions(page: Page): { answeredAt: () => number | null; sentAfter: () => number } {
  let answeredAt: number | null = null;
  let sentAfter = 0;
  page.on("request", (request) => {
    if (answeredAt !== null && request.method() === "POST" && request.headers()["next-action"]) sentAfter += 1;
  });
  page.on("response", (response) => {
    const request = response.request();
    if (answeredAt === null && request.method() === "POST" && request.headers()["next-action"]) answeredAt = Date.now();
  });
  return { answeredAt: () => answeredAt, sentAfter: () => sentAfter };
}

function seedCase() {
  // Same shape as «Testfall C-F1G» of field-57014a-f1-guard.spec.ts (synthetic, Testteam C, assessment recorded).
  psql(`insert into public.cases (organization_id, id, created_at, name, first_name, last_name, region, plz, status, urgency,
                                  bedarf, care_needs, next_step, assigned_team, assigned_team_id, needs_assessment_done_at)
        values ('${ORG_C}', '${UX_CASE}', private.now() - interval '30 days', '${UX_CASE_NAME}', 'Testfall', 'C-GUX',
                'Basel-Stadt', '4052', 'laufend', 'mittel', 'Grundpflege', array['Grundpflege'], 'Laufende Versorgung',
                'Testteam C', '${TEAM_C}', private.now() - interval '29 days')
        on conflict (id) do nothing;`);
}

test.describe("F1-GUARD-UX UXR-426: /team shift offers are held per order", () => {
  test.beforeAll(() => seedCase());
  test.afterAll(() => {
    releaseLock();
  });

  test("390 px: after an ok take with a late render, the taken offer is held and named, the other offer stays usable", async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "kundebs.test@navora.test");
    const whenA = await orderShift(page, zurichDay(Date.now(), 38));
    const whenB = await orderShift(page, zurichDay(Date.now(), 39));
    await page.context().clearCookies();

    await signIn(page, "pflegebs.test@navora.test");
    await page.goto("/team");
    const cardA = page.getByTestId("shift-offer-card").filter({ hasText: whenA }).last();
    const cardB = page.getByTestId("shift-offer-card").filter({ hasText: whenB }).last();
    await expect(cardA.getByTestId("shift-offer-tag")).toHaveText("Neues Angebot");
    await expect(cardB.getByTestId("shift-offer-tag")).toHaveText("Neues Angebot");
    const takeA = cardA.getByRole("button", { name: /^Übernehmen mit / });
    const takeB = cardB.getByRole("button", { name: /^Übernehmen mit / });
    await expect(takeA).toBeEnabled();
    await expect(takeB).toBeEnabled();
    const actions = watchActions(page);

    const lock = await holdLock("public.assessment_instruments", LOCK_SECONDS);
    try {
      await takeA.click();
      await expect.poll(() => actions.answeredAt(), { timeout: 10_000, message: "the take of A is answered" }).not.toBeNull();
      // The late render is real on this fixture: A still shows the offer, now marked and held.
      await expect(cardA.getByTestId("shift-offer-tag")).toHaveText("Neues Angebot");
      const lineA = cardA.getByTestId("write-committed");
      await expect(lineA).toHaveText(/^Übernahme gespeichert\. Die Anzeige wird aktualisiert/);
      await expect(lineA).not.toContainText("Bis dahin sind die Aktionen in diesem Bereich gesperrt.");
      await expect(takeA).toBeDisabled();
      await expect(cardA.getByRole("button", { name: "Ablehnen" })).toBeDisabled();
      // UXR-426: B is not held and carries no line.
      await expect(cardB.getByTestId("write-committed")).toHaveCount(0);
      await expect(takeB).toBeEnabled();
      await expect(cardB.getByRole("button", { name: "Ablehnen" })).toBeEnabled();
      expect(actions.sentAfter(), "nothing sent for A again").toBe(0);

      // B's take while A's render is still late. Whether the browser sends it at once or after A's render is the
      // framework's action queue; the contract is that B is offered and stored once. When it went out is logged.
      const tappedB = Date.now();
      await takeB.click();
      await expect.poll(() => actions.sentAfter(), { timeout: (LOCK_SECONDS + 15) * 1000, message: "the take of B is sent" }).toBe(1);
      console.log(`[f1-guard-ux] take of B sent ${Date.now() - tappedB} ms after the tap (lock ${LOCK_SECONDS} s)`);
    } finally {
      releaseLock();
      lock.kill();
    }

    // Once the render lands, both offers show their stored take and no line is left.
    await expect(cardA.getByTestId("shift-offer-tag")).toHaveText("Übernommen", { timeout: (LOCK_SECONDS + 15) * 1000 });
    await expect(cardB.getByTestId("shift-offer-tag")).toHaveText("Übernommen", { timeout: 15_000 });
    await expect(page.getByTestId("shift-offers").getByTestId("write-committed")).toHaveCount(0);
    expect(actions.sentAfter(), "exactly one request after the first answer: B's take").toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("390 px: the care plan stays section-wide and its line says so (UXR-426 variant 2)", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, "teamc.test@navora.test");
    await page.goto("/team");
    const card = page.getByRole("article", { name: new RegExp(`Fall ${UX_CASE_NAME}`) });
    await card.getByRole("button", { name: "Leistung hinzufügen" }).click();
    const form = card.getByRole("form", { name: "Leistung hinzufügen" });
    await form.getByLabel("Leistung", { exact: true }).fill("Synthetisch: Körperpflege (F1-GUARD-UX)");
    await form.getByLabel("Kategorie").selectOption("C");
    await form.getByLabel("Minuten pro Einsatz").fill("20");
    await form.getByLabel("Häufigkeit").fill("1x täglich");
    await form.getByLabel("Überprüfung am").fill(zurichDay(Date.now(), 60));
    const actions = watchActions(page);

    const lock = await holdLock("public.assessment_instruments", LOCK_SECONDS);
    try {
      await form.getByRole("button", { name: "Leistung speichern" }).click();
      await expect.poll(() => actions.answeredAt(), { timeout: 10_000, message: "the care plan line is answered" }).not.toBeNull();
      const line = card.getByTestId("write-committed");
      await expect(line).toHaveText(`Leistung gespeichert. Die Anzeige wird aktualisiert … ${HOLD_SENTENCE}`);
      // The whole care plan is held: a further line cannot be started until the stored one is shown.
      await expect(card.getByRole("button", { name: "Leistung hinzufügen" })).toBeDisabled();
      expect(actions.sentAfter(), "nothing sent again").toBe(0);
    } finally {
      releaseLock();
      lock.kill();
    }
    await expect(card.getByText("Synthetisch: Körperpflege (F1-GUARD-UX)", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(card.getByTestId("write-committed")).toHaveCount(0);
    await expect(card.getByRole("button", { name: "Leistung hinzufügen" })).toBeEnabled();
  });
});
