import { execFileSync, spawn, type ChildProcess } from "node:child_process";

// F1-CORR screenshot fixture (ui-screenshots, `uxa` gate): one own started synthetic visit of the Testorganisation C
// nurse per viewport, and a second session that holds an ACCESS EXCLUSIVE lock on `public.quality_event_types` so the
// /field render carried by an ok time correction is late (pattern of tests/e2e/field-57014a-f1-corr-row-guard.spec.ts,
// whose fixture stays inline and byte-identical to the red probe #2381). Local Supabase only (port 54322).
export const NURSE_EMAIL = "teamc.test@navora.test";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const LOCK_TAG = "f1-corr-screenshot-lock";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

/** Per viewport: own visit id and slot (F1 card guard 22:00, F1-CORR e2e 22:30, FIELD-ERR 07:00 … 21:50). */
export const SHOT_VISITS = {
  "390x844": { id: "00000000-0000-4000-a000-0000000f1a03", start: "23:00", end: "23:25" },
  "1440x900": { id: "00000000-0000-4000-a000-0000000f1a04", start: "23:30", end: "23:55" },
} as const;

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-CORR fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

/** Seeds the started visit (idempotent) and returns its start and one minute later, both as Zurich HH:MM. */
export function seedStartedVisit(visit: { id: string; start: string; end: string }): { oldTime: string; newTime: string } {
  psql(`begin;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${visit.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
            (private.now() at time zone 'Europe/Zurich')::date, '${visit.start}', '${visit.end}', array['Grundpflege'], false,
            'started', 25, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${visit.id}', '${TEAM_C}', 'started', 'planned', 'started',
           greatest(private.now() - interval '40 minutes',
                    (date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich')),
           '${NURSE_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${visit.id}' and event_type = 'started');
    commit;`);
  const [oldTime, newTime] = psql(`select to_char(occurred_at at time zone 'Europe/Zurich', 'HH24:MI') || '|' ||
      to_char((occurred_at + interval '1 minute') at time zone 'Europe/Zurich', 'HH24:MI')
    from public.visit_events where visit_id = '${visit.id}' and event_type = 'started'`).split("|");
  return { oldTime, newTime };
}

/** A second session holds the lock for `seconds`; resolves once it is taken. */
export async function holdQualityTypesLock(seconds: number): Promise<ChildProcess> {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-CORR fixture: only the local Supabase database (port 54322)");
  const child = spawn("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c",
    `set application_name = '${LOCK_TAG}'; begin; lock table public.quality_event_types in access exclusive mode;
     select pg_sleep(${seconds}); commit;`], { stdio: "ignore" });
  for (let i = 0; i < 50; i += 1) {
    const held = psql(`select count(*) from pg_locks l join pg_stat_activity a on a.pid = l.pid
                       where a.application_name = '${LOCK_TAG}' and l.relation = 'public.quality_event_types'::regclass and l.granted`);
    if (held !== "0") return child;
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("F1-CORR fixture: the lock was not taken within 5 s");
}

export function releaseQualityTypesLock(): void {
  psql(`select count(pg_terminate_backend(pid)) from pg_stat_activity where application_name = '${LOCK_TAG}'`);
}
