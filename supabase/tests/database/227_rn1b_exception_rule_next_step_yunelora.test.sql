-- RN-1b (FE-155, FE-159; migration 0222): the `successor_needed` next step names Yunelora, no exception rule text names
-- the old product name, the update is idempotent, and the reference table keeps its access (RLS on, `select` the only
-- privilege of `authenticated`, nothing for `anon`). Synthetic reference data only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

select is(
  (select next_step from public.exception_rules where exception_type = 'successor_needed'),
  'Team informieren: Die Bezugspflege oder Stellvertretung dieses Falls hat keinen Zugang mehr. Das Team bestimmt, '
  || 'wer übernimmt (J6); Yunelora wählt niemanden. Schliesst, sobald das Team jemanden bestimmt oder der Zugang '
  || 'wiederhergestellt ist.',
  'successor_needed: next step names Yunelora, rest of the sentence unchanged');

select is(
  (select count(*)::int from public.exception_rules
    where next_step ~* 'navora' or label ~* 'navora'),
  0, 'no exception rule label or next step names the old product name');

-- A second run of the migration's update matches nothing (idempotent).
with u as (
  update public.exception_rules
     set next_step = replace(next_step, 'NAVORA', 'Yunelora')
   where exception_type = 'successor_needed'
     and next_step = 'Team informieren: Die Bezugspflege oder Stellvertretung dieses Falls hat keinen Zugang mehr. Das Team bestimmt, '
                  || 'wer übernimmt (J6); NAVORA wählt niemanden. Schliesst, sobald das Team jemanden bestimmt oder der Zugang '
                  || 'wiederhergestellt ist.'
  returning 1)
select is((select count(*)::int from u), 0, 'the old-text update matches 0 rows after the migration');

select is((select count(*)::int from public.exception_rules where exception_type = 'successor_needed'), 1,
  'exactly one successor_needed rule');

select ok((select relrowsecurity from pg_class where oid = 'public.exception_rules'::regclass),
  'exception_rules keeps row level security');
select ok(has_table_privilege('authenticated', 'public.exception_rules', 'select'),
  'authenticated keeps select');
select ok(not has_table_privilege('authenticated', 'public.exception_rules', 'insert,update,delete,truncate'),
  'authenticated has no write privilege');
select ok(not has_table_privilege('anon', 'public.exception_rules', 'select,insert,update,delete,truncate'),
  'anon has no privilege');

-- The next step is what /operations reads through operations_exceptions (unchanged function, rules joined by type).
select ok(
  (select prosrc from pg_proc where oid = 'private.derived_exceptions_of(uuid, text[])'::regprocedure)
    ~ 'join rules r on r\.exception_type = ''successor_needed''',
  'derived_exceptions_of still reads the successor_needed text from the rules table');

select * from finish();
rollback;
