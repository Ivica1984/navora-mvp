import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Page, type Request } from "@playwright/test";

// GUARD-NO-PILEUP (brief docs/agents/briefs/GUARD-NO-PILEUP.md), criterion 1: while the page read carried by the answer
// of a tap is still running, the page starts no second full read by itself. Red on the base: the card guard asks its
// reload 6 s after the answer, whatever the first read does.
//
// The slow read is made as in field-57014a-f1-card-guard.spec.ts: a second database session locks
// `public.quality_event_types`, which every /field render reads and no command of this flow writes. The read ends with
// the role's statement timeout (8 s) or with the lock, so it always outlasts the 6 s of the guard.
//
// Fixture: local Supabase only (port 54322), one own visit today at 06:00-06:25 in Testorganisation C. Synthetic only.
const NURSE = "teamc.test@navora.test";
const PASSWORD = "navora-local-only";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const VISIT = "00000000-0000-4000-a000-0000000f1a10";
const SLOT = { start: "06:00", end: "06:25" };
const LOCK_SECONDS = 15;
const LOCK_TAG = "guard-no-pileup-lock";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("GUARD-NO-PILEUP fixture: only the local Supabase database (port 54322)");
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
  if (!LOCAL_DB.test(DB_URL)) throw new Error("GUARD-NO-PILEUP fixture: only the local Supabase database (port 54322)");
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
  throw new Error("GUARD-NO-PILEUP fixture: the lock was not taken within 5 s");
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

test.describe("GUARD-NO-PILEUP: a slow read after «Einsatz abschliessen»", () => {
  test.beforeAll(() => seed());
  test.afterAll(() => {
    releaseLock();
  });

  test("390 px: no second full read starts before the first one has ended", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    await page.goto("/field");
    const card = page.getByRole("article", { name: new RegExp(`${SLOT.start} – ${SLOT.end}`) });
    await expect(card.getByTestId("visit-status")).toHaveText("Gestartet");

    // The carried reads are the answers of the tap's own commands (`complete`, then the report draft). A signal poll is a
    // server action too, so only commands sent within 5 s of the tap count; the poll runs once a minute.
    const carried = new Map<Request, { start: number; end: number | null }>();
    const reloads: number[] = [];
    let tappedAt = Number.POSITIVE_INFINITY;
    page.on("request", (request) => {
      const at = Date.now();
      const headers = request.headers();
      const onField = new URL(request.url()).pathname === "/field";
      if (!onField || at < tappedAt) return;
      if (request.method() === "POST" && headers["next-action"] && at - tappedAt < 5000) carried.set(request, { start: at, end: null });
      if (request.method() === "GET" && headers["rsc"] && !headers["next-router-prefetch"]) reloads.push(at);
    });
    const ended = (request: Request) => {
      const entry = carried.get(request);
      if (entry) entry.end = Date.now();
    };
    page.on("requestfinished", ended);
    page.on("requestfailed", ended);

    const lock = await holdLock();
    try {
      tappedAt = Date.now();
      await card.getByRole("button", { name: "Einsatz abschliessen" }).click();
      await expect(card.getByTestId("step-committed")).toBeVisible();
      await expect(card.getByTestId("visit-status")).toHaveText("Abgeschlossen", { timeout: 40_000 });
      await expect.poll(() => [...carried.values()].every((c) => c.end !== null), { timeout: 30_000 }).toBe(true);

      const reads = [...carried.values()].map((c) => ({ start: c.start - tappedAt, end: (c.end ?? 0) - tappedAt }));
      const lastEnd = Math.max(...reads.map((r) => r.end));
      console.log(`GUARD-NO-PILEUP carried reads ${JSON.stringify(reads)}, own reloads ${JSON.stringify(reloads.map((t) => t - tappedAt))}`);
      expect(psql(`select status from public.care_visits where id = '${VISIT}'`), "the write is stored").toBe("completed");
      expect(reads.length, "the tap's own commands were seen").toBeGreaterThan(0);
      expect(lastEnd, "the fixture: the first read outlasts the guard's 6 s").toBeGreaterThan(6500);
      expect(
        reloads.filter((t) => t - tappedAt < lastEnd).length,
        "full reads the page started by itself while the first read was still running",
      ).toBe(0);
    } finally {
      releaseLock();
      lock.kill();
    }
  });
});
