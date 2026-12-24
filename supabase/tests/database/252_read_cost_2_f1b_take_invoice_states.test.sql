-- READ-COST-2-F1b (brief READ-COST-2-F1.md, scope 3, Q2; AUT-437 (b), ADR-290; migration 0244): the set read
-- public.my_take_invoice_states(uuid[]) gives, per asked visit, the same newest row as public.my_take_invoice_state, with the
-- same guards (take_team_member, LEAVE1-3 access_ended), and refuses more than 200 ids with 22023.
--   A positive (same rows as the per-visit function) · B negative (other team, access ended, no uid, cap, null, empty,
--   doubles) · C permission (anon refused). The catalogue guards (security definer, search_path, grants, both guard calls)
--   are in the generated pgTAP 157.
-- Seed teams: T1 = team …0101 (org …0011, members …0902, …0906), T2 = team …0161 (org …0013, member …0960).
-- The invoice rows are written as the owner past foreign keys and triggers (session_replication_role = replica), only for
-- the fixture: the function reads team_id, visit_id, seq and the state columns of the row itself. Synthetic; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

create function pg_temp.v(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a252-0000000000' || n)::uuid $$;
create function pg_temp.u(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a000-000000000' || n)::uuid $$;
-- An empty uid means: authenticated, but no `sub` claim at all (auth.uid() is null).
create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', case when uid = '' then json_build_object('role', 'authenticated')
                                               else json_build_object('sub', uid, 'role', 'authenticated') end::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
-- The rows of the set read for a user, as «visit:state:reason:amount», sorted; or the SQLSTATE.
create function pg_temp.states(p_user text, p_ids uuid[]) returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  select coalesce(string_agg(right(s.visit_id::text, 2) || ':' || s.state || ':' || coalesce(s.refusal_reason, '-') || ':'
                             || coalesce(s.amount_chf::text, '-'), ',' order by s.visit_id), '')
    into r from public.my_take_invoice_states(p_ids) s;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
exception when others then
  execute 'reset role';
  perform pg_temp.as_owner();
  return 'sqlstate ' || sqlstate;
end $$;
-- The per-visit function called once per id, in the same form.
create function pg_temp.state_each(p_user text, p_ids uuid[]) returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  select coalesce(string_agg(right(i::text, 2) || ':' || s.state || ':' || coalesce(s.refusal_reason, '-') || ':'
                             || coalesce(s.amount_chf::text, '-'), ',' order by i), '')
    into r from unnest(p_ids) i cross join lateral public.my_take_invoice_state(i) s;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
end $$;

-- Fixture: v1 (T1) refused first, then a newer draft; v2 (T1) one refused row; v3 (T2) one draft.
set local session_replication_role = replica;
insert into public.team_invoice_drafts (organization_id, team_id, order_id, take_id, visit_id, report_id, report_version,
                                        report_snapshot_hash, state, refusal_reason, recorded_minutes, price_per_hour, amount_chf)
values
  ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000101', gen_random_uuid(), gen_random_uuid(),
   pg_temp.v('01'), gen_random_uuid(), 1, 'h', 'refused', 'no_price', null, null, null),
  ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000101', gen_random_uuid(), gen_random_uuid(),
   pg_temp.v('01'), gen_random_uuid(), 2, 'h', 'draft', null, 60, 84.50, 84.50),
  ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000101', gen_random_uuid(), gen_random_uuid(),
   pg_temp.v('02'), gen_random_uuid(), 1, 'h', 'refused', 'not_signed', null, null, null),
  ('00000000-0000-4000-b000-000000000013', '00000000-0000-4000-a000-000000000161', gen_random_uuid(), gen_random_uuid(),
   pg_temp.v('03'), gen_random_uuid(), 1, 'h', 'draft', null, 30, 80.00, 40.00);
set local session_replication_role = origin;

-- A. Positive -----------------------------------------------------------------------------------------------------------
select is(pg_temp.states(pg_temp.u('902')::text, array[pg_temp.v('01'), pg_temp.v('02'), pg_temp.v('03')]),
  '01:draft:-:84.50,02:refused:not_signed:-',
  'A1: a T1 member gets the newest row of each T1 visit (v1 the newer draft, v2 refused), nothing of T2');
select is(pg_temp.states(pg_temp.u('902')::text, array[pg_temp.v('01'), pg_temp.v('02')]),
  pg_temp.state_each(pg_temp.u('902')::text, array[pg_temp.v('01'), pg_temp.v('02')]),
  'A2: the set read gives exactly the rows of my_take_invoice_state called once per visit');
select is(pg_temp.states(pg_temp.u('960')::text, array[pg_temp.v('01'), pg_temp.v('02'), pg_temp.v('03')]),
  '03:draft:-:40.00', 'A3: a T2 member gets the T2 visit only');
select is(pg_temp.states(pg_temp.u('960')::text, array[pg_temp.v('01'), pg_temp.v('02'), pg_temp.v('03')]),
  pg_temp.state_each(pg_temp.u('960')::text, array[pg_temp.v('01'), pg_temp.v('02'), pg_temp.v('03')]),
  'A4: for the T2 member too, the same rows as the per-visit function');

-- B. Negative -----------------------------------------------------------------------------------------------------------
select is(pg_temp.states(pg_temp.u('902')::text, array[pg_temp.v('03')]), '', 'B1: a visit of another team gives no row');
select is(pg_temp.states(pg_temp.u('902')::text, array[pg_temp.v('01'), pg_temp.v('01'), pg_temp.v('01')]),
  '01:draft:-:84.50', 'B2: an id asked three times gives its row once');
select is(pg_temp.states(pg_temp.u('902')::text, array[pg_temp.v('01'), null]), '01:draft:-:84.50',
  'B3: a null element matches nothing and does not break the read');
select is(pg_temp.states(pg_temp.u('902')::text, null), '', 'B4: null gives no rows');
select is(pg_temp.states(pg_temp.u('902')::text, array[]::uuid[]), '', 'B5: an empty list gives no rows');
select is(pg_temp.states(pg_temp.u('902')::text, array_fill(pg_temp.v('01'), array[201])), 'sqlstate 22023',
  'B6 (Q2): 201 ids are refused with 22023');
select is(pg_temp.states(pg_temp.u('902')::text, array_fill(pg_temp.v('01'), array[200])), '01:draft:-:84.50',
  'B7 (Q2): 200 ids are read');
select is(pg_temp.states('', array[pg_temp.v('01'), pg_temp.v('02')]), '', 'B8: authenticated without a user id gives no row');
select is(pg_temp.states(pg_temp.u('999')::text, array[pg_temp.v('01'), pg_temp.v('02'), pg_temp.v('03')]), '',
  'B9: a user who is in no team gives no row');

-- LEAVE1-3: once her access ended, the set read gives her nothing, as the per-visit function does.
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values ('00000000-0000-4000-b000-000000000011', pg_temp.u('902'), 'ended', 'employment_ended', pg_temp.u('906'));
select ok(private.access_ended(pg_temp.u('902')), 'B10 precondition: the access of …0902 ended');
select is(pg_temp.states(pg_temp.u('902')::text, array[pg_temp.v('01'), pg_temp.v('02')]), '',
  'B10 (LEAVE1-3): a caller whose access ended gets no row');
select is(pg_temp.state_each(pg_temp.u('902')::text, array[pg_temp.v('01'), pg_temp.v('02')]), '',
  'B11: the per-visit function agrees (no row)');

-- C. Permission ---------------------------------------------------------------------------------------------------------
select throws_ok(format($$ set local role anon; select * from public.my_take_invoice_states(array[%L]::uuid[]) $$, pg_temp.v('01')),
  '42501', null, 'C1: anon may not execute the set read');

select * from finish();
rollback;
