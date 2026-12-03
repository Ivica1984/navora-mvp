-- STG-DB-57014 (brief STG-DB-57014 criteria 1-4 and 10; ADR-243 (2) with addendum 2026-12-03): the plan read computes
-- the rule codes of all its assignments in one set-based reading, with exactly the answer of the per-shift reading it
-- replaces. Replaces the red probe #2144 (pgTAP 205 there, test 7 «want: 0»), which is not merged.
--
-- Deterministic: call counts from pg_stat_xact_user_functions (track_functions = all, asserted first), no wall clock
-- asserted (wall time only as diag()). Synthetic data only; everything is rolled back.
--
-- Reference: pg_temp.ref_rule_breaches is a FROZEN copy of private.institution_rule_breaches as it was before this
-- package (migration 20261021000203 state, plpgsql, one shift per call; pattern of pgTAP 180 (4)). Every equality below
-- compares the new reading with it, code order included.
--
-- Fixture (one simulated home, seed lead …9e8 of home …4c1 as pgTAP 187): two stations; shift types early, late,
-- night, a split shift and one without class; 24 persons with different Pensum, shift models, a person without Pensum,
-- monthly targets in two months, an inactive person, absences, two shifts on one day, persons working on both stations,
-- max_consecutive_days 4; assignments from 12 days before to 60 days after the read window (rest +-3 days, days in a
-- row beyond the window, whole ISO week and calendar month of every work date, the March DST change).
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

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

-- The frozen reference (private.institution_rule_breaches before STG-DB-57014, body unchanged).
create function pg_temp.ref_rule_breaches(p_staff_id uuid, p_shift_type_id uuid, p_work_date date, p_self uuid)
 returns text[] language plpgsql stable set search_path to '' as $function$
declare
  p public.institution_staff;
  t public.institution_shift_types;
  h public.institutions;
  span tstzrange;
  breaches text[] := '{}';
  run int := 1;
  d date;
  week_start date;
  month_start date;
  target integer;
  used numeric;
begin
  select * into p from public.institution_staff where id = p_staff_id;
  select * into t from public.institution_shift_types where id = p_shift_type_id;
  if p.id is null or t.id is null or p_work_date is null then
    return breaches;
  end if;
  select * into h from public.institutions where id = p.institution_id;
  if p.shift_model <> 'any' and not coalesce(
       (p.shift_model = 'early_only' and t.shift_class = 'early')
    or (p.shift_model = 'late_only' and t.shift_class = 'late')
    or (p.shift_model = 'night_only' and t.shift_class = 'night')
    or (p.shift_model = 'no_night' and t.shift_class in ('early', 'late', 'split')), false) then
    breaches := breaches || 'shift_model'::text;
  end if;
  span := private.institution_shift_span(p_work_date, t.starts_at, t.ends_at);
  if exists (select 1 from public.institution_assignments a
             join public.institution_shift_types o on o.id = a.shift_type_id
             cross join lateral (select private.institution_shift_span(a.work_date, o.starts_at, o.ends_at) as s) x
             where a.staff_id = p.id and a.id is distinct from p_self
               and a.work_date between p_work_date - 3 and p_work_date + 3
               and not (x.s && span)
               and greatest(lower(span) - upper(x.s), lower(x.s) - upper(span)) < make_interval(hours => h.min_rest_hours)) then
    breaches := breaches || 'rest'::text;
  end if;
  d := p_work_date - 1;
  while run <= h.max_consecutive_days and exists (select 1 from public.institution_assignments a
        where a.staff_id = p.id and a.id is distinct from p_self and a.work_date = d) loop
    run := run + 1;
    d := d - 1;
  end loop;
  d := p_work_date + 1;
  while run <= h.max_consecutive_days and exists (select 1 from public.institution_assignments a
        where a.staff_id = p.id and a.id is distinct from p_self and a.work_date = d) loop
    run := run + 1;
    d := d + 1;
  end loop;
  if run > h.max_consecutive_days then
    breaches := breaches || 'consecutive'::text;
  end if;
  month_start := date_trunc('month', p_work_date::timestamp)::date;
  select mt.target_minutes into target from public.institution_monthly_targets mt
    where mt.staff_id = p.id and mt.period_month = month_start;
  if target is not null then
    select coalesce(sum(private.institution_shift_minutes(a.work_date, o.starts_at, o.ends_at, o.block1_ends_at,
                                                          o.block2_starts_at)), 0) into used
      from public.institution_assignments a
      join public.institution_shift_types o on o.id = a.shift_type_id
      where a.staff_id = p.id and a.id is distinct from p_self
        and a.work_date >= month_start and a.work_date < (month_start + interval '1 month')::date;
    if used + private.institution_shift_minutes(p_work_date, t.starts_at, t.ends_at, t.block1_ends_at, t.block2_starts_at)
       > target then
      breaches := breaches || 'month_target_full'::text;
    end if;
    return breaches;
  end if;
  if p.pensum_pct is not null and h.weekly_target_hours is not null then
    week_start := p_work_date - (extract(isodow from p_work_date)::int - 1);
    select coalesce(sum(private.institution_shift_minutes(a.work_date, o.starts_at, o.ends_at, o.block1_ends_at,
                                                          o.block2_starts_at)), 0) into used
      from public.institution_assignments a
      join public.institution_shift_types o on o.id = a.shift_type_id
      where a.staff_id = p.id and a.id is distinct from p_self
        and a.work_date >= week_start and a.work_date < week_start + 7;
    if used + private.institution_shift_minutes(p_work_date, t.starts_at, t.ends_at, t.block1_ends_at, t.block2_starts_at)
       > floor(p.pensum_pct * round(h.weekly_target_hours * 60) / 100) then
      breaches := breaches || 'pensum_full'::text;
    end if;
  else
    breaches := breaches || 'hours_unknown'::text;
  end if;
  return breaches;
end $function$;

create temp table ids (k text primary key, v uuid);
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;

-- Seed through the home lead's own commands (stations, shift types, persons, planning settings).
insert into ids select k, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), n)) ->> 'station_id')::uuid
  from (values ('st', 'S57014 Station A'), ('st2', 'S57014 Station B')) v(k, n);
insert into ids select k, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), c, 'S57014 ' || k, s, e)) ->> 'shift_type_id')::uuid
  from (values ('f', 'S6F', '07:00', '15:30'), ('s', 'S6S', '14:00', '22:30'), ('n', 'S6N', '21:00', '07:00'),
               ('x', 'S6X', '10:00', '14:00')) v(k, c, s, e);
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_class(%L, %L, %L::jsonb)',
  pg_temp.id(k), cls, pg_temp.exp_class(pg_temp.id(k))))
  from (values ('f', 'early'), ('s', 'late'), ('n', 'night')) v(k, cls);
insert into ids select 'g', (pg_temp.cmd(pg_temp.lead(), format(
  'select public.institution_set_split_shift_type(%L, %L, %L, %L, %L, %L, %L)',
  pg_temp.inst(), 'S6G', 'S57014 geteilt', '07:00', '11:00', '16:00', '20:00')) ->> 'shift_type_id')::uuid;
insert into ids select 'p' || i, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, %L)',
  pg_temp.inst(), 'S57014 Person ' || lpad(i::text, 2, '0'), 'fage_efz',
  pg_temp.id(case when i > 18 then 'st2' else 'st' end))) ->> 'staff_id')::uuid
  from generate_series(1, 24) i;
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_planning_limits(%L, 11, 4, 42, %L::jsonb)',
  pg_temp.inst(), pg_temp.exp_limits(pg_temp.inst())));
-- Pensum: person 3 none (hours_unknown); 9 and 15 at 40 % (pensum_full early in a week); others 80-100 %.
-- Shift model: 4 «nur Früh», 7 «keine Nacht» (split fits), 8 «nur Nacht», 12 «nur Spät»; others any.
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_planning(%L, %s, %L, %L::jsonb)',
  pg_temp.id('p' || i),
  case when i = 3 then 'null' when i in (9, 15) then '40' when i % 2 = 0 then '80' else '100' end,
  case i when 4 then 'early_only' when 7 then 'no_night' when 8 then 'night_only' when 12 then 'late_only' else 'any' end,
  pg_temp.exp_staff(pg_temp.id('p' || i))))
  from generate_series(1, 24) i;
-- Monthly targets: person 5 in month M (low: month_target_full), person 6 in month M+1 (high: no code, and it replaces
-- pensum_full there), person 3 in month M (a target replaces hours_unknown in that month only).
insert into public.institution_monthly_targets (institution_id, staff_id, period_month, target_minutes)
  values (pg_temp.inst(), pg_temp.id('p5'), pg_temp.m(), 3000),
         (pg_temp.inst(), pg_temp.id('p6'), (pg_temp.m() + interval '1 month')::date, 30000),
         (pg_temp.inst(), pg_temp.id('p3'), pg_temp.m(), 9000);
-- Assignments (owner insert; the commands' blocks are not the subject here): from M-12 to M+60. Persons 1-2 every day;
-- the others five of seven days, offset by person. The type rotates weekly F -> S -> N -> G (night before early gives
-- `rest`); every 11th day of a person is the unclassified type X. Persons 19-24 (home station B) work on station B,
-- persons 13-14 on station B on odd days (shifts on both stations count to the same person).
insert into public.institution_assignments (institution_id, station_id, shift_type_id, work_date, staff_id)
select pg_temp.inst(),
       pg_temp.id(case when i > 18 or (i in (13, 14) and d % 2 = 1) then 'st2' else 'st' end),
       pg_temp.id(case when (d + i) % 11 = 0 then 'x' else (array['f', 's', 'n', 'g'])[1 + (((d + 12) / 7 + i) % 4)] end),
       pg_temp.m() + d, pg_temp.id('p' || i)
from generate_series(1, 24) i cross join generate_series(-12, 60) d
where i <= 2 or (d + i) % 7 not in (5, 6);
-- Two shifts on one day: person 10 also works X on days she works F or S (no overlap needed for the rule reading).
insert into public.institution_assignments (institution_id, station_id, shift_type_id, work_date, staff_id)
select a.institution_id, a.station_id, pg_temp.id('x'), a.work_date, a.staff_id
from public.institution_assignments a
where a.staff_id = pg_temp.id('p10') and a.shift_type_id in (pg_temp.id('f'), pg_temp.id('s'))
on conflict do nothing;
-- Inactive person 11; absences of persons 2 and 16 inside the window.
update public.institution_staff set active = false where id = pg_temp.id('p11');
insert into public.institution_absences (institution_id, staff_id, starts_on, ends_on)
  values (pg_temp.inst(), pg_temp.id('p2'), pg_temp.m() + 10, pg_temp.m() + 14),
         (pg_temp.inst(), pg_temp.id('p16'), pg_temp.m() + 20, pg_temp.m() + 20);

create temp table n_assign as
  select count(*)::int as n from public.institution_assignments a
  where a.institution_id = pg_temp.inst() and a.work_date between pg_temp.m() and pg_temp.m() + 41
    and a.station_id in (pg_temp.id('st'), pg_temp.id('st2'));

create function pg_temp.calls(fn text) returns bigint language sql as $$
  select coalesce(sum(s.calls), 0)::bigint from pg_stat_xact_user_functions s
  where s.schemaname = 'private' and s.funcname = fn $$;

-- 1
select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

create temp table run (rb bigint, rbs bigint, ms numeric, plan jsonb);
do $$
declare c0 bigint; s0 bigint; t0 timestamptz; r jsonb;
begin
  c0 := pg_temp.calls('institution_rule_breaches');
  s0 := pg_temp.calls('institution_rule_breaches_set');
  t0 := clock_timestamp();
  r := pg_temp.cmd(pg_temp.lead(), format('select public.institution_plan(%L, %L, %L)', pg_temp.inst(), pg_temp.m(), pg_temp.m() + 41));
  insert into run values (pg_temp.calls('institution_rule_breaches') - c0, pg_temp.calls('institution_rule_breaches_set') - s0,
                          round(extract(epoch from clock_timestamp() - t0)::numeric * 1000, 1), r);
end $$;

-- 2, 3
select ok((select n from n_assign) >= 600, format('fixture: at least 600 stored assignments in the 42-day window (has %s)', (select n from n_assign)));
select is((select plan ->> 'result' from run), 'ok', 'the home lead reads the 42-day plan of both stations');

create temp table got as
  select (a ->> 'assignment_id')::uuid as assignment_id, a -> 'rules' as rules
  from run, jsonb_array_elements(run.plan -> 'cells') c, jsonb_array_elements(c -> 'assigned') a;

-- 4
select is((select count(*)::int from got where assignment_id in (
             select id from public.institution_assignments where institution_id = pg_temp.inst()
               and work_date between pg_temp.m() and pg_temp.m() + 41)),
          (select n from n_assign), 'the plan returns every stored assignment of the window once');

-- 5 (criteria 2 and 3): equality with the frozen reading, code order included; a missing key would be JSON null and
-- count as a difference, so no assignment loses or gains a code.
select is((select count(*)::int from got g join public.institution_assignments a on a.id = g.assignment_id
           where g.rules is distinct from to_jsonb(pg_temp.ref_rule_breaches(a.staff_id, a.shift_type_id, a.work_date, a.id))),
          0, 'every assignment''s plan rules equal the frozen per-shift reading, code order included (none lost, none added)');
-- 6
select is((select array_agg(code order by code) from unnest(array['consecutive', 'hours_unknown', 'month_target_full',
             'pensum_full', 'rest', 'shift_model']) code
           where not exists (select 1 from got where got.rules ? code)),
          null::text[], 'every rule code occurs in the plan of this fixture (the equality is not vacuous)');
-- 7
select ok(not exists (select 1 from got where (got.rules ? 'month_target_full')::int + (got.rules ? 'pensum_full')::int
                                              + (got.rules ? 'hours_unknown')::int > 1),
          'never two of month_target_full, pensum_full, hours_unknown on one shift');

-- 8, 9 (criterion 1): one plan read, no per-assignment call, one set-based reading.
select diag(format('one institution_plan read: %s assignments, %s ms (diagnostic only, not asserted)',
  (select n from n_assign), (select ms from run)));
select is((select rb from run), 0::bigint,
          'one plan read makes no private.institution_rule_breaches call (ADR-243 (2); probe #2144 had one per assignment)');
select is((select rbs from run), 1::bigint, 'one plan read makes exactly one set-based rule reading');

-- 10 (hand assignment, ADR-232): for every person x shift type x day from M-3 to M+44 (stored or not, p_self NULL as
-- institution_assign_staff calls it), the set reading equals the frozen reading. One call for the whole grid.
create temp table grid as
  select row_number() over (order by p.id, t.id, g.d) as k, p.id as staff_id, t.id as shift_type_id, g.d::date as work_date
  from public.institution_staff p
  cross join public.institution_shift_types t
  cross join generate_series(pg_temp.m() - 3, pg_temp.m() + 44, interval '1 day') g(d)
  where p.institution_id = pg_temp.inst() and t.institution_id = pg_temp.inst()
    and p.display_name like 'S57014%' and t.code like 'S6%';
select is((select count(*)::int
           from (select array_agg(staff_id order by k) s, array_agg(shift_type_id order by k) t, array_agg(work_date order by k) d,
                        array_agg(null::uuid order by k) n from grid) a,
                private.institution_rule_breaches_set(a.s, a.t, a.d, a.n) r
           join grid g on g.k = r.k
           where r.codes is distinct from pg_temp.ref_rule_breaches(g.staff_id, g.shift_type_id, g.work_date, null)),
          0, format('a candidate shift (not stored, p_self NULL) gets the frozen answer for each of %s person x type x day cells',
                    (select count(*) from grid)));
-- 11: the stored shift read as if moved one day later (p_self on another date than the work date) and to another type.
select is((select count(*)::int
           from (select array_agg(a.id order by a.id) i, array_agg(a.staff_id order by a.id) s,
                        array_agg(case when a.shift_type_id = pg_temp.id('n') then pg_temp.id('f') else pg_temp.id('n') end order by a.id) t,
                        array_agg(a.work_date + 1 order by a.id) d
                 from public.institution_assignments a
                 where a.institution_id = pg_temp.inst() and a.station_id in (pg_temp.id('st'), pg_temp.id('st2'))) x,
                private.institution_rule_breaches_set(x.s, x.t, x.d, x.i) r
           where r.codes is distinct from pg_temp.ref_rule_breaches(x.s[r.k], x.t[r.k], x.d[r.k], x.i[r.k])),
          0, 'a stored shift read on another day and type (p_self not on the work date) gets the frozen answer');
-- 12: the one-row wrapper keeps its signature and answer (sample of 300 grid cells, NULL and unknown inputs).
select is((select count(*)::int from grid g
           where g.k % 13 = 0
             and private.institution_rule_breaches(g.staff_id, g.shift_type_id, g.work_date, null)
                 is distinct from pg_temp.ref_rule_breaches(g.staff_id, g.shift_type_id, g.work_date, null))
          + (select count(*)::int from (values (null::uuid, pg_temp.id('f'), pg_temp.m()),
                                                (pg_temp.id('p1'), null::uuid, pg_temp.m()),
                                                (pg_temp.id('p1'), pg_temp.id('f'), null::date),
                                                (gen_random_uuid(), pg_temp.id('f'), pg_temp.m())) v(s, t, d)
             where private.institution_rule_breaches(v.s, v.t, v.d, null) is distinct from '{}'::text[]),
          0, 'private.institution_rule_breaches (one-row wrapper) answers as before, ''{}'' for an unknown person, type or date');

-- 13 (criterion 4, negative): a user who is no member of the home reads nothing; the 42-day limit stays.
select is(pg_temp.cmd('00000000-0000-4000-a000-00000000ffff',
            format('select public.institution_plan(%L, %L, %L)', pg_temp.inst(), pg_temp.m(), pg_temp.m() + 6)) ->> 'result',
          'rejected', 'a user who is no member of the home is rejected (LEAVE1 access check)');
select is(pg_temp.cmd(pg_temp.lead(),
            format('select public.institution_plan(%L, %L, %L)', pg_temp.inst(), pg_temp.m(), pg_temp.m() + 42)) -> 'problems',
          '["range_not_valid"]'::jsonb, 'a 43-day range stays refused');

-- 15-17 (criterion 4): kept guards, read from the catalogue.
select ok((select p.prosecdef and p.provolatile = 's' and p.proconfig @> array['search_path=""', 'jit=off']
           from pg_proc p where p.oid = 'public.institution_plan(uuid, date, date)'::regprocedure)
          and has_function_privilege('authenticated', 'public.institution_plan(uuid, date, date)', 'execute')
          and has_function_privilege('service_role', 'public.institution_plan(uuid, date, date)', 'execute')
          and not has_function_privilege('anon', 'public.institution_plan(uuid, date, date)', 'execute')
          and pg_get_functiondef('public.institution_plan(uuid, date, date)'::regprocedure) like '%private.is_institution_member(p_institution_id)%'
          and pg_get_functiondef('public.institution_plan(uuid, date, date)'::regprocedure) like '%p_to - p_from > 41%',
          'institution_plan: security definer, STABLE, empty search_path, jit off, execute for authenticated and service_role only, LEAVE1 check and 42-day limit in the body');
select ok((select bool_and(not p.prosecdef and p.provolatile = 's' and p.proconfig @> array['search_path=""'])
           from pg_proc p where p.oid in ('private.institution_rule_breaches(uuid, uuid, date, uuid)'::regprocedure,
                                          'private.institution_rule_breaches_set(uuid[], uuid[], date[], uuid[])'::regprocedure)),
          'both rule readings are STABLE, not security definer, with an empty search_path');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) r(role),
                                    unnest(array['private.institution_rule_breaches(uuid, uuid, date, uuid)',
                                                 'private.institution_rule_breaches_set(uuid[], uuid[], date[], uuid[])']) f(fn)
                      where has_function_privilege(r.role, f.fn, 'execute')),
          'no app role may execute either rule reading directly');

select * from finish();
rollback;
