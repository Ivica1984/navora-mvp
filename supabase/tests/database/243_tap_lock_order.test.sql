-- TAP-LOCK-ORDER (CGR-360, brief TAP-LOCK-ORDER.md, ADR-256, migration 0233): the permission check comes before the locks.
-- The crossings themselves need two sessions: scripts/db-concurrency/tap-lock-order.sh (`db` job).
--   A no app role runs the helper · B a refused command holds no lock of the person · C the allowed command holds it (the
--   test would notice) · D the rows are locked too
-- Users: fixture members M1 (the carer), M2 (her colleague), M3 (another team), M9 (administrator), org «Testorganisation
-- S»; seed client …9e8. Clock Mon 2026-11-16 12:00 Zurich. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

select set_config('navora.test_now', '2026-11-16 12:00:00+01', true);
create function pg_temp.m(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a243-0000000000' || n)::uuid $$;
create function pg_temp.t(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-b243-0000000000' || n)::uuid $$;

-- Written without triggers, so that this transaction does not hold M1's person lock before the first command.
set local session_replication_role = replica;
insert into auth.users (id, aud, role, email)
  select pg_temp.m(n), 'authenticated', 'authenticated', 'tap-lock-' || n || '.fixture@navora.test' from unnest(array['01', '02', '03', '09']) n;
insert into public.organization_memberships (organization_id, user_id, role)
  select '00000000-0000-4000-b000-000000000019', pg_temp.m(n), case n when '09' then 'admin' else 'nurse' end
  from unnest(array['01', '02', '03', '09']) n;
insert into public.teams (organization_id, id, name, region, status)
  select '00000000-0000-4000-b000-000000000019', pg_temp.t(n), 'TAP-LOCK T' || n, 'Basel-Landschaft', 'active' from unnest(array['01', '02']) n;
insert into public.team_memberships (team_id, user_id, qualification) values
  (pg_temp.t('01'), pg_temp.m('01'), 'care_assistant'), (pg_temp.t('01'), pg_temp.m('02'), 'care_assistant'),
  (pg_temp.t('02'), pg_temp.m('03'), 'care_assistant');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  values ('00000000-0000-4000-b000-000000000019', pg_temp.m('01'), 'grade', 'fage_efz', 'verified', true, null);
insert into public.team_admission_settings (organization_id, enabled, updated_by) values
  ('00000000-0000-4000-b000-000000000019', true, pg_temp.m('09')) on conflict (organization_id) do update set enabled = true;
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, assigned_team_id,
                          needs_assessment_done_at, medical_order_status)
  values ('00000000-0000-4000-b000-000000000019', pg_temp.t('c1'), 'Synth Sperre', 'Synth', 'Sperre', 'Basel', 'laufend', 'mittel',
          pg_temp.t('01'), now(), 'present');
insert into public.care_visits (organization_id, id, case_id, team_id, responsible_user_id, visit_date, time_start,
                                services_provided, billable, status, planned_minutes_c)
  values ('00000000-0000-4000-b000-000000000019', pg_temp.t('a1'), pg_temp.t('c1'), pg_temp.t('01'), pg_temp.m('01'),
          '2026-11-20', '09:00', array['Grundpflege'], false, 'planned', 30);
set local session_replication_role = origin;

create function pg_temp.person_lock() returns boolean language sql volatile as $$
  select exists (select 1 from pg_locks l, (select hashtextextended('order_take_member:' || pg_temp.m('01')::text, 0) as k) x
    where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.granted
      and ((l.classid::bigint << 32) | l.objid::bigint) = x.k) $$;
create function pg_temp.row_mark() returns text language sql volatile as $$
  select xmax::text || ' ' || ctid::text from public.care_visits where id = pg_temp.t('a1') $$;
-- Runs one command as `actor` (null: as the owner) in a block that is undone, and answers «<result> · person lock <yes|no> ·
-- visit row <touched|free>». A lock on a row is written into its header; an undone one stays there, so it is compared.
create function pg_temp.run(actor text, command text) returns text language plpgsql as $$
declare res text; before_ text := pg_temp.row_mark();
begin
  if pg_temp.person_lock() then return 'the test itself holds the lock'; end if;
  if actor is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.m(actor), 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', pg_temp.m(actor)::text, true);
    set local role authenticated;
  end if;
  execute 'select (' || command || ')::text' into res;
  reset role;
  raise exception using errcode = 'P0099', message = coalesce((case when res like '{%' then res::jsonb ->> 'result' else res end), 'null')
    || ' · person lock ' || case when pg_temp.person_lock() then 'yes' else 'no' end
    || ' · visit row ' || case when pg_temp.row_mark() = before_ then 'free' else 'touched' end;
exception when sqlstate 'P0099' then return sqlerrm;
end $$;
create function pg_temp.cmd(kind text) returns text language sql as $$
  select case kind
    when 'absence' then format('public.record_absence(%L, %L, date %L, date %L, null, null, gen_random_uuid())', pg_temp.t('01'), pg_temp.m('01'), '2026-11-20', '2026-11-20')
    when 'access' then format('public.end_member_access(%L, %L, gen_random_uuid())', pg_temp.m('01'), 'employment_ended')
    when 'remove' then format('public.remove_team_member(%L, %L, %L, gen_random_uuid())', pg_temp.t('01'), pg_temp.m('01'), 'Probe Sperre')
    when 'contract' then format('public.set_member_contract_end(%L, date %L, gen_random_uuid())', pg_temp.m('01'), '2026-11-18')
    when 'close' then format('public.close_case(%L, %L, null, gen_random_uuid())', pg_temp.t('c1'), 'goal_reached') end $$;

-- A. The helper is private.
select ok(not has_function_privilege(r, 'private.lock_member_commitments(uuid)', 'execute'), 'A: ' || r || ' may not run the helper')
from unnest(array['anon', 'authenticated', 'service_role']) r;
select ok(not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                      where p.oid = 'private.lock_member_commitments(uuid)'::regprocedure and a.grantee = 0),
          'A: nor PUBLIC');

-- B. Refused for a missing right: nothing of hers is locked, so nobody without the right can hold up her shifts.
select is(pg_temp.run('03', pg_temp.cmd('absence')), 'rejected · person lock no · visit row free', 'B: an absence by a member of another team');
select is(pg_temp.run('02', pg_temp.cmd('access')), 'rejected · person lock no · visit row free', 'B: end of access by a colleague');
select is(pg_temp.run('02', pg_temp.cmd('remove')), 'rejected · person lock no · visit row free', 'B: removal from the team by a colleague');
select is(pg_temp.run('02', pg_temp.cmd('contract')), 'rejected · person lock no · visit row free', 'B: contract end by a colleague');
select is(pg_temp.run('03', pg_temp.cmd('close')), 'rejected · person lock no · visit row free', 'B: closing the case by a member of another team');

-- C. Control: the same calls by the right person do lock, so B would notice.
select is(pg_temp.run('02', pg_temp.cmd('absence')), 'ok · person lock yes · visit row touched', 'C: an absence recorded by a colleague of her team');
select is(pg_temp.run('09', pg_temp.cmd('access')), 'ok · person lock yes · visit row touched', 'C: end of access by the administrator');
select is(pg_temp.run('09', pg_temp.cmd('remove')), 'ok · person lock yes · visit row touched', 'C: removal by the administrator');
select is(pg_temp.run('09', pg_temp.cmd('close')), 'ok · person lock yes · visit row touched', 'C: closing the case by the administrator');
select is(pg_temp.run('02', pg_temp.cmd('close')), 'ok · person lock yes · visit row touched', 'C: closing the case by her team');

-- D. The helper locks her planned visit from today and her person lock, and changes nothing.
select is(pg_temp.run(null, format('select private.lock_member_commitments(%L)::text', pg_temp.m('01'))), ' · person lock yes · visit row touched', 'D: the helper locks');
select is(pg_temp.run(null, format('select private.lock_member_commitments(%L)::text', pg_temp.m('03'))), ' · person lock no · visit row free', 'D: for another person it locks nothing of hers');
select is(pg_temp.run(null, 'select private.lock_member_commitments(null)::text'), ' · person lock no · visit row free', 'D: without a person it does nothing');
select is((select status || ' ' || (responsible_user_id = pg_temp.m('01')) from public.care_visits where id = pg_temp.t('a1')), 'planned true',
          'D: the visit is unchanged');

select * from finish();
rollback;
