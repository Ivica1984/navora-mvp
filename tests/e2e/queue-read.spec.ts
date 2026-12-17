import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page, type Request, type Route } from "@playwright/test";
import { zurichDay } from "./support/durchgang-time";
import { installFault, openFixtureSignal, restore } from "./support/sig-run-isolate-f1";
import { tapWrite } from "./support/write-tap";

// QUEUE-READ (contract docs/agents/briefs/QUEUE-READ.md), at 390 px: what she taps does not wait for the signal read that
// the page asks every 30 s, nor for the question behind «Heute machen». Next.js sends one server action at a time, so on
// the base a slow read holds back the save behind it. The taps below are made on purpose while the read has no answer,
// through `tapWrite`: it fails when no save leaves within 3 s.
//
// The read is recognised by its server action (no arguments, body `[]`) as on the base, and by its own path since the fix,
// so the same four cases were red before (#2795) and are green after. The cases below them have no «before»: the queue
// kept the answers in order by accident, and without it the page has to do so itself (ADR-273).
// Fixtures: local Supabase only (port 54322), synthetic. /field: Testorganisation C, two visits today at 10:20 and 10:50,
// used by no other spec. /team and «Heute machen»: Testfall 08 at 05:20 on two days of this spec, removed afterwards.
const PASSWORD = "navora-local-only";
const NURSE_C = "teamc.test@navora.test"; // registered nurse, Testteam C
const NURSE = "pflege.test@navora.test"; // registered nurse, Testteam Nord
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_C_ID = "00000000-0000-4000-a000-000000000960";
// Testteam C; her contract, and with it her access, ended two days ago. She can sign in only during the last case.
const NURSE_LEFT = "vertrag.test@navora.test";
const NURSE_LEFT_ID = "00000000-0000-4000-a000-000000000959";
const CASE_08 = "00000000-0000-4000-a000-000000000208";
const START = { id: "00000000-0000-4000-a000-0000000fe701", from: "10:20", to: "10:45" };
const REPORT = { id: "00000000-0000-4000-a000-0000000fe702", from: "10:50", to: "11:15" };
const SLOT = { from: "05:20", to: "05:45" };
const PLAN_DAY = zurichDay(Date.now(), 18);
const MOVE_DAY = zurichDay(Date.now(), 19);
const HELD_MS = 10_000;
const NEXT_POLL_MS = 45_000; // the page asks every 30 s
const SIGNALS_PATH = "/api/signals/";
const MOVE_QUESTION_PATH = "/api/visits/move-leaves";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("QUEUE-READ: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

const isAction = (r: Request) => r.method() === "POST" && Boolean(r.headers()["next-action"]);
const pathOf = (r: Request) => new URL(r.url()).pathname;
/** The 30 s read of the signals or of the line about the signal run. */
const isSignalRead = (r: Request) => pathOf(r).startsWith(SIGNALS_PATH) || (isAction(r) && r.postData() === "[]");
/** «Heute machen» asks one thing about one visit: the action has a single id as its argument. */
const isMoveQuestion = (r: Request) =>
  pathOf(r) === MOVE_QUESTION_PATH || (isAction(r) && /^\["[0-9a-f-]{36}"\]$/.test(r.postData() ?? ""));
const isSave = (r: Request) => isAction(r) && (r.postData() ?? "").includes("idempotencyKey");

/** Every request of this kind waits 10 s before it goes on. Returns how many are waiting now. */
async function hold(page: Page, kind: (r: Request) => boolean) {
  let waiting = 0;
  await page.route("**/*", async (route: Route) => {
    if (!kind(route.request())) return route.fallback();
    waiting += 1;
    await new Promise((resolve) => setTimeout(resolve, HELD_MS));
    waiting -= 1;
    await route.continue().catch(() => undefined); // the page is gone, or it dropped the read
  });
  return () => waiting;
}

async function signIn(page: Page, email: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

const visitCard = (page: Page, v: { from: string; to: string }) =>
  page.getByRole("article", { name: new RegExp(`${v.from} – ${v.to}`) });
const case08 = (page: Page) => page.getByRole("article", { name: /Fall Testfall 08/ });
const planned08 = (page: Page) =>
  case08(page).getByRole("list", { name: "Geplante Einsätze" }).getByRole("listitem").filter({ hasText: `${SLOT.from}–${SLOT.to}` });

async function fillPlan(page: Page, day: string): Promise<Locator> {
  await case08(page).getByRole("button", { name: "Einsatz planen" }).click();
  const form = case08(page).getByRole("form", { name: "Einsatz planen" });
  await form.getByLabel("Datum").fill(day);
  await form.getByLabel("Von").fill(SLOT.from);
  await form.getByLabel("Bis").fill(SLOT.to);
  await form.getByLabel("A", { exact: true }).fill("25");
  return form;
}

test.beforeAll(() => {
  // Idempotent: Playwright starts beforeAll again after a failed test.
  const visit = (v: typeof START, status: string) =>
    `insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                     services_provided, billable, status, planned_minutes_a, responsible_user_id)
     values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
             (private.now() at time zone 'Europe/Zurich')::date, '${v.from}', '${v.to}', array['Grundpflege'], false,
             '${status}', 25, '${NURSE_C_ID}') on conflict (id) do nothing`;
  psql(`begin;
    ${visit(START, "planned")};
    ${visit(REPORT, "completed")};
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${REPORT.id}', '${TEAM_C}', e.kind, e.was, e.is_now, private.now() - e.ago, '${NURSE_C_ID}', e.command
      from (values ('started', 'planned', 'started', interval '40 minutes', 'start_visit'),
                   ('completed', 'started', 'completed', interval '15 minutes', 'complete_visit')) e(kind, was, is_now, ago, command)
     where not exists (select 1 from public.visit_events where visit_id = '${REPORT.id}');
    insert into public.visit_reports (organization_id, visit_id, case_id, team_id, version, status, snapshot, summary,
                                      performer_id, countersign_required, created_by)
    select '${ORG_C}', '${REPORT.id}', '${CASE_C1}', '${TEAM_C}', 1, 'draft', private.visit_report_snapshot('${REPORT.id}'), null,
           '${NURSE_C_ID}', false, '${NURSE_C_ID}'
     where not exists (select 1 from public.visit_reports where visit_id = '${REPORT.id}');
  commit;`);
});

test.afterAll(async ({ browser }) => {
  restore();
  const page = await browser.newPage();
  await signIn(page, NURSE);
  await page.goto("/team");
  await expect(case08(page)).toBeVisible();
  for (let left = await planned08(page).count(); left > 0; left -= 1) {
    const item = planned08(page).first();
    await item.getByRole("button", { name: "Entfernen" }).click();
    const form = item.getByRole("form", { name: "Einsatz entfernen" });
    await form.getByLabel("Grund").fill("Testeinsatz entfernt");
    await form.getByRole("button", { name: "Entfernen" }).click();
    await expect(planned08(page)).toHaveCount(left - 1);
  }
  await page.close();
});

test("/field: «Einsatz starten» leaves while the signal read has no answer", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, NURSE_C);
  const waiting = await hold(page, isSignalRead);
  await page.goto("/field");
  const card = visitCard(page, START);
  await expect(card.getByTestId("visit-status")).toHaveText("Geplant");
  await expect.poll(waiting, { timeout: NEXT_POLL_MS }).toBeGreaterThan(0); // the read is really on its way

  await tapWrite<Request>(page, card.getByRole("button", { name: "Einsatz starten" }), "Einsatz starten", { isWrite: isSave });
  await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
  expect(psql(`select count(*) from public.visit_events where visit_id = '${START.id}' and event_type = 'started'`)).toBe("1");
});

test("/field: the signature under a report leaves while the signal read has no answer", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, NURSE_C);
  const waiting = await hold(page, isSignalRead);
  await page.goto("/field");
  const report = visitCard(page, REPORT).getByTestId("visit-report");
  const form = report.getByRole("form", { name: "Bericht prüfen und unterschreiben" });
  await form.getByLabel("Zusammenfassung (optional)").fill("Synthetisch: Grundpflege wie geplant (QUEUE-READ).");
  await expect.poll(waiting, { timeout: NEXT_POLL_MS }).toBeGreaterThan(0);

  await tapWrite<Request>(page, form.getByRole("button", { name: "Bericht unterschreiben" }), "Bericht unterschreiben", { isWrite: isSave });
  await expect(report.getByTestId("report-status")).toHaveText("Bericht abgeschlossen");
});

test("/team: «Einsatz speichern» leaves while the signal read and the line about the signal run have no answer", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, NURSE);
  const waiting = await hold(page, isSignalRead);
  await page.goto("/team");
  const form = await fillPlan(page, PLAN_DAY);
  await expect.poll(waiting, { timeout: NEXT_POLL_MS }).toBeGreaterThan(0);

  await tapWrite<Request>(page, form.getByRole("button", { name: "Einsatz speichern" }), "Einsatz speichern", { isWrite: isSave });
  await expect(planned08(page)).toHaveCount(1);
});

test("«Heute machen»: «Auf heute verschieben» leaves while its question has no answer", async ({ page }) => {
  await signIn(page, NURSE);
  await page.goto("/team");
  const before = await planned08(page).count();
  const plan = await fillPlan(page, MOVE_DAY);
  await plan.getByRole("button", { name: "Einsatz speichern" }).click();
  await expect(planned08(page)).toHaveCount(before + 1);

  await page.goto(`/field?datum=${MOVE_DAY}`);
  const waiting = await hold(page, isMoveQuestion);
  // The move itself is stopped in the browser: this case asks only whether it leaves. No visit of today is added, so the
  // specs after this one see the same day. That the move is stored is the subject of vis1.spec.ts.
  await page.route("**/field**", (route) => (isSave(route.request()) ? route.abort("failed") : route.fallback()));
  const card = page.getByRole("article", { name: new RegExp(`${SLOT.from} – ${SLOT.to}, Testfall 08`) });
  await card.getByRole("button", { name: "Heute machen" }).click();
  await expect.poll(waiting).toBeGreaterThan(0);
  const move = card.getByTestId("move-to-today-form");
  // No answer is not an answer: the form must not say anything about another visit.
  await expect(move.getByTestId("move-leaves-note")).toHaveCount(0);
  await move.getByLabel("Von").fill("23:10");
  await move.getByLabel("Bis").fill("23:35");
  await move.getByLabel("Grund der Verschiebung").fill("Synthetischer Grund");
  await tapWrite<Request>(page, move.getByRole("button", { name: "Auf heute verschieben" }), "Auf heute verschieben", { isWrite: isSave });
  expect(psql(`select count(*) from public.care_visits where case_id = '${CASE_08}' and visit_date = '${MOVE_DAY}' and time_start = '${SLOT.from}'`)).toBe("1");
});

/** The next signal read is answered by the server at once, but the page gets the answer only after `release`. */
async function answerLate(page: Page) {
  let first = true;
  let open: number | null = null;
  let release = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**${SIGNALS_PATH}mine`, async (route) => {
    if (!first) return route.fallback();
    first = false;
    const response = await route.fetch();
    const { rows } = (await response.json()) as { rows: Array<{ signal_id: string | null; taken_at: string | null }> };
    open = rows.filter((r) => r.signal_id !== null && r.taken_at === null).length;
    await gate;
    await route.fulfill({ response }).catch(() => undefined); // the page dropped this read
  });
  return { openInAnswer: () => open, release };
}

const openSignals = (page: Page) => page.getByTestId("safety-signal");
const takenSignals = (page: Page) => page.getByTestId("safety-signal-taken");

test("she takes a signal while a read is running: the old answer does not show it as open again", async ({ page }) => {
  test.setTimeout(150_000);
  await signIn(page, NURSE);
  installFault(); // keeps the synthetic signal open: no evaluation can end it meanwhile
  try {
    openFixtureSignal();
    const late = await answerLate(page);
    await page.goto("/field");
    await expect(openSignals(page).first()).toBeVisible();
    const before = { open: await openSignals(page).count(), taken: await takenSignals(page).count() };
    await expect.poll(late.openInAnswer, { timeout: NEXT_POLL_MS }).toBe(before.open); // the old answer says: still open

    await openSignals(page).filter({ hasText: "Klientin öffnet nicht" }).first().getByRole("button", { name: "Ich übernehme" }).click();
    await expect(openSignals(page)).toHaveCount(before.open - 1);
    late.release();
    await page.waitForTimeout(1_000); // time for a wrong card to come back
    await expect(openSignals(page)).toHaveCount(before.open - 1);
    await expect(takenSignals(page)).toHaveCount(before.taken + 1);
    await expect(page.getByTestId("safety-signals-unavailable")).toHaveCount(0);
  } finally {
    restore();
  }
});

test("the page was loaded again while a read was running: the older answer does not count", async ({ page, browser }) => {
  test.setTimeout(150_000);
  await signIn(page, NURSE);
  const other = await browser.newPage();
  await signIn(other, NURSE);
  installFault();
  try {
    openFixtureSignal();
    const late = await answerLate(page);
    await page.goto("/team");
    await expect(openSignals(page).first()).toBeVisible();
    const open = await openSignals(page).count();
    await expect.poll(late.openInAnswer, { timeout: NEXT_POLL_MS }).toBe(open);

    // On her other device she takes it. Here she only saves a visit, and the answer to that brings the whole page.
    await other.goto("/field");
    await openSignals(other).filter({ hasText: "Klientin öffnet nicht" }).first().getByRole("button", { name: "Ich übernehme" }).click();
    await expect(openSignals(other)).toHaveCount(open - 1);
    const form = await fillPlan(page, PLAN_DAY);
    await form.getByRole("button", { name: "Einsatz speichern" }).click();
    await expect(openSignals(page)).toHaveCount(open - 1);

    const arrived = page.waitForEvent("requestfinished", (r) => pathOf(r) === `${SIGNALS_PATH}mine`);
    late.release();
    await arrived;
    await page.waitForTimeout(500);
    await expect(openSignals(page)).toHaveCount(open - 1);
  } finally {
    restore();
    await other.close();
  }
});

/** The seed gives her no password and no identity. Both only for one case, then exactly as before. */
function letHerSignIn(can: boolean) {
  psql(can
    ? `begin;
       update auth.users set encrypted_password = extensions.crypt('${PASSWORD}', extensions.gen_salt('bf')), email_confirmed_at = now()
        where id = '${NURSE_LEFT_ID}';
       insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
       values ('00000000-0000-4000-a000-0000000fe703', '${NURSE_LEFT_ID}', '${NURSE_LEFT_ID}',
               '{"sub":"${NURSE_LEFT_ID}","email":"${NURSE_LEFT}","email_verified":true}', 'email', now(), now(), now());
       commit;`
    : `begin;
       delete from auth.sessions where user_id = '${NURSE_LEFT_ID}';
       delete from auth.identities where user_id = '${NURSE_LEFT_ID}';
       update auth.users set encrypted_password = '', email_confirmed_at = null where id = '${NURSE_LEFT_ID}';
       commit;`);
}

test("no answer without a sign-in, nothing after her access has ended, nothing for a form of another site", async ({ page, request }) => {
  const questions = [
    { path: `${SIGNALS_PATH}mine`, data: {}, nothing: { rows: [] } },
    { path: `${SIGNALS_PATH}run-state`, data: {}, nothing: { rows: [] } },
    { path: MOVE_QUESTION_PATH, data: { visitId: START.id }, nothing: { leaves: null } },
  ];
  for (const q of questions) {
    const res = await request.post(q.path, { data: q.data, maxRedirects: 0 });
    expect([res.status(), res.headers().location], q.path).toEqual([307, expect.stringMatching(/\/login$/)]);
  }
  letHerSignIn(true);
  try {
    await signIn(page, NURSE_LEFT);
    for (const q of questions) {
      const res = await page.request.post(q.path, { data: q.data });
      expect(res.status(), q.path).toBe(200);
      expect(await res.json(), q.path).toMatchObject(q.nothing);
      const foreign = await page.request.post(q.path, { data: JSON.stringify(q.data), headers: { "Content-Type": "text/plain" } });
      expect(foreign.status(), q.path).toBe(400);
    }
  } finally {
    letHerSignIn(false);
  }
  // Control: a colleague of the same team with access gets an answer about the same visit.
  await page.context().clearCookies();
  await signIn(page, NURSE_C);
  const hers = await page.request.post(MOVE_QUESTION_PATH, { data: { visitId: START.id } });
  expect(typeof ((await hers.json()) as { leaves: unknown }).leaves).toBe("boolean");
});
