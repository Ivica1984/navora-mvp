-- READ-COST-2-F1b (brief docs/agents/briefs/READ-COST-2-F1.md, scope 3, Q2; AUT-437 (b), ADR-290).
-- /field asked the invoice line of every taken shift with a final report by one `my_take_invoice_state(p_visit_id)` call
-- per visit, outside the read bound. This set read answers all of them in one request: the newest `team_invoice_drafts`
-- row per asked visit (by `seq`), with exactly the guards of the per-visit function: `private.take_team_member(team_id)`
-- and `not private.access_ended(auth.uid())` (LEAVE1-3). security definer, search_path '', stable, read only.
-- Input: at most 200 ids (raises 22023 above; the app logs the count once and hides the line, Q2); null or empty gives
-- no rows; an id twice gives its row once; a null element matches nothing.
-- New function only: no existing function body, table, column, RLS policy, grant or row changes (TESTS 6 holds).
-- `public.my_take_invoice_state` stays (not dropped in this package; a later clean-up once nothing calls it).
-- Idempotent: create or replace, revoke, grant. Way back: the app calls the per-visit function again; this one is left
-- unused. Applied to navora-staging only through the CI `staging` job (ADR-190). Fixed rule; no AI.

CREATE OR REPLACE FUNCTION public.my_take_invoice_states(p_visit_ids uuid[])
 RETURNS TABLE(visit_id uuid, state text, refusal_reason text, amount_chf numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
begin
  -- READ-COST-2-F1b (Q2): one /field open asks for the taken visits of one day; 200 is far above that and bounds the plan.
  if coalesce(cardinality(p_visit_ids), 0) > 200 then
    raise exception 'my_take_invoice_states: at most 200 visits per call' using errcode = '22023';
  end if;
  return query
    select distinct on (d.visit_id) d.visit_id, d.state, d.refusal_reason, d.amount_chf
    from public.team_invoice_drafts d
    where d.visit_id = any(p_visit_ids) and private.take_team_member(d.team_id)
      and not private.access_ended((select auth.uid()))  -- LEAVE1-3
    order by d.visit_id, d.seq desc;
end
$function$;

revoke all on function public.my_take_invoice_states(p_visit_ids uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.my_take_invoice_states(p_visit_ids uuid[]) to authenticated;
grant execute on function public.my_take_invoice_states(p_visit_ids uuid[]) to service_role;
