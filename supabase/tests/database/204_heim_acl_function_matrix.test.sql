-- HEIM-ACL brief criterion 1 (FE-148; migration 0202): every institution function stays closed to the two new roles
-- unless it is one of the five released ones, and none returns data to them silently.
--   * catalogue: exactly institution_plan and the four hand-edit commands name `station_lead` among public functions;
--     only institution_plan calls is_institution_member without a role list (= home-wide roles only);
--   * matrix: every other public.institution_* function, called by a station lead and by a staff member of the home
--     with the home's id, real rows of her own station for row-keyed arguments and NULL for the rest, answers
--     `rejected` (or raises 42501), never data; nothing is written (audit, assignments, absences, memberships).
-- Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

create temp table fns on commit drop as
  select p.oid, p.proname::text as name, pg_get_function_identity_arguments(p.oid) as args, pg_get_functiondef(p.oid) as def,
         p.prorettype::regtype::text as rettype
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname like 'institution\_%';
create temp table released (name text primary key) on commit drop;
insert into released values ('institution_plan'), ('institution_assign_staff'), ('institution_unassign_staff'),
                            ('institution_record_absence'), ('institution_remove_absence');

select plan(4 + 2 * (select count(*)::int from fns where name not in (select name from released)));

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  select set_config('request.jwt.claim.sub', uid, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('request.jwt.claims', '', true);
  select set_config('request.jwt.claim.sub', '', true);
$$;
-- Calls one function as one user with the home's id for p_institution_id, a real row of station A for every argument
-- named in `argval` (so a function keyed by a row reaches its role check), and NULL for every other argument; answers
-- the result as jsonb, or {sqlstate} when it raised.
create temp table argval (name text primary key, value text) on commit drop;
grant select on argval to authenticated;
create function pg_temp.call(p_user text, p_oid oid, p_inst uuid) returns jsonb language plpgsql as $$
declare
  argnames text[]; argtypes oid[]; parts text[] := '{}'; i int; q text; r jsonb; fname text;
begin
  select proargnames, proargtypes::oid[], proname into argnames, argtypes, fname from pg_proc where oid = p_oid;
  -- proargtypes is an oidvector (lower bound 0); proargnames is a text[] (lower bound 1).
  for i in 0 .. coalesce(array_length(argtypes, 1), 0) - 1 loop
    if argnames[i + 1] = 'p_institution_id' then parts := parts || format('%L::uuid', p_inst);
    elsif exists (select 1 from argval a where a.name = argnames[i + 1]) then
      parts := parts || format('%L::%s', (select a.value from argval a where a.name = argnames[i + 1]),
                               argtypes[array_lower(argtypes, 1) + i]::regtype);
    else parts := parts || format('null::%s', argtypes[array_lower(argtypes, 1) + i]::regtype); end if;
  end loop;
  q := format('select public.%I(%s)', fname, array_to_string(parts, ', '));
  q := format('select to_jsonb(x) from (%s) s(x)', q);
  perform pg_temp.act_as(p_user);
  execute 'set local role authenticated';
  execute q into r;
  execute 'reset role';
  perform pg_temp.as_owner();
  return r;
exception when others then
  execute 'reset role';
  perform pg_temp.as_owner();
  return jsonb_build_object('sqlstate', sqlstate);
end $$;
create function pg_temp.inst() returns uuid language sql as $$ select '00000000-0000-4000-a000-0000000004c1'::uuid $$;
create function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-4000-a204-0000000000' || n)::uuid $$;
create function pg_temp.refused(r jsonb) returns boolean language sql as $$
  select r ->> 'result' = 'rejected' or r ->> 'sqlstate' = '42501' or r is null or r = 'null'::jsonb
$$;

-- 01 station lead, 02 staff member of a station of the seed home.
insert into auth.users (id, email, email_confirmed_at) values
  (pg_temp.u('01'), 'sl.matrix@navora.test', private.now()), (pg_temp.u('02'), 'ma.matrix@navora.test', private.now());
insert into public.institution_stations (id, institution_id, name) values (pg_temp.u('11'), pg_temp.inst(), 'Matrix Station');
insert into public.institution_members (institution_id, user_id, role, station_id) values
  (pg_temp.inst(), pg_temp.u('01'), 'station_lead', pg_temp.u('11')), (pg_temp.inst(), pg_temp.u('02'), 'staff', pg_temp.u('11'));
-- Rows of the station lead's own station, so even a function keyed by a row id meets her station and must refuse her
-- by role (none of the matrix functions is released for her).
insert into public.institution_shift_types (id, institution_id, code, label, starts_at, ends_at) values
  (pg_temp.u('21'), pg_temp.inst(), 'MX', 'Matrix Frueh', '07:00', '15:30');
insert into public.institution_staff (id, institution_id, display_name, grade, home_station_id) values
  (pg_temp.u('31'), pg_temp.inst(), 'Matrix Person', 'fage_efz', pg_temp.u('11'));
insert into public.institution_assignments (id, institution_id, station_id, shift_type_id, work_date, staff_id) values
  (pg_temp.u('41'), pg_temp.inst(), pg_temp.u('11'), pg_temp.u('21'), (private.at_zurich(private.now()))::date + 400, pg_temp.u('31'));
insert into public.institution_absences (id, institution_id, staff_id, starts_on, ends_on) values
  (pg_temp.u('51'), pg_temp.inst(), pg_temp.u('31'), (private.at_zurich(private.now()))::date + 400, (private.at_zurich(private.now()))::date + 400);
insert into argval values ('p_station_id', pg_temp.u('11')::text), ('p_shift_type_id', pg_temp.u('21')::text),
  ('p_staff_id', pg_temp.u('31')::text), ('p_assignment_id', pg_temp.u('41')::text), ('p_absence_id', pg_temp.u('51')::text),
  ('p_absence_ids', format('{%s}', pg_temp.u('51'))), ('p_user_id', pg_temp.u('02')::text);

-- Catalogue ------------------------------------------------------------------------------------------------------------
select is((select array_agg(name order by name) from fns where def ~ 'is_institution_member\([^)]*''station_lead'''),
          (select array_agg(name order by name) from released),
          'exactly the five released functions admit the station lead in their membership check');
select is((select array_agg(name order by name) from fns where def ~ 'is_institution_member\(\s*p_institution_id\s*\)'),
          array['institution_plan'], 'only institution_plan uses the no-list membership check (home-wide roles only)');

-- Matrix ---------------------------------------------------------------------------------------------------------------
create temp table before on commit drop as select
  (select count(*) from public.institution_audit_events) as audit, (select count(*) from public.institution_assignments) as asg,
  (select count(*) from public.institution_absences) as abs, (select count(*) from public.institution_members) as mem;
create temp table answers on commit drop as
  select f.name, f.args, w.who, pg_temp.call(w.uid, f.oid, pg_temp.inst()) as r
  from fns f cross join (values ('station lead', pg_temp.u('01')::text), ('staff', pg_temp.u('02')::text)) w(who, uid)
  where f.name not in (select name from released);

select ok(pg_temp.refused(a.r), format('%s(%s) refuses the %s (answer %s)', a.name, a.args, a.who, coalesce(a.r::text, 'null')))
from answers a order by a.name, a.args, a.who;

select is((select row(count(*), 0, 0, 0)::text from public.institution_audit_events) ,
          (select row(b.audit, 0, 0, 0)::text from before b), 'the matrix wrote no audit event');
select ok((select count(*) from public.institution_assignments) = (select asg from before)
          and (select count(*) from public.institution_absences) = (select abs from before)
          and (select count(*) from public.institution_members) = (select mem from before),
          'the matrix wrote no assignment, absence or membership');

select * from finish();
rollback;
