-- HD-3b (brief docs/agents/briefs/HD-3b.md scope (1), (3), (4); migration 0195): the stored proposal and «übernehmen» of a
-- stored proposal with the change log from the difference.
--   * record: lead or planner of the home; every value checked (solver, reason, class counts, rows, period, ids of this
--     home); idempotent on the proposal id (one audit event); viewer, another home, access end refused;
--   * read: rows of the stored proposal in a fixed order; another home answers not_found; viewer refused;
--   * apply: every row still goes through the unchanged institution_apply_draft (hard rules stay: a full cell and a cell
--     without a staffing rule refuse a hand-added row); the difference counts kept / changed / removed / added and
--     counts refusals apart (refused_unchanged, refused_hand); one audit event with counts and changed cells, no free
--     text; a second call answers already_applied and writes nothing; outside the period, another home's proposal, a
--     run id used without the proposal, viewer and access end refused;
--   * catalogue: RLS on, no table grant to the app roles, anon no execute.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(89);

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
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a193-0000000000' || n)::uuid $$;
create function pg_temp.d(n int) returns date language sql as $$ select (private.at_zurich(private.now()))::date + 200 + n $$;

insert into auth.users (id, email) values (pg_temp.u('01'), 'l2.hd3b@navora.test'), (pg_temp.u('02'), 'v.hd3b@navora.test'),
                                          (pg_temp.u('03'), 'p.hd3b@navora.test'), (pg_temp.u('05'), 'l5.hd3b@navora.test');
insert into public.institutions (id, display_name, kind, simulation) values
  (pg_temp.u('11'), 'Testheim HD-3b (synthetisch)', 'home', true);
insert into public.institution_members (institution_id, user_id, role) values
  (pg_temp.u('11'), pg_temp.u('01'), 'lead'), (pg_temp.inst(), pg_temp.u('02'), 'viewer'),
  (pg_temp.inst(), pg_temp.u('03'), 'planner'), (pg_temp.u('11'), pg_temp.u('05'), 'lead');

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;
insert into ids select 'x', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3b Xaver', 'fage_efz')) ->> 'staff_id')::uuid;
insert into ids select 'y', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3b Yara', 'nurse_hf_fh')) ->> 'staff_id')::uuid;
insert into ids select 'z', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3b Zoe', 'fage_efz')) ->> 'staff_id')::uuid;
insert into ids select 'st', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'HD3b Station')) ->> 'station_id')::uuid;
insert into ids select 'f', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'BF', 'HD3b Früh', '07:00', '15:30')) ->> 'shift_type_id')::uuid;
insert into ids select 's', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'BS', 'HD3b Spät', '14:30', '23:00')) ->> 'shift_type_id')::uuid;
insert into ids select 'n', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'BU', 'HD3b ohne Regel', '08:00', '12:00')) ->> 'shift_type_id')::uuid;
insert into ids values ('p1', pg_temp.u('b1')), ('p2', pg_temp.u('b2')), ('p3', pg_temp.u('b3')), ('p4', pg_temp.u('b4')),
                       ('p5', pg_temp.u('b5'));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_class(%L, %L, %L::jsonb)', pg_temp.id('f'), 'early', pg_temp.exp_class(pg_temp.id('f'))));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_class(%L, %L, %L::jsonb)', pg_temp.id('s'), 'late', pg_temp.exp_class(pg_temp.id('s'))));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_planning(%L, 100, %L, %L::jsonb)', pg_temp.id(k), 'any', pg_temp.exp_staff(pg_temp.id(k))))
  from (values ('x'), ('y'), ('z')) v(k);
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_planning_limits(%L, 11, 6, 42, %L::jsonb)', pg_temp.inst(), pg_temp.exp_limits(pg_temp.inst())));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, 2, %L, 1)', pg_temp.inst(),
  pg_temp.id('st'), pg_temp.id('f'), 'nurse_hf_fh'));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, 1, null, 0)', pg_temp.inst(),
  pg_temp.id('st'), pg_temp.id('s')));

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

-- 1. Catalogue -----------------------------------------------------------------------------------------------------------
select has_table('public', 'institution_draft_proposals', 'one stored proposal per click');
select ok((select relrowsecurity from pg_class where oid = 'public.institution_draft_proposals'::regclass), 'RLS is on');
select ok(not has_table_privilege('authenticated', 'public.institution_draft_proposals', 'select')
          and not has_table_privilege('authenticated', 'public.institution_draft_proposals', 'insert')
          and not has_table_privilege('authenticated', 'public.institution_draft_proposals', 'update')
          and not has_table_privilege('authenticated', 'public.institution_draft_proposals', 'delete')
          and not has_table_privilege('anon', 'public.institution_draft_proposals', 'select'),
          'no table grant to the app roles; written only by the commands');
select is(pg_temp.cmd(pg_temp.lead(), format($q$select count(*) from public.institution_draft_proposals$q$)) ->> 'sqlstate', '42501',
          'authenticated cannot read the table directly');
select ok(not has_function_privilege('anon', 'public.institution_record_draft_proposal(uuid, uuid, date, date, text, text, boolean, jsonb, jsonb, integer)', 'execute')
          and not has_function_privilege('anon', 'public.institution_apply_proposal(uuid, uuid, jsonb)', 'execute')
          and not has_function_privilege('anon', 'public.institution_draft_proposal(uuid, uuid)', 'execute'),
          'anon cannot record, read or apply a proposal');
select ok((select bool_and(prosecdef and 'search_path=""' = any(proconfig)) from pg_proc
           where proname in ('institution_record_draft_proposal', 'institution_draft_proposal', 'institution_apply_proposal')),
          'all three are security definer with an empty search_path');
select is((select count(*)::int from pg_proc where proname = 'institution_apply_draft'), 1,
          'institution_apply_draft keeps one definition (no new overload)');

-- 2. Record: checks --------------------------------------------------------------------------------------------------------
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, '[]'::jsonb, solver => 'model') -> 'problems', '["proposal_not_valid"]'::jsonb,
          'an unknown solver is refused');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, '[]'::jsonb, reason => 'because') -> 'problems', '["proposal_not_valid"]'::jsonb,
          'an unknown reason (no free text) is refused');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 40, '[]'::jsonb) -> 'problems', '["proposal_not_valid"]'::jsonb,
          'a period longer than 31 days is refused');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, '[]'::jsonb, ms => -1) -> 'problems', '["proposal_not_valid"]'::jsonb,
          'a negative compute time is refused');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, '[]'::jsonb, ms => null) -> 'problems', '["proposal_not_valid"]'::jsonb,
          'a missing compute time is refused');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, '[]'::jsonb, classes => '{"night": "viele"}') -> 'problems',
          '["class_missing_not_valid"]'::jsonb, 'a class count that is not a number is refused');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, '[]'::jsonb, classes => '{"hf_critical": 1}') -> 'problems',
          '["class_missing_not_valid"]'::jsonb, 'an unknown class key is refused (no clinical label)');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, '[]'::jsonb, classes => '{"night": 1.5}') -> 'problems',
          '["class_missing_not_valid"]'::jsonb, 'a class count must be a whole number');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, jsonb_build_array(pg_temp.dr('x', 'f', 1) || '{"note": "x"}'::jsonb)) -> 'problems',
          '["rows_not_valid"]'::jsonb, 'an unknown row key (no free text) is refused');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, jsonb_build_array(pg_temp.dr('x', 'f', 1), pg_temp.dr('x', 'f', 1))) -> 'problems',
          '["duplicate_row"]'::jsonb, 'a duplicate row is refused');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, jsonb_build_array(pg_temp.dr('x', 'f', 9))) -> 'problems',
          '["outside_period"]'::jsonb, 'a row outside the period is refused');
select is(pg_temp.rec(pg_temp.u('01')::text, 'p1', 1, 7, jsonb_build_array(pg_temp.dr('x', 'f', 1)), pg_temp.u('11')) -> 'problems',
          '["not_found"]'::jsonb, 'a row with a person of another home is refused');
select is(pg_temp.rec(pg_temp.u('02')::text, 'p1', 1, 7, '[]'::jsonb) ->> 'result', 'rejected', 'a viewer cannot record');
select is(pg_temp.rec(pg_temp.u('01')::text, 'p1', 1, 7, '[]'::jsonb) ->> 'result', 'rejected', 'the lead of another home cannot record');
select ok(not exists (select 1 from public.institution_draft_proposals where id = pg_temp.id('p1')), 'nothing was recorded so far');

-- 3. Record and read -----------------------------------------------------------------------------------------------------
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, jsonb_build_array(pg_temp.dr('x', 'f', 1), pg_temp.dr('y', 'f', 1), pg_temp.dr('z', 's', 3))) ->> 'result',
          'ok', 'the lead records a proposal of three rows');
select is(pg_temp.rec(pg_temp.lead(), 'p1', 1, 7, '[]'::jsonb) ->> 'already_recorded', 'true', 'a repeat with the same id answers from the record');
select is(pg_temp.audits('institution_record_draft_proposal', 'p1'), 1, 'one audit event, not two');
select ok((select changed::text from public.institution_audit_events
           where command = 'institution_record_draft_proposal' and entity_id = pg_temp.id('p1'))
          !~ (pg_temp.id('x')::text || '|' || pg_temp.id('y')::text || '|' || pg_temp.id('z')::text),
          'the record audit event names no person');
select is(pg_temp.rec(pg_temp.u('01')::text, 'p1', 1, 7, '[]'::jsonb, pg_temp.u('11')) -> 'problems', '["proposal_id_used"]'::jsonb,
          'a proposal id of another home is refused');
select is(jsonb_array_length(pg_temp.read(pg_temp.lead(), 'p1') -> 'rows'), 3, 'the read returns the three stored rows');
select is(pg_temp.read(pg_temp.lead(), 'p1') -> 'rows' -> 0 ->> 'staff_id',
          least(pg_temp.id('x')::text, pg_temp.id('y')::text), 'rows come back in a fixed order (date, station, type, person)');
select is(pg_temp.read(pg_temp.lead(), 'p1') ->> 'solver', 'optimizer', 'the read names the solver');
select is(pg_temp.read(pg_temp.lead(), 'p1') ->> 'compute_ms', '120', 'and the measured compute time');
select is(pg_temp.read(pg_temp.lead(), 'p1') ->> 'applied', 'false', 'not applied yet');
select is(pg_temp.read(pg_temp.u('02')::text, 'p1') ->> 'result', 'rejected', 'a viewer cannot read a proposal');
select is(pg_temp.read(pg_temp.u('01')::text, 'p1', pg_temp.u('11')) ->> 'result', 'not_found', 'another home does not see it');
select is(pg_temp.rec(pg_temp.u('03')::text, 'p4', 20, 26, jsonb_build_array(pg_temp.dr('x', 'f', 20))) ->> 'result', 'ok',
          'a planner of the home can record');

-- 4. Apply with hand changes: kept 1, changed 1, removed 1, added 1 ----------------------------------------------------
select is(pg_temp.app(pg_temp.lead(), 'p1', jsonb_build_array(pg_temp.dr('x', 'f', 9))) -> 'problems', '["outside_proposal"]'::jsonb,
          'a hand row outside the proposal period is refused');
select ok(not exists (select 1 from public.institution_draft_runs where id = pg_temp.id('p1')), 'and nothing was written');
select is(pg_temp.app(pg_temp.u('02')::text, 'p1', jsonb_build_array(pg_temp.dr('y', 'f', 1))) ->> 'result', 'rejected',
          'a viewer cannot apply');
select is(pg_temp.app(pg_temp.u('01')::text, 'p1', jsonb_build_array(pg_temp.dr('y', 'f', 1)), pg_temp.u('11')) -> 'problems',
          '["proposal_not_found"]'::jsonb, 'the lead of another home does not find the proposal under her home');
select is(pg_temp.app(pg_temp.u('01')::text, 'p1', jsonb_build_array(pg_temp.dr('y', 'f', 1))) ->> 'result', 'rejected',
          'and cannot apply it under this home');
select is(pg_temp.app(pg_temp.lead(), 'p1', jsonb_build_array(pg_temp.dr('y', 'f', 1), pg_temp.dr('z', 'f', 1), pg_temp.dr('x', 's', 5))) - 'assignment_ids',
          jsonb_build_object('result', 'ok', 'apply_id', pg_temp.id('p1'), 'applied', 3, 'refused', '[]'::jsonb,
                             'diff', jsonb_build_object('kept', 1, 'changed', 1, 'removed', 1, 'added', 1,
                                                        'refused_unchanged', 0, 'refused_hand', 0)),
          'apply: Zoe instead of Xaver (changed), the late row removed, a late row added, Yara kept');
select ok(pg_temp.has('y', 'f', 1) and pg_temp.has('z', 'f', 1) and pg_temp.has('x', 's', 5)
          and not pg_temp.has('x', 'f', 1) and not pg_temp.has('z', 's', 3), 'the plan holds the sent rows, not the proposal');
select is(pg_temp.audits('institution_apply_proposal', 'p1'), 1, 'one proposal audit event');
select is(pg_temp.audits('institution_apply_draft', 'p1'), 1, 'and the batch event of institution_apply_draft as before');
select is((select (changed ->> 'changed')::int + (changed ->> 'removed')::int + (changed ->> 'added')::int
           from public.institution_audit_events where command = 'institution_apply_proposal' and entity_id = pg_temp.id('p1')),
          3, 'the audit event counts the three hand changes');
select is((select jsonb_array_length(changed -> 'changed_cells') from public.institution_audit_events
           where command = 'institution_apply_proposal' and entity_id = pg_temp.id('p1')), 3,
          'and names the three changed cells');
select ok((select (select bool_and(k in ('kept', 'changed', 'removed', 'added', 'refused_unchanged', 'refused_hand', 'provenance',
                                         'solver', 'reason', 'class_held', 'changed_cells'))
                   from jsonb_object_keys(changed) k)
           from public.institution_audit_events where command = 'institution_apply_proposal' and entity_id = pg_temp.id('p1')),
          'no other key in the audit event (no free text per change)');
select is(pg_temp.read(pg_temp.lead(), 'p1') ->> 'applied', 'true', 'the proposal is marked applied');

-- 5. Second tab / repeat ---------------------------------------------------------------------------------------------------
select is(pg_temp.n_assign(), 3, 'three assignments so far');
select is(pg_temp.app(pg_temp.lead(), 'p1', jsonb_build_array(pg_temp.dr('x', 'f', 2))) ->> 'result', 'already_applied',
          'a second call answers already_applied');
select is(pg_temp.app(pg_temp.lead(), 'p1', jsonb_build_array(pg_temp.dr('x', 'f', 2))) -> 'diff' ->> 'changed', '1',
          'with the stored difference');
select ok(pg_temp.n_assign() = 3 and pg_temp.audits('institution_apply_proposal', 'p1') = 1, 'and writes nothing');

-- 6. Hard rules stay: hand-added rows the database refuses, counted apart from hand changes ------------------------------
-- Deterministic setup (the database checks rows in staff-id order, and ids are random): the late cell of day 11 is
-- already full by a stored hand assignment before «übernehmen».
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_assign_staff(%L, %L, %L, %L, %L, null)', pg_temp.inst(),
            pg_temp.id('st'), pg_temp.id('s'), pg_temp.d(11), pg_temp.id('x'))) ->> 'result', 'ok', 'the late cell of day 11 is full');
select is(pg_temp.rec(pg_temp.lead(), 'p2', 10, 16, jsonb_build_array(pg_temp.dr('x', 'f', 10), pg_temp.dr('y', 'f', 10))) ->> 'result',
          'ok', 'a second proposal');
select is(pg_temp.app(pg_temp.lead(), 'p2', jsonb_build_array(pg_temp.dr('x', 'f', 10), pg_temp.dr('y', 'f', 10),
                                                              pg_temp.dr('z', 's', 11), pg_temp.dr('z', 'n', 12))) -> 'diff',
          jsonb_build_object('kept', 2, 'changed', 0, 'removed', 0, 'added', 2, 'refused_unchanged', 0, 'refused_hand', 2),
          'a person in a full late cell and a row without a staffing rule are added by hand and refused by the database');
select ok(not pg_temp.has('z', 's', 11) and not pg_temp.has('z', 'n', 12) and pg_temp.has('x', 'f', 10) and pg_temp.has('y', 'f', 10),
          'the refused rows stay gaps; the kept rows are saved');
select is((select string_agg(x ->> 'reason', ',' order by x ->> 'reason') from public.institution_draft_runs r,
             jsonb_array_elements(r.refused) x where r.id = pg_temp.id('p2')), 'cell_full,no_staffing_rule',
          'each refusal keeps its reason (no override of a hard rule in the batch)');

-- 6b. Missing qualification and the weekly budget (R-h) stay hard for a hand-added row -------------------------------------
-- The early cell of day 14 holds two FaGe (stored): the total is met and only the HF is missing, so another FaGe added by
-- hand is refused (cell_full: not the required grade). Zoe gets Pensum 10 % (4.2 h of 42 h a week) after her stored
-- shift, so one more early shift that week breaks R-h and is refused as a planning rule (no confirmation in the batch).
insert into ids select 'w', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3b Wanda', 'fage_efz')) ->> 'staff_id')::uuid;
insert into ids values ('p6', pg_temp.u('b6'));
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_planning(%L, 100, %L, %L::jsonb)', pg_temp.id('w'), 'any', pg_temp.exp_staff(pg_temp.id('w'))));
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_assign_staff(%L, %L, %L, %L, %L, null)', pg_temp.inst(),
            pg_temp.id('st'), pg_temp.id('f'), pg_temp.d(14), pg_temp.id(k))) ->> 'result', 'ok', 'stored FaGe ' || k || ' on day 14')
  from (values ('x'), ('z')) v(k);
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_planning(%L, 10, %L, %L::jsonb)', pg_temp.id('z'), 'any', pg_temp.exp_staff(pg_temp.id('z'))));
select is(pg_temp.rec(pg_temp.lead(), 'p6', 13, 19, jsonb_build_array(pg_temp.dr('y', 'f', 13))) ->> 'result', 'ok', 'a proposal for the next week');
select is(pg_temp.app(pg_temp.lead(), 'p6', jsonb_build_array(pg_temp.dr('y', 'f', 13), pg_temp.dr('w', 'f', 14), pg_temp.dr('z', 'f', 16))) -> 'diff',
          jsonb_build_object('kept', 1, 'changed', 0, 'removed', 0, 'added', 2, 'refused_unchanged', 0, 'refused_hand', 2),
          'a FaGe where only the HF is missing and a shift over Zoe''s weekly budget, both added by hand, are refused');
select is((select string_agg(x ->> 'reason', ',' order by x ->> 'reason') from public.institution_draft_runs r,
             jsonb_array_elements(r.refused) x where r.id = pg_temp.id('p6')), 'cell_full,planning_rule',
          'the missing grade keeps the cell closed for another grade, and R-h is not overridden in the batch');
select ok(not pg_temp.has('w', 'f', 14) and not pg_temp.has('z', 'f', 16) and pg_temp.has('y', 'f', 13),
          'both stay gaps; the kept row is saved');

-- 7. A run id used without the proposal (direct call): the proposal closes, the difference stays unknown --------------------
select is(pg_temp.rec(pg_temp.lead(), 'p3', 24, 26, jsonb_build_array(pg_temp.dr('y', 'f', 24))) ->> 'result', 'ok', 'a third proposal');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_apply_draft(%L, %L, %L::jsonb)', pg_temp.inst(), pg_temp.id('p3'),
            jsonb_build_array(pg_temp.dr('y', 'f', 24)))) ->> 'result', 'ok', 'its id used directly as an apply id');
select is(pg_temp.app(pg_temp.lead(), 'p3', jsonb_build_array(pg_temp.dr('y', 'f', 24))) ->> 'result', 'already_applied',
          'the proposal answers already_applied');
select ok(pg_temp.read(pg_temp.lead(), 'p3') ->> 'applied' = 'true' and pg_temp.read(pg_temp.lead(), 'p3') -> 'diff' = 'null'::jsonb,
          'closed, with an unknown difference');

-- 7b. A stale proposal (review 7267669143 (1)): an absence is entered after «Plan vorschlagen», and the proposal is taken
-- over unchanged. The database refuses the row it no longer allows; the difference counts it as refused_unchanged, it
-- stays «kept» (the lead did not touch it) and is no hand change.
insert into ids values ('p7', pg_temp.u('b7')), ('p8', pg_temp.u('b8')), ('p9', pg_temp.u('b9')), ('pa', pg_temp.u('ba')),
                       ('pb', pg_temp.u('bb'));
select is(pg_temp.rec(pg_temp.lead(), 'p7', 30, 36, jsonb_build_array(pg_temp.dr('y', 'f', 30), pg_temp.dr('x', 'f', 31))) ->> 'result',
          'ok', 'a proposal for a later week');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_record_absence(%L, %L, %L, %L, %L)', pg_temp.inst(),
            pg_temp.id('x'), pg_temp.d(31), pg_temp.d(31), 'absent')) ->> 'result', 'ok',
          'after the proposal, Xaver is entered as absent on day 31');
select is(pg_temp.app(pg_temp.lead(), 'p7', jsonb_build_array(pg_temp.dr('y', 'f', 30), pg_temp.dr('x', 'f', 31))) -> 'diff',
          jsonb_build_object('kept', 2, 'changed', 0, 'removed', 0, 'added', 0, 'refused_unchanged', 1, 'refused_hand', 0),
          'taken over unchanged: the row of the absent person is refused and counted as refused_unchanged, not as a hand change');
select ok(pg_temp.has('y', 'f', 30) and not pg_temp.has('x', 'f', 31), 'the absent person is not planned; the other row is saved');
select is(pg_temp.read(pg_temp.lead(), 'p7') -> 'diff' ->> 'refused_unchanged', '1', 'the stored difference keeps the count');

-- 7c. Only the newest proposal of a home and period can be taken over (review 7267669143 (3)) -------------------------------
select is(pg_temp.rec(pg_temp.lead(), 'p8', 50, 56, jsonb_build_array(pg_temp.dr('y', 'f', 50))) ->> 'result', 'ok', 'an older proposal');
select is(pg_temp.rec(pg_temp.lead(), 'p9', 50, 56, jsonb_build_array(pg_temp.dr('y', 'f', 51))) ->> 'result', 'ok',
          'a newer proposal of the same week (in the same transaction: the order is the insert sequence, not the clock)');
select is(pg_temp.read(pg_temp.lead(), 'p8') ->> 'newer_proposal_id', pg_temp.id('p9')::text, 'the older one names the newer one');
select is(pg_temp.read(pg_temp.lead(), 'p9') -> 'newer_proposal_id', 'null'::jsonb, 'the newest one names none');
select is(pg_temp.app(pg_temp.lead(), 'p8', jsonb_build_array(pg_temp.dr('y', 'f', 50))) -> 'problems', '["proposal_superseded"]'::jsonb,
          'the older proposal cannot be taken over');
select ok(not pg_temp.has('y', 'f', 50) and not exists (select 1 from public.institution_draft_runs where id = pg_temp.id('p8'))
          and pg_temp.read(pg_temp.lead(), 'p8') ->> 'applied' = 'false' and pg_temp.audits('institution_apply_proposal', 'p8') = 0,
          'and nothing was written: no row, no run, no audit event, the proposal stays open');
select is(pg_temp.app(pg_temp.lead(), 'p9', jsonb_build_array(pg_temp.dr('y', 'f', 51))) ->> 'result', 'ok', 'the newest one is taken over');
select is(pg_temp.rec(pg_temp.lead(), 'pa', 50, 56, '[]'::jsonb) ->> 'result', 'ok', 'a third proposal of the same week after it');
select is(pg_temp.app(pg_temp.lead(), 'p9', jsonb_build_array(pg_temp.dr('y', 'f', 51))) ->> 'result', 'already_applied',
          'a retry of the applied proposal still answers already_applied, even with a newer one');
select is(pg_temp.app(pg_temp.lead(), 'p8', jsonb_build_array(pg_temp.dr('y', 'f', 50))) -> 'problems', '["proposal_superseded"]'::jsonb,
          'the oldest stays refused');
-- HD-3b-F-MONAT (migration 0199): an OVERLAPPING newer proposal replaces too (pgTAP 198); a disjoint one does not.
select is(pg_temp.rec(pg_temp.lead(), 'pb', 57, 63, '[]'::jsonb) ->> 'result', 'ok', 'a proposal of a disjoint period');
select is(pg_temp.read(pg_temp.lead(), 'pa') -> 'newer_proposal_id', 'null'::jsonb, 'does not replace one of a disjoint period');

-- 7d. Defense in depth (review 7267669143 (2)): the run of an applied proposal is read for this home only. Forged state as
-- the test owner (not reachable through the commands): an applied proposal whose id names a run of another home.
insert into ids values ('pc', pg_temp.u('bc'));
select is(pg_temp.rec(pg_temp.lead(), 'pc', 60, 60, '[]'::jsonb) ->> 'result', 'ok', 'an empty proposal');
update public.institution_draft_proposals set applied_at = private.now() where id = pg_temp.id('pc');
insert into public.institution_draft_runs (id, institution_id, rows_offered, rows_applied, refused)
  values (pg_temp.id('pc'), pg_temp.u('11'), 1, 0, jsonb_build_array(jsonb_build_object('staff_id', pg_temp.u('99'), 'reason', 'cell_full')));
select is(pg_temp.app(pg_temp.lead(), 'pc', '[]'::jsonb) - 'diff',
          jsonb_build_object('result', 'already_applied', 'apply_id', pg_temp.id('pc'), 'applied', 0, 'refused', '[]'::jsonb),
          'the answer carries nothing of the other home''s run');

-- 8. Access end (LEAVE1-3) ---------------------------------------------------------------------------------------------------
select is(pg_temp.rec(pg_temp.u('01')::text, 'p5', 40, 40, '[]'::jsonb, pg_temp.u('11'), classes => '{}') ->> 'result', 'ok',
          'an empty proposal of the other home');
insert into public.organization_memberships (organization_id, user_id, role) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('05'), 'nurse');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('05'), 'ended', 'employment_ended', pg_temp.u('01'));
select is(pg_temp.app(pg_temp.u('05')::text, 'p5', '[]'::jsonb, pg_temp.u('11')) ->> 'sqlstate', '42501',
          'after the access end apply raises access_ended');
select is(pg_temp.rec(pg_temp.u('05')::text, 'p5', 40, 40, '[]'::jsonb, pg_temp.u('11'), classes => '{}') ->> 'sqlstate', '42501',
          'and record raises access_ended');

select * from finish();
rollback;
