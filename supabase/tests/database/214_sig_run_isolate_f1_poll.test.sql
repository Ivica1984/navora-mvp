-- SIG-RUN-ISOLATE-F1 (brief docs/agents/briefs/SIG-RUN-ISOLATE-F1.md, criteria F1, F3, F4, F5, F7; migration 0208;
-- CGR-331 (b), H-73, PS-274). The page read public.my_signals() evaluates each organisation of the caller in its own
-- subtransaction: one organisation's fault no longer hides the open signals of any organisation; the failing
-- organisation's rows carry not_current = true, plus one state row (signal_id null) for it.
--
-- Fixture (synthetic, rolled back): nurse …902 of organisation A (…011, Testteam Nord …101) is made a member of
-- organisation B (…012, Fremdteam B …151) too. One overdue visit per organisation (planned start 2 h ago, P1 after 1 h)
-- gives each an open P1 signal delivered to …902 before the polls. Each poll below runs inside a block that is rolled back
-- afterwards (pattern of pgTAP 213), so every poll starts from the same state; before it, one more overdue visit per
-- organisation is added, so B's evaluation in the poll writes something that can be compared.
-- The fault (test fixture only, a pg_temp trigger): it raises after organisation A's evaluation has INSERTED a safety
-- signal, i.e. after A has written (its evaluation row, the new signal) – the strongest case for F3.
-- F5 compares the live reader with its frozen 0080 body (the definition the database held before 0208, taken from the
-- baseline commit of supabase/schema/functions/public.my_signals.sql) on the same state. The only edit to the frozen
-- text is a space in «private.evaluate_signals (org, false)», which PostgreSQL ignores, so the CGR-110 guard of
-- tests/unit does not read the frozen text as a call of this file (as pgTAP 213).
-- F6 (commit) needs a committing run: scripts/db-concurrency/sig-run-isolate.sh phase (c). F2: e2e. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(28);

-- Pinned clock (DST1 pattern): 12:00 Zurich today, so a visit 2 h ago lies on the same day whatever hour CI runs.
select set_config('navora.test_now',
  (((private.now() at time zone 'Europe/Zurich')::date + time '12:00') at time zone 'Europe/Zurich')::text, true);

-- CGR-110: this file holds the SIG1 evaluation lock of A and B (waiting, never skipping), so the local stack's pg_cron
-- job cannot make a poll's evaluation skip for the wrong reason. Advisory xact locks are re-entrant in this session.
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000011'));
select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('00000000-0000-4000-b000-000000000012'));
select is((select count(*)::int from pg_locks
           where locktype = 'advisory' and pid = pg_backend_pid() and granted and objsubid = 2
             and classid::text::bigint = (hashtext('navora.sig1')::bigint & 4294967295)
             and objid::text::bigint in ((hashtext('00000000-0000-4000-b000-000000000011')::bigint & 4294967295),
                                         (hashtext('00000000-0000-4000-b000-000000000012')::bigint & 4294967295))),
  2, 'CGR-110: this file holds the SIG1 evaluation lock of orgs A and B');

create function pg_temp.a() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000011'::uuid $$;
create function pg_temp.b() returns uuid language sql as $$ select '00000000-0000-4000-b000-000000000012'::uuid $$;
create function pg_temp.p(n int) returns text language sql as $$ select '00000000-0000-4000-a000-' || lpad(n::text, 12, '0') $$;
create function pg_temp.v(n int) returns uuid language sql immutable as $$
  select ('a2140000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.old() returns timestamptz language sql as $$ select timestamptz '2000-01-01 00:00+00' $$;
create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
-- A planned visit of p_org whose planned start is 2 h before now (Zurich wall time).
create function pg_temp.visit(p_n int, p_org uuid, p_team text, p_case uuid) returns void language sql as $$
  insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status, responsible_user_id)
  values (p_org, pg_temp.v(p_n), p_case, p_team::uuid,
          ((private.now() - interval '2 hours') at time zone 'Europe/Zurich')::date,
          ((private.now() - interval '2 hours') at time zone 'Europe/Zurich')::time(0), null, false, 'planned',
          pg_temp.p(902)::uuid)
$$;
create function pg_temp.case_b() returns uuid language sql as $$
  select id from public.cases where organization_id = '00000000-0000-4000-b000-000000000012' order by id limit 1 $$;

-- Fixture: …902 is a member of A and B; one open P1 signal per organisation, delivered to her.
insert into public.organization_memberships (organization_id, user_id, role) values (pg_temp.b(), pg_temp.p(902)::uuid, 'nurse');
insert into public.team_memberships (team_id, user_id, qualification)
  values ('00000000-0000-4000-a000-000000000151', pg_temp.p(902)::uuid, 'registered_nurse');
select pg_temp.visit(1, pg_temp.a(), '00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000208');
select pg_temp.visit(2, pg_temp.b(), '00000000-0000-4000-a000-000000000151', pg_temp.case_b());
select private.evaluate_signals('00000000-0000-4000-b000-000000000011', true);
select private.evaluate_signals('00000000-0000-4000-b000-000000000012', true);
select is((select array_agg(s.organization_id::text order by s.organization_id) from public.safety_signals s
           join public.signal_deliveries d on d.signal_id = s.id
           where s.visit_id in (pg_temp.v(1), pg_temp.v(2)) and s.ended_at is null and d.recipient_id = pg_temp.p(902)::uuid),
  array[pg_temp.a()::text, pg_temp.b()::text],
  'fixture: …902 has one open P1 signal in organisation A and one in organisation B');

-- The fault: raises after organisation A's evaluation has inserted a safety signal (A has written by then).
create function pg_temp.fault_after_write() returns trigger language plpgsql as $$
begin
  if new.organization_id = '00000000-0000-4000-b000-000000000011' then
    raise exception 'SIG-RUN-ISOLATE-F1 214: injected fault after org A wrote a signal';
  end if;
  return new;
end;
$$;
create function pg_temp.fault_cancel() returns trigger language plpgsql as $$
begin
  if new.organization_id = '00000000-0000-4000-b000-000000000011' then
    raise exception using errcode = 'query_canceled', message = 'SIG-RUN-ISOLATE-F1 214: injected 57014 in org A';
  end if;
  return new;
end;
$$;
-- State of both organisations without random ids: signals by visit and kind, deliveries by visit, recipient and reason,
-- the evaluation time per organisation.
create function pg_temp.snap(p_org uuid) returns jsonb language sql volatile as $$
  select jsonb_build_object(
    'signals', (select coalesce(jsonb_agg(x order by x), '[]') from (
                  select jsonb_build_array(s.visit_id, s.signal_kind, s.p1_at, s.ended_at, s.escalated_at) as x
                  from public.safety_signals s where s.organization_id = p_org) q),
    'deliveries', (select coalesce(jsonb_agg(x order by x), '[]') from (
                  select jsonb_build_array(d.visit_id, d.recipient_id, d.reason, d.signal_kind) as x
                  from public.signal_deliveries d where d.organization_id = p_org) q),
    'evaluated_at', (select to_jsonb(e.evaluated_at) from private.signal_evaluations e where e.organization_id = p_org))
$$;
-- One poll, rolled back afterwards. p_fault: null, 'write' (fault after A wrote) or 'cancel' (57014 in A).
-- p_def: a definition of public.my_signals to install first (F5), or null for the live one. p_end_a: end A's open signals
-- first (A has nothing open before the poll). Returns the reader's rows (in order, without signal ids) or its error,
-- and the state of A and B after the poll.
create function pg_temp.poll(p_user text, p_fault text, p_def text default null, p_end_a boolean default false)
returns jsonb language plpgsql as $$
declare r jsonb; rows jsonb; err text;
begin
  begin
    if p_def is not null then
      execute 'drop function public.my_signals()';
      execute p_def;
    end if;
    perform pg_temp.visit(3, pg_temp.a(), '00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000208');
    perform pg_temp.visit(4, pg_temp.b(), '00000000-0000-4000-a000-000000000151', pg_temp.case_b());
    if p_end_a then
      update public.care_visits set suspended_at = private.now() where id = pg_temp.v(1);
      update public.safety_signals set ended_at = private.now() where organization_id = pg_temp.a() and ended_at is null;
    end if;
    -- The poll evaluates (force = false): the last evaluation of A and B lies more than 15 s back.
    update private.signal_evaluations set evaluated_at = pg_temp.old() where organization_id in (pg_temp.a(), pg_temp.b());
    if p_fault = 'write' then
      create trigger zz_f1_214_fault after insert on public.safety_signals for each row execute function pg_temp.fault_after_write();
    elsif p_fault = 'cancel' then
      create trigger zz_f1_214_cancel before insert or update on private.signal_evaluations
        for each row execute function pg_temp.fault_cancel();
    end if;
    perform pg_temp.act_as(p_user);
    begin
      execute 'set local role authenticated';
      select coalesce(jsonb_agg(to_jsonb(m) - 'signal_id' - 'delivered_at' order by o), '[]') into rows
      from public.my_signals() with ordinality as m(signal_id, signal_kind, visit_id, visit_date, time_start, team_id,
           team_name, reason, delivered_at, p1_at, taken_by_me, taken_by_name, taken_at, outside_none,
           taken_by_qualification, taken_awaits_rn, watched_now, operations_outside_app, taker_access_ended,
           organization_id, not_current, o)
      ;
      execute 'reset role';
    exception when query_canceled then
      execute 'reset role';
      err := sqlstate;
    end;
    perform pg_temp.as_owner();
    r := jsonb_build_object('rows', rows, 'error', err, 'a', pg_temp.snap(pg_temp.a()), 'b', pg_temp.snap(pg_temp.b()));
    raise exception using errcode = 'NV214', message = 'SIG-RUN-ISOLATE-F1 214: roll back this poll';
  exception when sqlstate 'NV214' then null;
  end;
  return r;
end $$;
-- F5 only: the frozen definition returns 19 columns; read it with its own column list.
create function pg_temp.poll_frozen(p_user text, p_def text) returns jsonb language plpgsql as $$
declare r jsonb; rows jsonb;
begin
  begin
    execute 'drop function public.my_signals()';
    execute p_def;
    perform pg_temp.visit(3, pg_temp.a(), '00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000208');
    perform pg_temp.visit(4, pg_temp.b(), '00000000-0000-4000-a000-000000000151', pg_temp.case_b());
    update private.signal_evaluations set evaluated_at = pg_temp.old() where organization_id in (pg_temp.a(), pg_temp.b());
    perform pg_temp.act_as(p_user);
    execute 'set local role authenticated';
    execute $q$select coalesce(jsonb_agg(to_jsonb(m) - 'signal_id' - 'delivered_at' order by o), '[]')
      from public.my_signals() with ordinality as m(signal_id, signal_kind, visit_id, visit_date, time_start, team_id,
           team_name, reason, delivered_at, p1_at, taken_by_me, taken_by_name, taken_at, outside_none,
           taken_by_qualification, taken_awaits_rn, watched_now, operations_outside_app, taker_access_ended, o)$q$ into rows;
    execute 'reset role';
    perform pg_temp.as_owner();
    r := jsonb_build_object('rows', rows, 'a', pg_temp.snap(pg_temp.a()), 'b', pg_temp.snap(pg_temp.b()));
    raise exception using errcode = 'NV214', message = 'SIG-RUN-ISOLATE-F1 214: roll back this poll';
  exception when sqlstate 'NV214' then null;
  end;
  return r;
end $$;

-- The frozen pre-0208 definition (0080 body as the database held it; baseline file of public.my_signals).
create temp table frozen (def text);
insert into frozen values ($frozen$
CREATE OR REPLACE FUNCTION public.my_signals()
 RETURNS TABLE(signal_id uuid, signal_kind text, visit_id uuid, visit_date date, time_start time without time zone, team_id uuid, team_name text, reason text, delivered_at timestamp with time zone, p1_at timestamp with time zone, taken_by_me boolean, taken_by_name text, taken_at timestamp with time zone, outside_none boolean, taken_by_qualification text, taken_awaits_rn boolean, watched_now boolean, operations_outside_app boolean, taker_access_ended boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := (select auth.uid());
  org uuid;
begin
  if private.access_ended((select auth.uid())) then return; end if;  -- LEAVE1-3
  if uid is null then return; end if;
  for org in select distinct om.organization_id from public.organization_memberships om where om.user_id = uid loop
    perform private.evaluate_signals (org, false);
  end loop;
  return query
    select s.id, s.signal_kind, s.visit_id, v.visit_date, v.time_start, s.team_id, t.name, d.reason, d.created_at, s.p1_at,
           coalesce(tk.taker_id = uid and not tk.ended, false),
           case when tk.taker_id is not null and not tk.ended
                then coalesce(private.member_name(s.organization_id, tk.taker_id), 'Teammitglied') end,
           case when not tk.ended then tk.taken_at end,
           s.outside_none_at is not null,
           case when not tk.ended then tk.qualification end,
           (tk.taker_id is not null and not tk.ended and not tk.stops_escalation),
           private.watched_inside(s.organization_id, private.now()),   -- SIG2-C1 (1), ADR-082
           private.signal_step_outside_app(s.id, private.now()),       -- FUP1-2, ADR-084
           coalesce(tk.ended, false)                                   -- LEAVE1-14 (ADR-091), LEAVE1-C3 (ADR-093)
    from public.signal_deliveries d
    join public.safety_signals s on s.id = d.signal_id
    join public.care_visits v on v.id = s.visit_id
    join public.teams t on t.id = s.team_id
    left join lateral (select x.taker_id, x.taken_at, x.qualification, x.stops_escalation,
                              private.signal_take_lapsed(x.taker_id, x.access_seq, x.taken_at) as ended
                       from public.signal_takes x
                       where x.signal_id = s.id
                       order by private.signal_take_lapsed(x.taker_id, x.access_seq, x.taken_at),
                                x.stops_escalation desc, x.taken_at, x.id
                       limit 1) tk on true
    where d.recipient_id = uid and s.ended_at is null and private.is_org_member(d.organization_id)
    order by (tk.taker_id is null or tk.ended or not tk.stops_escalation) desc, d.created_at desc, s.id;
end;
$function$;
$frozen$);

create temp table polls (name text primary key, r jsonb);
insert into polls select 'clean', pg_temp.poll(pg_temp.p(902), null);
insert into polls select 'frozen', pg_temp.poll_frozen(pg_temp.p(902), (select def from frozen));
insert into polls select 'fault', pg_temp.poll(pg_temp.p(902), 'write');
insert into polls select 'fault_a_empty', pg_temp.poll(pg_temp.p(902), 'write', null, true);
insert into polls select 'clean_a_empty', pg_temp.poll(pg_temp.p(902), null, null, true);
insert into polls select 'cancel', pg_temp.poll(pg_temp.p(902), 'cancel');
insert into polls select 'fault_b_only', pg_temp.poll(pg_temp.p(903), 'write');
create function pg_temp.r(p_name text) returns jsonb language sql as $$ select r from polls where name = p_name $$;
-- Rows of one poll restricted to this file's visits (the seed has open signals of its own): «A1:false» = a signal row of
-- organisation A for fixture visit 1 with not_current false; «A:state:true» = a state row. Sorted by text, because rows
-- with the same delivery time are ordered by their random signal id; byte order (collate "C"), as CI and local
-- databases differ in their default collation.
create function pg_temp.shape(p_name text) returns text language sql as $$
  select coalesce(string_agg(t, ',' order by t collate "C"), '') from (
    select case (x ->> 'organization_id')::uuid when pg_temp.a() then 'A' when pg_temp.b() then 'B' else '?' end
           || case when x ->> 'visit_id' is null then ':state:' else right(x ->> 'visit_id', 1) || ':' end
           || (x ->> 'not_current') as t
    from jsonb_array_elements(pg_temp.r(p_name) -> 'rows') x
    where x ->> 'visit_id' is null or x ->> 'visit_id' like 'a2140000-%') q $$;
-- The marker over all rows of one poll (seed signals included): organisation letter -> distinct not_current values.
create function pg_temp.markers(p_name text) returns text language sql as $$
  select coalesce(string_agg(t, ',' order by t collate "C"), '') from (
    select distinct case (x ->> 'organization_id')::uuid when pg_temp.a() then 'A' when pg_temp.b() then 'B' else '?' end
           || '=' || (x ->> 'not_current') as t
    from jsonb_array_elements(pg_temp.r(p_name) -> 'rows') x where x ->> 'visit_id' is not null) q $$;
create function pg_temp.sorted(p_rows jsonb) returns jsonb language sql as $$
  select coalesce(jsonb_agg(x - 'o' order by x - 'o'), '[]') from jsonb_array_elements(p_rows) x $$;

-- F5: equivalence on the normal path ----------------------------------------------------------------------------------
select is(pg_temp.shape('clean'), 'A1:false,A3:false,B2:false,B4:false',
  'F5: with no fault the poll raises the new signal of each organisation and returns every signal row with not_current false');
select is((select count(*)::int from jsonb_array_elements(pg_temp.r('clean') -> 'rows') x where x ->> 'visit_id' is null), 0,
  'F5: with no fault there is no state row (seed signals included)');
select is(pg_temp.markers('clean'), 'A=false,B=false', 'F5: with no fault no row of any organisation is marked');
select is(pg_temp.sorted((select jsonb_agg(x - 'organization_id' - 'not_current')
                          from jsonb_array_elements(pg_temp.r('clean') -> 'rows') x)),
          pg_temp.sorted(pg_temp.r('frozen') -> 'rows'),
  'F5: with no fault the live reader returns the same rows as the frozen 0080 body (17 compared columns, seed signals included)');
select is(substring((select prosrc from pg_proc where oid = 'public.my_signals()'::regprocedure) from 'order by \(tk[^;]*;'),
          substring((select def from frozen) from 'order by \(tk[^;]*;'),
  'F5: the signal rows are sorted by the unchanged 0080 order by');
select ok(pg_temp.r('clean') -> 'a' = pg_temp.r('frozen') -> 'a' and pg_temp.r('clean') -> 'b' = pg_temp.r('frozen') -> 'b',
  'F5: with no fault the poll leaves the same signals, deliveries and evaluation times as the frozen 0080 body');

-- F1: open signals stay visible ---------------------------------------------------------------------------------------
select is(pg_temp.r('fault') ->> 'error', null, 'F1: with a fault in organisation A''s evaluation the read returns without error');
select is(pg_temp.shape('fault'), 'A1:true,A:state:true,B2:false,B4:false',
  'F1: A''s already open signal is returned marked not_current, B''s signals (incl. the one this poll raised) unmarked, plus one state row for A');
select is(pg_temp.markers('fault'), 'A=true,B=false',
  'F1: every row of A (seed signals included) is marked not_current, no row of B is');
select ok((select bool_and(x ->> 'visit_id' is null) from jsonb_array_elements(pg_temp.r('fault') -> 'rows') with ordinality e(x, o)
           where o > (select max(o) from jsonb_array_elements(pg_temp.r('fault') -> 'rows') with ordinality f(y, o) where y ->> 'visit_id' is not null)),
  'F1: the state rows come after every signal row (the open P1 cards keep their order)');
select is(pg_temp.shape('fault_a_empty'), 'A:state:true,B2:false,B4:false',
  'F1: when A has no open signal of this file and its evaluation fails, A still appears as a state row (never «nothing open» for A)');
select is(pg_temp.shape('clean_a_empty'), 'A3:false,B2:false,B4:false',
  'F1 control: the same state without the fault raises A''s new signal and has no state row');
select ok((select bool_and(x -> 'signal_kind' = 'null' and x -> 'team_id' = 'null' and x -> 'p1_at' = 'null'
                           and x -> 'reason' = 'null' and not (x ->> 'taken_by_me')::boolean)
           from jsonb_array_elements(pg_temp.r('fault') -> 'rows') x where x ->> 'visit_id' is null),
  'F1: the state row carries only the organisation and the marker (no kind, team, time, reason or take)');

-- F3: nothing half-written, others unaffected -------------------------------------------------------------------------
select is(pg_temp.r('fault') -> 'a' -> 'signals', (select jsonb_agg(x order by x) from (
            select jsonb_build_array(s.visit_id, s.signal_kind, s.p1_at, s.ended_at, s.escalated_at) as x
            from public.safety_signals s where s.organization_id = pg_temp.a()) q),
  'F3: A''s signal written before the fault is rolled back (A''s signals are those before the poll)');
select is(pg_temp.r('fault') -> 'a' -> 'evaluated_at', to_jsonb(pg_temp.old()),
  'F3: A''s evaluation row of the failed poll is rolled back (A is not recorded as evaluated)');
select is(pg_temp.r('fault') -> 'a' -> 'deliveries', (select jsonb_agg(x order by x) from (
            select jsonb_build_array(d.visit_id, d.recipient_id, d.reason, d.signal_kind) as x
            from public.signal_deliveries d where d.organization_id = pg_temp.a()) q),
  'F3: no delivery of A''s failed poll remains');
select is(pg_temp.r('fault') -> 'b', pg_temp.r('clean') -> 'b',
  'F3: B''s evaluation in the same call is identical to a call without the fault (signals, deliveries, evaluation time)');

-- F4: a statement timeout is not turned into a silent success ----------------------------------------------------------
select is(pg_temp.r('cancel') ->> 'error', '57014',
  'F4: a query_canceled (57014) in A''s evaluation still ends the whole read (the app shows S-1 «nicht geladen»)');
select is(pg_temp.r('cancel') -> 'rows', 'null'::jsonb, 'F4: the cancelled read returns no partial list');

-- F7: guards and negative cases --------------------------------------------------------------------------------------
select is(pg_temp.shape('fault_b_only'), '',
  'F7: a member of B only (…903) sees no row and no marker of A while A''s evaluation fails');
select is(pg_get_function_result('public.my_signals()'::regprocedure),
  'TABLE(signal_id uuid, signal_kind text, visit_id uuid, visit_date date, time_start time without time zone, team_id uuid, team_name text, reason text, delivered_at timestamp with time zone, p1_at timestamp with time zone, taken_by_me boolean, taken_by_name text, taken_at timestamp with time zone, outside_none boolean, taken_by_qualification text, taken_awaits_rn boolean, watched_now boolean, operations_outside_app boolean, taker_access_ended boolean, organization_id uuid, not_current boolean)',
  'F7: the return type is the 0080 type with organization_id and not_current added at the end');
select ok((select prosecdef and proconfig = array['search_path=""'] from pg_proc where oid = 'public.my_signals()'::regprocedure),
  'F7: security definer and an empty search_path kept');
select is(has_function_privilege('anon', 'public.my_signals()', 'execute'), false, 'F7: anon cannot execute my_signals');
select is(has_function_privilege('authenticated', 'public.my_signals()', 'execute'), true, 'F7: authenticated can execute my_signals');
select is((select count(*)::int from pg_proc where proname = 'my_signals'), 1, 'F7: exactly one my_signals');
select ok(position('signal_run_failures' in (select prosrc from pg_proc where oid = 'public.my_signals()'::regprocedure)) = 0,
  'F7: the poll neither writes nor reads private.signal_run_failures');

select * from finish();
rollback;
