-- HEIM-ACL (founder decision 2026-12-02, #1994 7350679433; migration 0202): a station lead and a staff member see only
-- their own station; the home lead sees every station and gives or withdraws a station access by e-mail.
--   * access: only the lead gives (station_lead, staff), changes and withdraws a station access; a home-wide role is
--     never given or withdrawn here; unknown, unconfirmed, team-member and own accounts get one neutral answer; a
--     station of another home is not found; the table refuses a station role without a station and a home role with one;
--   * reading: institution_plan gives a station lead and a staff member only their station (stations, cells, staff,
--     absences); a staff member reads without colleagues' Pensum, shift model, monthly targets, wishes or rule codes;
--     the home lead reads every station; without a role list is_institution_member admits only home-wide roles;
--   * writing: a station lead assigns, unassigns and records or removes absences only in her station and only for its
--     people; a staff member never writes; every lead or planner function stays closed to both station roles;
--   * withdrawal: the next read of a withdrawn person is refused; each change is audited with the lead as actor;
--   * grants: anon and public have no execute on the three new commands.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(70);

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
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a203-0000000000' || n)::uuid $$;
create function pg_temp.d(n int) returns date language sql as $$ select (private.at_zurich(private.now()))::date + 330 + n $$;
create function pg_temp.exp_staff(s uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('pensum_pct', p.pensum_pct, 'shift_model', p.shift_model)
  from public.institution_staff p where p.id = s $exp$;
create function pg_temp.exp_limits(i uuid) returns jsonb language sql as $exp$
  select jsonb_build_object('min_rest_hours', h.min_rest_hours, 'max_consecutive_days', h.max_consecutive_days,
                            'weekly_target_hours', h.weekly_target_hours) from public.institutions h where h.id = i $exp$;

-- 01 station lead A, 02 staff A, 03 station lead B, 04 planner, 05 unconfirmed account, 06 team nurse, 07 other home's lead.
insert into auth.users (id, email, email_confirmed_at) values
  (pg_temp.u('01'), 'sl-a.acl@navora.test', private.now()), (pg_temp.u('02'), 'ma-a.acl@navora.test', private.now()),
  (pg_temp.u('03'), 'sl-b.acl@navora.test', private.now()), (pg_temp.u('04'), 'pl.acl@navora.test', private.now()),
  (pg_temp.u('05'), 'unconfirmed.acl@navora.test', null), (pg_temp.u('06'), 'nurse.acl@navora.test', private.now()),
  (pg_temp.u('07'), 'l2.acl@navora.test', private.now());
insert into public.institution_members (institution_id, user_id, role) values (pg_temp.inst(), pg_temp.u('04'), 'planner');
insert into public.organization_memberships (organization_id, user_id, role) values
  ('00000000-0000-4000-b000-000000000019', pg_temp.u('06'), 'nurse');
insert into public.institutions (id, display_name, kind, simulation) values
  (pg_temp.u('11'), 'Testheim ACL 2 (synthetisch)', 'home', true);
insert into public.institution_members (institution_id, user_id, role) values (pg_temp.u('11'), pg_temp.u('07'), 'lead');
insert into public.institution_stations (id, institution_id, name) values (pg_temp.u('12'), pg_temp.u('11'), 'ACL fremd');

create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.id(k text) returns uuid language sql as $$ select v from ids where ids.k = $1 $$;
create temp table r (k text primary key, v jsonb);
grant all on r to authenticated;
create function pg_temp.r(k text) returns jsonb language sql as $$ select v from r where r.k = $1 $$;

select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_planning_limits(%L, 11, 6, 60, %L::jsonb)',
  pg_temp.inst(), pg_temp.exp_limits(pg_temp.inst())));
insert into ids select k, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_station(%L, %L)',
  pg_temp.inst(), 'ACL Station ' || k)) ->> 'station_id')::uuid from unnest(array['SA', 'SB']) k;
insert into ids select 'f', (pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_shift_type(%L, %L, %L, %L, %L)',
  pg_temp.inst(), 'AF', 'ACL Frueh', '07:00', '15:30')) ->> 'shift_type_id')::uuid;
insert into ids select k, (pg_temp.cmd(pg_temp.lead(), format('select public.institution_add_staff(%L, %L, %L, %L)',
  pg_temp.inst(), 'ACL Person ' || k, 'fage_efz', pg_temp.id(s))) ->> 'staff_id')::uuid
  from (values ('a1', 'SA'), ('b1', 'SB')) v(k, s);
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_set_staff_planning(%L, 100, %L, %L::jsonb)',
  pg_temp.id(k), 'any', pg_temp.exp_staff(pg_temp.id(k)))) from unnest(array['a1', 'b1']) k;
insert into r select 'abs_b1', pg_temp.cmd(pg_temp.lead(), format('select public.institution_record_absence(%L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('b1'), pg_temp.d(5), pg_temp.d(6)));
-- a1 (A) is on vacation on day 12; b1 (B) is lent to station A on day 4 by the lead (criterion 6).
select pg_temp.cmd(pg_temp.lead(), format('select public.institution_record_absence(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('a1'), pg_temp.d(12), pg_temp.d(12), 'vacation'));
insert into r select 'lent_b1', pg_temp.cmd(pg_temp.lead(), format('select public.institution_assign_staff(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('SA'), pg_temp.id('f'), pg_temp.d(4), pg_temp.id('b1')));

-- 1. Access --------------------------------------------------------------------------------------------------------------
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  ' SL-A.acl@navora.test ', 'station_lead', pg_temp.id('SA'))) ->> 'result', 'ok', 'lead gives station lead A (e-mail trimmed, any case)');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'ma-a.acl@navora.test', 'staff', pg_temp.id('SA'))) ->> 'result', 'ok', 'lead gives staff A');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'sl-b.acl@navora.test', 'station_lead', pg_temp.id('SB'))) ->> 'result', 'ok', 'lead gives station lead B');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'ma-a.acl@navora.test', 'staff', pg_temp.id('SA'))) ->> 'changed', 'false', 'the same access again changes nothing');
select is(pg_temp.cmd(pg_temp.u('04')::text, format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'l2.acl@navora.test', 'staff', pg_temp.id('SA'))) ->> 'result', 'rejected', 'a planner cannot give access');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'l2.acl@navora.test', 'staff', pg_temp.id('SA'))) ->> 'result', 'rejected', 'a station lead cannot give access');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'pl.acl@navora.test', 'staff', pg_temp.id('SA'))) #>> '{problems,0}', 'has_home_role', 'a home-wide role is never changed here');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'nobody.acl@navora.test', 'staff', pg_temp.id('SA'))) #>> '{problems,0}', 'account_not_available', 'unknown account: neutral answer');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'unconfirmed.acl@navora.test', 'staff', pg_temp.id('SA'))) #>> '{problems,0}', 'account_not_available', 'unconfirmed account: same answer');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'nurse.acl@navora.test', 'staff', pg_temp.id('SA'))) #>> '{problems,0}', 'account_not_available', 'team member: same answer');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'l2.acl@navora.test', 'staff', pg_temp.id('SA'))) #>> '{problems,0}', 'account_not_available', 'member of another home: same answer');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  (select email from auth.users where id = pg_temp.lead()::uuid), 'staff', pg_temp.id('SA'))) #>> '{problems,0}',
  'account_not_available', 'the lead cannot give herself a station role');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'nobody.acl@navora.test', 'lead', pg_temp.id('SA'))) #>> '{problems,0}', 'role_not_valid', 'only the two station roles');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_grant_access(%L, %L, %L, %L)', pg_temp.inst(),
  'nobody.acl@navora.test', 'staff', pg_temp.u('12'))) #>> '{problems,0}', 'not_found', 'a station of another home is not found');
select throws_ok(format($$insert into public.institution_members (institution_id, user_id, role) values (%L, %L, 'staff')$$,
  pg_temp.inst(), pg_temp.u('05')), '23514', null, 'the table refuses a station role without a station');
select throws_ok(format($$insert into public.institution_members (institution_id, user_id, role, station_id)
  values (%L, %L, 'planner', %L)$$, pg_temp.inst(), pg_temp.u('05'), pg_temp.id('SA')), '23514', null,
  'the table refuses a home-wide role with a station');
select throws_ok(format($$insert into public.institution_members (institution_id, user_id, role, station_id)
  values (%L, %L, 'staff', %L)$$, pg_temp.inst(), pg_temp.u('05'), pg_temp.u('12')), '23503', null,
  'the table refuses a station of another home');

-- 2. Reading -------------------------------------------------------------------------------------------------------------
insert into r select k, pg_temp.cmd(u, format('select public.institution_plan(%L, %L, %L)', pg_temp.inst(), pg_temp.d(0), pg_temp.d(13)))
  from (values ('plan_sa', pg_temp.u('01')::text), ('plan_ma', pg_temp.u('02')::text), ('plan_sb', pg_temp.u('03')::text),
               ('plan_lead', pg_temp.lead())) v(k, u);
select is(pg_temp.r('plan_sa') ->> 'result', 'ok', 'station lead A reads the plan');
select is((select jsonb_agg(s ->> 'id') from jsonb_array_elements(pg_temp.r('plan_sa') -> 'stations') s),
  jsonb_build_array(pg_temp.id('SA')), 'station lead A sees only station A');
select is((select count(*)::int from jsonb_array_elements(pg_temp.r('plan_sa') -> 'cells') c
           where c ->> 'station_id' <> pg_temp.id('SA')::text), 0, 'station lead A gets no cell of another station');
select ok((select count(*) from jsonb_array_elements(pg_temp.r('plan_sa') -> 'cells')) = 14, 'station lead A gets her 14 cells');
select ok(exists (select 1 from jsonb_array_elements(pg_temp.r('plan_sa') -> 'staff') p where p ->> 'id' = pg_temp.id('a1')::text)
          and not exists (select 1 from jsonb_array_elements(pg_temp.r('plan_sa') -> 'staff') p
                          where coalesce(p ->> 'home_station_id', '') <> pg_temp.id('SA')::text),
  'station lead A sees only the people of station A');
select ok(exists (select 1 from jsonb_array_elements(pg_temp.r('plan_sa') -> 'absences') a where a ->> 'staff_id' = pg_temp.id('a1')::text)
          and not exists (select 1 from jsonb_array_elements(pg_temp.r('plan_sa') -> 'absences') a where a ->> 'staff_id' = pg_temp.id('b1')::text),
  'station lead A sees her person''s absence, not the absence of a person of B');
select is(pg_temp.r('lent_b1') ->> 'result', 'ok', 'the lead lends b1 of station B to station A (setup)');
select is((select jsonb_agg(jsonb_build_object('rules', x -> 'rules', 'override', x -> 'override_rules'))
           from jsonb_array_elements(pg_temp.r('plan_sa') -> 'cells') c, jsonb_array_elements(c -> 'assigned') x
           where x ->> 'staff_id' = pg_temp.id('b1')::text),
  jsonb_build_array(jsonb_build_object('rules', '[]'::jsonb, 'override', 'null'::jsonb)),
  'station lead A sees the lent person of B once, on her station only, without rule codes that count her other shifts');
select ok(not exists (select 1 from jsonb_array_elements(pg_temp.r('plan_sa') -> 'staff') p where p ->> 'id' = pg_temp.id('b1')::text),
  'the lent person of B is not in station lead A''s staff list');
select is(pg_temp.r('plan_sa') #>> '{institution,role}', 'station_lead', 'the plan names her role');
select is(pg_temp.r('plan_sa') #>> '{institution,station_id}', pg_temp.id('SA')::text, 'the plan names her station');
select is(pg_temp.r('plan_sa') #>> '{institution,can_order}', 'false', 'a station role never orders externally');
select is((select jsonb_agg(s ->> 'id') from jsonb_array_elements(pg_temp.r('plan_ma') -> 'stations') s),
  jsonb_build_array(pg_temp.id('SA')), 'staff A sees only station A');
select is((select count(*)::int from jsonb_array_elements(pg_temp.r('plan_ma') -> 'staff') p
           where p ->> 'pensum_pct' is not null or p ->> 'shift_model' is not null), 0, 'staff A sees no Pensum or shift model');
select is(jsonb_array_length(pg_temp.r('plan_ma') -> 'month_targets') + jsonb_array_length(pg_temp.r('plan_ma') -> 'wishes'), 0,
  'staff A sees no monthly targets and no wishes');
select ok(jsonb_array_length(pg_temp.r('plan_ma') -> 'absences') >= 1
          and not exists (select 1 from jsonb_array_elements(pg_temp.r('plan_ma') -> 'absences') a where a ? 'kind'),
  'staff A sees an absence only as absent: its kind (vacation) never leaves the database');
select is((select count(*)::int from jsonb_array_elements(pg_temp.r('plan_ma') -> 'cells') c where jsonb_typeof(c -> 'order') <> 'null'), 0,
  'staff A gets no external order state in any cell (the definition guard in MANIFEST keeps the rule)');
select is((select jsonb_agg(s ->> 'id') from jsonb_array_elements(pg_temp.r('plan_sb') -> 'stations') s),
  jsonb_build_array(pg_temp.id('SB')), 'station lead B sees only station B');
select ok(exists (select 1 from jsonb_array_elements(pg_temp.r('plan_sb') -> 'absences') a where a ->> 'staff_id' = pg_temp.id('b1')::text),
  'station lead B sees the absence of her own person');
select ok(jsonb_array_length(pg_temp.r('plan_lead') -> 'stations') >= 2, 'the home lead sees every station');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select private.is_institution_member(%L)', pg_temp.inst())),
  'false'::jsonb, 'without a role list a station lead is no member (every older function stays closed)');
select is(pg_temp.cmd(pg_temp.u('02')::text, format('select public.institution_plan(%L, %L, %L)', pg_temp.u('11'), pg_temp.d(0), pg_temp.d(1)))
  ->> 'result', 'rejected', 'staff A cannot read another home');

-- 3. Writing -------------------------------------------------------------------------------------------------------------
insert into r select 'as_a1', pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_assign_staff(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('SA'), pg_temp.id('f'), pg_temp.d(1), pg_temp.id('a1')));
select is(pg_temp.r('as_a1') ->> 'result', 'ok', 'station lead A assigns her person in her station');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_assign_staff(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('SB'), pg_temp.id('f'), pg_temp.d(2), pg_temp.id('b1'))) ->> 'result', 'rejected',
  'station lead A cannot assign in station B');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_assign_staff(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('SA'), pg_temp.id('f'), pg_temp.d(2), pg_temp.id('b1'))) ->> 'result', 'rejected',
  'station lead A cannot pull a person of B into A');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_assign_staff(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('SB'), pg_temp.id('f'), pg_temp.d(3), pg_temp.id('a1'))) ->> 'result', 'rejected',
  'station lead A cannot send her person into B');
select is(pg_temp.cmd(pg_temp.u('02')::text, format('select public.institution_assign_staff(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('SA'), pg_temp.id('f'), pg_temp.d(3), pg_temp.id('a1'))) ->> 'result', 'rejected',
  'staff A never assigns');
insert into r select 'abs_a1', pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_record_absence(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('a1'), pg_temp.d(8), pg_temp.d(9), 'vacation'));
select is(pg_temp.r('abs_a1') ->> 'result', 'ok', 'station lead A records an absence of her person');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_record_absence(%L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('b1'), pg_temp.d(10), pg_temp.d(10))) ->> 'result', 'rejected',
  'station lead A cannot record an absence of a person of B');
select is(pg_temp.cmd(pg_temp.u('02')::text, format('select public.institution_record_absence(%L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('a1'), pg_temp.d(11), pg_temp.d(11))) ->> 'result', 'rejected', 'staff A never records an absence');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_remove_absence(%L)',
  pg_temp.r('abs_b1') ->> 'absence_id')) ->> 'result', 'rejected', 'station lead A cannot remove an absence of B');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_remove_absence(%L)',
  pg_temp.r('abs_a1') ->> 'absence_id')) ->> 'result', 'ok', 'station lead A removes the absence of her person');
insert into r select 'as_b1', pg_temp.cmd(pg_temp.lead(), format('select public.institution_assign_staff(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('SB'), pg_temp.id('f'), pg_temp.d(1), pg_temp.id('b1')));
select is(pg_temp.r('as_b1') ->> 'result', 'ok', 'the home lead assigns in station B');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_unassign_staff(%L)',
  pg_temp.r('as_b1') ->> 'assignment_id')) ->> 'result', 'rejected', 'station lead A cannot unassign in station B');
select is(pg_temp.cmd(pg_temp.u('02')::text, format('select public.institution_unassign_staff(%L)',
  pg_temp.r('as_a1') ->> 'assignment_id')) ->> 'result', 'rejected', 'staff A never unassigns');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_unassign_staff(%L)',
  pg_temp.r('as_a1') ->> 'assignment_id')) ->> 'result', 'ok', 'station lead A unassigns in her station');
-- Criterion 6: the lead lent b1 (home station B) to station A; station lead A may neither assign nor remove her there.
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_unassign_staff(%L)',
  pg_temp.r('lent_b1') ->> 'assignment_id')) ->> 'result', 'rejected',
  'station lead A cannot unassign the person of station B whom the lead lent to station A');
select ok(exists (select 1 from public.institution_assignments where id = (pg_temp.r('lent_b1') ->> 'assignment_id')::uuid),
  'the lent assignment still exists after the refused unassign');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_rule_notes(%L)', pg_temp.inst())) #>> '{result}',
  'rejected', 'station lead A cannot read the rule notes (lead and planner only)');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_set_staffing_rule(%L, %L, %L, 2, null, 0)',
  pg_temp.inst(), pg_temp.id('SA'), pg_temp.id('f'))) #>> '{result}', 'rejected',
  'station lead A cannot change a staffing rule (home settings)');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_add_staff(%L, %L, %L, %L)',
  pg_temp.inst(), 'ACL neu', 'fage_efz', pg_temp.id('SA'))) #>> '{result}', 'rejected',
  'station lead A cannot add staff (lead and planner only)');
select is(pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_access_list(%L)', pg_temp.inst())) #>> '{result}',
  'rejected', 'station lead A cannot list the accesses');

-- 4. Withdrawal, audit, grants --------------------------------------------------------------------------------------------
select is(jsonb_array_length(pg_temp.cmd(pg_temp.lead(), format('select public.institution_access_list(%L)', pg_temp.inst()))
  -> 'members'), 3, 'the lead lists the three station accesses');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_revoke_access(%L, %L)', pg_temp.inst(), pg_temp.u('02')))
  #>> '{result}', 'ok', 'the lead withdraws the access of staff A');
select is(pg_temp.cmd(pg_temp.u('02')::text, format('select public.institution_plan(%L, %L, %L)', pg_temp.inst(), pg_temp.d(0), pg_temp.d(1)))
  ->> 'result', 'rejected', 'staff A reads nothing after the withdrawal');
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_revoke_access(%L, %L)', pg_temp.inst(), pg_temp.u('04')))
  #>> '{problems,0}', 'not_found', 'a home-wide role is never withdrawn here');
select is(pg_temp.cmd(pg_temp.u('03')::text, format('select public.institution_revoke_access(%L, %L)', pg_temp.inst(), pg_temp.u('01')))
  #>> '{result}', 'rejected', 'a station lead cannot withdraw an access');
select is((select count(*)::int from public.institution_audit_events e
           where e.institution_id = pg_temp.inst() and e.command in ('institution_grant_access', 'institution_revoke_access')
             and e.actor_id = pg_temp.lead()::uuid), 4, 'three grants and one withdrawal are audited with the lead as actor');
-- Access end of a home account (brief criterion 7): LEAVE1 events need a team membership (foreign key on
-- member_access_events), which a home account never has (trigger institution_member_not_org_member). Her access ends
-- when the lead withdraws it; then she reads nothing and every command is refused.
select is(pg_temp.cmd(pg_temp.lead(), format('select public.institution_revoke_access(%L, %L)', pg_temp.inst(), pg_temp.u('03')))
  ->> 'result', 'ok', 'the lead ends the access of station lead B');
select is(pg_temp.cmd(pg_temp.u('03')::text, format('select public.institution_plan(%L, %L, %L)', pg_temp.inst(), pg_temp.d(0), pg_temp.d(1)))
  ->> 'result', 'rejected', 'after her access end station lead B reads nothing');
select is(pg_temp.cmd(pg_temp.u('03')::text, format('select public.institution_assign_staff(%L, %L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.id('SB'), pg_temp.id('f'), pg_temp.d(7), pg_temp.id('b1'))) ->> 'result', 'rejected',
  'after her access end station lead B changes nothing');
select is(pg_temp.cmd(pg_temp.u('03')::text, 'select count(*) from public.my_institutions()')::int, 0,
  'after her access end she is listed in no home');
select ok(not has_function_privilege('anon', 'public.institution_grant_access(uuid, text, text, uuid)', 'execute')
          and not has_function_privilege('anon', 'public.institution_revoke_access(uuid, uuid)', 'execute')
          and not has_function_privilege('anon', 'public.institution_access_list(uuid)', 'execute'),
  'anon cannot run the three access commands');

select * from finish();
rollback;
