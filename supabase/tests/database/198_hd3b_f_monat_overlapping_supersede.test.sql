-- HD-3b-F-MONAT (founder decision 2026-12-01 ca. 01:30, #1994 7296174841; migration 0199): week and month proposals of
-- one home can overlap. A newer proposal whose period OVERLAPS replaces the older one for «übernehmen»
-- (`proposal_superseded`, nothing written) and the read-back names it with `newer_from`; a disjoint one does not;
-- another home's proposal never counts. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

-- HD-3a-F1 R-6-2 (b), migration 0188: the planning commands take the values the form showed (`p_expected`). These
-- helpers read the current values as the test owner (authenticated cannot read the tables), so each call below states
-- «what the screen showed» = the current row; pgTAP 186 tests the refusal when they differ.
create function pg_temp.exp_limits(i uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('min_rest_hours', h.min_rest_hours, 'max_consecutive_days', h.max_consecutive_days,
                            'weekly_target_hours', h.weekly_target_hours) from public.institutions h where h.id = i $exp$;
create function pg_temp.exp_staff(s uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('pensum_pct', p.pensum_pct, 'shift_model', p.shift_model)
  from public.institution_staff p where p.id = s $exp$;
create function pg_temp.exp_class(t uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('shift_class', x.shift_class) from public.institution_shift_types x where x.id = t $exp$;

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
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a198-0000000000' || n)::uuid $$;
create function pg_temp.d(n int) returns date language sql as $$ select (private.at_zurich(private.now()))::date + 200 + n $$;

insert into auth.users (id, email) values (pg_temp.u('01'), 'l2.hd3bmon@navora.test'), (pg_temp.u('02'), 'v.hd3bmon@navora.test'),
                                          (pg_temp.u('03'), 'p.hd3bmon@navora.test'), (pg_temp.u('05'), 'l5.hd3bmon@navora.test');
insert into public.institutions (id, display_name, kind, simulation) values
  (pg_temp.u('11'), 'Testheim HD-3b-F-MONAT (synthetisch)', 'home', true);
insert into public.institution_members (institution_id, user_id, role) values
  (pg_temp.u('11'), pg_temp.u('01'), 'lead'), (pg_temp.inst(), pg_temp.u('02'), 'viewer'),
  (pg_temp.inst(), pg_temp.u('03'), 'planner'), (pg_temp.u('11'), pg_temp.u('05'), 'lead');

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;
insert into ids select 'x', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3bMon Xaver', 'fage_efz')) ->> 'staff_id')::uuid;
insert into ids select 'y', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3bMon Yara', 'nurse_hf_fh')) ->> 'staff_id')::uuid;
insert into ids select 'st', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'HD3bMon Station')) ->> 'station_id')::uuid;
insert into ids select 'f', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'MF', 'HD3bMon Früh', '07:00', '15:30')) ->> 'shift_type_id')::uuid;
insert into ids select 'nn', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'MN', 'HD3bMon Nacht', '22:30', '07:15')) ->> 'shift_type_id')::uuid;
insert into ids values ('m1', pg_temp.u('b1')), ('w1', pg_temp.u('b2')), ('w2', pg_temp.u('b3')), ('m2', pg_temp.u('b4')), ('o1', pg_temp.u('b5')), ('m3', pg_temp.u('b6')), ('w3', pg_temp.u('b7'));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_class(%L, %L, %L::jsonb)', pg_temp.id('f'), 'early', pg_temp.exp_class(pg_temp.id('f'))));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_class(%L, %L, %L::jsonb)', pg_temp.id('nn'), 'night', pg_temp.exp_class(pg_temp.id('nn'))));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_planning(%L, 100, %L, %L::jsonb)', pg_temp.id(k), 'any', pg_temp.exp_staff(pg_temp.id(k))))
  from (values ('x'), ('y')) v(k);
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_planning_limits(%L, 11, 6, 42, %L::jsonb)', pg_temp.inst(), pg_temp.exp_limits(pg_temp.inst())));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, 1, null, 0)', pg_temp.inst(),
  pg_temp.id('st'), pg_temp.id('f')));
-- CGR-301: the night cell needs 1 person, and that person an HF.
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, 1, %L, 1)', pg_temp.inst(),
  pg_temp.id('st'), pg_temp.id('nn'), 'nurse_hf_fh'));

create function pg_temp.dr(person text, shift text, n int) returns jsonb language sql as $$
  select jsonb_build_object('date', pg_temp.d(n)::text, 'station_id', pg_temp.id('st'),
                            'shift_type_id', pg_temp.id(shift), 'staff_id', pg_temp.id(person))
$$;
create function pg_temp.rec(p_user text, k text, a int, b int, p_rows jsonb, home uuid default null, solver text default 'optimizer',
                            reason text default 'improved', classes jsonb default '{"early": 1, "late": 0, "night": 0, "split": 0}',
                            ms int default 120)
  returns jsonb language sql as $$
  select pg_temp.cmd(p_user, format('select public.institution_record_draft_proposal(%L, %L, %L, %L, %L, %L, false, %L::jsonb, %L::jsonb, %s)',
    coalesce(home, pg_temp.inst()), pg_temp.id(k), pg_temp.d(a), pg_temp.d(b), solver, reason, p_rows, classes,
    coalesce(ms::text, 'null')))
$$;
create function pg_temp.app(p_user text, k text, p_rows jsonb, home uuid default null) returns jsonb language sql as $$
  select pg_temp.cmd(p_user, format('select public.institution_apply_proposal(%L, %L, %L::jsonb)',
    coalesce(home, pg_temp.inst()), pg_temp.id(k), p_rows))
$$;
create function pg_temp.read(p_user text, k text, home uuid default null) returns jsonb language sql as $$
  select pg_temp.cmd(p_user, format('select public.institution_draft_proposal(%L, %L)', coalesce(home, pg_temp.inst()), pg_temp.id(k)))
$$;
create function pg_temp.has(person text, shift text, n int) returns boolean language sql as $$
  select exists (select 1 from public.institution_assignments where staff_id = pg_temp.id(person)
                 and shift_type_id = pg_temp.id(shift) and work_date = pg_temp.d(n))
$$;
create function pg_temp.n_assign() returns int language sql as $$
  select count(*)::int from public.institution_assignments where staff_id in (pg_temp.id('x'), pg_temp.id('y'), pg_temp.id('z'))
$$;
create function pg_temp.audits(cmd text, k text) returns int language sql as $$
  select count(*)::int from public.institution_audit_events where command = cmd and entity_id = pg_temp.id(k)
$$;

-- 1. A newer week proposal inside an older month proposal replaces it ------------------------------------------------------
select is(pg_temp.rec(pg_temp.lead(), 'm1', 1, 30, jsonb_build_array(pg_temp.dr('y', 'f', 2))) ->> 'result', 'ok',
          'a month proposal (30 days)');
select is(pg_temp.rec(pg_temp.lead(), 'w1', 8, 14, jsonb_build_array(pg_temp.dr('y', 'f', 9))) ->> 'result', 'ok',
          'a newer week proposal inside that month');
select is(pg_temp.read(pg_temp.lead(), 'm1') ->> 'newer_proposal_id', pg_temp.id('w1')::text, 'the month names the week as newer');
select is((pg_temp.read(pg_temp.lead(), 'm1') ->> 'newer_from')::date, pg_temp.d(8), 'with the first day of the week');
select is(pg_temp.app(pg_temp.lead(), 'm1', jsonb_build_array(pg_temp.dr('y', 'f', 2))) -> 'problems', '["proposal_superseded"]'::jsonb,
          'the month cannot be taken over any more');
select ok(not pg_temp.has('y', 'f', 2) and not exists (select 1 from public.institution_draft_runs where id = pg_temp.id('m1'))
          and pg_temp.audits('institution_apply_proposal', 'm1') = 0, 'and nothing was written');
select is(pg_temp.read(pg_temp.lead(), 'w1') -> 'newer_proposal_id', 'null'::jsonb, 'the week names no newer one');
select is(pg_temp.read(pg_temp.lead(), 'w1') -> 'newer_from', 'null'::jsonb, 'and no newer period');

-- 2. A newer month proposal around an older week proposal replaces it ------------------------------------------------------
select is(pg_temp.rec(pg_temp.lead(), 'w2', 40, 46, '[]'::jsonb) ->> 'result', 'ok', 'a week proposal');
select is(pg_temp.rec(pg_temp.lead(), 'm2', 35, 64, '[]'::jsonb) ->> 'result', 'ok', 'a newer month proposal around it');
select is(pg_temp.app(pg_temp.lead(), 'w2', '[]'::jsonb) -> 'problems', '["proposal_superseded"]'::jsonb,
          'the week cannot be taken over any more');

-- 3. A disjoint newer proposal does not replace, and another home's proposal never counts ----------------------------------
select is(pg_temp.rec(pg_temp.lead(), 'm3', 70, 99, '[]'::jsonb) ->> 'result', 'ok', 'a month proposal');
select is(pg_temp.rec(pg_temp.lead(), 'w3', 100, 106, '[]'::jsonb) ->> 'result', 'ok', 'a newer week just after it');
select is(pg_temp.read(pg_temp.lead(), 'm3') -> 'newer_proposal_id', 'null'::jsonb, 'a disjoint period does not replace');
select is(pg_temp.cmd(pg_temp.u('01')::text, format($q$select public.institution_record_draft_proposal(%L, %L, %L, %L, 'greedy', 'no_improvement', false, '[]'::jsonb, '{}'::jsonb, 1)$q$,
            pg_temp.u('11'), pg_temp.id('o1'), pg_temp.d(70), pg_temp.d(76))) ->> 'result', 'ok',
          'the lead of another home records an overlapping proposal there');
select is(pg_temp.read(pg_temp.lead(), 'm3') -> 'newer_proposal_id', 'null'::jsonb, 'another home''s overlapping proposal does not replace this one');

select * from finish();
rollback;
