import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// F1-CORR (PO decision 2026-12-09 15:39, brief docs/agents/briefs/FIELD-57014.md): the FIELD-57014a-F1 guard on a row of
// the /field time line after an ok time correction. Red first on the probe branch (base without the row guard).
//
// Staging case: `staging-smoke` 48293875041 on 880b49ef, path 23. The correction of «Abgeschlossen» answered HTTP 200 and
// was stored; the /field render carried by the answer failed with `57014` on five reads; the row kept the old time
// without «korrigiert», as if nothing had happened. #2359 had removed the second `router.refresh()` after an ok
// correction (57014a: one render per write); the F1 guard covered the five status steps only.
//
// How the slow read is made (pattern of field-57014a-f1-card-guard.spec.ts): a second database session holds an ACCESS
// EXCLUSIVE lock on `public.quality_event_types` (read by every /field render, degrades to an empty list on error,
// written by no command of this flow) from just before the tap until LOCK_SECONDS later. The correction itself
// (`correct_visit_time`) does not touch that table.
//
// Asserts the F1-CORR target: after the tap, at no sample does the row show its old time, unmarked («korrigiert» absent),
// with the form closed, while neither the row guard nor another marker is on the page. The timeline of samples is
// written to the job log. Then the stored correction reaches the row and the guard line is gone.
//
// Fixture: local Supabase only (port 54322), Testorganisation C (Testteam C, Testfall C1), one own started visit today at
// 22:30–22:55 (F1 card guard uses 22:00–22:25, FIELD-ERR-F1/F2 07:00 … 21:50). Synthetic only. The lock holder is ended
// in afterAll in any case.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const VISIT = "00000000-0000-4000-a000-0000000f1a02";
const SLOT = { start: "22:30", end: "22:55" };
const LOCK_SECONDS = 15;
const LOCK_TAG = "f1-corr-lock";
const REASON = "Synthetische Korrektur F1-CORR";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-CORR fixture: only the local Supabase database (port 54322)");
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
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-CORR fixture: only the local Supabase database (port 54322)");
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
  throw new Error("F1-CORR fixture: the lock was not taken within 5 s");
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

// Other marks on this card (interruption, «nicht aktuell»); scoped to the card so another card's status cannot count.
const CARD_MARKERS = /nicht aktuell|unterbrochen|nicht bestätigt/i;

test.describe("F1-CORR: an ok time correction whose carried render is slow", () => {
  test.beforeAll(() => seed());
  test.afterAll(() => {
    releaseLock();
  });

  test("390 px: the row never shows its old time unmarked after the answer", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    // The stored start in Zurich time, and one minute later as the corrected time (never in the future: start ≤ now − 40 min
    // or the day start; same rule as the F1 card guard fixture).
    const [oldTime, newTime] = psql(`select to_char(occurred_at at time zone 'Europe/Zurich', 'HH24:MI') || '|' ||
        to_char((occurred_at + interval '1 minute') at time zone 'Europe/Zurich', 'HH24:MI')
      from public.visit_events where visit_id = '${VISIT}' and event_type = 'started'`).split("|");
    await signIn(page);
    await page.goto("/field");
    const card = page.getByRole("article", { name: new RegExp(`${SLOT.start} – ${SLOT.end}`) });
    await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");
    await card.getByText("Zeiten ansehen und korrigieren").click();
    const row = card.getByRole("list", { name: "Zeitverlauf" }).getByRole("listitem").filter({ hasText: "Gestartet" });
    await expect(row).toContainText(oldTime);
    await expect(row).not.toContainText("korrigiert");
    await row.getByRole("button", { name: "Korrigieren" }).click();
    await row.getByLabel("Richtige Uhrzeit").fill(newTime);
    await row.getByLabel("Begründung").fill(REASON);

    let answeredAt: number | null = null;
    page.on("response", (response) => {
      const request = response.request();
      if (answeredAt === null && request.method() === "POST" && request.headers()["next-action"]) answeredAt = Date.now();
    });

    const lock = await holdLock();
    const tappedAt = Date.now();
    try {
      await row.getByRole("button", { name: "Korrektur speichern" }).click();
      const samples: string[] = [];
      let silentOld = 0;
      let guardSeen = 0;
      const until = tappedAt + (LOCK_SECONDS + 10) * 1000;
      while (Date.now() < until) {
        // R-CORR-ROW (`ci` push 48575287630 on bfc24c86, job 149254012861): one sample is one DOM state. The former sampler
        // read text, form, guard and card in five separate round trips (~20 ms apart); a render landing between the text
        // read (old row, guard on) and the guard read (corrected row, guard off) produced `old=true` for a state the page
        // never showed (the row's guard key and its time come from the same props, so they change in one React commit).
        // All values are now read in one synchronous pass in the page, so a sample can no longer mix two renders. The
        // assertion is unchanged.
        const snap = await row
          .evaluate((li) => {
            const guardEl = li.querySelector<HTMLElement>('[data-testid="correction-committed"]');
            const box = guardEl?.getBoundingClientRect();
            return {
              text: (li.textContent ?? "").trim(),
              formOpen: li.querySelector('input[name="time"]') !== null,
              guard: !!guardEl && !!box && box.width > 0 && box.height > 0 && getComputedStyle(guardEl).visibility !== "hidden",
              cardText: li.closest("article")?.textContent ?? "",
              routeError: document.querySelector('[data-testid="route-error"]') !== null,
            };
          }, undefined, { timeout: 1000 })
          .catch(() => ({ text: "", formOpen: false, guard: false, cardText: "", routeError: false }));
        const { text, formOpen, guard } = snap;
        const marked = guard || CARD_MARKERS.test(snap.cardText) || snap.routeError;
        const corrected = text.includes("korrigiert");
        const old = answeredAt !== null && !formOpen && !corrected && text.includes(oldTime) && !marked;
        if (old) silentOld += 1;
        if (guard && !corrected) guardSeen += 1;
        samples.push(`${Date.now() - tappedAt}ms form=${formOpen} corrected=${corrected} guard=${guard} marked=${marked} old=${old}`);
        if (corrected && !guard) break;
        await page.waitForTimeout(250);
      }
      const answerMs = answeredAt === null ? "none" : `${answeredAt - tappedAt}ms`;
      console.log(`F1-CORR timeline (action answered after ${answerMs}):\n${samples.join("\n")}`);
      expect(
        psql(`select count(*) from public.visit_time_corrections where visit_id = '${VISIT}' and reason = '${REASON}'`),
        "the correction is stored",
      ).toBe("1");
      expect(silentOld, "samples with the old time, unmarked, after the answer").toBe(0);
      // The slow render is real on this fixture: the old row was on screen after the answer, and the guard marked it.
      expect(guardSeen, "samples with the old row marked by the row guard").toBeGreaterThan(0);
      // Once the read is no longer held, the stored correction reaches the row (the guard's one reload, or the carried render).
      await expect(row).toContainText("korrigiert", { timeout: 15_000 });
      await expect(row).toContainText(newTime);
      await expect(row.getByTestId("correction-committed")).toHaveCount(0);
      await expect(row.getByRole("button", { name: "Korrigieren" })).toBeVisible();
    } finally {
      releaseLock();
      lock.kill();
    }
  });
});
