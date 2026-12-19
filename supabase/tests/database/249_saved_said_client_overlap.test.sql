-- SAVED-SAID, CGR-396 (contract docs/agents/briefs/SAVED-SAID.md). RED PROBE (do not merge): on recovery/main /team has no
-- read that says, at a planned visit, that the client has another visit at an overlapping time; `team_visit_overlaps` reads
-- the responsible person only. The build adds `public.team_client_overlaps(p_team_id, p_from, p_to)` (name from the
-- contract), computed at every read through the unchanged `private.client_overlap_fact`. Each case below calls it through
-- a wrapper, so a missing function is a failed case, not an aborted file.
-- Synthetic data, rolled back. Testfall 08 (...208, Testteam Nord ...101; nurse ...902). Testteam Mitte ...102 of the same
-- organisation plans a visit for the same client. Outsider: ...960 (Testorganisation C).
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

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

-- (3) Permission: another organisation's member, and a caller without membership of the team, get no row.
select pg_temp.act_as('00000000-0000-4000-a000-000000000960');
select is(pg_temp.read('00000000-0000-4000-a000-000000000101'), '', 'CGR-396: a member of another organisation gets no row');
reset role;

-- (4) A cancelled visit does not count; computed at every read (no stored column).
update public.care_visits set status = 'cancelled' where id = pg_temp.v(2);
set local role authenticated;
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
select is(pg_temp.read('00000000-0000-4000-a000-000000000101'), '', 'CGR-396: a cancelled visit does not count');
reset role;
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'care_visits'
           and column_name like '%client_overlap%'), 0, 'CGR-396: no stored overlap column');

select * from finish();
rollback;
