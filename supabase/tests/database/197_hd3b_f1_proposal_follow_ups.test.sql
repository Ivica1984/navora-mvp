-- HD-3b-F1 (founder decision 2026-12-01 ca. 01:30, #1994 7296174841; follow-ups of HD-3b #1975; migration 0198):
--   * UXR-339: the read-back names when the proposal was made (`created_at`, the stored value);
--   * AUT-274 / AUT-270: the read-back carries no actor key (`created_by`, `applied_by`);
--   * CGR-301 (c): today's rule, documented: in a night cell 1 required / 1 HF, the proposed HF row changed by hand to a
--     FaGe is ACCEPTED (the total was not met), `diff.changed` 1. Whether the database should refuse it stays a Clinical
--     Owner question (D-27); this test only pins today's behaviour so a change is visible.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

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
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a197-0000000000' || n)::uuid $$;
create function pg_temp.d(n int) returns date language sql as $$ select (private.at_zurich(private.now()))::date + 200 + n $$;

insert into auth.users (id, email) values (pg_temp.u('01'), 'l2.hd3bf1@navora.test'), (pg_temp.u('02'), 'v.hd3bf1@navora.test'),
                                          (pg_temp.u('03'), 'p.hd3bf1@navora.test'), (pg_temp.u('05'), 'l5.hd3bf1@navora.test');
insert into public.institutions (id, display_name, kind, simulation) values
  (pg_temp.u('11'), 'Testheim HD-3b-F1 (synthetisch)', 'home', true);
insert into public.institution_members (institution_id, user_id, role) values
  (pg_temp.u('11'), pg_temp.u('01'), 'lead'), (pg_temp.inst(), pg_temp.u('02'), 'viewer'),
  (pg_temp.inst(), pg_temp.u('03'), 'planner'), (pg_temp.u('11'), pg_temp.u('05'), 'lead');

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;
insert into ids select 'x', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3bF1 Xaver', 'fage_efz')) ->> 'staff_id')::uuid;
insert into ids select 'y', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3bF1 Yara', 'nurse_hf_fh')) ->> 'staff_id')::uuid;
insert into ids select 'st', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'HD3bF1 Station')) ->> 'station_id')::uuid;
insert into ids select 'f', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'CF', 'HD3bF1 Früh', '07:00', '15:30')) ->> 'shift_type_id')::uuid;
insert into ids select 'nn', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'CN', 'HD3bF1 Nacht', '22:30', '07:15')) ->> 'shift_type_id')::uuid;
insert into ids values ('p1', pg_temp.u('b1')), ('p2', pg_temp.u('b2'));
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

-- 1. Read-back: the time of the proposal, and no actor (UXR-339, AUT-274) -------------------------------------------------
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, jsonb_build_array(pg_temp.dr('y', 'f', 1))) ->> 'result', 'ok',
          'a proposal with one early row for Yara');
select ok(pg_temp.read(pg_temp.lead(), 'p1') ? 'created_at', 'the read-back carries created_at');
select is((pg_temp.read(pg_temp.lead(), 'p1') ->> 'created_at')::timestamptz,
          (select created_at from public.institution_draft_proposals where id = pg_temp.id('p1')),
          'and it is the stored time of the proposal');
select ok(not (pg_temp.read(pg_temp.lead(), 'p1') ? 'created_by') and not (pg_temp.read(pg_temp.lead(), 'p1') ? 'applied_by'),
          'AUT-274: no actor key in the read-back (who proposed or applied stays out)');
select is((select count(*)::int from jsonb_object_keys(pg_temp.read(pg_temp.lead(), 'p1')) k
           where k not in ('result', 'proposal_id', 'from', 'to', 'solver', 'reason', 'class_held', 'class_missing', 'applied',
                           'diff', 'compute_ms', 'created_at', 'newer_proposal_id', 'newer_from', 'rows')), 0,
          'no other key than the known ones');
select is(pg_temp.read(pg_temp.u('02')::text, 'p1') ->> 'result', 'rejected', 'a viewer still cannot read it');
select is(pg_temp.read(pg_temp.u('01')::text, 'p1', pg_temp.u('11')) ->> 'result', 'not_found',
          'the lead of another home still does not find it under her home');

-- 2. CGR-301 (c): today's rule for a hand change without the required grade -----------------------------------------------
select is(pg_temp.rec(pg_temp.lead(), 'p2', 20, 26, jsonb_build_array(pg_temp.dr('y', 'nn', 20)),
                      classes => '{"early": 0, "late": 0, "night": 0, "split": 0}') ->> 'result', 'ok',
          'a proposal with the HF Yara in the night cell 1 / 1 HF');
select is(pg_temp.app(pg_temp.lead(), 'p2', jsonb_build_array(pg_temp.dr('x', 'nn', 20))) -> 'diff',
          jsonb_build_object('kept', 0, 'changed', 1, 'removed', 0, 'added', 0, 'refused_unchanged', 0, 'refused_hand', 0),
          'the FaGe Xaver in her place is accepted by the database today (the total was not met): one changed row');
select ok(pg_temp.has('x', 'nn', 20) and not pg_temp.has('y', 'nn', 20),
          'the night is planned with the FaGe; the missing HF shows only as a gap of the week (CGR-301 (a) names it on the screen)');
select is(pg_temp.cmd(pg_temp.lead(), format($q$select public.institution_apply_proposal(%L, %L, '[]'::jsonb)$q$,
            pg_temp.inst(), pg_temp.id('p2'))) ->> 'result', 'already_applied', 'a retry answers already_applied');

select * from finish();
rollback;
