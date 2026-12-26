import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";

// TEAM-AUTOPLAN-1 R6 + R5 e2e (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R6, R7; contract input §4 `e2e`): a member
// sees the week strip of her team, switches the day proposal on, presses «Woche jetzt vorschlagen», reads the open line
// on its day, opens the day list, confirms the line and reads «nichts zu entscheiden»; a second press within a minute
// is refused (`too_soon`); switched off, the strip offers no button. No person on the state line; 390 px without
// horizontal scroll. R2 (CGR-144): an overlapping second visit of the same person shows the yes/no fact on the strip and
// the day list. A person of another organisation reads none of it. Fixed, checkable rules (PLAN3), no model.
// Fixture (local database only): an own small team per width in Testorganisation S («Testteam Woche <width>», with
// pflegebs and kolleginbs), a case copied from seed case …208 with kolleginbs as primary nurse, and one open visit at
// 05:10 on day +5 (390) or +6 (1440), a day and time no other spec uses for these two. Own team per width, so no other
// spec's switch, lines or counts change; the visit is cancelled again at the end (afterAll).
const PASSWORD = "navora-local-only";
const VIEWER = "kolleginbs.test@navora.test";
const NURSE = "00000000-0000-4000-a000-0000000009e6"; // pflegebs
const COLLEAGUE = "00000000-0000-4000-a000-0000000009ec"; // kolleginbs
const ORG = "00000000-0000-4000-b000-000000000019";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("TEAM-AUTOPLAN-1 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

// AUT-337: the pre-hydration case gets its own team (key 3900, day +4), so its run and its line touch no other case.
const HYDRATION = 3900;
const HOLD_MS = 3_000;
const teamOf = (width: number) => `00000000-0000-4000-8214-00000000${String(width).padStart(4, "0")}`;
const caseOf = (width: number) => `00000000-0000-4000-8214-00000001${String(width).padStart(4, "0")}`;

function fixture(day: string, width: number) {
  psql(`insert into public.teams (organization_id, id, name, region, status, max_distance_km)
        values ('${ORG}', '${teamOf(width)}', 'Testteam Woche ${width}', 'Basel-Stadt', 'active', 10) on conflict (id) do nothing;
        insert into public.team_memberships (team_id, user_id, qualification)
        values ('${teamOf(width)}', '${NURSE}', 'registered_nurse'), ('${teamOf(width)}', '${COLLEAGUE}', 'registered_nurse')
        on conflict do nothing;
        insert into public.cases
        select (jsonb_populate_record(k, jsonb_build_object('id', '${caseOf(width)}', 'organization_id', '${ORG}',
          'assigned_team_id', '${teamOf(width)}', 'first_name', 'Testfall', 'last_name', 'Woche ${width}', 'auto_planning', false,
          'primary_nurse_id', '${COLLEAGUE}', 'deputy_nurse_id', null, 'proposed_primary_nurse_id', null, 'previous_case_id', null,
          'source_partner_request_id', null))).*
        from public.cases k where k.id = '00000000-0000-4000-a000-000000000208'
        on conflict (id) do nothing;
        insert into public.care_visits (organization_id, case_id, team_id, visit_date, time_start, time_end, services_provided,
          billable, status, planned_minutes_a, responsible_user_id)
        select '${ORG}', '${caseOf(width)}', '${teamOf(width)}', '${day}', '05:10', '05:40', array['Grundpflege'], false, 'planned', 30, null
        where not exists (select 1 from public.care_visits where case_id = '${caseOf(width)}');`);
}
function cleanup() {
  for (const width of [1440, 390, HYDRATION]) {
    psql(`update public.care_visits set status = 'cancelled' where case_id = '${caseOf(width)}' and status = 'planned'`);
  }
}

async function signIn(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}
async function noSideScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test.describe.configure({ mode: "serial" });
test.afterAll(() => cleanup());

for (const [width, offset] of [[1440, 6], [390, 5]] as const) {
  test(`TEAM-AUTOPLAN-1 R6 at ${width} px: week strip, «Woche jetzt vorschlagen», confirm on the day list`, async ({ page }) => {
    test.setTimeout(120_000);
    const day = zurichDay(Date.now(), offset);
    fixture(day, width);
    const responsible = () => psql(`select coalesce(responsible_user_id::text, '-') from public.care_visits where case_id = '${caseOf(width)}'`);

    await page.setViewportSize({ width, height: 900 });
    await signIn(page, VIEWER);
    await page.goto(`/team/tagesplan?team=${teamOf(width)}`);
    await expect(page.getByRole("heading", { name: `Testteam Woche ${width}` })).toBeVisible();

    // 1. Before any run: seven days from tomorrow, no current proposal, no person; switched off → no button.
    const strip = page.getByTestId("week-strip");
    const days = strip.getByTestId("week-strip-day");
    await expect(days).toHaveCount(7);
    await expect(days.first()).toHaveAttribute("data-date", zurichDay(Date.now(), 1));
    await expect(strip.getByTestId("week-strip-state")).toHaveText("Heute Nacht nicht berechnet: kein Nachtlauf für euer Team erfasst");
    await expect(strip.getByTestId("week-strip-day-text")).toHaveText(Array(7).fill("kein Vorschlag"));
    await expect(page.getByTestId("week-propose")).toHaveCount(0);
    await noSideScroll(page);

    // 2. Switch on, press «Woche jetzt vorschlagen»: one open line on its day, the other days have nothing to decide.
    await page.getByTestId("day-plan-switch").click();
    await expect(page.getByTestId("week-propose")).toBeVisible();
    await page.getByTestId("week-propose").click();
    await expect(page.getByTestId("week-propose-status")).toHaveText("Woche vorgeschlagen: 1 Zeile neu.");
    await expect(strip.getByTestId("week-strip-state")).toHaveText(/^Vorschlag von heute, \d{2}:\d{2} \(im Team angefordert\)$/);
    await expect(strip.getByTestId("week-strip-state")).not.toContainText("Pflegekraft");
    const target = strip.locator(`[data-testid="week-strip-day"][data-date="${day}"]`);
    await expect(target.getByTestId("week-strip-day-text")).toHaveText("1 offen");
    await expect(strip.getByTestId("week-strip-day-text").filter({ hasText: "nichts zu entscheiden" })).toHaveCount(6);
    await noSideScroll(page);

    // 3. A second press within a minute is refused; nothing new is written.
    await page.getByTestId("week-propose").click();
    await expect(page.getByTestId("week-propose-error")).toHaveText("Die Woche wurde eben erst vorgeschlagen. Bitte in einer Minute noch einmal.");

    // 4. The day opens its list; the line names its reason and the QUAL1 label; confirming it assigns the visit.
    await target.click();
    await page.waitForURL(new RegExp(`datum=${day}`));
    const line = page.getByTestId("day-plan-line").filter({ hasText: "05:10" });
    await expect(line).toHaveCount(1);
    await expect(line.getByTestId("day-plan-reason")).toHaveText("Bezugspflegende");
    await expect(line.getByTestId("day-plan-qual-label")).toHaveText("Qualifikation geprüft nach Kategorie, nicht nach Tätigkeit");
    expect(responsible()).toBe("-"); // a proposed line is never applied without a confirmation
    await line.getByRole("button", { name: "Bestätigen", exact: true }).click();
    await expect(line.getByTestId("day-plan-decision")).toHaveText("bestätigt");
    expect(responsible()).toBe(COLLEAGUE);
    await expect(target.getByTestId("week-strip-day-text")).toHaveText("nichts zu entscheiden");
    await expect(target).toHaveAttribute("aria-current", "date");
    await noSideScroll(page);

    // 4b. R2 (CGR-144): a second visit of the same person at an overlapping time (planned by hand, synthetic) makes both
    // visits carry the yes/no fact on the strip and on the day list; NAVORA refuses and re-assigns nothing.
    psql(`insert into public.care_visits (organization_id, case_id, team_id, visit_date, time_start, time_end, services_provided,
            billable, status, planned_minutes_a, responsible_user_id)
          values ('${ORG}', '${caseOf(width)}', '${teamOf(width)}', '${day}', '05:20', '05:50', array['Grundpflege'], false, 'planned', 30,
            '${COLLEAGUE}')`);
    await page.reload();
    await expect(target.getByTestId("week-strip-day-text")).toHaveText("nichts zu entscheiden · 2 Überschneidungen");
    const overlaps = page.getByTestId("day-plan-overlap");
    await expect(overlaps).toHaveCount(2);
    await expect(overlaps.first()).toContainText("05:10–05:40");
    await expect(overlaps.first()).toContainText("überschneidet sich mit einem anderen Einsatz derselben Person");
    expect(psql(`select count(*) from public.care_visits where case_id = '${caseOf(width)}' and responsible_user_id = '${COLLEAGUE}'
                   and status = 'planned'`)).toBe("2");
    await noSideScroll(page);

    // 5. Switched off: the strip stays readable and offers no button.
    await page.getByTestId("day-plan-switch").click();
    await expect(page.getByTestId("day-plan-switch-state")).toHaveText("Der Tagesvorschlag ist für euer Team ausgeschaltet.");
    await expect(page.getByTestId("week-propose")).toHaveCount(0);
    await expect(days).toHaveCount(7);
  });
}

// AUT-337 (`aia` review 149; same pattern as the «Fall übernehmen» finding 7472056668, probe #2268): on a slow phone the
// server HTML is painted before React has hydrated the strip. A tap on «Woche jetzt vorschlagen» in that window must not be
// lost silently: the week is proposed (the tap posts natively) and the state line says so. The JS chunks are held back
// until the tap has landed, which makes the window deterministic (technique of probe #2268).
test("TEAM-AUTOPLAN-1 R5 at 390 px: «Woche jetzt vorschlagen» tapped before hydration is not lost (AUT-337)", async ({ page }) => {
  test.setTimeout(120_000);
  const day = zurichDay(Date.now(), 4);
  fixture(day, HYDRATION);
  const url = `/team/tagesplan?team=${teamOf(HYDRATION)}`;
  const memberRuns = () =>
    psql(`select count(*) from public.team_plan_night_runs where team_id = '${teamOf(HYDRATION)}' and trigger = 'member'`);

  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, VIEWER);
  await page.goto(url);
  await expect(page.getByRole("heading", { name: `Testteam Woche ${HYDRATION}` })).toBeVisible();
  await page.getByTestId("day-plan-switch").click();
  await expect(page.getByTestId("week-propose")).toBeVisible();
  expect(memberRuns()).toBe("0");

  let release!: () => void;
  const released = new Promise<void>((r) => (release = r));
  await page.route(/\/_next\/static\/chunks\//, async (route) => {
    await released;
    await route.continue();
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await page.goto(url, { waitUntil: "commit" });
    const propose = page.getByTestId("week-propose");
    await expect(propose).toBeVisible();
    // Precondition: no React root yet, so the tap lands before hydration (probe #2268).
    const reactLoaded = await page.evaluate(() =>
      [document as object, ...Array.from(document.querySelectorAll("*"))].some((el) =>
        Object.keys(el).some((k) => k.startsWith("__reactContainer$")),
      ),
    );
    expect(reactLoaded, "precondition: no React root before the tap").toBe(false);
    timer = setTimeout(release, HOLD_MS);

    await propose.click();
    await page.waitForLoadState("load");

    // The rule: the tap is carried out. One member run exists and the state line names it; the line waits on its day.
    await expect.poll(memberRuns, { message: "the tap on «Woche jetzt vorschlagen» was lost silently", timeout: 15_000 }).toBe("1");
    const strip = page.getByTestId("week-strip");
    await expect(strip.getByTestId("week-strip-state")).toHaveText(/^Vorschlag von heute, \d{2}:\d{2} \(im Team angefordert\)$/);
    await expect(strip.locator(`[data-testid="week-strip-day"][data-date="${day}"]`).getByTestId("week-strip-day-text")).toHaveText("1 offen");
    await noSideScroll(page);
  } finally {
    if (timer) clearTimeout(timer);
    release();
    await page.unroute(/\/_next\/static\/chunks\//);
  }

  // AUT-338: a second tap with the same page (same server-rendered key, or a new one within the minute) writes no second run.
  await page.reload();
  await page.getByTestId("week-propose").click();
  await expect(page.getByTestId("week-propose-error")).toHaveText("Die Woche wurde eben erst vorgeschlagen. Bitte in einer Minute noch einmal.");
  expect(memberRuns()).toBe("1");
});

test("TEAM-AUTOPLAN-1 R6: a person of another organisation reads none of the team's week (PLAN3-8)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "pflege.test@navora.test");
  await page.goto(`/team/tagesplan?team=${teamOf(390)}`);
  await expect(page.getByText("Testteam Woche 390")).toHaveCount(0);
});
