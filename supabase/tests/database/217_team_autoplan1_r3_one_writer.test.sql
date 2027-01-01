-- TEAM-AUTOPLAN-1 R3 (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R3; ADR-249 (6); migration 0211): one PLAN3 writer,
-- two modes. Synthetic data only (seed.sql Testorganisation H: teamg …9d7 and bezugg …9d8, registered nurses of
-- Testteam H …1a8; tomorrow's open visits …5d1 08:00, …5d2 09:00, …5d3 10:00 (Testfall H1), …5d4 08:15-08:45 and …5d5
-- 12:00 (Testfall H2); pflege …902 of Testorganisation A). No AI service is called.
-- Part A, request mode unchanged: one request sequence (first request, duplicate key, confirm, include assigned, fresh
-- request with closures, out-of-range date, another team's member, switch off, agent stopped, a day with nothing open)
-- runs three times, each in a subtransaction rolled back afterwards, pattern of pgTAP 213:
--   OLD    public.propose_day_plan re-created from its frozen pre-0211 definition (the canonical file at 875a9f4a);
--   MUTANT the same frozen body with «if n = 0» turned into «if n < 0» (proves the harness sees a difference);
--   NEW    the live 0211 wrapper over private.plan3_propose(…, 'request').
-- Compared per step: the result without proposal_id (random). At the end: every ledger line of the team (visit,
-- member, not_found, reason, not_found_reason, assigned_before, include_assigned, its proposal's ordinal and the ordinal
-- of the proposal that closed it), decisions, and the audit rows of the ledger, closures and command keys.
-- Part B, mode night (AUT-322): keep unchanged lines, close only changed ones, never a decided line, no care_visits
-- write, the same refusals; a second run without change writes 0 and closes 0. Part C: permission and catalogue.
begin;
create extension if not exists pgtap with schema extensions;

select plan(33);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
create function pg_temp.u(n text) returns uuid language sql immutable as $$
  select (case n when 'teamg' then '00000000-0000-4000-a000-0000000009d7' when 'bezugg' then '00000000-0000-4000-a000-0000000009d8'
                 when 'pa' then '00000000-0000-4000-a000-000000000902' end)::uuid
$$;
create function pg_temp.team() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000001a8'::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000018'::uuid $$;
create function pg_temp.vis(s text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a000-0000000005' || replace(s, 'c', 'd'))::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2170000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create temp table d0 as select visit_date as d from public.care_visits where id = '00000000-0000-4000-a000-0000000005d1';
create function pg_temp.d() returns date language sql stable as $$ select d from d0 $$;
create function pg_temp.cmd(p_user text, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(pg_temp.u(p_user)::text);
  execute 'set local role authenticated';
  execute format('select to_jsonb(x) from (%s) s(x)', p_sql) into r;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
exception when others then
  execute 'reset role';
  perform pg_temp.as_owner();
  return jsonb_build_object('sqlstate', sqlstate);
end $$;
create function pg_temp.ask(p_user text, p_date date, p_include boolean, key int) returns jsonb language sql as $$
  select pg_temp.cmd(p_user, format('select public.propose_day_plan(%L, %L, %L, %L)', pg_temp.team(), p_date,
                                    p_include, pg_temp.k(key))) - 'proposal_id' $$;
create function pg_temp.switch(p_on boolean, key int) returns jsonb language sql as $$
  select pg_temp.cmd('teamg', format('select public.set_team_day_proposal(%L, %L, %L)', pg_temp.team(), p_on, pg_temp.k(key))) $$;
create function pg_temp.sug(s text) returns uuid language sql stable as $$
  select x.id from public.ai_suggestions x where x.entity_id = pg_temp.vis(s) and x.agent_key = 'plan3_day_proposal'
  order by x.seq desc limit 1 $$;
create function pg_temp.decide(p_sug uuid, p_outcome text, p_value jsonb, key int) returns jsonb language sql as $$
  select pg_temp.cmd('teamg', format('select public.confirm_suggestion(%L, %L, %L::jsonb, %L)', p_sug, p_outcome,
                                     p_value::text, pg_temp.k(key))) $$;
create function pg_temp.agent(p_state text) returns void language sql as $$
  update public.ai_agent_settings set state = p_state
  where organization_id = pg_temp.org() and agent_key = 'plan3_day_proposal' $$;
create function pg_temp.night(p_date date, p_mode text default 'night') returns jsonb language sql as $$
  select private.plan3_propose(pg_temp.team(), p_date, false, p_mode) - 'proposal_id' $$;
create function pg_temp.ledger_n() returns int language sql stable as $$
  select count(*)::int from public.ai_suggestions s where s.team_id = pg_temp.team() and s.agent_key = 'plan3_day_proposal' $$;
create function pg_temp.closed_n() returns int language sql stable as $$
  select count(*)::int from public.day_plan_line_closures x where x.team_id = pg_temp.team() $$;
-- Live lines as the team reads them (public.day_plan: one current line per visit).
create function pg_temp.reader() returns jsonb language plpgsql as $$
declare r jsonb; dd date := pg_temp.d();
begin
  perform pg_temp.act_as(pg_temp.u('teamg')::text);
  execute 'set local role authenticated';
  select coalesce(jsonb_agg(jsonb_build_array(right(x.visit_id::text, 3), x.decision) order by x.visit_id), '[]')
    into r from public.day_plan(pg_temp.team(), dd) x;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
end $$;

-- The whole ledger and audit state of the team, without random ids (proposals numbered by first appearance).
create function pg_temp.state() returns jsonb language sql stable as $$
  with p as (
    select s.proposal_id, dense_rank() over (order by min(s.seq)) as ord
    from public.ai_suggestions s where s.team_id = pg_temp.team() and s.agent_key = 'plan3_day_proposal'
    group by s.proposal_id
  ), lines as (
    select s.seq, jsonb_build_array(right(s.entity_id::text, 3), s.proposed_value, s.not_found, dl.reason,
             dl.not_found_reason, dl.assigned_before, dl.include_assigned, dl.plan_date - pg_temp.d(), p.ord,
             (select p2.ord from public.day_plan_line_closures x join p p2 on p2.proposal_id = x.closed_by_proposal_id
              where x.suggestion_id = s.id),
             (select x.closed_by_proposal_id is not null from public.day_plan_line_closures x where x.suggestion_id = s.id),
             (select jsonb_agg(c.outcome order by c.seq) from public.ai_confirmations c where c.suggestion_id = s.id)) as e
    from public.ai_suggestions s
    join public.day_plan_lines dl on dl.suggestion_id = s.id
    join p on p.proposal_id = s.proposal_id
    where s.team_id = pg_temp.team() and s.agent_key = 'plan3_day_proposal'
  ), aud as (
    select jsonb_build_array(a.table_name, a.command, a.actor_id, a.idempotency_key, count(*)) as e
    from public.audit_events a
    where a.idempotency_key in (select pg_temp.k(g) from generate_series(1, 99) g)
       or a.entity_id in (select s.id from public.ai_suggestions s where s.team_id = pg_temp.team())
       or a.entity_id in (select x.id from public.day_plan_line_closures x where x.team_id = pg_temp.team())
    group by a.table_name, a.command, a.actor_id, a.idempotency_key
  )
  select jsonb_build_object(
    'lines', (select coalesce(jsonb_agg(e order by seq), '[]') from lines),
    'audit', (select coalesce(jsonb_agg(e order by e::text), '[]') from aud),
    'visits', (select jsonb_agg(jsonb_build_array(right(v.id::text, 3), v.responsible_user_id) order by v.id)
               from public.care_visits v where v.team_id = pg_temp.team() and v.visit_date = pg_temp.d()))
$$;

-- The request sequence (Part A). Every step is a command of a person; the result without proposal_id.
create function pg_temp.run_seq() returns jsonb language plpgsql as $$
declare r jsonb := '[]';
begin
  r := r || jsonb_build_array(pg_temp.switch(true, 1));
  r := r || jsonb_build_array(pg_temp.ask('teamg', pg_temp.d(), false, 2));                    -- first request
  r := r || jsonb_build_array(pg_temp.ask('teamg', pg_temp.d(), false, 2));                    -- same key: duplicate
  r := r || jsonb_build_array(pg_temp.decide(pg_temp.sug('c1'), 'confirmed', null, 3));
  r := r || jsonb_build_array(pg_temp.ask('teamg', pg_temp.d(), true, 4));                     -- include assigned
  r := r || jsonb_build_array(pg_temp.ask('teamg', pg_temp.d(), false, 5));                    -- fresh request, closes
  r := r || jsonb_build_array(pg_temp.decide(pg_temp.sug('c2'), 'rejected', null, 6));
  r := r || jsonb_build_array(pg_temp.ask('teamg', pg_temp.d(), false, 7));                    -- after a rejection
  r := r || jsonb_build_array(pg_temp.ask('teamg', pg_temp.d() + 20, false, 8));               -- date out of range
  r := r || jsonb_build_array(pg_temp.ask('pa', pg_temp.d(), false, 9));                       -- another org's member
  r := r || jsonb_build_array(pg_temp.ask('teamg', pg_temp.d() + 10, false, 10));              -- nothing open that day
  r := r || jsonb_build_array(pg_temp.switch(false, 11));
  r := r || jsonb_build_array(pg_temp.ask('teamg', pg_temp.d(), false, 12));                   -- team off
  r := r || jsonb_build_array(pg_temp.switch(true, 13));
  perform pg_temp.agent('off');
  r := r || jsonb_build_array(pg_temp.ask('teamg', pg_temp.d(), false, 14));                   -- agent off
  perform pg_temp.agent('on');
  r := r || jsonb_build_array(pg_temp.ask('teamg', pg_temp.d(), false, 15));                   -- on again
  return jsonb_build_object('steps', r, 'state', pg_temp.state());
end $$;
create function pg_temp.run_with(p_def text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  begin
    -- The frozen pre-0211 bodies (OLD, MUTANT) predate closure_source (0252) and write none; the W5-F1 guard (0254) is
    -- lifted for their run only and comes back with this run's rollback. NEW runs with the guard in place.
    if p_def is not null then
      execute 'alter table public.day_plan_line_closures drop constraint day_plan_line_closures_closure_source_required';
      execute p_def;
    end if;
    r := jsonb_build_object(
      'live_body', position('plan3_propose' in (select prosrc from pg_proc
        where oid = 'public.propose_day_plan(uuid, date, boolean, uuid)'::regprocedure)) > 0) || pg_temp.run_seq();
    raise exception using errcode = 'NV217', message = 'TEAM-AUTOPLAN-1 217: roll back this run';
  exception when sqlstate 'NV217' then null;
  end;
  return r;
end $$;

create temp table frozen (name text primary key, def text);
insert into frozen values ('old', $frozen$
CREATE OR REPLACE FUNCTION public.propose_day_plan(p_team_id uuid, p_date date, p_include_assigned boolean, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid   uuid := (select auth.uid());
  org   uuid;
  today date;
  st    text;
  pid   uuid;
  sid   uuid;
  l     record;
  n     integer := 0;
  nf    integer := 0;
  cl    integer := 0;
  hb    integer := 0;
  agent constant text := 'plan3_day_proposal';
  ver   text;
begin
  if uid is null then return jsonb_build_object('result', 'rejected'); end if;
  if p_team_id is null or p_date is null or p_include_assigned is null then
    raise exception 'team, date and include_assigned are required' using errcode = '22023';
  end if;
  if private.begin_command('propose_day_plan', p_idempotency_key) then
    return jsonb_build_object('result', private.end_command('duplicate'));
  end if;
  org := private.team_organization(p_team_id);
  -- PLAN3-8 / AIG1-6: only an active member of this team asks; anyone else gets nothing and no ledger row.
  if org is null or not private.is_org_member(org) or not private.is_team_member(p_team_id) then
    raise exception 'this team is outside your access (PLAN3-8)' using errcode = '42501';
  end if;
  st := private.aig1_check(org, agent);
  if st <> 'on' then
    return jsonb_build_object('result', private.end_command('refused'),
                              'reason', case st when 'stopped' then 'agent_stopped' else 'agent_off' end);
  end if;
  -- PLAN3-15: one request of a team at a time (two members asking together never leave two lists for one visit).
  perform 1 from public.team_day_proposal_settings s where s.team_id = p_team_id for update;
  if not coalesce((select s.enabled from public.team_day_proposal_settings s where s.team_id = p_team_id), false) then
    return jsonb_build_object('result', private.end_command('refused'), 'reason', 'team_off');
  end if;
  today := (private.at_zurich(private.now()))::date;
  if p_date < today or p_date > today + 14 then
    return jsonb_build_object('result', private.end_command('refused'), 'reason', 'date_out_of_range');
  end if;

  select d.version into ver from public.ai_agent_definitions d where d.key = agent;
  pid := gen_random_uuid();
  for l in select * from private.plan3_lines(p_team_id, p_date, p_include_assigned) loop
    insert into public.ai_suggestions (proposal_id, organization_id, team_id, case_id, agent_key, agent_version, field,
                                       entity_type, entity_id, input_refs, not_found, proposed_value)
    values (pid, org, p_team_id, l.case_id, agent, ver, 'responsible_user_id', 'care_visits', l.visit_id,
            jsonb_build_array(jsonb_build_object('table', 'care_visits', 'id', l.visit_id),
                              jsonb_build_object('table', 'cases', 'id', l.case_id),
                              jsonb_build_object('table', 'teams', 'id', p_team_id)),
            l.member_id is null, case when l.member_id is null then null else to_jsonb(l.member_id::text) end)
    returning id into sid;
    insert into public.day_plan_lines (suggestion_id, proposal_id, organization_id, team_id, visit_id, plan_date,
                                       include_assigned, reason, known_visits, not_found_reason, assigned_before)
    values (sid, pid, org, p_team_id, l.visit_id, p_date, p_include_assigned, l.reason, l.known_visits,
            l.not_found_reason, l.assigned_before);
    n := n + 1;
    if l.member_id is null then nf := nf + 1; end if;
  end loop;
  -- HD-TXT-F2 (UXR-323; `cra` CLINICAL_GOVERNANCE 2026-11-29 answer 5, CGR-137): the number of the team's visits of
  -- that day that the run left out only because they belong to a take (plan3_visit_open: order_take_id is null). They
  -- stay with the taking person (CR-266, BK-E1B-A); the app says so in one status line. Counted after the lines, the
  -- lines are unchanged; a visit that got a line in this proposal is never counted (disjoint even if a take was
  -- written in between). Only the number leaves: no person, take, order, client or time.
  select count(*)::int into hb
  from public.care_visits x
  where x.team_id = p_team_id and x.visit_date = p_date and x.order_take_id is not null
    and x.status = 'planned' and x.suspended_at is null and x.covered_by is null
    and (x.responsible_user_id is null or p_include_assigned)
    and not exists (select 1 from public.day_plan_lines dl where dl.proposal_id = pid and dl.visit_id = x.id);
  if n = 0 then
    -- Nothing new to propose: the earlier lines, if any, stay as they are (nothing replaces them).
    return jsonb_build_object('result', private.end_command('nothing_open'))
           || case when hb > 0 then jsonb_build_object('held_by_take', hb) else '{}'::jsonb end;
  end if;
  -- PLAN3-15: the earlier proposals' undecided lines of still-open visits are closed with their own outcome. Decided
  -- lines (confirmed, corrected, rejected, not_found) are never closed; nothing is deleted; care_visits is not written.
  insert into public.day_plan_line_closures (suggestion_id, organization_id, team_id, plan_date, closed_by_proposal_id)
  select dl.suggestion_id, dl.organization_id, dl.team_id, dl.plan_date, pid
  from public.day_plan_lines dl
  join public.care_visits v on v.id = dl.visit_id
  where dl.team_id = p_team_id and dl.plan_date = p_date and dl.proposal_id <> pid
    and not exists (select 1 from public.ai_confirmations c where c.suggestion_id = dl.suggestion_id)
    and not exists (select 1 from public.day_plan_line_closures x where x.suggestion_id = dl.suggestion_id)
    and v.status = 'planned' and v.suspended_at is null and v.covered_by is null
  order by dl.created_at, dl.suggestion_id;
  get diagnostics cl = row_count;
  -- `closed` only when a line was closed, so a first request returns exactly 0109's result.
  return jsonb_build_object('result', private.end_command('ok'), 'proposal_id', pid, 'lines', n, 'not_found', nf)
         || case when cl > 0 then jsonb_build_object('closed', cl) else '{}'::jsonb end
         -- HD-TXT-F2: `held_by_take` only when at least 1, so a request without a take returns exactly the 0116 result.
         || case when hb > 0 then jsonb_build_object('held_by_take', hb) else '{}'::jsonb end;
end;
$function$
$frozen$), ('mutant', $frozen$
CREATE OR REPLACE FUNCTION public.propose_day_plan(p_team_id uuid, p_date date, p_include_assigned boolean, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid   uuid := (select auth.uid());
  org   uuid;
  today date;
  st    text;
  pid   uuid;
  sid   uuid;
  l     record;
  n     integer := 0;
  nf    integer := 0;
  cl    integer := 0;
  hb    integer := 0;
  agent constant text := 'plan3_day_proposal';
  ver   text;
begin
  if uid is null then return jsonb_build_object('result', 'rejected'); end if;
  if p_team_id is null or p_date is null or p_include_assigned is null then
    raise exception 'team, date and include_assigned are required' using errcode = '22023';
  end if;
  if private.begin_command('propose_day_plan', p_idempotency_key) then
    return jsonb_build_object('result', private.end_command('duplicate'));
  end if;
  org := private.team_organization(p_team_id);
  -- PLAN3-8 / AIG1-6: only an active member of this team asks; anyone else gets nothing and no ledger row.
  if org is null or not private.is_org_member(org) or not private.is_team_member(p_team_id) then
    raise exception 'this team is outside your access (PLAN3-8)' using errcode = '42501';
  end if;
  st := private.aig1_check(org, agent);
  if st <> 'on' then
    return jsonb_build_object('result', private.end_command('refused'),
                              'reason', case st when 'stopped' then 'agent_stopped' else 'agent_off' end);
  end if;
  -- PLAN3-15: one request of a team at a time (two members asking together never leave two lists for one visit).
  perform 1 from public.team_day_proposal_settings s where s.team_id = p_team_id for update;
  if not coalesce((select s.enabled from public.team_day_proposal_settings s where s.team_id = p_team_id), false) then
    return jsonb_build_object('result', private.end_command('refused'), 'reason', 'team_off');
  end if;
  today := (private.at_zurich(private.now()))::date;
  if p_date < today or p_date > today + 14 then
    return jsonb_build_object('result', private.end_command('refused'), 'reason', 'date_out_of_range');
  end if;

  select d.version into ver from public.ai_agent_definitions d where d.key = agent;
  pid := gen_random_uuid();
  for l in select * from private.plan3_lines(p_team_id, p_date, p_include_assigned) loop
    insert into public.ai_suggestions (proposal_id, organization_id, team_id, case_id, agent_key, agent_version, field,
                                       entity_type, entity_id, input_refs, not_found, proposed_value)
    values (pid, org, p_team_id, l.case_id, agent, ver, 'responsible_user_id', 'care_visits', l.visit_id,
            jsonb_build_array(jsonb_build_object('table', 'care_visits', 'id', l.visit_id),
                              jsonb_build_object('table', 'cases', 'id', l.case_id),
                              jsonb_build_object('table', 'teams', 'id', p_team_id)),
            l.member_id is null, case when l.member_id is null then null else to_jsonb(l.member_id::text) end)
    returning id into sid;
    insert into public.day_plan_lines (suggestion_id, proposal_id, organization_id, team_id, visit_id, plan_date,
                                       include_assigned, reason, known_visits, not_found_reason, assigned_before)
    values (sid, pid, org, p_team_id, l.visit_id, p_date, p_include_assigned, l.reason, l.known_visits,
            l.not_found_reason, l.assigned_before);
    n := n + 1;
    if l.member_id is null then nf := nf + 1; end if;
  end loop;
  -- HD-TXT-F2 (UXR-323; `cra` CLINICAL_GOVERNANCE 2026-11-29 answer 5, CGR-137): the number of the team's visits of
  -- that day that the run left out only because they belong to a take (plan3_visit_open: order_take_id is null). They
  -- stay with the taking person (CR-266, BK-E1B-A); the app says so in one status line. Counted after the lines, the
  -- lines are unchanged; a visit that got a line in this proposal is never counted (disjoint even if a take was
  -- written in between). Only the number leaves: no person, take, order, client or time.
  select count(*)::int into hb
  from public.care_visits x
  where x.team_id = p_team_id and x.visit_date = p_date and x.order_take_id is not null
    and x.status = 'planned' and x.suspended_at is null and x.covered_by is null
    and (x.responsible_user_id is null or p_include_assigned)
    and not exists (select 1 from public.day_plan_lines dl where dl.proposal_id = pid and dl.visit_id = x.id);
  if n < 0 then
    -- Nothing new to propose: the earlier lines, if any, stay as they are (nothing replaces them).
    return jsonb_build_object('result', private.end_command('nothing_open'))
           || case when hb > 0 then jsonb_build_object('held_by_take', hb) else '{}'::jsonb end;
  end if;
  -- PLAN3-15: the earlier proposals' undecided lines of still-open visits are closed with their own outcome. Decided
  -- lines (confirmed, corrected, rejected, not_found) are never closed; nothing is deleted; care_visits is not written.
  insert into public.day_plan_line_closures (suggestion_id, organization_id, team_id, plan_date, closed_by_proposal_id)
  select dl.suggestion_id, dl.organization_id, dl.team_id, dl.plan_date, pid
  from public.day_plan_lines dl
  join public.care_visits v on v.id = dl.visit_id
  where dl.team_id = p_team_id and dl.plan_date = p_date and dl.proposal_id <> pid
    and not exists (select 1 from public.ai_confirmations c where c.suggestion_id = dl.suggestion_id)
    and not exists (select 1 from public.day_plan_line_closures x where x.suggestion_id = dl.suggestion_id)
    and v.status = 'planned' and v.suspended_at is null and v.covered_by is null
  order by dl.created_at, dl.suggestion_id;
  get diagnostics cl = row_count;
  -- `closed` only when a line was closed, so a first request returns exactly 0109's result.
  return jsonb_build_object('result', private.end_command('ok'), 'proposal_id', pid, 'lines', n, 'not_found', nf)
         || case when cl > 0 then jsonb_build_object('closed', cl) else '{}'::jsonb end
         -- HD-TXT-F2: `held_by_take` only when at least 1, so a request without a take returns exactly the 0116 result.
         || case when hb > 0 then jsonb_build_object('held_by_take', hb) else '{}'::jsonb end;
end;
$function$
$frozen$);

create temp table runs (name text primary key, r jsonb);
insert into runs select 'old', pg_temp.run_with((select def from frozen where name = 'old'));
insert into runs select 'mutant', pg_temp.run_with((select def from frozen where name = 'mutant'));
insert into runs select 'new', pg_temp.run_with(null);
create function pg_temp.r(p_name text) returns jsonb language sql as $$ select r from runs where name = p_name $$;

-- Part A: request mode unchanged ---------------------------------------------------------------------------------------
select ok(not (pg_temp.r('old') ->> 'live_body')::boolean and not (pg_temp.r('mutant') ->> 'live_body')::boolean
          and (pg_temp.r('new') ->> 'live_body')::boolean,
  'R3 harness: OLD and MUTANT ran the frozen pre-0211 propose_day_plan, NEW the live wrapper over plan3_propose');
select is(pg_temp.r('new') -> 'steps',
  pg_temp.r('old') -> 'steps',
  'R3: every request step returns exactly the frozen pre-0211 result (ok, duplicate, closed, refused reasons, 42501, nothing_open)');
select is(pg_temp.r('new') -> 'state' -> 'lines', pg_temp.r('old') -> 'state' -> 'lines',
  'R3: the same ledger lines (visit, member, reasons, assigned_before, proposal and closing proposal, decisions)');
select is(pg_temp.r('new') -> 'state' -> 'audit', pg_temp.r('old') -> 'state' -> 'audit',
  'R3: the same audit rows (ledger, closures, decisions; command, actor and idempotency key)');
select is(pg_temp.r('new') -> 'state' -> 'visits', pg_temp.r('old') -> 'state' -> 'visits',
  'R3: the same responsible members on the day''s visits (the writer never writes care_visits)');
select isnt(pg_temp.r('mutant') -> 'steps', pg_temp.r('old') -> 'steps',
  'R3 harness: the mutant (nothing_open never returned) is seen as a difference');
select is(jsonb_build_array(pg_temp.r('new') -> 'steps' -> 1 ->> 'result', pg_temp.r('new') -> 'steps' -> 2 ->> 'result',
                            pg_temp.r('new') -> 'steps' -> 5 ->> 'result', (pg_temp.r('new') -> 'steps' -> 5 ->> 'closed') is not null,
                            pg_temp.r('new') -> 'steps' -> 8 ->> 'reason', pg_temp.r('new') -> 'steps' -> 9 ->> 'sqlstate',
                            pg_temp.r('new') -> 'steps' -> 10 ->> 'result', pg_temp.r('new') -> 'steps' -> 12 ->> 'reason',
                            pg_temp.r('new') -> 'steps' -> 14 ->> 'reason', pg_temp.r('new') -> 'steps' -> 15 ->> 'result'),
  '["ok", "duplicate", "ok", true, "date_out_of_range", "42501", "nothing_open", "team_off", "agent_off", "ok"]'::jsonb,
  'R3 harness: the sequence covers ok, duplicate, a closing request, every refusal, 42501 and nothing_open');
select is((select count(*)::int from public.ai_suggestions s where s.team_id = pg_temp.team()), 0,
  'R3 harness: all three runs were rolled back (no ledger row of Testteam H left)');

-- Part B: mode night (AUT-322) -------------------------------------------------------------------------------------------
select is(pg_temp.switch(true, 31) #>> '{}', 'ok', 'fixture: Testteam H switches the day proposal on (PLAN3-10)');
select is(pg_temp.night(pg_temp.d()), '{"result":"ok","lines":5,"not_found":0,"kept":0,"closed":0}'::jsonb,
  'R3 night: a first night run writes the five lines of tomorrow');
create temp table n1 as select pg_temp.ledger_n() as ledger, pg_temp.closed_n() as closed;
select is(pg_temp.night(pg_temp.d()), '{"result":"ok","lines":0,"not_found":0,"kept":5,"closed":0}'::jsonb,
  'AUT-322: a second night run without change writes 0 and closes 0 (all five kept)');
select is(jsonb_build_array(pg_temp.ledger_n(), pg_temp.closed_n()), (select jsonb_build_array(ledger, closed) from n1),
  'AUT-322: no ledger row and no closure row added by the unchanged run');
select is(pg_temp.decide(pg_temp.sug('c1'), 'confirmed', null, 32) ->> 'result', 'ok', 'fixture: the 08:00 line is confirmed');
select is(pg_temp.decide(pg_temp.sug('c2'), 'rejected', null, 33) ->> 'result', 'ok', 'fixture: the 09:00 line is rejected');
select is(pg_temp.night(pg_temp.d()), '{"result":"ok","lines":0,"not_found":0,"kept":4,"closed":0}'::jsonb,
  'R3 night: the confirmed visit is no longer open and its decided line is not closed; the rejected line is kept, not proposed again');
select is(pg_temp.reader(),
  '[["5d1", "confirmed"], ["5d2", "rejected"], ["5d3", "open"], ["5d4", "open"], ["5d5", "open"]]'::jsonb,
  'R3 night: the team still reads one line per visit with its decision');
-- A changed input: the 10:00 visit gets its member by hand; its undecided line is closed, nothing else changes.
update public.care_visits set responsible_user_id = pg_temp.u('bezugg') where id = pg_temp.vis('c3');
select is(pg_temp.night(pg_temp.d()), '{"result":"ok","lines":0,"not_found":0,"kept":3,"closed":1}'::jsonb,
  'AUT-322: a changed input closes exactly the changed line (kept 3, closed 1)');
select ok(private.plan3_line_closed(pg_temp.sug('c3')) and not private.plan3_line_closed(pg_temp.sug('c4'))
          and not private.plan3_line_closed(pg_temp.sug('c2')) and not private.plan3_line_closed(pg_temp.sug('c1')),
  'AUT-322: only the 10:00 line is closed; the decided and the unchanged lines are not');
select is(pg_temp.night(pg_temp.d()), '{"result":"ok","lines":0,"not_found":0,"kept":3,"closed":0}'::jsonb,
  'AUT-322: the next run without change again writes 0 and closes 0');
select is((select responsible_user_id from public.care_visits where id = pg_temp.vis('c2')), null,
  'R3 night: a night run never writes care_visits (the rejected visit stays without a member)');
select ok((select bool_and(a.actor_id is null) from public.audit_events a
           join public.ai_suggestions s on s.id = a.entity_id
           where s.team_id = pg_temp.team() and a.table_name = 'ai_suggestions'),
  'R3 night: a night line''s audit row names no member as actor (system run)');
-- A request after night lines keeps its own PLAN3-15 behaviour: it closes every undecided line.
select is(pg_temp.ask('teamg', pg_temp.d(), false, 34), '{"result":"ok","lines":3,"not_found":0,"closed":2}'::jsonb,
  'R3: a request after night lines closes the undecided lines as before (PLAN3-15); the rejected line is not closed');
select is(pg_temp.switch(false, 35) #>> '{}', 'ok', 'fixture: Testteam H switches the day proposal off');
create temp table n2 as select pg_temp.ledger_n() as ledger;
select is(pg_temp.night(pg_temp.d()), '{"result":"refused","reason":"team_off"}'::jsonb,
  'R3 night: switch off → refused team_off');
select is(pg_temp.ledger_n(), (select ledger from n2), 'R3 night: the refused run (team off) wrote no ledger row');
select pg_temp.switch(true, 36);
select ok(private.aig1_stop(pg_temp.org(), 'plan3_day_proposal', 'threshold', private.now() - interval '7 days', private.now(), 20, 80)
          is not null, 'fixture: the AIG1 stop of plan3_day_proposal for Testorganisation H');
select is(pg_temp.night(pg_temp.d() + 1), '{"result":"refused","reason":"agent_stopped"}'::jsonb,
  'R3 night: agent stopped (AIG1 kill switch) → refused agent_stopped');
select is(pg_temp.ledger_n(), (select ledger from n2), 'R3 night: the refused run (agent stopped) wrote no ledger row');
select throws_ok(format('select private.plan3_propose(%L, %L, false, %L)', pg_temp.team(), pg_temp.d(), 'assign'),
  '22023', null, 'R3: an unknown mode is refused (22023)');

-- Part C: permission and catalogue -------------------------------------------------------------------------------------
select ok(not has_function_privilege('authenticated', 'private.plan3_propose(uuid, date, boolean, text)', 'execute')
          and not has_function_privilege('anon', 'private.plan3_propose(uuid, date, boolean, text)', 'execute')
          and not has_function_privilege('service_role', 'private.plan3_propose(uuid, date, boolean, text)', 'execute'),
  'R3: no app role executes the writer (callers check access first)');
select ok((select prosecdef and proconfig @> array['search_path=""'] from pg_proc
           where oid = 'private.plan3_propose(uuid, date, boolean, text)'::regprocedure),
  'R3: the writer is security definer with an empty search_path');
create temp table body as select prosrc as b from pg_proc where oid = 'private.plan3_propose(uuid, date, boolean, text)'::regprocedure;
select ok((select position('aig1_check(org, agent)' in b) < position('for update' in b)
                  and position('for update' in b) < position('select s.enabled' in b)
                  and position('select s.enabled' in b) < position('private.plan3_lines(' in b) from body),
  'R3 lock order: agent check → PLAN3-15 team row lock → switch re-read → lines (both modes)');
select ok((select position('begin_command' in prosrc) < position('is_team_member(p_team_id)' in prosrc)
                  and position('is_team_member(p_team_id)' in prosrc) < position('plan3_propose' in prosrc)
                  and position('for update' in prosrc) = 0
           from pg_proc where oid = 'public.propose_day_plan(uuid, date, boolean, uuid)'::regprocedure),
  'R3: propose_day_plan keeps idempotency and the PLAN3-8 member check before the writer; the lock lives in the writer only');

select * from finish();
rollback;
