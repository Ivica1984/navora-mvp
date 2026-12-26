-- LOOK-BACK-UNSEEN (contract docs/agents/briefs/LOOK-BACK-UNSEEN.md; AUT-406, CGR-398, CGR-399). Shown red on recovery/main
-- (probe #2866: 11 not ok, 6 ok): on recovery/main nothing reads back what `handover_shown` already holds as shown to her, so after a reload the page
-- cannot say which entries of the closed section were not on her screen; and `pilot_kpis` does not name the starts whose
-- listed entries were not all on her screen. The build adds `public.field_look_back_seen(p_date date)` (name from the
-- contract) and one more count beside the key figure. Each read goes through a wrapper, so a missing function is a failed
-- case, not an aborted file. [control] cases are green on the base and must stay so.
-- Synthetic data, rolled back. Case ...208 (Testteam Nord ...101), nurse ...902, colleague ...906, operations ...904.
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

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
create function pg_temp.visit(n integer) returns uuid language sql as $$ select ('fe500000-0000-4000-8000-00000000000' || n)::uuid $$;
create function pg_temp.n(n integer) returns text language sql as $$ select 'fe510000-0000-4000-8000-00000000000' || n $$;
create function pg_temp.note(n integer, p_at timestamptz) returns void language sql as $$
  insert into public.visit_observations (organization_id, id, visit_id, case_id, team_id, author_id, recorded_at, content,
                                         for_handover, idempotency_key)
  values ('00000000-0000-4000-b000-000000000011', pg_temp.n(n)::uuid, pg_temp.visit(1),
          '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101',
          '00000000-0000-4000-a000-000000000906', p_at, 'Synthetisch: Notiz ' || n, true, gen_random_uuid())
$$;
-- What the new read returns for visit p_visit as sorted entry ids of the fixture; 'missing' when the function does not exist.
create function pg_temp.seen(p_visit uuid) returns text language plpgsql as $$
declare r text;
begin
  execute format('select coalesce(string_agg(s.entry_id::text, '','' order by s.entry_id::text), '''')
                    from public.field_look_back_seen(%L) s where s.visit_id = %L and s.entry_id::text like ''fe51%%''',
                 (private.now() at time zone 'Europe/Zurich')::date, p_visit) into r;
  return r;
exception when undefined_function then return 'missing';
end $$;
create function pg_temp.note_text() returns text language sql as $$
  select k.note from public.pilot_kpis((private.now() at time zone 'Europe/Zurich')::date) k
  where k.kpi = 'handover_shown_before_start' and k.team_id is null
$$;
grant execute on all functions in schema pg_temp to authenticated;
create temp table p (k text primary key, ids text[]);
grant all on p to authenticated;

-- Visit 1: the colleague, 06:00–07:00, completed, with notes 1 to 3. Visits 2 (08:00) and 3 (10:00): the nurse, planned.
select pg_temp.clock('05:00');
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.visit(g), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', (private.now() at time zone 'Europe/Zurich')::date,
       time '06:00' + (g - 1) * interval '2 hours', time '07:00' + (g - 1) * interval '2 hours', false,
       case g when 1 then 'completed' else 'planned' end
from generate_series(1, 3) g;
insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, actor_id, occurred_at)
select '00000000-0000-4000-b000-000000000011', pg_temp.visit(1), '00000000-0000-4000-a000-000000000101', e.t, e.f, e.s,
       '00000000-0000-4000-a000-000000000906', pg_temp.at(e.at)
from (values ('started', 'planned', 'started', time '06:00'), ('completed', 'started', 'completed', time '07:00')) e(t, f, s, at);
-- The org-level key figure: three more synthetic persons in two small teams, so that the three-person rule does not hide
-- its note (fixture of 247 and 033).
insert into public.teams (organization_id, id, name, region, status) values
  ('00000000-0000-4000-b000-000000000011', 'fe570000-0000-4000-8000-0000000000b1', 'LBU Fixture 1', 'Test', 'active'),
  ('00000000-0000-4000-b000-000000000011', 'fe570000-0000-4000-8000-0000000000b2', 'LBU Fixture 2', 'Test', 'active');
insert into public.care_visits (organization_id, id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', ('fe570000-0000-4000-8000-00000000000' || g)::uuid,
       case when g < 3 then 'fe570000-0000-4000-8000-0000000000b1' else 'fe570000-0000-4000-8000-0000000000b2' end::uuid,
       date_trunc('month', (private.now() at time zone 'Europe/Zurich')::date)::date, '06:00', '06:30', false, 'completed'
from generate_series(1, 3) g;
insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, actor_id, occurred_at)
select v.organization_id, v.id, v.team_id, 'started', 'on_the_way', 'started',
       ('fe570000-0000-4000-8000-0000000000f' || right(v.id::text, 1))::uuid, (v.visit_date + time '06:00') at time zone 'Europe/Zurich'
from public.care_visits v where v.team_id in ('fe570000-0000-4000-8000-0000000000b1', 'fe570000-0000-4000-8000-0000000000b2');
select pg_temp.note(1, pg_temp.at('06:20'));
select pg_temp.note(2, pg_temp.at('06:40'));

-- (1) Catalogue (pattern of field_since_last).
select has_function('public', 'field_look_back_seen', array['date'], '[red] public.field_look_back_seen(date) exists');
select is((select prosecdef and provolatile = 's' and coalesce('search_path=""' = any(proconfig), false)
           from pg_proc where oid = to_regprocedure('public.field_look_back_seen(date)')), true,
          '[red] security definer, stable, empty search_path');
select is(coalesce(has_function_privilege('authenticated', to_regprocedure('public.field_look_back_seen(date)'), 'execute'), false),
          true, '[red] execute to authenticated');
select is(coalesce(has_function_privilege('anon', to_regprocedure('public.field_look_back_seen(date)'), 'execute'), true),
          false, '[red] no execute for anon');

-- (2) Her page is loaded at 07:50 with notes 1 and 2; the colleague writes note 3 at 07:55; she starts at 08:00.
select pg_temp.clock('07:50');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
insert into p select 'v2', array_agg(s.entry_id order by s.entry_id)
  from public.field_since_last((private.now() at time zone 'Europe/Zurich')::date) s
  where s.visit_id = pg_temp.visit(2) and s.entry_id is not null;
reset role;
-- Only the fixture's notes are compared: the seed may add its own date-dependent entries to the same case.
select is(array(select i from p, unnest(p.ids) i where p.k = 'v2' and i like 'fe51%' order by i), array[pg_temp.n(1), pg_temp.n(2)],
          '[control] her page lists notes 1 and 2 of the fixture');
select pg_temp.note(3, pg_temp.at('07:55'));
select pg_temp.clock('08:00');
set local role authenticated;
select is(public.start_visit(p_visit_id => pg_temp.visit(2), p_idempotency_key => gen_random_uuid(), p_look_back => 'loaded',
                             p_entries_seen => (select ids from p where k = 'v2')), 'ok', '[control] she starts visit 2');
select ok(pg_temp.n(3) = any(array(select s.entry_id from public.field_since_last((private.now() at time zone 'Europe/Zurich')::date) s
                                   where s.visit_id = pg_temp.visit(2))),
          '[control] the next read after the start lists note 3 in the closed section');

-- (3) AUT-406: after a reload the page needs what was shown; only notes 1 and 2 were.
select is(pg_temp.seen(pg_temp.visit(2)), pg_temp.n(1) || ',' || pg_temp.n(2),
          '[red] the read returns notes 1 and 2 as shown at the start, not note 3');
select pg_temp.clock('08:10');
select is(public.record_look_back_opened(pg_temp.visit(2), array[pg_temp.n(1), pg_temp.n(2), pg_temp.n(3)]), 'ok',
          '[control] she taps the title: the opening is recorded');
select is(pg_temp.seen(pg_temp.visit(2)), pg_temp.n(1) || ',' || pg_temp.n(2) || ',' || pg_temp.n(3),
          '[red] after her tap the read returns note 3 too');
select is((select count(*)::int from public.field_look_back_seen((private.now() at time zone 'Europe/Zurich')::date) s
           where s.visit_id = pg_temp.visit(2) and s.kind is null and s.entry_id is null), 1,
          'one row marks her start of visit 2 (the page shows the line only on a visit she started)');
select is((select count(*)::int from public.field_look_back_seen((private.now() at time zone 'Europe/Zurich')::date) s
           where s.visit_id = pg_temp.visit(3)), 0, 'no row for visit 3, which she has not started');
reset role;

-- (4) Nobody else reads her record.
select pg_temp.act_as('00000000-0000-4000-a000-000000000906');
set local role authenticated;
select is(pg_temp.seen(pg_temp.visit(2)), '', '[red] the colleague gets no row of her visit (and the read exists)');
reset role;
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
select is(pg_temp.seen(pg_temp.visit(2)), '', '[red] operations gets no row of her visit (and the read exists)');
reset role;

-- (5) CGR-398: the start of visit 2 had a listed entry (note 3) that was not on her screen: loaded, but not all shown.
select is((select h.look_back || ' ' || h.all_shown from public.handover_shown h
           where h.visit_id = pg_temp.visit(2) and not h.after_start), 'loaded false',
          '[control] the start row says «loaded», not all shown');
-- CGR-399: note 4 comes at 08:20, after her tap; she does not open again and completes at 08:30.
select pg_temp.clock('08:20');
select pg_temp.note(4, pg_temp.at('08:20'));
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
create temp table k0 as select pg_temp.note_text() as note;
reset role;
select pg_temp.clock('08:30');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.seen(pg_temp.visit(2)), pg_temp.n(1) || ',' || pg_temp.n(2) || ',' || pg_temp.n(3),
          'note 4 was never on her screen: it is not recorded as shown');
select is(public.complete_visit(pg_temp.visit(2), gen_random_uuid()), 'ok', '[control] she completes visit 2 without opening again');
reset role;
select is((select count(*)::int from public.handover_shown h, jsonb_array_elements(h.entries) o(e)
           where h.visit_id = pg_temp.visit(2) and o.e ->> 'id' = pg_temp.n(4)), 0, 'CGR-399: no row of the record names note 4');
select pg_temp.clock('09:50');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is((select (s.detail ->> 'missed')::boolean from public.field_since_last((private.now() at time zone 'Europe/Zurich')::date) s
           where s.visit_id = pg_temp.visit(3) and s.entry_id = pg_temp.n(4)), true,
          'CGR-399: at her next visit note 4 is listed as an older entry not shown to her');
select is((select count(*)::int from public.field_since_last((private.now() at time zone 'Europe/Zurich')::date) s
           where s.visit_id = pg_temp.visit(3) and s.entry_id in (pg_temp.n(1), pg_temp.n(2), pg_temp.n(3))), 0,
          'notes 1 to 3 were shown to her: they do not come back');
reset role;
select pg_temp.clock('09:55');
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
select diag('note: ' || coalesce(pg_temp.note_text(), '(null)'));
select ok(pg_temp.note_text() like '%Beim Start nicht alles gezeigt: %',
          '[red] the key figure names the starts whose entries were not all on her screen');
select is(substring(pg_temp.note_text() from 'Beim Start nicht alles gezeigt: ([0-9]+)')::int
          - coalesce(substring((select note from k0) from 'Beim Start nicht alles gezeigt: ([0-9]+)')::int, 0), 1,
          'CGR-398: completing visit 2 (start with note 3 not on her screen) adds exactly 1 beside the figure');
select ok(pg_temp.note_text() like '%Anzeige nicht gemeldet: %' and pg_temp.note_text() not like '%Nicht bekannt: %',
          '[red] «Nicht bekannt» reads «Anzeige nicht gemeldet»');
reset role;

-- (6) She leaves the team: nothing is returned (membership ends, as in 247 section 8).
delete from public.team_memberships where user_id = '00000000-0000-4000-a000-000000000902' and team_id = '00000000-0000-4000-a000-000000000101';
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.seen(pg_temp.visit(2)), '', '[red] after she left the team the read returns nothing (and exists)');
reset role;
select is((select count(*)::int from public.handover_shown h where h.visit_id = pg_temp.visit(2)), 2,
          '[control] the record itself is unchanged: one start row, one row after the start');

-- (7) LEAVE1-3: she is back in the team, but her access has ended: nothing is returned.
insert into public.team_memberships (team_id, user_id, qualification)
values ('00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000902', 'registered_nurse');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.seen(pg_temp.visit(2)), pg_temp.n(1) || ',' || pg_temp.n(2) || ',' || pg_temp.n(3),
          '[control] a member again: the read returns her record');
reset role;
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id)
values ('00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000902', 'ended', 'employment_ended',
        '00000000-0000-4000-a000-000000000905');
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.seen(pg_temp.visit(2)), '', 'LEAVE1-3: after her access ended the read returns nothing');
reset role;
select set_config('navora.t250_day', ((private.now() at time zone 'Europe/Zurich')::date)::text, true);
set local role anon;
select throws_ok(format('select * from public.field_look_back_seen(%L::date)', current_setting('navora.t250_day')),
                 '42501', null, 'anon cannot call the read');
reset role;

-- (8) F4: plan and time of the read on this seed (printed, not asserted; the ready report names them).
select pg_temp.act_as('00000000-0000-4000-a000-000000000901');
do $$
declare r text; t0 timestamptz; ms numeric[] := '{}';
begin
  for r in execute format('explain (costs off) select v.id from public.care_visits v join public.handover_shown h on h.visit_id = v.id and h.nurse_id = %L and h.case_id is not null where v.visit_date = %L',
                          '00000000-0000-4000-a000-000000000901', (private.now() at time zone 'Europe/Zurich')::date) loop
    raise notice 'plan: %', r;
  end loop;
  -- The same read with sequential scans off: shows that her rows can be taken by handover_shown_nurse_case_idx.
  set local enable_seqscan = off;
  for r in execute format('explain (costs off) select v.id from public.care_visits v join public.handover_shown h on h.visit_id = v.id and h.nurse_id = %L and h.case_id is not null where v.visit_date = %L',
                          '00000000-0000-4000-a000-000000000901', (private.now() at time zone 'Europe/Zurich')::date) loop
    raise notice 'plan without seq scan: %', r;
  end loop;
  reset enable_seqscan;
  for i in 1..5 loop
    t0 := clock_timestamp();
    perform * from public.field_look_back_seen((private.now() at time zone 'Europe/Zurich')::date);
    ms := ms || round(extract(epoch from clock_timestamp() - t0) * 1000, 2);
  end loop;
  raise notice 'field_look_back_seen ms (5 calls): %', ms;
end $$;

select * from finish();
rollback;
