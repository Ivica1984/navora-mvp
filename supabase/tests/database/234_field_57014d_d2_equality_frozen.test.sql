-- FIELD-57014d D2 change (b) (brief docs/agents/briefs/FIELD-57014c.md §PO decision on the D2 addendum, 2026-12-13
-- 17:39, point 2; design docs/engineering/FIELD-57014d_D2_DESIGN.md; migration 20261021000227). Output equality of the
-- per-call path against FROZEN COPIES of the whole previous path (recovery/main bc5d66de; the four qualification
-- helpers as dumped from the database after all migrations in cf6f5efa), created below in schema d2_old with every
-- reference to a changed function pointed at its frozen copy. Also CGR-356 and AUT-383 (cra 2026-12-13 16:04).
--
-- What it proves (as the security-definer owner with the caller's claims, like the functions themselves):
-- (1) private.qual_evidence_state = frozen copy for every member, requirement and moment of the fixture, and the
--     fixture reaches all five states (missing, contradictory, verified, expired, self_confirmed).
-- (2) private.order_member_step (wrapper) = private.order_member_step_on with the facts of ALL members read once
--     = frozen copy, for every order x team x member; the fixture reaches steps 0, 1, 2, 3 and 4 and both matrix
--     outcomes of an E cell with a required evidence (practice_licence verified / not verified).
-- (3) Readers, same rows in the same order: team_order_offers() for every member, client_orders() for the client,
--     order_take_candidates() for every offered (order, team), team_take_candidates() for every member.
-- (4) CGR-356: an order whose take was released and that is offered again to the same team in a new round has
--     candidates; the offer row of the earlier round of another team gives none. AUT-383: every pair of
--     team_take_candidates() is an open row of team_order_offers() for the same caller.
-- (3b) The institution_plan() path: the wrapper private.order_client_state = frozen copy per order and moment; catalogue pin.
-- Pinned clock. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

set local statement_timeout = '300s';

create schema d2_old;

-- Frozen copies (generated from git; d2_old.* replaces every reference to a changed or dependent function) ----------
-- frozen: private.qual_evidence_state at cf6f5efa
CREATE FUNCTION d2_old.qual_evidence_state(p_org uuid, p_user uuid, p_requirement text, p_at timestamp with time zone)
 RETURNS TABLE(state text, grade text, valid_until timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with e as (
    select * from public.member_qualification_evidence x
    where x.organization_id = p_org and x.user_id = p_user and x.requirement = p_requirement
  ), live as (
    select * from e where e.state = 'verified' and (e.valid_until is null or e.valid_until > p_at)
  )
  select case
           when not exists (select 1 from e) then 'missing'
           when p_requirement = 'grade' and (select count(distinct e.grade) from e) > 1 then 'contradictory'
           when exists (select 1 from live) then 'verified'
           when exists (select 1 from e where e.state = 'verified') then 'expired'
           else 'self_confirmed'
         end,
         case when p_requirement = 'grade' and (select count(distinct e.grade) from e) = 1
              then (select min(e.grade) from e) end,
         (select max(coalesce(l.valid_until, 'infinity'::timestamptz)) from live l)
$function$;

-- frozen: private.qual_cell_for_client at cf6f5efa
CREATE FUNCTION d2_old.qual_cell_for_client(p_client_kind text, p_grade text, p_activity text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
           when c.value is null or c.open_question is not null then '?'           -- ADR-163 (a), missing cell
           when p_client_kind = 'household' then c.value                          -- plain table
           when p_client_kind = 'home' then                                       -- NH-EXT (CR-180, PROPOSED)
             case when c.value = 'D' then '?'
                  when c.value = 'E' and p_activity like 'B%' then '?'
                  else c.value end
           else '?'                                                               -- HOSP-IN, unknown kind
         end
  from (select 1) one
  left join public.qual_matrix_cells c
    on c.version = private.qual_matrix_version() and c.activity_code = p_activity and c.grade = p_grade
$function$;

-- frozen: private.qual_activity_orderable at cf6f5efa
CREATE FUNCTION d2_old.qual_activity_orderable(p_client_kind text, p_grade text, p_activity text, p_required boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case d2_old.qual_cell_for_client(p_client_kind, p_grade, p_activity)
           when 'E' then true
           when 'D' then not coalesce(p_required, true)
           else false end
$function$;

-- frozen: private.member_activity_ok at cf6f5efa
CREATE FUNCTION d2_old.member_activity_ok(p_org uuid, p_user_id uuid, p_client_kind text, p_grade text, p_tags text[], p_required text[], p_at timestamp with time zone)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  a    text;
  r    text;
  cell public.qual_matrix_cells;
  ev   record;
begin
  foreach a in array coalesce(p_tags, '{}') loop
    if not d2_old.qual_activity_orderable(p_client_kind, p_grade, a, a = any (coalesce(p_required, '{}'))) then
      return false;
    end if;
    if d2_old.qual_cell_for_client(p_client_kind, p_grade, a) = 'E' then
      cell := null;
      select * into cell from public.qual_matrix_cells c
       where c.version = private.qual_matrix_version() and c.activity_code = a and c.grade = p_grade;
      foreach r in array coalesce(cell.requires, '{}') loop
        select * into ev from d2_old.qual_evidence_state(p_org, p_user_id, r, p_at);
        if ev.state is distinct from 'verified' then return false; end if;
      end loop;
    end if;
    -- «D» (household, not required): level allowed; a delegation belongs to a case and is checked at the visit
    -- (QUAL1). For a shift order nothing checks it yet (`cra` 13:30; Clinical Owner, CR-180: UNKNOWN).
  end loop;
  return true;
end;
$function$;

-- frozen: private.order_member_step at bc5d66de
CREATE FUNCTION d2_old.order_member_step(p_order_id uuid, p_team_id uuid, p_user_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  o    public.partner_requests;
  g    record;
  kind text;
begin
  select * into o from public.partner_requests where id = p_order_id;
  if o.id is null or o.starts_at is null or o.ends_at is null then return 0; end if;
  if not private.user_in_team(p_team_id, p_user_id) or private.access_ended(p_user_id) then return 0; end if;  -- LEAVE1-3

  -- Level: verified, equal to the ordered grade, still valid at the end of the slot (QUAL1-2, -4; CGR-205 (d)).
  select * into g from d2_old.qual_evidence_state(o.organization_id, p_user_id, 'grade', o.ends_at);
  if g.state is distinct from 'verified' or g.grade is distinct from o.grade then return 1; end if;

  -- Activities: the one reading of 0133 (CGR-218 (A), CGR-219), through the client kind of the order's account.
  select a.client_kind into kind from public.client_accounts a where a.id = o.client_account_id;
  if not d2_old.member_activity_ok(o.organization_id, p_user_id, kind, o.grade, o.activity_tags, o.required_tags,
                                    o.ends_at) then
    return 2;
  end if;

  -- Availability for the whole slot [start, end): her absences in any team, her open visits, and (BK-c1, AUT-130,
  -- CGR-224) her live take of ANOTHER shift order whose slot overlaps. The own order never counts.
  if exists (select 1 from public.member_absences x
             where x.user_id = p_user_id and x.withdrawn_at is null
               and x.starts_at < o.ends_at and x.ends_at > o.starts_at)
     or exists (select 1 from public.care_visits v
                where (v.responsible_user_id = p_user_id or v.covered_by = p_user_id)
                  and v.status in ('planned', 'on_the_way', 'started', 'paused')
                  -- ORDER-F1: a cheap, index-backed superset before the exact test, so visit_interval runs only for
                  -- visits near the slot. visit_interval(v) lies within [visit_date - 2 days, visit_date + 3 days) UTC
                  -- (time < 24:00, overnight +1 day, planned minutes <= 3 x 600, Zurich offset <= 2 h); the window
                  -- keeps a further day each side. A visit without a date has an unbounded interval and always counts.
                  and (v.visit_date is null
                       or v.visit_date between (o.starts_at at time zone 'UTC')::date - 4
                                           and (o.ends_at at time zone 'UTC')::date + 4)
                  -- Tighter, still a superset, from the visit's start t0 = visit_date + time_start (00:00 without a
                  -- time), read as UTC: visit_interval(v) lies within [t0 - 3 h, t0 + 29 h] (Zurich is 1-2 h ahead;
                  -- the clock-change branch reaches at most 1 h lower; at most 1 800 planned minutes after the start).
                  -- Kept with 3 h more each side. Plain column arithmetic, so visit_interval runs for few visits.
                  and (v.visit_date is null
                       or ((v.visit_date + coalesce(v.time_start, time '00:00')) at time zone 'UTC')
                          between o.starts_at - interval '32 hours' and o.ends_at + interval '6 hours')
                  -- BK-E1B (CGR-232): the visit written from a take of THIS order never counts.
                  -- FIELD-57014b item 2: tested first, inside the CASE, so its interval is never computed (staging:
                  -- 634 of 1 126 visit_interval calls of one team_order_offers() were such visits). Same rows: «not A
                  -- and B» equals «case when A then false else B end»; A (exists) is never null.
                  and case when exists (select 1 from public.order_takes vt
                                        where vt.id = v.order_take_id and vt.order_id = o.id) then false
                           else private.visit_interval(v) && tstzrange(o.starts_at, o.ends_at, '[)') end)
     or exists (select 1 from public.order_takes k
                join public.partner_requests q on q.id = k.order_id
                where k.member_id = p_user_id and k.released_at is null and k.order_id <> o.id
                  and q.starts_at < o.ends_at and q.ends_at > o.starts_at
                  -- ORDER-F1: the same overlap as a range, so the GiST index partner_requests_slot finds the few
                  -- overlapping orders instead of walking every live take of hers. Implied by the two lines above for
                  -- every row partner_requests_order_shape allows (ends_at > starts_at, or both null; null stays false).
                  and tstzrange(q.starts_at, q.ends_at, '[)') && tstzrange(o.starts_at, o.ends_at, '[)'))
     -- BK-C2 (ADR-200 (4)): she said «Ich kann nicht» for THIS order; never re-offered as the going person.
     or exists (select 1 from public.order_takes c
                where c.order_id = o.id and c.member_id = p_user_id and c.release_reason = 'member_cannot') then
    return 3;
  end if;
  return 4;
end;
$function$;

-- frozen: private.order_offer_reasons at bc5d66de
CREATE FUNCTION d2_old.order_offer_reasons(p_order_id uuid, p_team_id uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- ORDER-F1-F5: the clock is read exactly once per call, whatever join order the planner picks for knows_client.
  -- `clock` is materialised and read in the FROM of the outer select (one row), so private.now() runs once; the
  -- knows_client subquery compares against that value instead of calling private.now() per row of the client's
  -- orders (pgTAP 181). Clause codes and their conditions are those of BK-c3 (0137), unchanged.
  with clock as materialized (select private.now() as now_)
  select array_remove(array[
    case when exists (select 1 from public.team_memberships m
                      where m.team_id = p_team_id
                        and d2_old.order_member_step(p_order_id, p_team_id, m.user_id) = 4)
         then 'member_free' end,
    case when exists (select 1 from public.order_takes t
                      join public.partner_requests q on q.id = t.order_id
                      join public.partner_requests o on o.id = p_order_id
                      where t.team_id = p_team_id
                        and q.id <> o.id
                        and q.client_account_id = o.client_account_id
                        and q.ends_at <= c.now_
                        and t.acknowledged_at is not null
                        and t.released_at is null)
         then 'knows_client' end
  ], null)
  from clock c
$function$;

-- frozen: private.order_cover at bc5d66de
CREATE FUNCTION d2_old.order_cover(p_order_id uuid, p_at timestamp with time zone)
 RETURNS TABLE(cover_state text, cover_detail text, take_team_id uuid, taken_at timestamp with time zone, latest_cover_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$#variable_conflict use_column
declare
  o    public.partner_requests;
  k    public.order_takes;
  rnd  integer;
  lat  timestamptz;
  offs integer;
  decl integer;
begin
  select * into o from public.partner_requests where id = p_order_id;
  if o.id is null or o.order_kind is null then return; end if;
  lat := private.order_latest_cover_at(o.id);
  -- HD-2 slice 5: a withdrawn order reads `withdrawn` before any take, round or start; no offer and no cover is shown.
  if o.withdrawn_at is not null then
    return query select 'withdrawn'::text, null::text, null::uuid, null::timestamptz, lat;
    return;
  end if;
  select * into k from public.order_takes t where t.order_id = o.id and t.released_at is null;
  if k.id is not null and d2_old.order_member_step(o.id, k.team_id, k.member_id) = 4 then
    if k.acknowledged_at is not null then
      return query select 'covered'::text, null::text, k.team_id, k.taken_at, lat;
    elsif p_at >= o.starts_at then
      return query select 'not_covered'::text, 'started'::text, null::uuid, null::timestamptz, lat;
    elsif p_at >= lat then
      -- CGR-230: not acknowledged by the latest coverage time → counts as released (the commands materialise it).
      return query select 'not_covered'::text, 'not_acknowledged'::text, null::uuid, null::timestamptz, lat;
    else
      return query select 'pending_acknowledgement'::text, null::text, k.team_id, k.taken_at, lat;
    end if;
    return;
  end if;
  if k.id is not null then
    -- Safety net (ADR-199 (5)): a live take whose member no longer passes is never shown as covered.
    -- HD-2 / FE-110 (b): the take is not released here (a stable read cannot release), so no new round runs and every
    -- other team still reads `already_taken`. Detail `no_offer_open`: no screen may claim that the offer runs again.
    if p_at >= o.starts_at then
      return query select 'not_covered'::text, 'started'::text, null::uuid, null::timestamptz, lat;
    elsif p_at >= lat then
      return query select 'not_covered'::text, 'cover_time_reached'::text, null::uuid, null::timestamptz, lat;
    else
      return query select 'no_longer_covered'::text, 'no_offer_open'::text, null::uuid, null::timestamptz, lat;
    end if;
    return;
  end if;
  rnd := private.order_round(o.id);
  select count(*) into offs from public.order_offers f where f.order_id = o.id and f.round = rnd;
  select count(*) into decl from public.order_declines d where d.order_id = o.id and d.round = rnd;
  if p_at >= o.starts_at then
    return query select 'not_covered'::text, 'started'::text, null::uuid, null::timestamptz, lat;
  elsif offs = 0 then
    return query select 'not_covered'::text, 'no_team_eligible'::text, null::uuid, null::timestamptz, lat;  -- CGR-225
  elsif decl >= offs then
    return query select 'not_covered'::text, 'all_declined'::text, null::uuid, null::timestamptz, lat;
  elsif p_at >= lat then
    return query select 'not_covered'::text, 'cover_time_reached'::text, null::uuid, null::timestamptz, lat;  -- CGR-222
  elsif exists (select 1 from public.order_takes t where t.order_id = o.id) then
    return query select 'no_longer_covered'::text, null::text, null::uuid, null::timestamptz, lat;  -- CGR-223 (b)
  else
    return query select 'open'::text, null::text, null::uuid, null::timestamptz, lat;
  end if;
end;
$function$;

-- frozen: private.order_client_state at bc5d66de
CREATE FUNCTION d2_old.order_client_state(p_order_id uuid, p_at timestamp with time zone)
 RETURNS TABLE(cover_state text, cover_detail text, latest_cover_at timestamp with time zone, covered_team_id uuid, taken_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when c.cover_state = 'pending_acknowledgement' then 'open'
              -- UXR-225 (a) with `lca` F-2 (PO 12:39 (2)): «nicht mehr gedeckt» only if the client was ever shown
              -- «gedeckt», i.e. some take of this order was acknowledged (self-named takes are acknowledged at once).
              when c.cover_state = 'no_longer_covered' and not ever_covered.yes then 'open'
              else c.cover_state end,
         case when c.cover_state = 'pending_acknowledgement' then 'awaiting_acknowledgement'
              -- HD-2 / FE-110 (b): the safety net (`no_offer_open`) never reads as «the offer goes out again».
              when c.cover_state = 'no_longer_covered' and not ever_covered.yes and c.cover_detail = 'no_offer_open'
                then 'take_fell_away_no_offer'
              when c.cover_state = 'no_longer_covered' and not ever_covered.yes then 'take_fell_away'
              when c.cover_detail in ('no_team_eligible', 'all_declined') then 'no_team_free'   -- F-1
              when c.cover_detail = 'not_acknowledged' then 'cover_time_reached'
              else c.cover_detail end,
         c.latest_cover_at,
         case when c.cover_state = 'covered' then c.take_team_id end,
         case when c.cover_state = 'covered' then c.taken_at end
  from d2_old.order_cover(p_order_id, p_at) c
  cross join lateral (select exists (select 1 from public.order_takes t
                                     where t.order_id = p_order_id and t.acknowledged_at is not null) as yes) ever_covered
$function$;

-- frozen: private.order_pair_candidates at bc5d66de
CREATE FUNCTION d2_old.order_pair_candidates(p_order_id uuid, p_team_id uuid)
 RETURNS TABLE(user_id uuid, is_caller boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- FIELD-57014d D1 (migration 0226): the take candidates of ONE (order, team) pair. The one per-pair rule, shared by
  -- public.order_take_candidates (one pair) and public.team_take_candidates (every open pair of the caller, one call).
  -- Members of the team at step 4 only (AUT-132: a candidate, never a step); private.order_member_step is the one
  -- eligibility function and checks the member's own access end (LEAVE1-3) inside. The CALLER's checks (her own
  -- membership with LEAVE1-3, the offer of the current round) stay in the public callers; no app role may execute this.
  select m.user_id, m.user_id = (select auth.uid())
  from public.team_memberships m
  where m.team_id = p_team_id
    and d2_old.order_member_step(p_order_id, p_team_id, m.user_id) = 4
  order by m.user_id <> (select auth.uid()), m.user_id
$function$;

-- frozen: public.team_order_offers at bc5d66de
CREATE FUNCTION d2_old.team_order_offers()
 RETURNS TABLE(order_id uuid, team_id uuid, sentence text, starts_at timestamp with time zone, ends_at timestamp with time zone, duration_minutes integer, postcode text, place_name text, grade text, activity_tags text[], required_tags text[], distance_km numeric, limit_km numeric, offer_state text, taken_member_id uuid, taken_by uuid, taken_at timestamp with time zone, acknowledged_at timestamp with time zone, latest_cover_at timestamp with time zone, caller_free boolean, release_kind text, released_member_id uuid, reasons text[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- ORDER-F1-F3: the cost of one call follows the caller's own teams, not the platform. `me` is the caller's teams,
  -- each checked once by private.is_team_member (LEAVE1-3 inside), so f.team_id in `me` is exactly
  -- is_team_member(f.team_id); the clock is read once; ended or withdrawn orders and other teams' rows are removed
  -- before any per-row helper runs; last_release looks only at orders where one of her teams has a release, but still
  -- takes the latest release of ALL teams for such an order (a later release by another team hides hers, as before).
  with me as materialized (
    select distinct tm.team_id from public.team_memberships tm
    where tm.user_id = (select auth.uid()) and private.is_team_member(tm.team_id)   -- LEAVE1-3 inside
  ),
  clock as materialized (select private.now() as now_),
  last_release as materialized (
    select distinct on (x.order_id) x.order_id, x.team_id, x.member_id, x.taken_by, x.taken_at, x.acknowledged_at,
           case x.release_reason when 'member_cannot' then 'member_cannot' when 'not_acknowledged' then 'not_acknowledged'
                when 'withdrawn' then 'order_withdrawn'  -- HD-2 slice 5: the client took the order back
                else 'no_longer_eligible' end as kind
    from public.order_takes x
    where x.released_at is not null
      and x.order_id in (select y.order_id from public.order_takes y join me on me.team_id = y.team_id
                         join public.partner_requests q on q.id = y.order_id
                         where y.released_at is not null and q.ends_at > (select c.now_ from clock c))
    order by x.order_id, x.released_at desc, x.id desc
  ),
  mine as materialized (
    select f.order_id, f.team_id, f.round, f.distance_km, f.limit_km
    from public.order_offers f
    join me on me.team_id = f.team_id
    join public.partner_requests p on p.id = f.order_id
    where p.ends_at > (select c.now_ from clock c)
      and p.withdrawn_at is null   -- HD-2 slice 5: a withdrawn order is offered to no team any more
  )
  select f.order_id, f.team_id, p.request_title, p.starts_at, p.ends_at,
         private.order_work_minutes(p.starts_at, p.pause_starts_at, p.pause_ends_at, p.ends_at),  -- HD-3s-F2: no pause
         p.postcode, p.city, p.grade, p.activity_tags,
         p.required_tags, f.distance_km, f.limit_km,
         case when k.id is null then 'open' else 'taken_by_us' end, k.member_id,
         k.taken_by, k.taken_at, k.acknowledged_at, private.order_latest_cover_at(p.id),
         d2_old.order_member_step(p.id, f.team_id, (select auth.uid())) = 4,
         case when k.id is null and r.team_id = f.team_id then r.kind end,
         case when k.id is null and r.team_id = f.team_id then r.member_id end,
         -- BK-c3: reasons explain an open offer only; a taken row carries none.
         case when k.id is null then d2_old.order_offer_reasons(p.id, f.team_id) else '{}'::text[] end
  from mine f
  join public.partner_requests p on p.id = f.order_id
  left join public.order_takes k on k.order_id = f.order_id and k.released_at is null
  left join last_release r on r.order_id = f.order_id
  where f.round = private.order_round(f.order_id)
    and not exists (select 1 from public.order_declines d
                    where d.order_id = f.order_id and d.round = f.round and d.team_id = f.team_id)
    and (k.id is null or k.team_id = f.team_id)
  union all
  -- CGR-234 (d): the own team's take was released and the new round offers it nothing: it still sees the release.
  -- HD-2 slice 5: a take released because the client withdrew the order is shown to its team as well (no new round).
  select r.order_id, r.team_id, p.request_title, p.starts_at, p.ends_at,
         private.order_work_minutes(p.starts_at, p.pause_starts_at, p.pause_ends_at, p.ends_at),  -- HD-3s-F2: no pause
         p.postcode, p.city, p.grade, p.activity_tags,
         p.required_tags, null::numeric, null::numeric, 'released', null::uuid,
         r.taken_by, r.taken_at, r.acknowledged_at, private.order_latest_cover_at(p.id), false, r.kind, r.member_id,
         '{}'::text[]
  from last_release r
  join me on me.team_id = r.team_id
  join public.partner_requests p on p.id = r.order_id
  where p.ends_at > (select c.now_ from clock c)
    and not exists (select 1 from public.order_takes t where t.order_id = r.order_id and t.released_at is null)
    and ((p.withdrawn_at is not null and r.kind = 'order_withdrawn')
         or not exists (select 1 from public.order_offers f
                        where f.order_id = r.order_id and f.team_id = r.team_id and f.round = private.order_round(r.order_id)))
  order by 4, 1, 2
$function$;

-- frozen: public.client_orders at bc5d66de
CREATE FUNCTION d2_old.client_orders()
 RETURNS TABLE(id uuid, client_account_id uuid, sentence text, starts_at timestamp with time zone, ends_at timestamp with time zone, duration_minutes integer, postcode text, place_name text, grade text, activity_tags text[], required_tags text[], radius_km numeric, shift_label text, confirmed_at timestamp with time zone, cover_state text, cover_detail text, latest_cover_at timestamp with time zone, covered_team_name text, taken_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- ORDER-CAP (OC1, OC2; brief docs/agents/briefs/ORDER-CAP.md): every order still running or to come (ends_at >= now)
  -- is returned, whatever the number of past ones, first, by start ascending; then the past orders of the last 30 days,
  -- newest start first. Older orders are not listed; public.client_order_counts() counts them for the page (OC3, OC4).
  -- One clock per call (private.now(), the test clock in pgTAP).
  with clock as (select private.now() as at)
  select p.id, p.client_account_id, p.request_title, p.starts_at, p.ends_at,
         private.order_work_minutes(p.starts_at, p.pause_starts_at, p.pause_ends_at, p.ends_at),  -- HD-3s-F2: no pause
         p.postcode, p.city, p.grade, p.activity_tags,
         p.required_tags, p.radius_km, p.shift_label, p.confirmed_at,
         c.cover_state, c.cover_detail, c.latest_cover_at,
         (select t.name from public.teams t where t.id = c.covered_team_id),
         c.taken_at
  from clock k
  cross join public.partner_requests p
  -- HD-2: one reading of the cover for /order and the home plan (private.order_client_state).
  cross join lateral d2_old.order_client_state(p.id, k.at) c
  where p.order_kind is not null
    -- FIELD-57014b R2 (1): the caller's client accounts are read ONCE per call (uncorrelated, through her own membership
    -- rows), not once per order; private.is_client_member stays the one membership rule (same answer: a member row of
    -- the caller for that account and her access open).
    and p.client_account_id in (select m.client_account_id from public.client_account_members m
                                where m.user_id = (select auth.uid()) and private.is_client_member(m.client_account_id))
    and not (select private.access_ended((select auth.uid())))  -- LEAVE1-3; ORDER-F1: read once per call, not per row
    and p.ends_at >= k.at - interval '30 days'  -- ORDER-CAP OC2: past orders of the last 30 days only
  order by (p.ends_at < k.at),  -- false first: running and upcoming orders before past ones
           case when p.ends_at >= k.at then p.starts_at end asc,
           p.starts_at desc
$function$;

-- frozen: public.order_take_candidates at bc5d66de
CREATE FUNCTION d2_old.order_take_candidates(p_order_id uuid, p_team_id uuid)
 RETURNS TABLE(user_id uuid, is_caller boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- FIELD-57014d D1 (migration 0226): same rows and order as before (BK-c2, migration 0136); the per-pair rule (members
  -- at step 4) now lives in private.order_pair_candidates, shared with public.team_take_candidates.
  select c.user_id, c.is_caller
  from d2_old.order_pair_candidates(p_order_id, p_team_id) c
  where private.is_team_member(p_team_id)   -- LEAVE1-3 inside
    and exists (select 1 from public.order_offers f
                where f.order_id = p_order_id and f.team_id = p_team_id and f.round = private.order_round(p_order_id))
  order by c.user_id <> (select auth.uid()), c.user_id
$function$;

-- frozen: public.team_take_candidates at bc5d66de
CREATE FUNCTION d2_old.team_take_candidates()
 RETURNS TABLE(order_id uuid, team_id uuid, user_id uuid, is_caller boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- FIELD-57014d D1 (migration 0226): the take candidates of every OPEN offer the caller's teams see on /team, in one
  -- call instead of one public.order_take_candidates call per offer. Same answer per pair: the pairs are exactly the open
  -- rows of d2_old.team_order_offers() (current round, not declined by that team, no live take, order not ended, not
  -- withdrawn); the candidates per pair come from the same private.order_pair_candidates (step 4 only, AUT-132).
  -- The caller's teams are read once, each checked by private.is_team_member (LEAVE1-3 inside), so the cost of the
  -- caller check does not grow with the number of offers. Order: order_id, team_id, then the caller first, then user_id.
  with me as materialized (
    select distinct tm.team_id from public.team_memberships tm
    where tm.user_id = (select auth.uid()) and private.is_team_member(tm.team_id)   -- LEAVE1-3 inside
  ),
  clock as materialized (select private.now() as now_),
  pairs as materialized (
    select f.order_id, f.team_id
    from public.order_offers f
    join me on me.team_id = f.team_id
    join public.partner_requests p on p.id = f.order_id
    where p.ends_at > (select c.now_ from clock c)
      and p.withdrawn_at is null
      and f.round = private.order_round(f.order_id)
      and not exists (select 1 from public.order_declines d
                      where d.order_id = f.order_id and d.round = f.round and d.team_id = f.team_id)
      and not exists (select 1 from public.order_takes k where k.order_id = f.order_id and k.released_at is null)
  )
  select x.order_id, x.team_id, c.user_id, c.is_caller
  from pairs x
  cross join lateral d2_old.order_pair_candidates(x.order_id, x.team_id) c
  order by x.order_id, x.team_id, c.user_id <> (select auth.uid()), c.user_id
$function$;

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid::text, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
create function pg_temp.clock(ts text) returns void language sql as $$ select set_config('navora.test_now', ts, true) $$;
create function pg_temp.u(n int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-a234-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.client() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e8'::uuid $$;
create function pg_temp.t(n int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-b234-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.fo(i int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e234-' || lpad(i::text, 12, '0'))::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.acct() returns uuid language sql immutable as $$ select '00000000-0000-4000-a234-0000000000c1'::uuid $$;

-- Fixture (synthetic), as the table owner ------------------------------------------------------------------------------------
-- Members 1-10 in T1; 11 (and 1) in T2. Evidence: 1, 2, 11 fage_efz verified; 3 fage_efz verified, access ended;
-- 4 none; 5 contradictory (fage_efz and ags_eba verified); 6 fage_efz verified until 2026-12-05 (expired from copy 4 on);
-- 7 fage_efz self-confirmed; 8 nurse_hf_fh + practice_licence verified; 9 nurse_hf_fh, no licence; 10 nurse_hf_fh,
-- licence self-confirmed.
select pg_temp.clock('2026-11-25 10:00:00+01');
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  (pg_temp.acct(), pg_temp.org(), 'Haushalt FIELD-57014d D2 equality (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values (pg_temp.acct(), pg_temp.client());
insert into auth.users (id, aud, role, email)
select pg_temp.u(i), 'authenticated', 'authenticated', 'field-57014d-d2-eq-' || i || '.fixture@navora.test' from generate_series(1, 11) i;
insert into public.organization_memberships (organization_id, user_id, role)
select pg_temp.org(), pg_temp.u(i), 'nurse' from generate_series(1, 11) i;
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  (pg_temp.org(), pg_temp.t(1), 'FIELD-57014d D2 equality T1', 'Basel-Landschaft', 'active', 10),
  (pg_temp.org(), pg_temp.t(2), 'FIELD-57014d D2 equality T2', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.t(1), '4102');
insert into public.team_memberships (team_id, user_id, qualification)
select pg_temp.t(1), pg_temp.u(i), 'care_assistant' from generate_series(1, 10) i
union all select pg_temp.t(2), pg_temp.u(i), 'care_assistant' from unnest(array[1, 11]) i;
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
values (pg_temp.org(), pg_temp.u(1), 'grade', 'fage_efz', 'verified', true, null),
       (pg_temp.org(), pg_temp.u(2), 'grade', 'fage_efz', 'verified', true, null),
       (pg_temp.org(), pg_temp.u(11), 'grade', 'fage_efz', 'verified', true, null),
       (pg_temp.org(), pg_temp.u(3), 'grade', 'fage_efz', 'verified', true, null),
       (pg_temp.org(), pg_temp.u(5), 'grade', 'fage_efz', 'verified', true, null),
       (pg_temp.org(), pg_temp.u(5), 'grade', 'ags_eba', 'verified', true, null),
       (pg_temp.org(), pg_temp.u(6), 'grade', 'fage_efz', 'verified', true, timestamptz '2026-12-05 00:00:00+01'),
       (pg_temp.org(), pg_temp.u(7), 'grade', 'fage_efz', 'self_confirmed', false, null),
       (pg_temp.org(), pg_temp.u(8), 'grade', 'nurse_hf_fh', 'verified', true, null),
       (pg_temp.org(), pg_temp.u(8), 'practice_licence', null, 'verified', true, null),
       (pg_temp.org(), pg_temp.u(9), 'grade', 'nurse_hf_fh', 'verified', true, null),
       (pg_temp.org(), pg_temp.u(10), 'grade', 'nurse_hf_fh', 'verified', true, null),
       (pg_temp.org(), pg_temp.u(10), 'practice_licence', null, 'self_confirmed', false, null);

create temp table made (k text primary key, r jsonb);
create function pg_temp.oid(k text) returns uuid language sql as $$ select (r ->> 'order_id')::uuid from made where made.k = $1 $$;
select pg_temp.act_as(pg_temp.client());
insert into made select 'f', public.confirm_client_order(pg_temp.acct(), date '2026-12-01', time '08:00', time '12:00', '4102',
  'fage_efz', array['C1'], array['C1'], null, 'dddd0000-0000-4000-8234-000000000001'::uuid);
select pg_temp.as_owner();
create temp table ft as select * from public.partner_requests where id = pg_temp.oid('f');
create temp table ot as select * from public.order_offers where order_id = pg_temp.oid('f') and team_id = pg_temp.t(1);
select is((select count(*)::int from ot), 1, 'fixture: the template order F is offered to T1');
-- Copies 1-12: fage_efz / C1, one day apart; copies 21-26: nurse_hf_fh / A1 (E cell that requires practice_licence).
insert into public.partner_requests
select (jsonb_populate_record(f, jsonb_build_object('id', pg_temp.fo(i),
          'starts_at', f.starts_at + make_interval(days => i), 'ends_at', f.ends_at + make_interval(days => i)))).*
from ft f, generate_series(1, 12) i;
insert into public.partner_requests
select (jsonb_populate_record(f, jsonb_build_object('id', pg_temp.fo(i), 'grade', 'nurse_hf_fh',
          'activity_tags', array['A1'], 'required_tags', array['A1'],
          'starts_at', f.starts_at + make_interval(days => i), 'ends_at', f.ends_at + make_interval(days => i)))).*
from ft f, generate_series(21, 26) i;
insert into public.order_offers
select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.fo(i)))).*
from ot o, (select generate_series(1, 12) union all select generate_series(21, 26)) g(i);
insert into public.order_offers
select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.fo(i), 'team_id', pg_temp.t(2)))).*
from ot o, generate_series(1, 6) i;
-- Live takes: copy 1 by M1 (acknowledged), copy 21 by M8, copy 22 by M9 (step 2: safety net), copy 3 by M4 (step 1),
-- copy 10 by M6 (expired by then), copy 11 by M2 not yet acknowledged; copy 2 by M11 for T2.
-- A take creates the visit, whose qualification guard (QUAL1) refuses an unqualified member, and evidence is append-only;
-- so the guard is off (inside this rolled-back transaction) while M4, M6 and M9 hold a take whose eligibility fell away.
alter table public.care_visits disable trigger care_visits_qual1_assignment;
insert into public.order_takes (organization_id, order_id, round, team_id, member_id, taken_by, acknowledged_at)
select pg_temp.org(), pg_temp.fo(x.i), o.round, pg_temp.t(x.team), pg_temp.u(x.m), pg_temp.u(x.m), x.ack
from ot o, (values (1, 1, 1, private.now()), (21, 1, 8, private.now()), (22, 1, 9, private.now()), (3, 1, 4, private.now()),
                   (10, 1, 6, private.now()), (11, 1, 2, null::timestamptz), (2, 2, 11, private.now())) x(i, team, m, ack);
alter table public.care_visits enable trigger care_visits_qual1_assignment;
-- CGR-356 (i): copy 5 was taken by M2 for T1 and released («Ich kann nicht»); a new round offers it to T1 again.
-- CGR-356 (ii): copy 6 is offered to T2 in the earlier round only (an offer row of an earlier round).
insert into public.order_takes (organization_id, order_id, round, team_id, member_id, taken_by, acknowledged_at, released_at,
                                release_reason, released_by)
select pg_temp.org(), pg_temp.fo(5), o.round, pg_temp.t(1), pg_temp.u(2), pg_temp.u(2), private.now(), private.now(),
       'member_cannot', pg_temp.u(2) from ot o;
insert into public.order_offers
select (jsonb_populate_record(o, jsonb_build_object('id', gen_random_uuid(), 'order_id', pg_temp.fo(i), 'round', o.round + 1))).*
from ot o, (values (5), (6)) g(i);
-- Copy 8 withdrawn; copy 9 declined by T1; M2 away during copy 7; M3's access ended (LEAVE1-3).
update public.partner_requests set withdrawn_at = private.now(), withdrawn_by = pg_temp.client() where id = pg_temp.fo(8);
insert into public.order_declines (organization_id, order_id, round, team_id, declined_by)
select pg_temp.org(), pg_temp.fo(9), o.round, pg_temp.t(1), pg_temp.u(1) from ot o;
insert into public.member_absences (organization_id, team_id, user_id, starts_at, ends_at, recorded_by)
select pg_temp.org(), pg_temp.t(1), pg_temp.u(2), f.starts_at + interval '7 days', f.ends_at + interval '7 days', pg_temp.u(2) from ft f;
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  (pg_temp.org(), pg_temp.u(3), 'ended', 'employment_ended', pg_temp.u(1));
select pg_temp.clock('2026-11-30 10:00:00+01');

-- (1) Evidence state -----------------------------------------------------------------------------------------------------------
create temp table ev_cmp as
select i, r, at_,
       (select row(s.*)::text from private.qual_evidence_state(pg_temp.org(), pg_temp.u(i), r, at_) s) as new_,
       (select row(s.*)::text from d2_old.qual_evidence_state(pg_temp.org(), pg_temp.u(i), r, at_) s) as old_,
       (select s.state from d2_old.qual_evidence_state(pg_temp.org(), pg_temp.u(i), r, at_) s) as st
from generate_series(1, 11) i, unnest(array['grade', 'practice_licence', 'experience_2y']) r,
     unnest(array[timestamptz '2026-12-02 12:00:00+01', timestamptz '2026-12-10 12:00:00+01']) at_;
select is((select count(*)::int from ev_cmp where new_ is distinct from old_), 0,
          '(1) qual_evidence_state = frozen copy for every member, requirement and moment');
select is((select array_agg(distinct st order by st) from ev_cmp),
          array['contradictory', 'expired', 'missing', 'self_confirmed', 'verified'],
          '(1) the fixture reaches all five evidence states');

-- (2) Member step ----------------------------------------------------------------------------------------------------------
create temp table step_cmp as
select p.id as order_id, t.id as team_id, i,
       private.order_member_step(p.id, t.id, pg_temp.u(i)) as wrapper,
       private.order_member_step_on(p.id, t.id, pg_temp.u(i),
                                    private.member_qual_rows(array(select pg_temp.u(j) from generate_series(1, 11) j)),
                                    private.qual_matrix_version()) as on_all,
       d2_old.order_member_step(p.id, t.id, pg_temp.u(i)) as old_
from public.partner_requests p, (values (pg_temp.t(1)), (pg_temp.t(2))) t(id), generate_series(1, 11) i
where p.id = pg_temp.oid('f') or p.id in (select pg_temp.fo(g) from generate_series(1, 30) g);
select is((select count(*)::int from step_cmp), 2 * 11 * 19, 'fixture: 19 orders x 2 teams x 11 members compared');
select is((select count(*)::int from step_cmp where wrapper is distinct from old_), 0,
          '(2) order_member_step (wrapper) = frozen copy for every order, team and member');
select is((select count(*)::int from step_cmp where on_all is distinct from old_), 0,
          '(2) order_member_step_on with all members'' facts read once = frozen copy for every order, team and member');
select is((select array_agg(distinct old_ order by old_) from step_cmp), array[0, 1, 2, 3, 4],
          '(2) the fixture reaches steps 0, 1, 2, 3 and 4');
select ok(exists (select 1 from step_cmp where i = 8 and order_id = pg_temp.fo(21) and team_id = pg_temp.t(1) and old_ = 4)
          and exists (select 1 from step_cmp where i in (9, 10) and order_id = pg_temp.fo(21) and team_id = pg_temp.t(1) and old_ = 2),
          '(2) both outcomes of the E cell A1 (practice_licence verified: 4; missing or self-confirmed: 2)');

-- (3) Readers ----------------------------------------------------------------------------------------------------------------
create function pg_temp.rows_tof(uid uuid, old boolean) returns text[] language plpgsql as $$
begin
  perform pg_temp.act_as(uid);
  -- CONTRACT-END-COVER (`po` 2026-12-15 23:39): on a shift her team holds, caller_free is «not checked» (null). Only this one
  -- value is taken out of the frozen side; every other value and every open or released row stay compared.
  if old then
    return array(select (case when x.offer_state = 'taken_by_us' then jsonb_populate_record(x, '{"caller_free": null}') else x end)::text
                 from d2_old.team_order_offers() x);
  end if;
  return array(select row(x.*)::text from public.team_order_offers() x);
end $$;
create function pg_temp.rows_ttc(uid uuid, old boolean) returns text[] language plpgsql as $$
begin
  perform pg_temp.act_as(uid);
  if old then return array(select row(x.*)::text from d2_old.team_take_candidates() x); end if;
  return array(select row(x.*)::text from public.team_take_candidates() x);
end $$;
select is((select count(*)::int from generate_series(1, 11) i where pg_temp.rows_tof(pg_temp.u(i), false) is distinct from pg_temp.rows_tof(pg_temp.u(i), true)),
          0, '(3) team_order_offers() = frozen copy for every member, same rows in the same order');
select cmp_ok((select cardinality(pg_temp.rows_tof(pg_temp.u(1), false))), '>=', 18, 'positive control: M1 reads offers of T1 and T2');
select ok(exists (select 1 from public.team_order_offers() x where x.reasons <> '{}'), 'positive control: some open row carries reasons (as M1)');
select is((select count(*)::int from generate_series(1, 11) i where pg_temp.rows_ttc(pg_temp.u(i), false) is distinct from pg_temp.rows_ttc(pg_temp.u(i), true)),
          0, '(3) team_take_candidates() = frozen copy for every member');
select pg_temp.act_as(pg_temp.client());
select is(array(select row(x.*)::text from public.client_orders() x), array(select row(x.*)::text from d2_old.client_orders() x),
          '(3) client_orders() = frozen copy for the client, same rows in the same order');
select is((select count(distinct x.cover_state)::int from public.client_orders() x where x.cover_state in ('covered', 'no_longer_covered', 'open', 'withdrawn')),
          4, 'positive control: the client''s orders read covered, no_longer_covered (safety net), open and withdrawn');
create temp table otc_cmp as
select f.order_id, f.team_id, m.uid,
       (select array(select row(x.*)::text from public.order_take_candidates(f.order_id, f.team_id) x)
        from (select pg_temp.act_as(m.uid)) a) as new_,
       (select array(select row(x.*)::text from d2_old.order_take_candidates(f.order_id, f.team_id) x)
        from (select pg_temp.act_as(m.uid)) a) as old_
from (select distinct order_id, team_id from public.order_offers where order_id in (select pg_temp.fo(g) from generate_series(1, 30) g)) f
join (values (pg_temp.t(1), pg_temp.u(1)), (pg_temp.t(2), pg_temp.u(11))) m(team, uid) on m.team = f.team_id;
select is((select count(*)::int from otc_cmp where new_ is distinct from old_), 0,
          '(3) order_take_candidates() = frozen copy for every offered (order, team)');
select cmp_ok((select count(*)::int from otc_cmp where cardinality(new_) > 0), '>', 5, 'positive control: candidate rows exist');

-- (3b) institution_plan() path (PO 2026-12-13 21:39 on #2558): institution_plan() is not changed by D2; it reaches the rule
-- only through the wrapper private.order_client_state(order, at), which passes (null, null) so the step reads the facts
-- itself. The array path above (client_orders()) does not cover that wrapper, so compare it here against the frozen copy
-- for every fixture order at three moments (now, between the copies, after all copies ended), and pin that
-- institution_plan() still calls the wrapper (a later change to the array path must be compared again).
select pg_temp.as_owner();
create temp table ocs_cmp as
select p.id as order_id, at_,
       array(select row(s.*)::text from private.order_client_state(p.id, at_) s) as new_,
       array(select row(s.*)::text from d2_old.order_client_state(p.id, at_) s) as old_,
       (select s.cover_state from d2_old.order_client_state(p.id, at_) s limit 1) as st
from public.partner_requests p,
     unnest(array[private.now(), timestamptz '2026-12-06 12:00:00+01', timestamptz '2026-12-30 12:00:00+01']) at_
where p.id = pg_temp.oid('f') or p.id in (select pg_temp.fo(g) from generate_series(1, 30) g);
select is((select count(*)::int from ocs_cmp), 19 * 3, 'fixture: 19 orders x 3 moments compared on the wrapper path');
select is((select count(*)::int from ocs_cmp where new_ is distinct from old_), 0,
          '(3b) private.order_client_state (wrapper, institution_plan path) = frozen copy for every order and moment');
select ok(exists (select 1 from ocs_cmp where st = 'covered') and exists (select 1 from ocs_cmp where st = 'open')
          and exists (select 1 from ocs_cmp where st = 'withdrawn'),
          'positive control: the wrapper path reads covered, open and withdrawn');
-- READ-COST-3 scope 3 (migration 20261021000247): institution_plan() now takes the array path, as the pin above asked:
-- private.order_client_state_on on the facts read once per call (private.institution_plan_cover_facts: member_qual_rows
-- over every live taker of the home's active gap orders, and qual_matrix_version). Compared here again against the frozen
-- copy for the same orders and moments, with the facts of every live taker of the fixture orders (the helper's shape;
-- its member choice on real gap orders is compared end to end in pgTAP 255 E1), and the new path pinned.
create temp table ocs_arr as
select p.id as order_id, at_,
       array(select row(s.*)::text from private.order_client_state_on(p.id, at_,
               private.member_qual_rows(array(select distinct k.member_id from public.order_takes k
                                              where k.released_at is null
                                                and (k.order_id = pg_temp.oid('f')
                                                     or k.order_id in (select pg_temp.fo(g) from generate_series(1, 30) g)))),
               private.qual_matrix_version()) s) as new_,
       array(select row(s.*)::text from d2_old.order_client_state(p.id, at_) s) as old_
from public.partner_requests p,
     unnest(array[private.now(), timestamptz '2026-12-06 12:00:00+01', timestamptz '2026-12-30 12:00:00+01']) at_
where p.id = pg_temp.oid('f') or p.id in (select pg_temp.fo(g) from generate_series(1, 30) g);
select is((select count(*)::int from ocs_arr where new_ is distinct from old_), 0,
          '(3b) READ-COST-3: order_client_state_on on facts read once (institution_plan path) = frozen copy for every order and moment');
select ok(pg_get_functiondef('public.institution_plan(uuid, date, date)'::regprocedure) like '%private.order_client_state_on(g.order_id, private.now(), v_ev, v_ver)%'
          and pg_get_functiondef('public.institution_plan(uuid, date, date)'::regprocedure) like '%private.institution_plan_cover_facts(inst.id, p_from, p_to)%'
          and pg_get_functiondef('public.institution_plan(uuid, date, date)'::regprocedure) not like '%private.order_client_state(g.order_id%',
          'catalogue: institution_plan() reaches the cover rule through order_client_state_on on facts read once (path compared above)');

-- (4) CGR-356, AUT-383 -----------------------------------------------------------------------------------------------------------
create temp table ttc as select * from public.team_take_candidates() where false;
create temp table tof as select * from public.team_order_offers() where false;
select pg_temp.act_as(pg_temp.u(1));
insert into ttc select * from public.team_take_candidates();
insert into tof select * from public.team_order_offers();
select ok(exists (select 1 from ttc where order_id = pg_temp.fo(5) and team_id = pg_temp.t(1))
          and exists (select 1 from tof where order_id = pg_temp.fo(5) and team_id = pg_temp.t(1) and offer_state = 'open'),
          'CGR-356 (i): the released order offered again to T1 in a new round is open and has candidates');
select ok(not exists (select 1 from ttc where order_id = pg_temp.fo(6) and team_id = pg_temp.t(2))
          and not exists (select 1 from tof where order_id = pg_temp.fo(6) and team_id = pg_temp.t(2) and offer_state = 'open'),
          'CGR-356 (ii): the offer row of an earlier round (T2, copy 6) is not open and has no candidate');
select is((select count(*)::int from (select distinct order_id, team_id from ttc) c
           where not exists (select 1 from tof o where o.order_id = c.order_id and o.team_id = c.team_id and o.offer_state = 'open')),
          0, 'AUT-383: every pair of team_take_candidates() is an open row of team_order_offers() for the same caller');

select * from finish();
rollback;
