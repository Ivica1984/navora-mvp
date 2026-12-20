-- FIELD-DEGRADE-1, part 1a (migration 0238, ADR-271; contract docs/agents/briefs/FIELD-DEGRADE-1.md; red first #2621).
-- `handover_shown` says what «Seit deinem letzten Einsatz» showed when she started, and what she missed comes back.
-- [red] was red on the base of #2621; [control] was green there and must stay so. The sections from (5) on are new.
-- Synthetic data, rolled back. Case ...208 (Testteam Nord ...101), nurse ...902, assistant ...906, operations ...904.
begin;
create extension if not exists pgtap with schema extensions;
select plan(58);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.at(t time) returns timestamptz language sql as $$
  select (((clock_timestamp() at time zone 'Europe/Zurich')::date + t) at time zone 'Europe/Zurich')
$$;
create function pg_temp.clock(t time) returns void language sql as $$
  select set_config('navora.test_now', pg_temp.at(t)::text, true)
$$;
create function pg_temp.visit(n integer) returns uuid language sql as $$
  select ('fd100000-0000-4000-8000-00000000000' || n)::uuid
$$;
-- What the page of the signed-in person holds for this visit: the entry ids.
create function pg_temp.page(p_visit uuid) returns text[] language sql as $$
  select coalesce(array_agg(s.entry_id order by s.entry_id), '{}')
  from public.field_since_last((private.now() at time zone 'Europe/Zurich')::date) s
  where s.visit_id = p_visit and s.entry_id is not null
$$;
create function pg_temp.start(p_visit uuid, p_state text, p_seen text[]) returns text language plpgsql as $$
declare r text;
begin
  r := public.start_visit(p_visit_id => p_visit, p_idempotency_key => gen_random_uuid(), p_look_back => p_state, p_entries_seen => p_seen);
  return r;
end $$;
create function pg_temp.state(p_visit uuid) returns text language sql as $$
  select string_agg(coalesce(h.look_back, 'old row') || case when h.after_start then ' later' else '' end, ',' order by h.id)
  from public.handover_shown h where h.visit_id = p_visit
$$;
create function pg_temp.recorded(p_visit uuid, p_entry text) returns boolean language sql as $$
  select exists (select 1 from public.handover_shown h where h.visit_id = p_visit
                 and h.entries @> jsonb_build_array(jsonb_build_object('id', p_entry)))
$$;
create function pg_temp.note(n integer, p_visit uuid, p_at timestamptz, p_author uuid default '00000000-0000-4000-a000-000000000906') returns void language sql as $$
  insert into public.visit_observations (organization_id, id, visit_id, case_id, team_id, author_id, recorded_at, content,
                                         for_handover, idempotency_key)
  values ('00000000-0000-4000-b000-000000000011', ('fd200000-0000-4000-8000-00000000000' || n)::uuid, p_visit,
          '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101',
          p_author, p_at, 'Synthetisch: Notiz ' || n, true, gen_random_uuid())
$$;

create function pg_temp.n(n integer) returns text language sql as $$ select 'fd200000-0000-4000-8000-00000000000' || n $$;
-- The entries the page marks as older and never recorded as shown to her.
create function pg_temp.missed(p_visit uuid) returns text[] language sql as $$
  select coalesce(array_agg(s.entry_id order by s.entry_id), '{}')
  from public.field_since_last((private.now() at time zone 'Europe/Zurich')::date) s
  where s.visit_id = p_visit and s.detail -> 'missed' = 'true'
$$;
create function pg_temp.tv(n integer) returns uuid language sql as $$ select ('fd110000-0000-4000-8000-00000000000' || n)::uuid $$;  -- tomorrow

-- Visit 1: the assistant, 06:00, completed. Visits 2 to 5: the nurse, later today.
select pg_temp.clock('05:00');
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.visit(g), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', (private.now() at time zone 'Europe/Zurich')::date,
       time '06:00' + (g - 1) * interval '2 hours', time '07:00' + (g - 1) * interval '2 hours', false,
       case g when 1 then 'completed' else 'planned' end
from generate_series(1, 5) g;
insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, actor_id, occurred_at)
select '00000000-0000-4000-b000-000000000011', pg_temp.visit(1), '00000000-0000-4000-a000-000000000101', e.t, e.f, e.s,
       '00000000-0000-4000-a000-000000000906', pg_temp.at(e.at)
from (values ('started', 'planned', 'started', time '06:00'), ('completed', 'started', 'completed', time '07:00')) e(t, f, s, at);
select pg_temp.note(1, pg_temp.visit(1), pg_temp.at('06:30'));
create temp table p (k text primary key, ids text[]);
grant all on p to authenticated;

-- The key figure `handover_shown_before_start` for the whole organisation, as numerator. Three more synthetic persons in
-- two small teams, so that the three-person rule does not hide it (fixture of 033).
insert into public.teams (organization_id, id, name, region, status) values
  ('00000000-0000-4000-b000-000000000011', 'fd570000-0000-4000-8000-0000000000b1', 'FD1 Fixture 1', 'Test', 'active'),
  ('00000000-0000-4000-b000-000000000011', 'fd570000-0000-4000-8000-0000000000b2', 'FD1 Fixture 2', 'Test', 'active');
insert into public.care_visits (organization_id, id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', ('fd570000-0000-4000-8000-00000000000' || g)::uuid,
       case when g < 3 then 'fd570000-0000-4000-8000-0000000000b1' else 'fd570000-0000-4000-8000-0000000000b2' end::uuid,
       date_trunc('month', (private.now() at time zone 'Europe/Zurich')::date)::date, '06:00', '06:30', false, 'completed'
from generate_series(1, 3) g;
insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, actor_id, occurred_at)
select v.organization_id, v.id, v.team_id, 'started', 'on_the_way', 'started',
       ('fd570000-0000-4000-8000-0000000000f' || right(v.id::text, 1))::uuid, (v.visit_date + time '06:00') at time zone 'Europe/Zurich'
from public.care_visits v where v.team_id in ('fd570000-0000-4000-8000-0000000000b1', 'fd570000-0000-4000-8000-0000000000b2');
create function pg_temp.kpi() returns table (base integer, shown numeric) language sql as $$
  select k.base, round(k.value * k.base / 100)
  from public.pilot_kpis((private.now() at time zone 'Europe/Zurich')::date) k
  where k.kpi = 'handover_shown_before_start' and k.team_id is null
$$;
create temp table k0 (base integer, shown numeric);
grant all on k0 to authenticated;
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
insert into k0 select coalesce(max(base), 0), coalesce(max(shown), 0) from pg_temp.kpi();
reset role;

-- (1) The section could not be loaded; she starts and completes visit 2 -------------------------------------------------
select pg_temp.clock('08:00');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select ok('fd200000-0000-4000-8000-000000000001' = any(pg_temp.page(pg_temp.visit(2))),
  '[control] note 1 of her colleague belongs to the look-back of visit 2');
select is(pg_temp.start(pg_temp.visit(2), 'not_loaded', null), 'ok', '[control] she can start without the look-back');
select pg_temp.clock('09:00');
select is(public.complete_visit(pg_temp.visit(2), gen_random_uuid()), 'ok', '[control] and complete the visit');
reset role;
select is(pg_temp.state(pg_temp.visit(2)), 'not_loaded', '[red] the record says «not loaded»');
select ok(not pg_temp.recorded(pg_temp.visit(2), 'fd200000-0000-4000-8000-000000000001'),
  '[red] and does not claim that she was shown note 1');
select is((select entry_count from public.handover_shown where visit_id = pg_temp.visit(2)), null::integer,
  '[red] the count is empty, not a number');
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
select is((select k.base - k0.base from pg_temp.kpi() k, k0), 1, '[control] the visit counts in the base of the key figure');
select is((select k.shown - k0.shown from pg_temp.kpi() k, k0), 0::numeric, '[red] but not as «shown before the start»');
reset role;
select pg_temp.clock('09:30');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select ok('fd200000-0000-4000-8000-000000000001' = any(pg_temp.page(pg_temp.visit(3))),
  '[red] what she missed comes back at her next visit');
reset role;

-- (2) The page of visit 3 is loaded at 10:00; a colleague writes at 10:05; she starts at 10:10 (CGR-395) ----------------
select pg_temp.note(2, pg_temp.visit(1), pg_temp.at('09:40'));
select pg_temp.clock('10:00');
set local role authenticated;
insert into p values ('v3', pg_temp.page(pg_temp.visit(3)));
reset role;
select pg_temp.note(3, pg_temp.visit(1), pg_temp.at('10:05'));
-- Note 4 carries a time before the page was loaded, but its transaction ends after it (a slow database). A record cut
-- by the load time alone would still claim it.
select pg_temp.note(4, pg_temp.visit(1), pg_temp.at('09:59'));
select pg_temp.clock('10:10');
set local role authenticated;
select is(pg_temp.start(pg_temp.visit(3), 'loaded', (select ids from p where k = 'v3')), 'ok', '[control] she starts visit 3');
reset role;
select ok(pg_temp.recorded(pg_temp.visit(3), 'fd200000-0000-4000-8000-000000000002'),
  '[control] note 2 was on her screen and is recorded');
select ok(not pg_temp.recorded(pg_temp.visit(3), 'fd200000-0000-4000-8000-000000000003'),
  '[red] note 3, written after the page was loaded, is not recorded as shown');
select ok(not pg_temp.recorded(pg_temp.visit(3), 'fd200000-0000-4000-8000-000000000004'),
  '[red] note 4, stored after the page was loaded with an earlier time, is not recorded as shown');
select pg_temp.clock('11:00');
set local role authenticated;
select is(public.complete_visit(pg_temp.visit(3), gen_random_uuid()), 'ok', '[control] she completes visit 3');
select ok(not 'fd200000-0000-4000-8000-000000000002' = any(pg_temp.page(pg_temp.visit(4))),
  '[control] note 2, loaded and completed, is not shown again');

-- (5) CGR-397, the rule of `cra`: what was never recorded as shown to her comes back, and only that -----------------------
reset role;
select pg_temp.note(6, pg_temp.visit(1), pg_temp.at('10:59'));   -- carries 10:59, stored after she completed at 11:00
select pg_temp.note(8, pg_temp.visit(2), pg_temp.at('08:30'), '00000000-0000-4000-a000-000000000902');  -- her own
select pg_temp.note(0, pg_temp.visit(1), pg_temp.at('05:30'));   -- before her first look-back, which begins at 06:00
select pg_temp.clock('11:10');
set local role authenticated;
select is(pg_temp.missed(pg_temp.visit(4)), array[pg_temp.n(3), pg_temp.n(4), pg_temp.n(6)],
  'written during her visit, stored late with an earlier time, stored after completion: all three are back, marked as older');
select ok(not pg_temp.page(pg_temp.visit(4)) && array[pg_temp.n(1), pg_temp.n(2)], 'what she has seen does not come back');
select ok(not pg_temp.page(pg_temp.visit(4)) && array[pg_temp.n(8)], 'her own note does not come back');
select ok(not pg_temp.page(pg_temp.visit(4)) && array[pg_temp.n(0)], 'nothing from before her first look-back appears');

-- (3) An old page, or «/visits», starts the visit and reports no state ----------------------------------------------------
reset role;
select pg_temp.note(5, pg_temp.visit(1), pg_temp.at('11:30'));
select pg_temp.clock('12:00');
set local role authenticated;
select is(public.start_visit(pg_temp.visit(4), gen_random_uuid()), 'ok', '[control] a start without a state still works');
reset role;
select is(pg_temp.state(pg_temp.visit(4)), 'unknown', '[red] the record says «unknown»');
select ok(not pg_temp.recorded(pg_temp.visit(4), 'fd200000-0000-4000-8000-000000000005'),
  '[red] and does not claim that she was shown note 5');
select pg_temp.clock('13:00');
set local role authenticated;
select is(public.complete_visit(pg_temp.visit(4), gen_random_uuid()), 'ok', '[control] she completes visit 4');
reset role;

-- (4) The way back of nobody else: an id from the browser that the database does not list for her -------------------------
select pg_temp.clock('14:00');
set local role authenticated;
select is(pg_temp.missed(pg_temp.visit(5)), array[pg_temp.n(3), pg_temp.n(4), pg_temp.n(5), pg_temp.n(6)],
  'an unknown start keeps the period open: the notes are still there');
insert into p values ('v5', pg_temp.page(pg_temp.visit(5)));
do $$ begin perform pg_temp.start(pg_temp.visit(5), 'loaded', (select ids || 'fd200000-0000-4000-8000-0000000000ff'::text from p where k = 'v5')); end $$;
reset role;
select ok(not pg_temp.recorded(pg_temp.visit(5), 'fd200000-0000-4000-8000-0000000000ff'),
  '[control] an invented id never reaches the record');

select is((select row(h.entry_count, h.all_shown)::text from public.handover_shown h where h.visit_id = pg_temp.visit(5)),
  (select row(array_length(ids, 1), true)::text from p where k = 'v5'), 'and the count holds only what the database lists for her');
set local role authenticated;
select is(pg_temp.page(pg_temp.visit(5)), (select ids from p where k = 'v5'), 'during the visit the card still lists what it listed before the start');
select pg_temp.clock('15:00');
select is(public.complete_visit(pg_temp.visit(5), gen_random_uuid()), 'ok', 'she completes visit 5');
reset role;

-- (6) Two look-backs in a row not loaded; the third one is opened only after the start -------------------------------------
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.tv(g), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', (pg_temp.at('12:00') at time zone 'Europe/Zurich')::date + 1,
       time '06:00' + (g - 1) * interval '2 hours', time '07:00' + (g - 1) * interval '2 hours', false, 'planned'
from generate_series(1, 7) g;
create function pg_temp.tomorrow(t time) returns void language sql as $$
  select set_config('navora.test_now', ((((clock_timestamp() at time zone 'Europe/Zurich')::date + 1 + t) at time zone 'Europe/Zurich'))::text, true)
$$;
select pg_temp.note(7, pg_temp.visit(1), pg_temp.at('15:30'));
select pg_temp.act_as('00000000-0000-4000-a000-000000000906');
select pg_temp.tomorrow('12:00');
set local role authenticated;
insert into p values ('colleague', pg_temp.page(pg_temp.tv(7)));   -- compared in (8), after all records of the nurse
reset role;
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
select pg_temp.tomorrow('06:00');
set local role authenticated;
select ok(not pg_temp.page(pg_temp.tv(1)) && array(select pg_temp.n(g) from generate_series(1, 6) g),
  'once shown and completed, a missed note does not stand at the visit after');
select ok(pg_temp.n(7) = any(pg_temp.page(pg_temp.tv(1))), 'a new note does');
select is(pg_temp.start(pg_temp.tv(1), 'not_loaded', null), 'ok', 'first visit, look-back not loaded');
select pg_temp.tomorrow('07:00');
select is(public.complete_visit(pg_temp.tv(1), gen_random_uuid()), 'ok', 'completed');
select pg_temp.tomorrow('08:00');
select is(pg_temp.start(pg_temp.tv(2), 'not_loaded', null), 'ok', 'second visit, not loaded again');
select pg_temp.tomorrow('09:00');
select is(public.complete_visit(pg_temp.tv(2), gen_random_uuid()), 'ok', 'completed');
select pg_temp.tomorrow('10:00');
select is(pg_temp.missed(pg_temp.tv(3)), array[pg_temp.n(7)], 'the note is still there at the third visit');
insert into p values ('t3', pg_temp.page(pg_temp.tv(3)));
select is(public.record_look_back_opened(pg_temp.tv(3), (select ids from p where k = 't3')), 'rejected', 'before the start nothing is recorded this way');
select is(pg_temp.start(pg_temp.tv(3), 'not_loaded', null), 'ok', 'third visit, not loaded');
reset role;
create temp table first_row as select to_jsonb(h) as r from public.handover_shown h where h.visit_id = pg_temp.tv(3);
select pg_temp.act_as('00000000-0000-4000-a000-000000000906');
select pg_temp.tomorrow('10:20');
set local role authenticated;
select is(public.record_look_back_opened(pg_temp.tv(3), (select ids from p where k = 't3')), 'rejected', 'a colleague cannot record it for her');
reset role;
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(public.record_look_back_opened(pg_temp.tv(3), null), 'rejected', 'no ids, no record');
select is(public.record_look_back_opened(pg_temp.tv(3), (select ids || 'fd200000-0000-4000-8000-0000000000ff'::text from p where k = 't3')), 'ok',
  'she loads the page again and opens the section');
select is(public.record_look_back_opened(pg_temp.tv(3), (select ids from p where k = 't3')), 'nothing_new', 'opening it twice stores nothing twice');
reset role;
select is(pg_temp.state(pg_temp.tv(3)), 'not_loaded,loaded later', 'a second row; the first one still says «not loaded»');
select is((select to_jsonb(h) from public.handover_shown h where h.visit_id = pg_temp.tv(3) and not h.after_start), (select r from first_row),
  'the first row is unchanged');
select is((select row(h.created_at, h.entry_count)::text from public.handover_shown h where h.visit_id = pg_temp.tv(3) and h.after_start),
  (select row(private.now(), array_length(ids, 1))::text from p where k = 't3'), 'the second has its own time, and the invented id is not in it');
set local role authenticated;
select pg_temp.tomorrow('11:00');
select is(public.complete_visit(pg_temp.tv(3), gen_random_uuid()), 'ok', 'completed');
select pg_temp.tomorrow('12:00');
select ok(not pg_temp.n(7) = any(pg_temp.page(pg_temp.tv(4))), 'shown after the start counts as shown: it does not come back');

-- (7) A wrong or missing report never stops a start and never claims anything ------------------------------------------------
select is(pg_temp.start(pg_temp.tv(4), 'shown everything', array['x']), 'ok', 'an unknown word does not refuse the start');
select is(pg_temp.start(pg_temp.tv(5), 'loaded', null), 'ok', 'nor does «loaded» without ids');
reset role;
select is(pg_temp.state(pg_temp.tv(4)) || ' ' || pg_temp.state(pg_temp.tv(5)), 'unknown unknown', 'both are recorded as unknown');
select set_config('navora.look_back', jsonb_build_object('visit', pg_temp.tv(5), 'state', 'loaded', 'seen', '[]'::jsonb)::text, true);
insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, actor_id, occurred_at)
values ('00000000-0000-4000-b000-000000000011', pg_temp.tv(6), '00000000-0000-4000-a000-000000000101', 'started', 'planned', 'started',
        '00000000-0000-4000-a000-000000000902', private.now());
select is(pg_temp.state(pg_temp.tv(6)), 'unknown', 'a report about another visit is not used');
select throws_ok($$ update public.handover_shown set look_back = 'loaded' $$, '42501', null, 'the record stays append-only');

-- (8) Nobody else is affected, and nobody gets more access -------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-a000-000000000906');
set local role authenticated;
select ok(cardinality(pg_temp.page(pg_temp.tv(7))) > 0 and pg_temp.page(pg_temp.tv(7)) = (select ids from p where k = 'colleague'),
  'the records of the nurse change nothing in the look-back of another nurse');
reset role;
select ok(not has_table_privilege('authenticated', 'public.handover_shown', 'select,insert,update,delete')
          and not has_function_privilege('anon', 'public.record_look_back_opened(uuid,text[])', 'execute')
          and not has_function_privilege('anon', 'public.start_visit(uuid,uuid,text,text[])', 'execute'),
  'no access to the record itself, and nothing for somebody who is not signed in');
delete from public.team_memberships where user_id = '00000000-0000-4000-a000-000000000902' and team_id = '00000000-0000-4000-a000-000000000101';
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(public.record_look_back_opened(pg_temp.tv(5), '{}'), 'rejected', 'she has left the team: nothing is recorded');
reset role;

-- (9) The key figure: unknown, opened later and «not loaded» are not «shown»; a record from before 0238 keeps its meaning ------
select pg_temp.clock('16:00');
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
create temp table k1 as select * from pg_temp.kpi();
reset role;
create function pg_temp.kv(n integer) returns uuid language sql as $$ select ('fd120000-0000-4000-8000-00000000000' || n)::uuid $$;
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.kv(g), '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101',
       (private.now() at time zone 'Europe/Zurich')::date, time '00:10' + (g - 1) * interval '30 minutes', time '00:30' + (g - 1) * interval '30 minutes',
       false, 'completed' from generate_series(1, 6) g;
create function pg_temp.started(n integer, p_actor uuid) returns bigint language sql as $$
  insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, actor_id, occurred_at)
  values ('00000000-0000-4000-b000-000000000011', pg_temp.kv(n), '00000000-0000-4000-a000-000000000101', 'started', 'planned', 'started', p_actor,
          pg_temp.at(time '00:10' + (n - 1) * interval '30 minutes')) returning id
$$;
insert into public.team_memberships (team_id, user_id, qualification)
values ('00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000902', 'registered_nurse');
select pg_temp.started(g, '00000000-0000-4000-a000-000000000906') from unnest(array[1, 3, 5]) g;
select pg_temp.started(2, '00000000-0000-4000-a000-000000000902');
select set_config('navora.look_back', jsonb_build_object('visit', pg_temp.kv(4), 'state', 'not_loaded')::text, true);
select pg_temp.started(4, '00000000-0000-4000-a000-000000000902');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(public.record_look_back_opened(pg_temp.kv(4), '{}'), 'ok', 'opened later, with nothing in it: it is still recorded that it loaded');
reset role;
alter table public.visit_events disable trigger visit_events_handover_shown;
insert into public.handover_shown (organization_id, visit_id, nurse_id, visit_event_id, rule, since_at, entries, entry_count)
values ('00000000-0000-4000-b000-000000000011', pg_temp.kv(6), '00000000-0000-4000-a000-000000000902',
        pg_temp.started(6, '00000000-0000-4000-a000-000000000902'), 'since_own_visit', private.now(), '[]', 0);
alter table public.visit_events enable trigger visit_events_handover_shown;
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
select is((select k.shown - k1.shown from pg_temp.kpi() k, k1), 1::numeric, 'only the record from before 0238 counts as shown');
select ok((select k.base - k1.base from pg_temp.kpi() k, k1) >= 3, 'all of them stay in the base');
select ok((select k.note from public.pilot_kpis((private.now() at time zone 'Europe/Zurich')::date) k
           where k.kpi = 'handover_shown_before_start' and k.team_id is null) like '%Beim Start nicht geladen: 2. Beim Start nicht alles gezeigt: 0. Anzeige nicht gemeldet: %',
  'the number of «not loaded» stands beside the figure');
reset role;

select * from finish();
rollback;
