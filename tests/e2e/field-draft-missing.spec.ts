import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

// FIELD-DRAFT-MISSING (brief docs/agents/briefs/FIELD-DRAFT-MISSING.md): probe, do not merge.
//
// Staging, smoke 49801354420, path 23: «Einsatz abschliessen» was stored, the report draft was not. Two questions:
//   A. Is it the overlap with the late page of «Einsatz starten» (the first suspicion)? The page of the start arrives
//      just before, at or after the guard's 6 s, and «Einsatz abschliessen» is tapped the moment it lands. One draft must follow.
//   B. What happens when the draft call itself is lost before it reaches the server? Expected RED on this base: the visit is
//      completed and no draft exists until she taps again.
//   C. The card after such a loss: it names the missing report and offers the button; two quick taps make one draft.
//   D. The case `po` asked about on #2623 (15:59): the completion is stored, only its answer is lost. Expected RED on this base:
//      the browser then never asks for the draft. A repeated draft call (point 1 of the decision) does not cover it.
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
const OVERLAP: { visit: Visit; releaseAfterMs: number }[] = [
  { visit: visit(1, "03:01", "03:04", "planned"), releaseAfterMs: 5_200 },
  { visit: visit(2, "03:06", "03:09", "planned"), releaseAfterMs: 5_900 },
  { visit: visit(3, "03:11", "03:14", "planned"), releaseAfterMs: 6_300 },
  { visit: visit(4, "03:16", "03:19", "planned"), releaseAfterMs: 7_200 },
];
const LOST = visit(5, "03:21", "03:24", "started");
const BUTTON = visit(6, "03:26", "03:29", "started");
const ANSWER_LOST = visit(7, "03:31", "03:34", "started");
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
    where '${v.status}' = 'started'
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

/** Loses the first draft call before it reaches the server (its arguments are `visitId`, `summary`, `idempotencyKey`). */
async function loseFirstDraftCall(page: Page): Promise<() => number> {
  let lost = 0;
  await page.route("**/*", async (route) => {
    const request = route.request();
    const body = request.method() === "POST" && request.headers()["next-action"] ? request.postData() ?? "" : "";
    if (lost > 0 || !body.includes('"summary"')) return route.fallback();
    lost += 1;
    return route.abort("failed");
  });
  return () => lost;
}

test.describe("FIELD-DRAFT-MISSING: a completed visit gets its report draft", () => {
  test.beforeAll(() => [...OVERLAP.map((o) => o.visit), LOST, BUTTON, ANSWER_LOST].forEach(seed));
  test.afterAll(() => {
    releaseLock();
  });

  for (const { visit: v, releaseAfterMs } of OVERLAP) {
    test(`A, 390 px: the page of «Einsatz starten» lands after about ${releaseAfterMs} ms, completed at once: one draft`, async ({ page }) => {
      test.setTimeout(90_000);
      const card = await openCard(page, v);
      const sent: string[] = [];
      let tappedAt = 0;
      page.on("request", (r) => {
        if (new URL(r.url()).pathname !== "/field") return;
        const kind = r.method() === "POST" ? ((r.postData() ?? "").includes('"summary"') ? "draft" : "action") : r.headers()["rsc"] ? "read" : "other";
        sent.push(`${kind}@${Date.now() - tappedAt}`);
      });
      const lock = await holdLock();
      try {
        tappedAt = Date.now();
        await card.getByRole("button", { name: "Einsatz starten" }).click();
        await page.waitForTimeout(releaseAfterMs);
        releaseLock();
        await card.getByRole("button", { name: "Einsatz abschliessen" }).click({ timeout: 20_000 });
        const completedTapAt = Date.now() - tappedAt;
        await expect.poll(() => status(v), { timeout: 15_000 }).toBe("completed");
        await page.waitForTimeout(8_000);
        console.log(`FIELD-DRAFT-MISSING A ${releaseAfterMs}: complete tapped@${completedTapAt}, requests ${sent.join(" ")}, drafts ${drafts(v)}`);
        expect(drafts(v), "drafts of the completed visit").toBe("1");
      } finally {
        releaseLock();
        lock.kill();
      }
    });
  }

  test("C, 390 px: the draft call is lost: the card names the missing report; two quick taps make one draft", async ({ page }) => {
    test.setTimeout(60_000);
    const card = await openCard(page, BUTTON);
    const lost = await loseFirstDraftCall(page);
    await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
    await expect(card.getByTestId("report-status")).toHaveText("Bericht nicht automatisch erstellt", { timeout: 15_000 });
    expect(lost(), "the fixture: one draft call was lost").toBe(1);
    await expect(card.getByTestId("step-interrupted")).toContainText("Ob der Bericht automatisch angelegt wurde, ist nicht bestätigt");
    await card.getByRole("button", { name: "Berichtsentwurf erstellen" }).dblclick();
    await expect(card.getByRole("form", { name: "Bericht prüfen und unterschreiben" })).toBeVisible({ timeout: 15_000 });
    expect(drafts(BUTTON)).toBe("1");
    expect(psql(`select count(*) from public.visit_events where visit_id = '${BUTTON.id}' and event_type = 'completed'`), "completed once").toBe("1");
  });

  test("B, 390 px: the draft call is lost once: the draft exists without another tap", async ({ page }) => {
    test.setTimeout(60_000);
    const card = await openCard(page, LOST);
    const lost = await loseFirstDraftCall(page);
    await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
    await expect.poll(lost, { timeout: 15_000, message: "the fixture: one draft call was lost" }).toBe(1);
    expect(status(LOST)).toBe("completed");
    await expect.poll(() => drafts(LOST), { timeout: 15_000, message: "drafts of the completed visit" }).toBe("1");
  });

  test("D, 390 px: the completion is stored and only its answer is lost: the draft exists without another tap", async ({ page }) => {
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
    await expect.poll(() => status(ANSWER_LOST), { timeout: 15_000 }).toBe("completed");
    await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen", { timeout: 15_000 });
    console.log(`FIELD-DRAFT-MISSING D: answers lost ${dropped}, card «${(await card.getByTestId("report-status").textContent()) ?? ""}», drafts ${drafts(ANSWER_LOST)}`);
    expect(dropped, "the fixture: one answer was lost").toBe(1);
    await expect.poll(() => drafts(ANSWER_LOST), { timeout: 15_000, message: "drafts of the completed visit" }).toBe("1");
  });
});
