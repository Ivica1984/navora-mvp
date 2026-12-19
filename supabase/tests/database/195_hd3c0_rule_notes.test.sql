-- HD-3c-0 (brief docs/agents/briefs/HD-3c-0.md; migration 0196; ADR-239): a rule of the home in its own words beside
-- the existing form; only the confirmed form rule acts.
--   * add: lead or planner; 1-500 characters; station and shift type of this home only; idempotent on the key (duplicate,
--     one row); audit row without the text;
--   * confirm as staffing rule: lead only; out-of-range values refused by the unchanged institution_set_staffing_rule and
--     the note stays draft; ok writes exactly one rule, the note is confirmed with the snapshot, audit row; a second
--     confirmation of the same note (other values, new call) answers duplicate and changes nothing;
--   * effective is live: a later change in the plain form makes it false and names the current rule;
--   * CGR-305: a confirmation that lowers the cell (fewer persons, or the previous grade requirement not kept in full)
--     answers would_lower with previous and proposed values and writes nothing; only p_confirm_lower = true lowers, and
--     the audit row carries previous; invalid values are refused by the existing check first;
--   * not_mappable: draft -> not_mappable, duplicate, not_draft for a confirmed note; a not_mappable note cannot be
--     confirmed; it stays in the list;
--   * confirm as wish: adds one entry and keeps the person's other wishes; invalid weekday and a work/off conflict are
--     refused by the unchanged institution_set_staff_wishes, the note stays draft; a person of another home refused;
--   * delete: the note goes, the confirmed rule stays, the audit rows stay and never contain the text;
--   * planner isolation: institution_plan is identical with and without draft and not_mappable notes; no other function
--     body names the table;
--   * permissions: viewer, a lead of another home, a client user and a team member can neither read, add, confirm, mark
--     nor delete; RLS on, no table grant to the app roles, anon no execute.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(106);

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
create function pg_temp.team() returns text language sql as $$ select '00000000-0000-4000-a000-000000000902' $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a195-0000000000' || n)::uuid $$;
create function pg_temp.d(n int) returns date language sql as $$ select (private.at_zurich(private.now()))::date + 300 + n $$;
create function pg_temp.txt() returns text language sql as $$ select 'HD3c0 Am Wochenende im Fruehdienst immer zwei mit HF' $$;

-- planner (01), viewer (02), lead of another home (03), client user of the home's client account (04).
insert into auth.users (id, email) values (pg_temp.u('01'), 'p.hd3c0@navora.test'), (pg_temp.u('02'), 'v.hd3c0@navora.test'),
                                          (pg_temp.u('03'), 'l2.hd3c0@navora.test'), (pg_temp.u('04'), 'k.hd3c0@navora.test');
insert into public.institutions (id, display_name, kind, simulation) values
  (pg_temp.u('11'), 'Testheim HD-3c-0 (synthetisch)', 'home', true);
insert into public.institution_members (institution_id, user_id, role) values
  (pg_temp.inst(), pg_temp.u('01'), 'planner'), (pg_temp.inst(), pg_temp.u('02'), 'viewer'),
  (pg_temp.u('11'), pg_temp.u('03'), 'lead');
insert into public.client_account_members (client_account_id, user_id) values
  ('00000000-0000-4000-a000-0000000003c1', pg_temp.u('04'));

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;
insert into ids select 'st', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'HD3c0 Station')) ->> 'station_id')::uuid;
insert into ids select 'f', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'CF', 'HD3c0 Frueh', '07:00', '15:30')) ->> 'shift_type_id')::uuid;
insert into ids select 'x', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3c0 Xenia', 'fage_efz')) ->> 'staff_id')::uuid;
insert into ids select 'st2', (pg_temp.cmd(pg_temp.u('03')::text, format('select public.institution_add_station(%L, %L)',
  pg_temp.u('11'), 'HD3c0 Fremdstation')) ->> 'station_id')::uuid;
insert into ids select 'x2', (pg_temp.cmd(pg_temp.u('03')::text, format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.u('11'), 'HD3c0 Fremd', 'fage_efz')) ->> 'staff_id')::uuid;
select ok((select count(*) from ids where v is not null) = 5, 'fixtures: station, shift type, person of the home and of another home');

create temp table snap (k text primary key, v jsonb);
insert into snap select 'plan0', pg_temp.cmd(pg_temp.lead(), format('select public.institution_plan(%L, %L, %L)',
  pg_temp.inst(), pg_temp.d(0), pg_temp.d(6)));
select ok((select v ->> 'result' from snap where k = 'plan0') = 'ok', 'plan read before any note');

-- 1. add ---------------------------------------------------------------------------------------------------------------
insert into ids values ('k1', gen_random_uuid()), ('k2', gen_random_uuid()), ('k3', gen_random_uuid()), ('k4', gen_random_uuid());
insert into snap select 'add1', pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, %L, %L, %L)',
  pg_temp.inst(), '  ' || pg_temp.txt() || '  ', pg_temp.id('st'), pg_temp.id('f'), pg_temp.id('k1')));
select is((select v ->> 'result' from snap where k = 'add1'), 'ok', 'lead adds a note');
insert into ids select 'n1', (v ->> 'note_id')::uuid from snap where k = 'add1';
select is((select status from public.institution_rule_notes where id = pg_temp.id('n1')), 'draft', 'new note is draft');
select is((select body from public.institution_rule_notes where id = pg_temp.id('n1')), pg_temp.txt(), 'text stored trimmed');
select is((select count(*)::int from public.institution_audit_events
           where entity_id = pg_temp.id('n1') and command = 'institution_add_rule_note'), 1, 'one audit row for the add');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'anderer Text', null, null, pg_temp.id('k1'))),
  jsonb_build_object('result', 'duplicate', 'note_id', pg_temp.id('n1')), 'same key: duplicate with the first note');
select is((select count(*)::int from public.institution_rule_notes where create_key = pg_temp.id('k1')), 1, 'duplicate wrote no second row');
select is((select count(*)::int from public.institution_audit_events
           where entity_id = pg_temp.id('n1') and command = 'institution_add_rule_note'), 1, 'duplicate wrote no second audit row');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, null, null, %L)',
  pg_temp.inst(), '   ', gen_random_uuid())) -> 'problems' ->> 0, 'note_text_not_valid', 'empty text refused');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, null, null, %L)',
  pg_temp.inst(), repeat('a', 501), gen_random_uuid())) -> 'problems' ->> 0, 'note_text_not_valid', '501 characters refused');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, null, null, %L)',
  pg_temp.inst(), repeat('a', 500), gen_random_uuid())) ->> 'result', 'ok', '500 characters accepted');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, %L, null, %L)',
  pg_temp.inst(), 'x', pg_temp.id('st2'), gen_random_uuid())) -> 'problems' ->> 0, 'station_not_found', 'station of another home refused');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, null, %L, %L)',
  pg_temp.inst(), 'x', gen_random_uuid(), gen_random_uuid())) -> 'problems' ->> 0, 'shift_type_not_found', 'unknown shift type refused');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, null, null, null)',
  pg_temp.inst(), 'x')) -> 'problems' ->> 0, 'key_missing', 'missing key refused');
insert into snap select 'add2', pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_add_rule_note(%L, %L, null, null, %L)',
  pg_temp.inst(), 'HD3c0 Frau X nie zwei Nachtdienste nach einem Spaetdienst', pg_temp.id('k2')));
select is((select v ->> 'result' from snap where k = 'add2'), 'ok', 'planner adds a note');
insert into ids select 'n2', (v ->> 'note_id')::uuid from snap where k = 'add2';
select is(pg_temp.cmd(pg_temp.u('02')::text, format('select public.institution_add_rule_note(%L, %L, null, null, %L)',
  pg_temp.inst(), 'x', gen_random_uuid())) ->> 'result', 'rejected', 'viewer cannot add');
select is(pg_temp.cmd(pg_temp.u('03')::text, format('select public.institution_add_rule_note(%L, %L, null, null, %L)',
  pg_temp.inst(), 'x', gen_random_uuid())) ->> 'result', 'rejected', 'lead of another home cannot add');
select is(pg_temp.cmd(pg_temp.u('04')::text, format('select public.institution_add_rule_note(%L, %L, null, null, %L)',
  pg_temp.inst(), 'x', gen_random_uuid())) ->> 'result', 'rejected', 'client user cannot add');
select is(pg_temp.cmd(pg_temp.team(), format('select public.institution_add_rule_note(%L, %L, null, null, %L)',
  pg_temp.inst(), 'x', gen_random_uuid())) ->> 'result', 'rejected', 'team member cannot add');

-- 2. read --------------------------------------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.u('02')::text, format('select public.institution_rule_notes(%L)', pg_temp.inst())) ->> 'result',
  'rejected', 'viewer cannot read');
select is(pg_temp.cmd(pg_temp.u('03')::text, format('select public.institution_rule_notes(%L)', pg_temp.inst())) ->> 'result',
  'rejected', 'lead of another home cannot read');
select is(pg_temp.cmd(pg_temp.u('04')::text, format('select public.institution_rule_notes(%L)', pg_temp.inst())) ->> 'result',
  'rejected', 'client user cannot read');
select is(pg_temp.cmd(pg_temp.team(), format('select public.institution_rule_notes(%L)', pg_temp.inst())) ->> 'result',
  'rejected', 'team member cannot read');
select is(pg_temp.cmd(pg_temp.u('03')::text, format('select public.institution_rule_notes(%L)', pg_temp.u('11'))) -> 'notes',
  '[]'::jsonb, 'another home sees none of these notes');
select is((select count(*)::int from jsonb_array_elements(pg_temp.cmd(pg_temp.u('01')::text,
  format('select public.institution_rule_notes(%L)', pg_temp.inst())) -> 'notes') e
  where (e ->> 'id')::uuid in (pg_temp.id('n1'), pg_temp.id('n2'))), 2, 'planner reads both notes');
select is((select e -> 'effective' from jsonb_array_elements(pg_temp.cmd(pg_temp.lead(),
  format('select public.institution_rule_notes(%L)', pg_temp.inst())) -> 'notes') e where (e ->> 'id')::uuid = pg_temp.id('n1')),
  'false'::jsonb, 'a draft note is not effective');
select throws_ok($$ select pg_temp.act_as('00000000-0000-4000-a000-0000000009e8'); set local role authenticated;
  select count(*) from public.institution_rule_notes $$, '42501', null, 'authenticated cannot read the table directly');
reset role;
select pg_temp.as_owner();

-- 3. not_mappable ------------------------------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.u('02')::text, format('select public.institution_mark_rule_note_not_mappable(%L, %L)',
  pg_temp.inst(), pg_temp.id('n2'))) ->> 'result', 'rejected', 'viewer cannot mark');
select is(pg_temp.cmd(pg_temp.u('03')::text, format('select public.institution_mark_rule_note_not_mappable(%L, %L)',
  pg_temp.u('11'), pg_temp.id('n2'))) ->> 'result', 'not_found', 'lead of another home: the note is not found in her home');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_mark_rule_note_not_mappable(%L, %L)',
  pg_temp.inst(), pg_temp.id('n2'))) ->> 'result', 'ok', 'planner marks a draft not mappable');
select is((select status from public.institution_rule_notes where id = pg_temp.id('n2')), 'not_mappable', 'status not_mappable');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_mark_rule_note_not_mappable(%L, %L)',
  pg_temp.inst(), pg_temp.id('n2'))) ->> 'result', 'duplicate', 'marking again: duplicate');
select is((select count(*)::int from public.institution_audit_events
           where entity_id = pg_temp.id('n2') and command = 'institution_mark_rule_note_not_mappable'), 1, 'one audit row for the mark');

-- 4. the planner never reads a note ------------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_plan(%L, %L, %L)', pg_temp.inst(), pg_temp.d(0), pg_temp.d(6))),
  (select v from snap where k = 'plan0'), 'institution_plan identical with a draft and a not_mappable note');
select is((select count(*)::int from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname in ('public', 'private') and p.prosrc like '%institution_rule_notes%'
             and p.proname not in ('institution_add_rule_note', 'institution_confirm_rule_note_staffing',
                                   'institution_confirm_rule_note_wish', 'institution_mark_rule_note_not_mappable',
                                   'institution_delete_rule_note', 'institution_rule_notes')), 0,
  'no other function (planner, draft, verify, apply) reads the note table');

-- 5. confirm as staffing rule ------------------------------------------------------------------------------------------
create function pg_temp.conf(p_user text, p_note uuid, p_total int, p_grade text, p_count int) returns jsonb language sql as $$
  select pg_temp.cmd(p_user, format('select public.institution_confirm_rule_note_staffing(%L, %L, %L, %L, %s, %L, %s)',
    pg_temp.inst(), p_note, pg_temp.id('st'), pg_temp.id('f'), coalesce(p_total::text, 'null'), p_grade, coalesce(p_count::text, 'null')))
$$;
select is(pg_temp.conf(pg_temp.lead(), pg_temp.id('n1'), 51, null, 0) -> 'problems' ->> 0, 'input_not_valid', 'total 51 refused by the existing check');
select is(pg_temp.conf(pg_temp.lead(), pg_temp.id('n1'), 1, 'nurse_hf_fh', 2) -> 'problems' ->> 0, 'input_not_valid', 'grade count above total refused');
select is(pg_temp.conf(pg_temp.lead(), pg_temp.id('n1'), 2, 'chief', 1) -> 'problems' ->> 0, 'input_not_valid', 'unknown grade refused, never approximated');
select is((select status from public.institution_rule_notes where id = pg_temp.id('n1')), 'draft', 'after refusals the note is still draft');
select is((select count(*)::int from public.institution_staffing_rules where station_id = pg_temp.id('st') and shift_type_id = pg_temp.id('f')),
  0, 'after refusals no rule exists');
select is(pg_temp.conf(pg_temp.u('01')::text, pg_temp.id('n1'), 2, 'nurse_hf_fh', 1) ->> 'result', 'rejected', 'planner cannot confirm a staffing rule');
select is(pg_temp.conf(pg_temp.u('02')::text, pg_temp.id('n1'), 2, 'nurse_hf_fh', 1) ->> 'result', 'rejected', 'viewer cannot confirm');
select is(pg_temp.conf(pg_temp.u('03')::text, pg_temp.id('n1'), 2, 'nurse_hf_fh', 1) ->> 'result', 'rejected', 'lead of another home cannot confirm');
select is(pg_temp.conf(pg_temp.lead(), pg_temp.id('n2'), 2, 'nurse_hf_fh', 1) ->> 'result', 'not_draft', 'a not_mappable note cannot be confirmed');
select is(pg_temp.conf(pg_temp.lead(), pg_temp.id('n1'), 2, 'nurse_hf_fh', 1) ->> 'result', 'ok', 'lead confirms the note as a staffing rule');
select results_eq(format($q$select required_total, required_grade, required_grade_count from public.institution_staffing_rules
  where station_id = %L and shift_type_id = %L$q$, pg_temp.id('st'), pg_temp.id('f')),
  $$values (2, 'nurse_hf_fh'::text, 1)$$, 'exactly one rule with the confirmed values');
select is((select status || '/' || target from public.institution_rule_notes where id = pg_temp.id('n1')), 'confirmed/staffing_rule', 'note confirmed');
select is((select confirmed_values from public.institution_rule_notes where id = pg_temp.id('n1')),
  jsonb_build_object('station_id', pg_temp.id('st'), 'shift_type_id', pg_temp.id('f'), 'required_total', 2,
                     'required_grade', 'nurse_hf_fh', 'required_grade_count', 1), 'snapshot names the written rule');
select is((select count(*)::int from public.institution_audit_events
           where entity_id = pg_temp.id('n1') and command = 'institution_confirm_rule_note_staffing'), 1, 'one audit row for the confirmation');
select ok(exists (select 1 from public.institution_audit_events where institution_id = pg_temp.inst()
           and command = 'institution_set_staffing_rule' and entity_id = pg_temp.id('st')), 'the existing command wrote its own audit row');
select is(pg_temp.conf(pg_temp.lead(), pg_temp.id('n1'), 5, null, 0) ->> 'result', 'duplicate', 'second confirmation (other values): duplicate');
select is((select required_total from public.institution_staffing_rules where station_id = pg_temp.id('st') and shift_type_id = pg_temp.id('f')),
  2, 'duplicate changed nothing');
select is((select count(*)::int from public.institution_audit_events
           where entity_id = pg_temp.id('n1') and command = 'institution_confirm_rule_note_staffing'), 1, 'duplicate wrote no audit row');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_mark_rule_note_not_mappable(%L, %L)',
  pg_temp.inst(), pg_temp.id('n1'))) ->> 'result', 'not_draft', 'a confirmed note cannot be marked not mappable');
select is((select e -> 'effective' from jsonb_array_elements(pg_temp.cmd(pg_temp.lead(),
  format('select public.institution_rule_notes(%L)', pg_temp.inst())) -> 'notes') e where (e ->> 'id')::uuid = pg_temp.id('n1')),
  'true'::jsonb, 'confirmed note is effective');
-- HEIM-DP-R R2 (CGR-315, migration 0201): 2 with one HF -> 3 without a grade drops the HF requirement, i.e. lowers; the
-- plain form sends the confirmation and the value it showed (as the app does), a call without them would be refused.
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, 3, null, 0)',
  pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'))) ->> 'result', 'would_lower',
  'R2 CGR-315: dropping the HF requirement without the confirmation is refused');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, 3, null, 0, true, %L::jsonb)',
  pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'),
  jsonb_build_object('required_total', 2, 'required_grade', 'nurse_hf_fh', 'required_grade_count', 1))) ->> 'result', 'ok',
  'another change in the plain form (confirmed, with the value shown)');
select is((select jsonb_build_object('effective', e -> 'effective', 'current', e -> 'current_rule')
  from jsonb_array_elements(pg_temp.cmd(pg_temp.lead(), format('select public.institution_rule_notes(%L)', pg_temp.inst())) -> 'notes') e
  where (e ->> 'id')::uuid = pg_temp.id('n1')),
  jsonb_build_object('effective', false, 'current', jsonb_build_object('required_total', 3, 'required_grade', null, 'required_grade_count', 0)),
  'after a later change the note is no longer effective and names the current rule');

-- 5b. CGR-305: a confirmation never lowers a rule without a second, explicit confirmation ------------------------------
-- HD-3c-0-S1 (migration 0200): «Senken bestätigen» also sends the value the box showed (p_expected_previous).
create function pg_temp.conf_lower(p_user text, p_note uuid, p_total int, p_grade text, p_count int, p_flag boolean,
                                   p_expected jsonb default null) returns jsonb
language sql as $$
  select pg_temp.cmd(p_user, format('select public.institution_confirm_rule_note_staffing(%L, %L, %L, %L, %s, %L, %s, %L, %L::jsonb)',
    pg_temp.inst(), p_note, pg_temp.id('st'), pg_temp.id('f'), p_total, p_grade, p_count, p_flag, p_expected))
$$;
create function pg_temp.rule_now() returns text language sql as $$
  select concat_ws('|', required_total, coalesce(required_grade, '-'), required_grade_count) from public.institution_staffing_rules
  where station_id = pg_temp.id('st') and shift_type_id = pg_temp.id('f')
$$;
create function pg_temp.set_audits() returns int language sql as $$
  select count(*)::int from public.institution_audit_events
  where institution_id = pg_temp.inst() and command = 'institution_set_staffing_rule' and entity_id = pg_temp.id('st')
$$;
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, 4, %L, 1)',
  pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'), 'nurse_hf_fh')) ->> 'result', 'ok', 'CGR-305: the cell is at 4, one of them HF');
insert into ids values ('k5', gen_random_uuid()), ('k6', gen_random_uuid());
insert into ids select 'n5', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'HD3c0 Am Wochenende zwei, davon eine HF', pg_temp.id('st'), pg_temp.id('f'), pg_temp.id('k5'))) ->> 'note_id')::uuid;
insert into snap values ('audits_before_lower', to_jsonb(pg_temp.set_audits()));
select is(pg_temp.conf_lower(pg_temp.lead(), pg_temp.id('n5'), 2, 'nurse_hf_fh', 1, false),
  jsonb_build_object('result', 'would_lower',
    'previous', jsonb_build_object('required_total', 4, 'required_grade', 'nurse_hf_fh', 'required_grade_count', 1),
    'proposed', jsonb_build_object('required_total', 2, 'required_grade', 'nurse_hf_fh', 'required_grade_count', 1)),
  'CGR-305 (c): confirm 2 without the flag answers would_lower with previous and proposed values');
select is(pg_temp.rule_now(), '4|nurse_hf_fh|1', 'CGR-305 (c): the rule is still 4');
select is((select status from public.institution_rule_notes where id = pg_temp.id('n5')), 'draft', 'would_lower leaves the note draft');
select is(pg_temp.set_audits(), (select (v #>> '{}')::int from snap where k = 'audits_before_lower'),
  'would_lower wrote no audit row of the existing command (nothing written)');
select is((select count(*)::int from public.institution_audit_events
           where entity_id = pg_temp.id('n5') and command = 'institution_confirm_rule_note_staffing'), 0, 'would_lower wrote no confirm audit row');
select is(pg_temp.conf(pg_temp.lead(), pg_temp.id('n5'), 2, 'nurse_hf_fh', 1) ->> 'result', 'would_lower',
  'the old call without the new argument is also refused (default false)');
select is(pg_temp.conf_lower(pg_temp.lead(), pg_temp.id('n5'), 4, 'fage_efz', 1, false) ->> 'result', 'would_lower',
  'another grade instead of the required HF counts as lowering');
select is(pg_temp.conf_lower(pg_temp.lead(), pg_temp.id('n5'), 4, null, 0, false) ->> 'result', 'would_lower',
  'dropping the grade requirement counts as lowering');
select is(pg_temp.conf_lower(pg_temp.lead(), pg_temp.id('n5'), 2, 'nurse_hf_fh', 3, false) -> 'problems' ->> 0, 'input_not_valid',
  'invalid and lower: the existing check answers first, not would_lower');
select is(pg_temp.conf_lower(pg_temp.u('01')::text, pg_temp.id('n5'), 2, 'nurse_hf_fh', 1, true) ->> 'result', 'rejected',
  'a planner cannot lower with the flag');
select is(pg_temp.conf_lower(pg_temp.u('03')::text, pg_temp.id('n5'), 2, 'nurse_hf_fh', 1, true) ->> 'result', 'rejected',
  'a lead of another home cannot lower with the flag');
select is(pg_temp.rule_now(), '4|nurse_hf_fh|1', 'after every refusal the rule is still 4');
-- HD-3c-0-S1 (CGR-308 (b)): the flag alone no longer lowers; the value the box showed must come with it.
select is(pg_temp.conf_lower(pg_temp.lead(), pg_temp.id('n5'), 2, 'nurse_hf_fh', 1, true) ->> 'result', 'stale',
  'HD-3c-0-S1: the flag without the value the box showed is refused as stale (fail closed)');
select is(pg_temp.rule_now(), '4|nurse_hf_fh|1', 'and nothing was written');
select is(pg_temp.conf_lower(pg_temp.lead(), pg_temp.id('n5'), 2, 'nurse_hf_fh', 1, true,
            jsonb_build_object('required_total', 4, 'required_grade', 'nurse_hf_fh', 'required_grade_count', 1)),
  jsonb_build_object('result', 'ok', 'note_id', pg_temp.id('n5'), 'lowered', true,
    'previous', jsonb_build_object('required_total', 4, 'required_grade', 'nurse_hf_fh', 'required_grade_count', 1),
    'values', jsonb_build_object('station_id', pg_temp.id('st'), 'shift_type_id', pg_temp.id('f'), 'required_total', 2,
                                 'required_grade', 'nurse_hf_fh', 'required_grade_count', 1)),
  'CGR-305 (c): with the flag the lead lowers explicitly; the answer names previous and new values');
select is(pg_temp.rule_now(), '2|nurse_hf_fh|1', 'the rule is now 2');
select is((select changed -> 'previous' from public.institution_audit_events
           where entity_id = pg_temp.id('n5') and command = 'institution_confirm_rule_note_staffing'),
  jsonb_build_object('required_total', 4, 'required_grade', 'nurse_hf_fh', 'required_grade_count', 1),
  'CGR-305 (c): the audit row carries previous');
select is((select changed -> 'lowered' from public.institution_audit_events
           where entity_id = pg_temp.id('n5') and command = 'institution_confirm_rule_note_staffing'), 'true'::jsonb,
  'the audit row says the rule was lowered');
insert into ids select 'n6', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'HD3c0 Frueh zwei mit HF wie bisher', pg_temp.id('st'), pg_temp.id('f'), pg_temp.id('k6'))) ->> 'note_id')::uuid;
select is(pg_temp.conf(pg_temp.lead(), pg_temp.id('n6'), 2, 'nurse_hf_fh', 1) - 'note_id' - 'values',
  jsonb_build_object('result', 'ok', 'lowered', false,
    'previous', jsonb_build_object('required_total', 2, 'required_grade', 'nurse_hf_fh', 'required_grade_count', 1)),
  'the same values (staging smoke path 14) confirm without the flag');
select is((select count(*)::int from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.proname = 'institution_confirm_rule_note_staffing'), 1,
  'exactly one version of the confirm command (the 7-argument one is gone)');
select is(pg_temp.conf_lower(pg_temp.lead(), pg_temp.id('n5'), 1, null, 0, true) ->> 'result', 'duplicate',
  'a confirmed note with the flag still answers duplicate and lowers nothing');
select is(pg_temp.rule_now(), '2|nurse_hf_fh|1', 'duplicate with the flag changed nothing');

-- 6. confirm as wish ---------------------------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_wishes(%L, %L)', pg_temp.id('x'),
  '[{"weekday": 5, "kind": "off"}]')) ->> 'result', 'ok', 'existing wish of the person (Friday off)');
insert into snap select 'add3', pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_rule_note(%L, %L, null, null, %L)',
  pg_temp.inst(), 'HD3c0 Xenia mittwochs frei', pg_temp.id('k3')));
insert into ids select 'n3', (v ->> 'note_id')::uuid from snap where k = 'add3';
create function pg_temp.wish(p_user text, p_note uuid, p_staff uuid, p_day int, p_kind text, p_shift uuid) returns jsonb language sql as $$
  select pg_temp.cmd(p_user, format('select public.institution_confirm_rule_note_wish(%L, %L, %L, %s, %L, %L)',
    pg_temp.inst(), p_note, p_staff, coalesce(p_day::text, 'null'), p_kind, p_shift))
$$;
select is(pg_temp.wish(pg_temp.lead(), pg_temp.id('n3'), pg_temp.id('x'), 8, 'off', null) -> 'problems' ->> 0, 'wishes_not_valid', 'weekday 8 refused by the existing check');
select is(pg_temp.wish(pg_temp.lead(), pg_temp.id('n3'), pg_temp.id('x'), 5, 'work', pg_temp.id('f')) -> 'problems' ->> 0, 'wish_conflict',
  'work and off on the same weekday refused');
select is(pg_temp.wish(pg_temp.lead(), pg_temp.id('n3'), pg_temp.id('x2'), 3, 'off', null) -> 'problems' ->> 0, 'staff_not_found',
  'person of another home refused');
select is(pg_temp.wish(pg_temp.u('02')::text, pg_temp.id('n3'), pg_temp.id('x'), 3, 'off', null) ->> 'result', 'rejected', 'viewer cannot confirm a wish');
select is((select status from public.institution_rule_notes where id = pg_temp.id('n3')), 'draft', 'after refusals the wish note is still draft');
select is((select count(*)::int from public.institution_staff_wishes where staff_id = pg_temp.id('x')), 1, 'after refusals the wishes are unchanged');
select is(pg_temp.wish(pg_temp.u('01')::text, pg_temp.id('n3'), pg_temp.id('x'), 3, 'off', null) ->> 'result', 'ok', 'planner confirms the note as a wish');
select results_eq(format($q$select weekday::int, kind from public.institution_staff_wishes where staff_id = %L order by weekday$q$, pg_temp.id('x')),
  $$values (3, 'off'::text), (5, 'off'::text)$$, 'the new wish is added and the existing one kept');
select is((select status || '/' || target from public.institution_rule_notes where id = pg_temp.id('n3')), 'confirmed/staff_wish', 'wish note confirmed');
select is(pg_temp.wish(pg_temp.u('01')::text, pg_temp.id('n3'), pg_temp.id('x'), 4, 'off', null) ->> 'result', 'duplicate', 'second wish confirmation: duplicate');
select is((select count(*)::int from public.institution_staff_wishes where staff_id = pg_temp.id('x')), 2, 'duplicate added no wish');
select is((select e -> 'effective' from jsonb_array_elements(pg_temp.cmd(pg_temp.lead(),
  format('select public.institution_rule_notes(%L)', pg_temp.inst())) -> 'notes') e where (e ->> 'id')::uuid = pg_temp.id('n3')),
  'true'::jsonb, 'confirmed wish note is effective');

-- 7. delete ------------------------------------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.u('02')::text, format('select public.institution_delete_rule_note(%L, %L)', pg_temp.inst(), pg_temp.id('n1'))) ->> 'result',
  'rejected', 'viewer cannot delete');
select is(pg_temp.cmd(pg_temp.u('04')::text, format('select public.institution_delete_rule_note(%L, %L)', pg_temp.inst(), pg_temp.id('n1'))) ->> 'result',
  'rejected', 'client user cannot delete');
select is(pg_temp.cmd(pg_temp.team(), format('select public.institution_delete_rule_note(%L, %L)', pg_temp.inst(), pg_temp.id('n1'))) ->> 'result',
  'rejected', 'team member cannot delete');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_delete_rule_note(%L, %L)', pg_temp.inst(), pg_temp.id('n1'))) ->> 'result',
  'ok', 'lead deletes the confirmed note');
select is((select count(*)::int from public.institution_rule_notes where id = pg_temp.id('n1')), 0, 'the note row is gone');
select is((select count(*)::int from public.institution_staffing_rules where station_id = pg_temp.id('st') and shift_type_id = pg_temp.id('f')),
  1, 'the rule stays');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_delete_rule_note(%L, %L)', pg_temp.inst(), pg_temp.id('n1'))) ->> 'result',
  'not_found', 'deleting again: not_found');
select is((select count(*)::int from public.institution_audit_events
           where entity_id in (pg_temp.id('n1'), pg_temp.id('n2'), pg_temp.id('n3'))
             and (changed::text like '%Fruehdienst%' or changed::text like '%Nachtdienste%' or changed::text like '%mittwochs%'
                  or changed ? 'body')), 0, 'no audit row contains the free text');

-- 8. catalogue ---------------------------------------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.institution_rule_notes'::regclass), 'RLS on');
select ok(not has_table_privilege('authenticated', 'public.institution_rule_notes', 'select, insert, update, delete')
          and not has_table_privilege('anon', 'public.institution_rule_notes', 'select, insert, update, delete'),
  'no table grant to anon or authenticated');
select is((select count(*)::int from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.proname in ('institution_add_rule_note', 'institution_confirm_rule_note_staffing',
             'institution_confirm_rule_note_wish', 'institution_mark_rule_note_not_mappable', 'institution_delete_rule_note',
             'institution_rule_notes') and has_function_privilege('anon', p.oid, 'execute')), 0, 'anon cannot execute any note command');

select * from finish();
rollback;
