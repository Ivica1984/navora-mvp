import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

// FIELD-NO-NET (brief docs/agents/briefs/FIELD-NO-NET.md; UXR-444 #2694, AUT-396): while Yunelora cannot be reached,
// /field stays open and keeps what she typed. A to F were red before the change (probe #2709).
// Synthetic data only; local Supabase only (port 54322). Fixed, checkable rule; no AI.
//
// Two kinds of «no connection»: the browser knows it (`context.setOffline`), or it reports a connection and every request
// to the app fails (`page.route` … `abort`; `navigator.onLine` stays true).
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const visit = (n: number, start: string, end: string) => ({ id: `00000000-0000-4000-a000-0000000f7b${String(n).padStart(2, "0")}`, start, end });
const V = {
  card: visit(1, "10:01", "10:04"),
  silent: visit(2, "10:06", "10:09"),
  step: visit(3, "10:11", "10:14"),
  stepTap: visit(4, "10:16", "10:19"),
  errorPage: visit(5, "10:21", "10:24"),
  cardReload: visit(6, "10:26", "10:29"),
  tab: visit(7, "10:31", "10:34"),
  report: visit(8, "10:36", "10:39"),
  alertValue: visit(9, "10:41", "10:44"),
  lostAnswer: visit(10, "10:46", "10:49"),
};
type Visit = (typeof V)[keyof typeof V];
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;
const LOCK_TAG = "field-no-net-lock";

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-NO-NET fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

const STARTED_AT = `greatest(private.now() - interval '40 minutes',
  (date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich'))`;

const COMPLETED_AT = `greatest(private.now() - interval '15 minutes',
  (date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich') + interval '1 second')`;

function seed(v: Visit) {
  psql(`begin;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
            (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
            'started', 3, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${NURSE_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'started');
    commit;`);
}

/** A second session that holds the lock every /field render waits for (as in field-text-keep.spec.ts). */
async function holdLock(): Promise<ChildProcess> {
  const child = spawn("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c",
    `set application_name = '${LOCK_TAG}'; begin; lock table public.visit_observations in access exclusive mode; select pg_sleep(90); commit;`], { stdio: "ignore" });
  for (let i = 0; i < 50; i += 1) {
    if (psql(`select count(*) from pg_locks l join pg_stat_activity a on a.pid = l.pid
              where a.application_name = '${LOCK_TAG}' and l.relation = 'public.visit_observations'::regclass and l.granted`) !== "0") return child;
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("FIELD-NO-NET fixture: the lock was not taken within 5 s");
}
/** `v` is completed and has its open report draft (as in field-text-keep.spec.ts). */
function seedReport(v: Visit) {
  psql(`begin;
    update public.care_visits set status = 'completed' where id = '${v.id}' and status = 'started';
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${v.id}', '${TEAM_C}', 'completed', 'started', 'completed', ${COMPLETED_AT}, '${NURSE_ID}', 'complete_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'completed');
    insert into public.visit_reports (organization_id, visit_id, case_id, team_id, version, status, snapshot, summary,
                                      performer_id, countersign_required, created_by)
    select '${ORG_C}', '${v.id}', '${CASE_C1}', '${TEAM_C}', 1, 'draft', private.visit_report_snapshot('${v.id}'), null,
           '${NURSE_ID}', false, '${NURSE_ID}'
    where not exists (select 1 from public.visit_reports where visit_id = '${v.id}');
    commit;`);
}

const releaseLock = () => psql(`select count(pg_terminate_backend(pid)) from pg_stat_activity where application_name = '${LOCK_TAG}'`);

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

const cardOf = (page: Page, v: Visit): Locator => page.getByRole("article", { name: new RegExp(`${v.start} – ${v.end}`) });
const newNote = (card: Locator): Locator => card.getByLabel("Neue Beobachtung");
const storedNotes = (v: Visit) => psql(`select count(*) from public.visit_observations where visit_id = '${v.id}'`);

const notice = (page: Page): Locator => page.getByTestId("reach-notice");
const PAGE_STAYS = "Die Seite bleibt offen.";

/** After her own tap: the line above the tab bar with the ways on. */
async function expectNotice(page: Page, line: string) {
  await expect(notice(page)).toHaveAttribute("data-phase", "unreachable", { timeout: 10_000 });
  await expect(page.getByTestId("reach-notice-text")).toContainText(line);
  await expect(notice(page).getByRole("button", { name: "Hier bleiben" }), "in view without scrolling").toBeInViewport();
  await expect(page.getByTestId("reach-notice-text")).not.toContainText(/gespeichert|Empfang|offline/i);
}

/** CGR-376: above the cards, until a newer render. */
async function expectPageOld(page: Page) {
  await expect(page.getByTestId("page-old")).toContainText(/^Die Anzeige ist nicht aktuell\. Zuletzt geladen um \d\d:\d\d\./, { timeout: 10_000 });
}

/** CGR-375: the card says that its list is old and offers the reload. */
async function expectCardOld(alert: Locator) {
  await expect(alert).toHaveAttribute("data-phase", "old", { timeout: 10_000 });
  await expect(alert).toContainText("nicht bestätigt");
  await expect(alert).toContainText("zeigt noch den Stand von vorher. Bitte zuerst neu laden");
  await expect(alert.getByRole("button", { name: "Erneut laden" })).toBeVisible();
}

/** Nothing of `text` is in the browser's storage or the address (as in field-text-keep.spec.ts). */
async function expectNotStored(page: Page, text: string) {
  const found = await page.evaluate(async (needle) => {
    const databases = typeof indexedDB.databases === "function" ? await indexedDB.databases() : [];
    const all = JSON.stringify([{ ...localStorage }, { ...sessionStorage }, window.history.state, window.location.href, document.cookie]);
    return { text: all.includes(needle), databases: databases.length };
  }, text);
  expect(found, "no browser storage, no address").toEqual({ text: false, databases: 0 });
}

/** The tab still shows the app and not the browser's own error page. */
async function expectStillInApp(page: Page, after: string) {
  await page.waitForTimeout(3_000); // the app leaves the page only after its own read has failed
  expect(await page.evaluate(() => document.location.href), `${after}: the app left the page`).toContain("/field");
}

test.describe("FIELD-NO-NET: without a connection, /field stays and keeps her text", () => {
  test.beforeAll(() => {
    Object.values(V).forEach(seed);
    seedReport(V.report);
  });
  test.afterEach(() => {
    releaseLock();
  });

  test("390 px, A: offline, «Beobachtung speichern»: the card and the text stay", async ({ page, context }) => {
    const text = "Synthetisch: Haut reizlos (FNN A).";
    await openField(page);
    const card = cardOf(page, V.card);
    await newNote(card).fill(text);
    await context.setOffline(true);
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    await expectStillInApp(page, "save without a connection");
    await expect(newNote(card)).toHaveValue(text);
    await expect(card.getByTestId("step-interrupted")).toContainText("nicht bestätigt");
    expect(storedNotes(V.card)).toBe("0");
    const alert = card.getByTestId("step-interrupted");
    await expectCardOld(alert);
    await expectPageOld(page);
    await expect(card.getByTestId("unsent-unsure")).toContainText("vielleicht schon gespeichert");
    await expect(notice(page), "one message for a read of the page itself").toHaveAttribute("data-phase", "idle");
    await expectNotStored(page, text);

    // Her own tap gets an answer too, and the page stays marked when she closes it.
    await alert.getByRole("button", { name: "Erneut laden" }).click();
    await expectNotice(page, PAGE_STAYS);
    await expect(page.getByTestId("reach-notice-text")).toContainText(/weiterhin nicht erreichbar \(\d\d:\d\d\)/);
    await expect(page.getByTestId("reach-notice-text").getByRole("listitem")).toHaveText([`Neue Beobachtung (${V.card.start} – ${V.card.end})`]);
    await notice(page).getByRole("button", { name: "Hier bleiben" }).click();
    await expectPageOld(page);

    // The connection is back: nothing happens by itself; on her tap the page is read again and the text is still hers.
    await context.setOffline(false);
    await page.waitForTimeout(2_000);
    expect(storedNotes(V.card), "nothing is sent by itself").toBe("0");
    await expectPageOld(page);
    await alert.getByRole("button", { name: "Erneut laden" }).click();
    await expect(page.getByTestId("page-old")).toHaveCount(0, { timeout: 15_000 });
    await expect(newNote(card)).toHaveValue(text);
    await expect(card.getByTestId("unsent-restored")).toContainText("Die Seite ist neu geladen.");
    await expect(card.getByTestId("unsent-restored")).toContainText("nicht bestätigt. Bitte zuerst prüfen");
    expect(storedNotes(V.card)).toBe("0");
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    await expect(card.getByRole("region", { name: "Beobachtungen" }).getByRole("listitem").getByText(text)).toBeVisible({ timeout: 15_000 });
    expect(storedNotes(V.card), "stored once, by her own tap").toBe("1");
  });

  test("390 px, B: the browser reports a connection, but every request fails: the card and the text stay", async ({ page }) => {
    const text = "Synthetisch: Haut reizlos (FNN B).";
    await openField(page);
    const card = cardOf(page, V.silent);
    await newNote(card).fill(text);
    await page.route("**/*", (route) => route.abort("connectionfailed"));
    expect(await page.evaluate(() => navigator.onLine), "the fixture: the browser reports a connection").toBe(true);
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    await expectStillInApp(page, "save with a dead connection");
    await expect(newNote(card)).toHaveValue(text);
    await expectCardOld(card.getByTestId("step-interrupted"));
    await expectPageOld(page);
    expect(storedNotes(V.silent)).toBe("0");
  });

  test("390 px, C: offline, «Pause» at one visit: the note she is writing at another visit stays", async ({ page, context }) => {
    const text = "Synthetisch: hat gut gegessen (FNN C).";
    await openField(page);
    await newNote(cardOf(page, V.step)).fill(text);
    await context.setOffline(true);
    await cardOf(page, V.stepTap).getByRole("button", { name: "Pause", exact: true }).click();
    await expectStillInApp(page, "a step without a connection");
    await expect(newNote(cardOf(page, V.step))).toHaveValue(text);
    expect(psql(`select status from public.care_visits where id = '${V.stepTap.id}'`), "nothing was stored").toBe("started");
    // A read started above the cards: the failed step says so, asks her to check, and the note at the other visit stays.
    const alert = cardOf(page, V.stepTap).getByTestId("step-interrupted");
    await expectCardOld(alert);
    await expect(cardOf(page, V.step).getByTestId("unsent-unsure"), "this text was never sent").toHaveCount(0);
    await context.setOffline(false);
    await page.getByTestId("page-old").getByRole("button", { name: "Erneut laden" }).click();
    await expect(page.getByTestId("page-old")).toHaveCount(0, { timeout: 15_000 });
    await expect(newNote(cardOf(page, V.step))).toHaveValue(text);
    await expect(cardOf(page, V.stepTap).getByTestId("visit-status")).toHaveText("Gestartet");
  });

  test("390 px, D: the error page holds her text, offline, «Erneut laden»: the error page stays", async ({ page, context }) => {
    test.setTimeout(120_000);
    const text = "Synthetisch: Verband trocken (FNN D).";
    await openField(page);
    const card = cardOf(page, V.errorPage);
    const lock = await holdLock();
    try {
      await card.getByRole("button", { name: "Pause", exact: true }).click();
      await expect(card.getByTestId("step-committed")).toBeVisible({ timeout: 5_000 });
      await newNote(card).fill(text);
      await expect(page.getByTestId("route-error"), "the fixture: the first read failed").toBeVisible({ timeout: 25_000 });
      await expect(page.getByTestId("stale-view-text"), "the fixture: the automatic reload failed too").toHaveText(
        "Deine Änderung wurde gespeichert. Die Ansicht ist nicht aktuell.", { timeout: 30_000 });
    } finally {
      releaseLock();
      lock.kill();
    }
    await expect(page.getByTestId("unsent-held"), "the fixture: the page promises to keep her text").toBeVisible();
    const again = page.getByTestId("route-error").getByRole("button", { name: "Erneut laden" });
    await context.setOffline(true);
    await again.click();
    await expectStillInApp(page, "«Erneut laden» without a connection");
    await expect(page.getByTestId("unsent-held")).toBeVisible();
    await expectNotice(page, PAGE_STAYS);
    await context.setOffline(false);
    await again.click();
    await expect(newNote(card)).toHaveValue(text, { timeout: 20_000 });
    await expect(page.getByTestId("page-old"), "the page is current again").toHaveCount(0);
    await expect(notice(page)).toHaveAttribute("data-phase", "idle");
    expect(storedNotes(V.errorPage)).toBe("0");
  });

  // Two parts. The first is a control and must be green: one lost request, then the connection is back.
  test("390 px, E: the save is lost once, the connection is back, then the card's own «Seite neu laden»: the text stays", async ({ page }) => {
    const text = "Synthetisch: Blutdruck nicht gemessen (FNN E).";
    await openField(page);
    const card = cardOf(page, V.cardReload);
    await newNote(card).fill(text);
    let cut = 0;
    await page.route((url) => url.pathname === "/field", (route) => {
      if (cut > 0 || route.request().method() !== "POST") return route.fallback();
      cut += 1;
      return route.abort("failed");
    });
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    const alert = card.getByTestId("step-interrupted");
    await expect(alert, "control: the card says that the result is not confirmed").toContainText("nicht bestätigt");
    await expectStillInApp(page, "control");
    await expect(newNote(card), "control: the text is still in its field").toHaveValue(text);
    expect(cut, "control: one request was lost").toBe(1);
    await alert.getByRole("button", { name: "Seite neu laden" }).click();
    await page.waitForTimeout(3_000);
    await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
    await expect(newNote(card), "the button the card recommends deletes her text").toHaveValue(text);
    await expect(card.getByTestId("unsent-restored")).toContainText("nicht bestätigt");
    await expect(card.getByTestId("step-interrupted"), "the card shows the stored state, as after a full load").toHaveCount(0);
    await expect(page.getByTestId("unsent-lost")).toHaveCount(0);
    const values = await page.locator("textarea").evaluateAll((all) => all.map((t) => (t as HTMLTextAreaElement).value));
    expect(values.filter((value) => value === text), "at this visit only").toHaveLength(1);
    expect(storedNotes(V.cardReload)).toBe("0");
  });

  test("390 px, F: offline, another tab of the main menu: the app does not disappear", async ({ page, context }) => {
    const text = "Synthetisch: Besuch der Tochter (FNN F).";
    await openField(page);
    const card = cardOf(page, V.tab);
    await newNote(card).fill(text);
    await context.setOffline(true);
    await page.getByTestId("tab-bar").locator('a[href="/team"]').click();
    await expectStillInApp(page, "a menu tap without a connection");
    await expect(newNote(card)).toHaveValue(text);
    await expectNotice(page, "«Team» lässt sich jetzt nicht öffnen.");
    await expectPageOld(page);

    // She may leave, and she is told first which text is lost; «Hier bleiben» keeps it.
    await expect(page.getByTestId("reach-notice-text")).toContainText("Wenn du die Seite jetzt verlässt, geht dein Text verloren:");
    await expect(page.getByTestId("reach-notice-text").getByRole("listitem")).toHaveText([`Neue Beobachtung (${V.tab.start} – ${V.tab.end})`]);
    await expect(notice(page).getByRole("button", { name: "Trotzdem öffnen" })).toBeVisible();
    await notice(page).getByRole("button", { name: "Hier bleiben" }).click();
    await expect(notice(page)).toHaveAttribute("data-phase", "idle");
    await expect(newNote(card)).toHaveValue(text);
    await page.getByTestId("tab-bar").locator('a[href="/team"]').click();
    await expectNotice(page, "weiterhin nicht erreichbar");

    await context.setOffline(false);
    await notice(page).getByRole("button", { name: "Erneut versuchen" }).click();
    await page.waitForURL((url) => url.pathname === "/team", { timeout: 20_000 });
    expect(storedNotes(V.tab)).toBe("0");
  });

  test("390 px, G: the question gets no answer although the app works: she is not locked in", async ({ page }) => {
    await openField(page);
    const held: Route[] = [];
    await page.route((url) => url.pathname === "/api/version", (route) => void held.push(route));
    await page.getByRole("navigation", { name: "Tag wechseln" }).getByRole("link", { name: /Folgetag/ }).click();
    await expect(page.getByTestId("reach-notice-text"), "the page says that it waits").toContainText("Verbindung wird geprüft …", { timeout: 4_000 });
    await expectNotice(page, "Du bleibst auf dieser Seite.");
    await expect(page.getByTestId("reach-notice-text"), "there is no text to lose").not.toContainText("verloren");
    await notice(page).getByRole("button", { name: "Trotzdem öffnen" }).click();
    await page.waitForURL((url) => url.searchParams.has("datum"), { timeout: 20_000 });
    await expect(page.getByTestId("hydration-gate")).toHaveAttribute("data-hydrated", "true");
    expect(held.length, "the fixture: the question was asked and held").toBeGreaterThan(0);
  });

  test("390 px, H: the host answers with an error page: that is no answer of Yunelora, and the text stays", async ({ page }) => {
    const text = "Synthetisch: Fenster geschlossen (FNN H).";
    await openField(page);
    const card = cardOf(page, V.silent);
    await newNote(card).fill(text);
    await page.route("**/*", (route) => route.fulfill({ status: 502, contentType: "text/html", body: "<html><body>502</body></html>" }));
    await page.getByTestId("tab-bar").locator('a[href="/team"]').click();
    await expectStillInApp(page, "a menu tap while the host answers 502");
    await expectNotice(page, "«Team» lässt sich jetzt nicht öffnen.");
    await expect(newNote(card)).toHaveValue(text);
  });

  test("390 px, I: a safety alert value without an answer: not confirmed, the button works again, stored once", async ({ page, context }) => {
    const note = "Synthetisch: Schlüssel beim Nachbarn (FNN I)";
    const stored = () => psql(`select count(*) from public.case_safety_alert_values where note = '${note}'`);
    await openField(page);
    const alert = cardOf(page, V.alertValue).getByTestId("alert-access_arrangement");
    await alert.getByRole("button", { name: "Ändern" }).click();
    const form = alert.getByRole("form");
    await form.getByLabel("ja", { exact: true }).check();
    await form.getByLabel(/Notiz/).fill(note);
    await context.setOffline(true);
    const save = form.getByRole("button", { name: "Speichern" });
    await save.click();
    await expect(alert.getByTestId("step-interrupted")).toContainText("Ob der Wert gespeichert wurde, ist nicht bestätigt.");
    await expect(save).toBeEnabled();
    await expectCardOld(alert.getByTestId("step-interrupted"));
    await expect(form.getByLabel(/Notiz/)).toHaveValue(note);
    expect(stored()).toBe("0");
    await context.setOffline(false);
    await save.click();
    await expect(alert.getByTestId("alert-note")).toHaveText(note, { timeout: 15_000 });
    expect(stored()).toBe("1");
  });

  test("390 px, J: the report draft without an answer: no button stays locked, nothing is claimed, the notes stay", async ({ page, context }) => {
    const notes = "Synthetisch: hat gut geschlafen (FNN J).";
    await openField(page);
    const card = cardOf(page, V.report);
    await card.getByText("Entwurf aus Notizen").click();
    const assist = card.getByTestId("report-assist");
    await assist.getByTestId("report-assist-notes").fill(notes);
    await context.setOffline(true);
    const propose = assist.getByTestId("report-assist-propose");
    await propose.click();
    await expect(assist.getByTestId("report-assist-error")).toContainText("Es ist kein Entwurf angekommen.");
    await expect(propose).toBeEnabled();
    await expect(assist.getByTestId("report-assist-notes")).toHaveValue(notes);

    await context.setOffline(false);
    await propose.click();
    const apply = assist.getByTestId("report-assist-apply");
    await expect(apply).toBeVisible({ timeout: 15_000 });
    for (const name of ["Übernehmen", "Einfügen"]) {
      while ((await assist.getByRole("button", { name, exact: true }).count()) > 0) {
        await assist.getByRole("button", { name, exact: true }).first().click();
      }
    }
    const inputs = () => psql(`select count(*) from public.visit_report_inputs i join public.visit_reports r on r.id = i.report_id where r.visit_id = '${V.report.id}'`);
    await context.setOffline(true);
    await apply.click();
    await expect(assist.getByTestId("report-assist-error")).toContainText("ist nicht bestätigt");
    await expect(apply).toBeEnabled();
    await expect(card.getByLabel("Zusammenfassung (optional)"), "only a stored draft goes into the summary").toHaveValue("");
    expect(inputs()).toBe("0");
    await context.setOffline(false);
    await apply.click();
    await expect(card.getByLabel("Zusammenfassung (optional)")).toHaveValue(/hat gut geschlafen/, { timeout: 15_000 });
    expect(inputs()).toBe("1");
  });

  test("390 px, K: with a connection a link and «Seite neu laden» without text work as before", async ({ page }) => {
    await openField(page);
    const asked: number[] = [];
    page.on("requestfinished", (r) => {
      if (new URL(r.url()).pathname === "/api/version") asked.push(Math.round(r.timing().responseEnd));
    });
    await page.evaluate(() => { (window as unknown as { fnnTab?: number }).fnnTab = 1; });
    await page.getByRole("navigation", { name: "Tag wechseln" }).getByRole("link", { name: /Folgetag/ }).click();
    await page.waitForURL((url) => url.searchParams.has("datum"), { timeout: 20_000 });
    await page.getByTestId("tab-bar").locator('a[href="/field"]').click();
    await page.waitForURL((url) => url.pathname === "/field" && !url.searchParams.has("datum"), { timeout: 20_000 });
    expect(await page.evaluate(() => (window as unknown as { fnnTab?: number }).fnnTab), "a change inside the app, no page load").toBe(1);
    await expect(notice(page)).toHaveAttribute("data-phase", "idle");
    console.log(`FIELD-NO-NET question, ms per link: ${JSON.stringify(asked)}`);
    expect(asked.length).toBe(2);

    let cut = 0;
    await page.route((url) => url.pathname === "/field", (route) => {
      if (cut > 0 || !route.request().headers()["next-action"]) return route.fallback();
      cut += 1;
      return route.abort("failed");
    });
    const card = cardOf(page, V.step);
    await card.getByRole("button", { name: "Pause", exact: true }).click();
    const loaded = page.waitForEvent("load");
    await card.getByTestId("step-interrupted").getByRole("button", { name: "Seite neu laden" }).click();
    await loaded;
    expect(await page.evaluate(() => (window as unknown as { fnnTab?: number }).fnnTab), "without unsent text a full page load, as before").toBeUndefined();
  });
  test("390 px, L: the save is stored, its answer is lost, then no connection: after the reload one entry, the text marked, nothing sent", async ({ page }) => {
    const text = "Synthetisch: Temperatur nicht gemessen (FNN L).";
    await openField(page);
    const card = cardOf(page, V.lostAnswer);
    await newNote(card).fill(text);
    let dead = false;
    await page.route("**/*", async (route) => {
      if (dead) return route.abort("connectionfailed");
      if (!route.request().postData()?.includes("FNN L")) return route.fallback();
      await route.fetch(); // the server stores it
      dead = true;
      return route.abort("connectionfailed");
    });
    await card.getByRole("button", { name: "Beobachtung speichern" }).click();
    const alert = card.getByTestId("step-interrupted");
    await expectCardOld(alert);
    expect(storedNotes(V.lostAnswer), "the fixture: it is stored").toBe("1");
    await expect(card.getByRole("region", { name: "Beobachtungen" }).getByRole("listitem").getByText(text), "the old list does not show it").toHaveCount(0);

    await page.unrouteAll({ behavior: "ignoreErrors" });
    await alert.getByRole("button", { name: "Erneut laden" }).click();
    await expect(card.getByRole("region", { name: "Beobachtungen" }).getByRole("listitem").getByText(text)).toHaveCount(1, { timeout: 15_000 });
    await expect(newNote(card)).toHaveValue(text);
    await expect(card.getByTestId("unsent-restored")).toContainText("Die Seite ist neu geladen.");
    await expect(card.getByTestId("unsent-restored")).toContainText("Bitte zuerst prüfen, ob er schon auf der Karte steht.");
    await page.waitForTimeout(2_000);
    expect(storedNotes(V.lostAnswer), "nothing was sent by itself").toBe("1");
  });
});
