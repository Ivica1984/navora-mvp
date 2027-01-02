-- TEAM-AUTOPLAN-1 R4 (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md, approved `po` 2026-12-06 12:39, R4 amended 14:39;
-- ADR-249 (6) with the amendments of 11:35, 14:40, 17:40 and 20:25; AUT-330, AUT-332).
--
-- Before: the pg_cron job `navora-plan2-daily` (0025, 01:15 UTC) ran `select private.generate_all_plans()`: every
-- active case in ONE transaction, without order; no PLAN3 proposal at night.
-- Now (IMPLEMENTED in this migration):
--   1. `public.team_plan_night_runs`: one row per team and run (trigger `night` | `member`), team-level counts only (no
--      person, no visit, no client, no message text). RLS on, no grant to anon/authenticated/service_role, LEAVE1
--      restrictive policy, append-only, audit trigger.
--   2. `private.plan_night_propose(run, team, trigger, started, cases_planned, cases_failed, plan2_sqlstate)`: the PLAN3
--      phase of one team: mode `night` of the one writer (`private.plan3_propose`, R3) for days +1..+7 (Zurich), in one
--      sub-block. A refusal on any day (agent off or stopped, team switched off; the writer re-reads the switch after
--      the PLAN3-15 team lock) rolls back the days already written and records the reason; an error rolls them back and
--      records `failed` / `proposal` with the SQLSTATE only. When PLAN2 failed for a case of the team, the proposal is not
--      run (fail closed, AUT-332) and the row says `failed` / `plan2`. Writes exactly one state row. `query_canceled`
--      (57014) is never caught. R5 will call it with trigger `member` after its own member check.
--   3. `public.team_plan_night_state(team)`: the reader for the team (R6): newest row per trigger; active member of
--      that team only (PLAN3-8 scope as team_day_proposal_state, LEAVE1-3). No SQLSTATE, no person.
--   4. `private.plan_night()`: a PROCEDURE, called top-level by pg_cron. Per team in `team_id` order: PLAN2 for the
--      team's active cases with a structured care plan (the set of generate_all_plans), each case in its own sub-block
--      and its own COMMIT (ADR-249 amendment 17:40: person locks of case A must not be held while case B's visit rows
--      are locked); then the team's PLAN3 phase and COMMIT, so the team row lock lives for one team only.
--      PL/pgSQL: a procedure that commits may not be SECURITY DEFINER and may not carry SET (PostgreSQL refuses
--      transaction control there). So it is SECURITY INVOKER without SET, every name is schema-qualified, execute is
--      revoked from public, anon, authenticated and service_role (only the owner, i.e. pg_cron as postgres, runs it),
--      and every write happens inside SECURITY DEFINER functions with search_path ''.
--   5. The cron job: `navora-plan-night` at the PLAN2 time (`15 1 * * *`) runs `call private.plan_night()`;
--      `navora-plan2-daily` is unscheduled when it exists. Only where pg_cron exists (as 0025).
-- Deviation to be amended by `po` (named in the PR, not silent): the brief's R4 sentence «PLAN2 … then commit; a team's
-- fault rolls back that team only» is built as «PLAN2 commits per case» (binding ADR-249 amendment 17:40, AUT-332):
-- a failing case rolls back that case only; the team then gets no night proposal and a `failed`/`plan2` row.
-- Unchanged: generate_case_plan, plan3_propose, propose_day_plan, every PLAN2/PLAN3/QUAL1/ABS1/LEAVE1 rule; the agent
-- version (no bump, ADR-249 amendment 20:25). generate_all_plans stays (manual entry), unchanged.
-- Idempotent: create table if not exists, drop … if exists before create policy / trigger, create or replace, revoke,
-- `on conflict do nothing`, cron.schedule by name. Synthetic data only; no personal data in the new table.
-- Way back: cron.schedule('navora-plan2-daily', '15 1 * * *', 'select private.generate_all_plans()') and
-- cron.unschedule('navora-plan-night'); drop procedure private.plan_night(), the two functions and the table (nothing
-- else depends on them).

-- 1. The run state ------------------------------------------------------------------------------------------------------
create table if not exists public.team_plan_night_runs (
  id              uuid        primary key default gen_random_uuid(),
  run_id          uuid        not null,
  organization_id uuid        not null references public.organizations (id),
  team_id         uuid        not null references public.teams (id),
  trigger         text        not null check (trigger in ('night', 'member')),
  status          text        not null check (status in ('ok', 'team_off', 'agent_off', 'agent_stopped', 'failed')),
  failed_step     text        check (failed_step in ('plan2', 'proposal')),
  failed_sqlstate text        check (failed_sqlstate ~ '^[0-9A-Z]{5}$'),
  first_day       date        not null,
  days            integer     not null check (days between 0 and 7),
  cases_planned   integer     not null check (cases_planned >= 0),
  cases_failed    integer     not null check (cases_failed >= 0),
  lines_written   integer     not null check (lines_written >= 0),
  lines_kept      integer     not null check (lines_kept >= 0),
  lines_closed    integer     not null check (lines_closed >= 0),
  not_found       integer     not null check (not_found >= 0 and not_found <= lines_written),
  started_at      timestamptz not null,
  finished_at     timestamptz not null,
  duration_ms     integer     not null check (duration_ms >= 0),
  created_at      timestamptz not null default private.now(),
  constraint team_plan_night_runs_failed_step check ((status = 'failed') = (failed_step is not null)),
  constraint team_plan_night_runs_sqlstate check ((failed_step is null) = (failed_sqlstate is null)),
  constraint team_plan_night_runs_days check (status = 'ok' or days = 0),
  constraint team_plan_night_runs_member_no_plan2 check (trigger = 'night' or (cases_planned = 0 and cases_failed = 0))
);
create index if not exists team_plan_night_runs_team_idx on public.team_plan_night_runs (team_id, trigger, finished_at desc);
comment on table public.team_plan_night_runs is
  'TEAM-AUTOPLAN-1 R4 (ADR-249 (6)): one row per team and run of the night proposal (trigger night: the pg_cron '
  'procedure private.plan_night; member: «Woche jetzt vorschlagen», R5): result, failed step and SQLSTATE (never a '
  'message text), team-level counts and duration. No person, no visit, no client. Append-only; no grant to app roles; '
  'read through public.team_plan_night_state.';
alter table public.team_plan_night_runs enable row level security;
revoke all on public.team_plan_night_runs from public, anon, authenticated, service_role;
drop policy if exists leave1_access_open on public.team_plan_night_runs;
create policy leave1_access_open on public.team_plan_night_runs as restrictive for all to authenticated
  using (not (select private.access_ended((select auth.uid()))));  -- LEAVE1-3
drop trigger if exists team_plan_night_runs_append_only on public.team_plan_night_runs;
create trigger team_plan_night_runs_append_only before update or delete on public.team_plan_night_runs
  for each row execute function private.aig1_append_only();
drop trigger if exists team_plan_night_runs_no_truncate on public.team_plan_night_runs;
create trigger team_plan_night_runs_no_truncate before truncate on public.team_plan_night_runs
  for each statement execute function private.aig1_append_only();
drop trigger if exists audit_team_plan_night_runs on public.team_plan_night_runs;
create trigger audit_team_plan_night_runs after insert on public.team_plan_night_runs
  for each row execute function private.write_audit_event('team_id', 'trigger', 'status', 'failed_step');
insert into private.audit_value_classes (table_name, key, class) values
  ('team_plan_night_runs', 'team_id', 'code'),
  ('team_plan_night_runs', 'trigger', 'code'),
  ('team_plan_night_runs', 'status', 'code'),
  ('team_plan_night_runs', 'failed_step', 'code')
on conflict (table_name, key) do nothing;

-- 2. The PLAN3 phase of one team ------------------------------------------------------------------------------------------
-- Whole-file re-creation from supabase/schema/functions (STAB-1); generated by scripts/fn-source.mjs.

-- private.plan_night_propose: canonical source (STAB-1). Generated by scripts/fn-source.mjs from the database; edit THIS file and
-- ship the whole file in a new migration (node scripts/fn-source.mjs migration private.plan_night_propose). No text patch.

-- private.plan_night_propose(p_run_id uuid, p_team_id uuid, p_trigger text, p_started_at timestamp with time zone, p_cases_planned integer, p_cases_failed integer, p_plan2_sqlstate text)
CREATE OR REPLACE FUNCTION private.plan_night_propose(p_run_id uuid, p_team_id uuid, p_trigger text, p_started_at timestamp with time zone, p_cases_planned integer, p_cases_failed integer, p_plan2_sqlstate text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
-- TEAM-AUTOPLAN-1 R4 (ADR-249 (6), AUT-330, AUT-332): the PLAN3 phase of one team for the night run (trigger `night`,
-- called by private.plan_night after the team's PLAN2) and for «Woche jetzt vorschlagen» (trigger `member`, R5, after
-- its own member check). Mode `night` of the one writer for days +1..+7 (Zurich) in one sub-block: a refusal or an
-- error rolls back every day of this run, so a team has either the whole week of this run or none of it. Exactly one
-- state row per call; counts only, SQLSTATE only. query_canceled (57014) is never caught (OTHERS does not include it).
-- No grant to any app role.
declare
  org     uuid;
  today   date;
  d       integer;
  r       jsonb;
  st      text := 'ok';
  step    text;
  sqlst   text;
  refused text;
  ndays   integer := 0;
  n       integer := 0;
  kp      integer := 0;
  cl      integer := 0;
  nf      integer := 0;
begin
  if p_run_id is null or p_team_id is null or p_started_at is null or p_trigger is null
     or p_trigger not in ('night', 'member') then
    raise exception 'run, team, trigger and start are required' using errcode = '22023';
  end if;
  org := private.team_organization(p_team_id);
  if org is null then
    raise exception 'unknown team' using errcode = '22023';
  end if;
  today := (private.at_zurich(private.now()))::date;
  -- ADR-249 amendment 20:25 (a): the audit rows of this run name the command; the actor is auth.uid() (null at night).
  perform set_config('navora.command', case p_trigger when 'night' then 'plan_night' else 'propose_week' end, true);

  if coalesce(p_cases_failed, 0) > 0 then
    -- AUT-332: PLAN2 failed for at least one case of the team; no proposal on an unregenerated week (fail closed).
    st := 'failed';
    step := 'plan2';
    sqlst := coalesce(p_plan2_sqlstate, 'XX000');
  else
    begin
      for d in 1..7 loop
        r := private.plan3_propose(p_team_id, today + d, false, 'night');
        if r ->> 'result' = 'refused' then
          refused := r ->> 'reason';
          -- Undo the days already written in this run (the sub-block's own rollback), then record the reason.
          raise exception using errcode = 'NVR40', message = 'night proposal refused';
        end if;
        ndays := ndays + 1;
        n  := n  + coalesce((r ->> 'lines')::integer, 0);
        kp := kp + coalesce((r ->> 'kept')::integer, 0);
        cl := cl + coalesce((r ->> 'closed')::integer, 0);
        nf := nf + coalesce((r ->> 'not_found')::integer, 0);
      end loop;
    exception
      when sqlstate 'NVR40' then
        st := case when refused in ('team_off', 'agent_off', 'agent_stopped') then refused else 'failed' end;
        if st = 'failed' then step := 'proposal'; sqlst := 'NVR40'; end if;
        ndays := 0; n := 0; kp := 0; cl := 0; nf := 0;
      when others then
        get stacked diagnostics sqlst = returned_sqlstate;
        st := 'failed';
        step := 'proposal';
        ndays := 0; n := 0; kp := 0; cl := 0; nf := 0;
    end;
  end if;

  insert into public.team_plan_night_runs
    (run_id, organization_id, team_id, trigger, status, failed_step, failed_sqlstate, first_day, days,
     cases_planned, cases_failed, lines_written, lines_kept, lines_closed, not_found,
     started_at, finished_at, duration_ms)
  values
    (p_run_id, org, p_team_id, p_trigger, st, step, sqlst, today + 1, ndays,
     coalesce(p_cases_planned, 0), coalesce(p_cases_failed, 0), n, kp, cl, nf,
     p_started_at, greatest(clock_timestamp(), p_started_at),
     greatest(0, (extract(epoch from (clock_timestamp() - p_started_at)) * 1000)::integer));
  perform set_config('navora.command', '', true);
  if st = 'failed' then
    -- Server log for the operator: team id, step and SQLSTATE only.
    raise warning 'TEAM-AUTOPLAN-1: night proposal of team % failed in step % (SQLSTATE %)', p_team_id, step, sqlst;
  end if;
  return jsonb_build_object('result', st, 'days', ndays, 'lines', n, 'kept', kp, 'closed', cl, 'not_found', nf)
         || case when step is not null then jsonb_build_object('failed_step', step) else '{}'::jsonb end;
end;
$function$;

revoke all on function private.plan_night_propose(p_run_id uuid, p_team_id uuid, p_trigger text, p_started_at timestamp with time zone, p_cases_planned integer, p_cases_failed integer, p_plan2_sqlstate text) from public, anon, authenticated, service_role;
comment on function private.plan_night_propose(p_run_id uuid, p_team_id uuid, p_trigger text, p_started_at timestamp with time zone, p_cases_planned integer, p_cases_failed integer, p_plan2_sqlstate text) is 'TEAM-AUTOPLAN-1 R4 (ADR-249 (6), AUT-332): the PLAN3 phase of one team: mode night of private.plan3_propose for days +1..+7 (Zurich) in one sub-block (a refusal or an error rolls back the whole week of this run), no proposal when PLAN2 failed for a case of the team; exactly one row in team_plan_night_runs. No grant to app roles.';

-- 3. The team's reader (R6) ---------------------------------------------------------------------------------------------
-- Whole-file re-creation from supabase/schema/functions (STAB-1); generated by scripts/fn-source.mjs.

-- public.team_plan_night_state: canonical source (STAB-1). Generated by scripts/fn-source.mjs from the database; edit THIS file and
-- ship the whole file in a new migration (node scripts/fn-source.mjs migration public.team_plan_night_state). No text patch.

-- public.team_plan_night_state(p_team_id uuid)
CREATE OR REPLACE FUNCTION public.team_plan_night_state(p_team_id uuid)
 RETURNS TABLE(trigger text, status text, failed_step text, first_day date, days integer, lines_written integer, lines_kept integer, lines_closed integer, not_found integer, finished_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- TEAM-AUTOPLAN-1 R4: the newest night row and the newest member row of the team, for an active member of that team
  -- (scope as team_day_proposal_state, PLAN3-8; LEAVE1-3). Team-level counts only; no SQLSTATE, no person.
  select distinct on (r.trigger)
         r.trigger, r.status, r.failed_step, r.first_day, r.days, r.lines_written, r.lines_kept, r.lines_closed,
         r.not_found, r.finished_at
  from public.teams t
  join public.team_plan_night_runs r on r.team_id = t.id
  where t.id = p_team_id
    and not private.access_ended((select auth.uid()))                                          -- LEAVE1-3
    and private.is_org_member(t.organization_id) and private.is_team_member(t.id)
  order by r.trigger, r.finished_at desc, r.id
$function$;

revoke all on function public.team_plan_night_state(p_team_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.team_plan_night_state(p_team_id uuid) to authenticated;
comment on function public.team_plan_night_state(p_team_id uuid) is 'TEAM-AUTOPLAN-1 R4: for an active member of the team, the newest night-run row and the newest «Woche jetzt vorschlagen» row (result, failed step, first day, days, team-level counts, end time). No SQLSTATE, no person.';

-- 4. The night procedure ------------------------------------------------------------------------------------------------
create or replace procedure private.plan_night()
language plpgsql
as $$
-- TEAM-AUTOPLAN-1 R4 (ADR-249 (6), amendments 11:35 and 17:40). Called top-level by pg_cron (`navora-plan-night`).
-- SECURITY INVOKER without SET on purpose: PostgreSQL refuses COMMIT in a procedure that is SECURITY DEFINER or has a
-- SET clause. Every name is schema-qualified; execute is revoked from every app role; all writes happen inside
-- SECURITY DEFINER functions with search_path ''. Called inside an explicit transaction block (pgTAP), the first
-- COMMIT fails with 2D000 and nothing is written.
declare
  run      uuid := pg_catalog.gen_random_uuid();
  teams    uuid[];
  cases    uuid[];
  t        uuid;
  c        uuid;
  started  timestamptz;
  planned  integer;
  failed   integer;
  sqlst    text;
begin
  -- Teams in team_id order: every team with a case PLAN2 plans (the generate_all_plans set) or a day-proposal row.
  teams := array(
    select x.team_id from (
      select c0.assigned_team_id as team_id from public.cases c0
      where c0.assigned_team_id is not null and c0.lifecycle = 'active'
        and exists (select 1 from public.care_plan_items i
                    where i.case_id = c0.id and i.active and i.freq_period is not null)
      union
      select s.team_id from public.team_day_proposal_settings s
    ) x order by x.team_id);
  foreach t in array teams loop
    started := pg_catalog.clock_timestamp();
    planned := 0;
    failed := 0;
    sqlst := null;
    cases := array(
      select c0.id from public.cases c0
      where c0.assigned_team_id = t and c0.lifecycle = 'active'
        and exists (select 1 from public.care_plan_items i
                    where i.case_id = c0.id and i.active and i.freq_period is not null)
      order by c0.id);
    foreach c in array cases loop
      -- One case per transaction (ADR-249 amendment 17:40): a failing case rolls back only its own writes.
      begin
        perform private.generate_case_plan(c, private.plan_system_actor());
        planned := planned + 1;
      exception when others then
        get stacked diagnostics sqlst = returned_sqlstate;
        failed := failed + 1;
        raise warning 'TEAM-AUTOPLAN-1: PLAN2 failed for a case of team % (SQLSTATE %)', t, sqlst;
      end;
      commit;
    end loop;
    -- The team's PLAN3 phase and its state row, then commit: the team row lock lives for this team only.
    begin
      perform private.plan_night_propose(run, t, 'night', started, planned, failed, sqlst);
    exception when others then
      get stacked diagnostics sqlst = returned_sqlstate;
      raise warning 'TEAM-AUTOPLAN-1: state row of team % not written (SQLSTATE %)', t, sqlst;
    end;
    commit;
  end loop;
end;
$$;
revoke all on procedure private.plan_night() from public, anon, authenticated, service_role;
comment on procedure private.plan_night() is
  'TEAM-AUTOPLAN-1 R4 (ADR-249 (6)): the night run, pg_cron job navora-plan-night (01:15 UTC, the PLAN2 time). Per team '
  'in team_id order: PLAN2 per case with one commit per case, then the PLAN3 night proposal for days +1..+7 and one '
  'state row, then commit. SECURITY INVOKER without SET (required for COMMIT); no grant to app roles.';

-- 5. The job --------------------------------------------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      if exists (select 1 from cron.job where jobname = 'navora-plan2-daily') then
        perform cron.unschedule('navora-plan2-daily');
      end if;
      -- 02:15 Europe/Zurich in winter (01:15 UTC), the PLAN2 time of 0025; same name replaces itself.
      perform cron.schedule('navora-plan-night', '15 1 * * *', 'call private.plan_night()');
    exception when others then
      raise notice 'TEAM-AUTOPLAN-1 R4: pg_cron not usable here (%); the job keeps its old command', sqlerrm;
    end;
  else
    raise notice 'TEAM-AUTOPLAN-1 R4: pg_cron not available; page-load refresh and triggers keep the window';
  end if;
end;
$$;
