import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Locator, type Page, type Request } from "@playwright/test";

// GUARD-NO-PILEUP (brief docs/agents/briefs/GUARD-NO-PILEUP.md), criterion 1: while the page read carried by the answer
// of a tap is still running, the page starts no second full read by itself. Red on the base (probe #2679, `e2e` job
// 153234925524): the card guard asked its reload 6 s after the answer, whatever the first read did.
// Further criteria: a read that ended with the old state brings exactly one reload; two saved acts at two places share
// one (AUT-394). «Seite neu laden» while a read does not end is in field-57014a-f1-focus.spec.ts (page clock).
//
// The slow read is made as in field-57014a-f1-card-guard.spec.ts: a second database session locks
// `public.quality_event_types`, which every /field render reads and no command of this flow writes. The read ends with
// the role's statement timeout (8 s) or with the lock, so it always outlasts the 6 s of the guard.
// A read that «ended with the old state» is made by taking the page out of the command's answer (`answersWithoutPage`).
//
// A read that fails is made by locking `public.visit_observations`: /field reads it and throws without it (`57014` after
// 8 s), and «Pause» does not write it. The error page of /field then reloads once by itself, only after a saved step
// (PO decision 2026-12-16 09:50, option A).
//
// Fixture: local Supabase only (port 54322), five own visits today in Testorganisation C. Synthetic only.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const VISITS = {
  slow: { id: "00000000-0000-4000-a000-0000000f1a10", start: "06:00", end: "06:25" },
  old: { id: "00000000-0000-4000-a000-0000000f1a11", start: "00:10", end: "00:30" },
  two: { id: "00000000-0000-4000-a000-0000000f1a12", start: "02:36", end: "02:44" },
  failsOnce: { id: "00000000-0000-4000-a000-0000000f1a13", start: "04:17", end: "04:27" },
  failsTwice: { id: "00000000-0000-4000-a000-0000000f1a14", start: "04:57", end: "04:59" },
};
type Visit = (typeof VISITS)[keyof typeof VISITS];
const NOTE_TEXT = "Synthetisch: zweiter Ort auf der Seite (GUARD-NO-PILEUP).";
const PAUSE = "Pause";
const PAUSED = "Pausiert";
const LOCK_SECONDS = 15;
const LOCK_TAG = "guard-no-pileup-lock";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("GUARD-NO-PILEUP fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

// Same start-event rule as field-err-f2-step-interrupt.spec.ts (VIS1 0089: never a start on the day before the visit).
const STARTED_AT = `greatest(private.now() - interval '40 minutes',
  (date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich'))`;

function seed(visit: Visit) {
  psql(`begin;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${visit.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
            (private.now() at time zone 'Europe/Zurich')::date, '${visit.start}', '${visit.end}', array['Grundpflege'], false,
            'started', 25, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${visit.id}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${NURSE_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${visit.id}' and event_type = 'started');
    commit;`);
}

/** A second session that holds the lock on `table` for `seconds`; resolves once the lock is taken. */
async function holdLock(table = "public.quality_event_types", seconds = LOCK_SECONDS): Promise<ChildProcess> {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("GUARD-NO-PILEUP fixture: only the local Supabase database (port 54322)");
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
  throw new Error("GUARD-NO-PILEUP fixture: the lock was not taken within 5 s");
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

async function openCard(page: Page, visit: Visit): Promise<Locator> {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await page.goto("/field");
  const card = page.getByRole("article", { name: new RegExp(`${visit.start} – ${visit.end}`) });
  await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
  return card;
}

type Span = { start: number; end: number | null };

/** Records when each matching request starts and ends. */
function watch(page: Page, matches: (request: Request) => boolean): Map<Request, Span> {
  const seen = new Map<Request, Span>();
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/field" && matches(request)) seen.set(request, { start: Date.now(), end: null });
  });
  const ended = (request: Request) => {
    const entry = seen.get(request);
    if (entry) entry.end = Date.now();
  };
  page.on("requestfinished", ended);
  page.on("requestfailed", ended);
  return seen;
}

/** The full reads the page starts by itself: a client reload is a GET with the `rsc` header and no prefetch. */
const isReload = (request: Request) =>
  request.method() === "GET" && Boolean(request.headers()["rsc"]) && !request.headers()["next-router-prefetch"];

/**
 * The commands answer ok, but their answers carry no page: for the screen the first read has ended and the old state is
 * still shown. Row 0 of the answer keeps the command's result and loses the page data. Returns how many were changed, so
 * a different answer format in a later Next.js version fails the test instead of passing it silently.
 */
async function answersWithoutPage(page: Page): Promise<() => number> {
  let changed = 0;
  await page.route((url) => url.pathname === "/field", async (route) => {
    const request = route.request();
    if (request.method() !== "POST" || !request.headers()["next-action"]) return route.fallback();
    const response = await route.fetch();
    const headers = { ...response.headers() };
    if (!headers["x-action-revalidated"]) return route.fulfill({ response });
    for (const name of ["x-action-revalidated", "content-length", "content-encoding"]) delete headers[name];
    const body = (await response.text())
      .split("\n")
      .map((line) => {
        if (!line.startsWith("0:{")) return line;
        const row = JSON.parse(line.slice(2)) as Record<string, unknown>;
        if (!("f" in row) && !("t" in row)) return line;
        changed += 1;
        delete row.f;
        delete row.t;
        return `0:${JSON.stringify(row)}`;
      })
      .join("\n");
    return route.fulfill({ status: response.status(), headers, body });
  });
  return () => changed;
}

test.describe("GUARD-NO-PILEUP: the page's own reload", () => {
  test.beforeAll(() => Object.values(VISITS).forEach(seed));
  test.afterAll(() => {
    releaseLock();
  });

  test("390 px: no second full read starts before the first one has ended", async ({ page }) => {
    test.setTimeout(120_000);
    const card = await openCard(page, VISITS.slow);

    // The carried reads are the answers of the tap's own commands (`complete`, then the report draft). A signal poll is a
    // server action too, so only commands sent within 5 s of the tap count; the poll runs once a minute.
    let tappedAt = Number.POSITIVE_INFINITY;
    const carried = watch(page, (r) => r.method() === "POST" && Boolean(r.headers()["next-action"]) && Date.now() - tappedAt >= 0 && Date.now() - tappedAt < 5000);
    const reloads = watch(page, isReload);

    const lock = await holdLock();
    try {
      tappedAt = Date.now();
      await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
      await expect(card.getByTestId("step-committed")).toBeVisible();
      await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen", { timeout: 40_000 });
      await expect.poll(() => [...carried.values()].every((c) => c.end !== null), { timeout: 30_000 }).toBe(true);

      const reads = [...carried.values()].map((c) => ({ start: c.start - tappedAt, end: (c.end ?? 0) - tappedAt }));
      const own = [...reloads.values()].map((r) => r.start - tappedAt);
      const lastEnd = Math.max(...reads.map((r) => r.end));
      console.log(`GUARD-NO-PILEUP carried reads ${JSON.stringify(reads)}, own reloads ${JSON.stringify(own)}`);
      expect(psql(`select status from public.care_visits where id = '${VISITS.slow.id}'`), "the write is stored").toBe("completed");
      expect(reads.length, "the tap's own commands were seen").toBeGreaterThan(0);
      expect(lastEnd, "the fixture: the first read outlasts the guard's 6 s").toBeGreaterThan(6500);
      expect(own.filter((t) => t < lastEnd).length, "full reads the page started by itself while the first read was still running").toBe(0);
    } finally {
      releaseLock();
      lock.kill();
    }
  });

  test("390 px: the first read ended with the old state: exactly one reload, then the stored state", async ({ page }) => {
    test.setTimeout(90_000);
    const card = await openCard(page, VISITS.old);
    const changed = await answersWithoutPage(page);
    const reloads = watch(page, isReload);
    const tappedAt = Date.now();
    await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
    await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 15_000 });
    const shownAt = Date.now();
    await expect(card.getByTestId("visit-status"), "the fixture: the old state is still shown").toHaveText("Gestartet");
    await expect(card.getByRole("button", { name: "Einsatz abschliessen" }), "the old button stays hidden").toHaveCount(0);
    await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen", { timeout: 20_000 });
    expect(changed(), "the fixture: the answers carried a page").toBeGreaterThan(0);
    // Past every time limit of the guard (6 s + 8 s): no second reload follows.
    await page.waitForTimeout(Math.max(0, shownAt + 16_000 - Date.now()));
    const own = [...reloads.values()].map((r) => r.start - tappedAt);
    console.log(`GUARD-NO-PILEUP old state: own reloads ${JSON.stringify(own)}`);
    expect(own.length, "full reads the page started by itself").toBe(1);
    expect(own[0], "not before the 6 s").toBeGreaterThanOrEqual(6000);
  });

  test("390 px: two saved acts at two places share one reload", async ({ page }) => {
    test.setTimeout(120_000);
    const card = await openCard(page, VISITS.two);
    const observations = card.getByRole("region", { name: "Beobachtungen" });
    await observations.getByLabel("Neue Beobachtung").fill(NOTE_TEXT);
    const changed = await answersWithoutPage(page);
    const reloads = watch(page, isReload);
    await observations.getByRole("button", { name: "Beobachtung speichern" }).click();
    await expect(observations.getByTestId("write-committed")).toBeVisible({ timeout: 10_000 });
    await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
    await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 5_000 });
    // From here every read is slow, so the first place's reload still runs when the second place's 6 s end.
    const lock = await holdLock();
    try {
      expect(reloads.size, "the fixture: no reload before the lock").toBe(0);
      await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen", { timeout: 40_000 });
      await expect(observations.getByText(NOTE_TEXT)).toHaveCount(1);
      await page.waitForTimeout(3_000);
      const reads = [...reloads.values()].map((r) => (r.end ?? Date.now()) - r.start);
      console.log(`GUARD-NO-PILEUP two places: own reloads, duration ${JSON.stringify(reads)} ms`);
      expect(changed(), "the fixture: the answers carried a page").toBeGreaterThan(1);
      expect(reads.length, "full reads the page started by itself").toBe(1);
      expect(reads[0], "the fixture: the reload is slow").toBeGreaterThan(5000);
      expect(psql(`select count(*) from public.visit_observations where visit_id = '${VISITS.two.id}'`), "stored once").toBe("1");
    } finally {
      releaseLock();
      lock.kill();
    }
  });

  test("390 px: the first read fails after the 6 s: the error page reloads once and the cards are back", async ({ page }) => {
    test.setTimeout(90_000);
    const card = await openCard(page, VISITS.failsOnce);
    const reloads = watch(page, isReload);
    const lock = await holdLock("public.visit_observations", 40);
    try {
      const tappedAt = Date.now();
      await card.getByRole("button", { name: PAUSE, exact: true }).click();
      await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 5_000 });
      await expect(page.getByTestId("route-error"), "the fixture: the first read failed").toBeVisible({ timeout: 25_000 });
      expect(Date.now() - tappedAt, "the fixture: it failed after the guard's 6 s").toBeGreaterThan(6500);
      releaseLock();
      await expect(card.getByTestId("visit-status"), "the cards are back without a tap").toHaveText(PAUSED, { timeout: 20_000 });
      await expect(page.getByTestId("route-error")).toHaveCount(0);
      await page.waitForTimeout(3_000);
      expect(reloads.size, "full reads the page started by itself").toBe(1);
      expect(psql(`select count(*) from public.visit_events where visit_id = '${VISITS.failsOnce.id}' and to_status = 'paused'`), "stored once").toBe("1");
    } finally {
      releaseLock();
      lock.kill();
    }
  });

  test("390 px: the reload fails as well: the error page stays, no second try; without a saved step no try at all", async ({ page }) => {
    test.setTimeout(150_000);
    const card = await openCard(page, VISITS.failsTwice);
    const reloads = watch(page, isReload);
    const error = page.getByTestId("route-error");
    const lock = await holdLock("public.visit_observations", 60);
    try {
      await card.getByRole("button", { name: PAUSE, exact: true }).click();
      await expect(error, "the fixture: the first read failed").toBeVisible({ timeout: 25_000 });
      await expect.poll(() => reloads.size, { timeout: 5_000, message: "the one automatic reload" }).toBe(1);
      await expect.poll(() => [...reloads.values()].every((r) => r.end !== null), { timeout: 25_000 }).toBe(true);
      await page.waitForTimeout(8_000);
      expect(reloads.size, "no second automatic try").toBe(1);
      await expect(error).toBeVisible();
      await expect(error.getByRole("button", { name: "Erneut laden" })).toBeVisible();

      // The page is opened anew while the read still fails: no step was saved in this view, so nothing reloads by itself.
      await page.goto("/field");
      await expect(error).toBeVisible({ timeout: 25_000 });
      await page.waitForTimeout(3_000);
      expect(reloads.size, "no automatic reload without a saved step").toBe(1);
    } finally {
      releaseLock();
      lock.kill();
    }
    await error.getByRole("button", { name: "Erneut laden" }).click();
    await expect(card.getByTestId("visit-status")).toHaveText(PAUSED, { timeout: 20_000 });
  });
});
