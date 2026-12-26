import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// READ-COST-3 (contract docs/agents/briefs/READ-COST-3.md, draft «Tests», e2e named by CGR-415 and `po` 2026-12-24 09:39):
// «a safety alert read in the first wave is on the page within the limit even if a later read hangs». On staging the later
// read waited in a 57014 burst; here one later read of /field (`field_countersign_queue`, documentation group, started after
// the safety reads, READ-COST-2-F1b) is swapped for a function that sleeps far past the database's own time limit of the
// `authenticated` role, so the real limit cancels it (57014), as on staging. Expected green on the base (draft fact 5): the
// page waits for that one read only up to the limit, her visit shows its recorded alert, and the box names the list that
// is missing. The test also proves that the hang really happened (the page took at least most of the limit), so it cannot
// pass without exercising the held read. Fixed rules on synthetic data; no AI.
//
// Local Supabase only (port 54322); the real function comes back in `finally` and in afterAll. Own synthetic case of
// Testorganisation C with one visit of the Basel C nurse and one recorded safety alert (access arrangement, «ja», note).
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const CASE = "00000000-0000-4000-a000-0000000c3a01";
const VISIT = { id: "00000000-0000-4000-a000-0000000c3a02", start: "23:51", end: "23:59" };
const NOTE = "Synthetisch: Schlüssel im Kasten links (RC3)";
const HELD = "field_countersign_queue";
const KEPT = "field_countersign_queue_kept_rc3";
const HELD_WORDS = "Zur Gegenzeichnung";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("READ-COST-3 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

/** The `authenticated` role's own statement time limit in ms (the per-read limit of every /field read), or null. */
function statementLimitMs(): number | null {
  const raw = psql(`select coalesce((select split_part(c, '=', 2) from pg_roles r, unnest(r.rolconfig) c
      where r.rolname = 'authenticated' and c like 'statement_timeout=%'), '')`);
  // PostgreSQL units: a bare number is milliseconds.
  const m = /^(\d+)\s*(ms|s|min)?$/.exec(raw);
  if (!m) return null;
  return Number(m[1]) * ({ ms: 1, s: 1_000, min: 60_000 } as const)[(m[2] ?? "ms") as "ms" | "s" | "min"];
}

/** The later read now sleeps 60 s before it answers; same name, arguments and result, so the app calls it unchanged. */
const holdRead = () => psql(`do $$
declare f regprocedure; args text; res text;
begin
  select p.oid::regprocedure, pg_get_function_arguments(p.oid), pg_get_function_result(p.oid) into strict f, args, res
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = '${HELD}';
  execute format('alter function %s rename to ${KEPT}', f);
  execute format('create function public.${HELD}(%s) returns %s language plpgsql stable as %L', args, res,
                 'begin perform pg_sleep(60); end');
  execute format('grant execute on function public.${HELD}(%s) to authenticated', args);
end $$`);
const releaseRead = () => psql(`do $$
declare kept regprocedure; ia text;
begin
  select p.oid::regprocedure, pg_get_function_identity_arguments(p.oid) into kept, ia
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = '${KEPT}';
  if kept is not null then
    execute format('drop function public.${HELD}(%s)', ia);
    execute format('alter function %s rename to ${HELD}', kept);
  end if;
end $$`);

function seed() {
  psql(`begin;
    insert into public.cases (organization_id, id, created_at, name, first_name, last_name, region, plz, status, urgency,
                              bedarf, care_needs, next_step, assigned_team, assigned_team_id, needs_assessment_done_at)
    values ('${ORG_C}', '${CASE}', private.now() - interval '30 days', 'Testfall C-RC3', 'Testfall', 'C-RC3', 'Basel-Stadt', '4052',
            'laufend', 'mittel', 'Grundpflege', array['Grundpflege'], 'Laufende Versorgung', 'Testteam C', '${TEAM_C}', private.now() - interval '29 days')
    on conflict (id) do nothing;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${VISIT.id}', private.now() - interval '1 day', '${CASE}', '${TEAM_C}', (private.now() at time zone 'Europe/Zurich')::date,
            '${VISIT.start}', '${VISIT.end}', array['Grundpflege'], false, 'planned', 8, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.case_safety_alert_values (organization_id, case_id, category_id, value, note, source, actor_id, idempotency_key)
    select '${ORG_C}', '${CASE}', c.id, 'ja', '${NOTE}', 'team', '${NURSE_ID}', gen_random_uuid()
      from public.safety_alert_categories c where c.code = 'access_arrangement'
       and not exists (select 1 from public.case_safety_alert_values x where x.case_id = '${CASE}' and x.note = '${NOTE}')
     order by c.id limit 1;
    commit;`);
}

/** Seconds left until midnight Europe/Zurich (a day has 86400 s there at midnight: DST changes are at 02:00 and 03:00). */
function secondsToZurichMidnight(now = new Date()): number {
  const [h, m, sec] = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).format(now).split(":").map(Number);
  return 86_400 - (h * 3_600 + m * 60 + sec);
}
// The visit is dated by the Zurich day of the seed and /field shows that day only, so seed and both page opens must share
// one day. The test needs at most the held read's limit (< 60 s) plus a few page opens; with less than this margin left,
// it waits until just after midnight and then seeds (no skip; review note of 2026-12-25 19:15 on #2996).
const DAY_MARGIN_S = 180;

async function ready(page: Page) {
  await expect(page.getByTestId("hydration-gate").or(page.getByTestId("route-error"))).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("route-error")).toHaveCount(0);
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
}
const boxOf = (page: Page) => page.getByTestId("field-not-loaded");
const cardOf = (page: Page) => page.getByRole("article", { name: new RegExp(`${VISIT.start} – ${VISIT.end}`) });

test.describe("READ-COST-3 / CGR-415: her safety alert reaches /field within the limit while a later read hangs (390 px)", () => {
  test.afterAll(() => releaseRead());

  test("a later read is held past the database limit: the page opens within the limit, her alert shows, the box names the held list", async ({ page }) => {
    const left = secondsToZurichMidnight();
    const wait = left < DAY_MARGIN_S ? (left + 5) * 1_000 : 0;
    test.setTimeout(120_000 + wait);
    if (wait > 0) await new Promise((done) => setTimeout(done, wait));
    seed();
    const limit = statementLimitMs();
    expect(limit, "the `authenticated` role has its own statement time limit (the per-read limit of /field)").not.toBeNull();
    expect(limit!, "the limit is shorter than the held read (60 s)").toBeLessThan(60_000);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByLabel("E-Mail").fill(NURSE);
    await page.getByLabel("Passwort").fill(PASSWORD);
    await page.getByRole("button", { name: "Anmelden" }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/login"));
    await page.goto("/field");
    await ready(page);
    // Control without the hang: the alert is there and nothing is missing.
    await expect(cardOf(page).getByTestId("alert-access_arrangement")).toContainText(NOTE);
    await expect(boxOf(page)).toHaveCount(0);

    holdRead();
    try {
      const started = Date.now();
      await page.reload();
      await ready(page);
      await expect(cardOf(page).getByTestId("alert-access_arrangement")).toContainText(NOTE, { timeout: 1_000 });
      const elapsed = Date.now() - started;
      // The held read was really waited for (else the test proves nothing) and not longer than its own limit plus a margin
      // for the rest of the page on a CI runner (10 s, an estimate; the bound itself is `cra`'s after the figures, Q4).
      expect(elapsed, `the page waited for the held read (limit ${limit} ms)`).toBeGreaterThanOrEqual(limit! * 0.75);
      expect(elapsed, `the page opened within the limit (${limit} ms) plus 10 s`).toBeLessThanOrEqual(limit! + 10_000);
      await expect(page.getByTestId("safety-alerts-missing")).toHaveCount(0);
      await expect(boxOf(page)).toHaveCount(1);
      await expect(boxOf(page).getByRole("status")).toContainText(HELD_WORDS);
      await expect(boxOf(page)).not.toContainText("Sicherheitshinweise");
    } finally {
      releaseRead();
    }
    await boxOf(page).getByRole("button", { name: "Erneut laden" }).click();
    await expect(boxOf(page)).toHaveCount(0);
    await expect(cardOf(page).getByTestId("alert-access_arrangement")).toContainText(NOTE);
  });
});
