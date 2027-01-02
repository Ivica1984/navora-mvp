-- CONTRACT-END-COVER (AUT-389, AUT-390, PS-291; issue #2626, brief CONTRACT-END-COVER.md, ADR-255, migration 0232).
-- Sections A and B are the red probe #2634 (9 of 27 red on recovery/main 1cfda693, marked «was RED»); its helper now
-- confirms the affected shifts, as the administrator does. C to H were written with the package.
--   A take first, end second · B end first · C confirmation · D who reads the reason · E split shift · F order of
--   refusals · I one contract read per member and call · G takes from before the rule · H restored access, command answers ·
--   J two organisations.
-- Not decided here (UNKNOWN, `clinical`, `lca`): a night shift that STARTS on the last contract day. No assertion on it.
-- Users: seed client …9e8; fixture members M1..M8, admin M9, org «Testorganisation S». Clock Mon 2026-11-16 12:00 Zurich.
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(94);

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
  from unnest(array['01', '02', '03', '04', '05', '06', '07', '08', '09']) n;
insert into public.organization_memberships (organization_id, user_id, role)
  select '00000000-0000-4000-b000-000000000019', pg_temp.m(n), case n when '09' then 'admin' else 'nurse' end
  from unnest(array['01', '02', '03', '04', '05', '06', '07', '08', '09']) n;
insert into public.team_memberships (team_id, user_id, qualification)
  select pg_temp.t(x.t), pg_temp.m(x.m), 'care_assistant'
  from (values ('01', '01'), ('01', '02'), ('02', '03'), ('01', '04'), ('01', '05'), ('03', '06'), ('01', '07'), ('01', '08')) x(t, m);
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select '00000000-0000-4000-b000-000000000019', pg_temp.m(n), 'grade', 'fage_efz', 'verified', true, null
  from unnest(array['01', '02', '03', '04', '05', '06', '07', '08']) n;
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
-- One call of the command, as `actor` (default: the administrator), with the confirmed takes.
create function pg_temp.end_raw(member text, d date, confirmed uuid[] default null, actor text default '09') returns jsonb language plpgsql as $$
declare res jsonb; kk uuid := pg_temp.key();
begin
  perform pg_temp.act_as(pg_temp.m(actor)::text);
  set local role authenticated;
  res := public.set_member_contract_end(pg_temp.m(member), d, kk, confirmed);
  reset role;
  perform pg_temp.as_owner();
  return res;
end;
$$;
create function pg_temp.ids(res jsonb) returns uuid[] language sql immutable as $$
  select array_agg((x ->> 'take_id')::uuid) from jsonb_array_elements(res -> 'shifts') x $$;
-- What the administrator does on the screen: enter the date and, when shifts are listed, confirm exactly these.
create function pg_temp.contract_end(member text, d date) returns text language plpgsql as $$
declare res jsonb;
begin
  res := pg_temp.end_raw(member, d);
  if res ->> 'result' = 'confirm_shifts' then res := pg_temp.end_raw(member, d, pg_temp.ids(res)); end if;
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
select is(pg_temp.live('after'), 'none', 'was RED A1: the take on 19 Nov is released in the same command');
select is((select count(*)::int from public.care_visits v join public.order_takes t on t.id = v.order_take_id
           where t.order_id = pg_temp.o('after') and v.status = 'planned' and v.responsible_user_id = pg_temp.m('01')), 0,
          'was RED A2: no planned visit in her name is left after her contract end');
select is(pg_temp.cs('after'), 'no_longer_covered', 'was RED A3: the client reads that the offer runs again, three days before the start');
select is(pg_temp.take('after', '02', '03', '03'), 'ok', 'was RED A4: another eligible team can take the shift');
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
select isnt(private.order_member_step(pg_temp.o('later'), pg_temp.t('01'), pg_temp.m('05')), 4, 'was RED B1: M5 does not count as eligible');
select is((select count(*)::int from public.order_offers f where f.order_id = pg_temp.o('later') and f.team_id = pg_temp.t('03')), 0,
          'was RED B2: T3, with nobody under contract on that day, gets no offer it cannot fulfil');
select is(pg_temp.take('later', '01', '05', '05'), 'refused/member_not_eligible', 'was RED B3: naming herself is refused with a reason, not an exception');
select is(pg_temp.take('later', '01', '05', '04'), 'refused/member_not_eligible', 'was RED B4: a colleague cannot name her either');
select is(pg_temp.take('later', '02', '03', '03'), 'ok', 'was RED B5: the order is not blocked, T2 can take it');

-- C. Confirmation in the database (`cra`: a new broadcast cannot be undone) -----------------------------------------------
create function pg_temp.k(k text) returns uuid language sql as $$ select t.id from public.order_takes t where t.order_id = pg_temp.o(k) order by t.taken_at desc, t.id limit 1 $$;
create function pg_temp.ends(member text) returns text language sql as $$
  select coalesce((select string_agg(coalesce(e.end_date::text, 'none'), ',' order by e.seq) from public.member_contract_events e where e.user_id = pg_temp.m(member)), 'no record') $$;
select is(array[pg_temp.order_('c1', date '2026-11-24', time '08:00', time '12:00'), pg_temp.order_('c2', date '2026-11-25', time '08:00', time '12:00'),
                pg_temp.order_('c3', date '2026-11-26', time '08:00', time '12:00')], array['ok', 'ok', 'ok'], 'fixture: shifts on 24, 25 and 26 Nov');
select is(array[pg_temp.take('c1', '01', '07', '07'), pg_temp.take('c2', '01', '07', '07')], array['ok', 'ok'], 'M7 takes 24 and 25 Nov');
create temp table c(k text primary key, r jsonb);
insert into c select 'first', pg_temp.end_raw('07', date '2026-11-20');
select is((select r ->> 'result' from c where k = 'first'), 'confirm_shifts', 'C1: two shifts lie after the end: the command asks first');
select is((select pg_temp.ids(r) from c where k = 'first'), array[pg_temp.k('c1'), pg_temp.k('c2')], 'C1: it names exactly these two, by date');
select is((select array_agg(distinct x.key order by x.key) from c, jsonb_array_elements(r -> 'shifts') s, jsonb_object_keys(s) x(key) where k = 'first'),
          array['ends_at', 'pause_ends_at', 'pause_starts_at', 'starts_at', 'take_id'], 'C1: date and time only, nothing about the client or her care');
select is((select (r -> 'shifts' -> 0 ->> 'starts_at')::timestamptz from c where k = 'first'), timestamptz '2026-11-24 08:00+01', 'C1: the start of the first shift');
select is(pg_temp.ends('07') || ' ' || pg_temp.live('c1') || ' ' || pg_temp.live('c2'), 'no record 07 07', 'C1: nothing is saved and nothing released');
select is(pg_temp.take('c3', '01', '07', '07'), 'ok', 'meanwhile she takes a third shift');
insert into c select 'stale', pg_temp.end_raw('07', date '2026-11-20', (select pg_temp.ids(r) from c where k = 'first'));
select is((select (r ->> 'result') || ' ' || jsonb_array_length(r -> 'shifts') from c where k = 'stale'), 'confirm_shifts 3', 'C2: the list has changed, so it comes back new and is asked again');
select is(pg_temp.ends('07') || ' ' || pg_temp.live('c1'), 'no record 07', 'C2: still nothing is saved');
select is(pg_temp.end_raw('07', date '2026-11-20', array[pg_temp.k('c1'), pg_temp.k('c2'), pg_temp.k('c3'), gen_random_uuid()]) ->> 'result',
          'confirm_shifts', 'C2: a list with one shift too many is not the same list');
insert into c select 'saved', pg_temp.end_raw('07', date '2026-11-20', (select pg_temp.ids(r) from c where k = 'stale'));
select is((select r ->> 'result' from c where k = 'saved'), 'ok', 'C3: with exactly this list it is saved');
select is((select array_agg((x ->> 'take_id')::uuid) from c, jsonb_array_elements(r -> 'released_shifts') x where k = 'saved'),
          array[pg_temp.k('c1'), pg_temp.k('c2'), pg_temp.k('c3')], 'C3: the answer names the released shifts');
select is(pg_temp.ends('07') || ' ' || pg_temp.live('c1') || ' ' || pg_temp.live('c2') || ' ' || pg_temp.live('c3'), '2026-11-20 none none none', 'C3: one record, three takes released');
select is((select jsonb_array_length(l.changes -> 'released_takes') from public.change_log l
           where l.command = 'set_member_contract_end' and l.entity_id = pg_temp.m('07')::text), 3, 'C3: the change log names the released takes');
select is((select count(*)::int from public.audit_events a where a.table_name = 'order_takes' and a.command = 'set_member_contract_end'
             and a.actor_id = pg_temp.m('09') and a.entity_id in (pg_temp.k('c1'), pg_temp.k('c2'), pg_temp.k('c3'))), 3,
          'C3: each release is in the audit trail with the command and the administrator');
select is(array[private.order_round(pg_temp.o('c1')), private.order_round(pg_temp.o('c2')), private.order_round(pg_temp.o('c3'))], array[2, 2, 2],
          'C3: each order is offered again exactly once, also when one command releases several takes');
select is(pg_temp.end_raw('07', date '2026-11-30') -> 'released_shifts', '[]'::jsonb, 'C4: a later end releases nothing and asks nothing');
select is(pg_temp.end_raw('07', date '2026-11-20', null, '01') ->> 'result', 'rejected', 'C5: a colleague gets no list and no change');
select is(pg_temp.end_raw('07', date '2026-11-20', null, '07') ->> 'result', 'self', 'C5: nor does she herself');

-- D. Who reads the reason -----------------------------------------------------------------------------------------------------
create function pg_temp.card(member text, d date) returns text language plpgsql as $$
declare res text;
begin
  perform pg_temp.act_as(pg_temp.m(member)::text);
  set local role authenticated;
  select string_agg(v.status || '/' || coalesce(v.system_end_reason, '-'), ',') into res from public.field_visits(d) v;
  reset role;
  perform pg_temp.as_owner();
  return coalesce(res, 'no card');
end;
$$;
create function pg_temp.reads(member text, sql_ text) returns text language plpgsql as $$
declare res text; msg text;
begin
  perform pg_temp.act_as(pg_temp.m(member)::text);
  begin
    set local role authenticated;
    execute sql_ into res;
  exception when others then
    get stacked diagnostics msg = returned_sqlstate;
  end;
  reset role;
  perform pg_temp.as_owner();
  return coalesce('error ' || msg, res, 'null');
end;
$$;
select is((select v.system_end_reason from public.care_visits v where v.order_take_id = pg_temp.k('c1')), 'take_released_contract', 'D1: the stored fact is her contract');
select is(pg_temp.card('07', date '2026-11-24'), 'cancelled/take_released_contract', 'D1: she reads it on her own card');
select is(pg_temp.card('04', date '2026-11-24'), 'no card', 'D2: a colleague of her team has no card of this visit');
select is(pg_temp.reads('04', format('select count(*)::text from public.care_visits where id = %L', (select id from public.care_visits where order_take_id = pg_temp.k('c1')))),
          '1', 'D2 (control): the colleague can read the row itself');
select is(pg_temp.reads('04', 'select max(system_end_reason) from public.care_visits'), 'error 42501', 'D2: but not the reason');
select is(pg_temp.reads('09', 'select max(system_end_reason) from public.care_visits'), 'error 42501', 'D2: nor can the administrator by a direct read');
select is(pg_temp.reads('04', format('select release_reason from public.order_takes where id = %L', pg_temp.k('c1'))), 'step_3',
          'D3: the take says only «not available», the same code as for an absence or an overlap');
select is(pg_temp.reads('04', format('select count(*)::text from public.member_contract_events where user_id <> %L', pg_temp.m('04'))), '0', 'D3: the contract record stays closed to her');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and p.proname in ('order_in_contract', 'contract_end_takes', 'recheck_contract_end_members', 'member_contract_rows')
             and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))), 0, 'D4: no app role runs the new helpers');

-- E. Split shifts: the day of each block ---------------------------------------------------------------------------------------
select is(array[pg_temp.order_('e1', date '2026-11-27', time '18:00', time '23:30'), pg_temp.order_('e2', date '2026-11-27', time '18:00', time '06:00')],
          array['ok', 'ok'], 'fixture: two orders on Fri 27 Nov');
update public.partner_requests set order_kind = 'shift', pause_starts_at = '2026-11-27 20:00+01', pause_ends_at = '2026-11-27 21:30+01' where id = pg_temp.o('e1');
update public.partner_requests set order_kind = 'shift', pause_starts_at = '2026-11-27 22:00+01', pause_ends_at = '2026-11-28 02:00+01' where id = pg_temp.o('e2');
insert into public.member_contract_events (organization_id, user_id, start_date, end_date, actor_id)
  values ('00000000-0000-4000-b000-000000000019', pg_temp.m('08'), null, date '2026-11-27', pg_temp.m('09'));
select is(private.order_member_step(pg_temp.o('e1'), pg_temp.t('01'), pg_temp.m('08')), 4, 'E1: both blocks start on her last contract day: eligible');
select is(private.order_member_step(pg_temp.o('e2'), pg_temp.t('01'), pg_temp.m('08')), 3, 'E2: the second block starts after midnight, outside her contract: not eligible');
select is(pg_temp.take('e2', '01', '04', '04'), 'ok', 'M4, without a recorded end, takes this split shift');
select is(pg_temp.end_raw('04', date '2026-11-27') ->> 'result', 'confirm_shifts', 'E3: her end on 27 Nov lists it because of the block on the 28th');
select is(pg_temp.contract_end('04', date '2026-11-27') || ' ' || pg_temp.live('e2'), 'ok none', 'E3: confirmed, it is released');
select is((select string_agg(v.status || '/' || v.system_end_reason, ',') from public.care_visits v where v.order_take_id = pg_temp.k('e2')),
          'cancelled/take_released_contract,cancelled/take_released_contract', 'E3: both of its visits end');

-- I. The step reads the same rule from the handed-over rows (no second rule, po 22:39 point 3) ------------------------------------
create temp table pairs as
  select o.id as oid, m.user_id, o.organization_id as org, o.starts_at, o.pause_ends_at,
         array[pg_temp.t('01'), pg_temp.t('02'), pg_temp.t('03')] @> array[m.team_id] as own, m.team_id
  from public.partner_requests o cross join public.team_memberships m
  where o.client_account_id = '00000000-0000-4000-a000-000000002400' and m.user_id::text like '00000000-0000-4000-a240-%';
select is((select count(*)::int from pairs p where private.order_member_step_on(p.oid, p.team_id, p.user_id, null, null)
             is distinct from private.order_member_step_on(p.oid, p.team_id, p.user_id, null, null, private.member_contract_rows(array(select distinct user_id from pairs)))), 0,
          'I1: handed-over contracts and own read give the same step for every fixture order and member');
select is((select count(*)::int from pairs p where not private.order_in_contract(p.org, p.user_id, p.starts_at, p.pause_ends_at)
             and private.order_member_step_on(p.oid, p.team_id, p.user_id, null, null) = 4), 0, 'I2: never eligible outside the contract (private.order_in_contract)');
select is((select count(*)::int from pairs p where not private.access_ended(p.user_id)
             and private.order_in_contract(p.org, p.user_id, p.starts_at, p.pause_ends_at)
             is distinct from not exists (select 1 from unnest(private.member_contract_rows(array[p.user_id])) c
                 where c.organization_id = p.org and (private.at_zurich(p.starts_at)::date < c.start_date
                   or coalesce(private.at_zurich(p.pause_ends_at)::date, private.at_zurich(p.starts_at)::date) > c.end_date))), 0,
          'I3: both readings of the rule agree, split shifts included');
select ok((select count(*) from pairs p where not private.order_in_contract(p.org, p.user_id, p.starts_at, p.pause_ends_at)) >= 5
          and (select count(*) from pairs p where private.order_in_contract(p.org, p.user_id, p.starts_at, p.pause_ends_at)) >= 5, 'I (control): both cases occur');
select is((select pg_get_functiondef('public.team_order_offers()'::regprocedure)) ~ 'member_contract_rows.*as ct', true, 'I4: the team offer list reads the contracts in its once-per-call facts');

-- F. has_planned_visits comes before the list -------------------------------------------------------------------------------
select is(pg_temp.order_('f1', date '2026-12-01', time '08:00', time '12:00'), 'ok', 'fixture: a shift on Tue 1 Dec');
select is(pg_temp.take('f1', '02', '03', '03'), 'ok', 'M3 takes it');
insert into public.care_visits (organization_id, team_id, visit_date, time_start, time_end, status, covered_by, covered_at, cover_team_id)
  values ('00000000-0000-4000-b000-000000000019', pg_temp.t('01'), date '2026-12-03', time '08:00', time '09:00', 'planned', pg_temp.m('03'), private.now(), pg_temp.t('02'));
select is(pg_temp.end_raw('03', date '2026-11-30') ->> 'result', 'has_planned_visits', 'F: nobody confirms a list that then cannot be saved');
select is(pg_temp.ends('03') || ' ' || pg_temp.live('f1'), 'no record 03', 'F: nothing is saved or released');

-- G. A take and an end that both exist before the rule (AUT-390) ----------------------------------------------------------------
delete from public.care_visits where covered_by = pg_temp.m('03');
select is(pg_temp.order_('g2', date '2026-12-02', time '08:00', time '12:00'), 'ok', 'fixture: a shift on Wed 2 Dec');
select is(pg_temp.take('g2', '02', '03', '03'), 'ok', 'M3 takes it too');
update public.care_visits v set status = 'on_the_way' from public.order_takes t where t.id = v.order_take_id and t.order_id = pg_temp.o('g2');
alter table public.member_contract_events disable trigger bk_c1_recheck_takes;
insert into public.member_contract_events (organization_id, user_id, start_date, end_date, actor_id)
  values ('00000000-0000-4000-b000-000000000019', pg_temp.m('03'), null, date '2026-11-30', pg_temp.m('09'));
alter table public.member_contract_events enable trigger bk_c1_recheck_takes;
select is(pg_temp.live('f1'), '03', 'G (control): before the delivery the take is live');
select is(pg_temp.contract_end('08', null), 'ok', 'M8 has no contract end any more');
select ok(private.recheck_contract_end_members() >= 1, 'the delivery step of migration 0232 runs');
select is(pg_temp.live('f1'), 'none', 'G: it releases the take');
select is(pg_temp.live('g2'), '03', 'G: a take whose visit is under way stays (CGR-244)');
select is(pg_temp.take('f1', '01', '08', '08'), 'ok', 'G: another team can take the shift');
select is((select count(*)::int from public.order_takes t where t.order_id = pg_temp.o('f1')), 2, 'G: one released and one live take');
select private.recheck_contract_end_members();
select is(pg_temp.live('f1') || ' ' || pg_temp.live('g2'), '08 03', 'G: a second run changes nothing');

-- H. Restored access with the old end still recorded; what a refused person reads ----------------------------------------------
create function pg_temp.take_raw(k text, team text, member text, actor text) returns jsonb language plpgsql as $$
declare res jsonb; kk uuid := pg_temp.key(); oid_ uuid := pg_temp.o(k);
begin
  perform pg_temp.act_as(pg_temp.m(actor)::text);
  set local role authenticated;
  res := public.take_order(oid_, pg_temp.t(team), pg_temp.m(member), kk) - 'take_id';
  reset role;
  perform pg_temp.as_owner();
  return res;
end;
$$;
select set_config('navora.test_now', '2026-11-18 12:00:00+01', true);
select is(pg_temp.order_('h1', date '2026-12-04', time '08:00', time '12:00'), 'ok', 'fixture: a shift on Fri 4 Dec');
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
  values ('00000000-0000-4000-b000-000000000019', pg_temp.m('05'), 'restored', 'ended_in_error', pg_temp.m('09'));
select is(private.access_ended(pg_temp.m('05')), false, 'precondition: M5 (end 17 Nov) has her access back');
select is(pg_temp.take_raw('h1', '01', '05', '05'), '{"result": "refused", "reason": "member_not_eligible", "step": 3, "own_reason": "outside_contract"}'::jsonb,
          'H1: she stays not eligible, and she herself reads why');
select is(pg_temp.take_raw('h1', '01', '05', '08'), '{"result": "refused", "reason": "member_not_eligible", "step": 3}'::jsonb,
          'H2: a colleague who names her reads no cause');
select is(pg_temp.contract_end('05', null), 'ok', 'the administrator removes the old end');
select is(private.order_member_step(pg_temp.o('h1'), pg_temp.t('01'), pg_temp.m('05')), 4,
          'H3: once the old end is removed she is eligible again');

-- J. She works for two organisations: the administrator of one learns nothing about her shifts in the other --------------------------
-- The re-check of a person covers her takes everywhere. A take can be due for release without a command having run (here: a new
-- qualification matrix version), so recording an end in one organisation can release a shift of the other.
insert into public.organizations (id, name, simulation) values ('00000000-0000-4000-b000-000000002402', 'CONTRACT-END zweite Organisation (synthetisch)', true);
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  ('00000000-0000-4000-a000-000000002402', '00000000-0000-4000-b000-000000002402', 'Haushalt CONTRACT-END 2 (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values
  ('00000000-0000-4000-a000-000000002402', '00000000-0000-4000-a000-0000000009e8');
insert into public.teams (organization_id, id, name, region, status, max_distance_km)
  values ('00000000-0000-4000-b000-000000002402', pg_temp.t('12'), 'CONTRACT-END T12', 'Basel-Landschaft', 'active', 10);
insert into public.team_service_postcodes (team_id, postcode) values (pg_temp.t('12'), '4102');
insert into auth.users (id, aud, role, email) values (pg_temp.m('12'), 'authenticated', 'authenticated', 'contract-end-12.fixture@navora.test');
insert into public.organization_memberships (organization_id, user_id, role)
  select g, pg_temp.m('12'), 'nurse' from unnest(array['00000000-0000-4000-b000-000000000019', '00000000-0000-4000-b000-000000002402']::uuid[]) g;
insert into public.team_memberships (team_id, user_id, qualification)
  select pg_temp.t(n), pg_temp.m('12'), 'care_assistant' from unnest(array['01', '12']) n;
insert into public.member_qualification_evidence (organization_id, user_id, requirement, grade, state, synthetic, valid_until)
  select g, pg_temp.m('12'), 'grade', 'fage_efz', 'verified', true, null
  from unnest(array['00000000-0000-4000-b000-000000000019', '00000000-0000-4000-b000-000000002402']::uuid[]) g;
select is(pg_temp.order_('j1', date '2026-12-08', time '08:00', time '12:00'), 'ok', 'fixture: a shift in her first organisation');
do $$
declare res jsonb; kk uuid := pg_temp.key();
begin
  perform pg_temp.act_as('00000000-0000-4000-a000-0000000009e8');
  set local role authenticated;
  res := public.confirm_client_order('00000000-0000-4000-a000-000000002402', date '2026-12-09', '08:00', '12:00', '4102', 'fage_efz', array['C1'], array['C1'], null, kk);
  reset role;
  perform pg_temp.as_owner();
  insert into made values ('j2', res);
end $$;
select is(pg_temp.take('j1', '01', '12', '12') || ' ' || pg_temp.take('j2', '12', '12', '12'), 'ok ok', 'M12 takes one shift in each organisation');
select is(pg_temp.reads('09', format('select count(*)::text from public.order_takes where order_id = %L', pg_temp.o('j2'))), '0',
          'J (control): the administrator of the first organisation cannot read the shift of the second');
insert into public.qual_matrix_versions (version, status, source, created_at)
  select 'pgtap-240', status, source, created_at + interval '1 day' from public.qual_matrix_versions order by created_at desc limit 1;
create temp table j_answer as select pg_temp.end_raw('12', date '2026-12-31') as r;
select is(pg_temp.live('j1') || ' ' || pg_temp.live('j2'), 'none none', 'J (control): the command released both, as any re-check of her would');
select is((select jsonb_path_query_array(r, '$.released_shifts[*].take_id') from j_answer),
          jsonb_build_array((select id from public.order_takes where order_id = pg_temp.o('j1'))),
          'J1: the answer names the shift of her own organisation only');
select is((select jsonb_agg(l.changes -> 'released_takes') from public.change_log l
           where l.command = 'set_member_contract_end' and l.entity_id = pg_temp.m('12')::text),
          jsonb_build_array(jsonb_build_array((select id from public.order_takes where order_id = pg_temp.o('j1')))),
          'J2: so does the change log of that organisation');

select * from finish();
rollback;
