-- FIELD-SINCE-FAST (brief docs/agents/briefs/FIELD-SINCE-FAST.md, ADR-260): «Seit deinem letzten Einsatz» reads faster and
-- returns the same rows, in the same order, with the same content as before migration 0235.
--
-- Schema sf_old holds the definitions from before 0235, dumped from the database after migration 0234; only the calls among
-- the three functions point at the copies. The fixture writes rows directly (user triggers off), so that every kind of
-- entry exists with a time of its own. (1) no empty comparison, (2) equality per person and card, (3) equality through the
-- signed-in reader, (4) ties, (5) the record written at «Einsatz starten», (6) nobody sees more, (7) work per person.
-- All data synthetic, rolled back. Seed: pflege ...902 (registered nurse, Nord ...101), org A ...011, org B ...012.
begin;
create extension if not exists pgtap with schema extensions;

select plan(102);

-- Pinned clock: 10:00 Zurich today.
select set_config('navora.test_now',
  (((private.now() at time zone 'Europe/Zurich')::date + time '10:00') at time zone 'Europe/Zurich')::text, true);

create schema sf_old;
-- frozen: private.handover_rule
CREATE OR REPLACE FUNCTION sf_old.handover_rule(p_visit uuid, p_user uuid)
 RETURNS TABLE(rule text, since_at timestamp with time zone, since_date date, lookback integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v    public.care_visits%rowtype;
  n    integer;
  pv   public.care_visits%rowtype;
  v_at timestamptz;
begin
  select * into v from public.care_visits where id = p_visit;
  if not found or v.case_id is null then return; end if;
  n := coalesce(private.handover_lookback(v.organization_id), 3);

  -- The user's own last completed visit of this case (not this one, not after this day).
  select x.* into pv from public.care_visits x
  where x.case_id = v.case_id and x.id <> v.id and x.status = 'completed' and x.visit_date <= v.visit_date
    and private.visit_performer(x.id) = p_user
  order by x.visit_date desc, x.time_start desc nulls last limit 1;
  if found then
    select max(e.occurred_at) into v_at from public.visit_events e where e.visit_id = pv.id and e.event_type = 'completed';
    return query select 'since_own_visit'::text,
                        coalesce(v_at, private.at_zurich((pv.visit_date + coalesce(pv.time_end, time '23:59')))),
                        pv.visit_date, n;
    return;
  end if;

  -- Never visited: the n-th most recent completed visit of the case on the user's teams.
  select x.* into pv from public.care_visits x
  where x.case_id = v.case_id and x.id <> v.id and x.status = 'completed' and x.visit_date <= v.visit_date
    and private.user_in_team(x.team_id, p_user)
  order by x.visit_date desc, x.time_start desc nulls last
  offset greatest(n - 1, 0) limit 1;
  if not found then
    -- fewer than n: the oldest one
    select x.* into pv from public.care_visits x
    where x.case_id = v.case_id and x.id <> v.id and x.status = 'completed' and x.visit_date <= v.visit_date
      and private.user_in_team(x.team_id, p_user)
    order by x.visit_date, x.time_start nulls first limit 1;
  end if;
  if found then
    select min(e.occurred_at) into v_at from public.visit_events e where e.visit_id = pv.id;
    return query select 'last_visits'::text,
                        coalesce(v_at, private.at_zurich(pv.visit_date::timestamp)), pv.visit_date, n;
    return;
  end if;

  return query select 'no_visits'::text, '-infinity'::timestamptz, null::date, n;
end;
$function$;

-- frozen: private.handover_entries
CREATE OR REPLACE FUNCTION sf_old.handover_entries(p_visit uuid, p_user uuid)
 RETURNS TABLE(kind text, entry_id text, at timestamp with time zone, source_visit_date date, source_visit_start time without time zone, author text, detail jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with card as (
    select v.id, v.organization_id, v.case_id, v.team_id, c.assigned_team_id, r.since_at
    from public.care_visits v
    join public.cases c on c.id = v.case_id and c.organization_id = v.organization_id
    cross join lateral sf_old.handover_rule(v.id, p_user) r
    where v.id = p_visit
      and exists (select 1 from public.organization_memberships m
                  where m.organization_id = v.organization_id and m.user_id = p_user)
      and private.user_in_team(v.team_id, p_user)
  ),
  case_ok as (select * from card where private.user_in_team(assigned_team_id, p_user)),
  entries as (
    -- Observations and handovers from other visits (F4), current versions only.
    select 'observation' as kind, o.id::text as entry_id, o.recorded_at as at, sv.visit_date, sv.time_start,
           private.member_code(k.team_id, o.author_id, p_user) as author,
           jsonb_build_object('content', o.content, 'for_handover', o.for_handover, 'edited', o.supersedes_id is not null, 'author_name', private.member_name(o.organization_id, o.author_id), 'author_qualification_missing', coalesce(o.author_qualification_recorded = false, false)) as detail
    from card k
    join public.visit_observations o on o.case_id = k.case_id and o.organization_id = k.organization_id and o.visit_id <> k.id
    join public.care_visits sv on sv.id = o.visit_id
    where o.recorded_at > k.since_at and private.user_in_team(o.team_id, p_user)
      and not exists (select 1 from public.visit_observations s where s.supersedes_id = o.id)
    union all
    -- Care plan (J3): items added and retired (with reason), schedule changes (PLAN2; old → new from 0033 on).
    select 'care_plan_added', i.id::text, i.created_at, null, null, private.member_code(k.team_id, i.created_by, p_user),
           jsonb_build_object('service', i.service, 'category', i.category, 'minutes', i.planned_minutes,
                              'frequency', i.frequency, 'goal', i.goal)
    from card k join public.care_plan_items i on i.case_id = k.case_id and i.organization_id = k.organization_id
    where i.created_at > k.since_at and private.user_in_team(i.team_id, p_user)
    union all
    select 'care_plan_retired', i.id::text || ':retired', i.retired_at, null, null, private.member_code(k.team_id, i.retired_by, p_user),
           jsonb_build_object('service', i.service, 'category', i.category, 'reason', i.retire_reason)
    from card k join public.care_plan_items i on i.case_id = k.case_id and i.organization_id = k.organization_id
    where i.retired_at > k.since_at and private.user_in_team(i.team_id, p_user)
    union all
    select 'care_plan_schedule', 'audit:' || a.id, a.occurred_at, null, null, private.member_code(k.team_id, a.actor_id, p_user),
           jsonb_build_object('service', i.service, 'changed', a.changed)
    from card k
    join public.care_plan_items i on i.case_id = k.case_id and i.organization_id = k.organization_id
    join public.audit_events a on a.table_name = 'care_plan_items' and a.entity_id = i.id and a.command = 'set_care_plan_schedule'
    where a.occurred_at > k.since_at and private.user_in_team(i.team_id, p_user)
    union all
    -- Visit plan changes with reasons (J3 change log). Changes the plan generator derives from a care-plan
    -- change are represented by that care-plan entry.
    select 'visit_' || pc.change, 'plan:' || pc.id, pc.changed_at,
           coalesce((pc.before ->> 'date')::date, (pc.after ->> 'date')::date),
           coalesce((pc.before ->> 'start')::time, (pc.after ->> 'start')::time),
           private.member_code(k.team_id, pc.actor_id, p_user),
           jsonb_build_object('before', pc.before - 'responsible_id', 'after', pc.after - 'responsible_id',
                              'reason', case when pc.change = 'released' then null else pc.reason end,
                              'responsible_absent', pc.responsible_absent)
    from card k join public.visit_plan_changes pc on pc.case_id = k.case_id and pc.organization_id = k.organization_id
    where pc.change in ('moved', 'removed', 'released') and pc.changed_at > k.since_at and private.user_in_team(pc.team_id, p_user)
      and not (pc.actor_id = private.plan_system_actor() and coalesce(pc.reason, '') like 'care plan%')
    union all
    -- C1: pause, resume, close, reopen of the case.
    select 'case_' || l.kind, l.id::text, l.created_at, null, null, private.member_code(k.team_id, l.actor_id, p_user),
           jsonb_build_object('reason_code', l.reason_code, 'note', l.note, 'expected_end', l.expected_end)
    from case_ok k join public.case_lifecycle_events l on l.case_id = k.case_id and l.organization_id = k.organization_id
    where l.created_at > k.since_at
    union all
    -- C1: cancellations and no-shows of other visits.
    select 'visit_' || n.kind, n.id::text, n.created_at, sv.visit_date, sv.time_start, private.member_code(k.team_id, n.actor_id, p_user),
           jsonb_build_object('reason_code', n.reason_code, 'note', n.note, 'responsible_absent', n.responsible_absent,
                             'at_door', n.at_door, 'disclosure_basis', n.disclosure_basis)
    from card k
    join public.care_visits sv on sv.case_id = k.case_id and sv.organization_id = k.organization_id and sv.id <> k.id
    join public.visit_status_notes n on n.visit_id = sv.id
    where n.created_at > k.since_at and private.user_in_team(sv.team_id, p_user)
    union all
    -- J6: primary nurse and deputy (audit trail, reason from the change log).
    select 'primary_nurse', 'audit:' || a.id, a.occurred_at, null, null, private.member_code(k.team_id, a.actor_id, p_user),
           jsonb_strip_nulls(jsonb_build_object(
             'primary_old', case when (a.changed -> 'primary_nurse_id' -> 'old') is distinct from (a.changed -> 'primary_nurse_id' -> 'new') then private.member_code(k.team_id, (a.changed -> 'primary_nurse_id' ->> 'old')::uuid, p_user) end,
             'primary_new', case when (a.changed -> 'primary_nurse_id' -> 'old') is distinct from (a.changed -> 'primary_nurse_id' -> 'new') then private.member_code(k.team_id, (a.changed -> 'primary_nurse_id' ->> 'new')::uuid, p_user) end,
             'deputy_old', case when (a.changed -> 'deputy_nurse_id' -> 'old') is distinct from (a.changed -> 'deputy_nurse_id' -> 'new') then private.member_code(k.team_id, (a.changed -> 'deputy_nurse_id' ->> 'old')::uuid, p_user) end,
             'deputy_new', case when (a.changed -> 'deputy_nurse_id' -> 'old') is distinct from (a.changed -> 'deputy_nurse_id' -> 'new') then private.member_code(k.team_id, (a.changed -> 'deputy_nurse_id' ->> 'new')::uuid, p_user) end,
             'reason', cl.reason))
    from case_ok k
    join public.audit_events a on a.table_name = 'cases' and a.entity_id = k.case_id
                               and ((a.changed -> 'primary_nurse_id' -> 'old') is distinct from (a.changed -> 'primary_nurse_id' -> 'new') or (a.changed -> 'deputy_nurse_id' -> 'old') is distinct from (a.changed -> 'deputy_nurse_id' -> 'new'))
    left join public.change_log cl on cl.entity_table = 'cases' and cl.entity_id = k.case_id::text and cl.command = 'set_primary_nurse'
                                   and cl.actor_id = a.actor_id and cl.idempotency_key = a.idempotency_key
    where a.occurred_at > k.since_at
    union all
    -- J1/J3: medical order status and validity.
    select 'medical_order', 'audit:' || a.id, a.occurred_at, null, null, private.member_code(k.team_id, a.actor_id, p_user),
           jsonb_strip_nulls(jsonb_build_object('status', case when (a.changed -> 'medical_order_status' -> 'old') is distinct from (a.changed -> 'medical_order_status' -> 'new') then a.changed -> 'medical_order_status' end,
                                                'valid_until', case when (a.changed -> 'medical_order_valid_until' -> 'old') is distinct from (a.changed -> 'medical_order_valid_until' -> 'new') then a.changed -> 'medical_order_valid_until' end,
                                                'reason', cl.reason))
    from case_ok k
    join public.audit_events a on a.table_name = 'cases' and a.entity_id = k.case_id
                               and ((a.changed -> 'medical_order_status' -> 'old') is distinct from (a.changed -> 'medical_order_status' -> 'new') or (a.changed -> 'medical_order_valid_until' -> 'old') is distinct from (a.changed -> 'medical_order_valid_until' -> 'new'))
    left join public.change_log cl on cl.entity_table = 'cases' and cl.entity_id = k.case_id::text and cl.command = 'update_case_intake'
                                   and cl.actor_id = a.actor_id and cl.idempotency_key = a.idempotency_key
    where a.occurred_at > k.since_at
    union all
    -- ORD0-3: the doctor was informed (date and channel code, member code; no free text).
    select 'gp_informed', g.id::text, g.recorded_at, null, null, private.member_code(k.team_id, g.recorded_by, p_user),
           jsonb_build_object('informed_on', g.informed_on, 'channel', g.channel)
    from case_ok k join public.case_gp_notices g on g.case_id = k.case_id and g.organization_id = k.organization_id
    where g.recorded_at > k.since_at
    union all
    -- QG1: quality events of the caller's teams, with their current status.
    select 'quality_event', q.id::text, q.created_at, sv.visit_date, sv.time_start, private.member_code(k.team_id, q.author_id, p_user),
           jsonb_build_object('title', q.title, 'severity', q.severity, 'status', q.status, 'occurred_at', q.occurred_at)
    from card k
    join public.quality_events q on q.case_id = k.case_id and q.organization_id = k.organization_id
    left join public.care_visits sv on sv.id = q.visit_id
    where q.created_at > k.since_at and private.user_in_team(q.team_id, p_user) and q.visit_id is distinct from k.id
    union all
    -- DOOR1-7 (0073): a safety-alert value recorded since (category, value, note and source; who and when).
    select 'safety_alert', sa.id::text, sa.created_at, null, null, private.member_code(k.team_id, sa.actor_id, p_user),
           jsonb_build_object('category', sc.code, 'label', sc.label, 'value', sa.value, 'note', sa.note, 'source', sa.source)
    from case_ok k
    join public.case_safety_alert_values sa on sa.case_id = k.case_id and sa.organization_id = k.organization_id
    join public.safety_alert_categories sc on sc.id = sa.category_id
    where sa.created_at > k.since_at
    union all
    -- LEAVE1-5 / LEAVE1-12 (3): an open report of a performer whose access ended. A state, shown until the report
    -- is closed (not filtered by since_at); every team member who reads this card sees it. Kind and date only:
    -- never the return reason, never the access reason code.
    select 'performer_access_ended', 'leave1:' || sv.id::text, private.access_ended_at(pm.user_id), sv.visit_date, sv.time_start,
           private.member_code(k.team_id, pm.user_id, p_user),
           jsonb_build_object('report_kind', o.kind,
                              'access_ended_on', (private.at_zurich(private.access_ended_at(pm.user_id)))::date)
    from card k
    join public.care_visits sv on sv.case_id = k.case_id and sv.organization_id = k.organization_id
    cross join lateral (select private.visit_performer(sv.id) as user_id) pm
    cross join lateral private.open_reports_of(pm.user_id) o
    where sv.status = 'completed' and private.access_ended(pm.user_id) and o.visit_id = sv.id
      and private.user_in_team(sv.team_id, p_user)
  )
  select * from entries order by at, entry_id
$function$;

-- frozen: public.field_since_last
CREATE OR REPLACE FUNCTION sf_old.field_since_last(p_date date)
 RETURNS TABLE(visit_id uuid, rule text, since_date date, lookback integer, kind text, entry_id text, at timestamp with time zone, source_visit_date date, source_visit_start time without time zone, author text, detail jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$#variable_conflict use_column
declare
  v_orgs uuid[];
  v_teams uuid[];
begin
  if private.access_ended((select auth.uid())) then return; end if;  -- LEAVE1-3
  -- FIELD-57014c-C4: the caller's open organisations and teams, read once per call (same rules, LEAVE1-3 inside).
  v_orgs := private.my_open_orgs();
  v_teams := private.my_open_teams();
  return query
select v.id, r.rule, r.since_date, r.lookback, e.kind, e.entry_id, e.at, e.source_visit_date, e.source_visit_start, e.author, e.detail
  from public.care_visits v
  cross join lateral sf_old.handover_rule(v.id, (select auth.uid())) r
  left join lateral sf_old.handover_entries(v.id, (select auth.uid())) e on true
  where p_date is not null and v.visit_date = p_date and v.case_id is not null
    and v.organization_id = any(v_orgs) and v.team_id = any(v_teams)
  order by v.id, e.at nulls first, e.entry_id;
end
$function$;

create function pg_temp.u(n text) returns uuid language sql immutable as $$
  select case n when 'p' then '00000000-0000-4000-a000-000000000902'::uuid when 'fremd' then '00000000-0000-4000-a000-000000000903'
         else ('a2440000-0000-4000-a000-' || lpad((array_position(array['k', 'two', 'mitte', 'gone1', 'gone2', 'stranger'], n))::text, 12, '0'))::uuid end $$;
create function pg_temp.v(n int) returns uuid language sql immutable as $$ select ('a2441000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.e(n int) returns uuid language sql immutable as $$ select ('a2442000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.c(n int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.d0() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date $$;
create function pg_temp.ago(h numeric) returns timestamptz language sql stable as $$ select private.now() - make_interval(mins => (h * 60)::int) $$;

-- Fixture ---------------------------------------------------------------------------------------------------------------
insert into auth.users (id, email)
select pg_temp.u(w), 'sf244-' || w || '@navora.test' from unnest(array['k', 'two', 'mitte', 'gone1', 'gone2', 'stranger']) w;
insert into public.organization_memberships (organization_id, user_id, role)
select '00000000-0000-4000-b000-000000000011', pg_temp.u(w), 'nurse' from unnest(array['k', 'two', 'mitte', 'gone1', 'gone2']) w;
insert into public.team_memberships (team_id, user_id, qualification) values
  (pg_temp.c(101), pg_temp.u('k'), 'registered_nurse'), (pg_temp.c(101), pg_temp.u('two'), 'registered_nurse'),
  (pg_temp.c(102), pg_temp.u('two'), 'registered_nurse'), (pg_temp.c(102), pg_temp.u('mitte'), 'registered_nurse'),
  (pg_temp.c(101), pg_temp.u('gone1'), 'care_assistant'), (pg_temp.c(101), pg_temp.u('gone2'), 'care_assistant');

do $$ declare t text; begin
  foreach t in array array['care_visits', 'visit_events', 'visit_observations', 'care_plan_items', 'visit_plan_changes', 'case_lifecycle_events',
    'visit_status_notes', 'case_gp_notices', 'quality_events', 'case_safety_alert_values', 'visit_reports', 'cases', 'audit_events', 'change_log']
  loop execute format('alter table public.%I disable trigger user', t); end loop;
end $$;

-- Cases: 208 Nord (everything); 210 handed over: assigned to Mitte, its visits are Nord's; 209 ties (assigned to Nord here);
-- 202 one past visit; 203 no past visit; 204 nothing at all.
update public.cases set assigned_team_id = pg_temp.c(101) where id in (pg_temp.c(209), pg_temp.c(202), pg_temp.c(203), pg_temp.c(204));
-- Past visits: n, case, team, days ago, start, performer. Cards of today and tomorrow: no performer.
create temp table vis (n int, cs int, tm int, ago int, s time, perf text);
insert into vis values
  (1, 208, 101, 400, '08:00', 'gone2'), (2, 208, 101, 60, '08:00', 'gone1'), (3, 208, 101, 59, '08:00', 'gone1'),
  (4, 208, 101, 20, '08:00', 'p'), (5, 208, 101, 9, '08:00', 'p'), (6, 208, 101, 8, '08:00', 'two'), (7, 208, 102, 7, '08:00', 'mitte'),
  (8, 208, 101, 6, null, 'two'), (9, 208, 101, 5, '08:00', 'gone1'), (10, 208, 101, 4, '08:00', null), (11, 208, 101, 4, '17:00', 'two'),
  (12, 210, 101, 5, '08:00', 'p'), (13, 210, 102, 4, '08:00', 'mitte'), (14, 202, 101, 3, '08:00', 'two'),
  (20, 209, 101, 9, '08:00', 'p'), (21, 209, 101, 9, '08:00', 'p'), (22, 209, 101, 9, '08:00', 'two'),
  (23, 209, 101, 3, '08:00', 'two'), (24, 209, 101, 2, '08:00', 'two'),
  (30, 208, 101, 0, '20:00', null), (31, 208, 101, -1, '08:00', null), (32, 210, 101, 0, '20:30', null), (33, 202, 101, 0, '21:00', null),
  (34, 203, 101, 0, '21:30', null), (35, 204, 101, 0, '22:00', null), (36, 209, 101, 0, '22:30', null), (37, 210, 102, 0, '23:00', null);
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(n), pg_temp.c(cs), pg_temp.c(tm), pg_temp.d0() - ago, s, s + interval '30 minutes',
       false, case when ago > 0 then 'completed' else 'planned' end from vis;
-- In case 209 the visit with the lowest number starts last, so that a choice by chance or by id is not the earliest.
-- Visit 5 (her last one) has no events beyond the start, so the planned end counts; visit 10 has no performer.
insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(n), pg_temp.c(tm), x.t, 'planned', 'in_progress',
       ((pg_temp.d0() - ago + coalesce(s, time '08:00')) at time zone 'Europe/Zurich') + x.d + make_interval(mins => case when cs = 209 then 42 - n else n end), pg_temp.u(perf)
from vis, (values ('started', interval '0'), ('completed', interval '30 minutes')) x(t, d)
where perf is not null and not (n = 5 and x.t = 'completed')
order by vis.n, x.d;
-- A second person also started visit 3 later: the performer stays the first one.
insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, occurred_at, actor_id)
values ('00000000-0000-4000-b000-000000000011', pg_temp.v(3), pg_temp.c(101), 'started', 'paused', 'in_progress', pg_temp.ago(59 * 24), pg_temp.u('gone2'));

-- Entries of case 208, each with its own time. Observations: handover, an edited one, one of Mitte, one before her last visit.
insert into public.visit_observations (organization_id, id, visit_id, case_id, team_id, author_id, content, for_handover, recorded_at,
                                       supersedes_id, idempotency_key, author_qualification_recorded)
select '00000000-0000-4000-b000-000000000011', pg_temp.e(x.n), pg_temp.v(x.v), pg_temp.c(x.cs), pg_temp.c(x.tm), pg_temp.u(x.a),
       'Synthetisch: Notiz ' || x.n, x.h, pg_temp.ago(x.hrs), pg_temp.e(x.sup), pg_temp.e(500 + x.n), x.q
from (values (1, 6, 208, 101, 'two', true, 190, null::int, true), (2, 6, 208, 101, 'two', false, 189, 1, true),
             (3, 7, 208, 102, 'mitte', false, 160, null, true), (4, 9, 208, 101, 'gone1', false, 110, null, false),
             (5, 4, 208, 101, 'p', false, 480, null, true), (6, 30, 208, 101, 'p', false, 1, null, true),
             (7, 12, 210, 101, 'p', false, 90, null, true), (8, 13, 210, 102, 'mitte', true, 89, null, true),
             (9, 14, 202, 101, 'two', false, 70, null, true)) x(n, v, cs, tm, a, h, hrs, sup, q);
insert into public.care_plan_items (organization_id, id, case_id, team_id, service, category, planned_minutes, frequency, review_date, goal,
                                    created_by, created_at, retired_by, retired_at, retire_reason)
select '00000000-0000-4000-b000-000000000011', pg_temp.e(n), pg_temp.c(cs), pg_temp.c(tm), 'Synthetische Leistung ' || n, 'C', 20, 'täglich',
       pg_temp.d0() + 30, 'Synthetisches Ziel', pg_temp.u('two'), pg_temp.ago(hrs),
       case when ret is not null then pg_temp.u('k') end, pg_temp.ago(ret), case when ret is not null then 'synthetisch beendet' end
from (values (21, 208, 101, 150, null::numeric), (22, 208, 101, 900, 149), (23, 208, 102, 148, null), (24, 203, 101, 400, null),
             (25, 210, 102, 60, null)) x(n, cs, tm, hrs, ret);
insert into public.audit_events (occurred_at, organization_id, actor_id, actor_role, table_name, entity_id, command, idempotency_key, changed) values
  (pg_temp.ago(147), '00000000-0000-4000-b000-000000000011', pg_temp.u('two'), 'authenticated', 'care_plan_items', pg_temp.e(21), 'set_care_plan_schedule',
   pg_temp.e(601), '{"freq_times": {"old": null, "new": 1}}'),
  (pg_temp.ago(146), '00000000-0000-4000-b000-000000000011', pg_temp.u('k'), 'authenticated', 'cases', pg_temp.c(208), 'set_primary_nurse', pg_temp.e(602),
   jsonb_build_object('primary_nurse_id', jsonb_build_object('old', null, 'new', pg_temp.u('p')),
                      'deputy_nurse_id', jsonb_build_object('old', pg_temp.u('gone1'), 'new', pg_temp.u('k')))),
  (pg_temp.ago(145), '00000000-0000-4000-b000-000000000011', pg_temp.u('two'), 'authenticated', 'cases', pg_temp.c(208), 'update_case_intake', pg_temp.e(603),
   '{"medical_order_status": {"old": "offen", "new": "erhalten"}, "medical_order_valid_until": {"old": null, "new": "2027-01-31"}}'),
  (pg_temp.ago(50), '00000000-0000-4000-b000-000000000011', pg_temp.u('mitte'), 'authenticated', 'cases', pg_temp.c(210), 'update_case_intake', pg_temp.e(604),
   '{"medical_order_status": {"old": "offen", "new": "erhalten"}}');
insert into public.change_log (organization_id, entity_table, entity_id, command, changes, reason, actor_id, idempotency_key) values
  ('00000000-0000-4000-b000-000000000011', 'cases', pg_temp.c(208)::text, 'set_primary_nurse', '{}', 'synthetischer Grund', pg_temp.u('k'), pg_temp.e(602)),
  ('00000000-0000-4000-b000-000000000011', 'cases', pg_temp.c(208)::text, 'update_case_intake', '{}', 'synthetischer Grund 2', pg_temp.u('two'), pg_temp.e(603));
insert into public.visit_plan_changes (organization_id, visit_id, case_id, team_id, change, before, after, reason, actor_id, changed_at, responsible_absent)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(31), pg_temp.c(208), pg_temp.c(x.tm), x.c, '{"date": "2026-12-01", "start": "08:00", "responsible_id": "x"}',
       '{"date": "2026-12-02", "start": "09:00"}', x.r, coalesce(pg_temp.u(x.a), private.plan_system_actor()), pg_temp.ago(x.hrs), x.abs
from (values ('moved', 101, 'two', 'synthetisch verschoben', 140, true), ('removed', 101, 'two', 'synthetisch entfernt', 139, false),
             ('released', 101, 'two', 'nicht zeigen', 138, false), ('planned', 101, 'two', null, 137, false),
             ('moved', 102, 'mitte', 'anderes Team', 136, false), ('removed', 101, null, 'care plan changed', 135, false)) x(c, tm, a, r, hrs, abs);
insert into public.case_lifecycle_events (organization_id, case_id, kind, reason_code, note, expected_end, actor_id, idempotency_key, created_at)
select '00000000-0000-4000-b000-000000000011', pg_temp.c(x.cs), x.k, x.rc, 'synthetische Notiz', null, pg_temp.u('two'), pg_temp.e(x.n), pg_temp.ago(x.hrs)
from (values (611, 208, 'pause', 'hospital_stay', 130), (612, 208, 'resume', null, 129), (613, 208, 'close', 'other', 128), (614, 208, 'reopen', null, 127),
             (615, 210, 'pause', 'hospital_stay', 40)) x(n, cs, k, rc, hrs);
insert into public.visit_status_notes (organization_id, visit_id, kind, reason_code, note, actor_id, idempotency_key, created_at, responsible_absent, at_door, disclosure_basis)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(x.v), x.k, x.rc, 'synthetische Notiz', pg_temp.u('two'), pg_temp.e(x.n), pg_temp.ago(x.hrs), x.k = 'cancelled',
       case when x.k = 'no_show' then true end, case when x.k = 'no_show_outcome' then 'emergency' end
from (values (621, 31, 'cancelled', 'client_cancelled', 120), (622, 31, 'no_show', null, 119), (623, 31, 'no_show_outcome', 'emergency_contact_informed', 118),
             (624, 31, 'interrupted', 'client_declined', 117), (625, 31, 'interruption_followup', 'follow_up_planned', 116),
             (626, 30, 'cancelled', 'team_cancelled', 115), (627, 7, 'cancelled', 'team_cancelled', 114)) x(n, v, k, rc, hrs);
insert into public.case_gp_notices (organization_id, case_id, team_id, informed_on, channel, recorded_by, recorded_at)
values ('00000000-0000-4000-b000-000000000011', pg_temp.c(208), pg_temp.c(101), pg_temp.d0() - 4, 'telefon', pg_temp.u('two'), pg_temp.ago(100));
insert into public.quality_events (organization_id, case_id, visit_id, team_id, event_type, severity, title, status, author_id, created_at, occurred_at)
select '00000000-0000-4000-b000-000000000011', pg_temp.c(208), pg_temp.v(x.v), pg_temp.c(x.tm), 'process', 'low', 'Synthetisch ' || x.hrs, 'open', pg_temp.u('two'),
       pg_temp.ago(x.hrs), pg_temp.ago(x.hrs + 1)
from (values (6, 101, 99), (null, 101, 98), (30, 101, 97), (7, 102, 96)) x(v, tm, hrs);
insert into public.case_safety_alert_values (organization_id, case_id, category_id, value, note, source, actor_id, idempotency_key, created_at)
select '00000000-0000-4000-b000-000000000011', pg_temp.c(208), c.id, 'ja', 'Synthetischer Hinweis', 'team', pg_temp.u('two'), pg_temp.e(631), pg_temp.ago(95)
from public.safety_alert_categories c order by c.code, c.version desc limit 1;
-- Open reports: visits 1 (400 days ago), 2 and 9 unsigned without a row; visit 3 has a draft. Both colleagues have left.
insert into public.visit_reports (organization_id, visit_id, case_id, team_id, version, status, snapshot, performer_id, countersign_required, created_by)
values ('00000000-0000-4000-b000-000000000011', pg_temp.v(3), pg_temp.c(208), pg_temp.c(101), 1, 'draft', '{}', pg_temp.u('gone1'), false, pg_temp.u('gone1')),
       -- A draft that names a person who did not perform the visit: no entry, before and after.
       ('00000000-0000-4000-b000-000000000011', pg_temp.v(4), pg_temp.c(208), pg_temp.c(101), 1, 'draft', '{}', pg_temp.u('gone1'), false, pg_temp.u('gone1'));
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
select '00000000-0000-4000-b000-000000000011', pg_temp.u(w), 'ended', 'employment_ended', '00000000-0000-4000-a000-000000000905' from unnest(array['gone1', 'gone2']) w;

-- Ties in case 209. Own: visits 20 and 21 (p). Team: 20 to 22 for `k`, third-last of five. One note after each start and end.
insert into public.visit_observations (organization_id, id, visit_id, case_id, team_id, author_id, content, recorded_at, idempotency_key)
select '00000000-0000-4000-b000-000000000011', pg_temp.e(40 + i), pg_temp.v(23), pg_temp.c(209), pg_temp.c(101), pg_temp.u('two'), 'Synthetisch: Gleichstand ' || i,
       ((pg_temp.d0() - 9 + time '08:00') at time zone 'Europe/Zurich') + x.after, pg_temp.e(540 + i)
from (values (1, interval '20 minutes 30 seconds'), (2, interval '21 minutes 30 seconds'), (3, interval '51 minutes 30 seconds'), (4, interval '2 days')) x(i, after);

do $$ declare t text; begin
  foreach t in array array['care_visits', 'visit_events', 'visit_observations', 'care_plan_items', 'visit_plan_changes', 'case_lifecycle_events',
    'visit_status_notes', 'case_gp_notices', 'quality_events', 'case_safety_alert_values', 'visit_reports', 'cases', 'audit_events', 'change_log']
  loop execute format('alter table public.%I enable trigger user', t); end loop;
end $$;

-- Every row with its position, so that a moved row is a difference.
create function pg_temp.entries(p_schema text, p_visit int, p_user text) returns text language plpgsql as $$
declare r text; begin
  execute format('select (select string_agg(r::text, '','') from %1$I.handover_rule($1, $2) r) || E''\n''
    || coalesce((select string_agg(e::text, E''\n'' order by e.ordinality) from %1$I.handover_entries($1, $2) with ordinality e), ''(none)'')', p_schema)
    into r using pg_temp.v(p_visit), pg_temp.u(p_user);
  return r;
end $$;
create function pg_temp.reader(p_schema text, p_day date, p_user text) returns text language plpgsql as $$
declare r text; begin
  perform set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', pg_temp.u(p_user), 'role', 'authenticated')::text end, true);
  perform set_config('request.jwt.claim.sub', coalesce(pg_temp.u(p_user)::text, ''), true);
  execute 'set local role authenticated';
  execute format('select coalesce(string_agg(x::text, E''\n'' order by x.ordinality), ''(none)'') from %I.field_since_last($1) with ordinality x', p_schema) into r using p_day;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  return r;
end $$;
grant usage on schema sf_old to authenticated;
grant execute on function sf_old.field_since_last(date) to authenticated;

-- (1) No empty comparison ------------------------------------------------------------------------------------------------
select set_eq($$ select distinct kind from sf_old.handover_entries(pg_temp.v(30), pg_temp.u('p')) $$,
  array['observation', 'care_plan_added', 'care_plan_retired', 'care_plan_schedule', 'visit_moved', 'visit_removed', 'visit_released', 'case_pause',
        'case_resume', 'case_close', 'case_reopen', 'visit_cancelled', 'visit_no_show', 'visit_no_show_outcome', 'visit_interrupted',
        'visit_interruption_followup', 'primary_nurse', 'medical_order', 'gp_informed', 'quality_event', 'safety_alert', 'performer_access_ended'],
  'fixture: all 22 kinds of entry are in the list of today''s functions');
select is((select array_agg(distinct r.rule order by r.rule) from (values (30, 'p'), (30, 'k'), (33, 'k'), (34, 'p')) x(v, w),
             lateral sf_old.handover_rule(pg_temp.v(x.v), pg_temp.u(x.w)) r),
  array['last_visits', 'no_visits', 'since_own_visit'], 'fixture: all three rules occur');
select is((select array_agg(e.source_visit_date order by e.source_visit_date) from private.handover_entries(pg_temp.v(30), pg_temp.u('p')) e where e.kind = 'performer_access_ended'),
  array[pg_temp.d0() - 400, pg_temp.d0() - 60, pg_temp.d0() - 59, pg_temp.d0() - 5],
  '«Zugang beendet»: both colleagues, also for the visit 400 days ago, not for a visit she did not perform');
select is((select count(*)::int from private.handover_entries(pg_temp.v(35), pg_temp.u('p'))), 0, 'fixture: one card has nothing to read');

-- (2) Equality per person and card: rule, rows, order and content -----------------------------------------------------------
select is(pg_temp.entries('private', x.v, x.w), pg_temp.entries('sf_old', x.v, x.w), format('same rule, rows and order: visit %s, %s', x.v, x.w))
from (select v, w from unnest(array[30, 31, 32, 33, 34, 35, 37]) v, unnest(array['p', 'k', 'two', 'mitte', 'gone1', 'fremd', 'stranger', null]) w) x;

-- (3) Equality through the signed-in reader; case 209 holds the ties and is moved out of the way first --------------------
update public.care_visits set time_start = time '08:00' + make_interval(mins => n::int), time_end = time '09:00'
from generate_series(20, 22) n where id = pg_temp.v(n);
select is(pg_temp.entries('private', 36, w), pg_temp.entries('sf_old', 36, w), format('same rows without a tie: visit 36, %s', w))
from unnest(array['p', 'k', 'two']) w;
select is(pg_temp.reader('public', pg_temp.d0() + d, w), pg_temp.reader('sf_old', pg_temp.d0() + d, w),
  format('same answer of field_since_last: day %s, %s', d, coalesce(w, 'not signed in')))
from unnest(array[0, 1]) d, unnest(array['p', 'k', 'two', 'mitte', 'gone1', 'fremd', 'stranger', null]) w;
select isnt(pg_temp.reader('public', pg_temp.d0(), 'p'), '(none)', 'the reader''s comparison is not empty');

-- (4) Ties: today each tied visit can be the start. Force each choice in the old functions by moving the others aside, then
-- compare with the new list on the real tie.
create temp table choice (w text, kind text, entry_id text, since timestamptz);
do $$ declare c int; o int; begin
  foreach c in array array[20, 21, 22] loop
    for o in 20..22 loop
      update public.care_visits set time_start = case when o = c then time '08:00' else time '07:59' end where id = pg_temp.v(o);
    end loop;
    if c < 22 then insert into choice select 'p', e.kind, e.entry_id, (select since_at from sf_old.handover_rule(pg_temp.v(36), pg_temp.u('p')))
      from sf_old.handover_entries(pg_temp.v(36), pg_temp.u('p')) e; end if;
    insert into choice select 'k', e.kind, e.entry_id, (select since_at from sf_old.handover_rule(pg_temp.v(36), pg_temp.u('k')))
      from sf_old.handover_entries(pg_temp.v(36), pg_temp.u('k')) e;
  end loop;
  update public.care_visits set time_start = '08:00' where id in (pg_temp.v(20), pg_temp.v(21), pg_temp.v(22));
end $$;
select is((select array_agg(x.c order by x.w) from (select w, count(distinct since)::int c from choice group by w) x), array[3, 2], 'fixture: each choice has its own start (k: 3, p: 2)');
select cmp_ok((select count(*) from (select entry_id from choice where w = 'p' group by entry_id having count(*) = 1) x), '>', 0::bigint, 'fixture: the choice changes her list');
select is((select since_at from private.handover_rule(pg_temp.v(36), pg_temp.u(w))), (select min(since) from choice where choice.w = x.w), format('a tie starts at the earliest: %s', w))
from unnest(array['p', 'k']) x(w);
select set_eq(format($$ select kind, entry_id from private.handover_entries(pg_temp.v(36), pg_temp.u(%L)) $$, w), format($$ select kind, entry_id from choice where w = %L $$, w),
  format('a tie loses no entry of any choice: %s', w)) from unnest(array['p', 'k']) w;

-- (5) The record written at «Einsatz starten» ---------------------------------------------------------------------------------
create temp table expected as
select x.v, x.w, r.rule, r.since_at, e.entries, jsonb_array_length(e.entries) as n
from (values (30, 'p'), (31, 'k'), (32, 'two'), (34, 'p'), (35, 'p')) x(v, w), lateral sf_old.handover_rule(pg_temp.v(x.v), pg_temp.u(x.w)) r,
     lateral (select coalesce(jsonb_agg(jsonb_build_object('kind', o.kind, 'id', o.entry_id) order by o.at, o.entry_id), '[]'::jsonb) as entries
              from sf_old.handover_entries(pg_temp.v(x.v), pg_temp.u(x.w)) o) e;
-- FIELD-DEGRADE-1a (0238): each start reports, as start_visit does, that all these entries were on the screen.
do $$ declare x record; begin
  for x in select * from expected loop
    perform set_config('navora.look_back', jsonb_build_object('visit', pg_temp.v(x.v), 'state', 'loaded',
      'seen', (select coalesce(jsonb_agg(o ->> 'id'), '[]'::jsonb) from jsonb_array_elements(x.entries) o))::text, true);
    insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, actor_id)
    values ('00000000-0000-4000-b000-000000000011', pg_temp.v(x.v), pg_temp.c(101), 'started', 'planned', 'in_progress', pg_temp.u(x.w));
  end loop;
  perform set_config('navora.look_back', '', true);
end $$;
select is((select row(s.rule, s.since_at, s.entries, s.entry_count)::text from public.handover_shown s where s.visit_id = pg_temp.v(x.v)),
          row(x.rule, x.since_at, x.entries, x.n)::text, format('the start of visit %s by %s stores the same record', x.v, x.w)) from expected x;
select cmp_ok((select n from expected where v = 30), '>=', 22, 'the compared record is not empty');

-- (6) Nobody sees more -------------------------------------------------------------------------------------------------------
select is((select count(*)::int from private.handover_entries(pg_temp.v(30), pg_temp.u(w))), 0, format('no entry of Nord''s visit for %s', w))
from unnest(array['mitte', 'fremd', 'stranger']) w;
select is((select count(*)::int from private.handover_entries(pg_temp.v(32), pg_temp.u('k')) where kind in ('case_pause', 'medical_order')), 0,
  'case handed to another team: Nord does not read what is for the holding team');
select is((select count(*)::int from private.handover_entries(pg_temp.v(32), pg_temp.u('two')) where kind in ('case_pause', 'medical_order')), 2,
  'and a member of both teams does');
select is(pg_temp.reader('public', pg_temp.d0(), w), '(none)', format('the reader returns nothing: %s', coalesce(w, 'not signed in')))
from unnest(array['gone1', 'fremd', 'stranger', null]) w;

-- (7) Work per person, not per visit: the ended access is checked behind a materialized list of people (the planner would
-- otherwise run the check once per visit again).
select matches((select prosrc from pg_proc where oid = 'private.handover_entries(uuid,uuid)'::regprocedure), 'starters as materialized', 'people are collected first');
select * from finish();
rollback;
