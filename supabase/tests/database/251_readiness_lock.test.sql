-- READINESS-LOCK (ADR-285, CGR-409 gap 1, AUT-424; brief READINESS-LOCK.md; migration 0242): the two readiness writers
-- update_case_intake and link_returning_referral (resume) take the case pause lock exclusive, after their right check, so a
-- caller without the right never holds a foreign case's lock. The crossings need two sessions:
-- scripts/db-concurrency/pause-move-f2.sh case 4 and scripts/db-concurrency/readiness-lock.sh (`db` job).
--   A kept guards (catalogue) · B a refused or foreign call holds no pause lock · C the allowed call holds it exclusive (so
--   B can not pass vacuously)
-- Users: IA (admin of org A), NB (nurse of org B), IB (admin of org B). Synthetic data only; rolled back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

create function pg_temp.id(n text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-a251-0000000000' || n)::uuid $$;

set local session_replication_role = replica;
insert into public.organizations (id, name) values (pg_temp.id('a0'), 'Synth Org A READINESS-LOCK'), (pg_temp.id('b0'), 'Synth Org B READINESS-LOCK');
insert into auth.users (id, aud, role, email)
  select pg_temp.id(n), 'authenticated', 'authenticated', 'readiness-lock-' || n || '.fixture@navora.test' from unnest(array['1a', '2b', '3b']) n;
insert into public.organization_memberships (organization_id, user_id, role) values
  (pg_temp.id('a0'), pg_temp.id('1a'), 'admin'), (pg_temp.id('b0'), pg_temp.id('2b'), 'nurse'), (pg_temp.id('b0'), pg_temp.id('3b'), 'admin');
insert into public.cases (organization_id, id, name, first_name, last_name, region, status, urgency, medical_order_status,
                          insurer_name, insurance_type, lifecycle)
  values (pg_temp.id('a0'), pg_temp.id('ca'), 'Synth A', 'Synth', 'A', 'Basel', 'laufend', 'mittel', 'present', 'Synth Kasse', 'KVG', 'paused'),
         (pg_temp.id('b0'), pg_temp.id('cb'), 'Synth B', 'Synth', 'B', 'Basel', 'laufend', 'mittel', 'present', 'Synth Kasse', 'KVG', 'paused');
insert into public.partner_requests (organization_id, id, partner_name, partner_type, region, urgency, request_title, need_summary,
                                     requested_services, status)
  values (pg_temp.id('a0'), pg_temp.id('da'), 'Synth Spital', 'Spital', 'Basel', 'mittel', 'Synth Rückkehr', 'Synthetisch',
          array['Grundpflege'], 'open');
set local session_replication_role = origin;

-- «exclusive», «shared» or «no»: the case_pause advisory lock of this backend on the case.
create function pg_temp.pause_lock(c uuid) returns text language sql volatile as $$
  select coalesce((select case l.mode when 'ExclusiveLock' then 'exclusive' else 'shared' end
                   from pg_locks l
                   where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.granted
                     and ((l.classid::bigint << 32) | l.objid::bigint) = hashtextextended('case_pause:' || c::text, 0)
                   limit 1), 'no') $$;
-- Runs one command as `actor` in a block that is undone, and answers «<result> · pause lock <exclusive|shared|no>» for case c.
create function pg_temp.run(actor uuid, command text, c uuid) returns text language plpgsql as $$
declare res text;
begin
  if pg_temp.pause_lock(c) <> 'no' then return 'the test itself holds the lock'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', actor, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', actor::text, true);
  set local role authenticated;
  execute 'select (' || command || ')::text' into res;
  reset role;
  raise exception using errcode = 'P0099',
    message = coalesce(res::jsonb ->> 'result', 'null') || ' · pause lock ' || pg_temp.pause_lock(c);
exception when sqlstate 'P0099' then return sqlerrm;
end $$;
create function pg_temp.intake(c uuid) returns text language sql as $$
  select format('public.update_case_intake(%L, %L::jsonb, gen_random_uuid(), %L)', c, '{"insurer_name": ""}', 'Synthetischer Grund') $$;
create function pg_temp.link(c uuid) returns text language sql as $$
  select format('public.link_returning_referral(%L, %L, %L, %L, %L, true, %L::jsonb, gen_random_uuid())',
                pg_temp.id('da'), c, 'Synthetische Rückkehr', 'Synth', 'A', '{"insurer_name": ""}') $$;

-- A. Kept guards.
select ok(p.prosecdef and p.proconfig = array['search_path=""'], 'A: ' || p.oid::regprocedure::text || ' stays security definer, search_path empty')
from pg_proc p where p.oid in ('public.update_case_intake(uuid,jsonb,uuid,text)'::regprocedure,
                               'public.link_returning_referral(uuid,uuid,text,text,text,boolean,jsonb,uuid)'::regprocedure);
select ok(not has_function_privilege('anon', f, 'execute'), 'A: anon may not run ' || f)
from unnest(array['public.update_case_intake(uuid,jsonb,uuid,text)',
                  'public.link_returning_referral(uuid,uuid,text,text,text,boolean,jsonb,uuid)']) f;
select ok(not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                      where p.oid = 'private.lock_case_pause(uuid,boolean)'::regprocedure and a.privilege_type = 'EXECUTE'
                        and (a.grantee = 0 or a.grantee in (select oid from pg_roles where rolname in ('anon', 'authenticated', 'service_role')))),
          'A: private.lock_case_pause stays revoked from PUBLIC, anon, authenticated, service_role');
select ok(obj_description('private.lock_case_pause(uuid,boolean)'::regprocedure, 'pg_proc') like '%update_case_intake and the resume of link_returning_referral (READINESS-LOCK, ADR-285)%first lock on the case%',
          'A: the comment of lock_case_pause names the new exclusive callers and «first lock on the case»');
select ok(not has_table_privilege('authenticated', 'public.cases', 'update'), 'A: authenticated still has no UPDATE on public.cases');

-- B. Refused or foreign calls hold no pause lock (the unlocked pre-read returns first).
select is(pg_temp.run(pg_temp.id('1a'), pg_temp.intake(pg_temp.id('cb')), pg_temp.id('cb')), 'rejected · pause lock no',
          'B: an admin of A editing a case of B is rejected and holds no lock of that case');
select is(pg_temp.run(pg_temp.id('2b'), pg_temp.intake(pg_temp.id('cb')), pg_temp.id('cb')), 'rejected · pause lock no',
          'B: a nurse of B (no intake right) is rejected and holds no lock of her own organisation''s case');
select is(pg_temp.run(pg_temp.id('1a'), pg_temp.link(pg_temp.id('cb')), pg_temp.id('cb')), 'not_linkable · pause lock no',
          'B: a referral of A linked to a case of B is not linkable and holds no lock of that case');
select is(pg_temp.run(pg_temp.id('3b'), pg_temp.link(pg_temp.id('cb')), pg_temp.id('cb')), 'rejected · pause lock no',
          'B: an admin of B with a referral of A is rejected at the referral and holds no lock of B''s case');

-- C. Allowed calls hold the lock exclusive before commit (positive twins of B).
select is(pg_temp.run(pg_temp.id('1a'), pg_temp.intake(pg_temp.id('ca')), pg_temp.id('ca')), 'ok · pause lock exclusive',
          'C: her own case: the edit holds the case pause lock exclusive');
select is(pg_temp.run(pg_temp.id('1a'), pg_temp.link(pg_temp.id('ca')), pg_temp.id('ca')), 'ok · pause lock exclusive',
          'C: her own paused case: the resume holds the case pause lock exclusive');

select * from finish();
rollback;
