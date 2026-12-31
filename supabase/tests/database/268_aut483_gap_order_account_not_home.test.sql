-- AG-1 S3 / AUT-483 (contract docs/engineering/contract-drafts/AG-1.md §2 S3; red probe #3118, eng review note on #3112,
-- 2026-12-31 12:09; built as proposed under FE-175 (c) for the `po` release, migration 0256).
-- `public.institution_prepare_gap_order` took the first `client_accounts` row with the home's `institution_id` and never
-- checked that this account's `client_kind` is `home`. Nothing else stops a non-home account from being linked (no
-- constraint on `client_accounts.institution_id`). A gap order could then be prepared on a household account; with S3
-- (order kind from client kind) the send would fail later as a raise of `private.order_set_pause`.
-- Guards: the prepare step refuses with a named reason where the account is chosen, `invalid` / `account_not_home`, and
-- writes no gap-order row and no audit row (tests 3–5, red on the probe head 8888d91c, CI db 164035475388); with a home
-- account linked as well, the home account carries the gap order (tests 7–8).
-- Fixture: one synthetic home «Testheim AUT-483» with one station, one early shift (rule 1 person, nobody assigned, so
-- the cell is a gap) and a linked client account of kind `household`. Pinned clock; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
-- Runs p_sql as the authenticated user p_user; returns its single value as jsonb, or the SQLSTATE on an error.
create function pg_temp.cmd(p_user text, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  execute format('select to_jsonb(x) from (%s) s(x)', p_sql) into r;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
exception when others then
  execute 'reset role';
  perform pg_temp.as_owner();
  return jsonb_build_object('sqlstate', sqlstate, 'message', sqlerrm);
end $$;
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a268-0000000000' || n)::uuid $$;

select set_config('navora.test_now', '2026-11-16 12:00:00+01', true);
select pg_temp.as_owner();

-- Fixture (synthetic), as the table owner ---------------------------------------------------------------------------
insert into auth.users (id, aud, role, email) values
  (pg_temp.u('01'), 'authenticated', 'authenticated', 'aut483-lead.fixture@navora.test');
insert into public.institutions (id, display_name, kind, simulation) values
  (pg_temp.u('11'), 'Testheim AUT-483 (synthetisch)', 'home', true);
insert into public.institution_members (institution_id, user_id, role) values (pg_temp.u('11'), pg_temp.u('01'), 'lead');
insert into public.institution_stations (id, institution_id, name, sort) values
  (pg_temp.u('21'), pg_temp.u('11'), 'Station AUT-483', 1);
insert into public.institution_shift_types (id, institution_id, code, label, starts_at, ends_at, sort) values
  (pg_temp.u('31'), pg_temp.u('11'), 'F483', 'Früh AUT-483', '07:00', '15:30', 1);
insert into public.institution_staffing_rules (institution_id, station_id, shift_type_id, required_total, required_grade,
                                               required_grade_count, example) values
  (pg_temp.u('11'), pg_temp.u('21'), pg_temp.u('31'), 1, null, 0, true);
-- The only account linked to the home is a private household (nothing in the schema refuses this link today).
insert into public.client_accounts (id, organization_id, display_name, client_kind, institution_id) values
  (pg_temp.u('41'), '00000000-0000-4000-b000-000000000019', 'Haushalt AUT-483 (synthetisch)', 'household', pg_temp.u('11'));

-- 1–2. Preconditions (green): the cell is a gap (read as the lead, before the step) and the call did not raise -----
select is((select c ->> 'status' from jsonb_array_elements(
             pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_plan(%L, %L, %L)', pg_temp.u('11'),
                         '2026-11-19', '2026-11-19')) -> 'cells') c
           where c ->> 'station_id' = pg_temp.u('21')::text and c ->> 'shift_type_id' = pg_temp.u('31')::text),
          'gap', 'precondition: nobody is assigned, the early shift is a gap');

create temp table r1 as
  select pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_prepare_gap_order(%L, %L, %L, %L)',
                     pg_temp.u('11'), pg_temp.u('21'), pg_temp.u('31'), '2026-11-19')) as r;

select ok((select r ->> 'sqlstate' from r1) is null, 'precondition: the prepare call returns a result, it does not raise');

-- 3–5. Named refusal (red before migration 0256) --------------------------------------------------------------------------------------
select is((select r from r1), '{"result": "invalid", "problems": ["account_not_home"]}'::jsonb,
          'a home whose linked client account is a household gets a named refusal at the prepare step');
select is((select count(*)::int from public.institution_gap_orders where institution_id = pg_temp.u('11')), 0,
          'no gap order is prepared on a household account');
select is((select count(*)::int from public.institution_audit_events a
           where a.institution_id = pg_temp.u('11') and a.command = 'institution_prepare_gap_order'), 0,
          'no prepare audit row is written for a refused step');

-- 6. Seed fact (green): today no other home is linked to a non-home account (the coupling is latent, not live) ------
select is((select count(*)::int from public.client_accounts ca
           where ca.institution_id is not null and ca.client_kind <> 'home' and ca.id <> pg_temp.u('41')), 0,
          'in the seed, every other account linked to a home is a home (AG-1 review note, CONFIRMED here)');

-- 7–8. A home account linked as well carries the gap order ------------------------------------------------------------
insert into public.client_accounts (id, organization_id, display_name, client_kind, institution_id) values
  (pg_temp.u('42'), '00000000-0000-4000-b000-000000000019', 'Testheim AUT-483 (synthetisch, Auftraggeber)', 'home',
   pg_temp.u('11'));
create temp table r2 as
  select pg_temp.cmd(pg_temp.u('01')::text, format('select public.institution_prepare_gap_order(%L, %L, %L, %L)',
                     pg_temp.u('11'), pg_temp.u('21'), pg_temp.u('31'), '2026-11-19')) as r;
select is((select r ->> 'result' from r2), 'ok', 'with a home account linked, the gap order is prepared');
select is((select g.client_account_id from public.institution_gap_orders g where g.institution_id = pg_temp.u('11')),
          pg_temp.u('42'), 'the gap order is prepared on the home account, never on the household account');

select * from finish();
rollback;
