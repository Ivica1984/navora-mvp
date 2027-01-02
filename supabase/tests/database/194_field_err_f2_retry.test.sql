-- FIELD-ERR-F2 (brief docs/agents/briefs/FIELD-ERR-F2.md, PO amendment 2026-11-30 09:39, decisions 1 and 2): a second
-- attempt after a lost answer creates no second fact. From the red probe #1988 (194_field_err_f2_retry_probe).
--   §1–§3: start, complete and the report draft refuse a second attempt even with a NEW key (the /field client still
--          draws one key per tap for them): state machine 0007 / transition_visit, `draft_exists`.
--   §4:    the time correction: the /field client now keeps ONE key per correction intent until a definitive answer, so
--          its retry after a lost answer carries the SAME key and is answered `duplicate`; one row in the trail.
--   §5:    a changed intent (other time) is a new key and a new, second correction (unchanged behaviour).
-- Known limit (ready report, FIELD-ERR-F3): the same intent from two tabs or devices carries two keys; the database has
-- no guard for that yet. Users (supabase/seed.sql): nurse …902 (Testteam Nord). Synthetic seed only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;

select pg_temp.act_as('00000000-0000-4000-a000-000000000902');
set local role authenticated;

-- §1 start
select is(public.start_visit('00000000-0000-4000-a000-000000000501', 'f9400000-0000-4000-8000-000000000001'), 'ok', '§1 start');
select is(public.start_visit('00000000-0000-4000-a000-000000000501', 'f9400000-0000-4000-8000-000000000002'), 'rejected',
  '§1 a second start with a new key is refused (state machine)');
select is((select count(*)::int from public.visit_events
           where visit_id = '00000000-0000-4000-a000-000000000501' and event_type = 'started'), 1, '§1 exactly one start event');

-- §2 complete
select is(public.complete_visit('00000000-0000-4000-a000-000000000501', 'f9400000-0000-4000-8000-000000000003'), 'ok', '§2 complete');
select is(public.complete_visit('00000000-0000-4000-a000-000000000501', 'f9400000-0000-4000-8000-000000000004'), 'rejected',
  '§2 a second complete with a new key is refused (started → completed only once)');
select is((select count(*)::int from public.visit_events
           where visit_id = '00000000-0000-4000-a000-000000000501' and event_type = 'completed'), 1, '§2 exactly one end event');

-- §3 report draft after complete (runVisitAction, second call)
select is(public.create_report_draft('00000000-0000-4000-a000-000000000501', null, 'f9400000-0000-4000-8000-000000000005') ->> 'result',
  'ok', '§3 report draft');
select is(public.create_report_draft('00000000-0000-4000-a000-000000000501', null, 'f9400000-0000-4000-8000-000000000006') ->> 'reason',
  'draft_exists', '§3 a second draft with a new key is refused (draft_exists)');

-- §4 time correction: the retry of one intent carries the held key.
create temp table ev as
  select id from public.visit_events
  where visit_id = '00000000-0000-4000-a000-000000000501' and event_type = 'started';
select is(public.correct_visit_time((select id from ev), private.now() - interval '20 minutes',
                                    'Beginn zu spät getippt', 'f9400000-0000-4000-8000-000000000007'), 'ok', '§4 correction');
select is(public.correct_visit_time((select id from ev), private.now() - interval '20 minutes',
                                    'Beginn zu spät getippt', 'f9400000-0000-4000-8000-000000000007'), 'duplicate',
  '§4 the retry with the held key is answered duplicate');
select is((select count(*)::int from public.visit_time_corrections where event_id = (select id from ev)), 1,
  '§4 exactly one correction row for one intent');
select is(private.effective_event_time((select id from ev)), private.now() - interval '20 minutes',
  '§4 the effective start time is the corrected time');

-- §5 a changed intent is a new correction (new key), as before.
select is(public.correct_visit_time((select id from ev), private.now() - interval '25 minutes',
                                    'Beginn noch früher', 'f9400000-0000-4000-8000-000000000008'), 'ok', '§5 a new intent');
select is((select count(*)::int from public.visit_time_corrections where event_id = (select id from ev)), 2,
  '§5 two intents, two rows');
select is(private.effective_event_time((select id from ev)), private.now() - interval '25 minutes',
  '§5 the latest correction wins');

select * from finish();
rollback;
