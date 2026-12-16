import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// PROBE for FIELD-NO-NET (#2694, UXR-444), do not merge. Without a connection the app's own buttons leave /field, and
// what she typed is gone. Each case asks one thing: is the page still there, with her text in its field?
// Synthetic data only; local Supabase only (port 54322). Fixed, checkable rule; no AI.
//
// Two kinds of «no connection»: the browser knows it (`context.setOffline`), or it reports a connection and every request
// to the app fails (`page.route` … `abort`; `navigator.onLine` stays true).
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const visit = (n: number, start: string, end: string) => ({ id: `00000000-0000-4000-a000-0000000f7b${String(n).padStart(2, "0")}`, start, end });
const V = {
  card: visit(1, "10:01", "10:04"),
  silent: visit(2, "10:06", "10:09"),
  step: visit(3, "10:11", "10:14"),
  stepTap: visit(4, "10:16", "10:19"),
  errorPage: visit(5, "10:21", "10:24"),
  cardReload: visit(6, "10:26", "10:29"),
  tab: visit(7, "10:31", "10:34"),
};
type Visit = (typeof V)[keyof typeof V];
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const LOCK_TAG = "field-no-net-lock";

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-NO-NET fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

const STARTED_AT = `greatest(private.now() - interval '40 minutes',
  (date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich'))`;

function seed(v: Visit) {
  psql(`begin;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
            (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
            'started', 3, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${NURSE_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'started');
    commit;`);
}

/** A second session that holds the lock every /field render waits for (as in field-text-keep.spec.ts). */
async function holdLock(): Promise<ChildProcess> {
  const child = spawn("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c",
    `set application_name = '${LOCK_TAG}'; begin; lock table public.visit_observations in access exclusive mode; select pg_sleep(90); commit;`], { stdio: "ignore" });
  for (let i = 0; i < 50; i += 1) {
    if (psql(`select count(*) from pg_locks l join pg_stat_activity a on a.pid = l.pid
              where a.application_name = '${LOCK_TAG}' and l.relation = 'public.visit_observations'::regclass and l.granted`) !== "0") return child;
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("FIELD-NO-NET fixture: the lock was not taken within 5 s");
}
const releaseLock = () => psql(`select count(pg_terminate_backend(pid)) from pg_stat_activity where application_name = '${LOCK_TAG}'`);

async function openField(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/field");
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
}

const cardOf = (page: Page, v: Visit): Locator => page.getByRole("article", { name: new RegExp(`${v.start} – ${v.end}`) });
const newNote = (card: Locator): Locator => card.getByLabel("Neue Beobachtung");
const storedNotes = (v: Visit) => psql(`select count(*) from public.visit_observations where visit_id = '${v.id}'`);

/** The tab still shows the app and not the browser's own error page. */
async function expectStillInApp(page: Page, after: string) {
  await page.waitForTimeout(3_000); // the app leaves the page only after its own read has failed
  expect(await page.evaluate(() => document.location.href), `${after}: the app left the page`).toContain("/field");
}

test.describe("FIELD-NO-NET probe: without a connection, /field stays and keeps her text", () => {
  test.beforeAll(() => Object.values(V).forEach(seed));
  test.afterEach(() => {
    releaseLock();
  });

  test("390 px, A: offline, «Beobachtung speichern»: the card and the text stay", async ({ page, context }) => {
    const text = "Synthetisch: Haut reizlos (FNN A).";
    await openField(page);
    const card = cardOf(page, V.card);
    await newNote(card).fill(text);
    await context.setOffline(true);
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    await expectStillInApp(page, "save without a connection");
    await expect(newNote(card)).toHaveValue(text);
    await expect(card.getByTestId("step-interrupted")).toContainText("nicht bestätigt");
    expect(storedNotes(V.card)).toBe("0");
  });

  test("390 px, B: the browser reports a connection, but every request fails: the card and the text stay", async ({ page }) => {
    const text = "Synthetisch: Haut reizlos (FNN B).";
    await openField(page);
    const card = cardOf(page, V.silent);
    await newNote(card).fill(text);
    await page.route("**/*", (route) => route.abort("connectionfailed"));
    expect(await page.evaluate(() => navigator.onLine), "the fixture: the browser reports a connection").toBe(true);
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    await expectStillInApp(page, "save with a dead connection");
    await expect(newNote(card)).toHaveValue(text);
    expect(storedNotes(V.silent)).toBe("0");
  });

  test("390 px, C: offline, «Pause» at one visit: the note she is writing at another visit stays", async ({ page, context }) => {
    const text = "Synthetisch: hat gut gegessen (FNN C).";
    await openField(page);
    await newNote(cardOf(page, V.step)).fill(text);
    await context.setOffline(true);
    await cardOf(page, V.stepTap).getByRole("button", { name: "Pause", exact: true }).click();
    await expectStillInApp(page, "a step without a connection");
    await expect(newNote(cardOf(page, V.step))).toHaveValue(text);
    expect(psql(`select status from public.care_visits where id = '${V.stepTap.id}'`), "nothing was stored").toBe("started");
  });

  test("390 px, D: the error page holds her text, offline, «Erneut laden»: the error page stays", async ({ page, context }) => {
    test.setTimeout(120_000);
    const text = "Synthetisch: Verband trocken (FNN D).";
    await openField(page);
    const card = cardOf(page, V.errorPage);
    const lock = await holdLock();
    try {
      await card.getByRole("button", { name: "Pause", exact: true }).click();
      await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 5_000 });
      await newNote(card).fill(text);
      await expect(page.getByTestId("route-error"), "the fixture: the first read failed").toBeVisible({ timeout: 25_000 });
      await expect(page.getByTestId("stale-view-text"), "the fixture: the automatic reload failed too").toHaveText(
        "Deine Änderung wurde gespeichert. Die Ansicht ist nicht aktuell.", { timeout: 30_000 });
    } finally {
      releaseLock();
      lock.kill();
    }
    await expect(page.getByTestId("unsent-held"), "the fixture: the page promises to keep her text").toBeVisible();
    const again = page.getByTestId("route-error").getByRole("button", { name: "Erneut laden" });
    await context.setOffline(true);
    await again.click();
    await expectStillInApp(page, "«Erneut laden» without a connection");
    await expect(page.getByTestId("unsent-held")).toBeVisible();
    await context.setOffline(false);
    await again.click();
    await expect(newNote(card)).toHaveValue(text, { timeout: 20_000 });
    expect(storedNotes(V.errorPage)).toBe("0");
  });

  // Two parts. The first is a control and must be green: one lost request, then the connection is back.
  test("390 px, E: the save is lost once, the connection is back, then the card's own «Seite neu laden»: the text stays", async ({ page }) => {
    const text = "Synthetisch: Blutdruck nicht gemessen (FNN E).";
    await openField(page);
    const card = cardOf(page, V.cardReload);
    await newNote(card).fill(text);
    let cut = 0;
    await page.route((url) => url.pathname === "/field", (route) => {
      if (cut > 0 || route.request().method() !== "POST") return route.fallback();
      cut += 1;
      return route.abort("failed");
    });
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    const alert = card.getByTestId("step-interrupted");
    await expect(alert, "control: the card says that the result is not confirmed").toContainText("nicht bestätigt");
    await expectStillInApp(page, "control");
    await expect(newNote(card), "control: the text is still in its field").toHaveValue(text);
    expect(cut, "control: one request was lost").toBe(1);
    await alert.getByRole("button", { name: "Seite neu laden" }).click();
    await page.waitForTimeout(3_000);
    await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
    await expect(newNote(card), "the button the card recommends deletes her text").toHaveValue(text);
  });

  test("390 px, F: offline, another tab of the main menu: the app does not disappear", async ({ page, context }) => {
    const text = "Synthetisch: Besuch der Tochter (FNN F).";
    await openField(page);
    const card = cardOf(page, V.tab);
    await newNote(card).fill(text);
    await context.setOffline(true);
    await page.getByTestId("tab-bar").locator('a[href="/team"]').click();
    await expectStillInApp(page, "a menu tap without a connection");
    await expect(newNote(card)).toHaveValue(text);
  });
});
