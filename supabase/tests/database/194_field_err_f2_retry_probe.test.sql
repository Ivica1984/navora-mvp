-- PROBE FIELD-ERR-F2, brief question 1 (do not merge): a second attempt after a lost answer, with a NEW idempotency key
-- (today the /field client draws one key per tap), for start, complete, the report draft and the time correction.
-- Expected: no second fact. Red by design where the database applies the second attempt.
-- Users (supabase/seed.sql): nurse …902 (Testteam Nord). Synthetic seed only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;

select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;

-- §1 start: first attempt ok, the retry with a new key is refused, one 'started' event.
select is(public.start_visit('00000000-0000-4000-a000-000000000501', 'f9400000-0000-4000-8000-000000000001'), 'ok', '§1 start');
select is(public.start_visit('00000000-0000-4000-a000-000000000501', 'f9400000-0000-4000-8000-000000000002'), 'rejected',
  '§1 a second start with a new key is refused (state machine planned/on_the_way → started)');
select is((select count(*)::int from public.visit_events
           where visit_id = '00000000-0000-4000-a000-000000000501' and event_type = 'started'), 1, '§1 exactly one start event');

-- §2 complete: same.
select is(public.complete_visit('00000000-0000-4000-a000-000000000501', 'f9400000-0000-4000-8000-000000000003'), 'ok', '§2 complete');
select is(public.complete_visit('00000000-0000-4000-a000-000000000501', 'f9400000-0000-4000-8000-000000000004'), 'rejected',
  '§2 a second complete with a new key is refused (started → completed only once)');
select is((select count(*)::int from public.visit_events
           where visit_id = '00000000-0000-4000-a000-000000000501' and event_type = 'completed'), 1, '§2 exactly one end event');

-- §3 report draft after complete (field-client.tsx run(), second call): the retry is refused as draft_exists.
select is(public.create_report_draft('00000000-0000-4000-a000-000000000501', null, 'f9400000-0000-4000-8000-000000000005') ->> 'result',
  'ok', '§3 report draft');
select is(public.create_report_draft('00000000-0000-4000-a000-000000000501', null, 'f9400000-0000-4000-8000-000000000006') ->> 'reason',
  'draft_exists', '§3 a second draft with a new key is refused (draft_exists)');

-- §4 time correction: the same correction (same event, time and reason) retried with a new key.
create temp table ev as
  select id from public.visit_events
  where visit_id = '00000000-0000-4000-a000-000000000501' and event_type = 'started';
select is(public.correct_visit_time((select id from ev), private.now() - interval '20 minutes',
                                    'Beginn zu spät getippt', 'f9400000-0000-4000-8000-000000000007'), 'ok', '§4 correction');
select isnt(public.correct_visit_time((select id from ev), private.now() - interval '20 minutes',
                                      'Beginn zu spät getippt', 'f9400000-0000-4000-8000-000000000008'), 'ok',
  '§4 RED: the identical correction with a new key is applied again (expected duplicate or refusal)');
select is((select count(*)::int from public.visit_time_corrections where event_id = (select id from ev)), 1,
  '§4 RED: exactly one correction row for one intent');
-- The effective time does not move (latest correction wins, same value): no time and no duration is doubled.
select is(private.effective_event_time((select id from ev)), private.now() - interval '20 minutes',
  '§4 the effective start time is the corrected time once');

select * from finish();
rollback;
