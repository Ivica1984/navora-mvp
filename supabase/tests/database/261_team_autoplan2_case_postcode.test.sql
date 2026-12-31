-- TEAM-AUTOPLAN-2 (migration 0253; founder, live to `eng` 2026-12-31: «PLZ-Feld einbauen»): the case's service postcode
-- is recorded with the other case facts. Only a listed postcode (public.postcodes, places only, P-8) or empty; a listed
-- one also sets the place name (ort); an unlisted one is refused and nothing is written; the intake right stays the gate.
-- Users: operations …904 (org A) · nurse …902 (Testteam Nord, org A, no intake right) · foreign admin …903 (org B).
-- Synthetic data only; rolled back. Expected red on the base (before 0253): the key plz is refused as an unknown field.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.k(n int) returns uuid language sql immutable as $$
  select ('a2610000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
-- One synthetic referral of org A, converted below.
create function pg_temp.update(p_user text, p_case uuid, p_facts jsonb, key int) returns text language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  r := public.update_case_intake(p_case, p_facts, pg_temp.k(key));
  execute 'reset role';
  return r ->> 'result';
exception when others then
  execute 'reset role';
  return sqlstate || ' ' || sqlerrm;
end $$;
create function pg_temp.place(p_case uuid) returns text language sql stable as $$
  select coalesce(plz, '–') || ' ' || coalesce(ort, '–') from public.cases where id = p_case $$;

select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
select is(public.record_partner_request('00000000-0000-4000-b000-000000000011', 'Testspital P', 'Spital', 'Basel-Stadt',
          'Teststadt', 'mittel', null, 'Austritt PLZ 261', 'Synthetischer Bedarf 261', array['Grundpflege'],
          pg_temp.k(1), 'referrer_stated'),
  'ok', 'fixture: operations records a synthetic referral');
create temp table r1 as
  select public.convert_partner_request((select id from public.partner_requests where request_title = 'Austritt PLZ 261'),
           'Test', 'Person PLZ261', true, '{"residence_canton": "BS", "plz": "4052"}'::jsonb, pg_temp.k(2)) as r;
reset role;
create temp table c1 as select (r ->> 'case_id')::uuid as id from r1;
create function pg_temp.c() returns uuid language sql stable as $$ select id from c1 $$;

-- Positive ---------------------------------------------------------------------------------------------------------------
select is((select r ->> 'result' from r1), 'ok', 'opening the case with a listed postcode works');
select is(pg_temp.place(pg_temp.c()), '4052 ' || (select place_name from public.postcodes where postcode = '4052'),
  'the case holds the postcode and its listed place name');
select is(pg_temp.update('00000000-0000-4000-a000-000000000904', pg_temp.c(), '{"plz": "4410"}', 3), 'ok',
  'operations changes the postcode in the case facts');
select is(pg_temp.place(pg_temp.c()), '4410 Liestal', 'the new postcode and its place name are stored');
select is(pg_temp.update('00000000-0000-4000-a000-000000000904', pg_temp.c(), '{"insurer_name": "Testkasse"}', 4), 'ok',
  'a facts update without the key plz ...');
select is(pg_temp.place(pg_temp.c()), '4410 Liestal', '... leaves the postcode as it is');

-- Negative -----------------------------------------------------------------------------------------------------------------
select is(pg_temp.update('00000000-0000-4000-a000-000000000904', pg_temp.c(), '{"plz": "9999", "insurer_name": "Andere"}', 5),
  '22023 postcode_not_in_list', 'an unlisted postcode is refused with its own reason');
select is((select pg_temp.place(pg_temp.c()) || ' / ' || insurer_name from public.cases where id = pg_temp.c()),
  '4410 Liestal / Testkasse', 'nothing of the refused update is written (postcode and the other fact)');
-- (Each command is its own statement: a stable read in the same statement would see the row before the command.)
select is(pg_temp.update('00000000-0000-4000-a000-000000000904', pg_temp.c(), '{"plz": ""}', 6), 'ok',
  'operations empties the postcode ...');
select is(pg_temp.place(pg_temp.c()), '– –', '... which clears postcode and place name');

-- Permission ---------------------------------------------------------------------------------------------------------------
select is(pg_temp.update('00000000-0000-4000-a000-000000000902', pg_temp.c(), '{"plz": "4051"}', 7), 'rejected',
  'a nurse without the intake right cannot set the postcode');
select is(pg_temp.update('00000000-0000-4000-a000-000000000903', pg_temp.c(), '{"plz": "4051"}', 8), 'rejected',
  'an administrator of another organisation cannot set the postcode');
select is(pg_temp.place(pg_temp.c()), '– –', 'after both refusals the case still has no postcode');

select * from finish();
rollback;
