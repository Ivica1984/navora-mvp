import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// EMPTY-FORM-GUARD (#2712, AUT-397; placed by `po` on #2623, 2026-12-16 20:45): a form whose current content could not be
// read is not offered. Before, a failed read looked like «nothing recorded», and saving that emptiness stored a wrong record
// (probe #2717: cases A1, A2, A3, B1 and B2 red on the base).
// `aia` read the step between the empty form and the stored record in the code; cases A1 and B1 do it in the browser.
//
// The failure is forced by taking the read right from `authenticated` (42501): the same path in the app as a time limit
// (57014), without depending on time (pattern of order-f1-f3-team-offers-degrade.spec.ts). Local Supabase only; the right
// is given back in `finally` and again in afterAll (one worker, serial run).
//
// Fixture, synthetic only: assist.test (org A) with one visit nine days ago, and five watched weekdays of org A. Both are
// written and removed as the table owner with triggers off (pattern of support/regions.ts), because these tables are
// append-only for the app. The visit is stored as cancelled, so that no signal or open report arises from it: her
// proposal is made from her visit events alone. work.spec and push.spec then find the seed as it was.
const NURSE = "assist.test@navora.test";
const ADMIN = "admin.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_A = "00000000-0000-4000-b000-000000000011";
const NURSE_ID = "00000000-0000-4000-a000-000000000906";
const ADMIN_ID = "00000000-0000-4000-a000-000000000905";
const TEAM = "00000000-0000-4000-a000-000000000101";
const CASE = "00000000-0000-4000-a000-000000000208";
const VISIT = "00000000-0000-4000-a000-0000000fe001";
const NOTICE_VERSION = "work1-notice-v3"; // src/features/work/rules.ts
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("EMPTY-FORM-GUARD fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}
const asOwner = (sql: string) => psql(`set session_replication_role = replica; ${sql}; set session_replication_role = origin;`);

/** Calendar days in Zurich, not steps of 24 hours (as work.spec). */
function zurichDay(offsetDays: number): string {
  const [y, m, d] = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" }).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + offsetDays)).toISOString().slice(0, 10);
}
const DAY = zurichDay(-9);
const EMPTY_DAY = zurichDay(-10);

// The read rights exactly as migrations 0079, 0081 and 0062 give them.
const READS = {
  proposal: ["execute on function public.my_working_day(date)", "execute on function public.my_working_day(date)"],
  versions: ["execute on function public.my_working_day_versions(date)", "execute on function public.my_working_day_versions(date)"],
  notice: ["execute on function public.my_working_time_notice()", "execute on function public.my_working_time_notice()"],
  hours: ["select on public.organization_watched_hours", "select (id, organization_id, weekday, starts, ends, created_at) on public.organization_watched_hours"],
  vendors: ["select on public.push_vendors", "select (vendor, legal_entity, country, dpf_swiss_status, dpf_read_on) on public.push_vendors"],
  channel: ["select on public.organization_push_settings", "select (organization_id, enabled, enabled_since, updated_by, updated_at) on public.organization_push_settings"],
} as const;
type Read = keyof typeof READS;
const restore = (read: Read) => psql(`grant ${READS[read][1]} to authenticated`);

async function whileFailing(reads: Read | readonly Read[], run: () => Promise<void>) {
  const all = typeof reads === "string" ? [reads] : reads;
  try {
    for (const read of all) psql(`revoke ${READS[read][0]} from authenticated`);
    await run();
  } finally {
    for (const read of all) restore(read);
  }
}

/** The notice names every failed read, has one button of at least 44 px, and nothing scrolls sideways at 390 px. */
async function expectNotice(notice: Locator, lines: string[]) {
  await expect(notice.getByRole("status").locator("p")).toHaveText(lines);
  const reload = notice.getByRole("button");
  await expect(reload).toHaveText("Erneut laden");
  expect((await reload.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await notice.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
}

const cleanWork = () => asOwner(`
  delete from public.working_day_versions where user_id = '${NURSE_ID}' and work_date in ('${DAY}', '${EMPTY_DAY}');
  delete from public.working_time_notice_acks where user_id = '${NURSE_ID}' and text_version = '${NOTICE_VERSION}';
  delete from public.visit_events where visit_id = '${VISIT}';
  delete from public.care_visits where id = '${VISIT}'`);
const cleanChannel = () => asOwner(`delete from public.organization_push_settings where organization_id = '${ORG_A}'`);
const seedChannelOn = () => asOwner(`insert into public.organization_push_settings (organization_id, enabled, enabled_since, updated_by) values ('${ORG_A}', true, now(), '${ADMIN_ID}')`);
const cleanHours = () => asOwner(`delete from public.organization_watched_hours where organization_id = '${ORG_A}'`);

const seedWork = () => asOwner(`
  insert into public.working_time_notice_acks (organization_id, user_id, text_version) values ('${ORG_A}', '${NURSE_ID}', '${NOTICE_VERSION}');
  insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end, services_provided, billable, status)
    values ('${ORG_A}', '${VISIT}', private.now() - interval '10 days', '${CASE}', '${TEAM}', '${DAY}', '08:00', '08:45', array['Grundpflege'], false, 'cancelled');
  insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command) values
    ('${ORG_A}', '${VISIT}', '${TEAM}', 'started', 'planned', 'started', timestamp '${DAY} 08:00' at time zone 'Europe/Zurich', '${NURSE_ID}', 'start_visit'),
    ('${ORG_A}', '${VISIT}', '${TEAM}', 'completed', 'started', 'completed', timestamp '${DAY} 08:45' at time zone 'Europe/Zurich', '${NURSE_ID}', 'complete_visit')`);
const seedVersion = () => asOwner(`
  insert into public.working_day_versions (organization_id, user_id, team_id, work_date, version, day_start, day_end, breaks_answer, outside_answer, entries, paid_minutes, care_minutes, break_minutes)
    values ('${ORG_A}', '${NURSE_ID}', '${TEAM}', '${DAY}', 1, timestamp '${DAY} 07:00' at time zone 'Europe/Zurich', timestamp '${DAY} 16:15' at time zone 'Europe/Zurich', 'none', 'none',
            jsonb_build_array(jsonb_build_object('kind', 'care', 'minutes', 45, 'from_proposal', true,
              'start', timestamp '${DAY} 08:00' at time zone 'Europe/Zurich', 'end', timestamp '${DAY} 08:45' at time zone 'Europe/Zurich')), 555, 45, 0)`);
const seedHours = () => asOwner(`
  insert into public.organization_watched_hours (organization_id, weekday, starts, ends, created_by)
    select '${ORG_A}', d, '07:00', '20:00', '${ADMIN_ID}' from generate_series(1, 5) d`);

/** Every confirmed version of the day: paid minutes, care minutes, number of entries. */
const storedDay = () => psql(`select string_agg(format('v%s: %s paid, %s care, %s entries', version, paid_minutes, care_minutes, jsonb_array_length(entries)), '; ' order by version)
  from public.working_day_versions where user_id = '${NURSE_ID}' and work_date = '${DAY}'`);
const storedWeek = () => psql(`select string_agg(weekday::text, ',' order by weekday) from public.organization_watched_hours where organization_id = '${ORG_A}'`);

async function signIn(page: Page, email: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/** What a person does with the form in front of her: start, end, both questions «Keine», confirm. */
async function fillAndConfirm(page: Page) {
  await page.getByLabel("Beginn des Arbeitstags?").fill("07:00");
  await page.getByLabel("Ende des Arbeitstags?").fill("16:15");
  await page.getByRole("group", { name: "Pausen von 30 Minuten oder mehr?" }).getByLabel("Keine", { exact: true }).check();
  await page.getByRole("group", { name: "Arbeit ausserhalb der Einsätze?" }).getByLabel("Keine", { exact: true }).check();
  await page.getByRole("button", { name: "Arbeitstag bestätigen" }).click();
}

const EMPTY_DAY_TEXT = "Keine Einsatzzeiten an diesem Tag.";
const NO_PROPOSAL = "Deine Einsatzzeiten für diesen Tag konnten nicht geladen werden. Du kannst den Tag bestätigen, sobald sie geladen sind.";
const NO_VERSIONS = "Ob du diesen Tag schon bestätigt hast, konnte nicht geladen werden.";
const dayNotice = (page: Page) => page.getByTestId("work-day-unavailable");

test.describe("EMPTY-FORM-GUARD: /work", () => {
  test.beforeEach(() => {
    cleanWork();
    seedWork();
  });
  test.afterAll(() => {
    for (const read of ["proposal", "versions", "notice"] as const) restore(read);
    cleanWork();
  });

  test("control: with every read working, the visit is proposed, and a day without visits can be confirmed", async ({ page }) => {
    await signIn(page, NURSE);
    await page.goto(`/work?datum=${DAY}`);
    await expect(page.getByLabel("Abschnitt 1 von")).toHaveValue("08:00");
    await expect(page.getByLabel("Abschnitt 1 bis")).toHaveValue("08:45");
    await expect(page.getByText(EMPTY_DAY_TEXT)).toHaveCount(0);
    await page.goto(`/work?datum=${EMPTY_DAY}`);
    await expect(page.getByText(EMPTY_DAY_TEXT)).toBeVisible();
    await expect(page.getByRole("button", { name: "Arbeitstag bestätigen" })).toBeVisible();
  });

  test("A1: her visit times could not be read: no day without them is stored", async ({ page }) => {
    await signIn(page, NURSE);
    await whileFailing("proposal", async () => {
      await page.goto(`/work?datum=${DAY}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const confirm = page.getByRole("button", { name: "Arbeitstag bestätigen" });
      const offered = (await confirm.count()) > 0;
      await expect.soft(page.getByText(EMPTY_DAY_TEXT), "the page says there were no visits").toHaveCount(0);
      expect.soft(offered, "the form is offered").toBe(false);
      if (offered) {
        await fillAndConfirm(page);
        await expect(page.getByRole("heading", { name: "Bestätigt (Fassung 1)" })).toBeVisible();
      }
      await expectNotice(dayNotice(page), [NO_PROPOSAL]);
      // A second failure keeps the notice; another day and the export stay reachable.
      await dayNotice(page).getByRole("button").click();
      await expect(dayNotice(page).getByRole("button")).not.toHaveAttribute("aria-busy", "true");
      await expectNotice(dayNotice(page), [NO_PROPOSAL]);
      await expect(page.getByRole("link", { name: "← Vortag" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Als CSV herunterladen" })).toBeVisible();
    });
    expect(storedDay(), "stored although her visit was never shown").toBe("");
    // The read works again: the same page now has the form with her visit in it, and what she confirms contains it.
    await dayNotice(page).getByRole("button").click();
    await expect(page.getByLabel("Abschnitt 1 von")).toHaveValue("08:00");
    await expect(dayNotice(page)).toHaveCount(0);
    await fillAndConfirm(page);
    await expect(page.getByRole("heading", { name: "Bestätigt (Fassung 1)" })).toBeVisible();
    expect(storedDay()).toBe("v1: 555.0 paid, 45.0 care, 1 entries");
  });

  test("A2: her confirmed versions could not be read: the day is not shown as unconfirmed", async ({ page }) => {
    seedVersion();
    await signIn(page, NURSE);
    await page.goto(`/work?datum=${DAY}`);
    await expect(page.getByRole("heading", { name: "Bestätigt (Fassung 1)" })).toBeVisible(); // control
    await whileFailing("versions", async () => {
      await page.goto(`/work?datum=${DAY}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const confirm = page.getByRole("button", { name: "Arbeitstag bestätigen" });
      const offered = (await confirm.count()) > 0;
      if (offered) {
        await fillAndConfirm(page); // the dead end: refused for want of a reason, and the form has no field for it
        await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
        await expect(page.getByLabel("Grund", { exact: true })).toHaveCount(0);
      }
      expect(storedDay()).toBe("v1: 555.0 paid, 45.0 care, 1 entries");
      expect(offered, "a confirmed day is offered as unconfirmed").toBe(false);
      await expectNotice(dayNotice(page), [NO_VERSIONS]);
    });
    await dayNotice(page).getByRole("button").click();
    await expect(page.getByRole("heading", { name: "Bestätigt (Fassung 1)" })).toBeVisible();
  });

  test("A3: the state of the information text could not be read: she is not asked to confirm it again", async ({ page }) => {
    await signIn(page, NURSE);
    await whileFailing("notice", async () => {
      await page.goto(`/work?datum=${DAY}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("button", { name: "Gelesen und verstanden" })).toHaveCount(0);
      await expectNotice(dayNotice(page), ["Dein Arbeitstag konnte nicht geladen werden."]);
    });
    await dayNotice(page).getByRole("button").click();
    await expect(page.getByLabel("Abschnitt 1 von")).toHaveValue("08:00");
  });

  test("A4: a confirmed day whose proposal could not be read stays, and its correction keeps her visit", async ({ page }) => {
    seedVersion();
    await signIn(page, NURSE);
    await whileFailing("proposal", async () => {
      await page.goto(`/work?datum=${DAY}`);
      await expect(page.getByRole("heading", { name: "Bestätigt (Fassung 1)" })).toBeVisible();
      await expect(page.getByLabel("Abschnitt 1 von")).toHaveValue("08:00");
      const notice = page.getByTestId("work-proposal-unavailable");
      await expectNotice(notice, ["Der Vorschlag aus deinen Einsätzen konnte nicht geladen werden. Du siehst den Tag, wie du ihn bestätigt hast."]);
      await page.getByRole("button", { name: "Korrigieren" }).click();
      await expect(notice.getByRole("button"), "no reload while she corrects").toHaveCount(0);
      await page.getByLabel("Ende des Arbeitstags?").fill("16:30");
      await page.getByLabel("Grund", { exact: true }).selectOption("time_wrong");
      await page.getByRole("button", { name: "Korrektur bestätigen" }).click();
      await expect(page.getByRole("heading", { name: "Bestätigt (Fassung 2)" })).toBeVisible();
    });
    expect(storedDay()).toBe("v1: 555.0 paid, 45.0 care, 1 entries; v2: 570.0 paid, 45.0 care, 1 entries");
  });

  test("A5: both reads failed: each is named, with one button and no form", async ({ page }) => {
    await signIn(page, NURSE);
    await whileFailing(["proposal", "versions"], async () => {
      await page.goto(`/work?datum=${DAY}`);
      await expectNotice(dayNotice(page), [NO_PROPOSAL, NO_VERSIONS]);
      await expect(page.getByRole("button", { name: "Arbeitstag bestätigen" })).toHaveCount(0);
      await expect(page.getByText(EMPTY_DAY_TEXT)).toHaveCount(0);
    });
  });
});

const NO_HOURS = "Die besetzten Zeiten konnten nicht geladen werden. Du kannst sie ändern, sobald sie geladen sind.";
const NO_CHANNEL = "Ob die Benachrichtigung ausserhalb der App eingeschaltet ist, konnte nicht geladen werden.";

test.describe("EMPTY-FORM-GUARD: /admin", () => {
  const section = (page: Page) => page.getByRole("region", { name: "Benachrichtigung ausserhalb der App" });
  test.beforeEach(() => {
    cleanHours();
    cleanChannel();
    seedHours();
  });
  test.afterAll(() => {
    for (const read of ["hours", "channel", "vendors"] as const) restore(read);
    cleanHours();
    cleanChannel();
  });

  test("B1: the watched hours could not be read: the stored week stays whole", async ({ page }) => {
    await signIn(page, ADMIN);
    await page.goto("/admin");
    await expect(section(page).getByLabel("Besetzte Zeiten Fr")).toHaveValue("07:00-20:00"); // control
    await whileFailing("hours", async () => {
      await page.goto("/admin");
      await expect(section(page)).toBeVisible();
      const save = section(page).getByRole("button", { name: "Zeiten speichern" });
      const offered = (await save.count()) > 0;
      await expect.soft(page.getByTestId("no-watched-hours"), "the page says that no hours are recorded").toHaveCount(0);
      expect.soft(offered, "the form is offered").toBe(false);
      if (offered) {
        await section(page).getByLabel("Besetzte Zeiten Mo").fill("07:00-20:00");
        await save.click();
        await expect(section(page).getByRole("status")).toHaveText("Gespeichert.");
      }
    });
    expect(storedWeek(), "weekdays still stored").toBe("1,2,3,4,5");
    const notice = section(page).getByTestId("watched-hours-unavailable");
    await expectNotice(notice, [NO_HOURS]);
    await notice.getByRole("button").click();
    await expect(section(page).getByLabel("Besetzte Zeiten Fr")).toHaveValue("07:00-20:00");
    // UXR-451: the form says that the whole week is saved, and a cleared day is taken out of it.
    await expect(section(page).getByTestId("watched-hours-whole-week")).toHaveText("Gespeichert wird die ganze Woche. Ein leerer Tag gilt als nicht besetzt.");
    await section(page).getByLabel("Besetzte Zeiten Fr").fill("");
    await section(page).getByRole("button", { name: "Zeiten speichern" }).click();
    await expect(section(page).getByRole("status")).toHaveText("Gespeichert.");
    expect(storedWeek()).toBe("1,2,3,4");
  });

  test("B2: the state of the channel could not be read: no «Ausgeschaltet» and no switch; the hours stay", async ({ page }) => {
    await signIn(page, ADMIN);
    await whileFailing("channel", async () => {
      await page.goto("/admin");
      await expectNotice(section(page).getByTestId("push-channel-unavailable"), [NO_CHANNEL]);
      await expect(section(page).getByTestId("push-channel")).toHaveCount(0);
      await expect(section(page).getByRole("button", { name: "Einschalten" })).toHaveCount(0);
      await expect(section(page).getByLabel("Besetzte Zeiten Fr")).toHaveValue("07:00-20:00");
    });
  });

  test("B3: the vendor list could not be read, channel off: never «kein Anbieter freigegeben», and no switch", async ({ page }) => {
    await signIn(page, ADMIN);
    await whileFailing("vendors", async () => {
      await page.goto("/admin");
      await expectNotice(section(page).getByTestId("push-channel-unavailable"),
        ["Die Anbieter konnten nicht geladen werden. Einschalten geht erst, wenn sie geladen sind."]);
      await expect(section(page).getByTestId("push-channel")).toHaveText("Ausgeschaltet");
      await expect(section(page).getByText("Noch kein Anbieter freigegeben")).toHaveCount(0);
      await expect(section(page).getByRole("button", { name: "Einschalten" })).toHaveCount(0);
    });
  });

  test("B4: the vendor list could not be read, channel on: switching off still works", async ({ page }) => {
    seedChannelOn();
    await signIn(page, ADMIN);
    await whileFailing("vendors", async () => {
      await page.goto("/admin");
      await expectNotice(section(page).getByTestId("push-channel-unavailable"),
        ["Die Anbieter konnten nicht geladen werden. Ausschalten geht weiterhin."]);
      await section(page).getByRole("button", { name: "Ausschalten" }).click();
      await expect(section(page).getByTestId("push-channel")).toHaveText("Ausgeschaltet");
    });
    expect(psql(`select enabled from public.organization_push_settings where organization_id = '${ORG_A}'`)).toBe("f");
  });

  test("B5: all three reads failed: each is named, no switch and no form", async ({ page }) => {
    await signIn(page, ADMIN);
    await whileFailing(["channel", "vendors", "hours"], async () => {
      await page.goto("/admin");
      await expectNotice(section(page).getByTestId("push-channel-unavailable"), [NO_CHANNEL, "Die Anbieter konnten nicht geladen werden."]);
      await expectNotice(section(page).getByTestId("watched-hours-unavailable"), [NO_HOURS]);
      await expect(section(page).getByRole("button", { name: /schalten$/ })).toHaveCount(0);
      await expect(section(page).getByRole("button", { name: "Zeiten speichern" })).toHaveCount(0);
    });
    expect(storedWeek()).toBe("1,2,3,4,5");
  });
});
