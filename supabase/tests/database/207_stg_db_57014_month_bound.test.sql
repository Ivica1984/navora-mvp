-- STG-DB-57014 criterion 5 (brief STG-DB-57014; ADR-243 (2)): cost bound of one plan read on a seeded ward month of
-- 900 assignments (36 persons, 25 of 30 days; the size `eng` estimated for a real ward month, STG-DB-57014_MEASUREMENT §2 H2).
--
-- What is asserted, and what is only measured:
--   * deterministic: the month read makes 0 per-assignment rule calls and exactly 1 set-based reading (call counters,
--     pg_stat_xact_user_functions; track_functions = all is set by the db job), and returns every assignment once;
--   * the bound (ESTIMATE, set by `eng` from CI measurements, never loosened to pass): the median of three month reads
--     stays at or below pg_temp.bound_ms(). The session runs with `jit = on` on purpose (worst case): the function
--     itself carries `SET jit TO 'off'` (asserted from the catalogue), so the read costs the same as on
--     `navora-staging` (read-only check 2026-12-03: jit off, pg_jit_available() false) on any server. Local
--     measurement without that guard: 1.8 s median with JIT, 0.4 s without;
--   * diagnostic only (not asserted): the same month read the way the plan read before this package (one frozen
--     per-shift reading per assignment, pattern of pgTAP 206), to show the change in cost on the same runner.
-- The 8 s statement timeout of `authenticated` is not touched (criterion 5).
-- Synthetic data only; everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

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

-- The frozen reference: private.institution_rule_breaches before STG-DB-57014 (body as in pgTAP 206).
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

-- ESTIMATE (criterion 5), from CI measurements; see the PR and docs/engineering/STG-DB-57014_MEASUREMENT.md §6.
create function pg_temp.bound_ms() returns numeric language sql as $$ select 3000::numeric $$;

create temp table ids (k text primary key, v uuid);
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;

-- One station, three classified shift types and one split shift, 36 persons with mixed Pensum and models, a month target
-- for seven of them; every person works 25 of the 30 days read (one day off in six, offset by person) -> 900 assignments.
insert into ids select 'st', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'S57014B Station')) ->> 'station_id')::uuid;
insert into ids select k, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), c, 'S57014B ' || k, s, e)) ->> 'shift_type_id')::uuid
  from (values ('f', 'S7F', '07:00', '15:30'), ('s', 'S7S', '14:00', '22:30'), ('n', 'S7N', '21:00', '07:00')) v(k, c, s, e);
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_class(%L, %L, %L::jsonb)',
  pg_temp.id(k), cls, pg_temp.exp_class(pg_temp.id(k))))
  from (values ('f', 'early'), ('s', 'late'), ('n', 'night')) v(k, cls);
insert into ids select 'g', (pg_temp.cmd(pg_temp.lead(), format(
  'select public.institution_set_split_shift_type(%L, %L, %L, %L, %L, %L, %L)',
  pg_temp.inst(), 'S7G', 'S57014B geteilt', '07:00', '11:00', '16:00', '20:00')) ->> 'shift_type_id')::uuid;
insert into ids select 'p' || i, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, %L)',
  pg_temp.inst(), 'S57014B Person ' || lpad(i::text, 2, '0'), 'fage_efz', pg_temp.id('st'))) ->> 'staff_id')::uuid
  from generate_series(1, 36) i;
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_planning_limits(%L, 11, 5, 42, %L::jsonb)',
  pg_temp.inst(), pg_temp.exp_limits(pg_temp.inst())));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_planning(%L, %s, %L, %L::jsonb)',
  pg_temp.id('p' || i),
  case when i % 10 = 0 then 'null' when i % 3 = 0 then '60' when i % 2 = 0 then '80' else '100' end,
  case i % 7 when 1 then 'early_only' when 2 then 'no_night' else 'any' end,
  pg_temp.exp_staff(pg_temp.id('p' || i))))
  from generate_series(1, 36) i;
insert into public.institution_monthly_targets (institution_id, staff_id, period_month, target_minutes)
  select pg_temp.inst(), pg_temp.id('p' || i), pg_temp.m(), case when i % 2 = 0 then 6000 else 12000 end
  from generate_series(5, 35, 5) i;
insert into public.institution_assignments (institution_id, station_id, shift_type_id, work_date, staff_id)
select pg_temp.inst(), pg_temp.id('st'),
       pg_temp.id((array['f', 's', 'n', 'g'])[1 + ((d / 7 + i) % 4)]), pg_temp.m() + d, pg_temp.id('p' || i)
from generate_series(1, 36) i cross join generate_series(0, 29) d
where (d + i) % 6 <> 0;

create temp table month_ids as
  select a.id, a.staff_id, a.shift_type_id, a.work_date from public.institution_assignments a
  where a.institution_id = pg_temp.inst() and a.station_id = pg_temp.id('st')
    and a.work_date between pg_temp.m() and pg_temp.m() + 29;

create function pg_temp.calls(fn text) returns bigint language sql as $$
  select coalesce(sum(s.calls), 0)::bigint from pg_stat_xact_user_functions s
  where s.schemaname = 'private' and s.funcname = fn $$;

-- Worst case for the read: JIT on in the session (a no-op where the server has no JIT; then the bound still holds).
set local jit = on;

-- Three month reads (30 days from the first of month M, one call each), timed one by one.
create temp table run (i int, rb bigint, rbs bigint, ms numeric, plan jsonb);
do $$
declare c0 bigint; s0 bigint; t0 timestamptz; r jsonb;
begin
  for k in 1..3 loop
    c0 := pg_temp.calls('institution_rule_breaches');
    s0 := pg_temp.calls('institution_rule_breaches_set');
    t0 := clock_timestamp();
    r := pg_temp.cmd(pg_temp.lead(), format('select public.institution_plan(%L, %L, %L)',
                                            pg_temp.inst(), pg_temp.m(), pg_temp.m() + 29));
    insert into run values (k, pg_temp.calls('institution_rule_breaches') - c0,
                            pg_temp.calls('institution_rule_breaches_set') - s0,
                            round(extract(epoch from clock_timestamp() - t0)::numeric * 1000, 1), r);
  end loop;
end $$;

-- Diagnostic only: the per-shift reading of the same 900 assignments (what the plan read paid before this package).
create temp table ref_run (ms numeric);
do $$
declare t0 timestamptz; n int;
begin
  t0 := clock_timestamp();
  -- The codes are used (summed), so every call really runs.
  select sum(coalesce(cardinality(pg_temp.ref_rule_breaches(x.staff_id, x.shift_type_id, x.work_date, x.id)), 0) + 1)::int
    into n from month_ids x;
  insert into ref_run values (round(extract(epoch from clock_timestamp() - t0)::numeric * 1000, 1));
end $$;

-- 1
select is((select count(*)::int from month_ids), 900, 'fixture: 900 assignments in the 30 days read, one station');
-- 2
select ok((select bool_and(plan ->> 'result' = 'ok') from run)
          and (select bool_and((select count(*) from jsonb_array_elements(r.plan -> 'cells') c,
                                       jsonb_array_elements(c -> 'assigned') a
                                where (a ->> 'assignment_id')::uuid in (select id from month_ids)) = 900) from run r),
          'each of the three month reads returns all 900 assignments');
-- 3, 4 (deterministic)
select is((select sum(rb) from run), 0::numeric, 'three month reads make no per-assignment rule call');
select is((select array_agg(rbs order by i) from run), array[1, 1, 1]::bigint[], 'each month read makes exactly one set-based rule reading');

select diag(format('900-assignment month, session jit on (function sets it off): plan reads %s ms (median %s ms); frozen per-shift reading of the same month %s ms; bound %s ms (estimate)',
  (select string_agg(ms::text, ' / ' order by i) from run),
  (select percentile_disc(0.5) within group (order by ms) from run),
  (select ms from ref_run), pg_temp.bound_ms()));
-- 5 (criterion 5, bound = ESTIMATE from CI measurements; never loosened to pass)
select cmp_ok((select percentile_disc(0.5) within group (order by ms) from run), '<=', pg_temp.bound_ms(),
              'median of three 900-assignment month reads stays within the bound, even with JIT on in the session');
-- 6 (the guard the bound relies on, from the catalogue)
select ok((select p.proconfig @> array['jit=off'] and p.proconfig @> array['search_path=""']
           from pg_proc p where p.oid = 'public.institution_plan(uuid, date, date)'::regprocedure),
          'institution_plan carries SET jit = off next to its empty search_path');

select * from finish();
rollback;
