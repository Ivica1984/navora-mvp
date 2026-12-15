-- FIELD-ASSESS-COUNT (po 2026-12-15 15:39, issue #2623, brief docs/agents/briefs/FIELD-ASSESS-COUNT.md, ADR-254).
-- /field shows a nurse one line: how many assessment records wait for her own confirmation, with a link to the first. To
-- get it, the page read public.team_case_assessments(): the assessment data of every case of her teams (navora-staging:
-- 120 cases, about 214 of 588 ms database time per load). This function returns the number and the one id.
--
-- The same records as recordsToConfirm() over team_case_assessments(), proved by pgTAP 242: she is the named assessor; not
-- confirmed; not withheld; not superseded; the case is assigned to a team she belongs to, in an organisation she belongs
-- to; her access has not ended. State and withheld come from the same helpers, so there is one rule for each.
-- The same first record: oldest assessment date, then oldest entry. Only for a full tie the id decides.
--
-- No parameter: the caller comes from auth.uid(), so nobody can ask for another person's count. One row when something
-- waits for her, no row otherwise: after her access ended every read model returns zero rows (LEAVE1-3, pgTAP 074).
-- New function only: no table, policy, existing function or existing grant changes. Idempotent (create or replace).
-- Way back: revert the app commit; the unused function can stay. Fixed rule, no AI. Synthetic data.

create or replace function public.my_assessments_to_confirm()
returns table (open_count integer, first_record_id uuid)
language sql stable security definer set search_path = ''
as $$
  with mine as (
    select r.id, r.assessment_date, r.created_at
    from public.assessment_records r
    join public.cases c on c.id = r.case_id
    where r.assessor_id = (select auth.uid())
      and not (select private.access_ended((select auth.uid())))  -- LEAVE1-3
      and c.assigned_team_id is not null
      and private.is_org_member(c.organization_id) and private.is_team_member(c.assigned_team_id)
      and not exists (select 1 from public.assessment_records s where s.supersedes_id = r.id)
      and not private.assessment_confirmed(r.id)
      and not private.assessment_withheld(r.id)
  )
  select count(*)::integer, (array_agg(m.id order by m.assessment_date, m.created_at, m.id))[1]
  from mine m
  having count(*) > 0;
$$;

comment on function public.my_assessments_to_confirm() is
  'ASM1-C1 / FIELD-ASSESS-COUNT (ADR-254): the number of assessment records that name the caller as assessor and wait for her confirmation, and the id of the oldest; no row when none waits. Her own records only (auth.uid(), no parameter); the same records as team_case_assessments() shows her (pgTAP 242). Never a count for another person.';

revoke all on function public.my_assessments_to_confirm() from public, anon, authenticated, service_role;
grant execute on function public.my_assessments_to_confirm() to authenticated;
