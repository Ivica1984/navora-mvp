-- CONTRACT-END-COVER (AUT-389, PS-291, issue #2626), RED PROBE, do not merge. Placed by `po` 2026-12-15 09:55, not built;
-- the brief is still to be written. This file pins the fault and the neighbours a fix must not change.
--
-- Fault: private.order_member_step_on asks whether the member's access has ended NOW, never whether the shift date lies in
-- her recorded contract; and public.member_contract_events has no bk_c1_recheck_takes trigger.
--   A. She took the shift, then the administrator records a contract end before it: the take stays live, «gedeckt».
--   B. The end is recorded first: she still counts as eligible; her own take raises outside_contract instead of refusing;
--      a colleague can name her, and the order is blocked by a take that can never become a visit.
-- The word «RED» in a description marks an assertion that fails on recovery/main 1cfda693. All others are controls and
-- are green before and after.
-- Not decided here (UNKNOWN, `clinical`, `lca`): a night shift that STARTS on the last contract day. No assertion on it.
-- Users: seed client …9e8; fixture members M1..M6, admin M9, org «Testorganisation S». Clock Mon 2026-11-16 12:00 Zurich.
-- Contract end in all cases: Tue 2026-11-17. Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(27);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
select set_config('navora.test_now', '2026-11-16 12:00:00+01', true);
create function pg_temp.t(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-b240-0000000000' || n)::uuid $$;
create function pg_temp.m(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a240-0000000000' || n)::uuid $$;
create sequence pg_temp.keys;
create function pg_temp.key() returns uuid language sql volatile as $$
  select ('ffff0000-0000-4000-8240-' || lpad(nextval('pg_temp.keys')::text, 12, '0'))::uuid $$;

-- Fixture (synthetic), as the table owner ---------------------------------------------------------------------------
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  ('00000000-0000-4000-a000-000000002400', '00000000-0000-4000-b000-000000000019', 'Haushalt CONTRACT-END (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values
  ('00000000-0000-4000-a000-000000002400', '00000000-0000-4000-a000-0000000009e8');
-- T1: M1, M2, M4, M5 · T2: M3 (the other team that can step in) · T3: only M6 (her contract ends before the shift)
insert into public.teams (organization_id, id, name, region, status, max_distance_km)
  select '00000000-0000-4000-b000-000000000019', pg_temp.t(n), 'CONTRACT-END T' || n, 'Basel-Landschaft', 'active', 10
  from unnest(array['01', '02', '03']) n;
insert into public.team_service_postcodes (team_id, postcode) select pg_temp.t(n), '4102' from unnest(array['01', '02', '03']) n;
insert into auth.users (id, aud, role, email)
  select pg_temp.m(n), 'authenticated', 'authenticated', 'contract-end-' || n || '.fixture@navora.test'
  from unnest(array['01', '02', '03', '04', '05', '06', '09']) n;
insert into public.organization_memberships (organization_id, user_id, role)
  select '00000000-0000-4000-b000-000000000019', pg_temp.m(n), case n when '09' then 'admin' else 'nurse' end
  from unnest(array['01', '02', '03', '04', '05', '06', '09']) n;
insert into public.team_memberships (team_id, user_id, qualification)
  select pg_temp.t(x.t), pg_temp.m(x.m), 'care_assistant'
  from (values ('01', '01'), ('01', '02'), ('02', '03'), ('01', '04'), ('01', '05'), ('03', '06')) x(t, m);
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select '00000000-0000-4000-b000-000000000019', pg_temp.m(n), 'grade', 'fage_efz', 'verified', true, null
  from unnest(array['01', '02', '03', '04', '05', '06']) n;
insert into public.team_admission_settings (organization_id, enabled, updated_by) values
  ('00000000-0000-4000-b000-000000000019', true, pg_temp.m('09'))
  on conflict (organization_id) do update set enabled = true;

create temp table made (k text primary key, r jsonb);
grant all on made to authenticated;
create function pg_temp.order_(k text, d date, s time, e time) returns text language plpgsql as $$
declare res jsonb; kk uuid := pg_temp.key();
begin
  perform pg_temp.act_as('00000000-0000-4000-a000-0000000009e8');
  set local role authenticated;
  res := public.confirm_client_order('00000000-0000-4000-a000-000000002400', d, s, e, '4102', 'fage_efz', array['C1'], array['C1'], null, kk);
  reset role;
  perform pg_temp.as_owner();
  insert into made values (k, res);
  return res ->> 'result';
end;
$$;
create function pg_temp.o(k text) returns uuid language sql as $$ select (r ->> 'order_id')::uuid from made where made.k = $1 $$;
-- `actor` takes the order for `team` and names `member`. An exception is returned as text, so a red run names it.
create function pg_temp.take(k text, team text, member text, actor text) returns text language plpgsql as $$
declare res jsonb; kk uuid := pg_temp.key(); oid_ uuid := pg_temp.o(k); msg text;
begin
  perform pg_temp.act_as(pg_temp.m(actor)::text);
  begin
    set local role authenticated;
    res := public.take_order(oid_, pg_temp.t(team), pg_temp.m(member), kk);
  exception when others then
    get stacked diagnostics msg = message_text;
  end;
  reset role;
  perform pg_temp.as_owner();
  return coalesce('exception ' || msg, res ->> 'result' || coalesce('/' || (res ->> 'reason'), ''));
end;
$$;
create function pg_temp.contract_end(member text, d date) returns text language plpgsql as $$
declare res jsonb; kk uuid := pg_temp.key();
begin
  perform pg_temp.act_as(pg_temp.m('09')::text);
  set local role authenticated;
  res := public.set_member_contract_end(pg_temp.m(member), d, kk);
  reset role;
  perform pg_temp.as_owner();
  return res ->> 'result';
end;
$$;
-- What the client's own read model says, as the client (RLS and LEAVE1-3 apply).
create function pg_temp.cs(k text) returns text language plpgsql as $$
declare res text; oid_ uuid := pg_temp.o(k);
begin
  perform pg_temp.act_as('00000000-0000-4000-a000-0000000009e8');
  set local role authenticated;
  select x.cover_state || coalesce('/' || x.cover_detail, '') into res from public.client_orders() x where x.id = oid_;
  reset role;
  perform pg_temp.as_owner();
  return res;
end;
$$;
create function pg_temp.live(k text) returns text language sql as $$
  select coalesce((select right(t.member_id::text, 2) from public.order_takes t where t.order_id = pg_temp.o(k) and t.released_at is null), 'none') $$;

-- A. Take first, contract end second -----------------------------------------------------------------------------------
select is(pg_temp.order_('lastday', date '2026-11-17', time '08:00', time '12:00'), 'ok', 'fixture: a day shift on Tue 17 Nov, her last contract day');
select is(pg_temp.order_('after', date '2026-11-19', time '22:00', time '07:00'), 'ok', 'fixture: a night shift on Thu 19 Nov');
select is(pg_temp.order_('underway', date '2026-11-20', time '08:00', time '12:00'), 'ok', 'fixture: a day shift on Fri 20 Nov');
select is(pg_temp.take('lastday', '01', '01', '01'), 'ok', 'M1 takes the shift on 17 Nov');
select is(pg_temp.take('after', '01', '01', '01'), 'ok', 'M1 takes the shift on 19 Nov');
select is(pg_temp.take('underway', '01', '02', '02'), 'ok', 'M2 takes the shift on 20 Nov');
select is(pg_temp.cs('after'), 'covered', 'the client reads «gedeckt»');

select is(pg_temp.contract_end('01', date '2026-11-17'), 'ok', 'the administrator records the contract end 17 Nov for M1');
select is(pg_temp.live('after'), 'none', 'RED A1: the take on 19 Nov is released in the same command');
select is((select count(*)::int from public.care_visits v join public.order_takes t on t.id = v.order_take_id
           where t.order_id = pg_temp.o('after') and v.status = 'planned' and v.responsible_user_id = pg_temp.m('01')), 0,
          'RED A2: no planned visit in her name is left after her contract end');
select is(pg_temp.cs('after'), 'no_longer_covered', 'RED A3: the client reads that the offer runs again, three days before the start');
select is(pg_temp.take('after', '02', '03', '03'), 'ok', 'RED A4: another eligible team can take the shift');
select is(pg_temp.live('lastday'), '01', 'control: the shift on her last contract day stays hers');
select is(pg_temp.cs('lastday'), 'covered', 'control: and the client still reads «gedeckt»');

-- A take whose own visit is under way is never released (CGR-244). No command sets this before the day, so the owner does.
update public.care_visits v set status = 'on_the_way' from public.order_takes t
  where t.id = v.order_take_id and t.order_id = pg_temp.o('underway');
select is(pg_temp.contract_end('02', date '2026-11-17'), 'ok', 'the administrator records the contract end 17 Nov for M2');
select is(pg_temp.live('underway'), '02', 'control (CGR-244): a take whose visit is under way is not released');

-- An end that still covers the shift, then moved later, then removed: nothing is released.
select is(pg_temp.order_('kept', date '2026-11-19', time '08:00', time '12:00'), 'ok', 'fixture: a day shift on Thu 19 Nov');
select is(pg_temp.take('kept', '01', '04', '04'), 'ok', 'M4 takes it');
select is(array[pg_temp.contract_end('04', date '2026-11-19'), pg_temp.contract_end('04', date '2026-11-30'), pg_temp.contract_end('04', null)],
          array['ok', 'ok', 'ok'], 'her end is recorded on the day of the shift, moved later, then removed');
select is(pg_temp.live('kept'), '04', 'control: none of the three releases the take');

-- B. Contract end first, offer second ------------------------------------------------------------------------------------
select is(array[pg_temp.contract_end('05', date '2026-11-17'), pg_temp.contract_end('06', date '2026-11-17')], array['ok', 'ok'],
          'the contract end 17 Nov is recorded for M5 (T1) and M6 (the only member of T3)');
select is(pg_temp.order_('later', date '2026-11-21', time '08:00', time '12:00'), 'ok', 'then a day shift on Sat 21 Nov is ordered');
select isnt(private.order_member_step(pg_temp.o('later'), pg_temp.t('01'), pg_temp.m('05')), 4, 'RED B1: M5 does not count as eligible');
select is((select count(*)::int from public.order_offers f where f.order_id = pg_temp.o('later') and f.team_id = pg_temp.t('03')), 0,
          'RED B2: T3, with nobody under contract on that day, gets no offer it cannot fulfil');
select is(pg_temp.take('later', '01', '05', '05'), 'refused/member_not_eligible', 'RED B3: naming herself is refused with a reason, not an exception');
select is(pg_temp.take('later', '01', '05', '04'), 'refused/member_not_eligible', 'RED B4: a colleague cannot name her either');
select is(pg_temp.take('later', '02', '03', '03'), 'ok', 'RED B5: the order is not blocked, T2 can take it');

select * from finish();
rollback;
