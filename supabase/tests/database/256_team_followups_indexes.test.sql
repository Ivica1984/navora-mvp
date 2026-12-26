-- TEAM-FOLLOWUPS (founder order #3011; migration 20261021000248). Lifecycle-events index and TEAM-OVERLAP-INDEX (AUT-419).
-- Red on recovery/main 6251f1ae: the three indexes do not exist; the window reads use the single-column indexes and
-- filter the date after the key.
-- (1) Catalogue: the three indexes with their columns.
-- (2) Plans on a synthetic history: Testfall 08 (...208, Testteam Nord ...101) gets 2000 past visits; the two read
--     shapes of team_client_overlaps / client_overlap_visits use the composite index with the date in the index
--     condition. The lifecycle read uses its index. Sequential scans are off for the plan cases only, so the choice
--     between indexes is shown, not a table-size accident (the time on staging is measured after the merge).
-- (3) Output unchanged: team_client_overlaps returns the same rows as before the history was added (no new row).
-- Synthetic data, rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- (1) Catalogue.
select is((select indexdef from pg_indexes where schemaname = 'public' and indexname = 'case_lifecycle_events_case_kind_created_idx'),
          'CREATE INDEX case_lifecycle_events_case_kind_created_idx ON public.case_lifecycle_events USING btree (case_id, kind, created_at DESC)',
          'lifecycle index (case_id, kind, created_at desc) exists');
select is((select indexdef from pg_indexes where schemaname = 'public' and indexname = 'care_visits_team_date_idx'),
          'CREATE INDEX care_visits_team_date_idx ON public.care_visits USING btree (team_id, visit_date)',
          'AUT-419: care_visits (team_id, visit_date) exists');
select is((select indexdef from pg_indexes where schemaname = 'public' and indexname = 'care_visits_case_date_idx'),
          'CREATE INDEX care_visits_case_date_idx ON public.care_visits USING btree (case_id, visit_date)',
          'AUT-419: care_visits (case_id, visit_date) exists');

-- (3, before) What the read returns for Testteam Nord before the history is added, as a member (...902).
create function pg_temp.d() returns date language sql as $$ select (now() at time zone 'Europe/Zurich')::date $$;
create function pg_temp.overlaps() returns text language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-a000-000000000902', 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000902', true);
  select coalesce(string_agg(visit_id::text || '|' || visit_date, ',' order by visit_id), '') into r
  from public.team_client_overlaps('00000000-0000-4000-a000-000000000101', pg_temp.d(), pg_temp.d() + 13);
  return r;
end $$;
create temp table before_rows as select pg_temp.overlaps() as r;

-- (2) Synthetic history: 2000 past planned visits of Testfall 08 for Testteam Nord, one per day.
insert into public.care_visits (organization_id, case_id, team_id, visit_date, time_start, time_end, services_provided,
                                billable, status, planned_minutes_a)
select '00000000-0000-4000-b000-000000000011', '00000000-0000-4000-a000-000000000208', '00000000-0000-4000-a000-000000000101',
       pg_temp.d() - 30 - n, '06:00', '06:20', array['Grundpflege'], false, 'planned', 20
from generate_series(1, 2000) n;
analyze public.care_visits;
analyze public.case_lifecycle_events;

create function pg_temp.plan_of(p_sql text) returns text language plpgsql as $$
declare j json;
begin
  set local enable_seqscan = off;
  execute 'explain (costs off, format json) ' || p_sql into j;
  reset enable_seqscan;
  return j::text;
end $$;

select ok(pg_temp.plan_of($q$select x.id from public.care_visits x
            where x.team_id = '00000000-0000-4000-a000-000000000101'
              and x.visit_date between current_date and current_date + 13$q$) like '%care_visits_team_date_idx%',
          'AUT-419: the team window read uses (team_id, visit_date)');
select ok(pg_temp.plan_of($q$select x.id from public.care_visits x
            where x.team_id = '00000000-0000-4000-a000-000000000101'
              and x.visit_date between current_date and current_date + 13$q$) ~ '"(Index|Recheck) Cond": "[^"]*visit_date >= CURRENT_DATE'
          and pg_temp.plan_of($q$select x.id from public.care_visits x
            where x.team_id = '00000000-0000-4000-a000-000000000101'
              and x.visit_date between current_date and current_date + 13$q$) not like '%"Filter"%visit_date%',
          'AUT-419: the date bound is an index condition, not a filter after the key');
select ok(pg_temp.plan_of($q$select x.id from public.care_visits x
            where x.case_id = '00000000-0000-4000-a000-000000000208' and x.visit_date = current_date$q$) like '%care_visits_case_date_idx%',
          'AUT-419: the per-visit client read uses (case_id, visit_date)');
select ok(pg_temp.plan_of($q$select x.id from public.care_visits x
            where x.case_id = '00000000-0000-4000-a000-000000000208' and x.visit_date = current_date$q$) not like '%"Filter"%visit_date%',
          'AUT-419: no date filter after the case key');
select ok(pg_temp.plan_of($q$select e.created_at from public.case_lifecycle_events e
            where e.case_id = '00000000-0000-4000-a000-000000000208' and e.kind = 'close'
            order by e.created_at desc limit 1$q$) like '%case_lifecycle_events_case_kind_created_idx%',
          'lifecycle: «newest close event of a case» uses (case_id, kind, created_at desc)');
select ok(pg_temp.plan_of($q$select e.created_at from public.case_lifecycle_events e
            where e.case_id = '00000000-0000-4000-a000-000000000208' and e.kind = 'close'
            order by e.created_at desc limit 1$q$) not like '%"Sort"%',
          'lifecycle: no sort step (the index order serves «newest first»)');

-- (3, after) The history adds no row to the read (past days are outside the window): output unchanged.
select is(pg_temp.overlaps(), (select r from before_rows), 'output of team_client_overlaps unchanged by the history and the indexes');

select * from finish();
rollback;
