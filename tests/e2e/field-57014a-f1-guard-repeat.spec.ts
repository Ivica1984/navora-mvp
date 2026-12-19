import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// F1-GUARD AUT-363 (PO amendment 2026-12-09 20:39, brief docs/agents/briefs/FIELD-57014.md; `aia` review 160): while a
// stored act is not yet shown, its control is not offered again, so no second write request goes out. Red first on the
// probe branch (base without the guard), green on the package head, at the two sites the amendment names:
// «Gegenzeichnen» on /field and one append write (here «Beobachtung speichern»).
//
// Late render (pattern of field-57014a-f1-guard.spec.ts): a second database session holds an ACCESS EXCLUSIVE lock on
// `public.quality_event_types`, which every /field render reads and neither write touches, from just before the tap
// until LOCK_SECONDS later. After the first answer the test tries the same act once more (a forced tap on the control,
// for the observation with the same text typed again) and counts the server-action requests sent after that answer.
// Target: 0, and the database holds the act once.
//
// Fixture: local Supabase only (port 54322), Testorganisation C (Testteam C), Testfall C1 today. Own visits at
// 03:20–03:45 (signed by the care assistant, the nurse countersigns) and 03:50–04:15 (completed, no report, the nurse
// records an observation); no other spec uses these slots. Synthetic only; rows are not removed (a local re-run needs
// `supabase db reset`, playwright.config.ts). The lock holder is ended in afterAll in any case.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const ASSISTANT_ID = "00000000-0000-4000-a000-000000000962";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const SIGN_VISIT = { id: "00000000-0000-4000-a000-0000000f1a0b", start: "03:20", end: "03:45" };
const NOTE_VISIT = { id: "00000000-0000-4000-a000-0000000f1a0c", start: "03:50", end: "04:15" };
const NOTE_TEXT = "Synthetisch: Klientin wach, trinkt gut (F1-GUARD AUT-363).";
const LOCK_TAG = "f1-guard-repeat-lock";
const LOCK_SECONDS = 15;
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

function completedVisit(v: { id: string; start: string; end: string }): string {
  return `
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
            (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
            'completed', 25, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${ASSISTANT_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'started');
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${v.id}', '${TEAM_C}', 'completed', 'started', 'completed', ${COMPLETED_AT}, '${ASSISTANT_ID}', 'complete_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'completed');`;
}

function seed() {
  psql(`begin;
    ${completedVisit(SIGN_VISIT)}
    insert into public.visit_reports (organization_id, visit_id, case_id, team_id, version, status, snapshot, summary,
                                      performer_id, countersign_required, created_by, signed_by, signed_at)
    select '${ORG_C}', '${SIGN_VISIT.id}', '${CASE_C1}', '${TEAM_C}', 1, 'signed', private.visit_report_snapshot('${SIGN_VISIT.id}'),
           'Synthetisch: Grundpflege wie geplant (F1-GUARD AUT-363).', '${ASSISTANT_ID}', true, '${ASSISTANT_ID}',
           '${ASSISTANT_ID}', private.now() - interval '10 minutes'
    where not exists (select 1 from public.visit_reports where visit_id = '${SIGN_VISIT.id}');
    ${completedVisit(NOTE_VISIT)}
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

test.describe("F1-GUARD AUT-363: no second write request while the stored act is not yet shown", () => {
  test.beforeAll(() => seed());
  test.afterAll(() => {
    releaseLock();
  });

  test("390 px /field: «Gegenzeichnen» is not sent a second time after an ok answer with a late render", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    await page.goto("/field");
    const card = page.getByRole("article", { name: new RegExp(`${SIGN_VISIT.start} – ${SIGN_VISIT.end}`) });
    const report = card.getByTestId("visit-report");
    const status = report.getByTestId("report-status");
    const countersign = report.getByRole("button", { name: "Gegenzeichnen" });
    await expect(status).toHaveText("Unterschrieben – Gegenzeichnung offen");
    const actions = watchActions(page);

    const lock = await holdLock("public.quality_event_types", LOCK_SECONDS);
    try {
      await countersign.click();
      await expect.poll(() => actions.answeredAt(), { timeout: 10_000, message: "the countersignature is answered" }).not.toBeNull();
      await page.waitForTimeout(300);
      // The late render is real on this fixture: after the answer the old state still offers «Gegenzeichnen».
      expect(await countersign.isVisible(), "«Gegenzeichnen» still on screen after the answer").toBe(true);
      // The same act once more, as a nurse would who sees the old state. A disabled control sends nothing.
      await countersign.click({ force: true, timeout: 2_000 }).catch(() => {});
      await page.waitForTimeout(1_000);
      expect(actions.sentAfter(), "server-action requests sent after the first answer").toBe(0);
      await expect(status).toHaveText("Bericht abgeschlossen", { timeout: (LOCK_SECONDS + 10) * 1000 });
      expect(actions.sentAfter(), "server-action requests sent after the first answer, once rendered").toBe(0);
      expect(
        psql(`select count(*) from public.visit_reports where visit_id = '${SIGN_VISIT.id}' and status = 'final' and countersigned_by = '${NURSE_ID}'`),
        "the countersignature is stored once",
      ).toBe("1");
    } finally {
      releaseLock();
      lock.kill();
    }
  });

  test("390 px /field: an observation is not sent a second time after an ok answer with a late render", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    await page.goto("/field");
    const card = page.getByRole("article", { name: new RegExp(`${NOTE_VISIT.start} – ${NOTE_VISIT.end}`) });
    const observations = card.getByRole("region", { name: "Beobachtungen" });
    const text = observations.getByLabel("Neue Beobachtung");
    const save = observations.getByRole("button", { name: "Beobachtung speichern" });
    await expect(save).toBeVisible();
    await text.fill(NOTE_TEXT);
    const actions = watchActions(page);

    const lock = await holdLock("public.quality_event_types", LOCK_SECONDS);
    try {
      await save.click();
      await expect.poll(() => actions.answeredAt(), { timeout: 10_000, message: "the observation is answered" }).not.toBeNull();
      // The form is cleared for the next observation; the stored one is not listed yet (late render).
      await expect(text).toHaveValue("");
      expect(await observations.getByText(NOTE_TEXT).count(), "the stored observation is not listed yet").toBe(0);
      // The same observation once more, as a nurse would who does not see it listed.
      await text.fill(NOTE_TEXT);
      await save.click({ force: true, timeout: 2_000 }).catch(() => {});
      await page.waitForTimeout(1_000);
      expect(actions.sentAfter(), "server-action requests sent after the first answer").toBe(0);
      await expect(observations.getByText(NOTE_TEXT)).toHaveCount(1, { timeout: (LOCK_SECONDS + 10) * 1000 });
      expect(actions.sentAfter(), "server-action requests sent after the first answer, once rendered").toBe(0);
      expect(
        psql(`select count(*) from public.visit_observations where visit_id = '${NOTE_VISIT.id}' and content = '${NOTE_TEXT}'`),
        "the observation is stored once",
      ).toBe("1");
    } finally {
      releaseLock();
      lock.kill();
    }
  });
});
