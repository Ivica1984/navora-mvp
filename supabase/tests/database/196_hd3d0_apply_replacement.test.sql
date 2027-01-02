-- HD-3d-0 (founder decision 2026-11-30, #1994 7278483686; migration 0197; ADR-240 with the build addendum): the home
-- lead replaces one shift of an absent person with one checked person; one command writes it and releases the shift.
--   * positive: lead and planner; the replacement row is written, the absent person's row is gone, one audit event names
--     both persons, the new and the released shift and the absence; the cell is `ok` again in institution_plan;
--     the night D-1 -> D touching an absence day counts as absent (HD-1 R3);
--   * safe repeat: a second identical call answers already_applied with the same new shift, nothing written twice;
--     another person on a released shift answers stale already_replaced;
--   * planning warnings (brief scope 3): a rest warning is never saved, not even «confirmed»; another warning answers
--     `warning` with its rules and writes nothing, and is saved only when confirmed by name (override_rules, audit codes);
--   * absences: the absences the screen read are required; another set answers stale absence_changed;
--   * move with refill (option b): needs its refill, never confirms a warning, a foreign shift answers stale, a refill that
--     drops the left cell's required grade rolls every row back, a fitting one moves her and fills her place;
--   * negatives (nothing written): same person; a person of another home; an absent replacement; a double-booked
--     replacement; a planning rule (rest) answers stale planning_rule with the rules (no unconfirmed save); a present
--     person's shift and a shift whose absence was removed answer stale not_absent; an active external order answers
--     invalid cell_has_order;
--   * permissions: viewer, a lead of another home, a client user and an unknown id are rejected; anon and public have no
--     execute; security definer, empty search_path, LEAVE1-3 first, the cell lock and the unchanged hand path called.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(66);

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
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a196-0000000000' || n)::uuid $$;
create function pg_temp.d(n int) returns date language sql as $$ select (private.at_zurich(private.now()))::date + 320 + n $$;
create function pg_temp.exp_limits(i uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('min_rest_hours', h.min_rest_hours, 'max_consecutive_days', h.max_consecutive_days,
                            'weekly_target_hours', h.weekly_target_hours) from public.institutions h where h.id = i $exp$;
create function pg_temp.exp_staff(s uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('pensum_pct', p.pensum_pct, 'shift_model', p.shift_model)
  from public.institution_staff p where p.id = s $exp$;

-- planner (01), viewer (02), lead of another home (03), client user of the home's client account (04).
insert into auth.users (id, email) values (pg_temp.u('01'), 'p.hd3d0@navora.test'), (pg_temp.u('02'), 'v.hd3d0@navora.test'),
                                          (pg_temp.u('03'), 'l2.hd3d0@navora.test'), (pg_temp.u('04'), 'k.hd3d0@navora.test');
insert into public.institutions (id, display_name, kind, simulation) values
  (pg_temp.u('11'), 'Testheim HD-3d-0 (synthetisch)', 'home', true);
insert into public.institution_members (institution_id, user_id, role) values
  (pg_temp.inst(), pg_temp.u('01'), 'planner'), (pg_temp.inst(), pg_temp.u('02'), 'viewer'),
  (pg_temp.u('11'), pg_temp.u('03'), 'lead');
insert into public.client_account_members (client_account_id, user_id) values
  ('00000000-0000-4000-a000-0000000003c1', pg_temp.u('04'));

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;
create temp table snap (k text primary key, v jsonb);
grant all on snap to authenticated;
create function pg_temp.s(k text) returns jsonb language sql as $$ select v from snap where snap.k = $1 $$;

select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_planning_limits(%L, 11, 6, 60, %L::jsonb)',
  pg_temp.inst(), pg_temp.exp_limits(pg_temp.inst())));
insert into ids select 'st', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'HD3d0 Station')) ->> 'station_id')::uuid;
insert into ids select 'st2', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'HD3d0 Station 2')) ->> 'station_id')::uuid;
insert into ids select 'f', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'DF', 'HD3d0 Frueh', '07:00', '15:30')) ->> 'shift_type_id')::uuid;
insert into ids select 'n', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'DN', 'HD3d0 Nacht', '22:00', '07:00')) ->> 'shift_type_id')::uuid;
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, 1, null, 0)', pg_temp.inst(),
  pg_temp.id('st'), pg_temp.id('f')));
-- A absent, B busy on station 2, C absent too, R night before (rest), D and E free; X of another home.
insert into ids select k, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3d0 ' || k, 'fage_efz')) ->> 'staff_id')::uuid from unnest(array['A', 'B', 'C', 'R', 'D', 'E']) k;
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_planning(%L, 100, %L, %L::jsonb)',
  pg_temp.id(k), 'any', pg_temp.exp_staff(pg_temp.id(k)))) from unnest(array['A', 'B', 'C', 'R', 'D', 'E']) k;
insert into ids select 'X', (pg_temp.cmd(pg_temp.u('03')::text, format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.u('11'), 'HD3d0 Fremd', 'fage_efz')) ->> 'staff_id')::uuid;

create function pg_temp.assign(who text, st text, sh text, n int) returns uuid language sql as $$
  select (pg_temp.cmd(pg_temp.lead(), format('select public.institution_assign_staff(%L, %L, %L, %L, %L)', pg_temp.inst(),
    pg_temp.id(st), pg_temp.id(sh), pg_temp.d(n), pg_temp.id(who))) ->> 'assignment_id')::uuid $$;
insert into ids values ('a1', pg_temp.assign('A', 'st', 'f', 1)), ('a2', pg_temp.assign('A', 'st', 'f', 2)),
                       ('a3', pg_temp.assign('A', 'st', 'f', 3)), ('a4', pg_temp.assign('A', 'st', 'f', 4)),
                       ('a5', pg_temp.assign('A', 'st', 'n', 5)), ('b1', pg_temp.assign('B', 'st2', 'f', 1)),
                       ('r0', pg_temp.assign('R', 'st2', 'n', 0));
select ok((select count(*) from ids where v is not null) = 18, 'fixtures: stations, shift types, persons, shifts');

-- Absences: A on d1..d3, on d4 and on d6 (the night d5 -> d6 touches it); C on d1.
insert into ids select 'ab1', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_record_absence(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('A'), pg_temp.d(1), pg_temp.d(3), 'vacation')) ->> 'absence_id')::uuid;
insert into ids select 'ab4', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_record_absence(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('A'), pg_temp.d(4), pg_temp.d(4), 'training')) ->> 'absence_id')::uuid;
insert into ids select 'ab6', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_record_absence(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('A'), pg_temp.d(6), pg_temp.d(6), 'absent')) ->> 'absence_id')::uuid;
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_record_absence(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('C'), pg_temp.d(1), pg_temp.d(1), 'absent'));
select ok((select count(*) from ids where k like 'ab%' and v is not null) = 3, 'absences recorded');

create function pg_temp.cell(n int) returns jsonb language sql as $$
  select c from jsonb_array_elements(pg_temp.cmd(pg_temp.lead(), format('select public.institution_plan(%L, %L, %L)',
    pg_temp.inst(), pg_temp.d(n), pg_temp.d(n))) -> 'cells') c
  where c ->> 'station_id' = pg_temp.id('st')::text and c ->> 'shift_type_id' = pg_temp.id('f')::text $$;
select is(pg_temp.cell(1) ->> 'status', 'gap', 'before: the absent person leaves a gap');

-- The absences the screen read for a shift (as the owner), and the call with them.
create function pg_temp.abs_of(asg text) returns uuid[] language sql as $$
  select array_agg(ab.id order by ab.id) from public.institution_assignments x
  join public.institution_shift_types t on t.id = x.shift_type_id
  join public.institution_absences ab on ab.staff_id = x.staff_id
   and daterange(ab.starts_on, ab.ends_on, '[]') && private.institution_shift_days(x.work_date, t.starts_at, t.ends_at)
  where x.id = pg_temp.id(asg) $$;
create function pg_temp.call(p_user text, asg uuid, who uuid, abs uuid[], confirm text[] default null,
                             mv uuid default null, refill uuid default null) returns jsonb language sql as $$
  select pg_temp.cmd(p_user, format('select public.institution_apply_replacement(%L, %L, %L::uuid[], %L::text[], %L, %L, 1, 3)',
    asg, who, abs, confirm, mv, refill)) $$;
create function pg_temp.rep(p_user text, asg text, who text) returns jsonb language sql as $$
  select pg_temp.call(p_user, pg_temp.id(asg), pg_temp.id(who), coalesce(pg_temp.abs_of(asg), array[gen_random_uuid()])) $$;
create function pg_temp.n_asg() returns int language sql as $$
  select count(*)::int from public.institution_assignments where institution_id = pg_temp.inst()
    and work_date between pg_temp.d(0) and pg_temp.d(6) $$;
create function pg_temp.n_ev() returns int language sql as $$
  select count(*)::int from public.institution_audit_events where command = 'institution_apply_replacement'
    and institution_id = pg_temp.inst() $$;
insert into snap values ('n0', to_jsonb(pg_temp.n_asg()));

-- 1. permissions --------------------------------------------------------------------------------------------------------
select is(pg_temp.rep(pg_temp.u('02')::text, 'a1', 'D') ->> 'result', 'rejected', 'viewer is rejected');
select is(pg_temp.rep(pg_temp.u('03')::text, 'a1', 'D') ->> 'result', 'rejected', 'lead of another home is rejected');
select is(pg_temp.rep(pg_temp.u('04')::text, 'a1', 'D') ->> 'result', 'rejected', 'client user is rejected');
select is(pg_temp.call(pg_temp.lead(), gen_random_uuid(), pg_temp.id('D'), array[gen_random_uuid()]) ->> 'result', 'rejected',
  'an unknown shift id is rejected (no oracle)');
select ok(not has_function_privilege('anon', 'public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer)', 'execute'), 'anon: no execute');
select ok(not exists (select 1 from information_schema.routine_privileges where routine_schema = 'public'
  and routine_name = 'institution_apply_replacement' and grantee = 'PUBLIC'), 'public: no execute');
select ok(has_function_privilege('authenticated', 'public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer)', 'execute'), 'authenticated: execute');
select is(pg_temp.n_asg(), (pg_temp.s('n0'))::int, 'nothing written by a refused caller');

-- 2. negatives -----------------------------------------------------------------------------------------------------------
select is(pg_temp.rep(pg_temp.lead(), 'a1', 'A'), '{"result": "invalid", "problems": ["same_person"]}'::jsonb, 'same person refused');
select is(pg_temp.rep(pg_temp.lead(), 'a1', 'X'), '{"result": "invalid", "problems": ["not_found"]}'::jsonb, 'person of another home refused');
select is(pg_temp.rep(pg_temp.lead(), 'a1', 'C'), '{"result": "invalid", "problems": ["staff_absent"]}'::jsonb, 'absent replacement refused');
select is(pg_temp.rep(pg_temp.lead(), 'a1', 'B'), '{"result": "invalid", "problems": ["already_assigned"]}'::jsonb, 'double-booked replacement refused (same shift on another station)');
select is(pg_temp.rep(pg_temp.lead(), 'a1', 'R'), '{"result": "invalid", "problems": ["rest_not_offered"]}'::jsonb,
  'a rest warning is never saved through this command (brief scope 3)');
select is(pg_temp.call(pg_temp.lead(), pg_temp.id('a1'), pg_temp.id('R'), pg_temp.abs_of('a1'), array['rest']),
  '{"result": "invalid", "problems": ["rest_not_offered"]}'::jsonb, 'not even when «confirmed»');
select is(pg_temp.call(pg_temp.lead(), pg_temp.id('a1'), pg_temp.id('D'), pg_temp.abs_of('a1'), array['shift_model']),
  '{"result": "invalid", "problems": ["confirm_not_valid"]}'::jsonb, 'only consecutive, pensum_full, month_target_full can be confirmed');
select is(pg_temp.call(pg_temp.lead(), pg_temp.id('a1'), pg_temp.id('D'), null),
  '{"result": "invalid", "problems": ["absence_ids_missing"]}'::jsonb, 'the absences the screen read are required');
select is(pg_temp.call(pg_temp.lead(), pg_temp.id('a1'), pg_temp.id('D'), array[pg_temp.id('ab4')]),
  '{"result": "stale", "problems": ["absence_changed"]}'::jsonb, 'other absences than now: stale absence_changed');
select is(pg_temp.call(pg_temp.lead(), pg_temp.id('b1'), pg_temp.id('D'), array[pg_temp.id('ab1')]),
  '{"result": "stale", "problems": ["not_absent"]}'::jsonb, 'a present person''s shift is not replaced');
select is(pg_temp.n_asg(), (pg_temp.s('n0'))::int, 'nothing written by a refused replacement');
select ok(exists (select 1 from public.institution_assignments where id = pg_temp.id('a1')), 'the absent shift stays after refusals');
select is(pg_temp.n_ev(), 0, 'no audit event for a refusal');

-- 3. external order on the cell ----------------------------------------------------------------------------------------
insert into snap select 'order', pg_temp.cmd(pg_temp.lead(), format('select public.institution_prepare_gap_order(%L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('st'), pg_temp.id('f'), pg_temp.d(2)));
select is(pg_temp.s('order') ->> 'result', 'ok', 'fixture: an external order prepared for the gap on d2');
select is(pg_temp.rep(pg_temp.lead(), 'a2', 'D'), '{"result": "invalid", "problems": ["cell_has_order"]}'::jsonb,
  'a cell with an active external order is not replaced (no double cover)');
select ok(exists (select 1 from public.institution_assignments where id = pg_temp.id('a2')), 'the shift stays with the order');

-- 4. success (lead) ----------------------------------------------------------------------------------------------------
insert into snap select 'ok1', pg_temp.rep(pg_temp.lead(), 'a1', 'D');
select is(pg_temp.s('ok1') ->> 'result', 'ok', 'lead replaces the absent person');
select is((pg_temp.s('ok1') ->> 'released_assignment_id')::uuid, pg_temp.id('a1'), 'the answer names the released shift');
select ok(not exists (select 1 from public.institution_assignments where id = pg_temp.id('a1')), 'the absent shift is released');
select ok(exists (select 1 from public.institution_assignments where id = (pg_temp.s('ok1') ->> 'assignment_id')::uuid
  and staff_id = pg_temp.id('D') and station_id = pg_temp.id('st') and shift_type_id = pg_temp.id('f') and work_date = pg_temp.d(1)),
  'the replacement is in the same cell');
select is(pg_temp.n_asg(), (pg_temp.s('n0'))::int, 'one row out, one row in');
select is(pg_temp.cell(1) ->> 'status', 'ok', 'after: the cell is ok in institution_plan');
select is((select changed - 'assignment_id' - 'kind' - 'confirmed_rules' - 'moved_from_assignment_id' - 'refill_staff_id'
  - 'refill_assignment_id' - 'option_position' - 'options_shown' from public.institution_audit_events where command = 'institution_apply_replacement'
  and entity_id = pg_temp.id('a1')),
  jsonb_build_object('released_staff_id', pg_temp.id('A'), 'staff_id', pg_temp.id('D'), 'station_id', pg_temp.id('st'),
    'shift_type_id', pg_temp.id('f'), 'work_date', pg_temp.d(1), 'absence_ids', jsonb_build_array(pg_temp.id('ab1'))),
  'one audit event names both persons, the cell and the absence');
select is((select jsonb_build_object('kind', changed -> 'kind', 'pos', changed -> 'option_position', 'shown', changed -> 'options_shown')
  from public.institution_audit_events where command = 'institution_apply_replacement' and entity_id = pg_temp.id('a1')),
  '{"kind": "person", "pos": 1, "shown": 3}'::jsonb, 'the audit event names the kind, the chosen position and the options shown (AUT-282)');
select ok(exists (select 1 from public.institution_audit_events where command = 'institution_assign_staff'
  and entity_id = (pg_temp.s('ok1') ->> 'assignment_id')::uuid), 'the new shift has its hand-path audit event');

-- 5. safe repeat -------------------------------------------------------------------------------------------------------
insert into snap select 'again', pg_temp.rep(pg_temp.lead(), 'a1', 'D');
select is(pg_temp.s('again') ->> 'result', 'already_applied', 'an identical repeat answers already_applied');
select is(pg_temp.s('again') ->> 'assignment_id', pg_temp.s('ok1') ->> 'assignment_id', 'with the same new shift');
select is(pg_temp.rep(pg_temp.lead(), 'a1', 'E'), '{"result": "stale", "problems": ["already_replaced"]}'::jsonb,
  'another person on a released shift: already_replaced');
select is(pg_temp.rep(pg_temp.u('03')::text, 'a1', 'D') ->> 'result', 'rejected', 'the repeat answer is not given to another home');
select is(pg_temp.n_ev(), 1, 'exactly one audit event after the repeats');
select is(pg_temp.n_asg(), (pg_temp.s('n0'))::int, 'nothing written twice');

-- 6. planner, removed absence, night into an absence day --------------------------------------------------------------
select is(pg_temp.rep(pg_temp.u('01')::text, 'a3', 'E') ->> 'result', 'ok', 'planner replaces too');
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_remove_absence(%L)', pg_temp.id('ab4')));
select is(pg_temp.call(pg_temp.lead(), pg_temp.id('a4'), pg_temp.id('D'), array[pg_temp.id('ab4')]),
  '{"result": "stale", "problems": ["not_absent"]}'::jsonb, 'after the absence is removed the shift is not replaced');
select ok(exists (select 1 from public.institution_assignments where id = pg_temp.id('a4')), 'and stays with its person');
insert into snap select 'night', pg_temp.rep(pg_temp.lead(), 'a5', 'D');
select is(pg_temp.s('night') ->> 'result', 'ok', 'the night d5 -> d6 touching the absence day is replaced (HD-1 R3)');
select is((select changed -> 'absence_ids' from public.institution_audit_events where command = 'institution_apply_replacement'
  and entity_id = pg_temp.id('a5')), jsonb_build_array(pg_temp.id('ab6')), 'and names the absence of d6');

-- 8. a planning warning: offered only with its named confirmation (brief scope 3) ----------------------------------------
insert into ids select k, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, null)',
  pg_temp.inst(), 'HD3d0 ' || k, g)) ->> 'staff_id')::uuid
  from (values ('P', 'fage_efz'), ('M1', 'fage_efz'), ('Y1', 'fage_efz'), ('H1', 'nurse_hf_fh')) v(k, g);
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_planning(%L, %s, %L, %L::jsonb)',
  pg_temp.id(k), case when k = 'P' then 10 else 100 end, 'any', pg_temp.exp_staff(pg_temp.id(k))))
  from unnest(array['P', 'M1', 'Y1', 'H1']) k;
insert into ids values ('a7', pg_temp.assign('A', 'st', 'f', 7)), ('a8', pg_temp.assign('A', 'st', 'f', 8)),
                       ('m8', pg_temp.assign('M1', 'st2', 'f', 8));
insert into ids select 'ab7', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_record_absence(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('A'), pg_temp.d(7), pg_temp.d(8), 'vacation')) ->> 'absence_id')::uuid;
select ok((select count(*) from ids where k in ('P', 'M1', 'Y1', 'H1', 'a7', 'a8', 'm8', 'ab7') and v is not null) = 8,
  'fixtures: a person with a small Pensum, a move and its refills');
insert into snap select 'warn', pg_temp.call(pg_temp.lead(), pg_temp.id('a7'), pg_temp.id('P'), pg_temp.abs_of('a7'));
select is(pg_temp.s('warn'), '{"result": "warning", "problems": ["planning_rule"], "rules": ["pensum_full"]}'::jsonb,
  'an unconfirmed warning answers warning with its rules');
select ok(exists (select 1 from public.institution_assignments where id = pg_temp.id('a7'))
  and not exists (select 1 from public.institution_assignments where staff_id = pg_temp.id('P')), 'and writes nothing');
insert into snap select 'conf', pg_temp.call(pg_temp.lead(), pg_temp.id('a7'), pg_temp.id('P'), pg_temp.abs_of('a7'), array['pensum_full']);
select is(pg_temp.s('conf') ->> 'result', 'ok', 'confirmed by name it is saved');
select is((select override_rules from public.institution_assignments where id = (pg_temp.s('conf') ->> 'assignment_id')::uuid),
  array['pensum_full'], 'the new shift carries the confirmed rule (hand path, author and time)');
select is((select changed -> 'confirmed_rules' from public.institution_audit_events where command = 'institution_apply_replacement'
  and entity_id = pg_temp.id('a7')), '["pensum_full"]'::jsonb, 'the audit event carries the confirmed codes');

-- 9. move with refill (option b) --------------------------------------------------------------------------------------
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staffing_rule(%L, %L, %L, 1, %L, 1)', pg_temp.inst(),
  pg_temp.id('st2'), pg_temp.id('f'), 'fage_efz'));
select is(pg_temp.call(pg_temp.lead(), pg_temp.id('a8'), pg_temp.id('M1'), pg_temp.abs_of('a8'), null, pg_temp.id('m8'), null),
  '{"result": "invalid", "problems": ["move_not_valid"]}'::jsonb, 'a move needs its refill');
select is(pg_temp.call(pg_temp.lead(), pg_temp.id('a8'), pg_temp.id('M1'), pg_temp.abs_of('a8'), array['pensum_full'],
  pg_temp.id('m8'), pg_temp.id('Y1')), '{"result": "invalid", "problems": ["move_not_valid"]}'::jsonb, 'a move never confirms a warning');
select is(pg_temp.call(pg_temp.lead(), pg_temp.id('a8'), pg_temp.id('M1'), pg_temp.abs_of('a8'), null, pg_temp.id('b1'), pg_temp.id('Y1')),
  '{"result": "stale", "problems": ["move_gone"]}'::jsonb, 'a move from a shift that is not hers on that day: stale');
select is(pg_temp.call(pg_temp.lead(), pg_temp.id('a8'), pg_temp.id('M1'), pg_temp.abs_of('a8'), null, pg_temp.id('m8'), pg_temp.id('H1')),
  '{"result": "stale", "problems": ["refill_grade"]}'::jsonb, 'a refill that drops the left cell''s required grade: stale');
select ok(exists (select 1 from public.institution_assignments where id = pg_temp.id('m8'))
  and exists (select 1 from public.institution_assignments where id = pg_temp.id('a8'))
  and not exists (select 1 from public.institution_assignments where staff_id = pg_temp.id('H1'))
  and not exists (select 1 from public.institution_assignments where staff_id = pg_temp.id('M1') and station_id = pg_temp.id('st')),
  'and every row of the move is rolled back');
insert into snap select 'move', pg_temp.call(pg_temp.lead(), pg_temp.id('a8'), pg_temp.id('M1'), pg_temp.abs_of('a8'), null,
  pg_temp.id('m8'), pg_temp.id('Y1'));
select is(pg_temp.s('move') ->> 'result', 'ok', 'the move with a fitting refill is written');
select ok(not exists (select 1 from public.institution_assignments where id in (pg_temp.id('a8'), pg_temp.id('m8')))
  and exists (select 1 from public.institution_assignments where staff_id = pg_temp.id('M1') and station_id = pg_temp.id('st')
              and shift_type_id = pg_temp.id('f') and work_date = pg_temp.d(8))
  and exists (select 1 from public.institution_assignments where staff_id = pg_temp.id('Y1') and station_id = pg_temp.id('st2')
              and shift_type_id = pg_temp.id('f') and work_date = pg_temp.d(8)), 'she covers the absent shift, the refill her place');
select is((select jsonb_build_object('kind', changed ->> 'kind', 'from', changed ->> 'moved_from_assignment_id',
  'refill', changed ->> 'refill_staff_id') from public.institution_audit_events
  where command = 'institution_apply_replacement' and entity_id = pg_temp.id('a8')),
  jsonb_build_object('kind', 'move', 'from', pg_temp.id('m8'), 'refill', pg_temp.id('Y1')), 'the audit event names the move');

-- 7. catalogue ---------------------------------------------------------------------------------------------------------
select ok((select prosecdef from pg_proc where oid = 'public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer)'::regprocedure), 'security definer');
select ok((select proconfig from pg_proc where oid = 'public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer)'::regprocedure)
  = array['search_path=""'], 'empty search_path');
select ok(position('perform private.assert_access_open();' in
  (select prosrc from pg_proc where oid = 'public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer)'::regprocedure))
  < position('select * into a' in (select prosrc from pg_proc where oid = 'public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer)'::regprocedure)),
  'LEAVE1-3 before the first read');
select ok((select prosrc from pg_proc where oid = 'public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer)'::regprocedure)
  ~ 'private\.institution_cell_lock\(a\.station_id, a\.shift_type_id, a\.work_date\)', 'takes the plan cell lock');
select ok((select prosrc from pg_proc where oid = 'public.institution_apply_replacement(uuid, uuid, uuid[], text[], uuid, uuid, integer, integer)'::regprocedure)
  ~ 'public\.institution_assign_staff\(a\.institution_id, a\.station_id, a\.shift_type_id, a\.work_date, r\.id,',
  'writes through the unchanged hand path');

select * from finish();
rollback;
