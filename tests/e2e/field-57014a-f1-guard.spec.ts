import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// F1-GUARD (PO decision 2026-12-09 19:39, brief docs/agents/briefs/FIELD-57014.md): one committed-write guard for every
// /field and /team write site whose success reload `17f79539` (FIELD-57014a-F1 1/3) removed. Red first on the probe
// branch (base without the guard), at the two sites the contract names: «Gegenzeichnen» on /field and one /team site
// (here «Pausieren» of the case card, C1).
//
// Staging case: `staging-smoke` 48352132155 on 3d2b1f82, path 23 C5. `rpc/countersign_report` answered 200 and was
// stored; the /field render carried by the answer was late (two reads 500 with `57014`); the report kept «Unterschrieben –
// Gegenzeichnung offen» for 20 s without a mark, as if nothing had happened.
//
// How the late render is made (pattern of field-57014a-f1-corr-row-guard.spec.ts): a second database session holds an
// ACCESS EXCLUSIVE lock on a table every render of the page reads and the write itself does not touch, from just before
// the tap until LOCK_SECONDS later:
//   /field: `public.quality_event_types` (degrades to an empty list on error), 15 s, as in F1-CORR;
//   /team:  `public.assessment_instruments` (catalogue; throws on error), 5 s, below the local statement timeout of the
//           `authenticated` role, so the render waits and then lands instead of failing.
//
// Asserts the F1-GUARD target: after the answer, at no sample does the place of the write show its old state, unmarked,
// while neither the guard line (`write-committed`) nor another marker is on it. The timeline of samples is written to
// the job log. Then the stored state reaches the screen and the guard line is gone.
//
// Fixture: local Supabase only (port 54322), Testorganisation C (Testteam C). /field: one completed visit of Testfall C1
// today at 01:10–01:35 (F1 card guard 22:00, F1-CORR 22:30, screenshots 23:00/23:30, FIELD-ERR 07:00 … 21:50) whose
// report the care assistant signed and the team's registered nurse countersigns. /team: one own synthetic case
// «Testfall C-F1G» without visits, so a pause suspends nothing another spec uses. Synthetic only; rows are not removed
// (a local re-run needs `supabase db reset`, playwright.config.ts). The lock holders are ended in afterAll in any case.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const ASSISTANT_ID = "00000000-0000-4000-a000-000000000962";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const VISIT = "00000000-0000-4000-a000-0000000f1a05";
const SLOT = { start: "01:10", end: "01:35" };
const GUARD_CASE = "00000000-0000-4000-a000-0000000f1a06";
const GUARD_CASE_NAME = "Testfall C-F1G";
const LOCK_TAG = "f1-guard-lock";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-GUARD fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

// Same start-event rule as the F1-CORR fixture (VIS1 0089: never a start on the day before the visit).
const DAY_START = `(date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich')`;
const STARTED_AT = `greatest(private.now() - interval '40 minutes', ${DAY_START})`;
const COMPLETED_AT = `greatest(private.now() - interval '15 minutes', ${DAY_START} + interval '1 second')`;

function seed() {
  psql(`begin;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${VISIT}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
            (private.now() at time zone 'Europe/Zurich')::date, '${SLOT.start}', '${SLOT.end}', array['Grundpflege'], false,
            'completed', 25, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${VISIT}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${ASSISTANT_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${VISIT}' and event_type = 'started');
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${VISIT}', '${TEAM_C}', 'completed', 'started', 'completed', ${COMPLETED_AT}, '${ASSISTANT_ID}', 'complete_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${VISIT}' and event_type = 'completed');
    insert into public.visit_reports (organization_id, visit_id, case_id, team_id, version, status, snapshot, summary,
                                      performer_id, countersign_required, created_by, signed_by, signed_at)
    select '${ORG_C}', '${VISIT}', '${CASE_C1}', '${TEAM_C}', 1, 'signed', private.visit_report_snapshot('${VISIT}'),
           'Synthetisch: Grundpflege wie geplant (F1-GUARD).', '${ASSISTANT_ID}', true, '${ASSISTANT_ID}',
           '${ASSISTANT_ID}', private.now() - interval '10 minutes'
    where not exists (select 1 from public.visit_reports where visit_id = '${VISIT}');
    insert into public.cases (organization_id, id, created_at, name, first_name, last_name, region, plz, status, urgency,
                              bedarf, care_needs, next_step, assigned_team, assigned_team_id, needs_assessment_done_at)
    values ('${ORG_C}', '${GUARD_CASE}', private.now() - interval '30 days', '${GUARD_CASE_NAME}', 'Testfall', 'C-F1G',
            'Basel-Stadt', '4052', 'laufend', 'mittel', 'Grundpflege', array['Grundpflege'], 'Laufende Versorgung',
            'Testteam C', '${TEAM_C}', private.now() - interval '29 days')
    on conflict (id) do nothing;
    commit;`);
}

/** A second session that holds the lock on `table` for `seconds`; resolves once the lock is taken. */
async function holdLock(table: string, seconds: number): Promise<ChildProcess> {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-GUARD fixture: only the local Supabase database (port 54322)");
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
  throw new Error("F1-GUARD fixture: the lock was not taken within 5 s");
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

/** Records the arrival time of the first server-action answer after the call. */
function watchAnswer(page: Page): () => number | null {
  let answeredAt: number | null = null;
  page.on("response", (response) => {
    const request = response.request();
    if (answeredAt === null && request.method() === "POST" && request.headers()["next-action"]) answeredAt = Date.now();
  });
  return () => answeredAt;
}

/** One sample: one synchronous DOM read in the page (R-CORR-SAMPLE-2), so its values never come from two renders. */
type Sample = { old: boolean; done: boolean; guard: boolean; routeError: boolean };
const NO_SAMPLE: Sample = { old: false, done: false, guard: false, routeError: false };

/**
 * Samples the place of the write every 250 ms until the stored state shows without the guard line or the bound runs
 * out. Returns the number of samples with the old state unmarked after the answer and with the guard line shown.
 */
async function sample(
  label: string,
  place: Locator,
  tappedAt: number,
  boundMs: number,
  answeredAt: () => number | null,
  read: () => Promise<Sample>, // one atomic DOM read of state and marks
): Promise<{ silentOld: number; guardSeen: number }> {
  const samples: string[] = [];
  let silentOld = 0;
  let guardSeen = 0;
  while (Date.now() < tappedAt + boundMs) {
    // R-CORR-SAMPLE-2 (same cause as R-CORR-ROW, job 149254012861): each read is one DOM state, state and marks
    // together. The marks are now judged on the same DOM state as the second read (formerly a separate read between the
    // two state reads, which could belong to another render). Two reads in a row are still taken, and a sample counts as
    // old only when both show the old state: a read just before the answer was applied (CI 48388497697: one such sample
    // per test) must not count alone. The assertion is unchanged.
    const before = await read();
    const state = await read();
    const guard = state.guard;
    const marked = state.guard || state.routeError;
    const old = answeredAt() !== null && before.old && state.old && !marked;
    if (old) silentOld += 1;
    if (guard && !state.done) guardSeen += 1;
    samples.push(`${Date.now() - tappedAt}ms done=${state.done} guard=${guard} marked=${marked} old=${old}`);
    if (state.done && !guard) break;
    await place.page().waitForTimeout(250);
  }
  const at = answeredAt();
  console.log(`F1-GUARD ${label} timeline (action answered after ${at === null ? "none" : `${at - tappedAt}ms`}):\n${samples.join("\n")}`);
  return { silentOld, guardSeen };
}

test.describe("F1-GUARD: an ok write whose carried render is late", () => {
  test.beforeAll(() => seed());
  test.afterAll(() => {
    releaseLock();
  });

  test("390 px /field: after «Gegenzeichnen» the report never shows «Gegenzeichnung offen» unmarked", async ({ page }) => {
    test.setTimeout(120_000);
    const LOCK_SECONDS = 15;
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    await page.goto("/field");
    const card = page.getByRole("article", { name: new RegExp(`${SLOT.start} – ${SLOT.end}`) });
    const report = card.getByTestId("visit-report");
    const status = report.getByTestId("report-status");
    await expect(status).toHaveText("Unterschrieben – Gegenzeichnung offen");
    const answeredAt = watchAnswer(page);

    const lock = await holdLock("public.quality_event_types", LOCK_SECONDS);
    const tappedAt = Date.now();
    try {
      await report.getByRole("button", { name: "Gegenzeichnen" }).click();
      // «Wird gespeichert …» on the button while the call is pending is a mark; the old state is the old status with
      // «Gegenzeichnen» offered again, as if nothing had happened.
      const read = () =>
        report
          .evaluate((el) => {
            const shown = (n: Element | null | undefined): boolean => {
              if (!n) return false;
              const box = n.getBoundingClientRect();
              return box.width > 0 && box.height > 0 && getComputedStyle(n).visibility !== "hidden";
            };
            const norm = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim();
            const text = norm(el.querySelector('[data-testid="report-status"]')?.textContent);
            const offered = Array.from(el.querySelectorAll("button")).some(
              (b) => norm(b.textContent).toLowerCase().includes("gegenzeichnen") && shown(b),
            );
            return {
              old: text.startsWith("Unterschrieben – Gegenzeichnung offen") && offered,
              done: text === "Bericht abgeschlossen",
              guard: shown(el.querySelector('[data-testid="write-committed"]')),
              routeError: document.querySelector('[data-testid="route-error"]') !== null,
            };
          }, undefined, { timeout: 1000 })
          .catch(() => NO_SAMPLE);
      const result = await sample("countersign", report, tappedAt, (LOCK_SECONDS + 10) * 1000, answeredAt, read);
      expect(
        psql(`select count(*) from public.visit_reports where visit_id = '${VISIT}' and status = 'final' and countersigned_by = '${NURSE_ID}'`),
        "the countersignature is stored",
      ).toBe("1");
      expect(result.silentOld, "samples with «Gegenzeichnung offen», unmarked, after the answer").toBe(0);
      // The late render is real on this fixture: the old state was on screen after the answer, and the guard marked it.
      expect(result.guardSeen, "samples with the old state marked by the guard line").toBeGreaterThan(0);
      await expect(status).toHaveText("Bericht abgeschlossen", { timeout: 15_000 });
      await expect(report.getByTestId("write-committed")).toHaveCount(0);
    } finally {
      releaseLock();
      lock.kill();
    }
  });

  test("390 px /team: after «Pausieren» the case card never shows the running case unmarked", async ({ page }) => {
    test.setTimeout(120_000);
    const LOCK_SECONDS = 5;
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    await page.goto("/team");
    const lifecycle = page.getByRole("article", { name: new RegExp(`Fall ${GUARD_CASE_NAME}`) }).getByTestId("case-lifecycle");
    await expect(lifecycle.getByRole("button", { name: "Pausieren" })).toBeVisible();
    await expect(lifecycle.getByTestId("case-paused")).toHaveCount(0);
    await lifecycle.getByRole("button", { name: "Pausieren" }).click();
    const form = lifecycle.getByRole("form", { name: "Fall pausieren" });
    await form.locator("select[name=code]").selectOption("hospital_stay");
    const answeredAt = watchAnswer(page);

    const lock = await holdLock("public.assessment_instruments", LOCK_SECONDS);
    const tappedAt = Date.now();
    try {
      await form.getByRole("button", { name: "Pausieren" }).click();
      const read = () =>
        lifecycle
          .evaluate((el) => {
            const shown = (n: Element | null | undefined): boolean => {
              if (!n) return false;
              const box = n.getBoundingClientRect();
              return box.width > 0 && box.height > 0 && getComputedStyle(n).visibility !== "hidden";
            };
            const norm = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim();
            const paused = shown(el.querySelector('[data-testid="case-paused"]'));
            const formOpen = Array.from(el.querySelectorAll("form")).some(
              (f) => (f.getAttribute("aria-label") ?? "").toLowerCase().includes("fall pausieren") && shown(f),
            );
            const runningButton = Array.from(el.querySelectorAll("button")).some(
              (b) => norm(b.textContent).toLowerCase().includes("pausieren") && shown(b),
            );
            return {
              old: !paused && !formOpen && runningButton,
              done: paused,
              guard: shown(el.querySelector('[data-testid="write-committed"]')),
              routeError: document.querySelector('[data-testid="route-error"]') !== null,
            };
          }, undefined, { timeout: 1000 })
          .catch(() => NO_SAMPLE);
      const result = await sample("pause", lifecycle, tappedAt, (LOCK_SECONDS + 15) * 1000, answeredAt, read);
      expect(
        psql(`select count(*) from public.case_lifecycle_events where case_id = '${GUARD_CASE}' and kind = 'pause'`),
        "the pause is stored",
      ).toBe("1");
      expect(result.silentOld, "samples with the running case, unmarked, after the answer").toBe(0);
      expect(result.guardSeen, "samples with the old state marked by the guard line").toBeGreaterThan(0);
      await expect(lifecycle.getByTestId("case-paused")).toContainText("Spitalaufenthalt", { timeout: 15_000 });
      await expect(lifecycle.getByTestId("write-committed")).toHaveCount(0);
    } finally {
      releaseLock();
      lock.kill();
    }
  });
});
