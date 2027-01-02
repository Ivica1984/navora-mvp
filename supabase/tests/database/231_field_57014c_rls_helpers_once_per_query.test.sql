-- FIELD-57014c C1 + C2 (brief docs/agents/briefs/FIELD-57014c.md, approved by po 2026-12-12 19:39; migration
-- 20261021000225). Same answer, less work per row:
--   C1  the 54 RLS policies on tables with the strict restrictive policy leave1_access_open use private.rls_<helper>
--       (same membership rule, without the per-row LEAVE1 check that the restrictive policy already makes per query);
--   C2  public.client_order_counts() reads the caller's client accounts once per call, not once per order.
--
-- Red first (probe #2509): section 1 (count, criterion 1) and section 6 (C2 count) fail on the base (the access check
-- grows by six per added visit in field_visits and by ten in field_notes; is_client_member runs once per order);
-- section 5 fails on the base because the rls_ helpers do not exist.
-- Criterion 1 deviation (reported to po on #2510): «constant» is not reachable by C1 alone. field_visits and field_notes
-- call security-definer functions per row (they run as the owner, bypass RLS and keep the checking helpers), so one
-- check per added visit (field_visits) and about four per added note (field_notes) remain; C1 removes the policies'
-- share, proved here as an upper bound per added row and as «fewer than with the old policies» in one transaction. Sections 2-4 (equality, LEAVE1 negatives, foreign readers) hold before and after: they prove that the
-- change keeps the answer.
--
-- Equality (criterion 2): every user below reads every table whose policy uses an rls_ helper (live catalogue), and the
-- two RLS read functions field_visits / field_notes, through `authenticated`, with the new policies; then, inside this
-- transaction only, the same policies are switched back to the old helpers (the old expressions are the new ones with
-- private.rls_ read as private.) and the same reads run again. Each read is compared as count plus an order-free hash of
-- the rows. The security-definer read models of criterion 2 (team_visit_alerts, team_case_assessments,
-- team_order_offers, client_orders) bypass RLS, so a policy cannot change them; they are compared the same way as a
-- check. my_signals() is volatile (it may evaluate signals) and is not called here.
-- Deterministic: call counts from pg_stat_xact_user_functions (track_functions = all, asserted first, as pgTAP 206 and
-- 229); no wall clock asserted. Fixture synthetic, rolled back.
--
-- Users: seed nurse …902 (registered nurse, Testteam Nord …101), care assistant …906 (Nord), coach …901, operations
-- …904, admin …905 (org A), admin …903 (org B). Synthetic users added here (org A unless said): …a231-…01 registered
-- nurse of Testteam Mitte …102 covering one Nord visit (reads_visit path); …02 the same, but her access has ended while
-- her cover row still exists (amendment A1); …03 care assistant of Nord whose access ended (member_access_events);
-- …04 care assistant of Nord whose contract ended yesterday; …05 care assistant of Nord whose contract starts in two
-- days; …06 a client member of a client account of org 019; …07 an account without any membership.
begin;
create extension if not exists pgtap with schema extensions;

select plan(42);

set local statement_timeout = '300s';

create function pg_temp.u(n text) returns uuid language sql immutable as $$
  select (case n when 'rn' then '00000000-0000-4000-a000-000000000902' when 'ca' then '00000000-0000-4000-a000-000000000906'
                 when 'coach' then '00000000-0000-4000-a000-000000000901' when 'ops' then '00000000-0000-4000-a000-000000000904'
                 when 'admin' then '00000000-0000-4000-a000-000000000905' when 'admin_b' then '00000000-0000-4000-a000-000000000903'
                 when 'cover' then '00000000-0000-4000-a231-000000000001' when 'cover_ended' then '00000000-0000-4000-a231-000000000002'
                 when 'ended' then '00000000-0000-4000-a231-000000000003' when 'contract_end' then '00000000-0000-4000-a231-000000000004'
                 when 'future' then '00000000-0000-4000-a231-000000000005' when 'client' then '00000000-0000-4000-a231-000000000006'
                 when 'outsider' then '00000000-0000-4000-a231-000000000007' end)::uuid
$$;
create function pg_temp.users() returns setof text language sql immutable as $$
  select unnest(array['rn', 'ca', 'coach', 'ops', 'admin', 'admin_b', 'cover', 'cover_ended', 'ended', 'contract_end',
                      'future', 'client', 'outsider']) $$;
create function pg_temp.v(n int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-e231-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.d1() returns date language sql stable as $$ select (private.at_zurich(private.now()))::date + 1 $$;
create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid::text, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
-- One read through `authenticated` as p_user: «count:hash» of the rows, order-free, or «error:<sqlstate>».
create function pg_temp.read(p_user text, p_sql text) returns text language plpgsql as $$
declare r text;
begin
  perform pg_temp.act_as(pg_temp.u(p_user));
  execute 'set local role authenticated';
  begin
    execute format('select count(*)::text || '':'' || coalesce(md5(string_agg(md5(x::text), '','' order by md5(x::text))), '''')'
                   ' from (%s) x', p_sql) into r;
  exception when others then
    r := 'error:' || sqlstate;
  end;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
end $$;
-- The reads compared: every table with a policy that uses an rls_ helper (live catalogue, read once before any policy
-- is switched back), with the columns `authenticated` may select (column grants apply; «select *» would be refused),
-- and the read models.
create temp table objs (obj text primary key, tbl text);
create function pg_temp.objects() returns setof text language sql stable as $$ select obj from objs order by obj $$;
create function pg_temp.table_read(t text) returns text language sql stable as $$
  select format('select %s from public.%I',
                coalesce((select string_agg(quote_ident(a.attname), ', ' order by a.attnum) from pg_attribute a
                          where a.attrelid = format('public.%I', t)::regclass and a.attnum > 0 and not a.attisdropped
                            and has_column_privilege('authenticated', a.attrelid, a.attnum, 'select')), '1 as no_column'), t) $$;
create function pg_temp.fill_objects() returns int language sql as $$
  insert into objs
  select pg_temp.table_read(t.tablename), t.tablename from (
    select distinct p.tablename from pg_policies p
    where p.schemaname = 'public' and coalesce(p.qual, '') || coalesce(p.with_check, '') like '%private.rls\_%') t
  union all
  select o, null from unnest(array[
    format('select * from public.field_visits(%L::date)', pg_temp.d1()),
    format('select * from public.field_visits(%L::date)', pg_temp.d1() - 1),
    format('select * from public.field_notes(%L::date)', pg_temp.d1()),
    'select * from public.team_visit_alerts()',
    'select * from public.team_case_assessments()',
    'select * from public.team_order_offers()',
    'select * from public.client_orders()']) o;
  select count(*)::int from objs $$;
create temp table snap (label text, who text, obj text, h text, primary key (label, who, obj));
create function pg_temp.h(p_label text, p_who text, p_tbl text) returns text language sql stable as $$
  select s.h from snap s join objs o on o.obj = s.obj where s.label = p_label and s.who = p_who and o.tbl = p_tbl $$;
create function pg_temp.snapshot(p_label text) returns void language plpgsql as $$
declare w text; o text;
begin
  for w in select pg_temp.users() loop
    for o in select pg_temp.objects() loop
      insert into snap values (p_label, w, o, pg_temp.read(w, o));
    end loop;
  end loop;
end $$;
-- Switch every rls_ policy back to the old helpers (test only; rolled back): the frozen «before» state.
create function pg_temp.policies_to_old() returns int language plpgsql as $$
declare p record; n int := 0;
begin
  for p in select tablename, policyname, qual, with_check from pg_policies
           where schemaname = 'public' and coalesce(qual, '') || coalesce(with_check, '') like '%private.rls\_%' loop
    if p.with_check is null then
      execute format('alter policy %I on public.%I using (%s)', p.policyname, p.tablename,
                     replace(p.qual, 'private.rls_', 'private.'));
    else
      execute format('alter policy %I on public.%I using (%s) with check (%s)', p.policyname, p.tablename,
                     replace(p.qual, 'private.rls_', 'private.'), replace(p.with_check, 'private.rls_', 'private.'));
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
create function pg_temp.calls(fn text) returns bigint language sql as $$
  select coalesce((select f.calls from pg_stat_xact_user_functions f where f.schemaname = 'private' and f.funcname = fn), 0) $$;
-- access_ended calls of one read through `authenticated` (the read's own rows are discarded).
create function pg_temp.access_calls(p_user text, p_sql text) returns bigint language plpgsql as $$
declare before bigint; n int;
begin
  before := pg_temp.calls('access_ended');
  perform pg_temp.act_as(pg_temp.u(p_user));
  execute 'set local role authenticated';
  execute format('select count(*)::int from (%s) x', p_sql) into n;
  execute 'reset role';
  perform pg_temp.as_owner();
  return pg_temp.calls('access_ended') - before;
end $$;
create function pg_temp.rows_of(p_user text, p_sql text) returns int language plpgsql as $$
declare n int;
begin
  perform pg_temp.act_as(pg_temp.u(p_user));
  execute 'set local role authenticated';
  execute format('select count(*)::int from (%s) x', p_sql) into n;
  execute 'reset role';
  perform pg_temp.as_owner();
  return n;
end $$;

-- 0. Measuring is on ------------------------------------------------------------------------------------------------
select is(current_setting('track_functions'), 'all', 'the db job sets track_functions = all, so the call counts below measure');

-- Fixture (as the table owner) -------------------------------------------------------------------------------------
insert into auth.users (id, email)
select pg_temp.u(w), 'f57014c-' || replace(w, '_', '-') || '@navora.test'
from unnest(array['cover', 'cover_ended', 'ended', 'contract_end', 'future', 'client', 'outsider']) w;
insert into public.organization_memberships (organization_id, user_id, role) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('cover'), 'nurse'),
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('cover_ended'), 'nurse'),
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('ended'), 'nurse'),
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('contract_end'), 'nurse'),
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('future'), 'nurse');
insert into public.team_memberships (team_id, user_id, qualification) values
  ('00000000-0000-4000-a000-000000000102', pg_temp.u('cover'), 'registered_nurse'),
  ('00000000-0000-4000-a000-000000000102', pg_temp.u('cover_ended'), 'registered_nurse'),
  ('00000000-0000-4000-a000-000000000101', pg_temp.u('ended'), 'care_assistant'),
  ('00000000-0000-4000-a000-000000000101', pg_temp.u('contract_end'), 'care_assistant'),
  ('00000000-0000-4000-a000-000000000101', pg_temp.u('future'), 'care_assistant');
insert into public.client_accounts (id, organization_id, display_name, client_kind) values
  ('00000000-0000-4000-a231-0000000000a1', '00000000-0000-4000-b000-000000000019', 'Haushalt 57014c (synthetisch)', 'household');
insert into public.client_account_members (client_account_id, user_id) values
  ('00000000-0000-4000-a231-0000000000a1', pg_temp.u('client'));

-- Nord visits on d1 (case 208): 1 and 2 are covered by Mitte nurses; 3 to 6 plain; visit events on 1 to 3.
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(i), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', pg_temp.d1(), time '06:00' + make_interval(mins => 40 * i),
       time '06:30' + make_interval(mins => 40 * i), false, 'planned'
from generate_series(1, 6) i;
update public.care_visits set covered_by = pg_temp.u('cover'), covered_at = private.now(),
       cover_team_id = '00000000-0000-4000-a000-000000000102' where id = pg_temp.v(1);
update public.care_visits set covered_by = pg_temp.u('cover_ended'), covered_at = private.now(),
       cover_team_id = '00000000-0000-4000-a000-000000000102' where id = pg_temp.v(2);
insert into public.visit_events (organization_id, visit_id, team_id, event_type, from_status, to_status, actor_id, occurred_at)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(i), '00000000-0000-4000-a000-000000000101', 'departed', 'planned',
       'on_the_way', pg_temp.u('rn'), private.now() - make_interval(mins => 10 * i)
from generate_series(1, 3) i;

-- Access ends (A1, criterion 3): an access event «ended», a contract end before today, a start date in the future.
insert into public.member_access_events (organization_id, user_id, kind, reason_code, actor_id) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('ended'), 'ended', 'employment_ended', pg_temp.u('admin')),
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('cover_ended'), 'ended', 'employment_ended', pg_temp.u('admin'));
insert into public.member_contract_events (organization_id, user_id, start_date, end_date, actor_id) values
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('contract_end'), null, pg_temp.d1() - 3, pg_temp.u('admin')),
  ('00000000-0000-4000-b000-000000000011', pg_temp.u('future'), pg_temp.d1() + 1, null, pg_temp.u('admin'));

select ok(private.access_ended(pg_temp.u('ended')) and private.access_ended(pg_temp.u('cover_ended'))
          and private.access_ended(pg_temp.u('contract_end')) and private.access_ended(pg_temp.u('future'))
          and not private.access_ended(pg_temp.u('cover')) and not private.access_ended(pg_temp.u('rn')),
          'fixture: the four leavers have ended access (event, contract end, start in the future); cover and rn are open');

-- 1. Criterion 1: field_visits / field_notes run the access check a constant number of times (red on the base) ----
create temp table cnt (k text primary key, n bigint);
insert into cnt values
  ('fv_rows_small', pg_temp.rows_of('rn', format('select * from public.field_visits(%L::date)', pg_temp.d1()))),
  ('fv_small', pg_temp.access_calls('rn', format('select * from public.field_visits(%L::date)', pg_temp.d1()))),
  ('fn_small', pg_temp.access_calls('rn', format('select * from public.field_notes(%L::date)', pg_temp.d1()))),
  ('tva_small', pg_temp.access_calls('rn', 'select * from public.team_visit_alerts()'));
insert into public.care_visits (organization_id, id, case_id, team_id, visit_date, time_start, time_end, billable, status)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(100 + i), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', pg_temp.d1(), time '12:00' + make_interval(mins => 5 * i),
       time '12:04' + make_interval(mins => 5 * i), false, 'planned'
from generate_series(1, 24) i;
insert into public.visit_observations (organization_id, visit_id, case_id, team_id, author_id, content, for_handover,
                                      idempotency_key)
select '00000000-0000-4000-b000-000000000011', pg_temp.v(100 + i), '00000000-0000-4000-a000-000000000208',
       '00000000-0000-4000-a000-000000000101', pg_temp.u('rn'), 'Synthetisch: FIELD-57014c Beobachtung ' || i, false,
       pg_temp.v(300 + i)
from generate_series(1, 24) i;
select is(pg_temp.rows_of('rn', format('select * from public.field_visits(%L::date)', pg_temp.d1())), (select n from cnt where k = 'fv_rows_small')::int + 24,
          'positive control: field_visits(d1) now returns 24 rows more for the Nord nurse');
insert into cnt values
  ('fv_large', pg_temp.access_calls('rn', format('select * from public.field_visits(%L::date)', pg_temp.d1()))),
  ('fn_large', pg_temp.access_calls('rn', format('select * from public.field_notes(%L::date)', pg_temp.d1()))),
  ('tva_large', pg_temp.access_calls('rn', 'select * from public.team_visit_alerts()'));
-- The policies' own per-row checks are gone. What still grows per row comes from security-definer functions that
-- field_visits / field_notes call per row (they bypass RLS and keep the checking helpers; brief finding, FIELD-57014c-C4).
-- Bound measured in CI on the base (#2509): field_visits +144 and field_notes +241 calls for these 24 rows.
select cmp_ok((select n from cnt where k = 'fv_large') - (select n from cnt where k = 'fv_small'), '<=', 24::bigint,
              'criterion 1: field_visits(d1) adds at most one access check per added visit (base: six)');
select cmp_ok((select n from cnt where k = 'fn_large') - (select n from cnt where k = 'fn_small'), '<=', 120::bigint,
              'criterion 1: field_notes(d1) adds at most five access checks per added visit with a note (base: ten)');
select is((select n from cnt where k = 'tva_large'), (select n from cnt where k = 'tva_small'),
          'criterion 1: team_visit_alerts() calls private.access_ended as often with 24 more visits');
select diag('access_ended calls per read (small / large): ' || (select string_agg(k || '=' || n, ' ' order by k) from cnt));
select diag('per-row security-definer calls in this transaction: ' || coalesce((select string_agg(f.funcname || '=' || f.calls, ' ' order by f.funcname)
            from pg_stat_xact_user_functions f where f.schemaname = 'private'
              and f.funcname in ('take_visit_place', 'observation_authorship', 'observation_qualification_missing', 'reads_visit',
                                 'is_org_member', 'is_team_member', 'has_org_role')), 'none'));

-- 5. Criterion 5: catalogue rule on the live catalogue (A2); read before section 2 switches policies back ----------------------------------------------------------
-- CGR-355 (a): every schema, not only public. The rls_ names are matched without regard to letter case.
create function pg_temp.policy_offenders() returns text language sql stable as $$
  select string_agg(p.schemaname || '.' || p.tablename || '.' || p.policyname, ', ' order by p.schemaname, p.tablename, p.policyname)
  from pg_policies p
  where coalesce(p.qual, '') || coalesce(p.with_check, '') ~* 'private\.rls_'
    and (p.roles <> '{authenticated}'::name[] or p.permissive <> 'PERMISSIVE'
         or not exists (select 1 from pg_policies l where l.schemaname = p.schemaname and l.tablename = p.tablename
                          and l.policyname = 'leave1_access_open' and l.permissive = 'RESTRICTIVE' and l.cmd = 'ALL'
                          and l.roles = '{authenticated}'::name[] and l.with_check is null
                          and l.qual = '(NOT ( SELECT private.access_ended(( SELECT auth.uid() AS uid)) AS access_ended))'))
$$;
select is(pg_temp.policy_offenders(), null,
          '5 (a, b): an rls_ helper appears only in a permissive policy to authenticated on a table with the strict leave1_access_open (every schema)');
select is((select string_agg(p.tablename || '.' || p.policyname, ', ' order by p.tablename, p.policyname)
           from pg_policies p
           where p.schemaname = 'public' and p.policyname <> 'leave1_access_open' and p.roles = '{authenticated}'::name[]
             and p.permissive = 'PERMISSIVE'
             and coalesce(p.qual, '') || coalesce(p.with_check, '')
                 ~ 'private\.(is_org_member|is_team_member|has_org_role|is_coordinator|is_intake_role|is_org_admin|reads_visit|reads_case)\('
             and exists (select 1 from pg_policies l where l.schemaname = p.schemaname and l.tablename = p.tablename
                           and l.policyname = 'leave1_access_open' and l.permissive = 'RESTRICTIVE' and l.cmd = 'ALL'
                           and l.roles = '{authenticated}'::name[] and l.with_check is null
                           and l.qual = '(NOT ( SELECT private.access_ended(( SELECT auth.uid() AS uid)) AS access_ended))')),
          null, '5: no permissive policy on a table with the strict leave1_access_open still uses a checking helper (uniform rule)');
select is((select string_agg(p.proname, ', ' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and p.proname like 'rls\_%'
             and (not p.prosecdef or not coalesce('search_path=""' = any (p.proconfig), false)
                  or has_function_privilege('anon', p.oid, 'execute')
                  or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
                  or not has_function_privilege('authenticated', p.oid, 'execute'))), null,
          '5 (c): every rls_ helper is security definer with search_path '''', executable by authenticated, not by anon or PUBLIC');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and p.proname like 'rls\_%'), 8, '5 (c): exactly the eight rls_ helpers exist');
-- 5 (d): the old helpers keep the access check, and each rls_ helper is its old helper without it (no rule drift).
select is((select string_agg(o.proname, ', ' order by o.proname) from pg_proc o join pg_namespace n on n.oid = o.pronamespace
           join pg_proc r on r.pronamespace = o.pronamespace and r.proname = 'rls_' || o.proname
           where n.nspname = 'private'
             and o.proname in ('is_org_member', 'is_team_member', 'has_org_role')
             and (o.prosrc <> replace(r.prosrc, E'\n  );\n', E'\n  ) and not private.access_ended((select auth.uid()));  -- LEAVE1-3\n')
                  or strpos(o.prosrc, 'not private.access_ended((select auth.uid()))') = 0)), null,
          '5 (d): is_org_member, is_team_member, has_org_role keep their LEAVE1 check; their rls_ twins differ by exactly that check');
select is((select string_agg(o.proname, ', ' order by o.proname) from pg_proc o join pg_namespace n on n.oid = o.pronamespace
           join pg_proc r on r.pronamespace = o.pronamespace and r.proname = 'rls_' || o.proname
           where n.nspname = 'private'
             and o.proname in ('is_coordinator', 'is_intake_role', 'is_org_admin', 'reads_visit', 'reads_case')
             and (replace(r.prosrc, 'private.rls_', 'private.') <> o.prosrc or strpos(r.prosrc, 'private.rls_') = 0)), null,
          '5 (d): every wrapper rls_ helper is its old helper with only the base helpers swapped for their rls_ twins');

-- 5 (A5, privacy guard, AUT-379 (e)): an rls_ helper skips the LEAVE1 check, so it may appear ONLY in a policy (5 (a)
-- restricts which ones). Live catalogue: no function body (other than the rls_ helpers themselves, which call each
-- other), view, materialized view, column default, check constraint, trigger or index may reference one. The helper
-- names are read from the catalogue, so a ninth rls_ helper is covered without editing this test. CGR-355 (b, c): the
-- names are matched without regard to letter case (~*), and rewrite rules are scanned too.
create function pg_temp.a5_offenders() returns text language sql stable as $$
  with h as (select '\m(' || string_agg(p.proname, '|') || ')\M' as re from pg_proc p
             join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname like 'rls\_%'),
  hit as (
    select 'function ' || n.nspname || '.' || p.proname as obj
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace, h
     where n.nspname not in ('information_schema') and n.nspname !~ '^pg_'
       and not (n.nspname = 'private' and p.proname like 'rls\_%')
       and (p.prosrc ~* h.re or coalesce(pg_get_function_sqlbody(p.oid), '') ~* h.re)
    union all
    select 'view ' || v.schemaname || '.' || v.viewname from pg_views v, h
     where v.schemaname not in ('information_schema') and v.schemaname !~ '^pg_' and v.definition ~* h.re
    union all
    select 'materialized view ' || v.schemaname || '.' || v.matviewname from pg_matviews v, h where v.definition ~* h.re
    union all
    select 'default ' || d.adrelid::regclass::text || '.' || d.adnum from pg_attrdef d, h
     where pg_get_expr(d.adbin, d.adrelid) ~* h.re
    union all
    select 'constraint ' || c.conname from pg_constraint c, h where c.contype = 'c' and pg_get_constraintdef(c.oid) ~* h.re
    union all
    select 'trigger ' || t.tgname from pg_trigger t, h where not t.tgisinternal and pg_get_triggerdef(t.oid) ~* h.re
    union all
    select 'index ' || i.indexrelid::regclass::text from pg_index i, h
     where (i.indexprs is not null or i.indpred is not null) and pg_get_indexdef(i.indexrelid) ~* h.re
    union all
    -- CGR-355 (c): rewrite rules (outside the system schemas)
    select 'rule ' || r.schemaname || '.' || r.tablename || '.' || r.rulename from pg_rules r, h
     where r.schemaname not in ('information_schema') and r.schemaname !~ '^pg_' and r.definition ~* h.re)
  select string_agg(obj, ', ' order by obj) from hit
$$;
select is(pg_temp.a5_offenders(), null,
          'A5: no function body, view, default, constraint, trigger or index references an rls_ helper (policies only)');
select cmp_ok((select count(*)::int from pg_policies where coalesce(qual, '') || coalesce(with_check, '') ~ '\mrls_'), '>=', 54,
              'A5 non-vacuous: the policies do use the rls_ helpers (the guard above reads a catalogue that has them)');
-- A5 non-vacuous: the guard detects a reference that is planted here (rolled back), in a function body and in a view.
create function public.a231_probe_fn(o uuid) returns boolean language sql stable set search_path to ''
  as $p$ select private.rls_is_org_member(o) $p$;
create view public.a231_probe_v as select private.rls_reads_case(null::uuid) as x;
select is(pg_temp.a5_offenders(), 'function public.a231_probe_fn, view public.a231_probe_v',
          'A5 non-vacuous: a planted function body and a planted view that call an rls_ helper are both reported');
drop view public.a231_probe_v;
drop function public.a231_probe_fn(uuid);
select is(pg_temp.a5_offenders(), null, 'A5: the planted probes are gone again');
-- CGR-355 (cra 2026-12-12, placed with FIELD-57014c-C4): (a) a policy outside schema public, (b) a reference written in
-- another letter case, (c) a rewrite rule must each be caught. Planted here and rolled back. (d) names built at run time
-- (dynamic SQL) cannot be found in the catalogue: a named limit, not tested.
create schema a231_probe;
create table a231_probe.t (o uuid);
alter table a231_probe.t enable row level security;
create policy a231_probe_p on a231_probe.t for select to authenticated using (private.rls_is_org_member(o));
create function public.a231_probe_case(o uuid) returns boolean language plpgsql stable set search_path to ''
  as $p$ begin return PRIVATE.RLS_IS_ORG_MEMBER(o); end $p$;
create table public.a231_probe_r (o uuid);
create rule a231_probe_rule as on insert to public.a231_probe_r do also select private.rls_is_team_member(new.o);
select is(pg_temp.policy_offenders(), 'a231_probe.t.a231_probe_p',
          'CGR-355 (a): a policy outside schema public that uses an rls_ helper without the strict leave1_access_open is reported');
select is(pg_temp.a5_offenders(), 'function public.a231_probe_case, rule public.a231_probe_r.a231_probe_rule',
          'CGR-355 (b, c): an upper-case reference in a function body and a rewrite rule that call an rls_ helper are reported');
drop rule a231_probe_rule on public.a231_probe_r;
drop table public.a231_probe_r;
drop function public.a231_probe_case(uuid);
drop schema a231_probe cascade;
select is(pg_temp.policy_offenders(), null, 'CGR-355: the planted probes are gone again');
-- A5 (b): every rls_ helper carries its validity sentence in the catalogue comment (fn-source keeps it in the canonical
-- file; the file header note comes from MANIFEST.json «note», so regeneration cannot drop either).
select is((select string_agg(p.proname, ', ' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and p.proname like 'rls\_%'
             and strpos(coalesce(obj_description(p.oid, 'pg_proc'), ''),
                        'Use it ONLY in a policy of a table that carries the strict restrictive policy leave1_access_open') = 0),
          null, 'A5 (b): all eight rls_ helpers carry the validity sentence (policy under the strict leave1_access_open only)');

-- 2. Criterion 2: the same answers with the new and the old policies --------------------------------------------------
select pg_temp.fill_objects();
select pg_temp.snapshot('new');
select cmp_ok(pg_temp.policies_to_old(), '>=', 54, 'test only: the rls_ policies are switched back to the old helpers');
select pg_temp.snapshot('old');
insert into cnt values
  ('fv_large_old', pg_temp.access_calls('rn', format('select * from public.field_visits(%L::date)', pg_temp.d1()))),
  ('fn_large_old', pg_temp.access_calls('rn', format('select * from public.field_notes(%L::date)', pg_temp.d1())));
select cmp_ok((select n from cnt where k = 'fv_large'), '<', (select n from cnt where k = 'fv_large_old'),
              'criterion 1: field_visits(d1) runs fewer access checks with the rls_ policies than with the old ones');
select cmp_ok((select n from cnt where k = 'fn_large'), '<', (select n from cnt where k = 'fn_large_old'),
              'criterion 1: field_notes(d1) runs fewer access checks with the rls_ policies than with the old ones');
select diag('access_ended calls at the large state, new / old policies: field_visits ' || (select n from cnt where k = 'fv_large')
            || ' / ' || (select n from cnt where k = 'fv_large_old') || ', field_notes ' || (select n from cnt where k = 'fn_large')
            || ' / ' || (select n from cnt where k = 'fn_large_old'));
select is((select count(*)::int from snap where label = 'new'), (select count(*)::int from snap where label = 'old'),
          'both snapshots read the same users and objects');
select is((select string_agg(n.who || ' ' || n.obj || ': new ' || n.h || ' old ' || o.h, E'\n' order by n.who, n.obj)
           from snap n join snap o on o.label = 'old' and o.who = n.who and o.obj = n.obj
           where n.label = 'new' and n.h is distinct from o.h), null,
          'criterion 2: every user reads the same rows from every changed table and read model, new versus old policies');
select is((select string_agg(who || ' ' || obj || ' ' || h, E'\n' order by who, obj) from snap
           where h like 'error:%' and obj not like '%()%' and obj not like '%(''%'), null,
          'non-vacuous: no table read is refused (column grants respected), so the equality compares rows');
-- Non-vacuous: the equality covers real rows on every access path.
select ok(pg_temp.h('new', 'rn', 'care_visits') ~ '^[1-9]',
          'non-vacuous: the Nord nurse reads care visits');
select ok(pg_temp.h('new', 'cover', 'visit_events') ~ '^[1-9]',
          'non-vacuous: the covering Mitte nurse reads the events of the visit she covers (reads_visit path)');
select ok(pg_temp.h('new', 'coach', 'cases') ~ '^[1-9]',
          'non-vacuous: the coach reads cases (coordinator path)');
select ok(pg_temp.h('new', 'ops', 'order_takes') ~ '^[0-9]+:',
          'non-vacuous: operations reads order_takes without an error (has_org_role path)');
select ok(pg_temp.h('new', 'admin', 'member_invitations') ~ '^[0-9]+:',
          'non-vacuous: the admin reads member_invitations without an error (is_org_admin path)');
select ok((select h from snap where label = 'new' and who = 'client' and obj = 'select * from public.client_orders()') ~ '^[0-9]+:',
          'non-vacuous: the client member reads client_orders() without an error');

-- 3. Criterion 3 and A1: a person whose access ended reads 0 rows from every changed table and read model ---------
select is((select string_agg(who || ' ' || obj || ' ' || h, E'\n' order by who, obj) from snap
           where label = 'new' and who in ('ended', 'contract_end', 'future', 'cover_ended') and h !~ '^0:' and h !~ '^error:'),
          null, 'criterion 3: the ended member, the passed contract end, the future start and the ended covering nurse read 0 rows everywhere');
select is(pg_temp.h('new', 'cover_ended', 'visit_events'), '0:',
          'A1: the covering nurse whose access ended reads none of the visit she still covers');

-- 4. Criterion 4: foreign team, foreign organisation, foreign client account, no membership -----------------------
select is(pg_temp.rows_of('admin_b', 'select 1 from public.care_visits where organization_id = ''00000000-0000-4000-b000-000000000011'''), 0,
          'criterion 4: the admin of org B reads no care visit of org A (her own organisation''s visits stay visible to her)');
select is((select string_agg(s.obj || ' ' || s.h, E'\n' order by s.obj) from snap s join objs o on o.obj = s.obj
           where s.label = 'new' and s.who = 'outsider' and s.h !~ '^0:' and s.h !~ '^error:'
             and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = o.tbl
                               and p.qual like '%(organization_id IS NULL)%')), null,
          'criterion 4: an account without any membership reads 0 rows everywhere, except the global settings rows (organization_id is null)');
select is(pg_temp.h('new', 'cover', 'visit_observations'), '0:',
          'criterion 4: the covering Mitte nurse reads no Nord observation (team-only table, unchanged)');

-- 6. C2: client_order_counts() checks membership once per account, not per order; same answer as before ----------
create function pg_temp.ref_client_order_counts()
 returns table(upcoming integer, recent_past integer, older integer)
 language sql stable security definer set search_path to ''
as $function$
  with clock as (select private.now() as at)
  select (count(*) filter (where p.ends_at >= k.at))::integer,
         (count(*) filter (where p.ends_at < k.at and p.ends_at >= k.at - interval '30 days'))::integer,
         (count(*) filter (where p.ends_at < k.at - interval '30 days'))::integer
  from clock k
  cross join public.partner_requests p
  where p.order_kind is not null and private.is_client_member(p.client_account_id)
    and not (select private.access_ended((select auth.uid())))
  having exists (select 1 from public.client_account_members m where m.user_id = (select auth.uid()))
     and not (select private.access_ended((select auth.uid())))
$function$;
grant execute on function pg_temp.ref_client_order_counts() to authenticated;
-- One order of the client account through the client command (as pgTAP 229), then 30 copies as the table owner.
create temp table made (r jsonb);
grant all on made to authenticated;
select pg_temp.act_as(pg_temp.u('client'));
set local role authenticated;
insert into made select public.confirm_client_order('00000000-0000-4000-a231-0000000000a1', pg_temp.d1() + 6, time '08:00',
  time '12:00', '4102', 'fage_efz', array['C1'], array['C1'], null, 'dddd0000-0000-4000-8231-000000000001'::uuid);
reset role;
select pg_temp.as_owner();
create temp table tpl as select * from public.partner_requests where id = (select (r ->> 'order_id')::uuid from made);
select ok((select count(*) from tpl) = 1, 'fixture: the client command created one order of the client account');
insert into public.partner_requests
select (jsonb_populate_record(b, jsonb_build_object('id', pg_temp.v(500 + i),
          'starts_at', b.starts_at + make_interval(days => i - 40), 'ends_at', b.ends_at + make_interval(days => i - 40)))).*
from tpl b, generate_series(1, 30) i;
create temp table c2 (k text primary key, n bigint, r text);
create function pg_temp.c2_read(p_user text, p_k text, p_sql text) returns void language plpgsql as $$
declare before bigint; r text;
begin
  before := pg_temp.calls('is_client_member');
  r := pg_temp.read(p_user, p_sql);
  insert into c2 values (p_k, pg_temp.calls('is_client_member') - before, r);
end $$;
select pg_temp.c2_read('client', 'new', 'select * from public.client_order_counts()');
select pg_temp.c2_read('client', 'ref', 'select * from pg_temp.ref_client_order_counts()');
-- The count must not depend on the plan. On the first C2 head (bd55468b) the uncorrelated IN was planned as a join and
-- is_client_member ran as a per-order filter under some statistics (eng 2026-12-12 22:30, local pg16 after an
-- autovacuum: 31 calls for 31 orders; 1 call with other statistics and in CI). The accounts are therefore read in a
-- MATERIALIZED CTE, which PostgreSQL evaluates once per call whatever the join plan; this is asserted on the body.
select ok(pg_get_functiondef('public.client_order_counts()'::regprocedure)
            ~ 'mine as materialized \(\s*select m\.client_account_id from public\.client_account_members m\s+where m\.user_id = \(select auth\.uid\(\)\) and private\.is_client_member\(m\.client_account_id\)\)'
          and pg_get_functiondef('public.client_order_counts()'::regprocedure) ~ 'p\.client_account_id in \(select mine\.client_account_id from mine\)',
          'criterion 6: client_order_counts() reads the caller''s accounts in a materialized CTE (once per call, plan-independent)');
select cmp_ok((select n from c2 where k = 'new'), '<=', 2::bigint,
              'criterion 6: client_order_counts() runs private.is_client_member at most twice for one account (base: once per order)');
select is((select r from c2 where k = 'new'), (select r from c2 where k = 'ref'),
          'criterion 6: client_order_counts() gives the client member the same counts as the frozen copy');
select is((select string_agg(w || ': ' || pg_temp.read(w, 'select * from public.client_order_counts()') || ' / '
                             || pg_temp.read(w, 'select * from pg_temp.ref_client_order_counts()'), E'\n' order by w)
           from pg_temp.users() w
           where pg_temp.read(w, 'select * from public.client_order_counts()')
                 is distinct from pg_temp.read(w, 'select * from pg_temp.ref_client_order_counts()')), null,
          'criterion 6: every other user (team members, leavers, outsider) gets the same answer from both');

select * from finish();
rollback;
