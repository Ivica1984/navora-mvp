-- AG-2 AUT-484, the notice to a team that already accepted (migration 0265; contract docs/engineering/contract-drafts/AG-2.md
-- §8, PROPOSED for the `po` release, place for `uxa`). Red on 23f1cb98 (5 not ok: the N0 index, N2, N3, N4, N6;
-- no entry kind `care_need_changed`), green with 0265 (13 ok). A changed care need of a case that went to matching (the D-AG2-2 change_log row of
-- update_case_intake) is listed in the accepting team's «Seit deinem letzten Einsatz»: who and when, never the need text
-- and never the reason.
--   N0 kept guards: security definer, empty search_path, no execute for any app role; the partial index exists.
--   N1 [control] before the change: no entry of the new kind.
--   N2 after the change (Operations, with a reason): one entry for the nurse of the accepting team, id «clog:<id>».
--   N3 its detail is empty: no need text, no reason, no old or new list.
--   N4 the nurse reads it through public.field_since_last (her own call, RLS path).
--   N5 the same list again (no reason): still one entry.
--   N6 an insurer-only change with a reason writes a change_log row without care_needs: still one entry.
--   N7 the case assigned to another team: no entry for the nurse of the first team (case_ok, as medical_order).
-- Synthetic data, rolled back. Case ...208 (Testteam Nord ...101), nurse ...902, operations ...904.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
create function pg_temp.c208() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-000000000208'::uuid $$;
create function pg_temp.nurse() returns uuid language sql immutable as $$ select '00000000-0000-4000-a000-000000000902'::uuid $$;
-- update_case_intake as Operations; the jsonb result, or the SQLSTATE.
create function pg_temp.intake(p_facts jsonb, p_reason text default null) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as('00000000-0000-4000-a000-000000000904');
  execute 'set local role authenticated';
  r := public.update_case_intake(pg_temp.c208(), p_facts, gen_random_uuid(), p_reason);
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
exception when others then
  execute 'reset role';
  perform pg_temp.as_owner();
  return jsonb_build_object('sqlstate', sqlstate);
end $$;
-- The nurse's card of today's planned visit 501 of case 208.
create function pg_temp.need_entries() returns table (entry_id text, detail jsonb) language sql stable as $$
  select e.entry_id, e.detail from private.handover_entries('00000000-0000-4000-a000-000000000501', pg_temp.nurse()) e
  where e.kind = 'care_need_changed' $$;
grant execute on all functions in schema pg_temp to authenticated;

-- N0 ------------------------------------------------------------------------------------------------------------------------
select ok((select p.prosecdef and p.proconfig @> array['search_path=""'] from pg_proc p
            where p.oid = 'private.handover_entries(uuid,uuid)'::regprocedure),
  'N0: handover_entries keeps security definer and an empty search_path');
select ok(not has_function_privilege('authenticated', 'private.handover_entries(uuid,uuid)', 'execute')
          and not has_function_privilege('anon', 'private.handover_entries(uuid,uuid)', 'execute')
          and not has_function_privilege('service_role', 'private.handover_entries(uuid,uuid)', 'execute'),
  'N0: no app role may execute handover_entries');
select ok(exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'change_log_case_need_idx'),
  'N0: the partial index of need rows exists');

-- The case went to matching (as every case a team accepts; the seed shortcut skips it).
update public.cases set ready_for_matching_at = now() - interval '1 day' where id = pg_temp.c208();

-- N1 ------------------------------------------------------------------------------------------------------------------------
select is((select count(*)::int from pg_temp.need_entries()), 0, 'N1 [control]: no need entry before the change');

-- N2 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake('{"care_needs": ["Grundpflege", "Wundversorgung"]}', 'Synthetisch: neue Wunde') ->> 'result', 'ok',
  'N2: Operations changes the need of the accepted case with a reason');
select is((select array_agg(entry_id) from pg_temp.need_entries()),
          (select array_agg('clog:' || l.id) from public.change_log l
            where l.entity_table = 'cases' and l.entity_id = pg_temp.c208()::text and l.changes ? 'care_needs'),
  'N2: one entry «care_need_changed» for the nurse of the accepting team, id from the change_log row');

-- N3 ------------------------------------------------------------------------------------------------------------------------
select is((select detail from pg_temp.need_entries()), '{}'::jsonb,
  'N3: the entry holds no need text, no reason and no list');

-- N4 ------------------------------------------------------------------------------------------------------------------------
select pg_temp.act_as(pg_temp.nurse()::text);
set local role authenticated;
create temp table n4 as
  select s.kind, s.detail from public.field_since_last((now() at time zone 'Europe/Zurich')::date) s
  where s.visit_id = '00000000-0000-4000-a000-000000000501' and s.kind = 'care_need_changed';
reset role;
select pg_temp.as_owner();
select is((select count(*)::int from n4), 1, 'N4: the nurse reads the entry through field_since_last');

-- N5 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake('{"care_needs": ["Grundpflege", "Wundversorgung"]}') ->> 'result', 'ok',
  'N5: the same list again needs no reason');

-- N6 ------------------------------------------------------------------------------------------------------------------------
select is(pg_temp.intake('{"insurer_name": "Synthetische Kasse N"}', 'Synthetisch: Kasse gewechselt') ->> 'result', 'ok',
  'N6: an insurer-only change with a reason is accepted');
select is((select count(*)::int from public.change_log l where l.entity_table = 'cases' and l.entity_id = pg_temp.c208()::text),
  2, 'N6: two change_log rows now, the need row and the insurer row');
select is((select count(*)::int from pg_temp.need_entries()), 1,
  'N5/N6: the same list again and an insurer-only change add no need entry');

-- N7 ------------------------------------------------------------------------------------------------------------------------
update public.cases set assigned_team_id = '00000000-0000-4000-a000-000000000102' where id = pg_temp.c208();
select is((select count(*)::int from pg_temp.need_entries()), 0,
  'N7: with the case assigned to another team, the first team''s nurse gets no need entry');

select * from finish();
rollback;
