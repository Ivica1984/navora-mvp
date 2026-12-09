import { execFileSync, spawn, type ChildProcess } from "node:child_process";

// F1-GUARD screenshot fixture (ui-screenshots, gates `uxa` and `cra`): per viewport one completed synthetic visit of
// Testfall C1 whose report the care assistant signed (the Testorganisation C nurse countersigns it), and one own
// synthetic case without visits (the nurse pauses it). A second session holds an ACCESS EXCLUSIVE lock on a table the
// page render reads and the write does not touch, so the render carried by the ok answer is late (pattern of
// tests/e2e/field-57014a-f1-guard.spec.ts, whose fixture stays inline and byte-identical to the red probe #2393). Local
// Supabase only (port 54322). Synthetic only.
export const NURSE_EMAIL = "teamc.test@navora.test";
const ORG_C = "00000000-0000-4000-b000-000000000013";
const TEAM_C = "00000000-0000-4000-a000-000000000161";
const CASE_C1 = "00000000-0000-4000-a000-000000000261";
const ASSISTANT_ID = "00000000-0000-4000-a000-000000000962";
const NURSE_ID = "00000000-0000-4000-a000-000000000960";
const LOCK_TAG = "f1-guard-screenshot-lock";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

/** Per viewport: own visit (slot no other spec uses: F1-GUARD e2e 01:10) and own case. */
export const SHOT_FIXTURES = {
  "390x844": {
    visit: { id: "00000000-0000-4000-a000-0000000f1a07", start: "02:10", end: "02:35" },
    caseId: "00000000-0000-4000-a000-0000000f1a08",
    caseName: "Testfall C-F1G-S",
  },
  "1440x900": {
    visit: { id: "00000000-0000-4000-a000-0000000f1a09", start: "02:45", end: "03:10" },
    caseId: "00000000-0000-4000-a000-0000000f1a0a",
    caseName: "Testfall C-F1G-L",
  },
} as const;

type Fixture = (typeof SHOT_FIXTURES)[keyof typeof SHOT_FIXTURES];

function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-GUARD fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

const DAY_START = `(date_trunc('day', private.now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich')`;

/** Seeds the visit with its signed report awaiting countersignature, and the case (idempotent). */
export function seedF1Guard(f: Fixture): void {
  const v = f.visit;
  psql(`begin;
    insert into public.care_visits (organization_id, id, created_at, case_id, team_id, visit_date, time_start, time_end,
                                    services_provided, billable, status, planned_minutes_a, responsible_user_id)
    values ('${ORG_C}', '${v.id}', private.now() - interval '1 day', '${CASE_C1}', '${TEAM_C}',
            (private.now() at time zone 'Europe/Zurich')::date, '${v.start}', '${v.end}', array['Grundpflege'], false,
            'completed', 25, '${NURSE_ID}')
    on conflict (id) do nothing;
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${v.id}', '${TEAM_C}', 'started', 'planned', 'started',
           greatest(private.now() - interval '40 minutes', ${DAY_START}), '${ASSISTANT_ID}', 'start_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'started');
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id, command)
    select '${ORG_C}', '${v.id}', '${TEAM_C}', 'completed', 'started', 'completed',
           greatest(private.now() - interval '15 minutes', ${DAY_START} + interval '1 second'), '${ASSISTANT_ID}', 'complete_visit'
    where not exists (select 1 from public.visit_events where visit_id = '${v.id}' and event_type = 'completed');
    insert into public.visit_reports (organization_id, visit_id, case_id, team_id, version, status, snapshot, summary,
                                      performer_id, countersign_required, created_by, signed_by, signed_at)
    select '${ORG_C}', '${v.id}', '${CASE_C1}', '${TEAM_C}', 1, 'signed', private.visit_report_snapshot('${v.id}'),
           'Synthetisch: Grundpflege wie geplant (F1-GUARD Bild).', '${ASSISTANT_ID}', true, '${ASSISTANT_ID}',
           '${ASSISTANT_ID}', private.now() - interval '10 minutes'
    where not exists (select 1 from public.visit_reports where visit_id = '${v.id}');
    insert into public.cases (organization_id, id, created_at, name, first_name, last_name, region, plz, status, urgency,
                              bedarf, care_needs, next_step, assigned_team, assigned_team_id, needs_assessment_done_at)
    values ('${ORG_C}', '${f.caseId}', private.now() - interval '30 days', '${f.caseName}', 'Testfall', '${f.caseName.slice(9)}',
            'Basel-Stadt', '4052', 'laufend', 'mittel', 'Grundpflege', array['Grundpflege'], 'Laufende Versorgung',
            'Testteam C', '${TEAM_C}', private.now() - interval '29 days')
    on conflict (id) do nothing;
    commit;`);
}

/** A second session holds the lock on `table` for `seconds`; resolves once it is taken. */
export async function holdLock(table: string, seconds: number): Promise<ChildProcess> {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("F1-GUARD fixture: only the local Supabase database (port 54322)");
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
  throw new Error("F1-GUARD fixture: the lock was not taken within 5 s");
}

export function releaseLock(): void {
  psql(`select count(pg_terminate_backend(pid)) from pg_stat_activity where application_name = '${LOCK_TAG}'`);
}
