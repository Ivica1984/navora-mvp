import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// FIELD-DEGRADE-1, part 1a (contract docs/agents/briefs/FIELD-DEGRADE-1.md; ADR-271; red first #2621): «Seit deinem letzten
// Einsatz» cannot be read. Her visits stay, the card says what is missing, she can start, and the record says «not loaded».
// On staging the failure was a statement timeout (57014); here EXECUTE is revoked from `authenticated` (42501): the same
// path in the app, without depending on a time. Local Supabase only (port 54322); the grant comes back in `finally`.
// Own synthetic case of Testorganisation C, so no card of another spec changes.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const COLLEAGUE_ID = "00000000-0000-4000-a000-000000000962";
const CASE = "00000000-0000-4000-a000-0000000fd1c1";
const id = (n: number) => `00000000-0000-4000-a000-0000000fd10${n}`;
const YESTERDAY = id(1);
const MISSING = { id: id(2), start: "10:11", end: "10:19" };
const LOADED = { id: id(3), start: "10:21", end: "10:29" };
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-DEGRADE-1a fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
const READS = ["field_since_last", "field_visits", "field_safety_alerts"] as const;
const breakRead = (name: (typeof READS)[number]) => psql(`revoke execute on function public.${name}(date) from authenticated`);
const restoreRead = (name: (typeof READS)[number]) => psql(`grant execute on function public.${name}(date) to authenticated`);

const note = (n: number, text: string) => psql(`
  insert into public.visit_observations (organization_id, id, visit_id, case_id, team_id, author_id, recorded_at, content, for_handover, idempotency_key)
  values ('${ORG_C}', '${id(n)}', '${YESTERDAY}', '${CASE}', '${TEAM_C}', '${COLLEAGUE_ID}', private.now(), '${text}', true, gen_random_uuid())
  on conflict (id) do nothing`);
/** «state:after the start:count:has note n», one line per row of the record. */
const record = (visit: string, n: number) => psql(`
  select look_back || ':' || after_start || ':' || coalesce(entry_count::text, 'empty') || ':' ||
         coalesce((entries @> jsonb_build_array(jsonb_build_object('id', '${id(n)}')))::text, 'none')
  from public.handover_shown where visit_id = '${visit}' order by id`).split("\n");

function seed() {
  const today = `(private.now() at time zone 'Europe/Zurich')::date`;
  psql(`begin;
    insert into public.cases (organization_id, id, created_at, name, first_name, last_name, region, plz, status, urgency,
                              bedarf, care_needs, next_step, assigned_team, assigned_team_id, needs_assessment_done_at)
    values ('${ORG_C}', '${CASE}', private.now() - interval '30 days', 'Testfall C-FD1', 'Testfall', 'C-FD1', 'Basel-Stadt', '4052',
            'laufend', 'mittel', 'Grundpflege', array['Grundpflege'], 'Laufende Versorgung', 'Testteam C', '${TEAM_C}', private.now() - interval '29 days')
    on conflict (id) do nothing;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${YESTERDAY}', private.now() - interval '2 days', '${CASE}', '${TEAM_C}', ${today} - 1, '10:00', '10:08',
            array['Grundpflege'], false, 'completed', 8, '${COLLEAGUE_ID}'),
           ('${ORG_C}', '${MISSING.id}', private.now() - interval '1 day', '${CASE}', '${TEAM_C}', ${today}, '${MISSING.start}', '${MISSING.end}',
            array['Grundpflege'], false, 'planned', 8, '${NURSE_ID}'),
           ('${ORG_C}', '${LOADED.id}', private.now() - interval '1 day', '${CASE}', '${TEAM_C}', ${today}, '${LOADED.start}', '${LOADED.end}',
            array['Grundpflege'], false, 'planned', 8, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${YESTERDAY}', '${TEAM_C}', 'started', 'planned', 'started', (${today} - 1 + time '10:00') at time zone 'Europe/Zurich',
           '${COLLEAGUE_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${YESTERDAY}' and event_type = 'started');
    commit;`);
  note(4, "Synthetisch: trinkt wenig");
}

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
async function reload(page: Page) {
  await page.reload();
  await expect(page.getByTestId("hydration-gate").or(page.getByTestId("route-error"))).toBeVisible();
  await expect(page.getByTestId("route-error")).toHaveCount(0);
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
}
const cardOf = (page: Page, v: { start: string; end: string }): Locator => page.getByRole("article", { name: new RegExp(`${v.start} – ${v.end}`) });
const start = (card: Locator) => card.getByRole("button", { name: "Einsatz starten" });

test.describe("FIELD-DEGRADE-1a: «Seit deinem letzten Einsatz» and its record (390 px)", () => {
  test.beforeAll(() => seed());
  test.afterAll(() => READS.forEach(restoreRead));

  test("the look-back fails: her visits stay, the card says it before the start, and she can start", async ({ page }) => {
    await openField(page);
    const cards = page.locator("article");
    const before = await cards.count();
    const card = cardOf(page, MISSING);
    breakRead("field_since_last");
    try {
      await reload(page);
      await expect(cards).toHaveCount(before);
      const missing = card.getByTestId("since-last-missing");
      await expect(missing).toContainText("konnte nicht geladen werden");
      await expect(page.getByText(/Nichts Neues|Noch nichts erfasst\./)).toHaveCount(0);
      const [line, button] = [await missing.boundingBox(), await start(card).boundingBox()];
      expect(line!.y + line!.height, "the line stands before the start button").toBeLessThanOrEqual(button!.y);
      // FIELD-DEGRADE-1b: one button for everything that is missing, in the box above her visits.
      await expect(missing.getByRole("button")).toHaveCount(0);
      const again = page.getByTestId("field-not-loaded").getByRole("button", { name: "Erneut laden" });
      expect((await again.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "no sideways scroll").toBeLessThanOrEqual(0);
      await start(card).click();
      await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
      expect(record(MISSING.id, 4)).toEqual(["not_loaded:false:empty:none"]);
    } finally {
      restoreRead("field_since_last");
    }

    // «Erneut laden» brings the section back, closed, because the visit runs. Only opening it counts as shown.
    await page.getByTestId("field-not-loaded").getByRole("button", { name: "Erneut laden" }).click();
    const section = card.getByTestId("since-last");
    await expect(section).toBeVisible();
    await expect(section).not.toHaveAttribute("open", "");
    expect(record(MISSING.id, 4), "a closed section has shown nothing").toHaveLength(1);
    await section.locator("summary").click();
    await expect(section.getByText("Synthetisch: trinkt wenig")).toBeVisible();
    await expect.poll(() => record(MISSING.id, 4)).toHaveLength(2);
    const rows = record(MISSING.id, 4);
    expect(rows[0], "the record of the start is unchanged").toBe("not_loaded:false:empty:none");
    expect(rows[1]).toMatch(/^loaded:true:[1-9]\d*:true$/);
  });

  test("the look-back is there: the record holds what was on her screen, not what came later", async ({ page }) => {
    await openField(page);
    const card = cardOf(page, LOADED);
    const section = card.getByTestId("since-last");
    await expect(section).toHaveAttribute("open", "");
    await expect(section.getByText("Synthetisch: trinkt wenig")).toBeVisible();
    const shown = await section.getByRole("listitem").count();
    note(5, "Synthetisch: kam nach dem Laden");
    await start(card).click();
    await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
    expect(record(LOADED.id, 4)).toEqual([`loaded:false:${shown}:true`]);
    expect(record(LOADED.id, 5), "CGR-395: written after the page was loaded").toEqual([`loaded:false:${shown}:false`]);
    // She opens the section during the visit: now the later note has been shown as well.
    await section.locator("summary").click();
    await expect(section.getByText("Synthetisch: kam nach dem Laden")).toBeVisible();
    await expect.poll(() => record(LOADED.id, 5)).toEqual([`loaded:false:${shown}:false`, "loaded:true:1:true"]);
  });

  for (const name of ["field_visits", "field_safety_alerts"] as const) {
    test(`${name} fails: the page still refuses to show a day (unchanged, CGR-273)`, async ({ page }) => {
      await openField(page);
      breakRead(name);
      try {
        await page.reload();
        await expect(page.getByTestId("route-error")).toBeVisible();
        await expect(page.getByRole("navigation", { name: "Tag wechseln" })).toHaveCount(0);
      } finally {
        restoreRead(name);
      }
    });
  }
});
