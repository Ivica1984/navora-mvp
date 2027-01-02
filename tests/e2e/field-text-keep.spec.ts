import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Locator, type Page, type Request, type Route } from "@playwright/test";

// FIELD-TEXT-KEEP (brief docs/agents/briefs/FIELD-TEXT-KEEP.md; UXR-442 #2687, UXR-441): text she typed on /field and
// has not sent survives the error page and the reload, in the memory of the open tab only. Never at another visit, never
// for another person, never sent by itself, never lost without a word. Fixed, checkable rule; no AI.
//
// How a read fails (as in guard-no-pileup.spec.ts): a second database session locks a table that every /field render
// reads and throws without (`57014` after 8 s). `public.visit_observations` for a step that does not write it («Pause»);
// `public.quality_events` where the step itself writes an observation.
//
// Fixture: local Supabase only (port 54322), own visits today in Testorganisation C (08:20 … 10:10), a second synthetic
// client, and for one test a password for the seed's care assistant, removed afterwards. Synthetic only.
const NURSE = "teamc.test@navora.test";
const COLLEAGUE = "notiz.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const CASE_2 = "00000000-0000-4000-a000-0000000f7a00";
const CASE_2_NAME = "Testfall C-FTK";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const COLLEAGUE_ID = "00000000-0000-4000-a000-000000000962";
const visit = (n: number, start: string, end: string, caseId = CASE_C1) => ({ id: `00000000-0000-4000-a000-0000000f7a${String(n).padStart(2, "0")}`, start, end, caseId });
const V = {
  note: visit(1, "08:20", "08:28"),
  otherClient: visit(2, "08:30", "08:38", CASE_2),
  report: visit(3, "08:40", "08:48"),
  reportTap: visit(4, "08:50", "08:58"),
  twice: visit(5, "09:00", "09:08"),
  person: visit(6, "09:10", "09:18"),
  gone: visit(7, "09:20", "09:28"),
  sent: visit(8, "09:30", "09:38"),
  form: visit(9, "09:40", "09:48"),
  repeat: visit(10, "09:50", "09:58"),
};
type Visit = (typeof V)[keyof typeof V];
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const LOCK_TAG = "field-text-keep-lock";

const RELOADING = "Deine Änderung wurde gespeichert. Die Ansicht wird neu geladen …";
const STALE = "Deine Änderung wurde gespeichert. Die Ansicht ist nicht aktuell.";
const PLAIN = "Die Ansicht konnte nicht geladen werden. Die Ansicht ist nicht aktuell.";

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-TEXT-KEEP fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

// Same start-event rule as field-err-f2-step-interrupt.spec.ts (VIS1 0089: never a start on the day before the visit).
const DAY_START = `(date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich')`;
const STARTED_AT = `greatest(private.now() - interval '40 minutes', ${DAY_START})`;
const COMPLETED_AT = `greatest(private.now() - interval '15 minutes', ${DAY_START} + interval '1 second')`;

function seed() {
  psql(`insert into public.cases (organization_id, id, created_at, name, first_name, last_name, region, plz, status, urgency,
                                  bedarf, care_needs, next_step, assigned_team, assigned_team_id, needs_assessment_done_at)
        values ('${ORG_C}', '${CASE_2}', private.now() - interval '30 days', '${CASE_2_NAME}', 'Testfall', 'C-FTK',
                'Basel-Stadt', '4052', 'laufend', 'mittel', 'Grundpflege', array['Grundpflege'], 'Laufende Versorgung',
                'Testteam C', '${TEAM_C}', private.now() - interval '29 days')
        on conflict (id) do nothing;`);
  for (const v of Object.values(V)) {
    const done = v === V.report;
    psql(`begin;
      insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                      services_provided, billable, status, planned_minutes_a, responsible_user_id)
      values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${v.caseId}', '${TEAM_C}',
              (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
              '${done ? "completed" : "started"}', 8, '${NURSE_ID}')
      on conflict (id) do nothing;
      insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
      select '${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${NURSE_ID}', 'start_visit'
      where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'started');
      ${done ? `
      insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
      select '${ORG_C}', '${v.id}', '${TEAM_C}', 'completed', 'started', 'completed', ${COMPLETED_AT}, '${NURSE_ID}', 'complete_visit'
      where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'completed');
      insert into public.visit_reports (organization_id, visit_id, case_id, team_id, version, status, snapshot, summary,
                                        performer_id, countersign_required, created_by)
      select '${ORG_C}', '${v.id}', '${v.caseId}', '${TEAM_C}', 1, 'draft', private.visit_report_snapshot('${v.id}'), null,
             '${NURSE_ID}', false, '${NURSE_ID}'
      where not exists (select 1 from public.visit_reports where visit_id = '${v.id}');` : ""}
      commit;`);
  }
}

/** A second session that holds the lock on `table`; resolves once the lock is taken. */
async function holdLock(table = "public.visit_observations", seconds = 60): Promise<ChildProcess> {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-TEXT-KEEP fixture: only the local Supabase database (port 54322)");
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
  throw new Error("FIELD-TEXT-KEEP fixture: the lock was not taken within 5 s");
}

const releaseLock = () =>
  psql(`select count(pg_terminate_backend(pid)) from pg_stat_activity where application_name = '${LOCK_TAG}'`);

async function fillSignIn(page: Page, email: string) {
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function openField(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await fillSignIn(page, NURSE);
  await page.goto("/field");
  await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
}

const cardOf = (page: Page, v: Visit): Locator => page.getByRole("article", { name: new RegExp(`${v.start} – ${v.end}`) });
const newNote = (card: Locator): Locator => card.getByLabel("Neue Beobachtung");
const errorPage = (page: Page): Locator => page.getByTestId("route-error");
const storedNotes = (v: Visit) => psql(`select count(*) from public.visit_observations where visit_id = '${v.id}'`);

async function pause(card: Locator) {
  await card.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 5_000 });
}

/** Every read of the page the browser starts: a client reload (GET with `rsc`, no prefetch) or a document load. */
function watchReads(page: Page): { count: () => number; running: () => number } {
  const ended = new Set<Request>();
  const seen: Request[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname !== "/field" || r.method() !== "GET" || r.headers()["next-router-prefetch"]) return;
    if (r.headers()["rsc"] || r.isNavigationRequest()) seen.push(r);
  });
  page.on("requestfinished", (r) => ended.add(r));
  page.on("requestfailed", (r) => ended.add(r));
  return { count: () => seen.length, running: () => seen.filter((r) => !ended.has(r)).length };
}

/** Nothing of `text` is in the browser's storage or the address. */
async function expectNotStored(page: Page, text: string) {
  const found = await page.evaluate(async (needle) => {
    const databases = typeof indexedDB.databases === "function" ? await indexedDB.databases() : [];
    const all = JSON.stringify([{ ...localStorage }, { ...sessionStorage }, window.history.state, window.location.href, document.cookie]);
    return { text: all.includes(needle), databases: databases.length };
  }, text);
  expect(found, "no browser storage, no address").toEqual({ text: false, databases: 0 });
}

test.describe("FIELD-TEXT-KEEP: unsent text on /field survives the error page", () => {
  test.beforeAll(() => seed());
  test.afterEach(() => {
    releaseLock();
  });

  test("390 px: «Pause», a note typed, the read fails, the reload works: the note is back at the same visit, not sent", async ({ page }) => {
    test.setTimeout(120_000);
    const text = "Synthetisch: Haut am Fersenbereich unauffällig (FTK 1).";
    const logged: string[] = [];
    page.on("console", (m) => logged.push(m.text()));
    await openField(page);
    const card = cardOf(page, V.note);
    const lock = await holdLock();
    try {
      await pause(card);
      await newNote(card).fill(text);
      await card.getByLabel("Für die Übergabe markieren").check();
      await expect(errorPage(page), "the fixture: the first read failed").toBeVisible({ timeout: 25_000 });
      await expect.soft(page.getByTestId("stale-view-text")).toHaveText(RELOADING);
      await expect(errorPage(page).getByRole("button", { name: "Erneut laden" })).toBeVisible();
      await expectNotStored(page, text);
      releaseLock();
      await expect(card.getByTestId("visit-status")).toHaveText("Pausiert", { timeout: 20_000 });
    } finally {
      releaseLock();
      lock.kill();
    }
    await expect(newNote(card), "her text is back").toHaveValue(text);
    await expect(card.getByLabel("Für die Übergabe markieren")).toBeChecked();
    await expect(card.getByTestId("unsent-restored")).toHaveText("Dein Text ist wieder da. Er ist noch nicht gespeichert.");
    expect(storedNotes(V.note), "nothing was sent by itself").toBe("0");
    // Never at the wrong client: the other client's visit of the same day, and every other card, has no such text.
    const other = cardOf(page, V.otherClient);
    await expect(other).toContainText(CASE_2_NAME);
    await expect(newNote(other)).toHaveValue("");
    const values = await page.locator("textarea").evaluateAll((all) => all.map((t) => (t as HTMLTextAreaElement).value));
    expect(values.filter((value) => value === text)).toHaveLength(1);
    await expect(page.getByTestId("unsent-lost")).toHaveCount(0);
    await expectNotStored(page, text);
    expect(logged.join("\n")).not.toContain(text);

    // She sends it herself: stored once, and the text does not come back.
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    await expect(card.getByRole("region", { name: "Beobachtungen" }).getByRole("listitem").getByText(text)).toBeVisible({ timeout: 15_000 });
    await expect(newNote(card)).toHaveValue("");
    await expect(card.getByTestId("unsent-restored")).toHaveCount(0);
    expect(storedNotes(V.note)).toBe("1");
  });

  test("390 px: the open report text and her notes survive a step at another visit", async ({ page }) => {
    test.setTimeout(120_000);
    const summary = "Synthetisch: Grundpflege wie geplant (FTK 2).";
    const notes = "Synthetisch: hat gut getrunken (FTK 2).";
    await openField(page);
    const card = cardOf(page, V.report);
    const lock = await holdLock();
    try {
      await pause(cardOf(page, V.reportTap));
      await card.getByLabel("Zusammenfassung (optional)").fill(summary);
      await card.getByText("Entwurf aus Notizen").click();
      await card.getByTestId("report-assist-notes").fill(notes);
      await expect(errorPage(page), "the fixture: the first read failed").toBeVisible({ timeout: 25_000 });
      releaseLock();
      await expect(cardOf(page, V.reportTap).getByTestId("visit-status")).toHaveText("Pausiert", { timeout: 20_000 });
    } finally {
      releaseLock();
      lock.kill();
    }
    await expect(card.getByLabel("Zusammenfassung (optional)")).toHaveValue(summary);
    await expect(card.getByTestId("report-assist-notes")).toHaveValue(notes);
    await expect(card.getByTestId("report-status")).toContainText("Entwurf");
    expect(psql(`select coalesce(summary, '-') || '|' || status from public.visit_reports where visit_id = '${V.report.id}'`), "nothing was sent").toBe("-|draft");
  });

  test("390 px: the automatic reload fails as well: no second read next to it, and «Erneut laden» brings the note back", async ({ page }) => {
    test.setTimeout(150_000);
    const text = "Synthetisch: Verband trocken (FTK 3).";
    await openField(page);
    const card = cardOf(page, V.twice);
    const line = page.getByTestId("stale-view-text");
    const again = errorPage(page).getByRole("button", { name: "Erneut laden" });
    const lock = await holdLock("public.visit_observations", 90);
    try {
      await pause(card);
      await newNote(card).fill(text);
      const reads = watchReads(page);
      await expect(errorPage(page), "the fixture: the first read failed").toBeVisible({ timeout: 25_000 });
      await expect(line).toHaveText(RELOADING);
      await expect.poll(() => reads.running(), { message: "the automatic reload is running" }).toBe(1);
      await again.click({ force: true }); // the button says that it waits (`aria-disabled`); a person can still tap it
      await page.waitForTimeout(1_500);
      expect(reads.count(), "a tap during the automatic reload starts no second read").toBe(1);
      await expect(line).toHaveText(STALE, { timeout: 25_000 });
      await expect(again).toBeVisible();
      releaseLock();
      await again.click();
      await expect(card.getByTestId("visit-status")).toHaveText("Pausiert", { timeout: 20_000 });
    } finally {
      releaseLock();
      lock.kill();
    }
    await expect(newNote(card)).toHaveValue(text);
    expect(storedNotes(V.twice)).toBe("0");

    // Without a saved step of this page the words stay as before (not the 2-minute mark shared with /team).
    const second = await holdLock();
    try {
      await page.goto("/field");
      await expect(errorPage(page)).toBeVisible({ timeout: 25_000 });
      await expect(line).toHaveText(PLAIN);
    } finally {
      releaseLock();
      second.kill();
    }
  });

  test("another person in the same tab sees nothing of it, and neither does she after signing in again", async ({ page }) => {
    test.setTimeout(180_000);
    const text = "Synthetisch: nur für mich sichtbar (FTK 4).";
    psql(`update auth.users set encrypted_password = extensions.crypt('${PASSWORD}', extensions.gen_salt('bf')), email_confirmed_at = now() where id = '${COLLEAGUE_ID}';
          insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
          select '${COLLEAGUE_ID}', '${COLLEAGUE_ID}', '${COLLEAGUE_ID}', jsonb_build_object('sub', '${COLLEAGUE_ID}', 'email', '${COLLEAGUE}', 'email_verified', true), 'email', now(), now(), now()
          where not exists (select 1 from auth.identities where user_id = '${COLLEAGUE_ID}');`);
    const signOut = async () => {
      await page.getByTestId("tab-more-button").click();
      await page.getByTestId("tab-more").getByRole("button", { name: "Abmelden" }).click();
      await page.waitForURL((url) => url.pathname.startsWith("/login"));
    };
    const toField = async () => {
      if (new URL(page.url()).pathname !== "/field") await page.getByTestId("tab-bar").locator('a[href="/field"]').click();
      await expect(cardOf(page, V.person).getByTestId("visit-status")).toHaveText("Pausiert", { timeout: 20_000 });
    };
    const expectNothing = async () => {
      const values = await page.locator("textarea").evaluateAll((all) => all.map((t) => (t as HTMLTextAreaElement).value));
      expect(values.filter((value) => value.includes("FTK 4"))).toHaveLength(0);
      await expect(page.getByTestId("unsent-lost")).toHaveCount(0);
      await expect(page.getByTestId("unsent-restored")).toHaveCount(0);
      expect(await page.evaluate(() => (window as unknown as { ftkTab?: number }).ftkTab), "the fixture: still the same tab memory").toBe(1);
    };
    try {
      await openField(page);
      await page.evaluate(() => { (window as unknown as { ftkTab?: number }).ftkTab = 1; });
      const card = cardOf(page, V.person);
      const lock = await holdLock("public.visit_observations", 90);
      try {
        await pause(card);
        await newNote(card).fill(text);
        await expect(errorPage(page)).toBeVisible({ timeout: 25_000 });
        await expect(page.getByTestId("stale-view-text"), "the reload failed too; the text is still held").toHaveText(STALE, { timeout: 30_000 });
      } finally {
        releaseLock();
        lock.kill();
      }
      await signOut();
      await fillSignIn(page, COLLEAGUE);
      await toField();
      await expectNothing();
      await signOut();
      await fillSignIn(page, NURSE);
      await toField();
      await expectNothing();
      expect(storedNotes(V.person)).toBe("0");
    } finally {
      psql(`update auth.users set encrypted_password = '', email_confirmed_at = null where id = '${COLLEAGUE_ID}';
            delete from auth.identities where user_id = '${COLLEAGUE_ID}';`);
    }
  });

  test("390 px: the visit may no longer be written to: the text is nowhere, not sent, and the page says so", async ({ page }) => {
    test.setTimeout(120_000);
    const text = "Synthetisch: Besuch wird abgesagt (FTK 5).";
    await openField(page);
    const card = cardOf(page, V.gone);
    const lock = await holdLock();
    try {
      await pause(card);
      await newNote(card).fill(text);
      psql(`update public.care_visits set status = 'cancelled' where id = '${V.gone.id}'`);
      await expect(errorPage(page)).toBeVisible({ timeout: 25_000 });
      releaseLock();
      await expect(page.getByTestId("hydration-gate")).toBeVisible({ timeout: 20_000 });
    } finally {
      releaseLock();
      lock.kill();
    }
    const lost = page.getByTestId("unsent-lost");
    await expect(lost, "visible without scrolling").toBeInViewport();
    await expect(lost).toContainText("Neue Beobachtung (09:20 – 09:28)");
    await expect(lost).toContainText("nicht gespeichert");
    await expect(lost).not.toContainText("FTK 5");
    const values = await page.locator("textarea").evaluateAll((all) => all.map((t) => (t as HTMLTextAreaElement).value));
    expect(values.filter((value) => value.includes("FTK 5"))).toHaveLength(0);
    expect(storedNotes(V.gone)).toBe("0");
    await lost.getByRole("button", { name: "Verstanden" }).click();
    await expect(lost).toHaveCount(0);
  });

  test("390 px: a note that was sent does not come back after the error page", async ({ page }) => {
    test.setTimeout(120_000);
    const text = "Synthetisch: gesendet und gespeichert (FTK 6).";
    await openField(page);
    const card = cardOf(page, V.sent);
    await newNote(card).fill(text);
    const lock = await holdLock("public.quality_events");
    try {
      await card.getByRole("button", { name: "Beobachtung speichern" }).click();
      await expect(errorPage(page), "the fixture: the read after the saved note failed").toBeVisible({ timeout: 25_000 });
      await expect.soft(page.getByTestId("stale-view-text")).toHaveText(RELOADING);
      releaseLock();
      await expect(card.getByRole("region", { name: "Beobachtungen" }).getByRole("listitem").getByText(text)).toBeVisible({ timeout: 20_000 });
    } finally {
      releaseLock();
      lock.kill();
    }
    await expect(newNote(card)).toHaveValue("");
    await expect(page.getByTestId("unsent-restored")).toHaveCount(0);
    await expect(page.getByTestId("unsent-lost")).toHaveCount(0);
    expect(storedNotes(V.sent), "stored once").toBe("1");
  });

  test("390 px: a form she had opened is open again with her choice and text; a cancelled one stays closed", async ({ page }) => {
    test.setTimeout(120_000);
    const reason = "Synthetisch: auf Wunsch früher beendet (FTK 7).";
    const dropped = "Synthetisch: verworfene Meldung (FTK 7).";
    await openField(page);
    const card = cardOf(page, V.form);
    const correction = card.getByRole("group", { name: /^Gestartet / });
    const lock = await holdLock();
    try {
      await pause(card);
      // Opened, typed and closed again by her: that text is gone, as today, and must not come back.
      await card.getByRole("button", { name: "Ereignis melden" }).click();
      const dismiss = card.getByTestId("quality");
      const note = dismiss.getByLabel("Notiz (optional)");
      if (await note.count()) await note.fill(dropped);
      await dismiss.getByRole("button", { name: /^(Abbrechen|Schliessen)$/ }).click();
      // Opened, filled and left open.
      await card.getByRole("button", { name: "Nicht abgeschlossen beenden" }).click();
      const form = card.getByRole("form", { name: "Einsatz nicht abgeschlossen beenden" });
      await form.getByRole("combobox").selectOption({ index: 1 });
      await form.getByLabel(/^Notiz/).fill(reason);
      await card.getByText("Zeiten ansehen und korrigieren").click();
      await correction.getByRole("button", { name: "Korrigieren" }).click();
      await correction.getByLabel("Begründung").fill(reason);
      await expect(errorPage(page)).toBeVisible({ timeout: 25_000 });
      releaseLock();
      await expect(card.getByTestId("visit-status")).toHaveText("Pausiert", { timeout: 20_000 });
    } finally {
      releaseLock();
      lock.kill();
    }
    const form = card.getByRole("form", { name: "Einsatz nicht abgeschlossen beenden" });
    await expect(form.getByLabel(/^Notiz/)).toHaveValue(reason);
    await expect(form.getByRole("combobox")).not.toHaveValue("");
    await expect(correction.getByLabel("Begründung")).toBeVisible();
    await expect(correction.getByLabel("Begründung")).toHaveValue(reason);
    await expect(card.getByTestId("quality").getByRole("button", { name: "Ereignis melden" })).toBeVisible();
    const values = await page.locator("textarea").evaluateAll((all) => all.map((t) => (t as HTMLTextAreaElement).value));
    expect(values).not.toContain(dropped);
    expect(psql(`select status from public.care_visits where id = '${V.form.id}'`), "nothing was sent").toBe("paused");
  });

  test("390 px: a time correction whose answer was lost comes back and, saved again, is stored once", async ({ page }) => {
    test.setTimeout(150_000);
    const reason = "Synthetisch: zu spät getippt (FTK 8).";
    const stored = () => psql(`select count(*) from public.visit_time_corrections c join public.visit_events e on e.id = c.event_id where e.visit_id = '${V.repeat.id}'`);
    await openField(page);
    const card = cardOf(page, V.repeat);
    await card.getByText("Zeiten ansehen und korrigieren").click();
    const row = card.getByRole("group", { name: /^Gestartet / });
    await row.getByRole("button", { name: "Korrigieren" }).click();
    // One whole minute after the stored start, as in field-err-f2-step-interrupt.spec.ts.
    const time = psql(`select to_char((occurred_at + interval '1 minute') at time zone 'Europe/Zurich', 'HH24:MI') from public.visit_events where visit_id = '${V.repeat.id}' and event_type = 'started'`);
    await row.getByLabel("Richtige Uhrzeit").fill(time);
    await row.getByLabel("Begründung").fill(reason);
    // The database commits, the browser never hears the answer; the reload after it fails too.
    let cut = 0;
    const lose = async (route: Route) => {
      if (route.request().method() !== "POST" || !route.request().postData()?.includes("FTK 8") || cut > 0) return route.fallback();
      cut += 1;
      await route.fetch();
      return route.abort();
    };
    await page.route((url) => url.pathname === "/field", lose);
    const lock = await holdLock("public.visit_observations", 90);
    try {
      await row.getByRole("button", { name: "Korrektur speichern" }).click();
      await expect(errorPage(page), "the fixture: the reload after the lost answer failed").toBeVisible({ timeout: 45_000 });
      expect(cut, "the fixture: one answer was lost").toBe(1);
      expect(stored(), "the fixture: the correction was stored").toBe("1");
      releaseLock();
      await errorPage(page).getByRole("button", { name: "Erneut laden" }).click();
      await expect(card.getByTestId("visit-status")).toHaveText("Gestartet", { timeout: 20_000 });
    } finally {
      releaseLock();
      lock.kill();
    }
    await expect(row.getByLabel("Begründung")).toHaveValue(reason);
    await expect(row.getByLabel("Richtige Uhrzeit")).toHaveValue(time);
    await expect(row.getByTestId("unsent-restored")).toContainText("nicht bestätigt");
    await row.getByRole("button", { name: "Korrektur speichern" }).click();
    await expect(row.getByLabel("Begründung")).toHaveCount(0, { timeout: 15_000 });
    expect(stored(), "recognised as the same correction").toBe("1");
  });
});
