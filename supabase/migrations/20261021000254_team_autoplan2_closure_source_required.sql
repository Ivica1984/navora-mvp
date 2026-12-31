-- TEAM-AUTOPLAN-2 W5-F1 (founder FE-175; contract draft docs/engineering/contract-drafts/TEAM-AUTOPLAN-2.md W5;
-- `eng` finding W5-F1 of 2026-12-31 01:21, supported by `aia` review 254): a closure written without closure_source
-- would be counted by public.plan3_team_measures as a team request (null is «not run and not absence_end», so that a
-- pre-0252 closure stays counted as before). A future writer that forgets the column would inflate the team-request
-- share silently. From now on such an insert fails closed instead.
-- (1) public.day_plan_line_closures gets the check constraint day_plan_line_closures_closure_source_required
--     (closure_source is not null), added NOT VALID: it holds for every row inserted from now on; the rows recorded
--     before 0252 keep their null (their source was not recorded and is not guessed; the table is append-only, so a
--     row is never updated and the constraint never re-checks an old row). Nothing is back-filled; no data change.
-- (2) No function changes: the three writers in the database (private.plan3_propose modes request and night,
--     public.change_absence R5) already write a source since 0252 (pgTAP 260 checks every inserting function).
-- Idempotent: the constraint is added only when it is missing (a re-run changes nothing). ADD CONSTRAINT … NOT VALID
-- takes a short table lock and scans no row. Way back: alter table … drop constraint (a new migration); nothing reads it.
-- RLS, grants and the audit trigger of the table are unchanged (authenticated still has no insert right; pgTAP 116).
-- Applied to navora-staging only through the CI `staging` job (ADR-190). Fixed rules on synthetic data; no AI.

do $$
begin
  if not exists (select 1 from pg_constraint
                 where conrelid = 'public.day_plan_line_closures'::regclass
                   and conname = 'day_plan_line_closures_closure_source_required') then
    alter table public.day_plan_line_closures
      add constraint day_plan_line_closures_closure_source_required check (closure_source is not null) not valid;
  end if;
end $$;

comment on constraint day_plan_line_closures_closure_source_required on public.day_plan_line_closures is
  'TEAM-AUTOPLAN-2 W5-F1: every closure from 0254 on names its source (request, run or absence_end); NOT VALID on '
  'purpose, so the closures recorded before 0252 keep their null and stay counted as before in PLAN3-7.';
