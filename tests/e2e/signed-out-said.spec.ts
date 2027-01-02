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
const OTHER_NURSE = "pflege.test@navora.test"; // another person (Testteam Nord, organisation A), for F4
const visit = (n: number, start: string, end: string) => ({ id: `00000000-0000-4000-a000-0000000f7d${String(n).padStart(2, "0")}`, start, end });
// The later cases (F4, F5, criterion 5) type at the same two visits again, each in a fresh tab: no further visits of team C
// are added, so the specs that read team C afterwards see the same rows as before.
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
const endSessionsOf = (userId: string) => psql(`delete from auth.sessions where user_id = '${userId}'`);
const endHerSessions = () => endSessionsOf(NURSE_ID);

// Criterion 5 (row 3 of the contract input): the sign-in service of the local stand-in gives no answer. The container is
// paused, not stopped: it keeps its address, so the gateway reaches it again at once when it is resumed, and a question
// asked meanwhile waits and then fails at the gateway (no answer, a 5xx), never «session ended». Local Supabase only.
function authContainer(): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("SIGNED-OUT-SAID fixture: only the local Supabase stand-in");
  const names = execFileSync("docker", ["ps", "--all", "--filter", "name=supabase_auth_", "--format", "{{.Names}}"], { encoding: "utf8" })
    .trim().split("\n").filter(Boolean);
  if (names.length !== 1) throw new Error(`SIGNED-OUT-SAID fixture: expected one local sign-in container, found ${names.length}`);
  return names[0];
}
const docker = (...args: string[]) => execFileSync("docker", args, { encoding: "utf8" }).trim();
function resumeSignIn() {
  const name = authContainer();
  if (docker("inspect", "-f", "{{.State.Paused}}", name) === "true") docker("unpause", name);
}
async function whileSignInSilent(run: () => Promise<void>) {
  docker("pause", authContainer());
  try {
    await run();
  } finally {
    resumeSignIn();
  }
}

const cardOf = (page: Page, v: Visit): Locator => page.getByRole("article", { name: new RegExp(`${v.start} – ${v.end}`) });
const newNote = (card: Locator): Locator => card.getByLabel("Neue Beobachtung");
const storedNotes = (v: Visit) => psql(`select count(*) from public.visit_observations where visit_id = '${v.id}'`);

async function signIn(page: Page, email = NURSE) {
  await page.getByLabel("E-Mail").fill(email);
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
  // An earlier case of this file may have paused the visit already; the note field is the same then.
  const pause = card.getByRole("button", { name: "Pause", exact: true });
  if (await pause.isVisible()) {
    await pause.click();
    await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 5_000 });
  }
  await expect(newNote(card)).toBeVisible();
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
    resumeSignIn();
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
  test("390 px (F5): her own «Abmelden» in the menu deletes her text; signing in again brings nothing back", async ({ page }) => {
    test.setTimeout(120_000);
    const text = "Synthetisch: eigener Abmeldetext (SOS 4).";
    await openField(page, 390);
    const card = cardOf(page, V.tap);
    await typeNote(card, text);
    await page.getByTestId("tab-more-button").click();
    await page.getByTestId("tab-more").getByRole("button", { name: "Abmelden" }).click();
    await page.waitForURL((url) => url.pathname === "/login");
    await expect(page.getByTestId("signed-out-unsent"), "her own sign-out names nothing to come back").toHaveCount(0);
    expect(await page.locator("body").innerText()).not.toContain(text);

    await signIn(page);
    if (new URL(page.url()).pathname !== "/field") await page.goto("/field");
    await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
    const again = cardOf(page, V.tap);
    await expect(again).toBeVisible();
    await expect(newNote(again), "deleted on her own sign-out").toHaveValue("");
    await expect(page.getByTestId("unsent-restored")).toHaveCount(0);
    expect(storedNotes(V.tap), "nothing was sent by itself").toBe("0");
  });

  test("1440 px (F4): another person signs in on this tab: nothing of the text is left, and it does not come back later", async ({ page }) => {
    test.setTimeout(180_000);
    const text = "Synthetisch: nur fuer sie bestimmt (SOS 3).";
    await openField(page, 1440);
    await typeNote(cardOf(page, V.poll), text);
    endHerSessions();
    await expectSignedOutWords(page, V.poll, text);

    // B signs in on the same tab (no document load in between): none of A's words, no «wieder da» line, on any page.
    await signIn(page, OTHER_NURSE);
    if (new URL(page.url()).pathname !== "/field") await page.goto("/field");
    await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
    expect(await page.locator("body").innerText(), "A's text is never shown to B").not.toContain(text);
    await expect(page.getByTestId("unsent-restored")).toHaveCount(0);
    for (const field of await page.getByLabel("Neue Beobachtung").all()) await expect(field).not.toHaveValue(text);
    await page.getByRole("button", { name: "Abmelden", exact: true }).click(); // 1440 px: the sidebar's button (the tab bar is hidden)
    await page.waitForURL((url) => url.pathname === "/login");

    // A signs in again on the same tab: her text was deleted when B came, so nothing comes back.
    await signIn(page);
    if (new URL(page.url()).pathname !== "/field") await page.goto("/field");
    const again = cardOf(page, V.poll);
    await expect(again).toBeVisible();
    await expect(newNote(again)).toHaveValue("");
    await expect(page.getByTestId("unsent-restored")).toHaveCount(0);
    expect(storedNotes(V.poll)).toBe("0");
  });

  test("390 px (criterion 5): no connection, then a sign-in service that does not answer: never «abgemeldet», the text stays", async ({ page }) => {
    test.setTimeout(240_000);
    const text = "Synthetisch: Text bleibt ohne Antwort (SOS 5).";
    await openField(page, 390);
    const card = cardOf(page, V.poll);
    await typeNote(card, text);

    const staysWithHerText = async (why: string) => {
      expect(new URL(page.url()).pathname, why).toBe("/field");
      await expect(page.getByRole("heading", { name: HEADING }), why).toHaveCount(0);
      await expect(newNote(card), why).toHaveValue(text);
      expect(await page.evaluate(() => (window as unknown as { sosTab?: number }).sosTab), "same tab memory").toBe(1);
    };

    // No connection for longer than one signal poll (30 s): the poll fails, which is no answer about her session.
    await page.context().setOffline(true);
    try {
      await page.waitForTimeout(40_000);
      await staysWithHerText("no connection");
    } finally {
      await page.context().setOffline(false);
    }

    // The sign-in service gives no answer for longer than the gateway waits (60 s): the poll's question fails with a 5xx,
    // which the shared rule reads as «not available», never as «session ended».
    await whileSignInSilent(async () => {
      await page.waitForTimeout(75_000);
      await staysWithHerText("sign-in service without an answer");
    });

    // The service answers again: she is still signed in, her text is still there and was not sent.
    await page.waitForTimeout(35_000);
    await staysWithHerText("after the service answers again");
    expect(storedNotes(V.poll), "nothing was sent by itself").toBe("0");
  });

  for (const view of [
    { path: "/team", email: "pflege.test@navora.test", id: "00000000-0000-4000-a000-000000000902", width: 1440 },
    { path: "/operations", email: "ops.test@navora.test", id: "00000000-0000-4000-a000-000000000904", width: 390 },
  ] as const) {
    test(`${view.width} px: ${view.path}, her session ended on the server: /login says so within 60 s, no client data`, async ({ page }) => {
      test.setTimeout(150_000);
      await page.setViewportSize({ width: view.width, height: 844 });
      await page.goto("/login");
      await signIn(page, view.email);
      if (new URL(page.url()).pathname !== view.path) await page.goto(view.path);
      // /team has the hydration gate (TEAM-HYDRATE); /operations has none, and its signal poll starts with its script,
      // which the 60 s of the criterion include.
      if (view.path === "/team") await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
      if (view.path === "/team") await expect(page.getByRole("article", { name: /^Fall / }).first()).toBeVisible();
      else await expect(page.getByRole("region", { name: "Ausnahmen" })).toBeVisible();

      endSessionsOf(view.id);
      await page.waitForURL((url) => url.pathname === "/login", { timeout: NOTICED_WITHIN_MS });
      const heading = page.getByRole("heading", { name: HEADING });
      await expect(heading).toBeVisible();
      await expect(heading).toBeFocused();
      await expect(page.getByRole("article"), "no client data on /login").toHaveCount(0);
      await expect(page.getByRole("region", { name: "Ausnahmen" })).toHaveCount(0);
      expect(await page.locator("body").innerText(), "no case name on /login").not.toMatch(/Testfall/);
    });
  }
});
