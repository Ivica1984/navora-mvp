-- HD-3c-0-S1 (founder decision 2026-12-01 ca. 14:10, #1994 7311856050; migration 0200): a staffing rule is never lowered
-- further than the lead saw, and the plain form asks before it lowers. Green form of the red probe #2024 (`cra` CGR-308
-- (a)(b), CGR-309):
--   * CGR-308 (b): «Senken bestätigen» for «4 -> 2» after another lead raised the cell to 6 writes nothing (stale, the
--     answer names 6); with the value 6 it lowers;
--   * CGR-309: the form path (p_expected_previous given) answers would_lower without the confirmation, stale when the
--     rule changed, and lowers only with both; a raise is written at once; every path audits previous and lowered;
--     HEIM-DP-R R2 (CGR-315, migration 0201): the call without the new arguments no longer lowers in one step (it
--     answered ok here until 0201; now would_lower, nothing written; full coverage in pgTAP 201);
--   * CGR-308 (a): both write paths take the same advisory cell key (catalogue proof, two sessions cannot run in one
--     pgTAP transaction); exactly one definition of each function, anon cannot execute either.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(27);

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
  pg_temp.inst(), 'HD3c0S1 Station')) ->> 'station_id')::uuid;
insert into ids select 'f', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'SF', 'HD3c0S1 Frueh', '07:00', '15:30')) ->> 'shift_type_id')::uuid;
insert into ids values ('k1', gen_random_uuid());
insert into ids select 'n1', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'HD3c0S1 Frueh zwei, davon eine HF', pg_temp.id('st'), pg_temp.id('f'), pg_temp.id('k1'))) ->> 'note_id')::uuid;
select ok((select count(*) from ids where v is not null) = 4, 'fixtures: station, shift type, one draft note');

create function pg_temp.plain(p_total int, p_grade text, p_count int) returns jsonb language sql as $$
  select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, %s, %L, %s)',
    pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'), p_total, p_grade, p_count))
$$;
-- The form path: what the screen sends (the value it showed, and the flag only from the «bisher -> neu» box).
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
create function pg_temp.last_audit() returns text language sql as $$
  select concat_ws('|', changed -> 'previous' ->> 'required_total', changed ->> 'lowered') from public.institution_audit_events
  where institution_id = pg_temp.inst() and command = 'institution_set_staffing_rule' and entity_id = pg_temp.id('st')
  order by id desc limit 1
$$;
create function pg_temp.set_audits() returns int language sql as $$
  select count(*)::int from public.institution_audit_events
  where institution_id = pg_temp.inst() and command = 'institution_set_staffing_rule' and entity_id = pg_temp.id('st')
$$;

-- 1. CGR-308 (b): «Senken bestätigen» lowers only the rule the box showed ------------------------------------------------
select is(pg_temp.plain(4, 'nurse_hf_fh', 1) ->> 'result', 'ok', 'the cell is at 4, one of them HF');
select is(pg_temp.conf_lower(2, 'nurse_hf_fh', 1, false, null) -> 'previous', pg_temp.rule(4),
  'the box shows «bisher 4 -> neu 2» (would_lower, previous 4)');
select is(pg_temp.plain(6, 'nurse_hf_fh', 1) ->> 'result', 'ok', 'meanwhile a second lead raises the cell to 6');
select is(pg_temp.conf_lower(2, 'nurse_hf_fh', 1, true, pg_temp.rule(4)),
  jsonb_build_object('result', 'stale', 'previous', pg_temp.rule(6), 'proposed', pg_temp.rule(2)),
  'CGR-308 (b): «Senken bestätigen» for «4 -> 2» answers stale and names the current 6');
select is(pg_temp.rule_now(), '6|nurse_hf_fh|1', 'the unseen 6 is not lowered');
select is((select status from public.institution_rule_notes where id = pg_temp.id('n1')), 'draft', 'the note stays draft');
select is(pg_temp.conf_lower(2, 'nurse_hf_fh', 1, true, pg_temp.rule(6)) ->> 'result', 'ok',
  'with the value the new box shows (6) the lead lowers');
select is(pg_temp.rule_now(), '2|nurse_hf_fh|1', 'the rule is now 2');

-- 2. CGR-309: the plain form asks before it lowers -----------------------------------------------------------------------
select is(pg_temp.form(4, 'nurse_hf_fh', 1, null, pg_temp.rule(2)),
  jsonb_build_object('result', 'ok', 'previous', pg_temp.rule(2), 'lowered', false), 'form: a raise 2 -> 4 is written at once');
select is(pg_temp.last_audit(), '2|false', 'its audit row carries previous 2 and lowered false');
select is(pg_temp.form(2, 'nurse_hf_fh', 1, null, pg_temp.rule(4)),
  jsonb_build_object('result', 'would_lower', 'previous', pg_temp.rule(4), 'proposed', pg_temp.rule(2)),
  'CGR-309: form 4 -> 2 without the confirmation answers would_lower');
select is(pg_temp.rule_now(), '4|nurse_hf_fh|1', 'nothing written');
select is(pg_temp.form(2, 'nurse_hf_fh', 1, false, pg_temp.rule(4)) ->> 'result', 'would_lower', 'also with the flag false');
select is(pg_temp.form(4, 'fage_efz', 1, null, pg_temp.rule(4)) ->> 'result', 'would_lower',
  'another grade instead of the HF counts as lowering on the form path too');
select is(pg_temp.form(2, 'nurse_hf_fh', 3, true, pg_temp.rule(4)) -> 'problems' ->> 0, 'input_not_valid',
  'invalid and lower: the existing check answers first');
select is(pg_temp.form(2, 'nurse_hf_fh', 1, true, pg_temp.rule(5)) ->> 'result', 'stale',
  'CGR-309: confirmed, but the rule is not the one the form showed: stale');
select is(pg_temp.rule_now(), '4|nurse_hf_fh|1', 'nothing written');
select is(pg_temp.form(2, 'nurse_hf_fh', 1, true, pg_temp.rule(4)),
  jsonb_build_object('result', 'ok', 'previous', pg_temp.rule(4), 'lowered', true),
  'confirmed with the value shown: the form lowers 4 -> 2');
select is(pg_temp.last_audit(), '4|true', 'CGR-309: its audit row carries previous 4 and lowered true');
select is(pg_temp.plain(1, 'nurse_hf_fh', 1),
  jsonb_build_object('result', 'would_lower', 'previous', pg_temp.rule(2), 'proposed', pg_temp.rule(1)),
  'R2 CGR-315: the call without the new arguments no longer lowers in one step (would_lower)');
select is(pg_temp.rule_now() || ' / ' || pg_temp.last_audit(), '2|nurse_hf_fh|1 / 4|true',
  'R2 CGR-315: nothing written, no new audit row (the last one is still the confirmed 4 -> 2)');
select is(pg_temp.cmd('00000000-0000-4000-a000-000000000902', format('select public.institution_set_staffing_rule(%L, %L, %L, 3, %L, 1, true, %L::jsonb)',
  pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'), 'nurse_hf_fh', pg_temp.rule(2))) ->> 'result', 'rejected',
  'a person who is not the lead of this home is still rejected on the form path');

-- 3. CGR-308 (a) and the catalogue ----------------------------------------------------------------------------------------
select ok(pg_get_functiondef('public.institution_set_staffing_rule(uuid, uuid, uuid, integer, text, integer, boolean, jsonb)'::regprocedure)
            ~ 'pg_advisory_xact_lock\(hashtextextended\(''institution_staffing_rule:''',
  'CGR-308 (a): the plain form takes the same advisory cell key as the note confirmation');
select is((select count(*)::int from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.proname = 'institution_set_staffing_rule'), 1, 'exactly one institution_set_staffing_rule');
select is((select count(*)::int from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.proname = 'institution_confirm_rule_note_staffing'), 1, 'exactly one institution_confirm_rule_note_staffing');
select ok(not has_function_privilege('anon', 'public.institution_set_staffing_rule(uuid, uuid, uuid, integer, text, integer, boolean, jsonb)', 'execute')
          and not has_function_privilege('anon', 'public.institution_confirm_rule_note_staffing(uuid, uuid, uuid, uuid, integer, text, integer, boolean, jsonb)', 'execute'),
  'anon can execute neither');

select * from finish();
rollback;
