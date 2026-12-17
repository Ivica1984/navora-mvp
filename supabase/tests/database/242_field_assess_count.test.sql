-- FIELD-ASSESS-COUNT (brief docs/agents/briefs/FIELD-ASSESS-COUNT.md, ADR-254): public.my_assessments_to_confirm() returns
-- the same number and the same first record as the rule /field used before (recordsToConfirm() in
-- src/features/assessment/rules.ts over public.team_case_assessments()). Both are read as the same signed-in person in
-- every step, with open records present, so two empty answers cannot pass as equal.
-- All data synthetic, rolled back. Seed: pflege ...902 (registered nurse, Nord ...101, org A ...011), case ...208 (Nord),
-- case ...210 (Mitte ...102), case ...251 (org B ...012, team ...151), instrument ...971 (org A).
-- Added here: kollegin (registered nurse of Nord), who enters and is named too.
begin;
create extension if not exists pgtap with schema extensions;

select plan(35);

-- Pinned clock: 10:00 Zurich today.
select set_config('navora.test_now',
  (((private.now() at time zone 'Europe/Zurich')::date + time '10:00') at time zone 'Europe/Zurich')::text, true);
create temp table d0 as select (private.now() at time zone 'Europe/Zurich')::date as t, private.now() as at;

create function pg_temp.u(n text) returns uuid language sql immutable as $$
  select (case n when 'p' then '00000000-0000-4000-a000-000000000902' when 'k' then 'a2420000-0000-4000-a000-000000000001'
                 when 'fremd' then '00000000-0000-4000-a000-000000000903' end)::uuid $$;
create function pg_temp.r(n int) returns uuid language sql immutable as $$
  select ('a2421000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

-- One read as a signed-in person (null: signed in without an identity).
create function pg_temp.read_as(p_user uuid, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform set_config('request.jwt.claims', case when p_user is null then '' else
    json_build_object('sub', p_user, 'role', 'authenticated')::text end, true);
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  execute 'set local role authenticated';
  execute format('select to_jsonb(x) from (%s) x', p_sql) into r;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return r;
end $$;
-- Today's rule, as the app computed it: assessor_is_me, unconfirmed, not superseded; by date, then by entry time.
create function pg_temp.before(p_user uuid) returns jsonb language sql as $$
  select pg_temp.read_as(p_user, $q$
    select count(*)::int as open_count,
           (array_agg((x.r ->> 'id')::uuid order by (x.r ->> 'assessment_date')::date, (x.r ->> 'created_at')::timestamptz))[1]
             as first_record_id
    from (select jsonb_array_elements(t.records) as r from public.team_case_assessments() t) x
    where (x.r ->> 'assessor_is_me')::boolean and x.r ->> 'state' = 'unconfirmed' and x.r ->> 'superseded_by' is null
    having count(*) > 0 $q$) $$;
create function pg_temp.after(p_user uuid) returns jsonb language sql as $$
  select pg_temp.read_as(p_user, 'select * from public.my_assessments_to_confirm()') $$;
-- The expected answer: one row, or no row at all (null) when nothing waits.
create function pg_temp.answer(n int, first_id uuid) returns jsonb language sql immutable as $$
  select case when n > 0 then jsonb_build_object('open_count', n, 'first_record_id', first_id) end $$;
create function pg_temp.raw(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate;
end $$;

insert into auth.users (id, email) values (pg_temp.u('k'), 'fac242-kollegin@navora.test');
insert into public.organization_memberships (organization_id, user_id, role)
values ('00000000-0000-4000-b000-000000000011', pg_temp.u('k'), 'nurse');
insert into public.team_memberships (team_id, user_id, qualification)
values ('00000000-0000-4000-a000-000000000101', pg_temp.u('k'), 'registered_nurse');

-- A record (as the table owner; the table's own guards stay on). p_min: minutes after 10:00 at which it was entered.
create function pg_temp.rec(n int, p_case text, p_team text, p_days int, p_min int, p_assessor text, p_by text, p_sup int default null)
returns void language sql as $$
  insert into public.assessment_records (id, organization_id, case_id, team_id, assessment_date, instrument_id, assessor_id,
                                         entered_by, created_at, supersedes_id, supersede_reason)
  select pg_temp.r(n), c.organization_id, c.id, t.id, d0.t - p_days,
         case when c.organization_id = '00000000-0000-4000-b000-000000000011' then '00000000-0000-4000-a000-000000000971'::uuid
              else pg_temp.r(900) end,
         pg_temp.u(p_assessor), pg_temp.u(p_by), d0.at + make_interval(mins => p_min), pg_temp.r(p_sup),
         case when p_sup is not null then 'Synthetische Korrektur' end
  from d0, public.cases c, public.teams t
  where c.id = ('00000000-0000-4000-a000-000000000' || p_case)::uuid and t.id = ('00000000-0000-4000-a000-000000000' || p_team)::uuid $$;

-- 0. Catalogue ---------------------------------------------------------------------------------------------------------
select is((select pronargs::int from pg_proc where oid = 'public.my_assessments_to_confirm()'::regprocedure), 0,
          'no parameter: no user, team or case can be named by the caller');
select ok((select prosecdef and provolatile = 's' and proconfig = array['search_path=""']
           from pg_proc where oid = 'public.my_assessments_to_confirm()'::regprocedure),
          'security definer, stable, empty search_path');
select ok(has_function_privilege('authenticated', 'public.my_assessments_to_confirm()', 'execute')
          and not has_function_privilege('anon', 'public.my_assessments_to_confirm()', 'execute')
          and not has_function_privilege('service_role', 'public.my_assessments_to_confirm()', 'execute')
          and not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                          where p.oid = 'public.my_assessments_to_confirm()'::regprocedure and a.grantee = 0),
          'execute for authenticated only, not anon, service_role or public');
select is((select array_agg(a.nm::text || ':' || format_type(a.ty, null) order by a.ord)
           from pg_proc p, unnest(p.proargnames, p.proallargtypes) with ordinality a(nm, ty, ord)
           where p.oid = 'public.my_assessments_to_confirm()'::regprocedure),
          array['open_count:integer', 'first_record_id:uuid'], 'it returns a number and one id, nothing else');

-- 1. Nothing recorded for her ------------------------------------------------------------------------------------------
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(0, null), 'no record: no row');

-- 2. The mixed fixture on case 208 -------------------------------------------------------------------------------------
select pg_temp.rec(1, '208', '101', 5, 30, 'p', 'k');        -- open, same date as 2, entered later
select pg_temp.rec(2, '208', '101', 5, 10, 'p', 'k');        -- open, the first one
select pg_temp.rec(3, '208', '101', 2, 1, 'p', 'k');         -- open, newer date, entered before all others
select pg_temp.rec(4, '208', '101', 30, 0, 'p', 'p');        -- entered by herself: counts as confirmed
select pg_temp.rec(5, '208', '101', 29, 0, 'p', 'k');        -- confirmed below
select pg_temp.rec(6, '208', '101', 28, 0, 'p', 'k');        -- superseded by 7
select pg_temp.rec(7, '208', '101', 4, 0, 'p', 'k', 6);      -- open successor
select pg_temp.rec(8, '208', '101', 27, 0, 'p', 'k');        -- voided below
select pg_temp.rec(9, '208', '101', 26, 0, 'p', 'k');        -- withheld: its successor 10 is voided below
select pg_temp.rec(10, '208', '101', 25, 0, 'p', 'k', 9);
select pg_temp.rec(11, '208', '101', 24, 0, 'k', 'p');       -- names the colleague, entered by her
select pg_temp.rec(12, '208', '101', 23, 0, 'p', 'k');       -- superseded by 13, which names the colleague
select pg_temp.rec(13, '208', '101', 22, 0, 'k', 'p', 12);
insert into public.assessment_confirmations (organization_id, record_id, confirmed_by)
values ('00000000-0000-4000-b000-000000000011', pg_temp.r(5), pg_temp.u('p'));
insert into public.assessment_voids (organization_id, record_id, reason_kind, reason, voided_by)
select '00000000-0000-4000-b000-000000000011', pg_temp.r(n), 'other', 'Synthetisch irrtümlich erfasst', pg_temp.u('k')
from unnest(array[8, 10]) n;

select is(pg_temp.before(pg_temp.u('p')), pg_temp.answer(4, pg_temp.r(2)),
          'control: today''s rule finds four open records for her, the oldest first');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.before(pg_temp.u('p')), 'her count and first record equal today''s rule');
select is(pg_temp.after(pg_temp.u('k')), pg_temp.answer(2, pg_temp.r(11)),
          'the colleague reads her own two, never the nurse''s four');
select is(pg_temp.after(pg_temp.u('k')), pg_temp.before(pg_temp.u('k')), 'the colleague: equal to today''s rule');

-- A full tie (date and entry time): the id decides; today's rule has no defined order there, so only the count compares.
select pg_temp.rec(20, '208', '101', 6, 5, 'p', 'k');
select pg_temp.rec(19, '208', '101', 6, 5, 'p', 'k');        -- entered neither first nor last of the three
select pg_temp.rec(22, '208', '101', 6, 5, 'p', 'k');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(7, pg_temp.r(19)), 'a full tie: the smaller id comes first, every time');
select is((pg_temp.before(pg_temp.u('p')) ->> 'open_count')::int, 7, 'a full tie: today''s rule counts the same seven');

-- 3. Each state alone takes a record off the list -----------------------------------------------------------------------
insert into public.assessment_confirmations (organization_id, record_id, confirmed_by)
values ('00000000-0000-4000-b000-000000000011', pg_temp.r(19), pg_temp.u('p'));
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(6, pg_temp.r(20)), 'after her confirmation the next one is first');
insert into public.assessment_voids (organization_id, record_id, reason_kind, reason, voided_by)
select '00000000-0000-4000-b000-000000000011', pg_temp.r(n), 'other', 'Synthetisch irrtümlich erfasst', pg_temp.u('k')
from unnest(array[20, 22]) n;
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(4, pg_temp.r(2)), 'voided records are gone');
select pg_temp.rec(21, '208', '101', 1, 60, 'k', 'p', 2);
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(3, pg_temp.r(1)), 'a superseded record is gone');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.before(pg_temp.u('p')), 'and all of it equals today''s rule');

-- 4. Two cases, two teams: she joins Mitte and is named there -----------------------------------------------------------
insert into public.team_memberships (team_id, user_id, qualification)
values ('00000000-0000-4000-a000-000000000102', pg_temp.u('p'), 'registered_nurse'),
       ('00000000-0000-4000-a000-000000000102', pg_temp.u('k'), 'registered_nurse');
select pg_temp.rec(30, '210', '102', 40, 0, 'p', 'k');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(4, pg_temp.r(30)), 'a record of her second team counts, the oldest of all first');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.before(pg_temp.u('p')), 'two teams: equal to today''s rule');

-- A case of another team: the record still names her, but she is no longer a member of Mitte.
delete from public.team_memberships where team_id = '00000000-0000-4000-a000-000000000102' and user_id = pg_temp.u('p');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(3, pg_temp.r(1)), 'not a member of the team: the record of that case is not counted');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.before(pg_temp.u('p')), 'other team: equal to today''s rule');

-- A case that moved: all her open records of case 208 leave with it. The colleague is in both teams and keeps hers.
create temp table k_before as select pg_temp.after(pg_temp.u('k')) as a;
update public.cases set assigned_team_id = '00000000-0000-4000-a000-000000000102' where id = '00000000-0000-4000-a000-000000000208';
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(0, null), 'the case moved to another team: nothing for her');
select is(pg_temp.before(pg_temp.u('p')), pg_temp.answer(0, null), 'the case moved: today''s rule also returns nothing');
select is(pg_temp.after(pg_temp.u('k')), (select a from k_before), 'the case moved: a member of both teams keeps her list');
update public.cases set assigned_team_id = null where id = '00000000-0000-4000-a000-000000000208';
select is(pg_temp.after(pg_temp.u('k')), pg_temp.before(pg_temp.u('k')), 'a case without a team: equal to today''s rule');
select is(pg_temp.after(pg_temp.u('k')), pg_temp.answer(0, null), 'a case without a team: nothing');
update public.cases set assigned_team_id = '00000000-0000-4000-a000-000000000101' where id = '00000000-0000-4000-a000-000000000208';
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(3, pg_temp.r(1)), 'control: back in her team, her three are there again');

-- 5. Another organisation ------------------------------------------------------------------------------------------------
insert into public.organization_memberships (organization_id, user_id, role)
values ('00000000-0000-4000-b000-000000000012', pg_temp.u('p'), 'nurse');
insert into public.team_memberships (team_id, user_id, qualification)
values ('00000000-0000-4000-a000-000000000151', pg_temp.u('p'), 'registered_nurse');
insert into public.assessment_instruments
select (jsonb_populate_record(i, jsonb_build_object('id', pg_temp.r(900), 'organization_id', '00000000-0000-4000-b000-000000000012'))).*
from public.assessment_instruments i where i.id = '00000000-0000-4000-a000-000000000971';
select pg_temp.rec(40, '251', '151', 50, 0, 'p', 'fremd');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(4, pg_temp.r(40)), 'control: as a member of org B the record there counts');
delete from public.organization_memberships where organization_id = '00000000-0000-4000-b000-000000000012' and user_id = pg_temp.u('p');
select ok(exists (select 1 from public.team_memberships where team_id = '00000000-0000-4000-a000-000000000151' and user_id = pg_temp.u('p')),
          'control: a team row of org B is left over, so the next check is about the organisation alone');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(3, pg_temp.r(1)), 'another organisation: its record is not counted');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.before(pg_temp.u('p')), 'another organisation: equal to today''s rule');
select is(pg_temp.after(pg_temp.u('fremd')), pg_temp.answer(0, null), 'a nurse of org B, who entered a record, reads nothing');

-- 6. Not signed in, ended access -----------------------------------------------------------------------------------------
select is(pg_temp.after(null), pg_temp.answer(0, null), 'no identity in the session: nothing');
set local role anon;
select is(pg_temp.raw('select * from public.my_assessments_to_confirm()'), '42501', 'anon: permission denied');
reset role;
select set_config('navora.test_now', ((select at from d0) + interval '2 hours')::text, true);
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values ('00000000-0000-4000-b000-000000000011', pg_temp.u('p'), 'ended', 'employment_ended', pg_temp.u('k'));
select ok(private.access_ended(pg_temp.u('p')), 'control: her access has ended');
select is(pg_temp.after(pg_temp.u('p')), pg_temp.answer(0, null), 'ended access: nothing');
select is(pg_temp.before(pg_temp.u('p')), pg_temp.answer(0, null), 'ended access: today''s rule also returns nothing');

select * from finish();
rollback;
