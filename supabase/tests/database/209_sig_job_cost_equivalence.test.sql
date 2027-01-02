-- SIG-JOB-COST (brief docs/agents/briefs/SIG-JOB-COST.md, criteria 2, 3 and 5; migration 0205).
-- Part A (this file, derived level): the frozen body of private.derived_exceptions_of as it was before 0205 (taken
-- unchanged from supabase/schema/functions at 1153b34b, as pg_temp.derived_exceptions_of_old; security definer dropped:
-- pg_temp, run by the test owner) and the new function return exactly the same rows (multiset: every column) for every
-- organisation, for p_types = null (derived_exceptions: operations_exceptions, sync_exceptions), the evaluator's
-- seven-type list, each of the seven signal types alone and the team_visit_alerts list, at every clock time of a
-- sequence, with the take's member passing and after she stopped passing (take_member_dropped present).
-- The evaluator (private.evaluate_signals) is unchanged by 0205; it reads only these rows, so equal rows at every
-- time give equal signals, episodes, deliveries and escalations. The end-to-end evaluator comparison is Part B (pgTAP 210).
-- Part C: catalogue guards of the touched function (criterion 5).
-- Fixture: seed (synthetic, dated relative to the run day) plus the split take of pgTAP 208 (…a209-…11, team …b209-…01,
-- Testorganisation S). Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

-- CGR-110: hold the SIG1 lock of organisation S (no concurrent evaluator on this fixture).
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000019'));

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
create function pg_temp.calls(p_fn text) returns bigint language sql volatile as $$
  select coalesce((select s.calls from pg_stat_xact_user_functions s
                   where s.schemaname = 'private' and s.funcname = p_fn), 0)
$$;
select set_config('navora.test_now', '2026-11-16 12:00:00+01', true);
create function pg_temp.lead() returns text language sql as $$ select '00000000-0000-4000-a000-0000000009e8' $$;
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a209-0000000000' || n)::uuid $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;
create function pg_temp.st() returns uuid language sql as $$ select '00000000-0000-4000-c209-000000000001'::uuid $$;
create function pg_temp.sp() returns uuid language sql as $$ select '00000000-0000-4000-c209-000000000003'::uuid $$;
create function pg_temp.team() returns uuid language sql as $$ select '00000000-0000-4000-b209-000000000001'::uuid $$;
create function pg_temp.org() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql as $$
  select ('eeee0000-0000-4000-8209-' || lpad(n::text, 12, '0'))::uuid $$;
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
create function pg_temp.id(p_k text) returns uuid language sql as $$ select id from ids where k = p_k $$;


-- Frozen pre-0205 body (1153b34b) -------------------------------------------------------------------------------------
CREATE FUNCTION pg_temp.derived_exceptions_of_old(p_org uuid, p_types text[])
 RETURNS TABLE(exception_key text, exception_type text, since timestamp with time zone, case_id uuid, team_id uuid, entity_type text, entity_id uuid, detail text)
 LANGUAGE sql
 STABLE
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

-- Fixture (synthetic), as the table owner (as pgTAP 184) -------------------------------------------------------------
insert into auth.users (id, aud, role, email)
  values (pg_temp.u('11'), 'authenticated', 'authenticated', 'sigjobcost209-11.fixture@navora.test');
insert into public.institution_stations (id, institution_id, name, sort) values (pg_temp.st(), pg_temp.inst(), 'Station SJC9', 1);
insert into public.institution_shift_types (id, institution_id, code, label, starts_at, block1_ends_at, block2_starts_at,
                                            ends_at, shift_class, sort) values
  (pg_temp.sp(), pg_temp.inst(), 'GJ', 'Geteilt SJC9', '07:00', '11:30', '16:00', '20:00', 'split', 1);
insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total, required_grade,
                                               required_grade_count, example) values
  (pg_temp.inst(), pg_temp.st(), pg_temp.sp(), 1, 'nurse_hf_fh', 1, true);
insert into public.teams (organization_id, id, name, region, status, max_distance_km) values
  (pg_temp.org(), pg_temp.team(), 'SJC9 Team', 'Basel-Landschaft', 'active', 10);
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

-- Comparison: every organisation × every type list; returns the rows in one result but not the other (both ways).
create temp table lists (name text, types text[]);
insert into lists values
  ('all (null)', null),
  ('evaluator', array['visit_overdue', 'visit_stuck', 'visit_uncovered', 'visit_uncovered_hospital', 'visit_interrupted',
                      'no_show_open', 'take_member_dropped']),
  ('visit_overdue', array['visit_overdue']), ('visit_stuck', array['visit_stuck']),
  ('visit_uncovered', array['visit_uncovered']), ('visit_uncovered_hospital', array['visit_uncovered_hospital']),
  ('visit_interrupted', array['visit_interrupted']), ('no_show_open', array['no_show_open']),
  ('take_member_dropped', array['take_member_dropped']);
create function pg_temp.mismatch() returns bigint language sql volatile as $$
  select count(*) from (
    (select o.id, l.name, d.* from public.organizations o cross join lists l
       cross join lateral private.derived_exceptions_of(o.id, l.types) d
     except all
     select o.id, l.name, d.* from public.organizations o cross join lists l
       cross join lateral pg_temp.derived_exceptions_of_old(o.id, l.types) d)
    union all
    (select o.id, l.name, d.* from public.organizations o cross join lists l
       cross join lateral pg_temp.derived_exceptions_of_old(o.id, l.types) d
     except all
     select o.id, l.name, d.* from public.organizations o cross join lists l
       cross join lateral private.derived_exceptions_of(o.id, l.types) d)) x $$;
create function pg_temp.rows_of(p_type text) returns bigint language sql volatile as $$
  select count(*) from public.organizations o, private.derived_exceptions_of(o.id, null) d where d.exception_type = p_type $$;
create function pg_temp.at(p_now text) returns text language sql volatile as $$
  select set_config('navora.test_now', p_now, true) $$;

-- Part A: the clock sequence --------------------------------------------------------------------------------------------
-- Around the run day (seed visits: overdue, uncovered, stuck after their thresholds).
select pg_temp.at(now()::text);
select is(pg_temp.mismatch(), 0::bigint, 'A1 run time: old and new return the same rows for every organisation and type list');
select pg_temp.at((now() + interval '70 minutes')::text);
select is(pg_temp.mismatch(), 0::bigint, 'A2 run time + 70 min (P2 overdue past its P1 escalation): same rows');
select pg_temp.at((now() + interval '5 hours')::text);
select is(pg_temp.mismatch(), 0::bigint, 'A3 run time + 5 h (stuck past threshold and escalation): same rows');
select cmp_ok(pg_temp.rows_of('visit_overdue'), '>', 0::bigint, 'A3 coverage: visit_overdue rows exist');
select pg_temp.at((now() + interval '2 days')::text);
select is(pg_temp.mismatch(), 0::bigint, 'A3b run time + 2 days (the seed visits under way are stuck by then): same rows');
select cmp_ok(pg_temp.rows_of('visit_stuck'), '>', 0::bigint, 'A3b coverage: visit_stuck rows exist');
select pg_temp.at((now() - interval '1 day')::text);
select is(pg_temp.mismatch(), 0::bigint, 'A4 run time − 1 day: same rows');
select cmp_ok(pg_temp.rows_of('visit_uncovered'), '>', 0::bigint, 'A4 coverage: visit_uncovered rows exist');

-- The take day (2026-11-19, split 07:00–11:30 / 16:00–20:00, Europe/Zurich): member passing.
select pg_temp.at('2026-11-19 06:59:00+01');
select is(pg_temp.mismatch(), 0::bigint, 'A5 take day 06:59 (before block 1): same rows');
select pg_temp.at('2026-11-19 07:00:00+01');
select is(pg_temp.mismatch(), 0::bigint, 'A6 take day 07:00 (block 1 start, boundary): same rows');
select pg_temp.at('2026-11-19 12:00:00+01');
select is(pg_temp.mismatch(), 0::bigint, 'A7 take day 12:00 (in the pause): same rows');
select is(pg_temp.rows_of('take_member_dropped'), 0::bigint, 'A7 the member passes: no take_member_dropped row');

-- She stops passing: a second, different grade is recorded for her (evidence is append-only, QUAL1-2), so her grade
-- reads «contradictory» and the step is 1. As the owner; synthetic.
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  values ('00000000-0000-4000-b000-000000000019', pg_temp.u('11'), 'grade', 'fage_efz', 'self_confirmed', true, null);
select pg_temp.at('2026-11-19 06:59:00+01');
select is(pg_temp.mismatch(), 0::bigint, 'A8 dropped, 06:59 (no candidate yet): same rows');
select is(pg_temp.rows_of('take_member_dropped'), 0::bigint, 'A8 before the start no take_member_dropped row');
select pg_temp.at('2026-11-19 07:00:00+01');
select is(pg_temp.mismatch(), 0::bigint, 'A9 dropped, 07:00 (block 1 becomes a candidate): same rows');
select is(pg_temp.rows_of('take_member_dropped'), 1::bigint, 'A9 coverage: block 1 is flagged (take_member_dropped)');
select pg_temp.at('2026-11-19 16:00:00+01');
select is(pg_temp.mismatch(), 0::bigint, 'A10 dropped, 16:00 (block 2 start, boundary): same rows');
select is(pg_temp.rows_of('take_member_dropped'), 2::bigint, 'A10 coverage: both blocks are flagged (key …:2 for block 2)');
select is((select string_agg(d.detail, ',' order by d.exception_key) from private.derived_exceptions_of(
             '00000000-0000-4000-b000-000000000019', array['take_member_dropped']) d), 'step_1,step_1',
          'A10 detail unchanged: the code step_1 (grade), computed for the candidates');
select pg_temp.at('2026-11-20 09:00:00+01');
select is(pg_temp.mismatch(), 0::bigint, 'A11 next day, both blocks planned in the past: same rows');

-- Part C: catalogue guards of the touched function (criterion 5) --------------------------------------------------------
select ok((select prosecdef from pg_proc where oid = 'private.derived_exceptions_of(uuid, text[])'::regprocedure),
          'C1 private.derived_exceptions_of stays security definer');
select is((select proconfig from pg_proc where oid = 'private.derived_exceptions_of(uuid, text[])'::regprocedure),
          array['search_path=""'], 'C2 private.derived_exceptions_of keeps the empty search_path');
select is((select provolatile from pg_proc where oid = 'private.derived_exceptions_of(uuid, text[])'::regprocedure),
          's'::"char", 'C3 private.derived_exceptions_of stays stable (read-only)');
select ok(not has_function_privilege('authenticated', 'private.derived_exceptions_of(uuid, text[])', 'execute')
          and not has_function_privilege('anon', 'private.derived_exceptions_of(uuid, text[])', 'execute')
          and not has_function_privilege('service_role', 'private.derived_exceptions_of(uuid, text[])', 'execute'),
          'C4 no app role may execute private.derived_exceptions_of (revoke unchanged)');
-- FIELD-57014d D2 (b), migration 0227: the step body is private.order_member_step_on; order_member_step delegates to it.
select ok(position('private.access_ended' in (select prosrc from pg_proc where oid = 'private.order_member_step_on(uuid, uuid, uuid, public.member_qualification_evidence[], text, public.member_contract_events[])'::regprocedure)) > 0
          and position('private.order_member_step_on(p_order_id, p_team_id, p_user_id, null, null)' in (select prosrc from pg_proc where oid = 'private.order_member_step(uuid, uuid, uuid)'::regprocedure)) > 0,
          'C5 LEAVE1: the step body (order_member_step_on) still checks private.access_ended; order_member_step delegates to it');
select ok((select prosecdef and proconfig = array['search_path=""'] from pg_proc
           where oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure)
          and position('navora.command'', ''evaluate_signals' in (select prosrc from pg_proc
                         where oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure)) > 0
          and position('pg_try_advisory_xact_lock' in (select prosrc from pg_proc
                         where oid = 'private.evaluate_signals(uuid, boolean)'::regprocedure)) > 0,
          'C6 evaluate_signals unchanged in its guards: security definer, empty search_path, system command, advisory lock');

select * from finish();
rollback;
