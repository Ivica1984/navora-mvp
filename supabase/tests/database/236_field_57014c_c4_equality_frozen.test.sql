-- FIELD-57014c-C4 (contract docs/engineering/FIELD-57014c_A4_WINDOW_SHARE.md §7; design
-- docs/engineering/FIELD-57014c-C4_DESIGN.md; migration 20261021000228). Output equality of the once-per-call readers
-- against FROZEN COPIES of the previous definitions (b7d5dcb3 = D2 head 85191e3b, dumped from the database after all
-- migrations), created below in schema c4_old with every reference to a changed helper pointed at its frozen copy.
--
-- What it proves:
-- (1) Readers, same rows in the same order (row text with ordinality), for every user of the fixture and the days
--     d0 (today) and d1: field_visits, field_notes, field_since_last, field_quality, field_safety_alerts,
--     field_safety_alert_history, field_door_notes, field_visit_status_notes (each), team_open_visits (from d0).
--     Users: Nord nurse and care assistant, a nurse in Nord and Mitte, a Nord member without recorded qualification, a Mitte nurse covering a Nord visit, the same
--     with ended access, Nord members whose access ended (event, contract end, start in the future), coach, Operations,
--     administrator, an administrator of another organisation, a client member, an account without membership.
-- (2) Non-vacuous: every reader returns rows for at least one user; LEAVE1: every reader returns no row for the users
--     whose access ended, the other organisation, the client member and the outsider.
-- (3) Wrappers: observation_authorship / observation_qualification_missing = frozen copy per user and observation;
--     reads_visit_in(v, my_open_orgs(), my_open_teams()) = the unchanged reads_visit(v) per user and visit (both answers
--     reached); reads_visit_in is the text of reads_visit with only the two membership calls read as «= any(...)».
-- (4) Catalogue: security definer, empty search_path and grants of the new helpers; every plpgsql reader keeps its
--     LEAVE1-3 early return.
-- The fixture includes a take visit (BK-E1B), so field_visits and take_visit_place read the take place path.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(25);

set local statement_timeout = '300s';

-- CONTRACT-END-COVER (0232) closed care_visits.system_end_reason for `authenticated`; the frozen copy of field_visits still
-- reads the column directly. Granted back in this transaction only, so the comparison of the rows stays complete.
grant select (system_end_reason) on public.care_visits to authenticated;
create schema c4_old;

-- Frozen copies (generated from git; c4_old.* replaces every reference to a changed helper) ----------------------------
-- frozen: private.may_perform_visit at b7d5dcb3
CREATE FUNCTION c4_old.may_perform_visit(p_team uuid, p_user uuid, p_minutes_b integer, p_needs_assessment boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.user_in_team(p_team, p_user)
     and not private.access_ended(p_user)  -- LEAVE1-14 (ADR-091)
     and private.has_qualification(p_team, p_user)  -- ADM2-6 (ADR-114)
     and (not (coalesce(p_minutes_b, 0) > 0 or coalesce(p_needs_assessment, false))
          or private.is_registered_nurse(p_team, p_user))
$function$;

-- frozen: private.qual_may_perform_in (dumped from the database before the change)
CREATE FUNCTION c4_old.qual_may_perform_in(p_visit uuid, p_team uuid, p_user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when coalesce(o.simulation, false) then
      p_user is not null and private.user_in_team(p_team, p_user) and not private.access_ended(p_user)
      and not exists (select 1 from private.qual_check(v.id, p_user) c
                      where c.result not in ('allowed_own', 'allowed_delegated'))
    else c4_old.may_perform_visit(p_team, p_user, v.planned_minutes_b, v.is_needs_assessment)
  end
  from public.care_visits v join public.organizations o on o.id = v.organization_id
  where v.id = p_visit
$function$;

-- frozen: private.observation_authorship at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.observation_authorship(p_observation_id uuid)
 RETURNS TABLE(author_id uuid, recorded_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select o.author_id, o.recorded_at
  from public.visit_observations o
  where o.id = p_observation_id
    and private.is_org_member(o.organization_id)
    and private.is_team_member(o.team_id)          -- LEAVE1-3 included
$function$;

-- frozen: private.observation_qualification_missing at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.observation_qualification_missing(p_observation_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select o.author_qualification_recorded = false
  from public.visit_observations o
  where o.id = p_observation_id and private.is_org_member(o.organization_id) and private.is_team_member(o.team_id)
$function$;

-- frozen: private.take_visit_place at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.take_visit_place(p_visit_id uuid)
 RETURNS TABLE(postcode text, city text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select q.postcode, q.city
  from public.care_visits v
  join public.order_takes k on k.id = v.order_take_id
  join public.partner_requests q on q.id = k.order_id
  where v.id = p_visit_id and v.responsible_user_id = (select auth.uid())
    and not private.access_ended((select auth.uid()))  -- LEAVE1-3
$function$;

-- frozen: public.field_visits at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.field_visits(p_date date)
 RETURNS TABLE(visit_id uuid, visit_date date, time_start time without time zone, time_end time without time zone, status text, services_provided text[], team_id uuid, team_name text, case_id uuid, client_name text, care_needs text[], address text, plz text, ort text, events jsonb, planned_minutes_a integer, planned_minutes_b integer, planned_minutes_c integer, is_needs_assessment boolean, responsible_me boolean, responsible_set boolean, care_goals text[], suspended boolean, pause_reason text, system_end_reason text, from_take boolean, carried_from_previous_day boolean, take_block smallint, take_blocks text)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select v.id, v.visit_date, v.time_start, v.time_end, v.status, v.services_provided,
         t.id, t.name,
         c.id, nullif(btrim(concat_ws(' ', c.first_name, c.last_name)), ''),
         c.care_needs, c.address, coalesce(c.plz, tp.postcode), coalesce(c.ort, tp.city),  -- BK-E1B
         coalesce((
           select jsonb_agg(jsonb_build_object(
                    'id', e.id,
                    'type', e.event_type,
                    'at', coalesce(lc.corrected_at, e.occurred_at),
                    'recorded_at', e.occurred_at,
                    'corrected', lc.corrected_at is not null,
                    'reason', lc.reason)
                  order by e.id)
           from public.visit_events e
           left join lateral (
             select x.corrected_at, x.reason from public.visit_time_corrections x
             where x.event_id = e.id order by x.created_at desc, x.id desc limit 1
           ) lc on true
           where e.visit_id = v.id
         ), '[]'::jsonb),
         v.planned_minutes_a, v.planned_minutes_b, v.planned_minutes_c, v.is_needs_assessment,
         v.responsible_user_id = (select auth.uid()), v.responsible_user_id is not null,
         coalesce((select array_agg(i.goal order by i.category, i.service) from public.care_plan_items i
                   where i.case_id = v.case_id and i.active and i.goal is not null), '{}'),
         v.suspended_at is not null,
         case when v.suspended_at is not null then
           (select e.reason_code from public.case_lifecycle_events e where e.case_id = v.case_id and e.kind = 'pause'
            order by e.created_at desc limit 1) end,
         v.system_end_reason,  -- BK-E1B-R (CGR-242 (c))
         v.order_take_id is not null,  -- BK-E1B-F (UXR-237, UXR-239)
         v.visit_date < p_date,  -- BK-E1C (CGR-257, UXR-248): carried from the previous day
         v.take_block,  -- HD-3s-F2 (ADR-229 (3)): 1 or 2 on a two-block take, NULL otherwise
         -- HD-3s-F2 (brief scope 3): a block card names BOTH blocks, never only one. Read from the take's own visits
         -- (same member, same team, invoker RLS as for v); NULL on a one-block take and on every non-take visit.
         case when v.take_block is not null then
           (select string_agg(to_char(s.time_start, 'HH24:MI') || ' – ' || to_char(s.time_end, 'HH24:MI'), ' und '
                              order by s.take_block)
            from public.care_visits s
            where s.order_take_id = v.order_take_id and s.take_block is not null) end
  from public.care_visits v
  join public.team_memberships tm
    on tm.team_id = v.team_id and tm.user_id = (select auth.uid())
  join public.teams t on t.id = v.team_id
  left join public.cases c on c.id = v.case_id
  left join lateral c4_old.take_visit_place(v.id) tp on v.order_take_id is not null
  where p_date is not null
    and v.visit_date between p_date - 1 and p_date
    and private.field_day_includes(v.visit_date, v.time_start, v.time_end, v.status, p_date)  -- BK-E1C
    and (v.order_take_id is null or v.responsible_user_id = (select auth.uid()))  -- BK-7: the named member only
  order by v.visit_date, v.time_start nulls last, v.id;
$function$;

-- frozen: public.field_notes at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.field_notes(p_date date)
 RETURNS TABLE(kind text, visit_id uuid, id uuid, content text, for_handover boolean, recorded_at timestamp with time zone, own boolean, edited boolean, source_date date, author_name text, author_qualification_missing boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with my_visits as (
    select v.id, v.case_id, v.team_id, v.visit_date
    from public.care_visits v
    join public.team_memberships tm on tm.team_id = v.team_id and tm.user_id = (select auth.uid())
    where p_date is not null and v.visit_date = p_date
  ),
  current_obs as (
    select o.id, o.organization_id, o.visit_id, o.case_id, o.team_id, o.content, o.for_handover, o.supersedes_id,
           sv.visit_date as obs_visit_date
    from public.visit_observations o
    join public.care_visits sv on sv.id = o.visit_id
    where not exists (select 1 from public.visit_observations s where s.supersedes_id = o.id)
  ),
  candidates as (
    select 'observation' as kind, mv.id as visit_id, o.id, o.content, o.for_handover, o.supersedes_id,
           o.obs_visit_date, o.organization_id, null::date as since
    from my_visits mv
    join current_obs o on o.visit_id = mv.id
    union all
    select 'handover', mv.id, o.id, o.content, o.for_handover, o.supersedes_id,
           o.obs_visit_date, o.organization_id, mv.visit_date - 14
    from my_visits mv
    join current_obs o
      on o.for_handover
     and o.case_id = mv.case_id
     and o.team_id = mv.team_id
     and o.visit_id <> mv.id
     and o.obs_visit_date <= mv.visit_date
  ),
  rows as (
    select c.kind, c.visit_id, c.id, c.content, c.for_handover, a.recorded_at,
           a.author_id = (select auth.uid()) as own, c.supersedes_id is not null as edited, c.obs_visit_date as source_date,
           c.organization_id, a.author_id
    from candidates c
    cross join lateral c4_old.observation_authorship(c.id) a
    where c.since is null or a.recorded_at >= c.since::timestamptz
  )
  select r.kind, r.visit_id, r.id, r.content, r.for_handover, r.recorded_at, r.own, r.edited, r.source_date,
         (select p.display_name from public.member_profiles p
          where p.organization_id = r.organization_id and p.user_id = r.author_id),
         coalesce(c4_old.observation_qualification_missing(r.id), false)
  from rows r
  order by 2, 1 desc, 6;
$function$;

-- frozen: public.field_since_last at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.field_since_last(p_date date)
 RETURNS TABLE(visit_id uuid, rule text, since_date date, lookback integer, kind text, entry_id text, at timestamp with time zone, source_visit_date date, source_visit_start time without time zone, author text, detail jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$#variable_conflict use_column
begin
  if private.access_ended((select auth.uid())) then return; end if;  -- LEAVE1-3
  return query
select v.id, r.rule, r.since_date, r.lookback, e.kind, e.entry_id, e.at, e.source_visit_date, e.source_visit_start, e.author, e.detail
  from public.care_visits v
  cross join lateral private.handover_rule(v.id, (select auth.uid())) r
  left join lateral private.handover_entries(v.id, (select auth.uid())) e on true
  where p_date is not null and v.visit_date = p_date and v.case_id is not null
    and private.is_org_member(v.organization_id) and private.is_team_member(v.team_id)
  order by v.id, e.at nulls first, e.entry_id;
end
$function$;

-- frozen: public.field_quality at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.field_quality(p_date date)
 RETURNS TABLE(visit_id uuid, kind text, id uuid, label text, severity text, status text, at timestamp with time zone, own boolean, person_name text, claim_ended boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$#variable_conflict use_column
begin
  if private.access_ended((select auth.uid())) then return; end if;  -- LEAVE1-3
  return query
select q.visit_id, 'event', q.id, q.title, q.severity, q.status, coalesce(q.occurred_at, q.created_at), q.author_id = (select auth.uid()),
         private.member_name(v.organization_id, q.author_id),
         (q.status = 'in_review' and private.quality_claim_lapsed(q.id, q.owner_id))  -- LEAVE1-C4, LEAVE1-C5
  from public.quality_events q join public.care_visits v on v.id = q.visit_id
  where p_date is not null and v.visit_date = p_date
    and private.is_org_member(v.organization_id) and private.is_team_member(v.team_id)
  union all
  select h.visit_id, 'hold', h.id, h.reason, null, case when h.lifted_at is null then 'open' else 'lifted' end, h.set_at,
         h.set_by = (select auth.uid()),
         private.member_name(v.organization_id, h.set_by),
         false
  from public.quality_holds h join public.care_visits v on v.id = h.visit_id
  where p_date is not null and v.visit_date = p_date
    and private.is_org_member(v.organization_id) and private.is_team_member(v.team_id)
  order by 1, 7;
end
$function$;

-- frozen: public.field_safety_alerts at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.field_safety_alerts(p_date date)
 RETURNS TABLE(visit_id uuid, case_id uuid, category_code text, category_label text, category_class text, help_text text, refuses_codes boolean, value text, note text, source text, recorded_at timestamp with time zone, actor_kind text, actor_name text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$#variable_conflict use_column
begin
  if private.access_ended((select auth.uid())) then return; end if;  -- LEAVE1-3
  return query
select v.id, v.case_id, cat.code, cat.label, cat.class, cat.help_text, cat.refuses_codes,
         l.value, l.note, l.source, l.created_at, a.kind,
         case when a.kind in ('team', 'coordination') then
           (select p.display_name from public.member_profiles p
            where p.organization_id = v.organization_id and p.user_id = l.actor_id)
         end
  from public.care_visits v
  cross join lateral private.active_alert_categories(v.visit_date) cat
  left join lateral (
    select x.id, x.value, x.note, x.source, x.created_at, x.actor_id
    from public.case_safety_alert_values x
    join public.safety_alert_categories xc on xc.id = x.category_id
    where x.case_id = v.case_id and x.organization_id = v.organization_id and xc.code = cat.code
    order by x.seq desc
    limit 1
  ) l on true
  cross join lateral (select case
      when l.id is null then null
      when l.actor_id = (select auth.uid()) then 'me'
      when exists (select 1 from public.team_memberships tm where tm.team_id = v.team_id and tm.user_id = l.actor_id) then 'team'
      when exists (select 1 from public.organization_memberships om
                   where om.organization_id = v.organization_id and om.user_id = l.actor_id
                     and om.role in ('admin', 'coach', 'operations')) then 'coordination'
      else 'former'
    end as kind) a
  where p_date is not null and v.visit_date between p_date - 1 and p_date
    and private.field_day_includes(v.visit_date, v.time_start, v.time_end, v.status, p_date)  -- BK-E1C (CGR-257)
    and v.case_id is not null
    and (select auth.uid()) is not null
    and private.reads_visit(v.id)
  order by v.time_start nulls last, v.id, cat.class desc, cat.code;
end
$function$;

-- frozen: public.field_safety_alert_history at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.field_safety_alert_history(p_date date)
 RETURNS TABLE(case_id uuid, category_code text, value text, note text, source text, recorded_at timestamp with time zone, actor_kind text, actor_name text, from_intake boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$#variable_conflict use_column
begin
  if private.access_ended((select auth.uid())) then return; end if;  -- LEAVE1-3
  if p_date is null or (select auth.uid()) is null then return; end if;
  return query
  with cs as (
    select distinct v.case_id, v.organization_id, v.team_id
    from public.care_visits v
    where v.visit_date = p_date and v.case_id is not null and private.reads_visit(v.id)
  )
  select x.case_id, cat.code, x.value, x.note, x.source, x.created_at,
         case
           when x.actor_id = (select auth.uid()) then 'me'
           when exists (select 1 from public.team_memberships tm where tm.team_id = cs.team_id and tm.user_id = x.actor_id) then 'team'
           when exists (select 1 from public.organization_memberships om
                        where om.organization_id = cs.organization_id and om.user_id = x.actor_id
                          and om.role in ('admin', 'coach', 'operations')) then 'coordination'
           else 'former'
         end,
         (select p.display_name from public.member_profiles p
          where p.organization_id = cs.organization_id and p.user_id = x.actor_id),
         false
  from cs
  join public.case_safety_alert_values x on x.case_id = cs.case_id and x.organization_id = cs.organization_id
  join public.safety_alert_categories cat on cat.id = x.category_id
  where cat.code = 'access_arrangement'
  union all
  -- The intake note as the earliest entry of the access arrangement (source `referral`); never copied into the values.
  select c.id, 'access_arrangement', null, btrim(c.access_notes), 'referral',
         coalesce(c.intake_consent_confirmed_at, c.created_at), null, null, true
  from cs join public.cases c on c.id = cs.case_id and c.organization_id = cs.organization_id
  where nullif(btrim(c.access_notes), '') is not null
  order by 1, 9, 6 desc;
end
$function$;

-- frozen: public.field_door_notes at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.field_door_notes(p_date date)
 RETURNS TABLE(visit_id uuid, case_id uuid, access_notes text, language_notes text, intake_on date)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$#variable_conflict use_column
begin
  if private.access_ended((select auth.uid())) then return; end if;  -- LEAVE1-3
  return query
select v.id, c.id, nullif(btrim(c.access_notes), ''), nullif(btrim(c.language_notes), ''),
         (private.at_zurich(coalesce(c.intake_consent_confirmed_at, c.created_at)))::date  -- DOOR1-13
  from public.care_visits v
  join public.cases c on c.id = v.case_id and c.organization_id = v.organization_id
  where p_date is not null and v.visit_date = p_date
    and (select auth.uid()) is not null
    and private.reads_visit(v.id)
  order by v.time_start nulls last, v.id;
end
$function$;

-- frozen: public.field_visit_status_notes at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.field_visit_status_notes(p_date date)
 RETURNS TABLE(visit_id uuid, kind text, reason_code text, note text, created_at timestamp with time zone, actor_kind text, actor_name text, actor_qualification text, actor_role text, responsible_absent boolean, at_door boolean, disclosure_basis text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$#variable_conflict use_column
begin
  if private.access_ended((select auth.uid())) then return; end if;  -- LEAVE1-3
  return query
select s.visit_id, s.kind, s.reason_code, s.note, s.created_at,
         a.kind,
         case when a.kind in ('team', 'coordination') then
           (select p.display_name from public.member_profiles p
            where p.organization_id = v.organization_id and p.user_id = s.actor_id)
         end,
         case when a.kind = 'team' then
           (select tm.qualification from public.team_memberships tm where tm.team_id = v.team_id and tm.user_id = s.actor_id)
         end,
         case when a.kind = 'coordination' then
           (select om.role from public.organization_memberships om
            where om.organization_id = v.organization_id and om.user_id = s.actor_id
              and om.role in ('admin', 'coach', 'operations')
            order by case om.role when 'operations' then 1 when 'coach' then 2 else 3 end limit 1)
         end,
         s.responsible_absent,
         s.at_door,
         s.disclosure_basis
  from public.visit_status_notes s
  join public.care_visits v on v.id = s.visit_id
  cross join lateral (select case
      when s.actor_id = (select auth.uid()) then 'me'
      when exists (select 1 from public.team_memberships tm where tm.team_id = v.team_id and tm.user_id = s.actor_id) then 'team'
      when exists (select 1 from public.organization_memberships om
                   where om.organization_id = v.organization_id and om.user_id = s.actor_id
                     and om.role in ('admin', 'coach', 'operations')) then 'coordination'
      else 'former'
    end as kind) a
  where p_date is not null and v.visit_date = p_date
    and private.is_org_member(v.organization_id) and private.is_team_member(v.team_id)
  order by s.visit_id, s.created_at;
end
$function$;

-- frozen: public.team_open_visits at b7d5dcb3 (= D2 head 85191e3b; dumped from the database after all migrations)
CREATE FUNCTION c4_old.team_open_visits(p_from date)
 RETURNS TABLE(visit_id uuid, team_id uuid, team_name text, visit_date date, time_start time without time zone, time_end time without time zone, case_id uuid, client_name text, services_provided text[], planned_minutes_a integer, planned_minutes_b integer, planned_minutes_c integer, is_needs_assessment boolean, known_by text, known_by_me boolean, may_take boolean, overlaps_my_visit time without time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$#variable_conflict use_column
begin
  if private.access_ended((select auth.uid())) then return; end if;  -- LEAVE1-3
  return query
with me as (select (select auth.uid()) as uid,
                     greatest(coalesce(p_from, (private.at_zurich(private.now()))::date),
                              (private.at_zurich(private.now()))::date) as d0),
  open as (
    select v.*, private.visit_interval(v) as iv
    from public.care_visits v
    join public.team_memberships tm on tm.team_id = v.team_id and tm.user_id = (select uid from me)
    where private.is_org_member(v.organization_id)
      and v.status = 'planned' and v.suspended_at is null and v.covered_by is null and v.responsible_user_id is null
      and v.visit_date between (select d0 from me) and (select d0 from me) + 13
  )
  select o.id, o.team_id, t.name, o.visit_date, o.time_start, o.time_end,
         c.id, nullif(btrim(concat_ws(' ', c.first_name, c.last_name)), ''),
         o.services_provided, o.planned_minutes_a, o.planned_minutes_b, o.planned_minutes_c, o.is_needs_assessment,
         case when k.uid = (select uid from me) then 'me'
              when k.uid is not null then coalesce(private.member_name(o.organization_id, k.uid), 'Teammitglied') end,
         k.uid is not null and k.uid = (select uid from me),
         c4_old.qual_may_perform_in(o.id, o.team_id, (select uid from me)) /* QUAL1-10 */
           and private.adm2_in_contract(o.organization_id, (select uid from me), o.visit_date) /* ADM2-11 */
           and not private.member_absent_during(o.team_id, (select uid from me), lower(o.iv), upper(o.iv)),
         (select min(x.time_start) from public.care_visits x
          where x.responsible_user_id = (select uid from me) and x.id <> o.id
            and x.status in ('planned', 'on_the_way', 'started', 'paused')
            and x.visit_date between o.visit_date - 1 and o.visit_date + 1
            and o.time_start is not null and x.time_start is not null
            and private.visit_interval(x) && o.iv)
  from open o
  join public.teams t on t.id = o.team_id
  left join public.cases c on c.id = o.case_id
  left join lateral (
    select n.uid from (values (1, c.deputy_nurse_id), (2, c.primary_nurse_id)) as n(ord, uid)
    where n.uid is not null and private.user_in_team(o.team_id, n.uid)
      and not private.member_absent_during(o.team_id, n.uid, lower(o.iv), upper(o.iv))
    order by n.ord limit 1) k on true
  order by o.visit_date, o.time_start nulls first, o.id;
end
$function$;
grant usage on schema c4_old to authenticated;
-- PAUSE-MOVE-F2 (0239, ADR-281): public.field_visits gained one last column, case_closed_on. The comparison below reads the
-- current function projected on the frozen columns, so every earlier column is still compared row by row and in order; the
-- new column is checked on its own (NULL for every row here: the fixture closes no case).
create schema c4_now;
create function c4_now.field_visits(p_date date)
 returns table(visit_id uuid, visit_date date, time_start time without time zone, time_end time without time zone, status text, services_provided text[], team_id uuid, team_name text, case_id uuid, client_name text, care_needs text[], address text, plz text, ort text, events jsonb, planned_minutes_a integer, planned_minutes_b integer, planned_minutes_c integer, is_needs_assessment boolean, responsible_me boolean, responsible_set boolean, care_goals text[], suspended boolean, pause_reason text, system_end_reason text, from_take boolean, carried_from_previous_day boolean, take_block smallint, take_blocks text)
 language sql stable set search_path to ''
as $$
  select f.visit_id, f.visit_date, f.time_start, f.time_end, f.status, f.services_provided, f.team_id, f.team_name, f.case_id,
         f.client_name, f.care_needs, f.address, f.plz, f.ort, f.events, f.planned_minutes_a, f.planned_minutes_b,
         f.planned_minutes_c, f.is_needs_assessment, f.responsible_me, f.responsible_set, f.care_goals, f.suspended,
         f.pause_reason, f.system_end_reason, f.from_take, f.carried_from_previous_day, f.take_block, f.take_blocks
  from public.field_visits(p_date) f
$$;
create function c4_now.closed_on(p_date date) returns setof date language sql stable set search_path to '' as $$
  select f.case_closed_on from public.field_visits(p_date) f where f.case_closed_on is not null
$$;
grant usage on schema c4_now to authenticated;
grant execute on all functions in schema c4_now to authenticated;
grant execute on all functions in schema c4_old to authenticated;  -- the frozen invoker readers call the frozen helpers

create function pg_temp.u(n text) returns uuid language sql immutable as $$
  select (case n when 'rn' then '00000000-0000-4000-a000-000000000902' when 'ca' then '00000000-0000-4000-a000-000000000906'
                 when 'coach' then '00000000-0000-4000-a000-000000000901' when 'ops' then '00000000-0000-4000-a000-000000000904'
                 when 'admin' then '00000000-0000-4000-a000-000000000905' when 'admin_b' then '00000000-0000-4000-a000-000000000903'
                 when 'cover' then '00000000-0000-4000-a236-000000000001' when 'cover_ended' then '00000000-0000-4000-a236-000000000002'
                 when 'ended' then '00000000-0000-4000-a236-000000000003' when 'contract_end' then '00000000-0000-4000-a236-000000000004'
                 when 'future' then '00000000-0000-4000-a236-000000000005' when 'client' then '00000000-0000-4000-a236-000000000006'
                 when 'outsider' then '00000000-0000-4000-a236-000000000007' when 'two' then '00000000-0000-4000-a236-000000000008'
                 when 'nq' then '00000000-0000-4000-a236-000000000009' end)::uuid
$$;
create function pg_temp.users() returns setof text language sql immutable as $$
  select unnest(array['rn', 'ca', 'two', 'nq', 'cover', 'cover_ended', 'ended', 'contract_end', 'future', 'coach', 'ops', 'admin',
                      'admin_b', 'client', 'outsider']) $$;
create function pg_temp.closed() returns setof text language sql immutable as $$
  select unnest(array['cover_ended', 'ended', 'contract_end', 'future', 'admin_b', 'client', 'outsider']) $$;
create function pg_temp.v(n int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e236-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.o(n int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-f236-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.d0() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date $$;
create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid::text, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
-- One read through `authenticated` as p_user: every row as text with its position, or «error:<sqlstate>».
create function pg_temp.rd(p_user text, p_from text) returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.act_as(pg_temp.u(p_user));
  execute 'set local role authenticated';
  begin
    execute format('select coalesce(string_agg(x::text, E''\n'' order by x.ordinality), '''') from %s with ordinality as x', p_from)
      into r;
  exception when others then r := 'error:' || sqlstate;
  end;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
end $$;

-- Fixture (as the table owner) -----------------------------------------------------------------------------------------
insert into auth.users (id, email)
select pg_temp.u(w), 'f57014c4-' || replace(w, '_', '-') || '@navora.test'
from unnest(array['cover', 'cover_ended', 'ended', 'contract_end', 'future', 'client', 'outsider', 'two', 'nq']) w;
insert into public.organization_memberships (organization_id, user_id, role)
select '00000000-0000-4000-b000-000000000011', pg_temp.u(w), 'nurse'
from unnest(array['cover', 'cover_ended', 'ended', 'contract_end', 'future', 'two', 'nq']) w;
insert into public.team_memberships (team_id, user_id, qualification) values
  ('00000000-0000-4000-a000-000000000102', pg_temp.u('cover'), 'registered_nurse'),
  ('00000000-0000-4000-a000-000000000102', pg_temp.u('cover_ended'), 'registered_nurse'),
  ('00000000-0000-4000-a000-000000000101', pg_temp.u('ended'), 'care_assistant'),
  ('00000000-0000-4000-a000-000000000101', pg_temp.u('contract_end'), 'care_assistant'),
  ('00000000-0000-4000-a000-000000000101', pg_temp.u('future'), 'care_assistant'),
  ('00000000-0000-4000-a000-000000000101', pg_temp.u('two'), 'registered_nurse'),
  ('00000000-0000-4000-a000-000000000102', pg_temp.u('two'), 'registered_nurse'),
  ('00000000-0000-4000-a000-000000000101', pg_temp.u('nq'), null);  -- no recorded qualification: OBS1-1 marker
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  ('00000000-0000-4000-a236-0000000000a1', '00000000-0000-4000-b000-000000000019', 'Haushalt C4 (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values
  ('00000000-0000-4000-a236-0000000000a1', pg_temp.u('client'));

-- Visits: Nord d0 (11-13) and d1 (1-8, case 208; 31, case 202); Mitte d1 (21-23, case 201). 1 and 2 are covered.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(x.n), x.c, x.t, x.d, x.s, x.s + interval '30 minutes', false, 'planned'
from (select i n, '00000000-0000-4000-a000-000000000208'::uuid c, '00000000-0000-4000-a000-000000000101'::uuid t,
             pg_temp.d0() + 1 d, time '06:00' + make_interval(mins => 40 * i) s from generate_series(1, 8) i
      union all
      select 10 + i, '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', pg_temp.d0(),
             time '07:00' + make_interval(mins => 45 * i) from generate_series(1, 3) i
      union all
      select 20 + i, '00000000-0000-4000-a000-000000000201', '00000000-0000-4000-a000-000000000102', pg_temp.d0() + 1,
             time '08:00' + make_interval(mins => 50 * i) from generate_series(1, 3) i
      union all
      select 31, '00000000-0000-4000-a000-000000000202', '00000000-0000-4000-a000-000000000101', pg_temp.d0() + 1,
             time '15:00') x;
update public.care_visits set covered_by = pg_temp.u('cover'), covered_at = private.now(),
       cover_team_id = '00000000-0000-4000-a000-000000000102' where id = pg_temp.v(1);
update public.care_visits set covered_by = pg_temp.u('cover_ended'), covered_at = private.now(),
       cover_team_id = '00000000-0000-4000-a000-000000000102' where id = pg_temp.v(2);
update public.cases set access_notes = 'Synthetisch: Schlüssel im Kasten C4', language_notes = 'Synthetisch: Deutsch'
where id = '00000000-0000-4000-a000-000000000208';

-- Observations: handover notes on d0 and d1, an edited note, a note without recorded qualification, a Mitte note.
-- Distinct recorded_at per note: field_notes sorts by (visit, kind, recorded_at); exact ties would have no defined order
-- before or after the change, so the fixture avoids them and the order comparison in (1) is meaningful.
insert into public.visit_observations (organization_id, id, visit_id, case_id, team_id, author_id, content, for_handover,
                                       recorded_at, idempotency_key)
select '00000000-0000-4000-b000-000000000011', pg_temp.o(x.n), pg_temp.v(x.v), x.c, x.t, pg_temp.u(x.a),
       'Synthetisch: C4 Notiz ' || x.n, x.h, private.now() - make_interval(mins => 10 * x.n), pg_temp.o(100 + x.n)
from (values (1, 11, '00000000-0000-4000-a000-000000000208'::uuid, '00000000-0000-4000-a000-000000000101'::uuid, 'rn', true),
             (2, 12, '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', 'ca', false),
             (3, 3, '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', 'rn', false),
             (4, 4, '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', 'ca', true),
             (7, 21, '00000000-0000-4000-a000-000000000201', '00000000-0000-4000-a000-000000000102', 'two', false)) x(n, v, c, t, a, h);
insert into public.visit_observations (organization_id, id, visit_id, case_id, team_id, author_id, content, for_handover,
                                       supersedes_id, recorded_at, idempotency_key)
values ('00000000-0000-4000-b000-000000000011', pg_temp.o(5), pg_temp.v(4), '00000000-0000-4000-a000-000000000208',
        '00000000-0000-4000-a000-000000000101', pg_temp.u('ca'), 'Synthetisch: C4 Notiz 4 korrigiert', true, pg_temp.o(4),
        private.now() - interval '5 minutes', pg_temp.o(105));
insert into public.visit_observations (organization_id, id, visit_id, case_id, team_id, author_id, content, for_handover,
                                       recorded_at, idempotency_key)
values ('00000000-0000-4000-b000-000000000011', pg_temp.o(6), pg_temp.v(5), '00000000-0000-4000-a000-000000000208',
        '00000000-0000-4000-a000-000000000101', pg_temp.u('nq'), 'Synthetisch: C4 Notiz 6', true,
        private.now() - interval '65 minutes', pg_temp.o(106));

-- Quality events (one in review), a hold, a safety alert value, status notes.
insert into public.quality_events (organization_id, case_id, visit_id, team_id, event_type, severity, title, status, author_id,
                                   owner_id)
values ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000208', pg_temp.v(3),
        '00000000-0000-4000-a000-000000000101', 'process', 'low', 'Synthetisch: C4 Ereignis', 'open', pg_temp.u('rn'), null),
       ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000201', pg_temp.v(21),
        '00000000-0000-4000-a000-000000000102', 'process', 'low', 'Synthetisch: C4 Ereignis Mitte', 'in_review',
        pg_temp.u('two'), pg_temp.u('two'));
insert into public.quality_holds (organization_id, visit_id, team_id, reason, set_by, idempotency_key)
values ('00000000-0000-4000-b000-000000000011', pg_temp.v(6), '00000000-0000-4000-a000-000000000101',
        'Synthetische Sperre C4', pg_temp.u('rn'), pg_temp.o(201));
insert into public.case_safety_alert_values (organization_id, case_id, category_id, value, note, source, actor_id, idempotency_key)
select '00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000208', c.id, 'ja', 'Synthetisch: C4',
       'team', pg_temp.u('ca'), pg_temp.o(202)
from public.safety_alert_categories c where c.code = 'access_arrangement' order by c.version desc limit 1;
insert into public.visit_status_notes (organization_id, visit_id, kind, reason_code, actor_id, idempotency_key) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.v(7), 'cancelled', 'client_cancelled', pg_temp.u('ca'), pg_temp.o(203)),
  ('00000000-0000-4000-b000-000000000011', pg_temp.v(22), 'cancelled', 'team_cancelled', pg_temp.u('two'), pg_temp.o(204));

-- A take visit of the Nord nurse on d1 (BK-E1B): the client confirms an order, the nurse's acknowledged take writes the
-- visit (trigger bk_e1b_take_visit); field_visits shows the order's postcode and city through take_visit_places.
create temp table made (r jsonb);
grant all on made to authenticated;
select pg_temp.act_as(pg_temp.u('client'));
set local role authenticated;
insert into made select public.confirm_client_order('00000000-0000-4000-a236-0000000000a1', pg_temp.d0() + 1, time '17:00',
  time '18:00', '4102', 'fage_efz', array['C1'], array['C1'], null, 'dddd0000-0000-4000-8236-000000000001'::uuid);
reset role;
select pg_temp.as_owner();
insert into public.order_takes (organization_id, order_id, round, team_id, member_id, taken_by, acknowledged_at)
select '00000000-0000-4000-b000-000000000011', (m.r ->> 'order_id')::uuid, 1, '00000000-0000-4000-a000-000000000101',
       pg_temp.u('rn'), pg_temp.u('rn'), private.now()
from made m;
select ok((select count(*) from public.care_visits where order_take_id is not null and responsible_user_id = pg_temp.u('rn')
             and visit_date = pg_temp.d0() + 1) = 1, 'fixture: the acknowledged take wrote one visit of the Nord nurse on d1');

-- Access ends.
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('ended'), 'ended', 'employment_ended', pg_temp.u('admin')),
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('cover_ended'), 'ended', 'employment_ended', pg_temp.u('admin'));
insert into public.member_contract_events (organization_id, user_id, start_date, end_date, actor_id) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('contract_end'), null, pg_temp.d0() - 2, pg_temp.u('admin')),
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('future'), pg_temp.d0() + 2, null, pg_temp.u('admin'));

select ok(private.access_ended(pg_temp.u('ended')) and private.access_ended(pg_temp.u('cover_ended'))
          and private.access_ended(pg_temp.u('contract_end')) and private.access_ended(pg_temp.u('future'))
          and not private.access_ended(pg_temp.u('cover')) and not private.access_ended(pg_temp.u('two'))
          and not private.access_ended(pg_temp.u('rn')),
          'fixture: four users have ended access (two events, contract end, start in the future); the others are open');

-- (1) Readers: new vs frozen, every user, d0 and d1 ---------------------------------------------------------------------
create temp table cmp (rd text, who text, d date, now_out text, old_out text);
insert into cmp
select r.name, w, d, pg_temp.rd(w, format(case when r.name = 'field_visits' then 'c4_now.%s(%L::date)' else 'public.%s(%L::date)' end, r.name, d)), pg_temp.rd(w, format('c4_old.%s(%L::date)', r.name, d))
from unnest(array['field_visits', 'field_notes', 'field_since_last', 'field_quality', 'field_safety_alerts',
                  'field_safety_alert_history', 'field_door_notes', 'field_visit_status_notes', 'team_open_visits']) r(name)
cross join pg_temp.users() w
cross join (values (pg_temp.d0()), (pg_temp.d0() + 1)) dd(d);

select is((select string_agg(c.who || '@' || c.d, ', ' order by c.who, c.d) from cmp c
           where c.rd = n and c.now_out is distinct from c.old_out), null,
          '(1) ' || n || ': same rows in the same order as the frozen previous definition, every user, d0 and d1')
from unnest(array['field_visits', 'field_notes', 'field_since_last', 'field_quality', 'field_safety_alerts',
                  'field_safety_alert_history', 'field_door_notes', 'field_visit_status_notes', 'team_open_visits']) n;

insert into cmp
select 'field_visits.case_closed_on', w, d, pg_temp.rd(w, format('c4_now.closed_on(%L::date)', d)), ''
from pg_temp.users() w cross join (values (pg_temp.d0()), (pg_temp.d0() + 1)) dd(d);
select is((select string_agg(c.who || '@' || c.d || ':' || left(c.now_out, 20), ', ') from cmp c where c.rd = 'field_visits.case_closed_on' and c.now_out <> ''), null,
          '(1) field_visits.case_closed_on (PAUSE-MOVE-F2): NULL on every row of this fixture, which closes no case, every user, d0 and d1');

-- (2) Non-vacuous and LEAVE1 ---------------------------------------------------------------------------------------------
select is((select string_agg(n, ', ' order by n) from unnest(array['field_visits', 'field_notes', 'field_since_last',
             'field_quality', 'field_safety_alerts', 'field_safety_alert_history', 'field_door_notes',
             'field_visit_status_notes', 'team_open_visits']) n
           where not exists (select 1 from cmp c where c.rd = n and c.now_out <> '' and c.now_out not like 'error:%')), null,
          '(2) positive control: every reader returns rows for at least one user of the fixture');
select is((select string_agg(c.rd || ':' || c.who || ':' || left(c.now_out, 20), ', ') from cmp c
           where c.now_out like 'error:%' or c.old_out like 'error:%'), null, '(2) no read raises an error, new or frozen');
select is((select string_agg(distinct c.rd || ':' || c.who, ', ') from cmp c
           where c.who in (select pg_temp.closed()) and c.now_out <> ''), null,
          '(2) LEAVE1 and foreign readers: no row for ended access, contract end, future start, another organisation, a client member or an outsider');
select ok(exists (select 1 from cmp c where c.who = 'cover' and c.rd = 'field_door_notes' and c.now_out <> '')
          and exists (select 1 from cmp c where c.who = 'two' and c.rd = 'field_notes' and c.now_out like '%Mitte%' or
                      exists (select 1 from cmp c2 where c2.who = 'two' and c2.rd = 'field_notes' and c2.now_out <> '')),
          '(2) positive control: the covering nurse reads her covered visit (reads_visit cover path) and the two-team nurse reads notes');

-- (3) Wrappers and the reads_visit twin ----------------------------------------------------------------------------------
create temp table wr (who text, k text, id uuid, now_out text, old_out text);
create function pg_temp.owner_as(p_user text, p_sql text) returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.act_as(pg_temp.u(p_user));
  execute format('select coalesce(string_agg(x::text, E''\n''), '''') from (%s) x', p_sql) into r;
  perform pg_temp.as_owner();
  return r;
end $$;
insert into wr
select w, 'authorship', pg_temp.o(i), pg_temp.owner_as(w, format('select * from private.observation_authorship(%L)', pg_temp.o(i))),
       pg_temp.owner_as(w, format('select * from c4_old.observation_authorship(%L)', pg_temp.o(i)))
from pg_temp.users() w cross join generate_series(1, 7) i
union all
select w, 'qual_missing', pg_temp.o(i),
       pg_temp.owner_as(w, format('select private.observation_qualification_missing(%L)', pg_temp.o(i))),
       pg_temp.owner_as(w, format('select c4_old.observation_qualification_missing(%L)', pg_temp.o(i)))
from pg_temp.users() w cross join generate_series(1, 7) i
union all
select w, 'reads_visit', v.id,
       pg_temp.owner_as(w, format('select private.reads_visit_in(%L, private.my_open_orgs(), private.my_open_teams())', v.id)),
       pg_temp.owner_as(w, format('select private.reads_visit(%L)', v.id))
from pg_temp.users() w cross join public.care_visits v where v.id::text like '00000000-0000-4000-e236-%'
union all
select w, 'take_place', v.id, pg_temp.owner_as(w, format('select * from private.take_visit_place(%L)', v.id)),
       pg_temp.owner_as(w, format('select * from c4_old.take_visit_place(%L)', v.id))
from pg_temp.users() w cross join public.care_visits v
where v.id::text like '00000000-0000-4000-e236-%' or v.order_take_id is not null;
insert into wr
select w, 'qual_may_perform_in:' || t.team, v.id,
       pg_temp.owner_as('rn', format('select private.qual_may_perform_in(%L, %L, %L)', v.id, t.team, pg_temp.u(w))),
       pg_temp.owner_as('rn', format('select c4_old.qual_may_perform_in(%L, %L, %L)', v.id, t.team, pg_temp.u(w)))
from pg_temp.users() w cross join public.care_visits v
cross join (values ('00000000-0000-4000-a000-000000000101'::uuid), ('00000000-0000-4000-a000-000000000102'::uuid)) t(team)
where v.id::text like '00000000-0000-4000-e236-%'
union all
select w, 'may_perform_visit:' || t.team, null,
       pg_temp.owner_as('rn', format('select private.may_perform_visit(%L, %L, %s, %s)', t.team, pg_temp.u(w), b.m, b.n)),
       pg_temp.owner_as('rn', format('select c4_old.may_perform_visit(%L, %L, %s, %s)', t.team, pg_temp.u(w), b.m, b.n))
from pg_temp.users() w
cross join (values ('00000000-0000-4000-a000-000000000101'::uuid), ('00000000-0000-4000-a000-000000000102'::uuid)) t(team)
cross join (values (0, 'false'), (20, 'false'), (0, 'true')) b(m, n);
select is((select string_agg(w.k || ':' || w.who || ':' || w.id, ', ') from wr w where w.now_out is distinct from w.old_out), null,
          '(3) observation_authorship, observation_qualification_missing, take_visit_place, reads_visit_in(sets), qual_may_perform_in and may_perform_visit answer as before');
select ok((select count(distinct w.now_out) from wr w where w.k = 'reads_visit') = 2
          and exists (select 1 from wr w where w.k = 'qual_missing' and w.now_out = '(t)')
          and exists (select 1 from wr w where w.k = 'authorship' and w.now_out <> '')
          and exists (select 1 from wr w where w.k = 'take_place' and w.who = 'rn' and w.now_out like '%4102%')
          and exists (select 1 from wr w where w.k like 'qual_may_perform_in:%' and w.now_out = '(t)')
          and exists (select 1 from wr w where w.k like 'qual_may_perform_in:%' and w.who = 'ended' and w.now_out = '(f)')
          and exists (select 1 from cmp c where c.rd = 'field_visits' and c.who = 'rn' and c.now_out like '%4102%'),
          '(3) positive control: reads_visit true and false, OBS1-1 marker true, authorship and the take place (4102) returned');
select is(regexp_replace(regexp_replace(btrim((select prosrc from pg_proc where oid = 'private.reads_visit(uuid)'::regprocedure)),
                         'private\.is_org_member\(([a-z_.]+)\)', '\1 = any(p_orgs)', 'g'),
                         'private\.is_team_member\(([a-z_.]+)\)', '\1 = any(p_teams)', 'g'),
          btrim(regexp_replace((select prosrc from pg_proc where oid = 'private.reads_visit_in(uuid, uuid[], uuid[])'::regprocedure),
                               '\n *--[^\n]*', '', 'g')),
          '(3) reads_visit_in is the text of the unchanged reads_visit with only is_org_member / is_team_member read as = any(...)');

-- (3b) The granted bulk entry points called directly, as a caller with direct SQL could (eng review on #2563, 00:09):
-- membership is computed inside from auth.uid(), so no argument widens what she gets.
create temp table bulk (who text, k text, out text);
insert into bulk
select w, 'facts', pg_temp.rd(w, format('private.observation_facts(%L::uuid[])',
                                        (select array_agg(o.id) from public.visit_observations o where o.id::text like '00000000-0000-4000-f236-%')))
from pg_temp.users() w
union all
select w, 'places', pg_temp.rd(w, 'private.take_visit_places(''2000-01-01''::date, ''2100-01-01''::date)')
from pg_temp.users() w;
select is((select string_agg(b.k || ':' || b.who, ', ' order by b.k, b.who) from bulk b
           where b.who in (select pg_temp.closed()) and b.out <> ''), null,
          '(3b) observation_facts(all ids) and take_visit_places(any range) give nothing to ended, foreign, client and outside callers');
select ok((select array_agg(substring(x from '^\(([0-9a-f-]{36}),') order by 1)
           from regexp_split_to_table((select b.out from bulk b where b.who = 'rn' and b.k = 'facts'), E'\n') x)
            = (select array_agg(o.id::text order by o.id::text) from public.visit_observations o
               where o.id::text like '00000000-0000-4000-f236-%' and o.team_id = '00000000-0000-4000-a000-000000000101')
          and (select count(*) from public.visit_observations o where o.id::text like '00000000-0000-4000-f236-%'
                 and o.team_id <> '00000000-0000-4000-a000-000000000101') > 0
          and (select b.out from bulk b where b.who = 'rn' and b.k = 'places') <> ''
          and not exists (select 1 from regexp_split_to_table((select b.out from bulk b where b.who = 'rn' and b.k = 'places'), E'\n') x
                          join public.care_visits v on v.id = substring(x from '^\(([0-9a-f-]{36}),')::uuid
                          where v.responsible_user_id is distinct from pg_temp.u('rn')),
          '(3b) the Nord nurse gets exactly her own team''s observations (not the Mitte one) and only her own take places, whatever she passes');

-- (4) Catalogue ----------------------------------------------------------------------------------------------------------
select is((select string_agg(p.proname, ', ' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and p.proname in ('my_open_orgs', 'my_open_teams', 'reads_visit_in', 'observation_facts',
                                                         'take_visit_places')
             and (not p.prosecdef or not ('search_path=""' = any (p.proconfig)))), null,
          '(4) the five new helpers are security definer with an empty search_path');
select is((select string_agg(p.proname || ':' || r, ', ' order by p.proname, r) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           cross join unnest(array['anon', 'authenticated', 'service_role']) r
           where n.nspname = 'private' and p.proname in ('my_open_orgs', 'my_open_teams', 'reads_visit_in',
                                                         'may_perform_visit_on', 'qual_may_perform_in_on')
             and has_function_privilege(r, p.oid, 'execute')), null,
          '(4) my_open_orgs, my_open_teams, reads_visit_in and the two QUAL1-10 _on bodies are owner only: no app role can pass p_open or the sets');
select is((select string_agg(p.proname || ':' || r || ':' || has_function_privilege(r, p.oid, 'execute'), ', ' order by p.proname, r)
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace cross join unnest(array['anon', 'authenticated']) r
           where n.nspname = 'private' and p.proname in ('observation_facts', 'take_visit_places')),
          'observation_facts:anon:false, observation_facts:authenticated:true, take_visit_places:anon:false, take_visit_places:authenticated:true',
          '(4) the two set readers are callable by authenticated only (for the invoker readers), never by anon');
select is((select string_agg(p.proname, ', ' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('field_since_last', 'field_quality', 'field_safety_alerts',
                   'field_safety_alert_history', 'field_door_notes', 'field_visit_status_notes', 'team_open_visits')
             and p.prosrc not like '%if private.access_ended((select auth.uid())) then return; end if;  -- LEAVE1-3%'), null,
          '(4) every changed plpgsql reader keeps its LEAVE1-3 early return');

select * from finish();
rollback;
