import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// F1-FOCUS-ROW (UXR-423; placed by `po` after F1-FOCUS #2374, *Active now* 2026-12-10). Red first: probe #2432 (head
// `8fda2af6`, `ci` 48522796579, `e2e` job 149069630726: the two UXR-423 cases failed on the F1-FOCUS code). Contract
// approved by `po` 2026-12-10 12:39 (HOW 1-6). Package branch `feature/field-57014a-f1-focus-row` keeps those two cases
// unchanged in their assertions and adds the UXR-430/UXR-431 case (card heading scrolled into view when focused).
//
// Target (HOW, `eng`, from `uxa` UXR-423 and the 10:45 gate answer on #2374):
//   1. While the correction form of a time-line row is open, an empty `role="status"` region `correction-committed-region`
//      is mounted in that row (before the submitting tap); the row guard line appears inside it after an ok answer.
//   2. When the form closes («Abbrechen», or an ok «Korrektur speichern»), focus does not fall to <body>: it moves to
//      «Korrigieren» if shown, else to the row's own label element (`tabIndex=-1`); never into the live region.
//
// Slow render made as in field-57014a-f1-corr-row-guard.spec.ts (lock on `public.quality_event_types`, read by every
// /field render, written by no command of this flow), so the row guard is on screen when focus is checked.
//
// Fixture: local Supabase only (port 54322), Testorganisation C (Testteam C, Testfall C1), two own `started` visits today
// at 00:35 and 01:40 (F1 22:00, F1-CORR 22:30, F1-GUARD 01:10 and 02:10/02:45, repeat 03:20/03:50, F1-FOCUS 04:30/05:00/
// 05:30; FIELD-ERR-F1/F2 07:00 … 21:50). Synthetic only. The lock holder is ended in afterAll in any case. Fixed screen
// states; no rule, no AI.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const VISITS = {
  cancel: { id: "00000000-0000-4000-a000-0000000f1f04", start: "00:35", end: "00:50" },
  correct: { id: "00000000-0000-4000-a000-0000000f1f05", start: "01:40", end: "01:55" },
  // UXR-430: a started card whose «Einsatz abschliessen» leads to the card guard (06:40, no other spec of org C uses it).
  tall: { id: "00000000-0000-4000-a000-0000000f1f06", start: "06:40", end: "06:55" },
} as const;
const LOCK_TAG = "field-57014a-f1-focus-row-lock";
const REASON = "Synthetische Korrektur F1-FOCUS-ROW";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-FOCUS-ROW fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

// Same start-event rule as the F1-CORR fixture (VIS1 0089: never a start on the day before the visit).
const STARTED_AT = `greatest(private.now() - interval '40 minutes',
  (date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich'))`;

function seed() {
  const rows = Object.values(VISITS);
  psql(`begin;
    ${rows.map((v) => `
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
            (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
            'started', 15, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${NURSE_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'started');`).join("\n")}
    commit;`);
}

async function holdLock(seconds: number): Promise<ChildProcess> {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-FOCUS-ROW fixture: only the local Supabase database (port 54322)");
  const child = spawn("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c",
    `set application_name = '${LOCK_TAG}'; begin; lock table public.quality_event_types in access exclusive mode;
     select pg_sleep(${seconds}); commit;`], { stdio: "ignore" });
  for (let i = 0; i < 50; i += 1) {
    const held = psql(`select count(*) from pg_locks l join pg_stat_activity a on a.pid = l.pid
                       where a.application_name = '${LOCK_TAG}' and l.relation = 'public.quality_event_types'::regclass and l.granted`);
    if (held !== "0") return child;
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("F1-FOCUS-ROW fixture: the lock was not taken within 5 s");
}

const releaseLock = () =>
  psql(`select count(pg_terminate_backend(pid)) from pg_stat_activity where application_name = '${LOCK_TAG}'`);

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/** Opens the «Gestartet» row of the card's time line and its correction form, by keyboard. */
async function openRowForm(page: Page, slot: { start: string; end: string }): Promise<{ row: Locator }> {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.goto("/field");
  const card = page.getByRole("article", { name: new RegExp(`${slot.start} – ${slot.end}`) });
  await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
  await card.getByText("Zeiten ansehen und korrigieren").click();
  const row = card.getByRole("list", { name: "Zeitverlauf" }).getByRole("listitem").filter({ hasText: "Gestartet" });
  const open = row.getByRole("button", { name: "Korrigieren" });
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(row.getByLabel("Richtige Uhrzeit")).toBeVisible();
  return { row };
}

/** Where focus is, in words for the failure message. */
const activeDescription = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return "body";
    return `${a.tagName.toLowerCase()}${a.getAttribute("data-testid") ? `[${a.getAttribute("data-testid")}]` : ""} «${(a.textContent ?? "").trim().slice(0, 40)}»`;
  });

/** True when focus is inside `row` and not inside a live region. */
const focusInRowNotRegion = (row: Locator) =>
  row.evaluate((el) => {
    const a = document.activeElement;
    if (!a || a === document.body || !el.contains(a)) return false;
    return a.closest('[role="status"]') === null;
  });

test.describe("F1-FOCUS-ROW: focus and announcement when a time-line row's correction form closes", () => {
  test.beforeAll(() => seed());
  test.afterAll(() => {
    releaseLock();
  });

  test("keyboard: «Abbrechen» does not drop focus to <body>", async ({ page }) => {
    const { row } = await openRowForm(page, VISITS.cancel);
    await row.getByRole("button", { name: "Abbrechen" }).focus();
    await page.keyboard.press("Enter");
    await expect(row.getByLabel("Richtige Uhrzeit")).toHaveCount(0);
    expect(await activeDescription(page), "focus after «Abbrechen»").not.toBe("body");
    expect(await focusInRowNotRegion(row), "focus stays in the row, never in the live region").toBe(true);
  });

  test("keyboard: the region is there before the submit; after an ok answer focus stays in the row", async ({ page }) => {
    test.setTimeout(120_000);
    const newTime = psql(`select to_char((occurred_at + interval '1 minute') at time zone 'Europe/Zurich', 'HH24:MI')
      from public.visit_events where visit_id = '${VISITS.correct.id}' and event_type = 'started'`);
    test.skip(newTime < "00:02", "too close to midnight in Zurich for a same-day correction");
    const { row } = await openRowForm(page, VISITS.correct);

    // UXR-423 (1): mounted while the form is open, before the submitting tap, empty, a status region.
    const region = row.getByTestId("correction-committed-region");
    await expect.soft(region, "row region mounted before the submit").toHaveCount(1);
    await expect.soft(region).toHaveAttribute("role", "status");
    await expect.soft(region).toHaveText("");

    await row.getByLabel("Richtige Uhrzeit").fill(newTime);
    await row.getByLabel("Begründung").fill(REASON);
    const lock = await holdLock(20);
    try {
      await row.getByRole("button", { name: "Korrektur speichern" }).focus();
      await page.keyboard.press("Enter");
      await expect(row.getByTestId("correction-committed")).toBeVisible({ timeout: 10_000 });
      expect(
        psql(`select count(*) from public.visit_time_corrections where visit_id = '${VISITS.correct.id}' and reason = '${REASON}'`),
        "the correction is stored",
      ).toBe("1");
      // UXR-423 (1): the line appears inside the region that was mounted before the tap.
      await expect.soft(region.getByTestId("correction-committed")).toHaveCount(1);
      // UXR-423 (2): the form is gone and focus did not fall to <body>.
      await expect(row.getByLabel("Richtige Uhrzeit")).toHaveCount(0);
      expect(await activeDescription(page), "focus after the ok correction").not.toBe("body");
      expect(await focusInRowNotRegion(row), "focus stays in the row, never in the live region").toBe(true);
    } finally {
      releaseLock();
      lock.kill();
    }
    await expect(row).toContainText("korrigiert", { timeout: 20_000 });
  });

  test("UXR-430/431: a card heading above the viewport is scrolled into view when the guard focuses it (390 × 844)", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    await page.goto("/field");
    const card = page.getByRole("article", { name: new RegExp(`${VISITS.tall.start} – ${VISITS.tall.end}`) });
    await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
    const button = card.getByRole("button", { name: "Einsatz abschliessen" });
    await expect(button).toBeVisible();
    const heading = card.locator("h2").first();

    // Test-only: room below the page (a spacer outside the app's content), then focus the button without scrolling and
    // scroll so the card heading lies just above the viewport, as on a tall card read from its bottom.
    const placed = await page.evaluate(({ start, end }) => {
      const article = [...document.querySelectorAll("article")].find((a) => (a.getAttribute("aria-label") ?? "").includes(`${start} – ${end}`));
      const h2 = article?.querySelector("h2");
      const b = [...(article?.querySelectorAll("button") ?? [])].find((x) => x.textContent?.trim() === "Einsatz abschliessen");
      if (!h2 || !b) return null;
      const spacer = document.createElement("div");
      spacer.style.height = "2000px";
      spacer.setAttribute("data-test-spacer", "uxr-430");
      document.body.appendChild(spacer);
      b.focus({ preventScroll: true });
      window.scrollTo(0, h2.getBoundingClientRect().bottom + window.scrollY + 4);
      return { headingBottom: h2.getBoundingClientRect().bottom, buttonFocused: document.activeElement === b };
    }, VISITS.tall);
    expect(placed, "card heading and «Einsatz abschliessen» found").not.toBeNull();
    expect(placed?.buttonFocused, "«Einsatz abschliessen» focused").toBe(true);
    expect(placed?.headingBottom ?? 0, "precondition: the heading lies above the viewport").toBeLessThan(0);

    const lock = await holdLock(20);
    try {
      await page.keyboard.press("Enter");
      await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 10_000 });
      await expect(heading, `focus after the guard replaced the button: ${await activeDescription(page)}`).toBeFocused();
      const rect = await heading.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, height: window.innerHeight };
      });
      expect(rect.top, "UXR-430: heading top inside the viewport").toBeGreaterThanOrEqual(0);
      expect(rect.bottom, "UXR-430: heading bottom inside the viewport").toBeLessThanOrEqual(rect.height);
      // UXR-431: the shared focus look on the focused heading.
      await expect(heading).toHaveClass(/(^|\s)outline-none(\s|$)/);
      await expect(heading).toHaveClass(/focus-visible:ring-emerald-900/);
    } finally {
      releaseLock();
      lock.kill();
    }
    expect(psql(`select status from public.care_visits where id = '${VISITS.tall.id}'`), "the write is stored").toBe("completed");
  });
});
