import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// FIELD-57014a-F1 card guard (brief docs/agents/briefs/FIELD-57014.md, PO notes 2026-12-09 04:39 and 05:39). Red first:
// the same spec was red on the probe branch #2357 on both the 57014a code and the reverted code (`ci` 48222652612:
// plain «Gestartet», «Einsatz abschliessen» offered, no marker).
//
// Staging case: `staging-smoke` 48210247449 (job 147984461520) on 95e1c0a4, path 3. «Einsatz abschliessen» answered
// HTTP 200 and the database stored `completed`, but the /field card showed for 20 s the plain status «Gestartet» with
// «Einsatz abschliessen» offered again: no «nicht aktuell» marker, no route error boundary. `57014` (statement timeout)
// hit reads of the page render carried by the action's own response (`revalidatePath`).
//
// Cause (PLAUSIBLE, `eng` 2026-12-09 04:09): the action's result arrives before the page render it
// carries; the step runner then clears «Wird gespeichert …» while the router transition with the new page still waits
// for a slow read, so React keeps showing the old card, unmarked, until that read ends (or times out).
//
// How the slow read is made, deterministically: a second database session holds an ACCESS EXCLUSIVE lock on
// `public.quality_event_types` (read by every /field render through getQualityEventTypes(), which degrades to an empty
// list on error; written by no command of this flow) from just before the tap until LOCK_SECONDS later. The render's read
// waits on the lock, as a read waits on a slow plan on staging, and ends with the role's statement timeout (`57014`)
// or when the lock is released. The write itself (`complete_visit`, `create_report_draft`) does not touch that table.
//
// Asserts the F1 target: after the tap, at no sample does the card show the
// plain «Gestartet» with «Einsatz abschliessen» offered while no write is pending and no marker («nicht aktuell»,
// «gespeichert», «unterbrochen») is on the card or the page. The timeline of samples is written to the job log.
//
// Fixture: local Supabase only (port 54322), Testorganisation C (Testteam C, Testfall C1), one own visit today at
// 22:00–22:25 (FIELD-ERR-F1/F2 use 07:00 … 21:50), so no count of another spec changes. Synthetic only. The lock holder
// is ended in afterAll in any case.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const VISIT = "00000000-0000-4000-a000-0000000f1a01";
const SLOT = { start: "22:00", end: "22:25" };
const LOCK_SECONDS = 15;
const LOCK_TAG = "field-57014a-f1-lock";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-57014a-F1 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

// Same start-event rule as field-err-f2-step-interrupt.spec.ts (VIS1 0089: never a start on the day before the visit).
const STARTED_AT = `greatest(private.now() - interval '40 minutes',
  (date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich'))`;

function seed() {
  psql(`begin;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${VISIT}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
            (private.now() at time zone 'Europe/Zurich')::date, '${SLOT.start}', '${SLOT.end}', array['Grundpflege'], false,
            'started', 25, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${VISIT}', '${TEAM_C}', 'started', 'planned', 'started', ${STARTED_AT}, '${NURSE_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${VISIT}' and event_type = 'started');
    commit;`);
}

/** A second session that holds the lock for LOCK_SECONDS; resolves once the lock is taken. */
async function holdLock(): Promise<ChildProcess> {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("FIELD-57014a-F1 fixture: only the local Supabase database (port 54322)");
  const child = spawn("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c",
    `set application_name = '${LOCK_TAG}'; begin; lock table public.quality_event_types in access exclusive mode;
     select pg_sleep(${LOCK_SECONDS}); commit;`], { stdio: "ignore" });
  for (let i = 0; i < 50; i += 1) {
    const held = psql(`select count(*) from pg_locks l join pg_stat_activity a on a.pid = l.pid
                       where a.application_name = '${LOCK_TAG}' and l.relation = 'public.quality_event_types'::regclass and l.granted`);
    if (held !== "0") return child;
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("FIELD-57014a-F1 fixture: the lock was not taken within 5 s");
}

const releaseLock = () =>
  psql(`select count(pg_terminate_backend(pid)) from pg_stat_activity where application_name = '${LOCK_TAG}'`);

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(NURSE);
  await page.getByLabel("Passwort").fill(PASSWORD);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

const MARKERS = /nicht aktuell|gespeichert\.|unterbrochen|nicht bestätigt/i;

test.describe("FIELD-57014a-F1: a committed «Einsatz abschliessen» whose carried render is slow", () => {
  test.beforeAll(() => seed());
  test.afterAll(() => {
    releaseLock();
  });

  test("390 px: the card never shows the plain old «Gestartet» with «Einsatz abschliessen» after the answer", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    await page.goto("/field");
    const card = page.getByRole("article", { name: new RegExp(`${SLOT.start} – ${SLOT.end}`) });
    await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
    const button = card.getByRole("button", { name: "Einsatz abschliessen" });
    await expect(button).toBeVisible();

    let answeredAt: number | null = null;
    page.on("response", (response) => {
      const request = response.request();
      if (answeredAt === null && request.method() === "POST" && request.headers()["next-action"]) answeredAt = Date.now();
    });

    const lock = await holdLock();
    const tappedAt = Date.now();
    try {
      await button.click();
      const samples: string[] = [];
      let silentOld = 0;
      let guardSeen = 0;
      const until = tappedAt + (LOCK_SECONDS + 10) * 1000;
      while (Date.now() < until) {
        // R-CORR-SAMPLE-2 (same cause as R-CORR-ROW, job 149254012861): one sample is one DOM state. Status, button,
        // pending text, page markers and guard were read in up to six separate round trips; a render landing between the
        // status read (old «Gestartet») and the marker read (guard already gone) gave an `old` sample the page never showed.
        // All values are now read in one synchronous pass in the page, with the same meaning as the former locators
        // (visible = non-empty box and not `visibility: hidden`, as Playwright's `isVisible`). The assertion is unchanged.
        const snap = await card
          .evaluate((article) => {
            const shown = (el: Element | null | undefined): boolean => {
              if (!el) return false;
              const box = el.getBoundingClientRect();
              return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden";
            };
            const norm = (t: string | null | undefined) => (t ?? "").replace(/\s+/g, " ").trim();
            const buttons = Array.from(article.querySelectorAll("button"));
            // getByText("Wird gespeichert …"): the element whose own text holds it.
            const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
            let pending = false;
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
              if (norm(n.textContent).includes("Wird gespeichert …") && shown(n.parentElement)) pending = true;
            }
            return {
              status: norm(article.querySelector('[data-testid="visit-status"]')?.textContent) || "–",
              offered: buttons.some((b) => norm(b.textContent).toLowerCase().includes("einsatz abschliessen") && shown(b)),
              pending,
              pageText: document.body.textContent ?? "",
              routeError: document.querySelector('[data-testid="route-error"]') !== null,
              guard: shown(article.querySelector('[data-testid="step-committed"]')),
            };
          }, undefined, { timeout: 1000 })
          .catch(() => ({ status: "–", offered: false, pending: false, pageText: "", routeError: false, guard: false }));
        const { status, offered, pending } = snap;
        const marked = MARKERS.test(snap.pageText) || snap.routeError;
        const old = status === "Gestartet" && offered && !pending && !marked;
        if (old) silentOld += 1;
        if (status === "Gestartet" && snap.guard) guardSeen += 1;
        samples.push(`${Date.now() - tappedAt}ms status=${status} offered=${offered} pending=${pending} marked=${marked} guard=${guardSeen}`);
        if (status === "Abgeschlossen") break;
        await page.waitForTimeout(250);
      }
      const answerMs = answeredAt === null ? "none" : `${answeredAt - tappedAt}ms`;
      console.log(`FIELD-57014a-F1 timeline (action answered after ${answerMs}):\n${samples.join("\n")}`);
      expect(psql(`select status from public.care_visits where id = '${VISIT}'`), "the write is stored").toBe("completed");
      expect(silentOld, "samples with the plain old «Gestartet» and «Einsatz abschliessen» after the answer, no marker").toBe(0);
      // The slow render is real on this fixture: the old card was on screen after the answer, and the guard marked it.
      expect(guardSeen, "samples with the old «Gestartet» marked by the card guard").toBeGreaterThan(0);
      // Once the read is no longer held, the stored state reaches the card (the guard's one reload, or the carried render).
      await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen", { timeout: 15_000 });
      await expect(card.getByTestId("step-committed")).toHaveCount(0);
    } finally {
      releaseLock();
      lock.kill();
    }
  });
});
