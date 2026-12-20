import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page, type Request, type Route } from "@playwright/test";
import { overlapNote } from "@/features/visits/overlap-rules";
import { zurichDay } from "./support/durchgang-time";
import { tapWrite } from "./support/write-tap";

// OVERLAP-READ (contract docs/agents/briefs/OVERLAP-READ.md; ADR-270), at 390 px: saving a visit does not wait for the
// overlap check the form asks by itself. In staging window 72 that check was still running, and the save was never sent.
// The saves below are tapped on purpose while the check has no answer, through `tapWrite`: it fails when no save leaves
// within 3 s. Synthetic local accounts from supabase/seed.sql. The spec owns its slots on day +12 and removes its visits.
const PASSWORD = "navora-local-only";
const NURSE = "pflege.test@navora.test"; // registered nurse, Testteam Nord
const OUTSIDER = "fremd.test@navora.test"; // another organisation
const CASE = "00000000-0000-4000-a000-000000000208"; // Testfall 08
const MEMBER = "00000000-0000-4000-a000-000000000902"; // NURSE
const PATH = "/api/visits/overlap";
const DAY = zurichDay(Date.now(), 12);
const TODAY = zurichDay();
const HELD_MS = 10_000;
const MEMBER_SENTENCE = "Du hast zu dieser Zeit schon einen Einsatz, in diesem oder einem anderen Team.";
const OWN_TIMES = /04:4[05]–05:1[05]|02:10–02:35|02:20–02:45|03:15–03:40/;
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("OVERLAP-READ: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

const card = (page: Page) => page.getByRole("article", { name: /Fall Testfall 08/ });
const planForm = (page: Page) => card(page).getByRole("form", { name: "Einsatz planen" });
const items = (page: Page, times: string | RegExp) =>
  // By the visit's own time (SAVED-SAID: a visit's overlap line may name the times of another visit).
  card(page).getByRole("list", { name: "Geplante Einsätze" }).getByRole("listitem")
    .filter({ has: page.getByTestId("planned-visit-time").filter({ hasText: times }) });
const sentence = (start: string, end: string) => overlapNote(DAY, { overlap: true, timeStart: start, timeEnd: end }, TODAY)!;

/** The overlap check of a form, by what it asks: it names a slot and, unlike a save, carries no key. */
function isCheck(r: Request): boolean {
  const body = r.method() === "POST" ? r.postData() ?? "" : "";
  return body.includes('"start"') && !body.includes("idempotencyKey");
}
const isSave = (r: Request) => r.method() === "POST" && (r.postData() ?? "").includes("idempotencyKey");

/** Every check waits for `until` before it goes on. Returns how many were held so far. */
async function holdChecks(page: Page, until: () => Promise<void>) {
  let held = 0;
  await page.route((url) => url.pathname === "/team" || url.pathname === PATH, async (route: Route) => {
    if (!isCheck(route.request())) return route.fallback();
    held += 1;
    await until();
    await route.continue().catch(() => undefined); // dropped by the form meanwhile
  });
  return () => held;
}

async function signIn(page: Page, email: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function fillPlan(page: Page, start: string, end: string): Promise<Locator> {
  await card(page).getByRole("button", { name: "Einsatz planen" }).click();
  const form = planForm(page);
  await form.getByLabel("Datum").fill(DAY);
  await form.getByLabel("Von").fill(start);
  await form.getByLabel("Bis").fill(end);
  await form.getByLabel("A", { exact: true }).fill("25");
  return form;
}

/** A visit planned as always: the check has answered before the save. */
async function planned(page: Page, start: string, end: string) {
  const form = await fillPlan(page, start, end);
  await expect(form.getByTestId("overlap-note")).toHaveAttribute("data-read", "yes");
  await form.getByRole("button", { name: "Einsatz speichern" }).click();
  await expect(items(page, `${start}–${end}`)).toHaveCount(1);
}

/** What the record says about the sentences: client / member, one entry per stored act of this slot. */
const shownAt = (table: "care_visits" | "visit_plan_changes", start: string) =>
  psql(`select string_agg(coalesce(a.changed -> 'overlap_shown' ->> 'new', '-') || '/' ||
               coalesce(a.changed -> 'member_overlap_shown' ->> 'new', '-'), ',' order by a.id)
          from public.audit_events a join public.care_visits v on v.id = a.entity_id
         where a.table_name = '${table}' and a.changed ? 'overlap_shown' and v.case_id = '${CASE}'
           and v.visit_date = '${DAY}' and v.time_start = '${start}'`);

test.afterEach(async ({ browser }) => {
  const page = await browser.newPage();
  await signIn(page, NURSE);
  await page.goto("/team");
  await expect(card(page)).toBeVisible();
  for (let left = await items(page, OWN_TIMES).count(); left > 0; left -= 1) {
    const item = items(page, OWN_TIMES).first();
    await item.getByRole("button", { name: "Entfernen" }).click();
    const form = item.getByRole("form", { name: "Einsatz entfernen" });
    await form.getByLabel("Grund").fill("Testeinsatz entfernt");
    await form.getByRole("button", { name: "Entfernen" }).click();
    await expect(items(page, OWN_TIMES)).toHaveCount(left - 1);
  }
  await page.close();
});

test("planning: the save leaves while the check is held back, the visit is stored once, the overlap is named after it", async ({ page }) => {
  await signIn(page, NURSE);
  await page.goto("/team");
  await planned(page, "04:40", "05:10");

  const held = await holdChecks(page, () => new Promise((r) => setTimeout(r, HELD_MS)));
  let saves = 0;
  page.on("request", (r) => { if (isSave(r)) saves += 1; });
  const form = await fillPlan(page, "04:45", "05:15");
  await expect.poll(held).toBeGreaterThan(0); // the check is really running
  await tapWrite<Request>(page, form.getByRole("button", { name: "Einsatz speichern" }), "Einsatz speichern", { isWrite: isSave });

  await expect(planForm(page)).toHaveCount(0);
  await expect(card(page).getByTestId("overlap-after-save")).toHaveText(sentence("04:40", "05:10"));
  await expect(card(page).getByTestId("member-overlap-after-save")).toHaveText(MEMBER_SENTENCE);
  await expect(items(page, "04:45–05:15")).toHaveCount(1);
  expect(saves).toBe(1);
  expect(psql(`select count(*) from public.care_visits where case_id = '${CASE}' and visit_date = '${DAY}' and time_start = '04:45'`)).toBe("1");
  expect(shownAt("care_visits", "04:45")).toBe("false/false");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("moving: the save leaves while the check is held back, and the overlap is named after it", async ({ page }) => {
  await signIn(page, NURSE);
  await page.goto("/team");
  await planned(page, "02:10", "02:35");
  await planned(page, "03:15", "03:40");

  const held = await holdChecks(page, () => new Promise((r) => setTimeout(r, HELD_MS)));
  const item = items(page, "03:15–03:40");
  await item.getByRole("button", { name: "Verschieben" }).click();
  const form = item.getByRole("form", { name: "Einsatz verschieben" });
  await form.getByLabel("Von").fill("02:20");
  await form.getByLabel("Bis").fill("02:45");
  await form.getByLabel("Grund").fill("Synthetischer Grund");
  await expect.poll(held).toBeGreaterThan(0);
  await tapWrite<Request>(page, form.getByRole("button", { name: "Verschieben" }), "Verschieben", { isWrite: isSave });

  const moved = items(page, "02:20–02:45");
  await expect(moved).toHaveCount(1);
  await expect(moved.getByTestId("overlap-after-save")).toHaveText(sentence("02:10", "02:35"));
  await expect(moved.getByTestId("member-overlap-after-save")).toHaveText(MEMBER_SENTENCE);
  expect(shownAt("visit_plan_changes", "02:20")).toBe("false/false");
});

test("a late answer: never the visit she is just saving, never at a closed form or at another visit", async ({ page }) => {
  await signIn(page, NURSE);
  await page.goto("/team");
  let release = () => {};
  const gate = new Promise<void>((r) => { release = r; });
  const held = await holdChecks(page, () => gate);

  // 1. A free slot. The save is stored, its answer is still on the way, and only now the check may go on: asked again,
  //    the database would find the visit she is just saving.
  let stored = () => {};
  const isStored = new Promise<void>((r) => { stored = r; });
  let answer = () => {};
  const mayAnswer = new Promise<void>((r) => { answer = r; });
  await page.route("**/team", async (route) => {
    if (!isSave(route.request())) return route.fallback();
    const response = await route.fetch();
    stored();
    await mayAnswer;
    await route.fulfill({ response });
  });
  const form = await fillPlan(page, "03:15", "03:40");
  await expect.poll(held).toBeGreaterThan(0);
  await tapWrite<Request>(page, form.getByRole("button", { name: "Einsatz speichern" }), "Einsatz speichern", { isWrite: isSave });
  await isStored;
  release();
  await page.waitForTimeout(1_500); // long enough for a check that was still running to come back
  await expect(form.getByRole("button", { name: "Wird gespeichert …" })).toBeVisible();
  await expect(form.getByTestId("overlap-note")).toHaveText("");
  await expect(form.getByTestId("member-overlap-note")).toHaveText("");
  answer();
  await expect(items(page, "03:15–03:40")).toHaveCount(1);
  await expect(planForm(page)).toHaveCount(0);
  await expect(card(page).getByTestId("overlap-after-save")).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });

  // 2. The answer is on the way, she closes the form and opens the move of a visit. Nothing of it stands there.
  let late = () => {};
  const lateGate = new Promise<void>((r) => { late = r; });
  let asked = 0;
  await page.route(`**${PATH}`, async (route) => {
    asked += 1;
    await lateGate;
    const body = JSON.parse(route.request().postData() ?? "{}") as { check: string; visitId: string | null };
    const fact = body.visitId !== null ? (body.check === "client" ? { overlap: false } : false)
      : body.check === "client" ? { overlap: true, timeStart: "03:15", timeEnd: "03:40" } : true;
    await route.fulfill({ json: { fact } }).catch(() => undefined);
  });
  const again = await fillPlan(page, "03:15", "03:40");
  await expect.poll(() => asked).toBeGreaterThan(0);
  await again.getByRole("button", { name: "Abbrechen" }).click();
  const item = items(page, "03:15–03:40");
  await item.getByRole("button", { name: "Verschieben" }).click();
  late();
  const note = item.getByRole("form", { name: "Einsatz verschieben" }).getByTestId("overlap-note");
  await expect(note).toHaveAttribute("data-read", "yes");
  await expect(note).toHaveText("");
  await expect(page.getByTestId("overlap-note")).toHaveCount(1); // only the open form has the line
});

test("a check that fails says nothing, and saving stays possible", async ({ page }) => {
  await signIn(page, NURSE);
  await page.goto("/team");
  let failed = 0;
  await page.route(`**${PATH}`, async (route) => {
    failed += 1;
    await route.fulfill({ status: 500, json: { error: "unavailable" } });
  });
  const form = await fillPlan(page, "02:10", "02:35");
  await expect(form.getByTestId("overlap-note")).toHaveAttribute("data-read", "yes");
  await expect(form.getByTestId("member-overlap-note")).toHaveAttribute("data-read", "yes");
  expect(failed).toBeGreaterThan(0);
  await expect(form.getByTestId("overlap-note")).toHaveText("");
  await expect(form.getByTestId("member-overlap-note")).toHaveText("");
  await form.getByRole("button", { name: "Einsatz speichern" }).click();
  await expect(items(page, "02:10–02:35")).toHaveCount(1);
});

test("the check answers her team only: nothing for another organisation, nothing without a sign-in", async ({ page }) => {
  const client = { check: "client", caseId: CASE, visitId: null, date: DAY, start: "04:45", end: "05:15" };
  const member = { ...client, check: "member", memberId: MEMBER };
  const ask = (data: object) => page.request.post(PATH, { data, maxRedirects: 0 });

  // Not signed in: the way to /login, and no fact.
  for (const data of [client, member]) {
    const answer = await ask(data);
    expect(answer.status()).toBe(307);
    expect(answer.headers().location).toMatch(/\/login$/);
  }

  await signIn(page, NURSE);
  await page.goto("/team");
  await planned(page, "04:40", "05:10");
  const own = await ask(client);
  expect(own.status()).toBe(200);
  expect(own.headers()["cache-control"]).toContain("no-store");
  expect(await own.json()).toEqual({ fact: { overlap: true, timeStart: "04:40", timeEnd: "05:10" } });
  expect(await (await ask(member)).json()).toEqual({ fact: true });
  expect((await ask({ ...client, start: "4:45" })).status()).toBe(400);
  expect((await page.request.get(PATH)).status()).toBe(405); // no way to put the ids into an address

  await page.context().clearCookies();
  await signIn(page, OUTSIDER);
  for (const data of [client, member]) {
    const answer = await ask(data);
    expect(answer.status()).toBe(200);
    expect(await answer.json()).toEqual({ fact: null });
  }
});
