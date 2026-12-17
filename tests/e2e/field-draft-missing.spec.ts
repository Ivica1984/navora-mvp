import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// FIELD-DRAFT-MISSING (brief docs/agents/briefs/FIELD-DRAFT-MISSING.md, ADR-261): the report draft is made in the request of
// «Einsatz abschliessen». Cases set by `po` on #2623 (2026-12-16 16:22), each at 390 px against the real database:
//   1. the answer to the completion is lost: the draft exists (red before, case D of the probe #2700);
//   2. two quick taps: completed once, one draft;
//   3. the draft is refused, fails or times out: the visit stays completed, the card names the missing report, and the
//      button makes exactly one draft, also after two quick taps;
//   4. the completion is refused: no draft is asked for;
//   5. the page of «Einsatz starten» arrives late and she completes at once (the first suspicion on staging): one draft.
//
// Fixture: local Supabase only (port 54322), own visits today in Testorganisation C. Synthetic only.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
type Visit = { id: string; start: string; end: string; status: "planned" | "started" };
const visit = (n: number, start: string, end: string, status: Visit["status"]): Visit => ({
  id: `00000000-0000-4000-a000-0000000fd${String(n).padStart(3, "0")}`, start, end, status,
});
const LATE_PAGE = visit(1, "03:01", "03:04", "planned");
const ANSWER_LOST = visit(2, "03:06", "03:09", "started");
const TWO_TAPS = visit(3, "03:11", "03:14", "started");
const NO_START = visit(4, "03:16", "03:19", "started");
const DRAFT_FAILS = visit(5, "03:21", "03:24", "started");
const DRAFT_LATE = visit(6, "03:26", "03:29", "started");
const REFUSED = visit(7, "03:31", "03:34", "started");
const ALL = [LATE_PAGE, ANSWER_LOST, TWO_TAPS, NO_START, DRAFT_FAILS, DRAFT_LATE, REFUSED];
const LOCK_TAG = "field-draft-missing-lock";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-DRAFT-MISSING fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

const STARTED_AT = `greatest(private.now() - interval '40 minutes',
  (date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich'))`;

function seed(v: Visit) {
  psql(`begin;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
            (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
            '${v.status}', 25, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${NURSE_ID}', 'start_visit'
    where '${v.status}' = 'started' and '${v.id}' <> '${NO_START.id}' -- no recorded start: the database refuses the draft
      and not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'started');
    commit;`);
}

const drafts = (v: Visit) => psql(`select count(*) from public.visit_reports where visit_id = '${v.id}'`);
const status = (v: Visit) => psql(`select status from public.care_visits where id = '${v.id}'`);

/** A second session that blocks a list every /field render reads and no command of this flow writes. */
async function holdLock(): Promise<ChildProcess> {
  const child = spawn("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c",
    `set application_name = '${LOCK_TAG}'; begin; lock table public.quality_event_types in access exclusive mode; select pg_sleep(20); commit;`], { stdio: "ignore" });
  for (let i = 0; i < 50; i += 1) {
    if (psql(`select count(*) from pg_locks l join pg_stat_activity a on a.pid = l.pid
              where a.application_name = '${LOCK_TAG}' and l.relation = 'public.quality_event_types'::regclass and l.granted`) !== "0") return child;
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("FIELD-DRAFT-MISSING fixture: the lock was not taken within 5 s");
}
const releaseLock = () => psql(`select count(pg_terminate_backend(pid)) from pg_stat_activity where application_name = '${LOCK_TAG}'`);

async function openCard(page: Page, v: Visit): Promise<Locator> {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  await page.goto("/field");
  const card = page.getByRole("article", { name: new RegExp(`${v.start} – ${v.end}`) });
  await expect(card.getByTestId("visit-status")).toHaveText(v.status === "planned" ? "Geplant" : "Gestartet");
  return card;
}

/** The database fails the draft of these two visits: one at once, one only after longer than the app waits (8 s). */
const FAULT_ON = `
  create or replace function private.e2e_draft_fault() returns trigger language plpgsql set search_path = '' as $f$
  begin
    if new.visit_id = '${DRAFT_LATE.id}' then perform pg_sleep(12); end if;
    raise exception 'e2e draft fault' using errcode = 'P0001';
  end $f$;
  drop trigger if exists e2e_draft_fault on public.visit_reports;
  create trigger e2e_draft_fault before insert on public.visit_reports for each row
    when (new.visit_id in ('${DRAFT_FAILS.id}', '${DRAFT_LATE.id}')) execute function private.e2e_draft_fault();`;
const FAULT_OFF = `drop trigger if exists e2e_draft_fault on public.visit_reports; drop function if exists private.e2e_draft_fault();`;

const completions = (v: Visit) => psql(`select count(*) from public.visit_events where visit_id = '${v.id}' and event_type = 'completed'`);

/** Completed without a draft: the card says so and why, offers the button, and that button makes exactly one draft. */
async function expectNamedAndButton(card: Locator, v: Visit, reason: string) {
  await expect(card.getByTestId("report-status")).toHaveText("Bericht nicht automatisch erstellt", { timeout: 25_000 });
  await expect(card).toContainText(`Einsatz abgeschlossen, aber der Bericht konnte nicht automatisch entstehen: ${reason}`);
  await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen");
  await expect(card.getByRole("button", { name: "Berichtsentwurf erstellen" })).toBeVisible();
  expect(status(v)).toBe("completed");
  expect(completions(v), "completed once").toBe("1");
  expect(drafts(v)).toBe("0");
}

test.describe("FIELD-DRAFT-MISSING: a completed visit gets its report draft, or the card says that it has none", () => {
  test.beforeAll(() => ALL.forEach(seed));
  test.afterAll(() => {
    releaseLock();
    psql(FAULT_OFF);
  });

  test("1: only the answer to the completion is lost: the draft exists without another tap", async ({ page }) => {
    test.setTimeout(60_000);
    const card = await openCard(page, ANSWER_LOST);
    let dropped = 0;
    await page.route("**/*", async (route) => {
      const request = route.request();
      const command = request.method() === "POST" && request.headers()["next-action"] && (request.postData() ?? "").includes(ANSWER_LOST.id);
      if (dropped > 0 || !command) return route.fallback(); // only her tap, no poll of the page
      dropped += 1;
      await route.fetch(); // the server runs the command; only the browser gets no answer
      return route.abort("failed");
    });
    await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
    await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen", { timeout: 15_000 });
    expect(dropped, "the fixture: one answer was lost").toBe(1);
    await expect(card.getByRole("form", { name: "Bericht prüfen und unterschreiben" })).toBeVisible({ timeout: 15_000 });
    expect(drafts(ANSWER_LOST)).toBe("1");
    expect(completions(ANSWER_LOST), "completed once").toBe("1");
  });

  test("2: two quick taps on «Einsatz abschliessen»: completed once, one draft, one request", async ({ page }) => {
    const card = await openCard(page, TWO_TAPS);
    let sent = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && r.headers()["next-action"] && (r.postData() ?? "").includes(TWO_TAPS.id)) sent += 1;
    });
    await card.getByRole("button", { name: "Einsatz abschliessen" }).dblclick();
    await expect(card.getByRole("form", { name: "Bericht prüfen und unterschreiben" })).toBeVisible({ timeout: 15_000 });
    expect(drafts(TWO_TAPS)).toBe("1");
    expect(completions(TWO_TAPS), "completed once").toBe("1");
    expect(sent, "the completion and its draft are one request").toBe(1);
  });

  test("3a: the draft is refused: completed, the reason is said", async ({ page }) => {
    const card = await openCard(page, NO_START);
    await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
    await expectNamedAndButton(card, NO_START, "Für diesen Einsatz ist kein Start erfasst");
  });

  for (const [name, v] of [["fails", DRAFT_FAILS], ["times out", DRAFT_LATE]] as const) {
    test(`3b: the draft ${name}: completed, the report is named as missing; two quick taps on its button make one draft`, async ({ page }) => {
      test.setTimeout(90_000);
      const card = await openCard(page, v);
      psql(FAULT_ON);
      try {
        await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
        await expectNamedAndButton(card, v, "Bericht konnte nicht gespeichert werden.");
      } finally {
        psql(FAULT_OFF);
      }
      await card.getByRole("button", { name: "Berichtsentwurf erstellen" }).dblclick();
      await expect(card.getByRole("form", { name: "Bericht prüfen und unterschreiben" })).toBeVisible({ timeout: 15_000 });
      expect(drafts(v)).toBe("1");
    });
  }

  test("4: the completion is refused: no draft is asked for", async ({ page }) => {
    const card = await openCard(page, REFUSED);
    // Her second device paused the visit meanwhile; this card still shows «Gestartet».
    psql(`update public.care_visits set status = 'paused' where id = '${REFUSED.id}'`);
    await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
    await expect(card.getByTestId("visit-status")).toHaveText("Pausiert", { timeout: 15_000 });
    await expect(card).toContainText("Einsatz nicht geändert");
    expect(status(REFUSED)).toBe("paused");
    expect(drafts(REFUSED)).toBe("0");
    expect(psql(`select count(*) from public.visit_events where visit_id = '${REFUSED.id}' and event_type = 'completed'`)).toBe("0");
  });

  test("5: the page of «Einsatz starten» lands late and she completes at once: one draft", async ({ page }) => {
    test.setTimeout(90_000);
    const card = await openCard(page, LATE_PAGE);
    const lock = await holdLock();
    try {
      await card.getByRole("button", { name: "Einsatz starten" }).click();
      await page.waitForTimeout(6_300); // around the guard's own reload at 6 s (GUARD-NO-PILEUP)
      releaseLock();
      await card.getByRole("button", { name: "Einsatz abschliessen" }).click({ timeout: 20_000 });
      await expect(card.getByRole("form", { name: "Bericht prüfen und unterschreiben" })).toBeVisible({ timeout: 20_000 });
      expect(status(LATE_PAGE)).toBe("completed");
      expect(drafts(LATE_PAGE)).toBe("1");
    } finally {
      releaseLock();
      lock.kill();
    }
  });
});
