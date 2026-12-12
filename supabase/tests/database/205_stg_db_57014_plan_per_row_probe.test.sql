-- PROBE, DO NOT MERGE (eng, 2026-12-03 07:10 Europe/Zurich). Red reproduction for the next package after HEIM-VIEWS-F2:
-- STG-DB-57014 / ADR-243 (2) «make the plan read set-based» (docs/engineering/STG-DB-57014_MEASUREMENT.md §3).
-- Not released by `po`; preparation under WORKING MODE 7 (one red probe for the next package).
--
-- What is measured (deterministic: call counts from pg_stat_xact_user_functions, no wall clock asserted;
-- track_functions = all is set by the db job and asserted first; wall time only as diag()):
-- (1) Size: one simulated ward, 42 days, 20 persons, about 600 stored assignments (a real ward month is 750-900,
--     estimate in the measurement doc §2 H2). Synthetic data only; rolled back.
-- (2) Guard that must stay green through the fix: for every assignment the plan returns, its `rules` equal
--     private.institution_rule_breaches(staff, shift type, work date, assignment) row for row, code order included,
--     and every rule code of the reading occurs at least once in this fixture (shift_model, rest, consecutive,
--     pensum_full, hours_unknown, month_target_full), so the equality is not vacuous. Split shifts and absences are
--     NOT yet in this fixture (named gap for the package).
-- (3) RED today: one institution_plan call makes one private.institution_rule_breaches call per assignment
--     (each re-reading person, shift type and home and scanning the person's other assignments). ADR-243 (2) target:
--     the plan computes the codes in one set-based reading, so this count is 0 and stays 0 as the ward grows.
-- (4) Kept guards (green): security definer, search_path '', execute for authenticated, none for anon, LEAVE1 access
--     check in the body.
-- Users: seed home lead …9e8 of home …4c1 (as pgTAP 187). Window: the first month starting after today + 400 days.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
create function pg_temp.cmd(p_user text, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  execute format('select to_jsonb(x) from (%s) s(x)', p_sql) into r;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
exception when others then
  execute 'reset role';
  perform pg_temp.as_owner();
  return jsonb_build_object('sqlstate', sqlstate, 'message', sqlerrm);
end $$;
create function pg_temp.lead() returns text language sql as $$ select '00000000-0000-4000-a000-0000000009e8' $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;
create function pg_temp.m() returns date language sql as $$
  select (date_trunc('month', ((private.at_zurich(private.now()))::date + 400)::timestamp) + interval '1 month')::date $$;
create function pg_temp.exp_limits(i uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('min_rest_hours', h.min_rest_hours, 'max_consecutive_days', h.max_consecutive_days,
                            'weekly_target_hours', h.weekly_target_hours) from public.institutions h where h.id = i $exp$;
create function pg_temp.exp_staff(s uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('pensum_pct', p.pensum_pct, 'shift_model', p.shift_model)
  from public.institution_staff p where p.id = s $exp$;
create function pg_temp.exp_class(t uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('shift_class', x.shift_class) from public.institution_shift_types x where x.id = t $exp$;

create temp table ids (k text primary key, v uuid);
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;

-- Seed through the home lead's own commands (station, shift types, persons, planning settings).
insert into ids select 'st', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'P57014 Station')) ->> 'station_id')::uuid;
insert into ids select k, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), c, 'P57014 ' || k, s, e)) ->> 'shift_type_id')::uuid
  from (values ('f', 'P5F', '07:00', '15:30'), ('s', 'P5S', '14:00', '22:30'), ('n', 'P5N', '21:00', '07:00')) v(k, c, s, e);
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_class(%L, %L, %L::jsonb)',
  pg_temp.id(k), cls, pg_temp.exp_class(pg_temp.id(k))))
  from (values ('f', 'early'), ('s', 'late'), ('n', 'night')) v(k, cls);
insert into ids select 'p' || i, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'P57014 Person ' || lpad(i::text, 2, '0'), 'fage_efz')) ->> 'staff_id')::uuid
  from generate_series(1, 20) i;
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_planning_limits(%L, 11, 6, 42, %L::jsonb)',
  pg_temp.inst(), pg_temp.exp_limits(pg_temp.inst())));
-- Person 3: no Pensum (hours_unknown). Person 4: «nur Früh» (shift_model on late and night). All others 80 %.
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_planning(%L, %s, %L, %L::jsonb)',
  pg_temp.id('p' || i), case when i = 3 then 'null' else '80' end, case when i = 4 then 'early_only' else 'any' end,
  pg_temp.exp_staff(pg_temp.id('p' || i))))
  from generate_series(1, 20) i;
-- Person 5: a monthly target for month M (month_target_full instead of pensum_full).
insert into public.institution_monthly_targets (institution_id, staff_id, period_month, target_minutes)
  values (pg_temp.inst(), pg_temp.id('p5'), pg_temp.m(), 3000);
-- Assignments (owner insert; the commands' blocks are not the subject here): 42 days from M. Persons 1-2 work every
-- day (consecutive); the others five days of seven, offset by person. Shift type rotates weekly F -> S -> N, so a
-- night before an early day gives `rest`.
insert into public.institution_assignments (institution_id, station_id, shift_type_id, work_date, staff_id)
select pg_temp.inst(), pg_temp.id('st'),
       pg_temp.id((array['f', 's', 'n'])[1 + ((d / 7 + i) % 3)]),
       pg_temp.m() + d, pg_temp.id('p' || i)
from generate_series(1, 20) i cross join generate_series(0, 41) d
where i <= 2 or (d + i) % 7 not in (5, 6);

create temp table n_assign as
  select count(*)::int as n from public.institution_assignments a
  join public.institution_staff p on p.id = a.staff_id
  where a.institution_id = pg_temp.inst() and a.work_date between pg_temp.m() and pg_temp.m() + 41;

-- Call counts of the rule reading inside the current transaction.
create function pg_temp.rb_calls() returns bigint language sql as $$
  select coalesce(sum(s.calls), 0)::bigint from pg_stat_xact_user_functions s
  where s.schemaname = 'private' and s.funcname = 'institution_rule_breaches' $$;

select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

create temp table run (calls_before bigint, calls_after bigint, ms numeric, plan jsonb);
do $$
declare c0 bigint; t0 timestamptz; r jsonb;
begin
  c0 := pg_temp.rb_calls();
  t0 := clock_timestamp();
  r := pg_temp.cmd(pg_temp.lead(), format('select public.institution_plan(%L, %L, %L)', pg_temp.inst(), pg_temp.m(), pg_temp.m() + 41));
  insert into run values (c0, pg_temp.rb_calls(), round(extract(epoch from clock_timestamp() - t0)::numeric * 1000, 1), r);
end $$;

select ok((select n from n_assign) >= 500, format('fixture: at least 500 stored assignments in the 42-day window (has %s)', (select n from n_assign)));
select is((select plan ->> 'result' from run), 'ok', 'the home lead reads the 42-day plan');

create temp table got as
  select (a ->> 'assignment_id')::uuid as assignment_id, a -> 'rules' as rules
  from run, jsonb_array_elements(run.plan -> 'cells') c, jsonb_array_elements(c -> 'assigned') a;

select is((select count(*)::int from got where assignment_id in (
             select id from public.institution_assignments where institution_id = pg_temp.inst()
               and work_date between pg_temp.m() and pg_temp.m() + 41)),
          (select n from n_assign), 'the plan returns every stored assignment of the window once');

-- (2) Equality guard (green now, must stay green after the set-based rewrite).
select is((select count(*)::int from got g join public.institution_assignments a on a.id = g.assignment_id
           where g.rules is distinct from to_jsonb(private.institution_rule_breaches(a.staff_id, a.shift_type_id, a.work_date, a.id)))
          , 0, 'every assignment''s plan rules equal institution_rule_breaches row for row, code order included');
select is((select array_agg(code order by code) from unnest(array['consecutive', 'hours_unknown', 'month_target_full',
             'pensum_full', 'rest', 'shift_model']) code
           where not exists (select 1 from got where got.rules ? code)),
          null::text[], 'every rule code occurs at least once in this fixture (the equality is not vacuous)');

select diag(format('one institution_plan read: %s assignments, %s institution_rule_breaches calls, %s ms (diagnostic only)',
  (select n from n_assign), (select calls_after - calls_before from run), (select ms from run)));

-- (3) RED today: per-assignment rule reading inside the plan read (ADR-243 (2) target: 0).
select is((select calls_after - calls_before from run), 0::bigint,
          'one plan read computes the rule codes set-based: no institution_rule_breaches call per assignment (ADR-243 (2))');

-- (4) Kept guards.
select ok((select p.prosecdef and p.proconfig @> array['search_path=""']
           from pg_proc p where p.oid = 'public.institution_plan(uuid, date, date)'::regprocedure),
          'institution_plan stays security definer with an empty search_path');
select ok(has_function_privilege('authenticated', 'public.institution_plan(uuid, date, date)', 'execute')
          and not has_function_privilege('anon', 'public.institution_plan(uuid, date, date)', 'execute')
          and pg_get_functiondef('public.institution_plan(uuid, date, date)'::regprocedure) like '%private.is_institution_member(p_institution_id)%',
          'execute for authenticated only (not anon) and the LEAVE1 access check stays in the body');

select * from finish();
rollback;
