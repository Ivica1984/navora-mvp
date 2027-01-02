-- READ-RETRY (brief docs/agents/briefs/READ-RETRY.md, ADR-253): the fixed list of functions whose call the app repeats
-- once after a lost connection holds only functions that cannot write. Catalogue reads and probe functions inside this
-- transaction; rolled back. No rule, function or grant changes.
--
-- `stable` alone is no proof: PostgreSQL refuses a write only in the body of a non-volatile function itself (checked
-- below), but such a function may call a volatile one that writes. So the proof has two parts:
--   (1) every listed function is stable or immutable;
--   (2) every function it can reach is stable or immutable too, built-in functions included (nextval, set_config,
--       pg_notify … are volatile), and no reached body runs dynamic SQL, which could hide a call.
-- Then every statement on the whole way runs in a body in which PostgreSQL refuses writes.
--
-- How «can reach» is read: every word followed by «(» in a function body (comments included) counts as a call of every
-- function of that name; a function in a schema that is on no search path here (storage, realtime, …) can be called only
-- with its schema in front, so there `schema.name(` is required. Argument defaults come from pg_depend; functions used by any RLS policy or view
-- are reached by every read. This names too many functions rather than too few (fails closed).
-- Not followed: functions of the pgtap extension (test tool; its names `is` and `plan` are also words in our bodies).
-- The same list is in src/lib/supabase/repeatable-reads.ts; tests/unit/read-retry-list.test.ts keeps both equal.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

create temp table listed(fn text primary key);
insert into listed(fn) values
  ('active_safety_alert_categories'),
  ('admin_exception_rules'),
  ('admin_members'),
  ('admin_response_deadlines'),
  ('agent_stop_lookback'),
  ('agent_stop_measures'),
  ('client_order_counts'),
  ('client_orders'),
  ('continuity_by_case'),
  ('contract_end_handover'),
  ('cover_offers'),
  ('day_plan'),
  ('day_plan_load'),
  ('field_countersign_queue'),
  ('field_door_notes'),
  ('field_look_back_seen'),
  ('field_notes'),
  ('field_quality'),
  ('field_reports'),
  ('field_returned_reports'),
  ('field_safety_alert_history'),
  ('field_safety_alerts'),
  ('field_since_last'),
  ('field_visit_status_notes'),
  ('field_visits'),
  ('institution_access_list'),
  ('institution_draft_proposal'),
  ('institution_draft_run_refusals'),
  ('institution_plan'),
  ('institution_preview_gap_order'),
  ('institution_rule_notes'),
  ('intake_cases'),
  ('linkable_cases'),
  ('member_open_reports'),
  ('my_access_state'),
  ('my_assessments_to_confirm'),
  ('my_client_accounts'),
  ('my_contract_end'),
  ('my_covers'),
  ('my_institutions'),
  ('my_push_state'),
  ('my_signal_run_state'),
  ('my_team_reach'),
  ('my_unexported_working_days'),
  ('my_working_day'),
  ('my_working_day_versions'),
  ('my_working_time_notice'),
  ('open_day_plan_lines'),
  ('open_suggestions'),
  ('operations_exceptions'),
  ('ops_case_lifecycle'),
  ('pilot_hypotheses'),
  ('pilot_kpis'),
  ('pilot_step_spans'),
  ('plan3_team_measures'),
  ('record_lookback_lines'),
  ('signal_evaluator_health'),
  ('signal_run_delay'),
  ('team_absences'),
  ('team_case_assessments'),
  ('team_case_lifecycle'),
  ('team_cases'),
  ('team_client_overlaps'),
  ('team_day_proposal_state'),
  ('team_lookback_stops'),
  ('team_offers'),
  ('team_open_reports'),
  ('team_open_visits'),
  ('team_order_offers'),
  ('team_plan_night_state'),
  ('team_plan_status'),
  ('team_push_status'),
  ('team_successor_items'),
  ('team_take_candidates'),
  ('team_visit_alerts'),
  ('team_visit_overlaps'),
  ('team_week_plan'),
  ('unmapped_regions'),
  ('value_provenance'),
  ('visits_outside_watched_hours');

create function pg_temp.bodies() returns table(oid oid, body text) language sql stable as $$
  select p.oid, p.prosrc || coalesce(pg_get_function_sqlbody(p.oid), '')
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg\_%'
    and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
$$;

-- Every function reachable from the named public functions, the RLS policies and the views.
create function pg_temp.reached(p_roots text[]) returns table(oid oid) language sql stable as $$
  with recursive
  callable as (
    select p.oid, p.proname::text as name, n.nspname::text as nsp,
           n.nspname in ('public', 'private', 'auth', 'extensions', 'pg_catalog') as by_name_alone
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where not exists (
      select 1 from pg_depend d join pg_extension e on e.oid = d.refobjid
      where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e'
        and d.refclassid = 'pg_extension'::regclass and e.extname = 'pgtap')
  ),
  words as materialized (
    select distinct b.oid, lower(m[1]) as nsp, lower(m[2]) as name
    from pg_temp.bodies() b
    cross join lateral regexp_matches(b.body, '(?:([A-Za-z_][A-Za-z0-9_$]*)"?\s*\.\s*"?)?([A-Za-z_][A-Za-z0-9_$]*)"?\s*\(', 'g') as m
  ),
  calls as materialized (
    select w.oid as caller, c.oid as callee from words w join callable c
      on c.name = w.name and (c.by_name_alone or c.nsp = w.nsp)
    union
    select d.objid, d.refobjid from pg_depend d
    where d.classid = 'pg_proc'::regclass and d.refclassid = 'pg_proc'::regclass
  ),
  walk as (
    select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any (p_roots)
    union
    select d.refobjid from pg_depend d
    where d.refclassid = 'pg_proc'::regclass
      and (d.classid = 'pg_policy'::regclass
           or (d.classid = 'pg_rewrite'::regclass and d.objid in (
                 select w.oid from pg_rewrite w join pg_class c on c.oid = w.ev_class
                 where c.relnamespace in ('public'::regnamespace, 'private'::regnamespace))))
    union
    select c.callee from walk join calls c on c.caller = walk.oid
  )
  select walk.oid from walk
$$;

create function pg_temp.volatile_reached(p_roots text[]) returns text language sql stable as $$
  select coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text), '')
  from pg_temp.reached(p_roots) r join pg_proc p on p.oid = r.oid where p.provolatile = 'v'
$$;

-- Whole-line comments are left out here only: the word also stands in one («no app role may execute this»).
create function pg_temp.dynamic_reached(p_roots text[]) returns text language sql stable as $$
  select coalesce(string_agg(b.oid::regprocedure::text, ', ' order by b.oid::regprocedure::text), '')
  from pg_temp.reached(p_roots) r join pg_temp.bodies() b on b.oid = r.oid
  where regexp_replace(b.body, '(^|\n)[ \t]*--[^\n]*', '\1', 'g') ~* '\mexecute\M'
$$;

-- The list ------------------------------------------------------------------------------------------------------------
select is((select count(*)::int from listed), 80, 'the list holds 80 functions');
select is(
  (select coalesce(string_agg(l.fn, ', '), '') from listed l
   where (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = l.fn) <> 1),
  '', 'every listed name is exactly one function in public (no overload could be reached under the same name)');
select is(
  (select coalesce(string_agg(l.fn, ', '), '') from listed l join pg_proc p on p.proname = l.fn
   where p.pronamespace = 'public'::regnamespace and p.provolatile = 'v'),
  '', 'every listed function is stable or immutable');
select is(pg_temp.volatile_reached((select array_agg(fn) from listed)), '',
  'no listed function can reach a volatile function, directly or through others, policies or views');
select is(pg_temp.dynamic_reached((select array_agg(fn) from listed)), '',
  'no listed function can reach a body with dynamic SQL');
select is(
  (select count(*)::int from listed
   where fn in ('my_signals', 'sync_exceptions', 'sync_cover_offers', 'agent_health', 'team_admissions',
                'admin_team_admissions', 'record_aux_list_failure', 'record_push_tap', 'refresh_team_plans')),
  0, 'reads that also write are not on the list');

-- Nothing else can call a function unseen -------------------------------------------------------------------------------
select is(
  (select count(*)::int from pg_operator o
   where o.oprnamespace in ('public'::regnamespace, 'private'::regnamespace)),
  0, 'no own operator exists that could call a function without naming it');
select is(
  (select count(*)::int from pg_cast c join pg_proc p on p.oid = c.castfunc
   where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)),
  0, 'no own cast exists that could call a function without naming it');

-- The check is not empty and does report ------------------------------------------------------------------------------
select cmp_ok((select count(*)::int from pg_temp.reached((select array_agg(fn) from listed))), '>', 200,
  'control: the walk reaches several hundred functions');
select ok((select count(*) from pg_temp.reached(array['team_case_assessments']) r
           where r.oid = 'private.access_ended(uuid)'::regprocedure) = 1,
  'control: a function used inside a listed read is reached');

create table private.read_retry_probe(n int);
create function private.read_retry_writer() returns int language plpgsql volatile as
  $$ begin insert into private.read_retry_probe values (1); return 1; end $$;
create function private.read_retry_middle() returns int language sql stable as $$ select private.read_retry_writer() $$;
create function public.read_retry_hidden_write() returns int language sql stable as $$ select private.read_retry_middle() $$;
create function public.read_retry_dynamic() returns int language plpgsql stable as
  $$ declare n int; begin execute 'select private.read_' || 'retry_writer()' into n; return n; end $$;
create function public.read_retry_direct() returns int language plpgsql stable as
  $$ begin insert into private.read_retry_probe values (1); return 1; end $$;

select is(pg_temp.volatile_reached(array['read_retry_hidden_write']), 'private.read_retry_writer()',
  'probe: a stable function that writes two calls further down is reported');
create schema read_retry_other;
create function read_retry_other.writer() returns int language sql volatile as
  $$ insert into private.read_retry_probe values (2) returning n $$;
create function public.read_retry_other_schema() returns int language sql stable as $$ select read_retry_other.writer() $$;
select is(pg_temp.volatile_reached(array['read_retry_other_schema']), 'read_retry_other.writer()',
  'probe: a write in a function of any other schema, called with its schema, is reported');
select is(pg_temp.dynamic_reached(array['read_retry_dynamic']), 'read_retry_dynamic()',
  'probe: a stable function with dynamic SQL is reported');
select lives_ok('select public.read_retry_hidden_write()',
  'premise: PostgreSQL itself does not stop a stable function from writing through a volatile one');
select is((select count(*)::int from private.read_retry_probe), 1, 'premise: that write was stored');
select throws_ok('select public.read_retry_direct()', '0A000', null,
  'premise: PostgreSQL refuses a write in the body of a non-volatile function');
select is(pg_temp.volatile_reached(array['my_signals']) <> '', true,
  'control: my_signals, which is not on the list, is reported');

select * from finish();
rollback;
