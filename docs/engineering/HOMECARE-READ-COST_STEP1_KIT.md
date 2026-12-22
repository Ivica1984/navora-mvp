# HOMECARE-READ-COST step 1: measurement kit and one question before step 2 (`eng`, 2026-12-22 19:10)

Preparation for step 1 of [HOMECARE-READ-COST](../agents/briefs/HOMECARE-READ-COST.md) (approved by `po` 2026-12-22 17:39, M1 to M6). Step 1 itself runs in the smoke window of 2026-12-23 from 06:00; nothing here is the step-1 result. Scheduled `eng` run, no feature code, nothing written on `navora-staging` (read-only `select` and a plain `EXPLAIN` without `ANALYZE` inside a rolled-back transaction, M2). `yunelora-prod` not touched. Synthetic data only. AI label: no model; fixed rules on synthetic data.

## 1. Snapshot query (dry run done, IMPLEMENTED as a tested query)

The dry run found a fault in the obvious query: PostgREST sends `"public"."field_visits"(…)` (quoted), so a filter on `public.field_visits(` finds only the few direct calls (10 instead of 13,056). The query below matches both forms and returned the same figures as the 17:05 baseline of the brief (for example `field_visits` 13,056 calls, mean 825 ms; `team_visit_alerts` 20,340, mean 775 ms). Statistics last reset 2026-11-11 11:21 (with the Postgres start); nothing was reset.

```sql
with x as (
  select substring(s.query from '"?public"?\."?([a-z_0-9]+)"?\(') as fn, s.calls, s.total_exec_time, s.max_exec_time
  from extensions.pg_stat_statements s join pg_roles r on r.oid = s.userid
  where r.rolname in ('authenticated','authenticator','anon')
)
select now() at time zone 'Europe/Zurich' as taken_at_zurich, fn, sum(calls)::bigint as calls,
       round(sum(total_exec_time)::numeric, 0) as total_ms, round(max(max_exec_time)::numeric, 0) as max_ms
from x
where fn in ('field_visits','field_notes','field_reports','field_since_last','field_look_back_seen','field_door_notes',
             'field_safety_alerts','field_safety_alert_history','field_quality','field_visit_status_notes',
             'field_countersign_queue','field_returned_reports','team_open_reports','my_assessments_to_confirm',
             'team_offers','team_order_offers','team_visit_alerts','my_team_invoice_drafts','my_signals',
             'team_case_assessments','billing_preview','sync_cover_offers','cover_offers','my_covers',
             'team_absences','team_open_visits','refresh_team_plans','team_plan_status')
group by fn order by total_ms desc;
```

**Window procedure:** take the snapshot right before path 23 starts and right after path 26 ends (times from the smoke log). Per read: window calls = after − before; window mean = (total after − total before) / window calls. `max_ms` is cumulative, so the window maximum is read from the `57014` lines of the same log, not from this view.

## 2. Concurrency sample (new, read-only)

The figures so far cannot tell **slow query** from **queue**. A cheap sample answers it: during paths 23 to 26, every 10 s:

```sql
select now() at time zone 'Europe/Zurich' as at, state, wait_event_type, count(*)
from pg_stat_activity where usename in ('authenticator','authenticated') group by 2, 3 order by 2, 3;
```

`max_connections` on `navora-staging` is 60; `authenticator` and `authenticated` both carry `statement_timeout=8s` (read 19:11). If `active` sits near the PostgREST pool size with waits on `LWLock`/`IO`/`CPU` while each read's body is cheap, the stall is load-shaped, not plan-shaped.

## 2a. Lock-wait sample for the two writes on page open (AUT-431, added 2026-12-22 20:12, read-only)

`aia` AUT-431 names two writes inside read pages: `sync_cover_offers` on every `/field` open (organisation-wide `insert … select` into `cover_events`) and `refresh_team_plans` on the first `/team` open of the day (plan generation per case). Section 1 already ranks both by time; whether they make other reads **wait** is not visible there. Same 10 s rhythm as section 2, in the same window:

```sql
select now() at time zone 'Europe/Zurich' as at, a.pid, a.wait_event_type, a.wait_event,
       left(regexp_replace(a.query, '\s+', ' ', 'g'), 80) as q,
       pg_blocking_pids(a.pid) as blockers,
       round(extract(epoch from now() - a.query_start)::numeric, 2) as secs
from pg_stat_activity a
where cardinality(pg_blocking_pids(a.pid)) > 0;
```

Dry run on `navora-staging` at 20:10 (quiet, outside the window): runs, 0 blocked backends; migration level `20261021000242`. Reading: rows whose `blockers` run `sync_cover_offers` or `refresh_team_plans` during paths 23 to 26 mean the writes add lock waits (AUT-431 then goes with READ-COST-2: a page open should only read, cover freshness not worse, `cra`); no rows means the writes cost only their own time from section 1. Nothing is written, reset or set by this query.

**Mapping to `aia`'s step-2 criteria (AUT-430, not yet confirmed by `po`):** criterion (1) «choose by shape» is answered by section 2 plus section 3 (`ANALYZE` body time against window mean); a read goes to step 2 only when its body time explains most of its window mean. Criteria (2) and (3) (scaled synthetic seed, write cost of each new index) apply in step 2 and are not part of this measurement.

## 3. `EXPLAIN` template (M2; checked with a plain `EXPLAIN` on `field_visits`)

```sql
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'pflegebs.test@navora.test'), 'role', 'authenticated')::text, true);
set local role authenticated;          -- after the claims: authenticated cannot read auth.users
explain (analyze, buffers)             -- in the window; plain explain outside it
  <body query from supabase/schema/functions/public.<fn>.sql, parameters replaced by literals>;
rollback;
```

Plain-`EXPLAIN` finding on `field_visits` (planner estimate only, UNKNOWN until `ANALYZE` in the window): every table read inside the body carries the RLS helpers `private.rls_is_org_member` and `private.rls_is_team_member` (or `rls_reads_visit`) **per row**, also inside the per-visit sub-reads (events, corrections, care-plan goals, take blocks, pause reason, close date); the two `case_lifecycle_events` sub-reads run a sequential scan with a per-row `EXISTS` on `cases` (table is small: 116 rows, 3 pages). Tables are small (1,891 visits, 1,861 events, 188 cases); the row counts do not explain 825 ms.

## 4. Requests per load (from the code on `6363c293`, M3 static part)

| Page | Database requests of the page itself | Start together | Plus |
|---|---:|---:|---|
| `/field` | 26 (incl. `sync_cover_offers`, a write) | about 23 | 8 more with a carried night visit; 1 per signed taken shift; the frame's access reads (5, per [FIELD-OPEN-LOAD](FIELD-OPEN-LOAD_CALLS_2026-12-16.md)) |
| `/team` | 28 (incl. `refresh_team_plans`, a write, first) | 17, then 8 | the frame's access reads |

This **corrects the contract draft**, whose reading line says «`/field` opens about ten reads at once and `/team` about eight»; the right order is about 23 and 17. The 2026-12-16 count (30 calls with the frame) agrees. Deviation recorded here and in the journal; the approved brief text is `po`'s and is not changed by `eng`.

## 5. Question for `po` before step 2 is chosen (Lead Engineer note, PLANNED, no build)

On a quiet host (2026-12-15, [FIELD_LOAD_COST](FIELD_LOAD_COST_2026-12-15.md)) `field_visits` took 33 ms warm and all of `/field` about 0.6 s of database time; in the cumulative statistics its mean is 825 ms. A factor of about 25 on tiny tables points to **queueing under about 23 parallel requests per page and several click paths at once**, not to an expensive plan. If the window confirms that (section 2: many `active` backends; the same reads fast in a quiet minute), making three function bodies cheaper (scope 2) lowers the window time only by their share of the database time, and `57014` may stay. Then the stronger lever is fewer requests per load (READ-COST-2: one «my day» read or a staged load, visits and door facts first). `eng` will post on #2923, with the step-1 figures, which of the two the numbers support, so `po` can confirm step 2 or re-place the package under M1. No scope change is made here.

## Status labels

- IMPLEMENTED: snapshot query tested on `navora-staging`; `EXPLAIN` template checked; static request count; lock-wait sample (section 2a) dry-run on `navora-staging` 2026-12-22 20:10.
- PLANNED: step 1 in the window of 2026-12-23 (snapshots, concurrency sample, `EXPLAIN (ANALYZE, BUFFERS)` of the three costliest reads, p50/p95 to the first usable `/field` screen from the smoke log), figures on #2923.
- UNKNOWN: whether the stall is queue- or plan-shaped; the PostgREST pool size on the free compute.
