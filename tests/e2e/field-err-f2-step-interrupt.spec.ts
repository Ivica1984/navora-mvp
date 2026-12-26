import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { RELOAD_PAGE_LABEL, stepInterruptedText, stepReloadedText } from "@/features/field/action-failure";

// FIELD-ERR-F2 (brief docs/agents/briefs/FIELD-ERR-F2.md with the PO amendment 2026-11-30 09:39). A /field step outside
// the report card that throws instead of answering frees its button, claims no outcome, keeps the typed text and the
// card then shows the stored state; a retry creates no second fact. Fixed, checkable rule; no AI.
//
// How the failure is made (as in FIELD-ERR-F1): a Next.js server action is a POST with a `next-action` header.
// `page.route` aborts it before it reaches the server ("before": nothing stored), or lets it reach the server and drops
// only the answer (`route.fetch()`, then `route.abort()`: "after": the database committed, the browser never hears it).
// The refresh (a GET) is never touched, so the card reloads the stored state.
//
// Fixture: local Supabase only (port 54322), written once as the table owner like supabase/seed.sql. Only Testorganisation
// C (Testteam C, Testfall C1) gets rows: its own visits today at times no other spec uses (18:30 … 21:25; FIELD-ERR-F1
// uses 12:00 … 18:15, obs1 07:00), so no count of org A, B, D or S changes. Synthetic only. A local re-run needs
// `supabase db reset` like every other spec (playwright.config.ts).
//   teamc.test (…960): registered nurse of Testteam C, responsible for every fixture visit.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-ERR-F2 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

type Status = "planned" | "started";
type Fixture = { id: string; start: string; end: string; status: Status };
const pad = (n: number) => String(n).padStart(2, "0");
function fixture(n: number, start: string, status: Status): Fixture {
  const [h, m] = start.split(":").map(Number);
  const endMinutes = h * 60 + m + 25;
  return { id: `00000000-0000-4000-a000-0000000fe2${pad(n)}`, start, end: `${pad(Math.floor(endMinutes / 60))}:${pad(endMinutes % 60)}`, status };
}
const V = {
  start390: fixture(1, "18:30", "planned"),
  start1440: fixture(2, "19:05", "planned"),
  complete390: fixture(3, "19:40", "started"),
  correctBefore390: fixture(4, "20:15", "started"),
  correctAfter390: fixture(5, "20:50", "started"),
  cancel390: fixture(6, "21:25", "planned"),
} as const;

// The start event of a "started" fixture: 40 minutes ago, but never before the Zurich day of the visit. VIS1 (0089)
// refuses `complete_visit` with `started_before_date` when the latest start lies on a day before `visit_date`; a CI run
// between 00:00 and 00:40 Zurich would otherwise seed a start on the previous day (red `ci` 46763968144 and
// 46763981823 on 269f35ca, 2026-12-02 00:04 Zurich). The product rule is right; the fixture was not.
const STARTED_AT = `greatest(private.now() - interval '40 minutes',
  (date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich'))`;

/** Seconds since the start of the Zurich day, read from the database clock the commands use. */
const secondsIntoZurichDay = () =>
  Number(psql(`select floor(extract(epoch from (private.now() at time zone 'Europe/Zurich')
                - date_trunc('day', private.now() at time zone 'Europe/Zurich')))`));

// The corrected time is the start plus one whole minute and must not lie after now. In the first two minutes of a Zurich
// day that is impossible, so the fixture waits until 00:02 instead of skipping a test.
const MIN_SECONDS_INTO_DAY = 120;

function seedFixtures() {
  const wait = MIN_SECONDS_INTO_DAY - secondsIntoZurichDay();
  if (wait > 0) execFileSync("sleep", [String(wait + 1)]);
  const statements: string[] = [];
  for (const v of Object.values(V)) {
    // Idempotent: Playwright restarts the worker after a failed test and runs beforeAll again (workers 1, retries 0);
    // a second insert of the same visit id would fail every later test of this file instead of only the first one.
    statements.push(
      `insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                       services_provided, billable, status, planned_minutes_a, responsible_user_id)
       values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
               (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
               '${v.status}', 25, '${NURSE_ID}')
       on conflict (id) do nothing`,
    );
    if (v.status === "started") {
      statements.push(
        `insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
         select '${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${NURSE_ID}', 'start_visit'
         where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'started')`,
      );
    }
  }
  psql(`begin; ${statements.join(";\n")}; commit;`);
}

const storedStatus = (v: Fixture) => psql(`select status from public.care_visits where id = '${v.id}'`);
const eventCount = (v: Fixture, type: string) =>
  Number(psql(`select count(*) from public.visit_events where visit_id = '${v.id}' and event_type = '${type}'`));
function corrections(v: Fixture): { count: number; reasons: string[] } {
  const rows = psql(`select c.reason from public.visit_time_corrections c join public.visit_events e on e.id = c.event_id
                     where e.visit_id = '${v.id}' order by c.id`);
  const reasons = rows ? rows.split("\n") : [];
  return { count: reasons.length, reasons };
}
/** The Zurich wall time one minute after the fixture's start event (later than recorded, still before now). */
const correctedTime = (v: Fixture) =>
  psql(`select to_char((occurred_at + interval '1 minute') at time zone 'Europe/Zurich', 'HH24:MI') from public.visit_events
        where visit_id = '${v.id}' and event_type = 'started'`);

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function openCard(page: Page, width: number, v: Fixture): Promise<Locator> {
  await page.setViewportSize({ width, height: 900 });
  await signIn(page);
  await page.goto("/field");
  const card = page.getByRole("article", { name: new RegExp(`${v.start} – ${v.end}`) });
  await expect(card).toHaveCount(1);
  return card;
}

/** Fails the next server action of the page once ("before": never reaches the server; "after": answer dropped). */
async function failNextAction(page: Page, when: "before" | "after"): Promise<() => Promise<void>> {
  let done = false;
  let signal: () => void = () => {};
  const happened = new Promise<void>((resolve) => (signal = resolve));
  const handler = async (route: Route) => {
    const request = route.request();
    if (done || request.method() !== "POST" || !request.headers()["next-action"]) return route.fallback();
    done = true;
    if (when === "after") await route.fetch();
    await route.abort("failed");
    signal();
  };
  await page.route("**/*", handler);
  return async () => {
    await happened;
    await page.unroute("**/*", handler);
  };
}

async function noHorizontalScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test.describe("FIELD-ERR-F2: a /field step that throws claims no outcome and creates no second fact", () => {
  test.beforeAll(() => {
    test.setTimeout(MIN_SECONDS_INTO_DAY * 1000 + 60_000);
    seedFixtures();
  });

  for (const width of [390, 1440]) {
    test(`${width} px: «Einsatz starten» aborted before the server: message without outcome, button free; the second try starts the visit once`, async ({ page }) => {
      const v = width === 1440 ? V.start1440 : V.start390;
      const card = await openCard(page, width, v);
      await expect(card.getByTestId("visit-status")).toHaveText("Geplant");

      const failed = await failNextAction(page, "before");
      await card.getByRole("button", { name: "Einsatz starten" }).click();
      await failed();

      const alert = card.getByTestId("step-interrupted");
      await expect(alert).toHaveAttribute("role", "alert");
      await expect(alert.locator("p")).toHaveText(stepInterruptedText("start"));
      const reload = alert.getByRole("button", { name: RELOAD_PAGE_LABEL });
      await expect(reload).toBeVisible();
      expect((await reload.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      // No outcome claimed, no status the database did not store.
      await expect(card.getByTestId("visit-status")).toHaveText("Geplant");
      await expect(card).not.toContainText("nicht begonnen");
      await expect(card).not.toContainText("nicht gestartet");
      await expect(card.getByRole("button", { name: "Einsatz starten" })).toBeEnabled();
      expect(storedStatus(v)).toBe("planned");
      await noHorizontalScroll(page);

      // The person decides to try again (no background retry).
      await card.getByRole("button", { name: "Einsatz starten" }).click();
      await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
      await expect(card.getByTestId("step-interrupted")).toHaveCount(0);
      expect(storedStatus(v)).toBe("started");
      expect(eventCount(v, "started")).toBe(1);
    });
  }

  test("390 px: «Einsatz abschliessen» whose answer is lost after the commit shows the stored «Abgeschlossen» and no «nicht beendet»", async ({ page }) => {
    const v = V.complete390;
    const card = await openCard(page, 390, v);
    await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");

    const failed = await failNextAction(page, "after");
    await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
    await failed();

    await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen");
    const alert = card.getByTestId("step-interrupted");
    await expect(alert).toHaveAttribute("role", "alert");
    await expect(alert).toHaveText(stepReloadedText("complete"));
    await expect(alert.getByRole("button")).toHaveCount(0);
    await expect(card).not.toContainText("nicht beendet");
    await expect(card).not.toContainText("nicht bestätigt");
    // A second «Abschliessen» is not offered; the database stored one end only (pgTAP 194 §2: a retry is refused).
    await expect(card.getByRole("button", { name: "Einsatz abschliessen" })).toHaveCount(0);
    expect(storedStatus(v)).toBe("completed");
    expect(eventCount(v, "completed")).toBe(1);
    await noHorizontalScroll(page);
  });

  for (const when of ["before", "after"] as const) {
    test(`390 px: a time correction aborted ${when === "before" ? "before the server" : "after the commit"} keeps the typed reason; the second try leaves exactly one correction with it`, async ({ page }) => {
      const v = when === "before" ? V.correctBefore390 : V.correctAfter390;
      const card = await openCard(page, 390, v);
      await card.getByText("Zeiten ansehen und korrigieren").click();
      const started = card.getByRole("list", { name: "Zeitverlauf" }).getByRole("listitem").filter({ hasText: "Gestartet" });
      await started.getByRole("button", { name: "Korrigieren" }).click();
      const time = correctedTime(v);
      const reason = `Synthetisch: Beginn eine Minute später, Abbruch ${when}.`;
      await started.getByLabel("Richtige Uhrzeit").fill(time);
      await started.getByLabel("Begründung").fill(reason);

      const failed = await failNextAction(page, when);
      await started.getByRole("button", { name: "Korrektur speichern" }).click();
      await failed();

      const alert = started.getByTestId("step-interrupted");
      await expect(alert).toHaveAttribute("role", "alert");
      if (when === "before") {
        await expect(alert.locator("p")).toHaveText(stepInterruptedText("correct_time"));
        expect(corrections(v).count).toBe(0);
      } else {
        // The correction is stored; the reloaded time line shows it and the text switches to the neutral one.
        await expect(alert).toHaveText(stepReloadedText("correct_time"));
        await expect(started).toContainText("korrigiert");
        expect(corrections(v)).toEqual({ count: 1, reasons: [reason] });
      }
      await expect(started).not.toContainText("nicht korrigiert");
      // AUT-256: the typed reason and time are still in the form; the button is free.
      await expect(started.getByLabel("Begründung")).toHaveValue(reason);
      await expect(started.getByLabel("Richtige Uhrzeit")).toHaveValue(time);
      await expect(started.getByRole("button", { name: "Korrektur speichern" })).toBeEnabled();
      await noHorizontalScroll(page);

      // The second try carries the held key of this intent (amendment 09:39, decision 1 (a)): exactly one row.
      await started.getByRole("button", { name: "Korrektur speichern" }).click();
      await expect(started.getByRole("button", { name: "Korrektur speichern" })).toHaveCount(0);
      await expect(started).toContainText("korrigiert");
      await expect(started).toContainText(reason);
      expect(corrections(v)).toEqual({ count: 1, reasons: [reason] });
    });
  }

  test("390 px: «Absage speichern» aborted: message without outcome, form keeps its text, «Abbrechen» stays usable", async ({ page }) => {
    const v = V.cancel390;
    const card = await openCard(page, 390, v);
    await card.getByTestId("visit-more").click();
    await card.getByRole("button", { name: "Einsatz absagen" }).click();
    const group = card.getByRole("group", { name: "Einsatz absagen" });
    await group.locator("select[name=code]").selectOption("team_cancelled");
    const note = "Synthetisch: Absage, Verbindung bricht ab.";
    await group.locator("textarea[name=note]").fill(note);

    const failed = await failNextAction(page, "before");
    await group.getByRole("button", { name: "Absage speichern" }).click();
    await failed();

    const alert = card.getByTestId("step-interrupted");
    await expect(alert).toHaveAttribute("role", "alert");
    await expect(alert.locator("p")).toHaveText(stepInterruptedText("cancel"));
    await expect(card.getByTestId("visit-status")).toHaveText("Geplant");
    await expect(card).not.toContainText("nicht abgesagt");
    await expect(group.locator("select[name=code]")).toHaveValue("team_cancelled");
    await expect(group.locator("textarea[name=note]")).toHaveValue(note);
    await expect(group.getByRole("button", { name: "Absage speichern" })).toBeEnabled();
    const abort = group.getByRole("button", { name: "Abbrechen" });
    await expect(abort).toBeEnabled();
    expect(storedStatus(v)).toBe("planned");
    await noHorizontalScroll(page);

    // «Abbrechen» closes the form; nothing was stored.
    await abort.click();
    await expect(card.getByRole("group", { name: "Einsatz absagen" })).toHaveCount(0);
    expect(storedStatus(v)).toBe("planned");
  });
});
