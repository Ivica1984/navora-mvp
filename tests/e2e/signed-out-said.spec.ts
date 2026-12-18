import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// SIGNED-OUT-SAID part 2 (brief docs/agents/briefs/SIGNED-OUT-SAID.md, ADR-278; #2806, CGR-404, UXR-488, UXR-489):
// her session is ended on the server while /field is open with text she typed. Within one signal poll (30 s, the
// criterion says at most 60 s) /login is in view with the signed-out words, the heading has the focus, no client data are
// on the screen, and the unsent text is named by its field and visit time, never by its text. She signs in again as the
// same person in the same tab: the text is back at the same visit, marked, and was never sent by itself.
//
// How the session ends: its rows in `auth.sessions` are deleted (as an end elsewhere or a revoke does); the token in her
// cookie is then refused (`session_not_found`). Fixture: local Supabase only (port 54322), two own visits today in
// Testorganisation C at times no other spec uses, removed afterwards. Synthetic only. workers: 1, so ending the nurse's
// sessions touches no other running test.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const visit = (n: number, start: string, end: string) => ({ id: `00000000-0000-4000-a000-0000000f7d${String(n).padStart(2, "0")}`, start, end });
const V = { poll: visit(1, "11:41", "11:47"), tap: visit(2, "11:51", "11:57") };
type Visit = (typeof V)[keyof typeof V];
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

const HEADING = "Du bist abgemeldet";
/** One signal poll (30 s) plus the way to /login; the criterion allows 60 s. */
const NOTICED_WITHIN_MS = 60_000;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("SIGNED-OUT-SAID fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

const DAY_START = `(date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich')`;
const STARTED_AT = `greatest(private.now() - interval '40 minutes', ${DAY_START})`;

function seed() {
  for (const v of Object.values(V)) {
    psql(`begin;
      insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                      services_provided, billable, status, planned_minutes_a, responsible_user_id)
      values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
              (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
              'started', 6, '${NURSE_ID}')
      on conflict (id) do nothing;
      insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
      select '${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${NURSE_ID}', 'start_visit'
      where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'started');
      commit;`);
  }
}

/** The end of her session on the server, as a sign-out elsewhere or a revoke does it. */
const endHerSessions = () => psql(`delete from auth.sessions where user_id = '${NURSE_ID}'`);

const cardOf = (page: Page, v: Visit): Locator => page.getByRole("article", { name: new RegExp(`${v.start} – ${v.end}`) });
const newNote = (card: Locator): Locator => card.getByLabel("Neue Beobachtung");
const storedNotes = (v: Visit) => psql(`select count(*) from public.visit_observations where visit_id = '${v.id}'`);

async function signIn(page: Page) {
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function openField(page: Page, width: number) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto("/login");
  await signIn(page);
  if (new URL(page.url()).pathname !== "/field") await page.goto("/field");
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
  // Marks the tab's memory: a document load would remove it, and with it her text.
  await page.evaluate(() => { (window as unknown as { sosTab?: number }).sosTab = 1; });
}

async function typeNote(card: Locator, text: string) {
  await card.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 5_000 });
  await newNote(card).fill(text);
}

/** /login says she is signed out, the heading has the focus, nothing of the day is on the screen. */
async function expectSignedOutWords(page: Page, v: Visit, text: string) {
  await page.waitForURL((url) => url.pathname === "/login", { timeout: NOTICED_WITHIN_MS });
  const heading = page.getByRole("heading", { name: HEADING });
  await expect(heading).toBeVisible();
  await expect(heading).toBeFocused();
  await expect(page.getByRole("article"), "no client data on /login").toHaveCount(0);
  await expect(page.getByLabel("Neue Beobachtung")).toHaveCount(0);
  const unsent = page.getByTestId("signed-out-unsent");
  await expect(unsent).toContainText(`Neue Beobachtung (${v.start} – ${v.end})`);
  expect(await page.locator("body").innerText(), "the text itself is never on /login").not.toContain(text);
  expect(await page.evaluate(() => (window as unknown as { sosTab?: number }).sosTab), "same tab memory, no document load").toBe(1);
}

test.describe("SIGNED-OUT-SAID: her session ended elsewhere, /login says so, her text waits for her", () => {
  test.beforeAll(() => seed());
  test.afterAll(() => {
    const ids = Object.values(V).map((v) => `'${v.id}'`).join(",");
    psql(`delete from public.visit_observations where visit_id in (${ids});`);
  });

  test("390 px: the signal poll notices it, /login names the field, the same person gets her text back", async ({ page }) => {
    test.setTimeout(150_000);
    const text = "Synthetisch: Gangbild sicher (SOS 1).";
    await openField(page, 390);
    const card = cardOf(page, V.poll);
    await typeNote(card, text);
    endHerSessions();
    await expectSignedOutWords(page, V.poll, text);

    await signIn(page);
    if (new URL(page.url()).pathname !== "/field") await page.getByTestId("tab-bar").locator('a[href="/field"]').click();
    const again = cardOf(page, V.poll);
    await expect(newNote(again), "her text is back at the same visit").toHaveValue(text, { timeout: 20_000 });
    await expect(again.getByTestId("unsent-restored")).toHaveText("Dein Text ist wieder da. Er ist noch nicht gespeichert.");
    expect(storedNotes(V.poll), "nothing was sent by itself").toBe("0");
    await expect(page.getByTestId("signed-out")).toHaveCount(0);
  });

  test("1440 px: she taps «Beobachtung speichern» before the page has noticed: the same words, the text is not lost", async ({ page }) => {
    test.setTimeout(150_000);
    const text = "Synthetisch: Trinkmenge besprochen (SOS 2).";
    await openField(page, 1440);
    const card = cardOf(page, V.tap);
    await typeNote(card, text);
    endHerSessions();
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    await expectSignedOutWords(page, V.tap, text);
    expect(storedNotes(V.tap), "a refused session stores nothing").toBe("0");

    await signIn(page);
    if (new URL(page.url()).pathname !== "/field") await page.goto("/field");
    const again = cardOf(page, V.tap);
    await expect(newNote(again), "her text is back").toHaveValue(text, { timeout: 20_000 });
    await expect(again.getByTestId("unsent-restored")).toBeVisible();
    expect(storedNotes(V.tap)).toBe("0");
  });

  test("390 px: back button after her own «Abmelden» does not bring the old /field page with client data back", async ({ page }) => {
    test.setTimeout(120_000);
    await openField(page, 390);
    await expect(cardOf(page, V.poll)).toBeVisible();
    await page.getByTestId("tab-more-button").click();
    await page.getByTestId("tab-more").getByRole("button", { name: "Abmelden" }).click();
    await page.waitForURL((url) => url.pathname === "/login");
    await page.goBack();
    await page.waitForLoadState();
    await page.waitForTimeout(2_000); // a page restored from a cache would be on screen by now
    await expect(page.getByRole("article"), "no visit card after «back»").toHaveCount(0);
    await expect(page.getByLabel("Neue Beobachtung")).toHaveCount(0);
  });
});
