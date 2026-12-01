-- PROBE (do not merge): red reproductions for HD-3c-0-F1 (queue FE-142, after HD-3b-0-P), on recovery/main ded8772e.
-- Findings: `cra` CGR-308 (a)(b), CGR-309 (docs/agents/reports/CLINICAL_GOVERNANCE.md); `uxa` UXR-357 is wording only.
--   * CGR-308 (b) stale second confirmation: «Senken bestätigen» sends only p_confirm_lower = true, not the value the box
--     showed. The cell is 4 when the box says «4 -> 2»; another lead raises it to 6 in the plain form; the flagged click
--     then writes 2 although nobody saw «6 -> 2». Expected after the fix: nothing is written, the rule stays 6 (answer
--     `stale` with the new «bisher -> neu»). The call below is exactly what the screen sends today (LowerBox hidden
--     fields: values and the flag, no previous value).
--   * CGR-309 plain form lowers in one step without a trace of the previous value: the audit row of
--     institution_set_staffing_rule carries only the new values. Expected after the fix: `previous` and `lowered`.
--   * CGR-308 (a) empty-cell race: institution_set_staffing_rule takes no advisory cell key, so a plain-form insert into
--     an empty cell is not serialised against a note confirmation (which holds the key but finds no row to lock). Two
--     sessions cannot run in one pgTAP transaction, so this is the catalogue proof `cra` proposed («lock-order proof»):
--     the plain form must take the same key 'institution_staffing_rule:<station>:<shift>' as the note confirmation.
--     Lock order after the fix: note row -> cell key -> rule row in the note path; cell key -> rule row in the plain form;
--     the nested call takes the key a second time in the same transaction (transaction advisory locks are re-entrant),
--     so no new deadlock order arises.
-- Synthetic data only; rolled back.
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
  return jsonb_build_object('sqlstate', sqlstate);
end $$;
create function pg_temp.lead() returns text language sql as $$ select '00000000-0000-4000-a000-0000000009e8' $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;
insert into ids select 'st', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'HD3c0F1 Station')) ->> 'station_id')::uuid;
insert into ids select 'f', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'PF', 'HD3c0F1 Frueh', '07:00', '15:30')) ->> 'shift_type_id')::uuid;
insert into ids values ('k1', gen_random_uuid());
insert into ids select 'n1', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'HD3c0F1 Frueh zwei, davon eine HF', pg_temp.id('st'), pg_temp.id('f'), pg_temp.id('k1'))) ->> 'note_id')::uuid;
select ok((select count(*) from ids where v is not null) = 4, 'fixtures: station, shift type, one draft note');

create function pg_temp.plain(p_total int, p_grade text, p_count int) returns jsonb language sql as $$
  select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, %s, %L, %s)',
    pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'), p_total, p_grade, p_count))
$$;
create function pg_temp.conf_lower(p_total int, p_grade text, p_count int, p_flag boolean) returns jsonb language sql as $$
  select pg_temp.cmd(pg_temp.lead(), format('select public.institution_confirm_rule_note_staffing(%L, %L, %L, %L, %s, %L, %s, %L)',
    pg_temp.inst(), pg_temp.id('n1'), pg_temp.id('st'), pg_temp.id('f'), p_total, p_grade, p_count, p_flag))
$$;
create function pg_temp.rule_now() returns text language sql as $$
  select concat_ws('|', required_total, coalesce(required_grade, '-'), required_grade_count) from public.institution_staffing_rules
  where station_id = pg_temp.id('st') and shift_type_id = pg_temp.id('f')
$$;

-- CGR-308 (b) ---------------------------------------------------------------------------------------------------------
select is(pg_temp.plain(4, 'nurse_hf_fh', 1) ->> 'result', 'ok', 'the cell is at 4, one of them HF');
select is(pg_temp.conf_lower(2, 'nurse_hf_fh', 1, false) -> 'previous' ->> 'required_total', '4',
  'the box shows «bisher 4 -> neu 2» (would_lower, previous 4)');
select is(pg_temp.plain(6, 'nurse_hf_fh', 1) ->> 'result', 'ok', 'meanwhile a second lead raises the cell to 6 in the plain form');
create temp table res as select pg_temp.conf_lower(2, 'nurse_hf_fh', 1, true) as v;  -- what the click sends today
select is(pg_temp.rule_now(), '6|nurse_hf_fh|1',
  'RED CGR-308 (b): «Senken bestätigen» for «4 -> 2» must not lower the unseen 6 to 2 (today: ok, rule 2)');

-- CGR-309 -------------------------------------------------------------------------------------------------------------
select is(pg_temp.plain(4, 'nurse_hf_fh', 1) ->> 'result', 'ok', 'plain form: cell back at 4');
select is(pg_temp.plain(2, 'nurse_hf_fh', 1) ->> 'result', 'ok', 'plain form lowers 4 -> 2 in one step');
select is((select concat_ws('|', changed -> 'previous' ->> 'required_total', changed ->> 'lowered')
             from public.institution_audit_events
            where institution_id = pg_temp.inst() and command = 'institution_set_staffing_rule'
              and entity_id = pg_temp.id('st') order by id desc limit 1),
  '4|true',
  'RED CGR-309: the plain-form audit row of a lowering carries previous 4 and lowered true (today: neither)');

-- CGR-308 (a) ---------------------------------------------------------------------------------------------------------
select ok(pg_get_functiondef('public.institution_set_staffing_rule(uuid, uuid, uuid, integer, text, integer)'::regprocedure)
            ~ 'pg_advisory_xact_lock\(hashtextextended\(''institution_staffing_rule:''',
  'RED CGR-308 (a): the plain form takes the same advisory cell key as the note confirmation before its upsert');

select * from finish();
rollback;
