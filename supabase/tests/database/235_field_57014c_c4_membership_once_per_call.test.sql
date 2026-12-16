-- FIELD-57014c-C4 (brief docs/agents/briefs/FIELD-57014c.md; contract = docs/engineering/FIELD-57014c_A4_WINDOW_SHARE.md
-- §7, approved by po 2026-12-13 03:39/04:39; built without waiting for the D2 merge under FE-166). Same answer, less work
-- per row: the security-definer /field and team read models read the caller's open organisations and teams ONCE per call
-- (the C2 pattern of client_order_counts(): a MATERIALIZED set of her own membership rows, filtered by the unchanged rule
-- private.is_org_member / private.is_team_member), not once per visit, note or alert row.
--
-- Section 1 (cost, deterministic, no wall clock): for each read model of the scope, the calls of the membership and
-- LEAVE1 helpers must NOT grow when 24 visits (12 with a handover note) are added to the nurse's day. RED on the base
-- (measured locally on the D2 head 85191e3b, pg16 harness, before any C4 change; CI is the record):
--   field_notes                access_ended +1537, is_org_member +768, is_team_member +768 (handover pairs x authorship)
--   field_since_last, field_quality, field_safety_alerts, field_safety_alert_history, field_door_notes
--                              access_ended +48, is_org_member +24, is_team_member +24 (reads_visit +24 where called)
--   team_open_visits           access_ended +48, is_org_member +24 (24 of the access checks from the QUAL1-10 step)
--   field_visits               access_ended +24, take_visit_place +24 (field_visits itself is invoker; RLS uses rls_)
-- Already constant on the base and kept constant (regression guard): field_countersign_queue, field_visit_status_notes,
-- team_visit_alerts, team_case_assessments, my_team_invoice_drafts.
-- Equality against frozen copies, LEAVE1 negatives and catalogue guards follow in pgTAP 236 (criterion «same rows, same
-- order»). Deterministic: pg_stat_xact_user_functions (track_functions = all, asserted first, as pgTAP 231 and 233).
-- Fixture synthetic, rolled back. Seed: nurse ...902 (registered nurse, Testteam Nord ...101, org ...011), case ...208.
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

set local statement_timeout = '300s';

create function pg_temp.v(n int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e235-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.d1() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date + 1 $$;
create function pg_temp.helpers() returns setof text language sql immutable as $$
  select unnest(array['access_ended', 'is_org_member', 'is_team_member', 'reads_visit', 'take_visit_place',
                      'observation_authorship', 'observation_qualification_missing', 'my_open_orgs', 'my_open_teams',
                      'observation_facts', 'take_visit_places']) $$;
create function pg_temp.calls(fn text) returns bigint language sql as $$
  select coalesce((select f.calls from pg_stat_xact_user_functions f where f.schemaname = 'private' and f.funcname = fn), 0) $$;
-- The reads of the scope, by name, for the test clock's day d1.
create function pg_temp.reads() returns table (name text, q text) language sql stable as $$
  values ('field_visits', format('select * from public.field_visits(%L::date)', pg_temp.d1())),
         ('field_since_last', format('select * from public.field_since_last(%L::date)', pg_temp.d1())),
         ('field_quality', format('select * from public.field_quality(%L::date)', pg_temp.d1())),
         ('field_safety_alerts', format('select * from public.field_safety_alerts(%L::date)', pg_temp.d1())),
         ('field_safety_alert_history', format('select * from public.field_safety_alert_history(%L::date)', pg_temp.d1())),
         ('field_door_notes', format('select * from public.field_door_notes(%L::date)', pg_temp.d1())),
         ('field_notes', format('select * from public.field_notes(%L::date)', pg_temp.d1())),
         ('team_open_visits', format('select * from public.team_open_visits(%L::date)', pg_temp.d1())),
         ('field_countersign_queue', 'select * from public.field_countersign_queue()'),
         ('field_visit_status_notes', format('select * from public.field_visit_status_notes(%L::date)', pg_temp.d1())),
         ('team_visit_alerts', 'select * from public.team_visit_alerts()'),
         ('team_case_assessments', 'select * from public.team_case_assessments()'),
         ('my_team_invoice_drafts', 'select * from public.my_team_invoice_drafts()') $$;

create temp table cnt (lbl text, name text, fn text, n bigint, rows_out int, primary key (lbl, name, fn));
-- One read through `authenticated` as the seed nurse; records the helper calls it caused and its row count. An error is
-- not swallowed: the test aborts, so a read that fails can never pass as «constant».
create function pg_temp.measure(p_lbl text) returns void language plpgsql as $$
declare r record; b bigint[]; h text[] := array(select pg_temp.helpers()); i int; n int;
begin
  for r in select * from pg_temp.reads() loop
    b := array(select pg_temp.calls(x) from unnest(h) x);
    perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-a000-000000000902',
                                                               'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000902', true);
    execute 'set local role authenticated';
    execute format('select count(*)::int from (%s) x', r.q) into n;
    execute 'reset role';
    perform set_config('request.jwt.claims', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    for i in 1 .. array_length(h, 1) loop
      insert into cnt values (p_lbl, r.name, h[i], pg_temp.calls(h[i]) - b[i], n);
    end loop;
  end loop;
end $$;
-- Growth of all membership / LEAVE1 helper calls of one read between the small and the large day.
create function pg_temp.growth(p_name text) returns text language sql as $$
  select coalesce(string_agg(l.fn || ' +' || (l.n - s.n), ', ' order by l.fn) filter (where l.n <> s.n), 'none')
  from cnt s join cnt l on l.name = s.name and l.fn = s.fn and l.lbl = 'large'
  where s.lbl = 'small' and s.name = p_name $$;
create function pg_temp.rows_of(p_lbl text, p_name text) returns int language sql as $$
  select max(rows_out) from cnt where lbl = p_lbl and name = p_name $$;

-- 0. Measuring is on --------------------------------------------------------------------------------------------------
select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

-- PGTAP-235-STABLE (po 2026-12-16): the count also depends on the plan PostgreSQL picks. New table statistics between the
-- two reads (autovacuum, or ANALYZE in another session) can change the plan and move a count by one although no row costs
-- more. ANALYZE and VACUUM need this lock, so the statistics of every table stay as they are until the rollback; reading
-- and writing are not held up. The comparison itself stays exact: no growth at all.
do $$ declare t text; begin
  select string_agg(c.oid::regclass::text, ', ' order by c.relname) into t
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p');
  execute 'lock table ' || t || ' in share update exclusive mode';
end $$;
select is((select count(*)::int from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
             and not exists (select 1 from pg_locks l where l.pid = pg_backend_pid() and l.relation = c.oid and l.granted
                             and l.mode = 'ShareUpdateExclusiveLock')),
          0, 'the statistics of every table stay fixed between the two reads');

-- Fixture (as the table owner): 6 Nord visits on d1, measured; then 24 more, 12 of them with a handover note.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(i), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', pg_temp.d1(), time '06:00' + make_interval(mins => 20 * i),
       time '06:15' + make_interval(mins => 20 * i), false, 'planned'
from generate_series(1, 6) i;
-- Two notes on the small day too (one for handover), so a once-per-call reader runs on both days and «no growth» compares
-- like with like (an empty day would skip it).
insert into public.visit_observations (organization_id, visit_id, case_id, team_id, author_id, content, for_handover,
                                      idempotency_key)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(i), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000902',
       'Synthetisch: FIELD-57014c-C4 Beobachtung klein ' || i, i = 2, pg_temp.v(200 + i)
from generate_series(1, 2) i;
select pg_temp.measure('small');
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(100 + i), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', pg_temp.d1(), time '12:00' + make_interval(mins => 5 * i),
       time '12:04' + make_interval(mins => 5 * i), false, 'planned'
from generate_series(1, 24) i;
insert into public.visit_observations (organization_id, visit_id, case_id, team_id, author_id, content, for_handover,
                                      idempotency_key)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(100 + i), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', '00000000-0000-4000-a000-000000000902',
       'Synthetisch: FIELD-57014c-C4 Beobachtung ' || i, i % 2 = 0, pg_temp.v(300 + i)
from generate_series(1, 24) i;
select pg_temp.measure('large');

-- Positive controls: the larger day really returns more rows, so «no growth» is not an empty read.
select cmp_ok(pg_temp.rows_of('large', 'field_visits'), '>=', pg_temp.rows_of('small', 'field_visits') + 24,
              'positive control: field_visits(d1) returns at least 24 rows more on the large day');
select cmp_ok(pg_temp.rows_of('large', 'field_notes'), '>', pg_temp.rows_of('small', 'field_notes') + 24,
              'positive control: field_notes(d1) returns the 24 notes plus handover rows on the large day');
select cmp_ok(pg_temp.rows_of('large', 'field_since_last'), '>', pg_temp.rows_of('small', 'field_since_last'),
              'positive control: field_since_last(d1) returns more rows on the large day');

-- 1. Cost: no membership / LEAVE1 helper call grows with the rows of the day (red on the base for the first eight) ----
select is(pg_temp.growth(n), 'none', 'C4: ' || n || ' calls the membership and LEAVE1 helpers as often with 24 more visits')
from unnest(array['field_visits', 'field_since_last', 'field_quality', 'field_safety_alerts', 'field_safety_alert_history',
                  'field_door_notes', 'field_notes', 'field_countersign_queue',
                  'field_visit_status_notes', 'team_visit_alerts', 'team_case_assessments', 'my_team_invoice_drafts']) n;

-- team_open_visits (a /team read): founder 2026-12-14 (relayed on #2563): also the QUAL1-10 step reads LEAVE1 once
-- (private.qual_may_perform_in_on with p_open = true after the reader's own LEAVE1-3 return), so nothing grows.
select is(pg_temp.growth('team_open_visits'), 'none',
          'C4: team_open_visits calls the membership and LEAVE1 helpers as often with 24 more visits (QUAL1-10 step included)');
-- 2. Scope 2: client_orders() reads the caller's client accounts once per call (C2 shape), plan-independent ------------
insert into auth.users (id, email) values ('00000000-0000-4000-a235-000000000006', 'f57014c4-235-client@navora.test');
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  ('00000000-0000-4000-a235-0000000000a1', '00000000-0000-4000-b000-000000000019', 'Haushalt 235 (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values
  ('00000000-0000-4000-a235-0000000000a1', '00000000-0000-4000-a235-000000000006');
create temp table made (r jsonb);
grant all on made to authenticated;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-a235-000000000006', 'role', 'authenticated')::text, true);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a235-000000000006', true);
set local role authenticated;
insert into made select public.confirm_client_order('00000000-0000-4000-a235-0000000000a1', pg_temp.d1() + 6, time '08:00',
  time '12:00', '4102', 'fage_efz', array['C1'], array['C1'], null, 'dddd0000-0000-4000-8235-000000000001'::uuid);
-- one order, then 30 more (copies as the table owner, as pgTAP 231 section 6)
create temp table cl (k text primary key, n bigint, rows_out int);
grant all on cl to authenticated;
insert into cl select 'one', 0, count(*) from public.client_orders();
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claim.sub', '', true);
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.v(500 + i),
          'starts_at', b.starts_at + make_interval(days => i), 'ends_at', b.ends_at + make_interval(days => i)))).*
from public.partner_requests b, generate_series(1, 30) i
where b.id = (select (r ->> 'order_id')::uuid from made);
create function pg_temp.client_calls() returns bigint language plpgsql as $$
declare before bigint := pg_temp.calls('is_client_member'); n int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-a235-000000000006', 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-a235-000000000006', true);
  execute 'set local role authenticated';
  select count(*) into n from public.client_orders();
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  insert into cl values ('many', pg_temp.calls('is_client_member') - before, n);
  return pg_temp.calls('is_client_member') - before;
end $$;
select cmp_ok(pg_temp.client_calls(), '<=', 1::bigint,
              'C4 scope 2: client_orders() checks the client membership at most once (one account) for 31 orders');
select ok((select rows_out from cl where k = 'many') = (select rows_out from cl where k = 'one') + 30
          and pg_get_functiondef('public.client_orders()'::regprocedure)
                ~ 'mine as materialized \(\s*select m\.client_account_id from public\.client_account_members m\s+where m\.user_id = \(select auth\.uid\(\)\) and private\.is_client_member\(m\.client_account_id\)\)'
          and pg_get_functiondef('public.client_orders()'::regprocedure) ~ 'p\.client_account_id in \(select mine\.client_account_id from mine\)',
          'C4 scope 2: client_orders() returns all 31 orders and reads the accounts in a materialized CTE (plan-independent)');

select diag('helper calls per read (small -> large): ' || (
  select string_agg(s.name || '.' || s.fn || ' ' || s.n || '->' || l.n, ' ' order by s.name, s.fn)
  from cnt s join cnt l on l.name = s.name and l.fn = s.fn and l.lbl = 'large'
  where s.lbl = 'small' and (s.n > 0 or l.n > 0)));

select * from finish();
rollback;
