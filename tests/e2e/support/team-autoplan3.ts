import { execFileSync } from "node:child_process";

// TEAM-AUTOPLAN-3 fixtures for the e2e spec and the ui-screenshots capture (local Supabase database only): an own small
// team per key in Testorganisation S (pflegebs and kolleginbs, registered nurses, the day proposal switched on or off),
// a case copied from seed case …208 with kolleginbs as primary nurse, and one visit of kolleginbs at 05:50–06:20 on the
// given day, a time no other spec uses for these two. Own team per key, so no other spec's switch, lines or counts
// change. Synthetic data only.
export const NURSE = "00000000-0000-4000-a000-0000000009e6"; // pflegebs
export const COLLEAGUE = "00000000-0000-4000-a000-0000000009ec"; // kolleginbs
export const ORG = "00000000-0000-4000-b000-000000000019";
export const VISIT_FROM = "05:50";
export const VISIT_TO = "06:20";
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const LOCAL_DB = /^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):54322\//;

export function psql(sql: string): string {
  if (!LOCAL_DB.test(DB_URL)) throw new Error("TEAM-AUTOPLAN-3 fixture: only the local Supabase database (port 54322)");
  return execFileSync("psql", [DB_URL, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

/** Team and case ids of one fixture key (a small number, e.g. the viewport width). */
export const teamOf = (key: number) => `00000000-0000-4000-8227-00000000${String(key).padStart(4, "0")}`;
export const caseOf = (key: number) => `00000000-0000-4000-8227-00000001${String(key).padStart(4, "0")}`;
export const teamName = (key: number) => `Testteam Abwesenheit ${key}`;

export function fixture(key: number, day: string, switchOn = true) {
  const team = teamOf(key);
  const kase = caseOf(key);
  psql(`insert into public.teams (organization_id, id, name, region, status, max_distance_km)
        values ('${ORG}', '${team}', '${teamName(key)}', 'Basel-Stadt', 'active', 10) on conflict (id) do nothing;
        insert into public.team_memberships (team_id, user_id, qualification)
        values ('${team}', '${NURSE}', 'registered_nurse'), ('${team}', '${COLLEAGUE}', 'registered_nurse')
        on conflict do nothing;
        insert into public.team_day_proposal_settings (organization_id, team_id, enabled, switched_on_at)
        values ('${ORG}', '${team}', ${switchOn}, private.now()) on conflict do nothing;
        insert into public.cases
        select (jsonb_populate_record(k, jsonb_build_object('id', '${kase}', 'organization_id', '${ORG}',
          'assigned_team_id', '${team}', 'first_name', 'Testfall', 'last_name', 'Abwesenheit ${key}', 'auto_planning', false,
          'primary_nurse_id', '${COLLEAGUE}', 'deputy_nurse_id', null, 'proposed_primary_nurse_id', null, 'previous_case_id', null,
          'source_partner_request_id', null))).*
        from public.cases k where k.id = '00000000-0000-4000-a000-000000000208'
        on conflict (id) do nothing;
        insert into public.care_visits (organization_id, case_id, team_id, visit_date, time_start, time_end, services_provided,
          billable, status, planned_minutes_a, responsible_user_id)
        select '${ORG}', '${kase}', '${team}', '${day}', '${VISIT_FROM}', '${VISIT_TO}', array['Grundpflege'], false, 'planned', 30,
          '${COLLEAGUE}'
        where not exists (select 1 from public.care_visits where case_id = '${kase}' and status = 'planned');`);
}

/** The responsible person of the fixture's planned visit, or «-» when open. */
export const responsibleOf = (key: number) =>
  psql(`select coalesce(responsible_user_id::text, '-') from public.care_visits where case_id = '${caseOf(key)}' and status = 'planned'`);

/** What a run may have left: the visit cancelled, kolleginbs's absences recorded in this team withdrawn (the whole group, every team). */
export function cleanup(key: number) {
  psql(`update public.care_visits set status = 'cancelled' where case_id = '${caseOf(key)}' and status = 'planned';
        update public.member_absences set withdrawn_at = private.now(), withdrawn_by = '${NURSE}'
        where withdrawn_at is null and absence_group in (select a.absence_group from public.member_absences a
                                                         where a.team_id = '${teamOf(key)}' and a.user_id = '${COLLEAGUE}');`);
}
