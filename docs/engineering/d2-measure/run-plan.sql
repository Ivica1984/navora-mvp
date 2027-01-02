-- D2 measurement including institution_plan(): fixture.sql + fixture-plan.sql, then the three readers. Rolled back.
-- The plan reader is wrapped in a WHERE on its result: an unused STABLE call in the select list of the counted
-- subquery is removed by the planner (a first attempt measured 0.1 ms and no callee calls).
\set ON_ERROR_STOP 1
begin;
\i docs/engineering/d2-measure/fixture.sql
\i docs/engineering/d2-measure/fixture-plan.sql
create function pg_temp.snap() returns table(f text, calls bigint, total double precision, self double precision) language sql as $$
  select n.nspname||'.'||p.proname, s.calls, s.total_time, s.self_time from pg_stat_xact_user_functions s
  join pg_proc p on p.oid = s.funcid join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','private') $$;
create temp table snaps (tag text, f text, calls bigint, total double precision, self double precision);
create temp table walls (tag text, ms numeric, rows bigint);
create function pg_temp.measure(tag text, uid text, q text) returns void language plpgsql as $$
declare t0 timestamptz; n bigint; begin
  insert into snaps select tag||':0', * from pg_temp.snap();
  perform pg_temp.act_as(uid);
  t0 := clock_timestamp();
  execute 'select count(*) from (' || q || ') z' into n;
  insert into walls values (tag, round(extract(epoch from clock_timestamp()-t0)*1000, 1), n);
  insert into snaps select tag||':1', * from pg_temp.snap();
  perform pg_temp.as_owner();
end $$;
\i docs/engineering/d2-measure/calls.sql
select pg_temp.measure('c_institution_plan_42d', '00000000-0000-4000-a000-0000000009e8',
  $q$select 1 where public.institution_plan('00000000-0000-4000-a000-0000000004c1', date '2026-12-01', date '2027-01-11') ->> 'result' = 'ok'$q$);
select pg_temp.measure('d_institution_plan_42d_again', '00000000-0000-4000-a000-0000000009e8',
  $q$select 1 where public.institution_plan('00000000-0000-4000-a000-0000000004c1', date '2026-12-01', date '2027-01-11') ->> 'result' = 'ok'$q$);
-- Sanity: the plan really carries the 42 gap orders and their cover.
select pg_temp.act_as('00000000-0000-4000-a000-0000000009e8');
select public.institution_plan('00000000-0000-4000-a000-0000000004c1', date '2026-12-01', date '2027-01-11') ->> 'result' plan_result;
select pg_temp.as_owner();
select * from walls;
select split_part(a.tag,':',1) reader, a.f, a.calls - coalesce(b.calls,0) calls, round((a.total - coalesce(b.total,0))::numeric,1) total_ms,
       round((a.self - coalesce(b.self,0))::numeric,1) self_ms
from snaps a left join snaps b on b.tag = split_part(a.tag,':',1)||':0' and b.f = a.f
where a.tag like '%:1' and a.calls - coalesce(b.calls,0) > 0
order by 1, 5 desc;
rollback;
