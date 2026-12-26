-- TEAM-FOLLOWUPS (founder order #3011, 2026-12-26; contract docs/engineering/contract-drafts/TEAM-FOLLOWUPS.md).
-- Two read-cost follow-ups of Block TEAM, indexes only. Gate «Simulation, synthetic data».
--
-- (1) Lifecycle-events index (`eng` review of #2856, placed by `po` 2026-12-20 01:39): public.case_lifecycle_events has
--     no index that starts with case_id (the foreign key (case_id, organization_id) is not indexed by itself). Every read
--     of «the newest close/pause/reopen event of a case» (field_visits.case_closed_on of 0239, case_pause_on, the
--     lifecycle list) scans the table, and the scan grows with every event of the organisation (the 57014 pattern).
--     Index (case_id, kind, created_at desc) serves «where case_id = … and kind = … order by created_at desc limit 1».
-- (2) TEAM-OVERLAP-INDEX (AUT-419, `aia` review 201; placed by `po`): team_client_overlaps (0240) reads the team's
--     visits through care_visits (team_id) and filters the 14-day window after the key; per planned visit
--     private.client_overlap_visits reads the case's visits through care_visits (case_id) and filters the day after the
--     key. Both costs grow with the whole visit history, not with the window. Composite indexes (team_id, visit_date) and
--     (case_id, visit_date) bound both reads by the window. The pgTAP file 256 shows the plans on a synthetic history of
--     2000 visits (measure on the CI database; the staging time is measured after the merge, not claimed here).
--
-- No table, function, policy or grant changes; no data written. Output of every read is unchanged (an index changes the
-- plan, never a row). The single-column indexes stay (other reads and the foreign keys use them).
-- Idempotent: create index if not exists. Way back: drop index if exists for the three names below.
-- Lock: a plain create index takes a share lock on the table for the build; on navora-staging (synthetic, small) that
-- is seconds. Before a large production table this would be split into create index concurrently outside a transaction.
-- Fixed rule, no AI, no clinical threshold.

create index if not exists case_lifecycle_events_case_kind_created_idx
  on public.case_lifecycle_events (case_id, kind, created_at desc);

create index if not exists care_visits_team_date_idx
  on public.care_visits (team_id, visit_date);

create index if not exists care_visits_case_date_idx
  on public.care_visits (case_id, visit_date);
