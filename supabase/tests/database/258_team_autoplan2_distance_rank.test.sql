-- TEAM-AUTOPLAN-2 «Wegzeit ordnet den Vorschlag» (founder FE-175, 2026-12-30; contract draft
-- docs/engineering/contract-drafts/TEAM-AUTOPLAN-2.md, W1/W2; contract input docs/engineering/TEAM-AUTOPLAN-2_CONTRACT_INPUT.md).
-- The one chooser private.plan3_choose (day proposal, night run, absence proposal) gains an optional candidate value
-- «km»: the synthetic distance (public.postcode_distances) from her previous visit of the day in this team to the visit.
-- Default rule of the draft (PROPOSED, `po` decides at the contract release, `cra` advisory):
--   tiers unchanged (primary nurse, deputy, knows the client, free capacity); km is used only INSIDE tiers 3 and 4 and
--   only AFTER the existing keys (tier 3: known visits, load; tier 4: load), so distance breaks only an exact tie and
--   never outranks continuity or a fairer load (AUT-354: an idle colleague is never beaten by a busy nearby one);
--   a missing km ranks after any number and never fails a candidate; the pick says "by_distance": true only when km
--   decided between otherwise equal candidates; with no km at all the result is byte-identical to today.
-- Red first: on recovery/main 0eb3169b plan3_choose ignores «km», so R1-R3 fail (the smaller member id wins and no
-- "by_distance" key is returned); G1-G9 are green there and must stay green.
-- Pure function, no data written; synthetic ids only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

create function pg_temp.c(n int) returns text language sql immutable as $$
  select 'a2580000-0000-4000-8000-' || lpad(n::text, 12, '0') $$;
create function pg_temp.pick(p jsonb, pn int default null, dp int default null) returns jsonb language sql as $$
  select private.plan3_choose(p,
    case when pn is null then null else pg_temp.c(pn)::uuid end,
    case when dp is null then null else pg_temp.c(dp)::uuid end) $$;
create function pg_temp.want(n int, reason text, known int, by_distance boolean default false) returns jsonb
  language sql as $$
  select jsonb_build_object('member', pg_temp.c(n), 'reason', reason, 'known', known)
         || case when by_distance then '{"by_distance": true}'::jsonb else '{}'::jsonb end $$;

-- (R1) tier 4, equal load: the nearer colleague wins over the smaller member id, and the pick names the distance.
select is(pg_temp.pick(jsonb_build_array(
            jsonb_build_object('id', pg_temp.c(4), 'known', 0, 'load', 30, 'km', 0),
            jsonb_build_object('id', pg_temp.c(3), 'known', 0, 'load', 30, 'km', 10))),
          pg_temp.want(4, 'free_capacity', 0, true),
          'R1 tier 4, equal load: the nearer colleague is proposed, marked by_distance');

-- (R2) tier 4, equal load: a known distance ranks before a missing one.
select is(pg_temp.pick(jsonb_build_array(
            jsonb_build_object('id', pg_temp.c(4), 'known', 0, 'load', 30, 'km', 2),
            jsonb_build_object('id', pg_temp.c(3), 'known', 0, 'load', 30))),
          pg_temp.want(4, 'free_capacity', 0, true),
          'R2 tier 4, equal load: a known distance ranks before a missing one');

-- (R3) tier 3, equal known visits and equal load: the nearer colleague wins.
select is(pg_temp.pick(jsonb_build_array(
            jsonb_build_object('id', pg_temp.c(4), 'known', 2, 'load', 60, 'km', 1),
            jsonb_build_object('id', pg_temp.c(3), 'known', 2, 'load', 60, 'km', 5))),
          pg_temp.want(4, 'knows_client', 2, true),
          'R3 tier 3, equal known visits and load: the nearer colleague is proposed, marked by_distance');

-- (G1) the primary nurse far away still beats a free colleague next door.
select is(pg_temp.pick(jsonb_build_array(
            jsonb_build_object('id', pg_temp.c(1), 'known', 0, 'load', 90, 'km', 20),
            jsonb_build_object('id', pg_temp.c(3), 'known', 0, 'load', 0, 'km', 0)), 1, 2),
          pg_temp.want(1, 'primary_nurse', 0),
          'G1 the primary nurse outranks any distance');

-- (G2) the deputy far away still beats a free colleague next door.
select is(pg_temp.pick(jsonb_build_array(
            jsonb_build_object('id', pg_temp.c(1), 'fail', 'absent', 'km', 0),
            jsonb_build_object('id', pg_temp.c(2), 'known', 0, 'load', 60, 'km', 25),
            jsonb_build_object('id', pg_temp.c(3), 'known', 0, 'load', 0, 'km', 0)), 1, 2),
          pg_temp.want(2, 'deputy', 0),
          'G2 the deputy outranks any distance');

-- (G3) tier 3: more visits to the client beat a nearer colleague who knows her less.
select is(pg_temp.pick(jsonb_build_array(
            jsonb_build_object('id', pg_temp.c(3), 'known', 3, 'load', 60, 'km', 15),
            jsonb_build_object('id', pg_temp.c(4), 'known', 1, 'load', 0, 'km', 0))),
          pg_temp.want(3, 'knows_client', 3),
          'G3 continuity (known visits) outranks distance');

-- (G4) tier 4: fewer planned minutes beat a nearer colleague (AUT-354, fairness first in the draft default).
select is(pg_temp.pick(jsonb_build_array(
            jsonb_build_object('id', pg_temp.c(3), 'known', 0, 'load', 60, 'km', 0),
            jsonb_build_object('id', pg_temp.c(4), 'known', 0, 'load', 0))),
          pg_temp.want(4, 'free_capacity', 0),
          'G4 an idle colleague without a previous visit is not beaten by a busy nearby one');

-- (G5) equal distance does not decide: the member id breaks the tie as today, no by_distance mark.
select is(pg_temp.pick(jsonb_build_array(
            jsonb_build_object('id', pg_temp.c(4), 'known', 0, 'load', 30, 'km', 5),
            jsonb_build_object('id', pg_temp.c(3), 'known', 0, 'load', 30, 'km', 5))),
          pg_temp.want(3, 'free_capacity', 0),
          'G5 equal distance: member id as today, not marked by_distance');

-- (G6) no distance at all: byte-identical to today.
select is(pg_temp.pick(jsonb_build_array(
            jsonb_build_object('id', pg_temp.c(4), 'known', 0, 'load', 30),
            jsonb_build_object('id', pg_temp.c(3), 'known', 0, 'load', 30))),
          pg_temp.want(3, 'free_capacity', 0),
          'G6 without any km the pick is the same as before');

-- (G7) a colleague next door who fails a limit is never proposed; the only passing one is, unmarked.
select is(pg_temp.pick(jsonb_build_array(
            jsonb_build_object('id', pg_temp.c(3), 'fail', 'overlap', 'km', 0),
            jsonb_build_object('id', pg_temp.c(4), 'known', 0, 'load', 0, 'km', 9))),
          pg_temp.want(4, 'free_capacity', 0),
          'G7 a limit always wins over distance');

-- (G8) the existing AIG1 evaluation fixtures of the chooser stay green unchanged.
select is((select count(*)::int from private.aig1_eval_plan3_day_proposal() e where e.expected is distinct from e.actual),
          0, 'G8 every AIG1 fixture of plan3_choose still gives its expected pick');

-- (G9) kept guards: immutable, search_path '', no EXECUTE for public or any app role.
select ok((select p.provolatile = 'i'
                  and p.proconfig @> array['search_path=""']
                  and not has_function_privilege('anon', p.oid, 'execute')
                  and not has_function_privilege('authenticated', p.oid, 'execute')
                  and not coalesce((select bool_or(a.grantee = 0) from aclexplode(p.proacl) a
                                    where a.privilege_type = 'EXECUTE'), false)
           from pg_proc p where p.oid = 'private.plan3_choose(jsonb, uuid, uuid)'::regprocedure),
          'G9 plan3_choose keeps immutable, search_path and no app EXECUTE');

select * from finish();
rollback;
