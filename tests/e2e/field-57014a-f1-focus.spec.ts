import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// FIELD-57014a-F1-FOCUS (UXR-421; `eng` contract input on #2359, comment 7547592693; placed by `po` 2026-12-09 11:39).
// Red first: probe #2371 (head `3b1dd8f1`, `ci` 48290060876, `e2e` job 148254867062: these three tests failed on the F1
// code, no `step-committed-region`). Package branch `feature/field-57014a-f1-focus` carries the same spec unchanged in
// its assertions, plus the fix in `committed-line.tsx` and `field-client.tsx`.
//
// Target (HOW, `eng`):
//   1. `CommittedLine` always renders an empty live region `step-committed-region` (`role="status"`), mounted before the
//      act; the visible guard (`step-committed`) is rendered inside it.
//   2. On the first show of the guard, focus moves to the card's heading (`h2`, `tabIndex=-1`), and only where focus was
//      on <body> or inside this card's <article>; it is never taken from elsewhere.
//
// Slow render made as in field-57014a-f1-card-guard.spec.ts: a second local session holds an ACCESS EXCLUSIVE lock on
// `public.quality_event_types` (read by every /field render, written by no command of this flow) for LOCK_SECONDS.
//
// Fixture: local Supabase only (port 54322), Testorganisation C (Testteam C, Testfall C1), three own visits today in
// status `started` at 04:30, 05:00 and 05:30 (F1 uses 22:00, F1-CORR 22:30, F1-GUARD 01:10, F1-GUARD repeat 03:20 and
// 03:50; FIELD-ERR-F1/F2 use 07:00 … 21:50). Moved from 22:30/23:00/23:30 at the merge-up of 2026-12-10: F1-CORR's
// 22:30 visit on the same case made the card locator match two articles (`e2e` job 149000386788). Synthetic only.
// The lock holder is ended in afterAll in any case. No fixed rule, no AI; fixed screen states only.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const VISITS = {
  keyboard: { id: "00000000-0000-4000-a000-0000000f1f01", start: "04:30", end: "04:55" },
  elsewhere: { id: "00000000-0000-4000-a000-0000000f1f02", start: "05:00", end: "05:25" },
  inTime: { id: "00000000-0000-4000-a000-0000000f1f03", start: "05:30", end: "05:55" },
} as const;
const LOCK_TAG = "field-57014a-f1-focus-lock";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-57014a-F1-FOCUS fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

// Same start-event rule as field-57014a-f1-card-guard.spec.ts (VIS1 0089: never a start on the day before the visit).
const STARTED_AT = `greatest(private.now() - interval '40 minutes',
  (date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich'))`;

function seed() {
  const rows = Object.values(VISITS)
    .map((v) => `insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start,
                   time_end, services_provided, billable, status, planned_minutes_a, responsible_user_id)
      values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
              (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
              'started', 25, '${NURSE_ID}')
      on conflict (id) do nothing;
      insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
      select '${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${NURSE_ID}', 'start_visit'
      where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'started');`)
    .join("\n");
  psql(`begin;\n${rows}\ncommit;`);
}

/** A second session that holds the lock for `seconds`; resolves once the lock is taken. */
async function holdLock(seconds: number): Promise<ChildProcess> {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-57014a-F1-FOCUS fixture: only the local Supabase database (port 54322)");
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
  throw new Error("FIELD-57014a-F1-FOCUS fixture: the lock was not taken within 5 s");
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

async function openCard(page: Page, slot: { start: string; end: string }): Promise<{ card: Locator; button: Locator }> {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.goto("/field");
  const card = page.getByRole("article", { name: new RegExp(`${slot.start} – ${slot.end}`) });
  await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
  const button = card.getByRole("button", { name: "Einsatz abschliessen" });
  await expect(button).toBeVisible();
  return { card, button };
}

/** Where focus is, in words for the failure message. */
const activeDescription = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return "body";
    return `${a.tagName.toLowerCase()}${a.getAttribute("data-testid") ? `[${a.getAttribute("data-testid")}]` : ""} «${(a.textContent ?? "").trim().slice(0, 40)}»`;
  });

test.describe("FIELD-57014a-F1-FOCUS: focus and announcement when the card guard replaces the tapped button", () => {
  test.beforeAll(() => seed());
  test.afterAll(() => {
    releaseLock();
  });

  test("keyboard: the empty region is there before the tap; focus lands on the card heading; the reload button is reachable", async ({ page }) => {
    test.setTimeout(150_000);
    // The guard's phases run on page timers (6 s reload bound, then 8 s to «stale»). The locked read ends with the role's
    // statement timeout (`57014`, about 6 s, `e2e` job 148287919034), after which the carried render arrives and the
    // guard correctly disappears, so in real time the stale phase is never reached on this fixture. A controlled page
    // clock (time flows naturally; only the guard's two phase timers are advanced on purpose) reaches it inside the lock.
    await page.clock.install();
    const { card, button } = await openCard(page, VISITS.keyboard);
    const region = card.getByTestId("step-committed-region");
    const heading = card.locator("h2").first();

    // Mounted before the act, empty, a status region (announced politely when the guard text appears in it).
    await expect(region).toHaveCount(1);
    await expect(region).toHaveAttribute("role", "status");
    await expect(region).toHaveText("");

    const lock = await holdLock(30);
    try {
      await button.focus();
      await page.keyboard.press("Enter");
      await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 10_000 });
      await expect(region).toContainText("Abschluss gespeichert.");
      await expect(region.getByTestId("step-committed")).toHaveCount(1);
      await expect(heading, `focus after the guard replaced the button: ${await activeDescription(page)}`).toBeFocused();

      // Stale phase (6 s reload bound + 8 s): from the heading, Tab reaches «Seite neu laden» before leaving the card.
      // Each phase timer is set by an effect after the previous phase rendered, so the clock is advanced once per phase.
      const guard = card.getByTestId("step-committed");
      await page.clock.fastForward(6_500);
      await expect(guard).toHaveAttribute("data-phase", "reloaded", { timeout: 3_000 });
      await page.clock.fastForward(8_500);
      await expect(guard).toHaveAttribute("data-phase", "stale", { timeout: 3_000 });
      const reload = card.getByTestId("step-committed-reload");
      await expect(reload).toBeVisible({ timeout: 3_000 });
      await heading.focus();
      let reached = false;
      for (let i = 0; i < 80 && !reached; i += 1) {
        await page.keyboard.press("Tab");
        const where = await page.evaluate(() => {
          const a = document.activeElement;
          const article = a?.closest("article");
          return { testId: a?.getAttribute("data-testid") ?? null, label: article?.getAttribute("aria-label") ?? null };
        });
        if (where.testId === "step-committed-reload") reached = true;
        else expect(where.label ?? "", "Tab left the card before «Seite neu laden»").toMatch(new RegExp(`${VISITS.keyboard.start} – ${VISITS.keyboard.end}`));
      }
      expect(reached, "«Seite neu laden» reached by Tab from the card heading").toBe(true);
    } finally {
      releaseLock();
      lock.kill();
    }
    expect(psql(`select status from public.care_visits where id = '${VISITS.keyboard.id}'`), "the write is stored").toBe("completed");
    await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen", { timeout: 20_000 });
    await expect(region).toHaveText("");
  });

  test("negative: focus moved outside the card before the guard shows stays there", async ({ page }) => {
    test.setTimeout(120_000);
    const { card } = await openCard(page, VISITS.elsewhere);
    const lock = await holdLock(15);
    try {
      // Tap and move focus away in one synchronous step, so the move happens before any answer (deterministic).
      const outside = await page.evaluate(({ start, end }) => {
        const article = [...document.querySelectorAll("article")].find((a) => (a.getAttribute("aria-label") ?? "").includes(`${start} – ${end}`));
        const button = [...(article?.querySelectorAll("button") ?? [])].find((b) => b.textContent?.trim() === "Einsatz abschliessen");
        const target = [...document.querySelectorAll<HTMLElement>("a[href], button")].find((el) => !article?.contains(el) && el.offsetParent !== null);
        if (!button || !target) return null;
        target.setAttribute("data-focus-probe", "outside");
        button.click();
        target.focus();
        return target.textContent?.trim() ?? "";
      }, VISITS.elsewhere);
      expect(outside, "an element outside the card to move focus to").not.toBeNull();
      await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 10_000 });
      await expect(card.getByTestId("step-committed-region")).toContainText("Abschluss gespeichert.");
      await expect(page.locator('[data-focus-probe="outside"]'), `focus taken by the guard: ${await activeDescription(page)}`).toBeFocused();
    } finally {
      releaseLock();
      lock.kill();
    }
    await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen", { timeout: 20_000 });
  });

  test("negative: when the render arrives in time, the region ends empty and focus is not put into it", async ({ page }) => {
    test.setTimeout(90_000);
    const { card, button } = await openCard(page, VISITS.inTime);
    const region = card.getByTestId("step-committed-region");
    await expect(region).toHaveCount(1);
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen", { timeout: 20_000 });
    await expect(card.getByTestId("step-committed")).toHaveCount(0);
    await expect(region).toHaveText("");
    const inRegion = await page.evaluate(() => Boolean(document.activeElement?.closest('[data-testid="step-committed-region"]')));
    expect(inRegion, "focus inside the live region").toBe(false);
  });
});
