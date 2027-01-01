-- AG-2 `no_intake` (contract docs/engineering/contract-drafts/AG-2.md §8, last row; FE-175 (d)): a client-sent care request
-- is refused with the named reason `no_intake` when the account's organisation has nobody who can take it at intake
-- (role admin or operations, access not ended, LEAVE1); it is never written as an intake row nobody reads.
-- Guards:
--   * control: with the organisation's operations member active, the household request is `ok`;
--   * negative: her access ended (LEAVE1 event) → `rejected` / `no_intake`, for the household and the hospital ward;
--     nothing is written (no intake row, no link row);
--   * negative: her role is no intake role (nurse) → `no_intake`;
--   * positive: an admin counts as an intake role holder → `ok`;
--   * order of refusals: a request for another person stays `representation_open` (AG-Q2 first), a wrong kind stays
--     `kind_not_allowed`, so `no_intake` never says more than the older refusal did.
-- Synthetic data only (seed accounts a121 household, a122 hospital ward of organisation S; operations opsbs a9e5); rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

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
exception when others then
  execute 'reset role';
  perform pg_temp.as_owner();
  return jsonb_build_object('sqlstate', sqlstate);
end $$;
create function pg_temp.u(n text) returns text language sql as $$ select '00000000-0000-4000-a000-00000000' || n $$;
create function pg_temp.k(n text) returns text language sql as $$ select '00000000-0000-4000-c270-0000000000' || n $$;
create function pg_temp.req(p_acct text, p_kind text, p_self text, p_key text) returns text language sql as $$
  select format('select public.request_care_at_home(%L::uuid, %L, %s, ''4051'', ''mittel'', ''2027-01-11''::date, %L::uuid)',
                p_acct, p_kind, p_self, pg_temp.k(p_key))
$$;
create function pg_temp.rows() returns int language sql as $$
  select (select count(*)::int from public.client_care_requests)
       + (select count(*)::int from public.partner_requests where urgency_source = 'referrer_stated'
                                                             and request_title like '%(Privatperson, selbst)%')
       + (select count(*)::int from public.partner_requests where request_title = 'Austritt nach Hause gemeldet (Spital)')
$$;

select set_config('navora.test_now', '2027-01-04 08:00:00+01', true);

-- Precondition of the fixture: opsbs is the only intake role holder of organisation S.
select is((select count(*)::int from public.organization_memberships m
            where m.organization_id = (select organization_id from public.client_accounts where id = pg_temp.u('a121')::uuid)
              and m.role in ('admin', 'operations')),
          1, 'fixture: organisation S has exactly one intake role holder (opsbs, operations)');

-- Control: with her active, the household request is ok.
savepoint s0;
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'true', '01')) ->> 'result',
          'ok', 'control: with an active operations member the household request is ok');
rollback to savepoint s0;

-- Negative: her access ended (LEAVE1).
savepoint s1;
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
select organization_id, user_id, 'ended', 'access_withdrawn', pg_temp.u('a101')::uuid
  from public.organization_memberships where user_id = pg_temp.u('09e5')::uuid;
select ok(private.access_ended(pg_temp.u('09e5')::uuid), 'fixture: opsbs access ended');
select is(pg_temp.rows(), 0, 'fixture: no client-sent request before the refusals');
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'true', '02')),
          jsonb_build_object('result', 'rejected', 'reason', 'no_intake'),
          'household: no intake role holder with access → rejected, no_intake');
select is(pg_temp.cmd(pg_temp.u('a102'), pg_temp.req(pg_temp.u('a122'), 'hospital_discharge', 'null', '03')),
          jsonb_build_object('result', 'rejected', 'reason', 'no_intake'),
          'hospital ward: no intake role holder with access → rejected, no_intake');
select is(pg_temp.rows(), 0, 'nothing written: no intake row and no link row');
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'false', '04')),
          jsonb_build_object('result', 'rejected', 'reason', 'representation_open'),
          'a request for another person stays representation_open (AG-Q2 before no_intake)');
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'hospital_discharge', 'null', '05')),
          jsonb_build_object('result', 'rejected', 'reason', 'kind_not_allowed'),
          'a wrong kind stays kind_not_allowed');
rollback to savepoint s1;

-- Negative: her role is no intake role.
savepoint s2;
update public.organization_memberships set role = 'nurse' where user_id = pg_temp.u('09e5')::uuid;
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'true', '06')),
          jsonb_build_object('result', 'rejected', 'reason', 'no_intake'),
          'only a nurse in the organisation → rejected, no_intake');
rollback to savepoint s2;

-- Positive: an admin counts.
savepoint s3;
update public.organization_memberships set role = 'admin' where user_id = pg_temp.u('09e5')::uuid;
select is(pg_temp.cmd(pg_temp.u('a101'), pg_temp.req(pg_temp.u('a121'), 'self', 'true', '07')) ->> 'result',
          'ok', 'an admin is an intake role holder → ok');
select is(pg_temp.rows(), 2, 'the accepted request wrote one intake row and one link row');
rollback to savepoint s3;

select * from finish();
rollback;
