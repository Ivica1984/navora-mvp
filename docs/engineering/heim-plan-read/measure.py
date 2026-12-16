#!/usr/bin/env python3
"""HEIM-PLAN-READ: what one public.institution_plan read costs, by part. LOCAL DATABASE ONLY (scripts/local-pg16-db.sh).

Leave-one-out: copies of the canonical function in which one part returns a constant; the difference to the full copy is
that part's cost. All copies, fixtures and reads live in one transaction that is rolled back. Synthetic data only.
  python3 docs/engineering/heim-plan-read/measure.py > out.txt
"""
import pathlib, re, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parents[3]
SRC = (ROOT / 'supabase/schema/functions/public.institution_plan.sql').read_text()
T207 = (ROOT / 'supabase/tests/database/207_stg_db_57014_month_bound.test.sql').read_text()
ROUNDS = 25

def once(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:60])
    return s.replace(a, b)

def part(s, key, nxt):  # '<key>', coalesce(...), up to the next key -> an empty list
    i = s.index(f"    '{key}', coalesce(")
    j = s.index(nxt, i) if nxt else s.index(';\nend $function$', i)
    return s[:i] + f"    '{key}', '[]'::jsonb" + (",\n" + s[j:] if nxt else ")" + s[j:])

no_rules = lambda s: once(s, 'if not v_staff_role then', 'if false then')
no_month = lambda s: part(s, 'month_targets', "    -- HD-3a wishes")
no_cells = lambda s: part(s, 'cells', None)
no_cover = lambda s: once(s, 'left join lateral private.order_client_state(g.order_id, private.now()) cs on g.order_id is not null',
                          "left join lateral (select null::text cover_state, null::text cover_detail, null::timestamptz latest_cover_at) cs on true")
fn = SRC[SRC.index('CREATE OR REPLACE'):SRC.index('revoke all on function')]
VAR = {'full': fn, 'no_rules': no_rules(fn), 'no_month_targets': no_month(fn), 'no_cover': no_cover(fn),
       'no_cells': no_cells(fn), 'base_only': no_cells(no_month(no_rules(fn)))}

# Trial (not a product change): span and minutes are worked out once per work date and shift type, not once per assignment.
RS = (ROOT / 'supabase/schema/functions/private.institution_rule_breaches_set.sql').read_text()
rs = RS[RS.index('CREATE OR REPLACE'):RS.index('revoke all on function')]
rs = once(rs, 'FUNCTION private.institution_rule_breaches_set(', 'FUNCTION private.hpr_rules_once(')
rs = once(rs, '  ), nbs as materialized (', '''  ), dt as materialized (
    select z.work_date, o.id as shift_type_id, private.institution_shift_span(z.work_date, o.starts_at, o.ends_at) as span,
           private.institution_shift_minutes(z.work_date, o.starts_at, o.ends_at, o.block1_ends_at, o.block2_starts_at) as mins
    from (select distinct a.work_date, a.shift_type_id from bounds b
          join public.institution_assignments a on a.work_date between b.lo and b.hi
          where a.staff_id in (select c.staff_id from c)) z
    join public.institution_shift_types o on o.id = z.shift_type_id
  ), nbs as materialized (''')
rs = once(rs, 'array_agg(private.institution_shift_span(a.work_date, o.starts_at, o.ends_at)) as spans', 'array_agg(o.span) as spans')
i = rs.index('           array_agg(private.institution_shift_minutes('); j = rs.index(' as mins\n    from bounds b', i)
rs = rs[:i] + '           array_agg(o.mins)' + rs[j:]
rs = once(rs, 'as mins\n    from bounds b\n    join public.institution_assignments a on a.work_date between b.lo and b.hi\n    join public.institution_shift_types o on o.id = a.shift_type_id',
          'as mins\n    from bounds b\n    join public.institution_assignments a on a.work_date between b.lo and b.hi\n    join dt o on o.shift_type_id = a.shift_type_id and o.work_date = a.work_date')
# the shown shifts themselves (c): the same, from the distinct pairs of the input
rs = once(rs, '  with c as materialized (', '''  with ct as materialized (
    select z.work_date, o.id as shift_type_id, private.institution_shift_span(z.work_date, o.starts_at, o.ends_at) as span,
           private.institution_shift_minutes(z.work_date, o.starts_at, o.ends_at, o.block1_ends_at, o.block2_starts_at) as minutes
    from (select distinct u.d as work_date, u.t as shift_type_id from unnest(p_dates, p_shift_types) u(d, t)) z
    join public.institution_shift_types o on o.id = z.shift_type_id
  ), c as materialized (''')
rs = once(rs, 'private.institution_shift_span(i.work_date, t.starts_at, t.ends_at) as span', 'ct.span')
rs = once(rs, 'private.institution_shift_minutes(i.work_date, t.starts_at, t.ends_at, t.block1_ends_at, t.block2_starts_at)\n             as minutes', 'ct.minutes')
rs = once(rs, '    left join public.institutions h on h.id = p.institution_id', '''    left join public.institutions h on h.id = p.institution_id
    left join ct on ct.work_date = i.work_date and ct.shift_type_id = i.shift_type_id''')
def month_once(s):
    i = s.index('(select coalesce(sum(private.institution_shift_minutes('); j = s.index(' as planned_minutes', i)
    s = s[:i] + 'coalesce(pm.mins, 0)::int' + s[j:]
    k = s.index('left join public.institution_monthly_targets mt on mt.staff_id = p.id')
    return s[:k] + '''left join (
          with dt as materialized (
            select z.work_date, o.id, private.institution_shift_minutes(z.work_date, o.starts_at, o.ends_at,
                                                                       o.block1_ends_at, o.block2_starts_at) as mins
            from (select distinct y.work_date, y.shift_type_id from public.institution_assignments y
                  join public.institution_staff q on q.id = y.staff_id
                  where q.institution_id = inst.id and y.work_date >= date_trunc('month', p_from::timestamp)::date
                    and y.work_date < (date_trunc('month', p_to::timestamp) + interval '1 month')::date) z
            join public.institution_shift_types o on o.id = z.shift_type_id)
          select a.staff_id, date_trunc('month', a.work_date::timestamp) as m, sum(dt.mins) as mins
          from public.institution_assignments a
          join dt on dt.work_date = a.work_date and dt.id = a.shift_type_id
          group by 1, 2) pm on pm.staff_id = p.id and pm.m = m.m
        ''' + s[k:]
VAR['trial_once'] = month_once(once(fn, 'private.institution_rule_breaches_set(', 'private.hpr_rules_once('))
ddl = rs + '\n' + ''.join(once(v, 'FUNCTION public.institution_plan(', f'FUNCTION public.hpr_{k}(') +
              f'\ngrant execute on function public.hpr_{k}(uuid, date, date) to authenticated;\n' for k, v in VAR.items())

fixture = T207[T207.index('create function pg_temp.act_as'):T207.index('-- The frozen reference')] + \
          T207[T207.index('create temp table ids'):T207.index('create temp table month_ids')]
I, L = "'00000000-0000-4000-a000-0000000004c1'::uuid", "'00000000-0000-4000-a000-0000000009e8'"
timing = f"""
create temp table same (scenario text, ok boolean);
create temp table t (scenario text, variant text, ms numeric, bytes int);
create function pg_temp.bench(sc text, a date, b date) returns void language plpgsql as $$
declare v text; t0 timestamptz; r jsonb; begin
  for k in 0..{ROUNDS} loop
    foreach v in array array[{','.join("'%s'" % k for k in VAR)}] loop
      perform pg_temp.act_as({L});
      execute 'set local role authenticated';
      t0 := clock_timestamp();
      execute format('select public.hpr_%s($1, $2, $3)', v) into r using {I}, a, b;
      if k > 0 then insert into pg_temp.t values (sc, v, extract(epoch from clock_timestamp() - t0) * 1000, octet_length(r::text)); end if;
      execute 'reset role';
      perform pg_temp.as_owner();
      if r ->> 'result' <> 'ok' then raise exception 'plan not ok: %', r; end if;
    end loop;
  end loop;
  perform pg_temp.act_as({L});
  execute format('insert into pg_temp.same select %L, public.hpr_full($1, $2, $3) = public.hpr_trial_once($1, $2, $3)', sc) using {I}, a, b;
  perform pg_temp.as_owner();
end $$;
grant all on t to authenticated;
"""
week = "date '2026-12-21'"
sql = f"""\\set ON_ERROR_STOP 1
\\o /dev/null
begin;
{ddl}
{fixture.split('create temp table ids')[0]}
{timing}
-- Scenario 1: the example home the smoke uses (institution_load_example), six weeks of example shifts.
select pg_temp.cmd({L}, format('select public.institution_load_example(%L, %L)', {I}, {week} + 7 * w)) from generate_series(0, 5) w;
\\o
select 'example home' s, (select count(*) from public.institution_staff where institution_id = {I}) staff,
  (select count(*) from public.institution_stations where institution_id = {I}) stations,
  (select count(*) from public.institution_assignments where institution_id = {I}) assignments;
\\o /dev/null
analyze public.institution_assignments; analyze public.institution_staff;
select pg_temp.bench('1 example home, week', {week}, {week} + 6);
select pg_temp.bench('2 example home, 14 days', {week}, {week} + 13);
select pg_temp.bench('3 example home, month', date '2027-01-01', date '2027-01-31');
-- Scenario 2: plus one ward of 36 persons with 900 shifts in 30 days (fixture of pgTAP 207).
create temp table ids{fixture.split('create temp table ids')[1]}
analyze public.institution_assignments; analyze public.institution_staff;
select pg_temp.bench('4 ward of 36, week', pg_temp.m(), pg_temp.m() + 6);
select pg_temp.bench('5 ward of 36, 14 days', pg_temp.m(), pg_temp.m() + 13);
select pg_temp.bench('6 ward of 36, month', pg_temp.m(), pg_temp.m() + 29);
\\o
select scenario, variant, round(percentile_cont(0.5) within group (order by ms)::numeric, 1) median_ms,
       round(min(ms), 1) min_ms, round(max(ms), 1) max_ms, max(bytes) / 1024 kb from t group by 1, 2 order by 1, 3 desc;
select scenario, ok as trial_answer_identical from same order by 1;
select 'payload ' || k as part, octet_length(v::text) / 1024 kb from jsonb_each(
  (select pg_temp.cmd({L}, format('select public.hpr_full(%L, %L, %L)', {I}, pg_temp.m(), pg_temp.m() + 29)))) e(k, v) order by 2 desc limit 6;
rollback;
-- Scenario 7: 42 days with one sent external order per day, 4 of them taken (fixture of the D2 measurement).
\\o /dev/null
begin;
{ddl}
\\i docs/engineering/d2-measure/fixture.sql
\\i docs/engineering/d2-measure/fixture-plan.sql
set local track_functions = 'none';
{timing}
select pg_temp.bench('7 external orders, 42 days', date '2026-12-01', date '2027-01-11');
\\o
select scenario, variant, round(percentile_cont(0.5) within group (order by ms)::numeric, 1) median_ms,
       round(min(ms), 1) min_ms, round(max(ms), 1) max_ms, max(bytes) / 1024 kb from t group by 1, 2 order by 1, 3 desc;
select scenario, ok as trial_answer_identical from same;
rollback;
"""
r = subprocess.run(['psql', '-h', '/var/tmp/pgx', '-p', '54399', '-U', 'postgres', '-X', '-q', 'nav'], input=sql, text=True, capture_output=True, cwd=ROOT)
print(r.stdout); print(r.stderr[-3000:], file=sys.stderr); sys.exit(r.returncode)
