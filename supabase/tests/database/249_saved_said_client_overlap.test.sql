-- SAVED-SAID, CGR-396 (contract docs/agents/briefs/SAVED-SAID.md; ADR-282; migration 0240). Red first on recovery/main
-- (probe #2860: 12 not ok, 1 ok): /team had no read that says, at a planned visit, that the client has another visit at an
-- overlapping time; `team_visit_overlaps` reads the responsible person only. `public.team_client_overlaps(p_team_id,
-- p_from, p_to)` is computed at every read through the unchanged `private.client_overlap_fact`. Each case calls it through
-- a wrapper, so a missing function is a failed case, not an aborted file.
-- Synthetic data, rolled back. Testfall 08 (...208, Testteam Nord ...101; nurse ...902). Testteam Mitte ...102 of the same
-- organisation plans a visit for the same client. Outsider: ...960 (Testorganisation C).
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.d() returns date language sql as $$ select (now() at time zone 'Europe/Zurich')::date + 3 $$;
-- What the read returns for team 101 over 14 days, as «visit|start|end» rows; 'missing' when the function does not exist.
create function pg_temp.read(p_team uuid) returns text language plpgsql as $$
declare r text;
begin
  execute format('select coalesce(string_agg(visit_id || ''|'' || coalesce(time_start::text, ''-'') || ''|'' || coalesce(time_end::text, ''-''), '','' order by visit_id), '''')
                    from public.team_client_overlaps(%L, %L, %L)', p_team, pg_temp.d() - 3, pg_temp.d() + 10) into r;
  return r;
exception when undefined_function then return 'missing';
end $$;
create function pg_temp.v(n integer) returns uuid language sql as $$ select ('fe390000-0000-4000-8000-00000000000' || n)::uuid $$;
create function pg_temp.visit(n integer, p_team text, p_from time, p_to time, p_status text default 'planned') returns void language sql as $$
  insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, services_provided,
                                  billable, status, planned_minutes_a)
  values ('00000000-0000-4000-b000-000000000011', pg_temp.v(n), '00000000-0000-4000-a000-000000000208', p_team::uuid,
          pg_temp.d(), p_from, p_to, array['Grundpflege'], false, p_status, 25)
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- Visit 1: Testteam Nord 00:40–01:05. Visit 2: Testteam Mitte 00:50–01:15, same client, overlapping.
-- Visit 3: Testteam Nord 03:00–03:25, no overlap.
select pg_temp.visit(1, '00000000-0000-4000-a000-000000000101', '00:40', '01:05');
select pg_temp.visit(2, '00000000-0000-4000-a000-000000000102', '00:50', '01:15');
select pg_temp.visit(3, '00000000-0000-4000-a000-000000000101', '03:00', '03:25');

-- (1) Catalogue (pattern of team_visit_overlaps).
select has_function('public', 'team_client_overlaps', array['uuid', 'date', 'date'], 'CGR-396: public.team_client_overlaps exists');
select is((select prosecdef from pg_proc where oid = to_regprocedure('public.team_client_overlaps(uuid, date, date)')), true,
          'CGR-396: security definer');
select is((select coalesce('search_path=""' = any(proconfig), false) from pg_proc where oid = to_regprocedure('public.team_client_overlaps(uuid, date, date)')),
          true, 'CGR-396: empty search_path');
select is(coalesce(has_function_privilege('authenticated', to_regprocedure('public.team_client_overlaps(uuid, date, date)'), 'execute'), false),
          true, 'CGR-396: execute to authenticated');
select is(coalesce(has_function_privilege('anon', to_regprocedure('public.team_client_overlaps(uuid, date, date)'), 'execute'), true),
          false, 'CGR-396: no execute for anon');
select is(coalesce(has_function_privilege('service_role', to_regprocedure('public.team_client_overlaps(uuid, date, date)'), 'execute'), true),
          false, 'CGR-396: no execute for service_role');

-- (2) A member of Testteam Nord reads the fact for the team's visit 1; visit 3 has none; visit 2 (the other team) is never returned.
set local role authenticated;
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
select ok(pg_temp.read('00000000-0000-4000-a000-000000000101') like '%' || pg_temp.v(1) || '%',
          'CGR-396 [red]: visit 1 of Testteam Nord carries the client overlap');
select ok(pg_temp.read('00000000-0000-4000-a000-000000000101') not like '%' || pg_temp.v(3) || '%'
          and pg_temp.read('00000000-0000-4000-a000-000000000101') <> 'missing',
          'CGR-396: visit 3 (no overlap) has no row');
select ok(pg_temp.read('00000000-0000-4000-a000-000000000101') not like '%' || pg_temp.v(2) || '%'
          and pg_temp.read('00000000-0000-4000-a000-000000000101') <> 'missing',
          'CGR-396 / CGR-137: the other team''s visit is never returned');
-- The times are only those of a visit she can read (private.reads_visit): visit 2 is Testteam Mitte's.
select is(pg_temp.read('00000000-0000-4000-a000-000000000101'), pg_temp.v(1) || '|-|-',
          'CGR-396: no times of a visit she cannot read');

-- A second member of the team (assist.test, care assistant) reads the same line.
select pg_temp.act_as('00000000-0000-4000-a000-000000000906');
select is(pg_temp.read('00000000-0000-4000-a000-000000000101'), pg_temp.v(1) || '|-|-',
          'CGR-396: a second member of the team reads the same fact');

-- (3) Permission: another organisation's member, an org member without membership of the team, a person whose access
-- ended (LEAVE1-3) and anon get no row; a range over 14 days gets no row (bound of team_visit_overlaps).
select pg_temp.act_as('00000000-0000-4000-a000-000000000960');
select is(pg_temp.read('00000000-0000-4000-a000-000000000101'), '', 'CGR-396: a member of another organisation gets no row');
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
select is(pg_temp.read('00000000-0000-4000-a000-000000000101'), '', 'CGR-396: an org member outside the team (ops) gets no row');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
select is((select count(*)::int from public.team_client_overlaps('00000000-0000-4000-a000-000000000101', pg_temp.d() - 3, pg_temp.d() + 11)),
          0, 'CGR-396: a range of more than 14 days gets no row');
reset role;
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000906', 'ended', 'employment_ended',
        '00000000-0000-4000-a000-000000000905');
set local role authenticated;
select pg_temp.act_as('00000000-0000-4000-a000-000000000906');
select is(pg_temp.read('00000000-0000-4000-a000-000000000101'), '', 'CGR-396 / LEAVE1-3: a member whose access ended gets no row');
reset role;
set local role anon;
select throws_ok($$ select * from public.team_client_overlaps('00000000-0000-4000-a000-000000000101', current_date, current_date + 1) $$,
                 '42501', null, 'CGR-396: anon may not run the read');
reset role;

-- (4) A cancelled visit does not count; computed at every read (no stored column).
update public.care_visits set status = 'cancelled' where id = pg_temp.v(2);
set local role authenticated;
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
select is(pg_temp.read('00000000-0000-4000-a000-000000000101'), '', 'CGR-396: a cancelled visit does not count');
reset role;
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'care_visits'
           and column_name like '%client_overlap%'), 0, 'CGR-396: no stored overlap column');
select is((select provolatile from pg_proc where oid = to_regprocedure('public.team_client_overlaps(uuid, date, date)')), 's'::"char",
          'CGR-396: the read is stable (it writes nothing)');

-- (5) PO E4 (load, `aia` gate): the plan and the time of the read on the CI seed, as diagnostics only (no timing assertion,
-- so a slow runner never turns this file red). Read in the `db` job log as «SAVED-SAID E4 …».
create function pg_temp.plan_lines(q text) returns setof text language plpgsql as $$
declare l text;
begin
  for l in execute 'explain (costs off) ' || q loop return next l; end loop;
end $$;
select diag('SAVED-SAID E4 care_visits rows on this seed: ' || (select count(*) from public.care_visits));
select diag('SAVED-SAID E4 outer plan: ' || l) from pg_temp.plan_lines(format($q$
  select x.id from public.teams t join public.care_visits x on x.team_id = t.id
  where t.id = %L and x.visit_date between %L and %L and x.status = 'planned' and x.suspended_at is null and x.case_id is not null
$q$, '00000000-0000-4000-a000-000000000101', pg_temp.d() - 3, pg_temp.d() + 10)) l;
select diag('SAVED-SAID E4 per-visit plan: ' || l) from pg_temp.plan_lines(format($q$
  select x.id from public.care_visits x where x.case_id = %L and x.visit_date = %L and x.status is distinct from 'cancelled'
$q$, '00000000-0000-4000-a000-000000000208', pg_temp.d())) l;
-- The same two reads with sequential scans switched off: the index the planner can use once the table is large.
set local enable_seqscan = off;
select diag('SAVED-SAID E4 outer plan (index only): ' || l) from pg_temp.plan_lines(format($q$
  select x.id from public.teams t join public.care_visits x on x.team_id = t.id
  where t.id = %L and x.visit_date between %L and %L and x.status = 'planned' and x.suspended_at is null and x.case_id is not null
$q$, '00000000-0000-4000-a000-000000000101', pg_temp.d() - 3, pg_temp.d() + 10)) l;
select diag('SAVED-SAID E4 per-visit plan (index only): ' || l) from pg_temp.plan_lines(format($q$
  select x.id from public.care_visits x where x.case_id = %L and x.visit_date = %L and x.status is distinct from 'cancelled'
$q$, '00000000-0000-4000-a000-000000000208', pg_temp.d())) l;
set local enable_seqscan = on;
create function pg_temp.timed_ms(p_team uuid) returns numeric language plpgsql as $$
declare t0 timestamptz; n integer;
begin
  t0 := clock_timestamp();
  for i in 1..5 loop
    select count(*) into n from public.team_client_overlaps(p_team, pg_temp.d() - 3, pg_temp.d() + 10);
  end loop;
  return round(extract(epoch from clock_timestamp() - t0) * 1000 / 5, 2);
end $$;
grant execute on function pg_temp.timed_ms(uuid) to authenticated;
set local role authenticated;
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
select diag('SAVED-SAID E4 one read for Testteam Nord, mean of 5 calls: ' || pg_temp.timed_ms('00000000-0000-4000-a000-000000000101') || ' ms');
reset role;

select * from finish();
rollback;
