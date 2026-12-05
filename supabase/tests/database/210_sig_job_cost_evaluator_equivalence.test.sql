-- SIG-JOB-COST Part B (brief docs/agents/briefs/SIG-JOB-COST.md, criteria 2 and 3; migration 0205). End-to-end equivalence
-- of the per-minute evaluator: the same seeded state and the same private.now() sequence run three times through the
-- unchanged private.evaluate_signals, each time in a subtransaction that is rolled back afterwards:
--   OLD    with private.derived_exceptions_of re-created from its frozen pre-0205 body (1153b34b, the whole create from
--          supabase/schema/functions/private.derived_exceptions_of.sql, embedded below; DDL is transactional);
--   MUTANT the same frozen body with the take filter «st.step < 4» weakened to «st.step < 1» (proves the harness sees a
--          difference, so OLD = NEW is not a comparison of the live function with itself; review finding 1 of 01:10);
--   NEW    the live function (0205).
-- evaluate_signals calls private.derived_exceptions_of schema-qualified, so re-creating that function is the only way to
-- run the old computation inside the real evaluator. Collected after every step into a plpgsql jsonb variable (variables
-- survive the rollback): safety_signals (organisation, key, kind, team, visit, p1_at, ended_at, escalated_at),
-- signal_deliveries (signal key and p1_at, recipient, reason, kind) and signal_outside_deliveries (result). Ids are not
-- compared (fresh per run).
-- Sequence (Europe/Zurich): Thursday 2026-11-19 07:40 … 16:00 and the DST day Sunday 2027-03-28 01:59 CET … 04:46 CEST.
-- It covers: each of the seven mapped types as a delivered signal (visit_overdue, visit_stuck, visit_uncovered,
-- visit_uncovered_hospital, visit_interrupted, no_show_open, take_member_dropped), a P2 overdue visit that escalates to
-- P1, an episode that ends, the untaken threshold (15 min default), outside delivery results on both sides of a
-- watched-hours boundary (07:59 outside, 08:00 inside), a recipient whose access ended (LEAVE1), and a visit planned in the
-- DST gap. After every step every organisation is evaluated a second time at the same minute: that must write nothing
-- (criterion 3: no second delivery). The concurrent skip (advisory lock) is proven with two real sessions by the `db`
-- job step «Concurrency checks» (scripts/db-concurrency/sig1-evaluation-lock.sh); evaluate_signals is unchanged (209 C6).
-- Rule settings below (visit_uncovered and visit_interrupted P1 for organisation A) are stricter fixture settings
-- through the real command, so those types reach the evaluator; no rule or threshold of the product is changed.
-- Fixture: seed (synthetic) plus organisation A visits …a210-… and the split take of pgTAP 208/209 in organisation S.
-- Synthetic data only; everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

-- CGR-110: this file evaluates organisation A (…011) and organisation S (…019) and holds their SIG1 locks (waiting, never
-- skipping), so the scheduler's evaluator cannot interfere. Only these two organisations are evaluated and compared:
-- the scheduler keeps evaluating (and committing) the others, which this transaction may see (read committed).
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000011'));
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000019'));
select is((select count(*)::int from pg_locks
           where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2
             and classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
             and objid::text::bigint in (hashtext('00000000-0000-4000-b000-000000000011')::bigint & 4294967295,
                                         hashtext('00000000-0000-4000-b000-000000000019')::bigint & 4294967295)),
  2, 'CGR-110: this file holds the SIG1 evaluation lock of organisation A and organisation S');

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
end $$;
select set_config('navora.test_now', '2026-11-16 12:00:00+01', true);
create function pg_temp.lead() returns text language sql as $$ select '00000000-0000-4000-a000-0000000009e8' $$;
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a210-0000000000' || n)::uuid $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;
create function pg_temp.st() returns uuid language sql as $$ select '00000000-0000-4000-c210-000000000001'::uuid $$;
create function pg_temp.sp() returns uuid language sql as $$ select '00000000-0000-4000-c210-000000000003'::uuid $$;
create function pg_temp.team() returns uuid language sql as $$ select '00000000-0000-4000-b210-000000000001'::uuid $$;
create function pg_temp.org() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql as $$
  select ('eeee0000-0000-4000-8210-' || lpad(n::text, 12, '0'))::uuid $$;
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(p_k text) returns uuid language sql as $$ select id from ids where k = p_k $$;

-- Organisation A (…011): nurse …902 and care assistant …906 (Testteam Nord …101), Operations …904, admin …905.
create function pg_temp.a() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000011'::uuid $$;
create function pg_temp.p(n int) returns text language sql as $$ select '00000000-0000-4000-a000-' || lpad(n::text, 12, '0') $$;
create function pg_temp.v(p_name text) returns uuid language sql immutable as $$
  select ('a2100000-0000-4000-8000-' || lpad((case p_name when 'ov' then 1 when 'un' then 2 when 'un2' then 3 when 'ho' then 4
            when 'ns' then 5 when 'ir' then 6 when 'sk' then 7 when 'ae' then 8 when 'dst' then 9 when 'dst2' then 10 end)::text, 12, '0'))::uuid
$$;

-- Frozen pre-0205 definition (1153b34b), the whole create statement, unchanged ------------------------------------
create temp table frozen (name text primary key, def text);
insert into frozen values (
  'old', $frozen$
CREATE OR REPLACE FUNCTION private.derived_exceptions_of(p_org uuid, p_types text[])
 RETURNS TABLE(exception_key text, exception_type text, since timestamp with time zone, case_id uuid, team_id uuid, entity_type text, entity_id uuid, detail text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with rules as (select * from private.effective_exception_rules(p_org))
  -- J1: case not ready for matching after the threshold (working time from the referral)
  select 'case_not_ready:' || c.id, 'case_not_ready', p.created_at, c.id, null::uuid, 'case', c.id,
         (select string_agg(m.value ->> 'reason', '; ' order by m.ord) /* UXR-181 */ from jsonb_array_elements(private.case_readiness(c.id)) with ordinality m(value, ord))
  from public.cases c
  join public.partner_requests p on p.id = c.source_partner_request_id, rules r
  where r.exception_type = 'case_not_ready' and c.organization_id = p_org and c.ready_for_matching_at is null
    and private.now() >= private.after_threshold(p.created_at, r.amount, r.unit)
    and (p_types is null or 'case_not_ready' = any(p_types))  -- PERF1 gate
  union all
  -- SAFE-D11 R2 (ADR-184): a reopened case without a team and without an open team search (closes with its cause)
  select 'case_reopened_no_team:' || c.id || ':' || extract(epoch from c.reopened_at)::bigint, 'case_reopened_no_team',
         c.reopened_at, c.id, null::uuid, 'case', c.id,
         (select string_agg(m.value ->> 'reason', '; ' order by m.ord) /* UXR-181 */ from jsonb_array_elements(private.case_readiness(c.id)) with ordinality m(value, ord))
  from public.cases c
  join rules r on r.exception_type = 'case_reopened_no_team'
  where c.organization_id = p_org and c.lifecycle = 'active' and c.assigned_team_id is null
    and c.reopened_at is not null and c.ready_for_matching_at is not null
    and not exists (select 1 from public.matching_requests m where m.case_id = c.id and m.status = 'open')
    and (p_types is null or 'case_reopened_no_team' = any(p_types))  -- PERF1 gate
  union all
  -- SAFE-D11 R4: a reopened case whose team is no longer active (closes with its cause; never reassigns)
  select 'case_reopened_team_inactive:' || c.id || ':' || extract(epoch from c.reopened_at)::bigint, 'case_reopened_team_inactive',
         c.reopened_at, c.id, c.assigned_team_id, 'case', c.id, null::text
  from public.cases c
  join public.teams t on t.id = c.assigned_team_id
  join rules r on r.exception_type = 'case_reopened_team_inactive'
  where c.organization_id = p_org and c.lifecycle <> 'closed' and c.reopened_at is not null
    and t.status is distinct from 'active'
    and (p_types is null or 'case_reopened_team_inactive' = any(p_types))  -- PERF1 gate
  union all
  -- BK-C1 (ADR-199 (9)): a confirmed shift order that is not covered (closes with its cause)
  select 'order_not_covered:' || p.id, 'order_not_covered', c.latest_cover_at, null::uuid, null::uuid,
         'order', p.id, c.cover_detail
  from public.partner_requests p
  cross join lateral private.order_cover(p.id, private.now()) c
  join rules r on r.exception_type = 'order_not_covered'
  where p.organization_id = p_org and p.order_kind is not null and p.confirmed_at is not null
    and (p_types is null or 'order_not_covered' = any(p_types))  -- PERF1 gate: no order_cover call for a caller that does not read this type
    and c.cover_state = 'not_covered'
  union all
  -- BK-E1B-S (CGR-246, ADR-203 (12)): a live take whose named member no longer passes while its visit is under way
  -- or still planned after the start; P1 to her own team and to her (SIG1), closes with its cause; code detail only
  -- HD-3s-F2 (ADR-229 (5)): one row per take visit. A two-block take has two visits: block 2 keys `…:2` and reads its own
  -- start (pause_ends_at), so block 2 is not flagged while block 1 runs; block 1 and a one-block take keep the key.
  select 'take_member_dropped:' || k.id || case when v.take_block = 2 then ':2' else '' end, 'take_member_dropped',
         case when v.status = 'planned' then bs.at else coalesce(last.at, bs.at) end,
         v.case_id, k.team_id, 'visit', v.id, 'step_' || st.step
  from public.order_takes k
  join public.partner_requests o on o.id = k.order_id
  join public.care_visits v on v.order_take_id = k.id
  cross join lateral (select case when v.take_block = 2 then o.pause_ends_at else o.starts_at end as at) bs
  cross join lateral (select private.order_member_step(o.id, k.team_id, k.member_id) as step) st
  left join lateral (select max(e.occurred_at) as at from public.visit_events e where e.visit_id = v.id) last on true
  join rules r on r.exception_type = 'take_member_dropped'
  where k.organization_id = p_org and k.released_at is null and st.step < 4
    and (v.status in ('on_the_way', 'started', 'paused')
         or (v.status = 'planned' and private.now() >= bs.at))
    and (p_types is null or 'take_member_dropped' = any(p_types))  -- PERF1 gate
  union all
  -- J2: team search escalations (deadline passed, candidates exhausted, no deadline)
  select case e.reason when 'deadline_passed' then 'offer_overdue:' when 'deadline_not_configured' then 'deadline_missing:'
                       else 'candidates_exhausted:' end || e.matching_request_id,
         case e.reason when 'deadline_passed' then 'offer_overdue' when 'deadline_not_configured' then 'deadline_missing'
                       else 'candidates_exhausted' end,
         coalesce(e.response_due_at, e.created_at), m.case_id, null::uuid, 'matching_request', e.matching_request_id,
         e.request_title || coalesce(' · Absagen: ' || (select string_agg(coalesce(d ->> 'team', 'Team') || ' (' || coalesce(d ->> 'code', '?') || ')', ', ')
                                                        from jsonb_array_elements(e.declines) d), '')
  from private.matching_escalations_for(p_org) e
  join public.matching_requests m on m.id = e.matching_request_id
  where (p_types is null or p_types && array['offer_overdue', 'deadline_missing', 'candidates_exhausted'])  -- PERF1 gate
  union all
  -- J3: uncovered visits in the next 24 h (P1 when the case came as a hospital discharge)
  select case when mr.referral_type = 'hospital_discharge' then 'visit_uncovered_hospital:' else 'visit_uncovered:' end || v.id,
         case when mr.referral_type = 'hospital_discharge' then 'visit_uncovered_hospital' else 'visit_uncovered' end,
         private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00'))), v.case_id, v.team_id, 'visit', v.id,
         to_char(v.visit_date, 'DD.MM.') || coalesce(' ' || to_char(v.time_start, 'HH24:MI'), '')
  from public.care_visits v
  left join lateral (select x.referral_type from public.matching_requests x where x.case_id = v.case_id order by x.created_at desc limit 1) mr on true
  join rules r on r.exception_type = case when mr.referral_type = 'hospital_discharge' then 'visit_uncovered_hospital' else 'visit_uncovered' end
  where v.organization_id = p_org and v.status = 'planned' and v.responsible_user_id is null and v.suspended_at is null and v.covered_by is null
    and (p_types is null or p_types && array['visit_uncovered', 'visit_uncovered_hospital'])  -- PERF1 gate
    and (private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00')))
          <= private.after_threshold(private.now(), r.amount, r.unit)
         -- SIG2-6: a window that opens outside the watched hours opens at the end of the last watched period before
         or (r.exception_type = 'visit_uncovered_hospital'
             and private.lookahead_raised(p_org, private.now(), /* SIG2-14 (ADR-078) */
                   private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00')))
                   - (private.after_threshold(private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00'))), r.amount, r.unit)
                      - private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00')))))))
  union all
  -- COVER1: covered by another team but not yet performable (no access before D-3); since = start − 24 h,
  -- so the rule's escalation (20 h) makes it P1 from 4 h before the start
  select 'cover_without_access:' || v.id, 'cover_without_access',
         private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00'))) - interval '24 hours', v.case_id, v.team_id, 'visit', v.id,
         to_char(v.visit_date, 'DD.MM.') || coalesce(' ' || to_char(v.time_start, 'HH24:MI'), '')
           || ' · übernommen von ' || coalesce((select t.name from public.teams t where t.id = v.cover_team_id), 'einem anderen Team')
  from public.care_visits v
  join rules r on r.exception_type = 'cover_without_access'
  where v.organization_id = p_org and v.status = 'planned' and v.responsible_user_id is null and v.suspended_at is null
    and v.covered_by is not null
    and (p_types is null or 'cover_without_access' = any(p_types))  -- PERF1 gate
    and private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00')))
        between private.now() and private.after_threshold(private.now(), r.amount, r.unit)
  union all
  -- J3: medical order expiring within the threshold or expired, on a running case
  select 'order_expiring:' || c.id || ':' || c.medical_order_valid_until, 'order_expiring',
         (c.medical_order_valid_until - make_interval(days => coalesce(r.amount, 0)))::timestamptz, c.id, c.assigned_team_id, 'case', c.id,
         'gültig bis ' || to_char(c.medical_order_valid_until, 'DD.MM.YYYY')
  from public.cases c, rules r
  where r.exception_type = 'order_expiring' and c.organization_id = p_org
    and c.assigned_team_id is not null and c.medical_order_status = 'present' and c.medical_order_valid_until is not null
    and c.medical_order_valid_until <= (private.at_zurich(private.now()))::date + coalesce(r.amount, 0)
    and (p_types is null or 'order_expiring' = any(p_types))  -- PERF1 gate
  union all
  -- J3: care-plan review overdue
  select 'care_plan_review_overdue:' || i.case_id || ':' || min(i.review_date), 'care_plan_review_overdue',
         min(i.review_date)::timestamptz, i.case_id, min(i.team_id::text)::uuid, 'case', i.case_id,
         'Überprüfung fällig seit ' || to_char(min(i.review_date), 'DD.MM.YYYY')
  from public.care_plan_items i
  join public.cases c on c.id = i.case_id
  where c.organization_id = p_org and i.active
    and (p_types is null or 'care_plan_review_overdue' = any(p_types))  -- PERF1 gate
  group by i.case_id
  having min(i.review_date) < (private.at_zurich(private.now()))::date
  union all
  -- QG1/legacy: serious quality event open (high, critical); priority escalates after the threshold
  select 'quality_serious_open:' || q.id, 'quality_serious_open', q.created_at, q.case_id, q.team_id, 'quality_event', q.id,
         q.title || case when q.status = 'in_review' then ' · in Bearbeitung' else '' end
  from public.quality_events q
  where q.organization_id = p_org and q.status in ('open', 'in_review') and q.severity in ('high', 'critical')
    and (p_types is null or 'quality_serious_open' = any(p_types))  -- PERF1 gate
  union all
  -- F6: report not final 24 h after the visit ended
  select 'report_not_final:' || v.id, 'report_not_final', ended.at, v.case_id, v.team_id, 'visit', v.id,
         to_char(v.visit_date, 'DD.MM.')
  from public.care_visits v
  join lateral (select max(e.occurred_at) as at from public.visit_events e where e.visit_id = v.id and e.event_type = 'completed') ended on true
  , rules r
  where r.exception_type = 'report_not_final' and v.organization_id = p_org and v.status = 'completed'
    and ended.at is not null
    and private.now() >= private.after_threshold(ended.at, r.amount, r.unit)
    and not exists (select 1 from public.visit_reports vr where vr.visit_id = v.id and vr.status = 'final')
    and (p_types is null or 'report_not_final' = any(p_types))  -- PERF1 gate

  union all
  -- C1: client not reached (no-show) — P1 until the team records the outcome
  select 'no_show_open:' || v.id, 'no_show_open', s.created_at, v.case_id, v.team_id, 'visit', v.id,
         private.no_show_ops_detail(v.id)  -- DOOR1-11: codes only, no note text
  from public.care_visits v
  join public.visit_status_notes s on s.visit_id = v.id and s.kind = 'no_show'
  where v.organization_id = p_org and v.status = 'no_show'
    and not exists (select 1 from public.visit_status_notes o where o.visit_id = v.id and o.kind = 'no_show_outcome')
    and (p_types is null or 'no_show_open' = any(p_types))  -- PERF1 gate
  union all
  -- C1: visit cancelled by the team shortly before it was due (continuity)
  select 'team_cancellation_late:' || v.id, 'team_cancellation_late', s.created_at, v.case_id, v.team_id, 'visit', v.id,
         to_char(v.visit_date, 'DD.MM.') || coalesce(' ' || to_char(v.time_start, 'HH24:MI'), '')
  from public.care_visits v
  join public.visit_status_notes s on s.visit_id = v.id and s.kind = 'cancelled' and s.reason_code = 'team_cancelled', rules r
  where r.exception_type = 'team_cancellation_late' and v.organization_id = p_org and v.status = 'cancelled'
    -- open until closed in OPS1, or until the team planned a replacement for the case on that day
    and not exists (select 1 from public.care_visits x where x.case_id = v.case_id and x.visit_date = v.visit_date
                      and x.status <> 'cancelled' and x.created_at > s.created_at)
    and private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00')))
        < private.after_threshold(s.created_at, r.amount, r.unit)
    and (p_types is null or 'team_cancellation_late' = any(p_types))  -- PERF1 gate
  union all
  -- CSR1 / CGR-04: planned visit not started after its planned start (whoever is responsible)
  select 'visit_overdue:' || v.id, 'visit_overdue',
         private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00'))), v.case_id, v.team_id, 'visit', v.id,
         to_char(v.visit_date, 'DD.MM.') || coalesce(' ' || to_char(v.time_start, 'HH24:MI'), '') || ' · '
           || case
                when v.responsible_user_id is null and v.covered_by is not null then 'von einem anderen Team übernommen'
                when v.responsible_user_id is null then 'niemand zuständig'
                when not exists (select 1 from public.team_memberships tm
                                 where tm.team_id = v.team_id and tm.user_id = v.responsible_user_id)
                  then 'zuständige Person nicht mehr im Team'
                else 'zuständig: ' || coalesce(private.member_name(v.organization_id, v.responsible_user_id), 'Teammitglied')
              end
  from public.care_visits v
  join rules r on r.exception_type = 'visit_overdue'
  where v.organization_id = p_org and v.status = 'planned' and v.suspended_at is null
    and private.now() >= private.after_threshold(private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00'))), r.amount, r.unit)
    and (p_types is null or 'visit_overdue' = any(p_types))  -- PERF1 gate
  union all
  -- CSR1 / CGR-04: visit left on the way, started or paused (from the last status change; started: not before the planned end)
  select 'visit_stuck:' || v.id || ':' || coalesce(last.id::text, '0'), 'visit_stuck', st.ref, v.case_id, v.team_id, 'visit', v.id,
         to_char(v.visit_date, 'DD.MM.') || coalesce(' ' || to_char(v.time_start, 'HH24:MI'), '') || ' · '
           || case v.status when 'on_the_way' then 'unterwegs' when 'started' then 'begonnen' else 'pausiert' end
           || ' seit ' || to_char(private.at_zurich(coalesce(last.at, st.ref)), 'DD.MM. HH24:MI')
  from public.care_visits v
  left join lateral (select e.id, e.occurred_at as at from public.visit_events e
                     where e.visit_id = v.id order by e.occurred_at desc, e.id desc limit 1) last on true
  cross join lateral (select case
           when v.status = 'started' and coalesce(v.time_end, v.time_start) is not null
             then greatest(coalesce(last.at, '-infinity'::timestamptz),
                           private.at_zurich((v.visit_date + coalesce(v.time_end, v.time_start)
                              + case when v.time_end < v.time_start then interval '1 day' else interval '0' end)))
           else coalesce(last.at, private.at_zurich((v.visit_date + coalesce(v.time_start, time '00:00'))))
         end as ref) st
  join rules r on r.exception_type = 'visit_stuck'
  where v.organization_id = p_org and v.status in ('on_the_way', 'started', 'paused')
    and private.now() >= private.after_threshold(st.ref, r.amount, r.unit)
    and (p_types is null or 'visit_stuck' = any(p_types))  -- PERF1 gate
  union all
  -- CSR1 / CGR-25 (PROVISIONAL, D-31): a visit ended as not completed, until a person records the follow-up decision
  select 'visit_interrupted:' || v.id, 'visit_interrupted', s.created_at, v.case_id, v.team_id, 'visit', v.id,
         to_char(v.visit_date, 'DD.MM.') || coalesce(' ' || to_char(v.time_start, 'HH24:MI'), '') || ' · '
           || case s.reason_code
                when 'client_transferred' then 'Klient:in verlegt bzw. ins Spital gebracht'
                when 'client_declined' then 'Klient:in lehnt die Fortsetzung ab'
                when 'nurse_unavailable' then 'Pflegeperson abberufen oder unwohl'
                when 'started_by_mistake' then 'Irrtümlich gestartet'
                else 'Anderer Grund'
              end
           || case when s.note is not null then ' · Notiz im Team' else '' end  -- DOOR1-11
           || case when s.reason_code = 'client_transferred' then
                coalesce(' · nächster geplanter Einsatz: ' || (
                  select to_char(n.visit_date, 'DD.MM.') || coalesce(' ' || to_char(n.time_start, 'HH24:MI'), '')
                  from public.care_visits n
                  where n.case_id = v.case_id and n.organization_id = v.organization_id and n.id <> v.id
                    and n.status = 'planned'
                    and private.at_zurich((n.visit_date + coalesce(n.time_start, time '23:59'))) >= s.created_at
                  order by n.visit_date, n.time_start nulls last, n.id
                  limit 1), ' · kein weiterer Einsatz geplant')
              else '' end
  from public.care_visits v
  join public.visit_status_notes s on s.visit_id = v.id and s.kind = 'interrupted'
  join rules r on r.exception_type = 'visit_interrupted'
  where v.organization_id = p_org and v.status = 'interrupted'
    and not exists (select 1 from public.visit_status_notes f where f.visit_id = v.id and f.kind = 'interruption_followup')
    and (p_types is null or 'visit_interrupted' = any(p_types))  -- PERF1 gate
  union all
  -- CSR1 / CGR-24 (PROVISIONAL, D-28): a report correction that is not final after the report_not_final threshold
  select 'report_correction_open:' || c.id, 'report_correction_open', c.created_at, v.case_id, v.team_id, 'visit', v.id,
         to_char(v.visit_date, 'DD.MM.') || coalesce(' ' || to_char(v.time_start, 'HH24:MI'), '')
           || ' · Korrektur Version ' || c.version
           || case when c.status = 'signed' then ' · unterschrieben, Gegenzeichnung offen' else ' · nicht unterschrieben' end
  from public.visit_reports c
  join public.care_visits v on v.id = c.visit_id and v.organization_id = c.organization_id
  join rules t on t.exception_type = 'report_not_final'
  join rules r on r.exception_type = 'report_correction_open'
  where c.organization_id = p_org and c.supersedes_id is not null and c.status in ('draft', 'signed')
    and c.return_id is null  -- F6R: a return version is no correction; report_not_final still raises
    and private.now() >= private.after_threshold(c.created_at, t.amount, t.unit)
    and (p_types is null or 'report_correction_open' = any(p_types))  -- PERF1 gate
  union all
  -- ORD0-4 (CGR-38): B care on an order present without an end date; a prompt, never a block (closes with its cause)
  select 'order_without_end_date:' || c.id || coalesce(':' || e.id, ''), 'order_without_end_date',
         coalesce(e.started_at, private.now()), c.id, c.assigned_team_id, 'case', c.id,
         'Verordnung vorhanden, ohne Enddatum · B-Leistung aktiv'
  from public.cases c
  join rules r on r.exception_type = 'order_without_end_date'
  left join private.order_open_end_episodes e on e.case_id = c.id and e.ended_at is null
  where c.organization_id = p_org and private.order_without_end_date_holds(c.id)
    and (p_types is null or 'order_without_end_date' = any(p_types))  -- PERF1 gate
  union all
  -- ADM2-15 (b) (CGR-72): an open case still names a primary or deputy nurse whose access ended (closes with its cause)
  select 'successor_needed:' || s.case_id || ':' || s.role || ':' || s.user_id, 'successor_needed',
         coalesce(private.adm2_contract_ended_at(s.user_id), private.now()), s.case_id, s.team_id, 'case', s.case_id,
         case s.role when 'primary' then 'Bezugspflege' else 'Stellvertretung' end || ' · Zugang beendet'
  from private.successor_needed(p_org) s
  join rules r on r.exception_type = 'successor_needed'
  where (p_types is null or 'successor_needed' = any(p_types))  -- PERF1 gate
  union all
  -- AIG1-8: an agent stopped by its threshold or a version change (AIG1-C5: listed per stop while it has an open line)
  select 'agent_stopped:' || st.id, 'agent_stopped', st.created_at, null::uuid, null::uuid, 'ai_agent_stop', st.id,
         d.name || ' · ' || 'Werte: ' || (select count(*) from private.aig1_lookback(st.id) l where not l.superseded
           and private.aig1_record_open(l.entity_type, l.entity_id)) || ' offen · '
         || (select count(*) from private.aig1_lookback(st.id) l where not l.superseded
           and not private.aig1_record_open(l.entity_type, l.entity_id)) || ' nicht mehr offen' /* AIG1-C1 */
  from public.ai_agent_stops st
  join public.ai_agent_definitions d on d.key = st.agent_key
  join rules r on r.exception_type = 'agent_stopped'
  where st.organization_id = p_org
    and exists (select 1 from private.aig1_lookback(st.id) l where not l.superseded
                and private.aig1_record_open(l.entity_type, l.entity_id))
    and (p_types is null or 'agent_stopped' = any(p_types))  -- PERF1 gate
$function$;
$frozen$);
insert into frozen select 'mutant', replace(def, 'st.step < 4', 'st.step < 1') from frozen where name = 'old';
-- Fixture (synthetic), as the table owner (as pgTAP 184 and 209): organisation S, a split take on Thursday 2026-11-19 -------------------------------------------------------------
insert into auth.users (id, aud, role, email)
  values (pg_temp.u('11'), 'authenticated', 'authenticated', 'sigjobcost210-11.fixture@navora.test');
insert into public.institution_stations (id, institution_id, name, sort) values (pg_temp.st(), pg_temp.inst(), 'Station SJC10', 1);
insert into public.institution_shift_types (id, institution_id, code, label, starts_at, block1_ends_at, block2_starts_at,
                                            ends_at, shift_class, sort) values
  (pg_temp.sp(), pg_temp.inst(), 'GJ', 'Geteilt SJC10', '07:00', '11:30', '16:00', '20:00', 'split', 1);
insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total, required_grade,
                                               required_grade_count, example) values
  (pg_temp.inst(), pg_temp.st(), pg_temp.sp(), 1, 'nurse_hf_fh', 1, true);
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  (pg_temp.org(), pg_temp.team(), 'SJC10 Team', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.team(), '4102');
insert into public.organization_memberships (organization_id, user_id, role) values (pg_temp.org(), pg_temp.u('11'), 'nurse');
insert into public.team_memberships (team_id, user_id, qualification) values (pg_temp.team(), pg_temp.u('11'), 'registered_nurse');
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  values (pg_temp.org(), pg_temp.u('11'), 'grade', 'nurse_hf_fh', 'verified', true, null::date),
         (pg_temp.org(), pg_temp.u('11'), 'practice_licence', null, 'verified', true, null);

create temp table g as select pg_temp.cmd(pg_temp.lead(), format('select public.institution_prepare_gap_order(%L, %L, %L, %L)',
  pg_temp.inst(), pg_temp.st(), pg_temp.sp(), '2026-11-19')) as r;
insert into ids select 'g1', (r ->> 'gap_order_id')::uuid from g;
insert into ids select 'o1', (pg_temp.cmd(pg_temp.lead(), format($q$select public.institution_send_gap_order(%L, '4102',
  'nurse_hf_fh', '{A1}', '{}', null, %L)$q$, pg_temp.id('g1'), pg_temp.k(1))) ->> 'order_id')::uuid;
select pg_temp.act_as(pg_temp.u('11')::text);
set local role authenticated;
create temp table t1 as select public.take_order(pg_temp.id('o1'), pg_temp.team(), pg_temp.u('11'), pg_temp.k(2)) as r;
reset role;
select pg_temp.as_owner();

-- Fixture (synthetic), organisation A ---------------------------------------------------------------------------------
-- Outside channel on (SIG2-3) with the vendor fact recorded in this transaction only (as pgTAP 064); the nurse and
-- Operations opted in, their test message was sent.
update public.push_vendors set dpf_swiss_status = 'active', dpf_read_on = '2026-10-24';
select is(pg_temp.cmd(pg_temp.p(905), format('select public.set_outside_push(%L, true, %L)', pg_temp.a(), pg_temp.k(101))) #>> '{}',
  'ok', 'fixture: the administrator switches the outside channel on');
select is(pg_temp.cmd(pg_temp.p(902), format($q$select public.register_push_subscription('https://fcm.googleapis.com/fcm/send/syn-210-902',
            %L, %L, %L) ->> 'result'$q$, repeat('B', 87), repeat('a', 22), pg_temp.k(102))) #>> '{}', 'ok', 'fixture: the nurse opts in');
select is(pg_temp.cmd(pg_temp.p(904), format($q$select public.register_push_subscription('https://fcm.googleapis.com/fcm/send/syn-210-904',
            %L, %L, %L) ->> 'result'$q$, repeat('D', 87), repeat('c', 22), pg_temp.k(103))) #>> '{}', 'ok', 'fixture: Operations opts in');
update public.push_subscriptions set last_result = 'sent', test_requested_at = null
where user_id in (pg_temp.p(902)::uuid, pg_temp.p(904)::uuid);
-- Watched hours: Thursday 08:00-20:00 (the boundary is in the sequence), Sunday the whole day (DST day).
delete from public.organization_watched_hours where organization_id = pg_temp.a();
insert into public.organization_watched_hours (organization_id, weekday, starts, ends) values
  (pg_temp.a(), 4, time '08:00', time '20:00'), (pg_temp.a(), 7, time '00:00', time '24:00');
-- Stricter organisation rules through the real command, so uncovered and interrupted visits become P1 signals.
select is(pg_temp.cmd(pg_temp.p(905), format($q$select public.set_exception_rule(%L, 'visit_uncovered', 'P1', 24, null, %L)$q$,
            pg_temp.a(), pg_temp.k(104))) #>> '{}', 'ok', 'fixture: visit_uncovered is P1 for organisation A (stricter)');
select is(pg_temp.cmd(pg_temp.p(905), format($q$select public.set_exception_rule(%L, 'visit_interrupted', 'P1', null, null, %L)$q$,
            pg_temp.a(), pg_temp.k(105))) #>> '{}', 'ok', 'fixture: visit_interrupted is P1 for organisation A (stricter)');
-- The case of «ho» came as a hospital discharge (its open team search, synthetic).
update public.matching_requests set referral_type = 'hospital_discharge' where case_id = '00000000-0000-4000-a000-000000000206';
-- The visits (Zurich wall time). «un2» is inserted at 07:45 inside the sequence.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, responsible_user_id)
values
  (pg_temp.a(), pg_temp.v('ov'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '09:00', null, false, 'planned', pg_temp.p(902)::uuid),
  (pg_temp.a(), pg_temp.v('un'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '18:00', null, false, 'planned', null),
  (pg_temp.a(), pg_temp.v('ho'),  '00000000-0000-4000-a000-000000000206', '00000000-0000-4000-a000-000000000103', '2026-11-19', '15:00', null, false, 'planned', null),
  (pg_temp.a(), pg_temp.v('ns'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '08:30', null, false, 'planned', pg_temp.p(902)::uuid),
  (pg_temp.a(), pg_temp.v('ir'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '08:00', null, false, 'planned', pg_temp.p(902)::uuid),
  (pg_temp.a(), pg_temp.v('sk'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '08:00', null, false, 'planned', pg_temp.p(902)::uuid),
  (pg_temp.a(), pg_temp.v('ae'),  '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2026-11-19', '10:30', null, false, 'planned', pg_temp.p(906)::uuid),
  (pg_temp.a(), pg_temp.v('dst'), '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2027-03-28', '02:30', null, false, 'planned', pg_temp.p(902)::uuid),
  (pg_temp.a(), pg_temp.v('dst2'),'00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101', '2027-03-28', '03:15', null, false, 'planned', pg_temp.p(902)::uuid);

-- The harness --------------------------------------------------------------------------------------------------------
create function pg_temp.eval_all() returns bigint language sql as $$
  select private.evaluate_signals('00000000-0000-4000-b000-000000000011', true)::bigint
         + private.evaluate_signals('00000000-0000-4000-b000-000000000019', true)
$$;
-- A visit_stuck key ends in the id of the visit's last event, a sequence value. Sequences are not rolled back, so each
-- run numbers its events differently; the key is compared with that id replaced by the event itself (time and type).
create function pg_temp.norm_key(p_key text) returns text language sql stable as $$
  select case when p_key ~ '^visit_stuck:[^:]+:[0-9]+$' and split_part(p_key, ':', 3) <> '0'
              then 'visit_stuck:' || split_part(p_key, ':', 2) || ':event@' ||
                   coalesce((select e.occurred_at::text || ':' || e.event_type from public.visit_events e
                             where e.id = split_part(p_key, ':', 3)::bigint), 'missing')
              else p_key end
$$;
-- Every element is sorted by its whole value (jsonb order), so two rows equal in key and time (an episode that ended
-- and started again) cannot swap places between runs.
create function pg_temp.snap() returns jsonb language sql volatile as $$
  select jsonb_build_object(
    'signals', (select coalesce(jsonb_agg(x order by x), '[]') from (
                  select jsonb_build_array(s.organization_id, pg_temp.norm_key(s.exception_key), s.signal_kind, s.team_id, s.visit_id,
                                           s.p1_at, s.ended_at, s.escalated_at) as x
                  from public.safety_signals s where s.organization_id in (pg_temp.a(), pg_temp.org())) q),
    'deliveries', (select coalesce(jsonb_agg(x order by x), '[]') from (
                  select jsonb_build_array(s.organization_id, pg_temp.norm_key(s.exception_key), s.p1_at, d.recipient_id, d.reason,
                                           d.signal_kind, d.visit_id, o.result) as x
                  from public.signal_deliveries d join public.safety_signals s on s.id = d.signal_id
                  left join public.signal_outside_deliveries o on o.id = d.id
                  where s.organization_id in (pg_temp.a(), pg_temp.org())) q))
$$;
-- One step: set the clock, apply the step's change, evaluate every organisation, evaluate again (must write nothing).
create function pg_temp.step(p_at text, p_change text) returns jsonb language plpgsql as $$
declare n1 bigint; n2 bigint; before jsonb; after jsonb;
begin
  perform set_config('navora.test_now', p_at, true);
  if p_change is not null then execute p_change; end if;
  n1 := pg_temp.eval_all();
  before := pg_temp.snap();
  n2 := pg_temp.eval_all();
  after := pg_temp.snap();
  return jsonb_build_object('at', p_at, 'written', n1, 'repeat_written', n2, 'repeat_same', before = after, 'state', after);
end $$;
create function pg_temp.run_seq() returns jsonb language plpgsql as $$
declare r jsonb := '[]';
begin
  r := r || pg_temp.step('2026-11-19 07:40:00+01', null);
  r := r || pg_temp.step('2026-11-19 07:45:00+01', format($q$insert into public.care_visits (organization_id, id, case_id, team_id, visit_date,
           time_start, time_end, billable, status, responsible_user_id) values (%L, %L, '00000000-0000-4000-a000-000000000208',
           '00000000-0000-4000-a000-000000000101', '2026-11-19', '19:00', null, false, 'planned', null)$q$, pg_temp.a(), pg_temp.v('un2')));
  r := r || pg_temp.step('2026-11-19 07:59:00+01', null);
  r := r || pg_temp.step('2026-11-19 08:00:00+01', null);
  r := r || pg_temp.step('2026-11-19 08:05:00+01', concat_ws('; ',
           format('select pg_temp.cmd(%L, %L)', pg_temp.p(902), format('select public.start_visit(%L, %L)', pg_temp.v('ir'), pg_temp.k(1))),
           format('select pg_temp.cmd(%L, %L)', pg_temp.p(902), format('select public.start_visit(%L, %L)', pg_temp.v('sk'), pg_temp.k(2))),
           format('select pg_temp.cmd(%L, %L)', pg_temp.p(902), format($q$select public.end_visit_not_completed(%L, 'client_declined', null, %L)$q$,
                  pg_temp.v('ir'), pg_temp.k(3)))));
  r := r || pg_temp.step('2026-11-19 08:20:00+01', concat_ws('; ',
           format('select pg_temp.cmd(%L, %L)', pg_temp.p(902), format('select public.depart_visit(%L, %L)', pg_temp.v('ns'), pg_temp.k(4))),
           format('select pg_temp.cmd(%L, %L)', pg_temp.p(902), format($q$select public.record_no_show(%L, 'Synthetisch: niemand öffnet', %L, true)$q$,
                  pg_temp.v('ns'), pg_temp.k(5)))));
  -- The take member of organisation S stops passing (a contradictory second grade, evidence is append-only).
  r := r || pg_temp.step('2026-11-19 09:00:00+01', format($q$insert into public.member_qualification_evidence (organization_id, user_id,
           requirement, grade, state, synthetic, valid_until) values (%L, %L, 'grade', 'fage_efz', 'self_confirmed', true, null)$q$,
           pg_temp.org(), pg_temp.u('11')));
  r := r || pg_temp.step('2026-11-19 09:30:00+01', null);
  r := r || pg_temp.step('2026-11-19 10:00:00+01', null);
  -- LEAVE1: the care assistant's access ends (recorded event, synthetic).
  r := r || pg_temp.step('2026-11-19 11:00:00+01', format($q$insert into public.member_access_events (organization_id, user_id, kind,
           reason_code, actor_id) values (%L, %L, 'ended', 'employment_ended', %L)$q$, pg_temp.a(), pg_temp.p(906), pg_temp.p(905)));
  r := r || pg_temp.step('2026-11-19 11:10:00+01', null);
  r := r || pg_temp.step('2026-11-19 11:31:00+01', null);
  -- The overdue visit's cause goes away: its episode ends.
  r := r || pg_temp.step('2026-11-19 12:00:00+01', format('update public.care_visits set suspended_at = private.now() where id = %L',
           pg_temp.v('ov')));
  r := r || pg_temp.step('2026-11-19 16:00:00+01', null);
  -- The DST day (Sunday 2027-03-28: 02:00 CET jumps to 03:00 CEST).
  r := r || pg_temp.step('2027-03-28 01:59:00+01', null);
  r := r || pg_temp.step('2027-03-28 03:00:00+02', null);
  r := r || pg_temp.step('2027-03-28 03:31:00+02', null);
  r := r || pg_temp.step('2027-03-28 04:31:00+02', null);
  r := r || pg_temp.step('2027-03-28 04:46:00+02', null);
  return r;
end $$;
-- Run the sequence with a given definition installed (null: the live one), then roll everything back.
create function pg_temp.run_with(p_def text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  begin
    if p_def is not null then execute p_def; end if;
    r := jsonb_build_object(
      'live_body', position('SIG-JOB-COST' in (select prosrc from pg_proc
                                                 where oid = 'private.derived_exceptions_of(uuid, text[])'::regprocedure)) > 0,
      'steps', pg_temp.run_seq());
    raise exception using errcode = 'NV210', message = 'SIG-JOB-COST 210: roll back this run';
  exception when sqlstate 'NV210' then null;
  end;
  return r;
end $$;

create temp table runs (name text primary key, r jsonb);
insert into runs select 'old', pg_temp.run_with((select def from frozen where name = 'old'));
insert into runs select 'mutant', pg_temp.run_with((select def from frozen where name = 'mutant'));
insert into runs select 'new', pg_temp.run_with(null);
create function pg_temp.r(p_name text) returns jsonb language sql as $$ select r from runs where name = p_name $$;
create function pg_temp.final(p_name text) returns jsonb language sql as $$
  select pg_temp.r(p_name) -> 'steps' -> -1 -> 'state' $$;
create function pg_temp.keys(p_prefix text) returns bigint language sql as $$
  select count(*) from jsonb_array_elements(pg_temp.final('new') -> 'signals') s where s ->> 1 like p_prefix || ':%' $$;
create function pg_temp.at_step(p_at text, p_visit text) returns bigint language sql as $$
  select count(*) from jsonb_array_elements(pg_temp.r('new') -> 'steps') st, jsonb_array_elements(st -> 'state' -> 'signals') s
  where st ->> 'at' = p_at and (s ->> 4)::uuid = pg_temp.v(p_visit) $$;

-- Part B: the comparison ---------------------------------------------------------------------------------------------
select ok(not (pg_temp.r('old') ->> 'live_body')::boolean and not (pg_temp.r('mutant') ->> 'live_body')::boolean
          and (pg_temp.r('new') ->> 'live_body')::boolean,
          'B0 harness: OLD and MUTANT ran the frozen pre-0205 body inside the evaluator, NEW the live 0205 body');
select is(jsonb_array_length(pg_temp.r('new') -> 'steps'), 19, 'B0 harness: all 19 steps ran in every run');
select is((select count(*) from jsonb_array_elements(pg_temp.r('old') -> 'steps') with ordinality o(s, i)
           join jsonb_array_elements(pg_temp.r('new') -> 'steps') with ordinality n(s, i) using (i)
           where o.s <> n.s), 0::bigint,
          'B1 criterion 2: at every step OLD and NEW leave the same signals, episodes, deliveries, escalations and outside results');
-- On a difference: name the first differing step and its rows present in only one run (diagnosis, no assertion).
select diag(format('B1 first differing step %s (%s): written old/new %s/%s, repeat old/new %s/%s, rows only in one run: %s',
                   i, t, ow, nw, orp, nrp, coalesce(d::text, 'none (order or counts only)')))
from (select o.i, o.s ->> 'at' as t, o.s ->> 'written' as ow, n.s ->> 'written' as nw,
             o.s ->> 'repeat_written' as orp, n.s ->> 'repeat_written' as nrp,
             (select jsonb_agg(jsonb_build_array(w, x)) from (
                (select 'old-only' as w, x from jsonb_array_elements((o.s -> 'state' -> 'signals') || (o.s -> 'state' -> 'deliveries')) x
                 except all
                 select 'old-only', x from jsonb_array_elements((n.s -> 'state' -> 'signals') || (n.s -> 'state' -> 'deliveries')) x)
                union all
                (select 'new-only' as w, x from jsonb_array_elements((n.s -> 'state' -> 'signals') || (n.s -> 'state' -> 'deliveries')) x
                 except all
                 select 'new-only', x from jsonb_array_elements((o.s -> 'state' -> 'signals') || (o.s -> 'state' -> 'deliveries')) x)
                limit 8) q) as d
      from jsonb_array_elements(pg_temp.r('old') -> 'steps') with ordinality o(s, i)
      join jsonb_array_elements(pg_temp.r('new') -> 'steps') with ordinality n(s, i) using (i)
      where o.s <> n.s order by o.i limit 1) f;
select isnt(pg_temp.r('mutant') -> 'steps', pg_temp.r('old') -> 'steps',
          'B2 non-vacuous: a weakened take filter in the frozen body changes the evaluator''s result (the harness sees a difference)');
select is((select count(*) from jsonb_array_elements(pg_temp.r('new') -> 'steps') s
           where (s ->> 'repeat_written')::bigint <> 0 or not (s ->> 'repeat_same')::boolean), 0::bigint,
          'B3 criterion 3: a second evaluation at the same minute writes nothing at any step (no second delivery)');

-- Coverage (criterion 2: not empty) ----------------------------------------------------------------------------------
select cmp_ok(pg_temp.keys('visit_overdue'), '>', 0::bigint, 'B4 coverage: a visit_overdue signal');
select cmp_ok(pg_temp.keys('visit_stuck'), '>', 0::bigint, 'B4 coverage: a visit_stuck signal');
select cmp_ok(pg_temp.keys('visit_uncovered'), '>', 0::bigint, 'B4 coverage: a visit_uncovered signal');
select cmp_ok(pg_temp.keys('visit_uncovered_hospital'), '>', 0::bigint, 'B4 coverage: a visit_uncovered_hospital signal');
select cmp_ok(pg_temp.keys('visit_interrupted'), '>', 0::bigint, 'B4 coverage: a visit_interrupted signal');
select cmp_ok(pg_temp.keys('no_show_open'), '>', 0::bigint, 'B4 coverage: a no_show_open signal');
select is(pg_temp.keys('take_member_dropped'), 2::bigint, 'B4 coverage: take_member_dropped for both blocks of the take');
select ok(pg_temp.at_step('2026-11-19 09:30:00+01', 'ov') = 0 and pg_temp.at_step('2026-11-19 10:00:00+01', 'ov') = 1,
          'B5 coverage P2→P1: the overdue visit has no signal at 09:30 (P2) and one at 10:00 (escalated to P1)');
select ok((select bool_and(s ->> 6 is not null) from jsonb_array_elements(pg_temp.final('new') -> 'signals') s
           where (s ->> 4)::uuid = pg_temp.v('ov')), 'B6 coverage: the overdue visit''s episode ended when its cause went away');
select cmp_ok((select count(*) from jsonb_array_elements(pg_temp.final('new') -> 'signals') s where s ->> 7 is not null),
          '>', 0::bigint, 'B7 coverage: the untaken threshold escalated signals');
select ok((select bool_or(d ->> 7 = 'outside_working_time') and bool_or(d ->> 7 = 'pending')
           from jsonb_array_elements(pg_temp.final('new') -> 'deliveries') d where d ->> 4 = 'untaken'),
          'B8 coverage: outside delivery results on both sides of the watched-hours boundary (outside 07:59, pending 08:00)');
select ok((select count(*) > 0 and bool_and((d ->> 3)::uuid <> pg_temp.p(906)::uuid)
           from jsonb_array_elements(pg_temp.final('new') -> 'deliveries') d where (d ->> 6)::uuid = pg_temp.v('ae')),
          'B9 coverage LEAVE1: the signal of the care assistant''s visit is delivered, never to her after her access ended');
select cmp_ok((select count(*) from jsonb_array_elements(pg_temp.final('new') -> 'signals') s
               where (s ->> 4)::uuid in (pg_temp.v('dst'), pg_temp.v('dst2'))), '>=', 2::bigint,
          'B10 coverage DST: both visits of the clock-change day (one planned in the gap) became signals');

select * from finish();
rollback;
