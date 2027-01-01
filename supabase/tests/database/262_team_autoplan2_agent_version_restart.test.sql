-- TEAM-AUTOPLAN-2 agent version bump (migration 0251 (5); FE-177 (c), `po` 2026-12-31 04:39 on #3104; `aia` AUT-477;
-- AIG1-8 / CR-143 unchanged). Proves the Phase-A restart step (B) on the situation navora-staging will be in after the
-- `staging` job applies 0251: Testorganisation S had `plan3_day_proposal` switched on at version 1.
--   * the definition is at version 2; a switch-on at version 1 is stopped with `version_changed` by the next check
--     (here: a coordinator reading agent_health, which runs the check first); the agent then refuses to propose;
--   * agent_health gives a coordinator the stop reason and the existing written thresholds (AIG1-16 (2)), which is
--     what the step reads; it switches on only on `stopped` + `version_changed`;
--   * the switch-on is the existing audited command `set_agent_state`, by an administrator only (never a nurse, never
--     operations), with the same thresholds; it records version 2 and the administrator; the stop row stays;
--   * repeating the step is harmless: a second call is `unchanged`, the same key `duplicate`.
-- Users: opsbs.test …9e5 (operations, org S) · pflegebs.test …9e6 (nurse, org S) · mitarbeit.test …a02 (no membership in
-- the seed; made administrator of org S inside this transaction only, as the e2e fixture does for org W).
-- Synthetic data only; rolled back. Expected red on the base (before 0251 (5)): the definition is still at version 1.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2620000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.org() returns uuid language sql immutable as $$
  select '00000000-0000-4000-b000-000000000019'::uuid $$;
create function pg_temp.set_on(p_user text, key int) returns text language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  r := public.set_agent_state(pg_temp.org(), 'plan3_day_proposal', true, 50, 10, 30, pg_temp.k(key));
  execute 'reset role';
  return r ->> 'result';
exception when others then
  execute 'reset role';
  return sqlstate || ' ' || sqlerrm;
end $$;
-- The coordinator's health line of the day proposal (runs the stop check first, as on the Operations page).
create function pg_temp.health(p_user text)
returns table (state text, stop_reason text, stop_share numeric, stop_min_proposals integer, stop_window_days integer)
language plpgsql as $$
begin
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  return query select h.state, h.stop_reason, h.stop_share, h.stop_min_proposals, h.stop_window_days
               from public.agent_health(pg_temp.org()) h where h.agent_key = 'plan3_day_proposal';
  execute 'reset role';
end $$;
create function pg_temp.setting() returns public.ai_agent_settings language sql stable as $$
  select * from public.ai_agent_settings where organization_id = pg_temp.org() and agent_key = 'plan3_day_proposal' $$;

-- The version ------------------------------------------------------------------------------------------------------------
select is((select version from public.ai_agent_definitions where key = 'plan3_day_proposal'), '2',
  'the day proposal is at version 2 (the distance can name a different colleague)');

-- Fixture: org S as navora-staging holds it before the restart: switched on at version 1 (seed values, test thresholds).
update public.ai_agent_settings set on_version = '1', state = 'on', last_stop_id = null
 where organization_id = pg_temp.org() and agent_key = 'plan3_day_proposal';
select is((pg_temp.setting()).on_version, '1', 'fixture: org S was switched on at version 1');

-- The stop ----------------------------------------------------------------------------------------------------------------
create temp table h1 as select * from pg_temp.health('00000000-0000-4000-a000-0000000009e5');
reset role;
select is((select state || ' / ' || stop_reason from h1), 'stopped / version_changed',
  'the next check stops the agent with reason version_changed (coordinator health line)');
select is((select stop_share::text || ' / ' || stop_min_proposals || ' / ' || stop_window_days from h1), '50.00 / 10 / 30',
  'the health line gives the existing written thresholds the restart keeps');
select is((select count(*)::int from public.ai_agent_stops where organization_id = pg_temp.org()
            and agent_key = 'plan3_day_proposal' and reason = 'version_changed'), 1, 'one stop row is recorded');
select is(private.aig1_check(pg_temp.org(), 'plan3_day_proposal'), 'stopped', 'while stopped the check says stopped');

-- Permission: never a nurse, never operations -----------------------------------------------------------------------------
select is(pg_temp.set_on('00000000-0000-4000-a000-0000000009e6', 1), 'rejected', 'a nurse cannot switch it on again');
select is(pg_temp.set_on('00000000-0000-4000-a000-0000000009e5', 2), 'rejected', 'operations cannot switch it on again');
select is((pg_temp.setting()).state, 'stopped', 'after both refusals the agent is still stopped');

-- The restart by an administrator, with the same thresholds ---------------------------------------------------------------
insert into public.organization_memberships (organization_id, user_id, role)
values (pg_temp.org(), '00000000-0000-4000-a000-000000000a02', 'admin') on conflict do nothing;
select is(pg_temp.set_on('00000000-0000-4000-a000-000000000a02', 3), 'ok', 'the administrator switches it on again');
select ok((select state = 'on' and on_version = '2' and switched_on_by = '00000000-0000-4000-a000-000000000a02'
                  and last_stop_id is null from pg_temp.setting() s),
  'on again, at version 2, the administrator named as the one who switched it on');
select is((select stop_share::text || ' / ' || stop_min_proposals || ' / ' || stop_window_days from pg_temp.setting() s),
  '50.00 / 10 / 30', 'the thresholds are the existing ones');
select ok(exists (select 1 from public.audit_events a
                  where a.table_name = 'ai_agent_settings' and a.entity_id = (pg_temp.setting()).id
                    and a.command = 'set_agent_state' and a.idempotency_key = pg_temp.k(3)
                    and a.actor_id = '00000000-0000-4000-a000-000000000a02'),
  'the switch-on is audited with the administrator and its command key');
select is((select count(*)::int from public.ai_agent_stops where organization_id = pg_temp.org()
            and agent_key = 'plan3_day_proposal' and reason = 'version_changed'), 1, 'the stop row stays (append-only)');
select is(private.aig1_check(pg_temp.org(), 'plan3_day_proposal'), 'on', 'the next check leaves it on');

-- Repeating the step is harmless ------------------------------------------------------------------------------------------
select is(pg_temp.set_on('00000000-0000-4000-a000-000000000a02', 4), 'unchanged', 'a second switch-on changes nothing');
select is(pg_temp.set_on('00000000-0000-4000-a000-000000000a02', 3), 'duplicate', 'the same command key is a duplicate');

select * from finish();
rollback;
