-- PROBE (do not merge) for HEIM-DP-R R2 CGR-315 (brief docs/agents/briefs/HEIM-DP-R.md R2; `cra` CGR-315 on #2044;
-- founder FE-143 14:10, FE-144): a staffing rule is never lowered on the server without the confirmation, on EVERY path.
-- Today (IMPLEMENTED, migration 0200): public.institution_set_staffing_rule treats a call with neither p_confirm_lower
-- nor p_expected_previous as «not the form path» and lowers in one step (only audited). Any `authenticated` lead can
-- send such a call directly to PostgREST, so the HD-3c-0-S1 protection is a screen rule, not a server rule.
-- Expected RED on recovery/main 076f9d7b: tests 5-10 (the direct call lowers). Expected GREEN after R2: all 15.
-- Tests 2-4 and 11-15 are kept behaviour (raise and equal value unchanged, form and note paths unchanged, other
-- person rejected) and must stay green before and after.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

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
  pg_temp.inst(), 'CGR315 Station')) ->> 'station_id')::uuid;
insert into ids select 'f', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'SG', 'CGR315 Frueh', '07:00', '15:30')) ->> 'shift_type_id')::uuid;
insert into ids values ('k1', gen_random_uuid());
insert into ids select 'n1', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'CGR315 Frueh eine, davon eine HF', pg_temp.id('st'), pg_temp.id('f'), pg_temp.id('k1'))) ->> 'note_id')::uuid;
select ok((select count(*) from ids where v is not null) = 4, 'fixtures: station, shift type, one draft note');

-- The direct call: exactly what any lead can send to PostgREST, without the two HD-3c-0-S1 arguments.
create function pg_temp.direct(p_total int, p_grade text, p_count int) returns jsonb language sql as $$
  select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, %s, %L, %s)',
    pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'), p_total, p_grade, p_count))
$$;
create function pg_temp.form(p_total int, p_grade text, p_count int, p_flag boolean, p_expected jsonb) returns jsonb language sql as $$
  select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, %s, %L, %s, %L, %L::jsonb)',
    pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'), p_total, p_grade, p_count, p_flag, p_expected))
$$;
create function pg_temp.conf_lower(p_total int, p_grade text, p_count int, p_flag boolean, p_expected jsonb) returns jsonb language sql as $$
  select pg_temp.cmd(pg_temp.lead(), format('select public.institution_confirm_rule_note_staffing(%L, %L, %L, %L, %s, %L, %s, %L, %L::jsonb)',
    pg_temp.inst(), pg_temp.id('n1'), pg_temp.id('st'), pg_temp.id('f'), p_total, p_grade, p_count, p_flag, p_expected))
$$;
create function pg_temp.rule(p_total int) returns jsonb language sql as $$
  select jsonb_build_object('required_total', p_total, 'required_grade', 'nurse_hf_fh', 'required_grade_count', 1)
$$;
create function pg_temp.rule_now() returns text language sql as $$
  select concat_ws('|', required_total, coalesce(required_grade, '-'), required_grade_count) from public.institution_staffing_rules
  where station_id = pg_temp.id('st') and shift_type_id = pg_temp.id('f')
$$;
create function pg_temp.lowered_audits() returns int language sql as $$
  select count(*)::int from public.institution_audit_events
  where institution_id = pg_temp.inst() and command = 'institution_set_staffing_rule' and entity_id = pg_temp.id('st')
    and changed ->> 'lowered' = 'true'
$$;

-- 1. Kept: a direct call that does not lower writes in one step, as today ------------------------------------------------
select is(pg_temp.direct(4, 'nurse_hf_fh', 1) ->> 'result', 'ok', 'kept: a first rule in an empty cell is written at once');
select is(pg_temp.direct(4, 'nurse_hf_fh', 1) ->> 'lowered', 'false', 'kept: the same value again is written, not a lowering');
select is(pg_temp.direct(6, 'nurse_hf_fh', 1) ->> 'result', 'ok', 'kept: a raise 4 -> 6 is written at once');

-- 2. CGR-315: a direct call that WOULD lower is refused and writes nothing (RED today) -----------------------------------
select is(pg_temp.direct(2, 'nurse_hf_fh', 1),
  jsonb_build_object('result', 'would_lower', 'previous', pg_temp.rule(6), 'proposed', pg_temp.rule(2)),
  'CGR-315: a direct call 6 -> 2 without the confirmation answers would_lower');
select is(pg_temp.rule_now(), '6|nurse_hf_fh|1', 'CGR-315: the rule stays at 6');
select is(pg_temp.lowered_audits(), 0, 'CGR-315: no audit row «lowered» exists (nothing was lowered)');
select is(pg_temp.direct(6, 'fage_efz', 1) ->> 'result', 'would_lower',
  'CGR-315: a direct call that swaps the HF for another grade is refused too');
select is(pg_temp.direct(6, null, 0) ->> 'result', 'would_lower',
  'CGR-315: a direct call that drops the HF requirement is refused too');
select is(pg_temp.rule_now(), '6|nurse_hf_fh|1', 'CGR-315: still 6, one of them HF');

-- 3. Kept: the confirmed paths still lower, only with the value shown -----------------------------------------------------
select is(pg_temp.form(2, 'nurse_hf_fh', 1, true, pg_temp.rule(6)),
  jsonb_build_object('result', 'ok', 'previous', pg_temp.rule(6), 'lowered', true),
  'kept: the form with «Senken bestätigen» and the value shown lowers 6 -> 2');
select is(pg_temp.form(1, 'nurse_hf_fh', 1, true, pg_temp.rule(6)) ->> 'result', 'stale',
  'kept: confirmed with a value that is no longer the rule (6, now 2) answers stale');
select is(pg_temp.cmd('00000000-0000-4000-a000-000000000902', format('select public.institution_set_staffing_rule(%L, %L, %L, 0, null, 0)',
  pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'))) ->> 'result', 'rejected',
  'kept: a person who is not the lead of this home is rejected on the direct call');
select is(pg_temp.conf_lower(1, 'nurse_hf_fh', 1, false, null) ->> 'result', 'would_lower',
  'kept: the note confirmation without the box answers would_lower');
select is(pg_temp.conf_lower(1, 'nurse_hf_fh', 1, true, pg_temp.rule(2)) ->> 'result', 'ok',
  'kept: the note confirmation with «Senken bestätigen» and the value shown lowers 2 -> 1 (R2 must keep this path)');

select * from finish();
rollback;
