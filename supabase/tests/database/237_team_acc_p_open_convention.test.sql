-- TEAM acceptance fixes (FE-166, FE-167; NEXT_CAPABILITY 2026-12-14): CGR-358 and the STABLE assertion on
-- public.team_open_visits. Catalogue reads only (plus two probe functions created and dropped inside this transaction);
-- no data; rolled back. No rule, function or grant changes: this file only pins the conditions under which the
-- FIELD-57014c-C4 shortcut `p_open` is safe.
--
-- Background (migration 20261021000228): private.qual_may_perform_in_on / private.may_perform_visit_on take `p_open`.
-- `coalesce(p_open, not private.access_ended(p_user))` means a caller passing `true` skips the LEAVE1-14 term of the
-- QUAL1-10 rule. That is safe only when
--   (a) the only caller passing `true` is public.team_open_visits, which asks for the caller itself (auth.uid()) and
--       has already returned when that caller's access has ended (LEAVE1-3 early return);           -> CGR-358
--   (b) its LEAVE1-3 check and its row query see the same snapshot. In a plpgsql function that holds only while the
--       function is not VOLATILE (a non-volatile function takes no new snapshot per statement).      -> STABLE assertion
--   (c) nobody outside the owner can call the `_on` bodies directly with `true`.
-- READ-COST-PAA step 1 (po 2026-12-29 10:39, migration 20261021000249; gate question to `cra` on #3069): a second
-- caller, private.plan3_lines, passes its OWN LEAVE1 answer `opn[i]` (not a constant true) for each team member. Its
-- conditions are pinned below as for team_open_visits: (a') it passes exactly `opn[i]`, read as
-- `not private.access_ended(mem[i])` in the same call before the loop, and the call is reached only after the
-- `not_active` branch (which already refuses an ended access); (b') plan3_lines is STABLE (one snapshot); (c) unchanged.
-- Write paths and the backstop pass `null` through the old-name wrappers and keep the full check.
--
-- How (a) is checked: every call `qual_may_perform_in_on(` / `may_perform_visit_on(` in the source of every function
-- outside the system schemas is parsed (one level of nested parentheses), and its last argument read as the text after
-- the last comma. A last argument with nested commas is therefore read as something other than `null`/`p_open` and
-- reported (fails closed). A control asserts that the parser saw every call, and two probe functions prove the check
-- reports a new `true` caller and a disguised one.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

create function pg_temp.p_open_calls()
returns table(fn text, args text, last_arg text)
language sql stable as $$
  -- collate "default": catalog text carries collation C; pgTAP's results_eq compares fetched records, and record_eq
  -- refuses two different column collations («could not determine which collation», seen in CI on 27f769c6).
  select (n.nspname || '.' || p.proname) collate "default", btrim(m[2]) collate "default",
         lower(btrim(regexp_replace(m[2], '^.*,', ''))) collate "default"
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  cross join lateral regexp_matches(p.prosrc,
    '\m(qual_may_perform_in_on|may_perform_visit_on)\s*\(((?:[^()]|\([^()]*\))*)\)', 'g') as m
  where n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg\_%'
$$;

create function pg_temp.raw_call_count() returns int language sql stable as $$
  select count(*)::int
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  cross join lateral regexp_matches(p.prosrc, '\m(qual_may_perform_in_on|may_perform_visit_on)\s*\(', 'g') as m
  where n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg\_%'
$$;

-- (a) CGR-358: the calling convention ----------------------------------------------------------------------------------
select results_eq(
  $$ select fn, last_arg from pg_temp.p_open_calls() where last_arg <> 'null' order by fn, last_arg $$,
  $$ values ('private.plan3_lines'::text, 'opn[i]'::text), ('private.qual_may_perform_in_on', 'p_open'),
            ('public.team_open_visits', 'true') $$,
  'CGR-358: only team_open_visits passes a non-null p_open (true) and plan3_lines its own LEAVE1 answer (opn[i], READ-COST-PAA); only the _on body passes p_open on; every other caller passes null');

select is(pg_temp.raw_call_count(), (select count(*)::int from pg_temp.p_open_calls()),
  'CGR-358 control: the parser read every qual_may_perform_in_on( / may_perform_visit_on( call (none escapes the check)');

select ok((select count(*) from pg_temp.p_open_calls()
           where last_arg = 'null' and fn in ('private.qual_may_perform_in', 'private.may_perform_visit')) = 2,
  'CGR-358 control: the old-name wrappers (every write path and the backstop) are seen passing null');

-- Non-vacuous: a new caller passing true for anyone, and one hiding it behind nested commas, are both reported.
create function private.cgr358_probe_true(p uuid) returns boolean language sql stable
  as $$ select private.qual_may_perform_in_on(p, p, p, true) $$;
create function private.cgr358_probe_nested(p uuid) returns boolean language sql stable
  as $$ select private.may_perform_visit_on(p, p, 0, false, coalesce(null::boolean, true)) $$;
select ok(exists (select 1 from pg_temp.p_open_calls() where fn = 'private.cgr358_probe_true' and last_arg = 'true'),
  'CGR-358 probe: a second function passing p_open = true is reported');
select ok(exists (select 1 from pg_temp.p_open_calls() where fn = 'private.cgr358_probe_nested' and last_arg not in ('null', 'p_open')),
  'CGR-358 probe: a p_open hidden in a nested expression is reported (fails closed)');
drop function private.cgr358_probe_true(uuid);
drop function private.cgr358_probe_nested(uuid);

-- (a) The one true caller asks for the caller itself, after its own LEAVE1-3 return.
select is((select args from pg_temp.p_open_calls() where fn = 'public.team_open_visits'),
  'o.id, o.team_id, (select uid from me), true',
  'CGR-358: team_open_visits passes true only for «me»');
select ok(strpos((select prosrc from pg_proc where oid = 'public.team_open_visits(date)'::regprocedure),
                 'with me as (select (select auth.uid()) as uid') > 0,
  'CGR-358: «me» in team_open_visits is auth.uid(), the caller whose access it has just checked');
select ok((select strpos(s, 'if private.access_ended((select auth.uid())) then return; end if;') between 1
                    and strpos(s, 'private.qual_may_perform_in_on(') - 1
           from (select prosrc as s from pg_proc where oid = 'public.team_open_visits(date)'::regprocedure) x),
  'CGR-358: the LEAVE1-3 early return comes before the p_open = true call in team_open_visits');

-- (a') READ-COST-PAA: plan3_lines passes the LEAVE1 answer it read itself, per member, in the same call.
select is((select args from pg_temp.p_open_calls() where fn = 'private.plan3_lines'),
  'v.id, p_team, mem[i], opn[i]',
  'READ-COST-PAA: plan3_lines passes opn[i] only, for the member mem[i] of its own loop');
select ok((select strpos(s, 'opn[i] := not private.access_ended(mem[i]);') between 1
                    and strpos(s, 'when not may[i] or not ctr[i] then ''not_active''') - 1
               and strpos(s, 'when not may[i] or not ctr[i] then ''not_active''') between 1
                    and strpos(s, 'private.qual_may_perform_in_on(') - 1
           from (select prosrc as s from pg_proc where oid = 'private.plan3_lines(uuid, date, boolean)'::regprocedure) x),
  'READ-COST-PAA: opn[i] is read as not access_ended(mem[i]) before the loop, and the not_active branch comes before the call');
select is((select provolatile::text from pg_proc where oid = 'private.plan3_lines(uuid, date, boolean)'::regprocedure), 's',
  'READ-COST-PAA: plan3_lines stays STABLE: opn[i] and the rows are read in one snapshot');

-- (b) STABLE assertion -------------------------------------------------------------------------------------------------
select is((select provolatile::text from pg_proc where oid = 'public.team_open_visits(date)'::regprocedure), 's',
  'team_open_visits stays STABLE: p_open = true relies on one snapshot for the LEAVE1-3 check and the rows');

-- (c) Owner only: no direct call with p_open = true ---------------------------------------------------------------------
select is(has_function_privilege('authenticated', 'private.qual_may_perform_in_on(uuid, uuid, uuid, boolean)'::regprocedure, 'execute'), false,
  'qual_may_perform_in_on: no execute for authenticated');
select is(has_function_privilege('anon', 'private.qual_may_perform_in_on(uuid, uuid, uuid, boolean)'::regprocedure, 'execute'), false,
  'qual_may_perform_in_on: no execute for anon');
select is(has_function_privilege('authenticated', 'private.may_perform_visit_on(uuid, uuid, integer, boolean, boolean)'::regprocedure, 'execute'), false,
  'may_perform_visit_on: no execute for authenticated');
select is(has_function_privilege('anon', 'private.may_perform_visit_on(uuid, uuid, integer, boolean, boolean)'::regprocedure, 'execute'), false,
  'may_perform_visit_on: no execute for anon');

select * from finish();
rollback;
