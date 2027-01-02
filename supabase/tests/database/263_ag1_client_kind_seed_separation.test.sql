-- AG-1 S4, S5 (contract docs/engineering/contract-drafts/AG-1.md; FE-175 (b); T-1, T-2, T-3, T-5): the synthetic client
-- accounts per kind and the separation of the client role from the home lead and from the organisation.
-- Guards:
--   * seed (S5): one account per kind, each with exactly one member; one person with two accounts; none of the four new
--     users is an organisation member or an institution member (no role mixing, AG-L1);
--   * positive: each reads exactly her own accounts through my_client_accounts(), with its kind;
--   * negative (T-5): a client reads no institution through my_institutions(); a client-only member has no table grant on
--     client_accounts or client_account_members; a client of one account never sees another account in her list;
--   * unchanged: kundebs.test (home lead and client, AG-L1 as recorded) still reads exactly her one account.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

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
  return jsonb_build_object('sqlstate', sqlstate);
end $$;
create function pg_temp.u(n text) returns text language sql as $$ select '00000000-0000-4000-a000-00000000' || n $$;

-- Seed (S5)
select is(
  (select array_agg(a.client_kind order by a.id) from public.client_accounts a
   where a.id in (pg_temp.u('a121')::uuid, pg_temp.u('a122')::uuid, pg_temp.u('a123')::uuid, pg_temp.u('a124')::uuid, pg_temp.u('a125')::uuid)),
  array['household', 'hospital_ward', 'home', 'household', 'home'],
  'S5: the AG-1 accounts exist with one kind each (household, hospital ward, home, household, home)');
select is(
  (select count(*)::int from public.client_accounts a
   where a.id in (pg_temp.u('a121')::uuid, pg_temp.u('a122')::uuid, pg_temp.u('a123')::uuid, pg_temp.u('a124')::uuid, pg_temp.u('a125')::uuid)
     and (select count(*) from public.client_account_members m where m.client_account_id = a.id) <> 1),
  0, 'S5: every AG-1 account has exactly one member');
select is(
  (select count(*)::int from public.client_account_members m where m.user_id = pg_temp.u('a104')::uuid),
  2, 'S5: zweikontenbs.test is the member of two client accounts');
select is(
  (select count(*)::int from public.organization_memberships o
   where o.user_id in (pg_temp.u('a101')::uuid, pg_temp.u('a102')::uuid, pg_temp.u('a103')::uuid, pg_temp.u('a104')::uuid)),
  0, 'T-2: none of the AG-1 clients is an organisation member');
select is(
  (select count(*)::int from public.institution_members i
   where i.user_id in (pg_temp.u('a101')::uuid, pg_temp.u('a102')::uuid, pg_temp.u('a103')::uuid, pg_temp.u('a104')::uuid)),
  0, 'T-2: none of the AG-1 clients is an institution member (the home client is not a home lead)');
select is(
  (select count(*)::int from public.client_accounts a
   where a.id in (pg_temp.u('a121')::uuid, pg_temp.u('a122')::uuid, pg_temp.u('a123')::uuid, pg_temp.u('a124')::uuid, pg_temp.u('a125')::uuid)
     and a.institution_id is not null),
  0, 'T-2: no AG-1 client account is linked to a home tenant');

-- Positive: her own accounts, with their kind
select is(pg_temp.cmd(pg_temp.u('a101'), 'select array_agg(id::text || '':'' || client_kind) from public.my_client_accounts()'),
  to_jsonb(array[pg_temp.u('a121') || ':household']), 'privatbs.test reads exactly her household account');
select is(pg_temp.cmd(pg_temp.u('a102'), 'select array_agg(id::text || '':'' || client_kind) from public.my_client_accounts()'),
  to_jsonb(array[pg_temp.u('a122') || ':hospital_ward']), 'spitalbs.test reads exactly her hospital ward account');
select is(pg_temp.cmd(pg_temp.u('a103'), 'select array_agg(id::text || '':'' || client_kind) from public.my_client_accounts()'),
  to_jsonb(array[pg_temp.u('a123') || ':home']), 'heimkundebs.test reads exactly her home client account');
select is(pg_temp.cmd(pg_temp.u('a104'), 'select array_agg(id::text order by id) from public.my_client_accounts()'),
  to_jsonb(array[pg_temp.u('a124'), pg_temp.u('a125')]), 'T-3: zweikontenbs.test reads her two accounts, and only those');

-- Negative (T-5)
select is(pg_temp.cmd(pg_temp.u('a104'), format('select count(*) from public.my_client_accounts() where id = %L', pg_temp.u('a121'))),
  to_jsonb(0), 'T-5: another client''s account never appears in her list');
select is(pg_temp.cmd(pg_temp.u('a103'), 'select count(*) from public.my_institutions()'),
  to_jsonb(0), 'T-5: the home client who is not a home lead reads no institution');
select is(pg_temp.cmd(pg_temp.u('a101'), 'select count(*) from public.my_institutions()'),
  to_jsonb(0), 'T-5: a household client reads no institution');
select is(pg_temp.cmd(pg_temp.u('a101'), 'select count(*) from public.client_accounts'),
  jsonb_build_object('sqlstate', '42501'), 'a client has no table grant on client_accounts (reads only through her functions)');
select is(pg_temp.cmd(pg_temp.u('a101'), 'select count(*) from public.client_account_members'),
  jsonb_build_object('sqlstate', '42501'), 'a client has no table grant on client_account_members');

-- Unchanged: the recorded AG-L1 account
select is(pg_temp.cmd('00000000-0000-4000-a000-0000000009e8', 'select array_agg(id::text) from public.my_client_accounts()'),
  to_jsonb(array['00000000-0000-4000-a000-0000000003c1']), 'kundebs.test still reads exactly her one account');

select * from finish();
rollback;
