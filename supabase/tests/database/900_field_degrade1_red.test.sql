-- FIELD-DEGRADE-1, red reproduction (eng, 2026-12-17; do not merge). Contract: docs/agents/briefs/FIELD-DEGRADE-1.md.
-- `handover_shown` says what «Seit deinem letzten Einsatz» showed when she started. Today the database never learns
-- what was on the screen, so the record claims more than she saw, and the next look-back starts too late.
--
-- RED on the base, on purpose: every line marked [red]. GREEN on the base, and must stay green: [control].
-- The way the page reports its state is not decided. Only pg_temp.start() and pg_temp.state() know a name for it;
-- as long as start_visit takes no state, start() uses today's call. So a red line shows today's behaviour, not a
-- missing function. Synthetic data, rolled back. Case ...208 (Testteam Nord ...101), nurse ...902, assistant ...906.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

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
  if exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace and proname = 'start_visit'
             and 'p_look_back' = any(proargnames)) then
    execute 'select public.start_visit(p_visit_id => $1, p_idempotency_key => $2, p_look_back => $3, p_entries_seen => $4)'
      into r using p_visit, gen_random_uuid(), p_state, p_seen;
  else
    r := public.start_visit(p_visit, gen_random_uuid());
  end if;
  return r;
end $$;
create function pg_temp.state(p_visit uuid) returns text language sql as $$
  select string_agg(coalesce(to_jsonb(h) ->> 'look_back', 'no state recorded'), ',' order by h.id)
  from public.handover_shown h where h.visit_id = p_visit
$$;
create function pg_temp.recorded(p_visit uuid, p_entry text) returns boolean language sql as $$
  select exists (select 1 from public.handover_shown h where h.visit_id = p_visit
                 and h.entries @> jsonb_build_array(jsonb_build_object('id', p_entry)))
$$;
create function pg_temp.note(n integer, p_visit uuid, p_at timestamptz) returns void language sql as $$
  insert into public.visit_observations (organization_id, id, visit_id, case_id, team_id, author_id, recorded_at, content,
                                         for_handover, idempotency_key)
  values ('00000000-0000-4000-b000-000000000011', ('fd200000-0000-4000-8000-00000000000' || n)::uuid, p_visit,
          '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101',
          '00000000-0000-4000-a000-000000000906', p_at, 'Synthetisch: Notiz ' || n, true, gen_random_uuid())
$$;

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

-- (4) The way back of nobody else: an id from the browser that the database does not list for her -------------------------
select pg_temp.clock('14:00');
set local role authenticated;
do $$ begin perform pg_temp.start(pg_temp.visit(5), 'loaded', array['fd200000-0000-4000-8000-0000000000ff']); end $$;
reset role;
select ok(not pg_temp.recorded(pg_temp.visit(5), 'fd200000-0000-4000-8000-0000000000ff'),
  '[control] an invented id never reaches the record');

select * from finish();
rollback;
