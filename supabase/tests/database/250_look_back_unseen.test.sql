-- LOOK-BACK-UNSEEN (contract docs/agents/briefs/LOOK-BACK-UNSEEN.md; AUT-406, CGR-398, CGR-399). RED PROBE (do not merge):
-- on recovery/main nothing reads back what `handover_shown` already holds as shown to her, so after a reload the page
-- cannot say which entries of the closed section were not on her screen; and `pilot_kpis` does not name the starts whose
-- listed entries were not all on her screen. The build adds `public.field_look_back_seen(p_date date)` (name from the
-- contract) and one more count beside the key figure. Each read goes through a wrapper, so a missing function is a failed
-- case, not an aborted file. [control] cases are green on the base and must stay so.
-- Synthetic data, rolled back. Case ...208 (Testteam Nord ...101), nurse ...902, colleague ...906, operations ...904.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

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

-- Visit 1: the colleague, 06:00–07:00, completed, with notes 1 to 3. Visit 2: the nurse, 08:00, planned.
select pg_temp.clock('05:00');
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.visit(g), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', (private.now() at time zone 'Europe/Zurich')::date,
       time '06:00' + (g - 1) * interval '2 hours', time '07:00' + (g - 1) * interval '2 hours', false,
       case g when 1 then 'completed' else 'planned' end
from generate_series(1, 2) g;
insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, actor_id, occurred_at)
select '00000000-0000-4000-b000-000000000011', pg_temp.visit(1), '00000000-0000-4000-a000-000000000101', e.t, e.f, e.s,
       '00000000-0000-4000-a000-000000000906', pg_temp.at(e.at)
from (values ('started', 'planned', 'started', time '06:00'), ('completed', 'started', 'completed', time '07:00')) e(t, f, s, at);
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
select pg_temp.clock('09:00');
select pg_temp.act_as('00000000-0000-4000-a000-000000000904');
set local role authenticated;
select ok(pg_temp.note_text() like '%Beim Start nicht alles gezeigt: %',
          '[red] the key figure names the starts whose entries were not all on her screen');
select ok(pg_temp.note_text() like '%Anzeige nicht gemeldet: %' and pg_temp.note_text() not like '%Nicht bekannt: %',
          '[red] «Nicht bekannt» reads «Anzeige nicht gemeldet»');
reset role;

-- (6) She leaves the team: nothing is returned (membership ends, as in 247 section 8).
delete from public.team_memberships where user_id = '00000000-0000-4000-a000-000000000902' and team_id = '00000000-0000-4000-a000-000000000101';
select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;
select is(pg_temp.seen(pg_temp.visit(2)), '', '[red] after she left the team the read returns nothing (and exists)');
reset role;
select is((select count(*)::integer from public.handover_shown h where h.visit_id = pg_temp.visit(2)), 2,
          '[control] the record itself is unchanged: one start row, one row after the start');

select * from finish();
rollback;
