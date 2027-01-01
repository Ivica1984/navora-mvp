-- AG-2 AUT-484 on the resume path (RET1, public.link_returning_referral): Operations resumes a paused case from a new
-- referral through the same /intake form (FactsFields, «Pflegebedarf»), so the resume can change the care need of a
-- case a team already accepted. Review question of the 01:09 run on #3115, executed here (Kernregel 4).
-- Red on the edc8eb8f definition (5 of 12 not ok: R5, R6, R7 and the second R8), green with 0266 (12 ok): the resume branch writes its own `update_case_intake` change_log row but never names
-- care_needs, so neither the D-AG2-2 record (0264) nor the notice to the accepting team (0265) happens.
--   R0 [control] a converted referral opens a team search (no team yet).
--   R1 [control] that case cannot be paused, neither by Operations nor by a nurse: pause_case admits only members of
--      the assigned team (case_for_team_or_ops(…, false)). So the resume branch never meets an open team search, and
--      the copy of 0262 has nothing to follow there (the writer's reading of 22:12, now executed).
--   R2 case 208 (accepted by Testteam Nord …101, today's visit 501): its nurse …902 pauses it.
--   R3 Operations …904 resumes it from a new referral with a changed need: ok, kind resume. R4 [control] the new list.
--   R5 the change_log row of the resume names care_needs as changed, never its text (as 0264).
--   R6 the nurse gets one «care_need_changed» entry (0265), R7 with an empty detail.
--   R8 paused (r8p) and resumed again with the same list: ok, and no second need row.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

create function pg_temp.org_s() returns uuid language sql immutable as $$ select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.client() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-00000000a101'::uuid $$;
create function pg_temp.ops() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e5'::uuid $$;
create function pg_temp.nurse() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-0000000009e6'::uuid $$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2770000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid::text, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
-- Runs p_sql as the authenticated user uid; its single value as jsonb, or the SQLSTATE on an error.
create function pg_temp.cmd(uid uuid, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(uid);
  execute 'set local role authenticated';
  execute format('select to_jsonb(x) from (%s) s(x)', p_sql) into r;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
exception when others then
  execute 'reset role';
  perform pg_temp.as_owner();
  return jsonb_build_object('sqlstate', sqlstate);
end $$;
create function pg_temp.base_facts() returns jsonb language sql stable as $$
  select jsonb_build_object('residence_municipality', 'Basel', 'residence_canton', 'BS', 'insurer_name', 'Testkasse',
    'insurance_type', 'KVG', 'requested_start', (private.now() at time zone 'Europe/Zurich')::date + 1,
    'medical_order_status', 'requested') $$;
create function pg_temp.referral(p_title text, p_key int) returns uuid language plpgsql as $$
begin
  perform pg_temp.cmd(pg_temp.ops(), format(
    'select public.record_partner_request(%L::uuid, ''Spital N'', ''Spital'', ''Basel-Stadt'', null, ''mittel'', null, %L,'
    ' ''Synthetischer Bedarf'', array[''Grundpflege''], %L::uuid, ''referrer_stated'', null)',
    pg_temp.org_s(), p_title, pg_temp.k(p_key)));
  return (select id from public.partner_requests where request_title = p_title);
end $$;
create function pg_temp.convert(p_req uuid, p_last text, p_key int) returns uuid language plpgsql as $$
begin
  perform pg_temp.cmd(pg_temp.ops(), format(
    'select public.convert_partner_request(%L::uuid, ''Synth'', %L, true, %L::jsonb, %L::uuid)',
    p_req, p_last, pg_temp.base_facts(), pg_temp.k(p_key)));
  return (select id from public.cases where last_name = p_last);
end $$;
-- update_case_intake as uid; its result code. Every case here is ready for matching, so a changed need carries a
-- reason since 0264 (D-AG2-2 reason half, pgTAP 275); a call that changes no need sends none.
create function pg_temp.intake(uid uuid, p_case uuid, p_facts jsonb, p_key int, p_reason text default null) returns text
language sql as $$
  select pg_temp.cmd(uid, format('select public.update_case_intake(%L::uuid, %L::jsonb, %L::uuid, %L)',
                                 p_case, p_facts, pg_temp.k(p_key), p_reason)) ->> 'result' $$;
-- What the nurse of Testteam Basel reads on her offer for the case, through team_offers() under RLS.
create function pg_temp.offer(p_case uuid) returns jsonb language plpgsql as $$
begin
  return pg_temp.cmd(pg_temp.nurse(), format(
    'select jsonb_build_object(''services'', o.required_services, ''source'', o.required_services_source,'
    ' ''changed'', o.required_services_changed_at is not null)'
    ' from public.team_offers() o where o.matching_request_id = %L::uuid',
    (select m.id from public.matching_requests m where m.case_id = p_case)));
end $$;
create function pg_temp.req(p_case uuid) returns public.matching_requests language sql stable as $$
  select m from public.matching_requests m where m.case_id = p_case $$;

create function pg_temp.pause(uid uuid, p_case uuid, p_key int) returns text language sql as $$
  select pg_temp.cmd(uid, format('select public.pause_case(%L::uuid, ''client_absence'', null, null, %L::uuid)',
                                 p_case, pg_temp.k(p_key))) #>> '{}' $$;
create function pg_temp.resume(p_title text, p_case uuid, p_facts jsonb, p_key int) returns jsonb language plpgsql as $$
begin
  perform pg_temp.cmd(pg_temp.ops208(), format(
    'select public.record_partner_request(''00000000-0000-4000-b000-000000000011''::uuid, ''Spital N'', ''Spital'','
    ' ''Basel-Stadt'', null, ''mittel'', null, %L, ''Synthetischer Bedarf'', array[''Grundpflege''], %L::uuid,'
    ' ''referrer_stated'', null)', p_title, pg_temp.k(p_key)));
  return pg_temp.cmd(pg_temp.ops208(), format(
    'select public.link_returning_referral(%L::uuid, %L::uuid, ''Synthetisch: Rückkehr nach Hause'', null, null, true,'
    ' %L::jsonb, %L::uuid)',
    (select id from public.partner_requests where request_title = p_title), p_case, p_facts, pg_temp.k(p_key + 1)));
end $$;
create function pg_temp.c208() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-000000000208'::uuid $$;
create function pg_temp.ops208() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-000000000904'::uuid $$;
create function pg_temp.nurse208() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-000000000902'::uuid $$;
create function pg_temp.need_rows(p_case uuid) returns setof public.change_log language sql stable as $$
  select * from public.change_log l where l.entity_table = 'cases' and l.entity_id = p_case::text and l.changes ? 'care_needs' $$;
grant execute on all functions in schema pg_temp to authenticated;

-- R0, R1 --------------------------------------------------------------------------------------------------------------------
create temp table a as select pg_temp.convert(pg_temp.referral('AG2 Resume open', 1), 'AG2resumeOpen', 2) as case_id;
select is((select (pg_temp.req(case_id)).status from a), 'open', 'R0 [control]: the converted case has an open team search');
select is(pg_temp.pause(pg_temp.ops(), (select case_id from a), 3), 'rejected',
  'R1 [control]: Operations cannot pause a case without a team');
select is(pg_temp.pause(pg_temp.nurse(), (select case_id from a), 4), 'rejected',
  'R1 [control]: a nurse cannot pause a case whose team search is open');

-- R2 ------------------------------------------------------------------------------------------------------------------------
update public.cases set ready_for_matching_at = now() - interval '1 day' where id = pg_temp.c208();
select is(pg_temp.pause(pg_temp.nurse208(), pg_temp.c208(), 5), 'ok', 'R2: the nurse of the accepting team pauses case 208');

-- R3, R4 --------------------------------------------------------------------------------------------------------------------
select is((select r ->> 'result' || '/' || coalesce(r ->> 'kind', '')
             from pg_temp.resume('AG2 Resume 208', pg_temp.c208(), '{"care_needs": ["Grundpflege", "Wundversorgung"]}', 6) r),
  'ok/resume', 'R3: Operations resumes case 208 from a new referral with a changed need');
select is((select care_needs from public.cases where id = pg_temp.c208()), array['Grundpflege', 'Wundversorgung'],
  'R4 [control]: the case holds the new list');

-- R5 ------------------------------------------------------------------------------------------------------------------------
select is((select count(*)::int from pg_temp.need_rows(pg_temp.c208())), 1,
  'R5: the resume writes one change_log row naming care_needs');
select is((select l.changes -> 'care_needs' from pg_temp.need_rows(pg_temp.c208()) l), '{"changed": true}'::jsonb,
  'R5: that row names the need as changed, never its text');

-- R6, R7 --------------------------------------------------------------------------------------------------------------------
create temp table r6 as select e.entry_id, e.detail
  from private.handover_entries('00000000-0000-4000-a000-000000000501', pg_temp.nurse208()) e where e.kind = 'care_need_changed';
select is((select count(*)::int from r6), 1, 'R6: the nurse of the accepting team gets one «care_need_changed» entry');
select is((select detail from r6), '{}'::jsonb, 'R7: the entry holds no need text, no reason and no list');

-- R8 ------------------------------------------------------------------------------------------------------------------------
create temp table r8p as select pg_temp.pause(pg_temp.nurse208(), pg_temp.c208(), 8) as r;
select is((select r ->> 'kind' from pg_temp.resume('AG2 Resume 208 again', pg_temp.c208(),
  '{"care_needs": ["Grundpflege", "Wundversorgung"]}', 9) r), 'resume', 'R8: paused and resumed again with the same list');
select is((select count(*)::int from pg_temp.need_rows(pg_temp.c208())), 1, 'R8: the same list again writes no second need row');

select * from finish();
rollback;
