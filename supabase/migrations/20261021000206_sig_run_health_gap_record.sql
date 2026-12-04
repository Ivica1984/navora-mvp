-- SIG-RUN-HEALTH (brief docs/agents/briefs/SIG-RUN-HEALTH.md, approved by `po` 2026-12-04 15:39, criteria A1–A10; CGR-325,
-- CGR-326; AUT-188 #1679, AUT-313 to AUT-316; UXR-394, UXR-395). The platform reports a late or skipped safety-signal
-- evaluation of an organisation by itself, live and for the rest of the Zurich day.
--
-- A1 measure: lateness = the gap since the organisation's last COMMITTED evaluation, private.signal_evaluations.evaluated_at
--   (written by the scheduled run and by the page poll, inside the evaluating transaction of private.evaluate_signals).
--   A cancelled, failed or never-started run writes nothing and is therefore reported by construction; a lock-skip
--   covered by a poll is not a gap. private.evaluate_signals, private.evaluate_all_signals, private.signal_scheduler_runs
--   and CR-077 («läuft nicht», 5 minutes) are NOT changed by this migration (no create or replace of them below).
-- A2 limit: L_live = greater than 2 × private.signal_evaluator_interval() (today 120 s), an expression, never a literal.
--   PROVISIONAL technical limit set by `cra` (CGR-326 (3)); the clinically tolerable P1 delay is UNKNOWN (owner
--   `clinical`, D-27). W = the current Europe/Zurich day.
-- A3 live and after the fact:
--   live  = the readers compare the last COMMIT of an evaluation (private.signal_evaluation_commits.committed_at; before
--           the first commit after this migration: evaluated_at) with private.now() at read time (no write);
--   after = the deferred trigger below runs at COMMIT of the next evaluation and records a commit-to-commit gap > L (one
--           row per organisation and Zurich day; the row of another day is never read as «heute»), so «heute verzögert»
--           clears itself at the end of W. Both halves measure the same thing: the time since signals were last committed.
--   evaluated_at itself is the START of the evaluating transaction (private.now() = now()); see section 2.
-- A5 readers: public.signal_run_delay() for Operations and administrators (time span, count), public.my_signal_run_state()
--   for every member of the organisation (booleans only, no time stamp, count or person field).
--   public.signal_evaluator_health() is not changed or widened.
--
-- The recorder never changes or blocks an evaluation: it writes only private.signal_run_delays and
-- private.signal_evaluation_commits, and an error inside it is
-- caught (except query_canceled, which plpgsql never catches with OTHERS) and raised as a WARNING, so the evaluation that
-- fired it commits its signals and deliveries exactly as without the recorder (pgTAP 211 E: equivalence with and
-- without the trigger). No foreign key on purpose: no new lock on public.organizations inside the per-minute job.
-- No rule, threshold, cadence, recipient or routing changes. No personal data: organisation id and system times only.
-- Idempotent: create table if not exists, create or replace function, drop trigger if exists + create constraint trigger,
-- revoke and grant repeated; a second apply changes nothing (CI step concurrency-sig-run-health (c)). Way back: drop the
-- trigger, the two readers, the three private functions and the two tables (no other object depends on them).

-- 1. The day record (after the fact) ------------------------------------------------------------------------------------
create table if not exists private.signal_run_delays (
  organization_id uuid        not null,
  day_zurich      date        not null,
  delay_count     integer     not null check (delay_count >= 1),
  first_from      timestamptz not null,
  last_from       timestamptz not null,
  last_to         timestamptz not null check (last_to > last_from),
  longest_gap_s   integer     not null check (longest_gap_s > 0),
  primary key (organization_id, day_zurich)
);
alter table private.signal_run_delays enable row level security;
revoke all on private.signal_run_delays from public, anon, authenticated;
comment on table private.signal_run_delays is
  'SIG-RUN-HEALTH (A1, A3; CGR-326): per organisation and Europe/Zurich day, the gaps between the commits of two signal '
  'evaluations that exceeded 2 × private.signal_evaluator_interval(). Written '
  'only by the trigger private.record_signal_gap; read only through public.signal_run_delay and '
  'public.my_signal_run_state. System times only, no personal data.';

-- 2. The commit record and the recorder: fire when an evaluation COMMITS -------------------------------------------------
-- Why at commit (review of #2203, finding 1): private.now() is the start of the evaluating transaction, and the scheduled
-- job evaluates every organisation in ONE transaction, so evaluated_at is the START of a run that becomes visible only
-- at its END. Start-to-start would miss a run longer than the interval (CGR-325's own case: on-time run at T-60, run
-- of 100 s from T, signals visible at T+100 = 160 s after the previous ones, start-to-start only 60 s and 100 s). The
-- recorder is therefore a DEFERRED constraint trigger: it runs at commit of the evaluating transaction, reads the commit
-- clock, compares it with the previous commit of the same organisation and keeps the new commit time.
-- Serialisation: every writer of signal_evaluations is private.evaluate_signals, which holds the organisation's SIG1
-- advisory xact lock until the end of its transaction (deferred triggers included), so the read and the upsert of one
-- organisation's commit row are never concurrent. A rolled-back run never reaches commit and writes nothing.
create table if not exists private.signal_evaluation_commits (
  organization_id uuid        primary key,
  committed_at    timestamptz not null
);
alter table private.signal_evaluation_commits enable row level security;
revoke all on private.signal_evaluation_commits from public, anon, authenticated;
comment on table private.signal_evaluation_commits is
  'SIG-RUN-HEALTH (A1, A3; #2203 finding 1): per organisation, the commit time of its last committed signal evaluation '
  '(the commit clock of the evaluating transaction). Written only by the deferred trigger private.record_signal_gap; '
  'read only through private.signal_run_state. System times only, no personal data.';

create or replace function private.signal_commit_clock()
returns timestamptz
language sql
volatile
security definer
set search_path = ''
as $$
  -- The test clock (0067) where it is active (local and CI only), else the wall clock at this moment (not the
  -- transaction start): inside the deferred trigger this is the commit time of the evaluating transaction.
  select case
           when nullif(pg_catalog.current_setting('navora.test_now', true), '') is not null
                and exists (select 1 from private.test_clock t where t.enabled)
             then private.now()
           else pg_catalog.clock_timestamp()
         end
$$;
revoke all on function private.signal_commit_clock() from public, anon, authenticated;
comment on function private.signal_commit_clock() is
  'SIG-RUN-HEALTH: the commit clock of the recorder: navora.test_now where the test clock is active (local and CI), '
  'otherwise clock_timestamp().';

create or replace function private.record_signal_gap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t_commit timestamptz;
  t_prev   timestamptz;
  gap      interval;
begin
  -- Everything inside the handler: this runs at commit of the evaluating transaction (for the scheduled job, the commit
  -- of EVERY organisation's evaluation), so an escaping error would roll all of them back. query_canceled is never
  -- caught by OTHERS; any other error becomes a WARNING and the evaluation commits exactly as without the recorder.
  begin
    t_commit := private.signal_commit_clock();
    select c.committed_at into t_prev
    from private.signal_evaluation_commits c where c.organization_id = new.organization_id;
    -- First commit after this migration: the previous evaluation's start is the best known lower bound of its commit.
    if t_prev is null and tg_op = 'UPDATE' then
      t_prev := old.evaluated_at;
    end if;
    gap := t_commit - t_prev;
    -- A2: strictly greater than two evaluator intervals; no previous commit, or a clock that moved backwards, is no delay.
    if gap > 2 * private.signal_evaluator_interval() then
      -- The gap counts on the Zurich day on which the evaluation came back (a gap across midnight belongs to the new day).
      insert into private.signal_run_delays as r
        (organization_id, day_zurich, delay_count, first_from, last_from, last_to, longest_gap_s)
      values (new.organization_id, (private.at_zurich(t_commit))::date, 1, t_prev, t_prev, t_commit,
              ceil(extract(epoch from gap))::integer)
      on conflict (organization_id, day_zurich) do update
        set delay_count   = r.delay_count + 1,
            first_from    = least(r.first_from, excluded.first_from),
            last_from     = excluded.last_from,
            last_to       = excluded.last_to,
            longest_gap_s = greatest(r.longest_gap_s, excluded.longest_gap_s);
    end if;
    insert into private.signal_evaluation_commits as c (organization_id, committed_at)
    values (new.organization_id, t_commit)
    on conflict (organization_id) do update set committed_at = excluded.committed_at;
  exception when others then
    -- Never block or roll back the evaluation that fired this (the live reader still sees the gap).
    raise warning 'SIG-RUN-HEALTH: commit of the evaluation of organisation % not recorded (%)', new.organization_id, sqlstate;
  end;
  return null;
end;
$$;
revoke all on function private.record_signal_gap() from public, anon, authenticated;
comment on function private.record_signal_gap() is
  'SIG-RUN-HEALTH (A1–A3): at commit of an evaluation (deferred constraint trigger on private.signal_evaluations), '
  'records a gap since the previous commit greater than 2 × private.signal_evaluator_interval() in '
  'private.signal_run_delays for the Zurich day of the commit, and keeps the commit time in '
  'private.signal_evaluation_commits. Writes nothing else; an error is raised as a warning and never aborts the commit.';

-- create or replace is not available for a constraint trigger: drop and create in one migration (a second apply leaves
-- the same definition; CI step concurrency-sig-run-health (c)).
drop trigger if exists signal_evaluations_record_gap on private.signal_evaluations;
create constraint trigger signal_evaluations_record_gap
  after insert or update of evaluated_at on private.signal_evaluations
  deferrable initially deferred
  for each row execute function private.record_signal_gap();

-- 3. The live state of one organisation (internal) --------------------------------------------------------------------
create or replace function private.signal_run_state(p_org uuid)
returns table (late_live boolean, last_evaluated_at timestamptz, late_today boolean, delays_today integer,
               last_late_from timestamptz, last_late_to timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.now() - greatest(e.evaluated_at, c.committed_at) > 2 * private.signal_evaluator_interval(), false),
         greatest(e.evaluated_at, c.committed_at),
         d.organization_id is not null,
         coalesce(d.delay_count, 0),
         d.last_from,
         d.last_to
  from (select p_org as organization_id) o
  left join private.signal_evaluations e on e.organization_id = o.organization_id
  left join private.signal_evaluation_commits c on c.organization_id = o.organization_id
  left join private.signal_run_delays d
    on d.organization_id = o.organization_id and d.day_zurich = (private.at_zurich(private.now()))::date
$$;
revoke all on function private.signal_run_state(uuid) from public, anon, authenticated;
comment on function private.signal_run_state(uuid) is
  'SIG-RUN-HEALTH (A2, A3): late_live = the last committed evaluation (its commit time, or its start where no commit time '
  'is known yet) is older than 2 × private.signal_evaluator_interval() at read time (no row: false; the scheduler''s '
  '«läuft nicht» covers an organisation never evaluated); late_today and the span from private.signal_run_delays for the '
  'current Zurich day.';

-- 4. Reader for /operations and /admin (Operations and administrators of the organisation) ------------------------------
create or replace function public.signal_run_delay()
returns table (organization_id uuid, late_live boolean, last_evaluated_at timestamptz, late_today boolean,
               delays_today integer, last_late_from timestamptz, last_late_to timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.organization_id, s.late_live, s.last_evaluated_at, s.late_today, s.delays_today, s.last_late_from, s.last_late_to
  from public.organization_memberships m
  cross join lateral private.signal_run_state(m.organization_id) s
  where m.user_id = (select auth.uid()) and m.role in ('operations', 'admin')
    and not private.access_ended((select auth.uid()))  -- LEAVE1-3
  order by m.organization_id
$$;
revoke all on function public.signal_run_delay() from public, anon;
grant execute on function public.signal_run_delay() to authenticated;
comment on function public.signal_run_delay() is
  'SIG-RUN-HEALTH (A3, A5): per organisation in which the caller is Operations or administrator (access not ended): '
  'live delay, last committed evaluation, and today''s delays (count, last span). Shown in EvaluatorHealthNotice on '
  '/operations and /admin.';

-- 5. Reader for /team (every member of the organisation; booleans only, A5) ---------------------------------------------
create or replace function public.my_signal_run_state()
returns table (organization_id uuid, running boolean, late_live boolean, late_today boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select m.organization_id, private.signal_evaluator_live(m.organization_id), s.late_live, s.late_today
  from public.organization_memberships m
  cross join lateral private.signal_run_state(m.organization_id) s
  where m.user_id = (select auth.uid())
    and not private.access_ended((select auth.uid()))  -- LEAVE1-3
  order by m.organization_id
$$;
revoke all on function public.my_signal_run_state() from public, anon;
grant execute on function public.my_signal_run_state() to authenticated;
comment on function public.my_signal_run_state() is
  'SIG-RUN-HEALTH (A5, AUT-315): per organisation of the caller (access not ended), three booleans only: the scheduled '
  'evaluator runs (CR-077), the evaluation is late now, it was late today. No time stamp, count or person field.';
