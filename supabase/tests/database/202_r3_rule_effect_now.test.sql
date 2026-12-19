-- HEIM-DP-R R3 (UXR-369; brief docs/agents/briefs/HEIM-DP-R.md R3; `uxa` input 2026-12-01 21:15): the texts after
-- saving or confirming a minimum staffing say «gilt ab sofort an jedem Tag, auch an schon geplanten Tagen; bereits
-- eingeteilte Dienste bleiben». This file proves that behaviour on the database, not only the strings (brief R3,
-- negative criterion: no text promises an effect the code does not have):
--   * a changed rule (lowered with confirmation, raised, confirmed from a note) is read by public.institution_plan at
--     once for every day shown, also for a day that is already planned (required, missing, status change);
--   * no assignment is added, moved or removed by any of these writes (the set of rows of the station is identical).
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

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
  return jsonb_build_object('sqlstate', sqlstate);
end $$;
create function pg_temp.lead() returns text language sql as $$ select '00000000-0000-4000-a000-0000000009e8' $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;
insert into ids select 'st', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'R3 Station')) ->> 'station_id')::uuid;
insert into ids select 'f', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'R3', 'R3 Frueh', '07:00', '15:30')) ->> 'shift_type_id')::uuid;
insert into ids select 'p' || n, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'R3 Person ' || n, 'fage_efz')) ->> 'staff_id')::uuid from generate_series(1, 3) n;
insert into ids values ('k1', gen_random_uuid());
insert into ids select 'n1', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'R3 Frueh drei Personen', pg_temp.id('st'), pg_temp.id('f'), pg_temp.id('k1'))) ->> 'note_id')::uuid;
select ok((select count(*) from ids where v is not null) = 7, 'fixtures: station, shift type, three persons, one draft note');

create function pg_temp.rule(p_total int) returns jsonb language sql as $$
  select jsonb_build_object('required_total', p_total, 'required_grade', null, 'required_grade_count', 0)
$$;
create function pg_temp.form(p_total int, p_flag boolean, p_expected jsonb) returns jsonb language sql as $$
  select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, %s, null, 0, %L, %L::jsonb)',
    pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'), p_total, p_flag, p_expected))
$$;
create function pg_temp.assign(p text, d date) returns jsonb language sql as $$
  select pg_temp.cmd(pg_temp.lead(), format('select public.institution_assign_staff(%L, %L, %L, %L, %L, %L::text[])',
    pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'), d, pg_temp.id(p), '{hours_unknown}'))
$$;
-- What the plan shows for one day: required, missing, status and how many persons are assigned.
create function pg_temp.day(d date) returns text language sql as $$
  select concat_ws('|', c ->> 'required_total', c ->> 'missing', c ->> 'status', jsonb_array_length(c -> 'assigned'))
  from jsonb_array_elements(pg_temp.cmd(pg_temp.lead(), format('select public.institution_plan(%L, %L, %L)',
    pg_temp.inst(), d, d)) -> 'cells') c
  where c ->> 'station_id' = pg_temp.id('st')::text and c ->> 'shift_type_id' = pg_temp.id('f')::text
$$;
-- Every assignment of the station, as a stable text (person, day, shift); compared before and after each write.
create function pg_temp.rows() returns text language sql as $$
  select coalesce(string_agg(concat_ws('/', staff_id, work_date, shift_type_id), ',' order by staff_id, work_date), '')
  from public.institution_assignments where station_id = pg_temp.id('st')
$$;

-- 1. An already planned day under a rule of 3 ----------------------------------------------------------------------------
select is(pg_temp.form(3, null, null) ->> 'result', 'ok', 'the cell needs 3 persons');
select is((select count(*)::int from (select pg_temp.assign(p, d) ->> 'result' r
  from (values ('p1', date '2026-12-16'), ('p2', date '2026-12-16'), ('p3', date '2026-12-16'),
               ('p1', date '2026-12-17'), ('p2', date '2026-12-17')) v(p, d)) x where r = 'ok'), 5,
  'planned: three persons on 16 Dec, two on 17 Dec');
select is(pg_temp.day('2026-12-16') || ' / ' || pg_temp.day('2026-12-17'), '3|0|ok|3 / 3|1|gap|2',
  'before: 16 Dec full, 17 Dec one place open');
create temp table snap as select pg_temp.rows() as v;

-- 2. Lowered with the confirmation: counts at once on the planned days; nobody is removed ------------------------------
select is(pg_temp.form(2, true, pg_temp.rule(3)) ->> 'lowered', 'true', 'lowered 3 -> 2 with «Senken bestätigen»');
select is(pg_temp.day('2026-12-16'), '2|0|ok|3', 'R3: 16 Dec reads the new rule at once and keeps its three persons');
select is(pg_temp.day('2026-12-17'), '2|0|ok|2', 'R3: 17 Dec reads the new rule at once (no place open any more)');
select is(pg_temp.rows(), (select v from snap), 'R3: no assignment added, moved or removed by the lowering');

-- 3. Raised: counts at once; the open places on planned days grow; nobody is added -----------------------------------
select is(pg_temp.form(4, null, pg_temp.rule(2)) ->> 'result', 'ok', 'raised 2 -> 4');
select is(pg_temp.day('2026-12-16'), '4|1|gap|3', 'R3: 16 Dec now shows one open place');
select is(pg_temp.day('2026-12-17'), '4|2|gap|2', 'R3: 17 Dec now shows two open places');
select is(pg_temp.rows(), (select v from snap), 'R3: no assignment added by the raise');

-- 4. Confirmed from a note (4 -> 3 lowers, so with the box): counts at once; nobody is touched -------------------------
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_confirm_rule_note_staffing(%L, %L, %L, %L, 3, null, 0, true, %L::jsonb)',
  pg_temp.inst(), pg_temp.id('n1'), pg_temp.id('st'), pg_temp.id('f'), pg_temp.rule(4))) ->> 'result', 'ok',
  'the note confirms 3 (lowers 4 -> 3 with the box)');
select is(pg_temp.day('2026-12-16') || ' / ' || pg_temp.day('2026-12-17'), '3|0|ok|3 / 3|1|gap|2',
  'R3: both planned days read the confirmed rule at once');
select is(pg_temp.rows(), (select v from snap), 'R3: no assignment touched by the note confirmation');

-- 5. Catalogue: the rule write touches the rule table only (no trigger on it) -------------------------------------------
select is((select count(*)::int from pg_trigger t where t.tgrelid = 'public.institution_staffing_rules'::regclass and not t.tgisinternal), 0,
  'R3: no trigger on institution_staffing_rules could change assignments');

select * from finish();
rollback;
