# PATH23-RESIDUE: path 23 names a full day left by an earlier smoke run of today (contract and build record)

**Owner:** `eng` · **Order:** founder FE-175 (2026-12-30), package 4 of 4 («Pfad 23 robuster»); scope option (A) approved by `po` in FE-175 (e) (2026-12-30 16:39) on the [`eng` note of #3094 (16:20)](https://github.com/Ivica1984/navora-mvp/pull/3094) · **Branch:** `feature/path23-residue` · **Block:** TEAM (FE-153; FE-175 (b)) · **Status:** draft, written with the code; `po` releases it at the joint FE-175 hand-over, before any merge.

All statements are labelled IMPLEMENTED, PLANNED, OPEN or UNKNOWN. IMPLEMENTED means the code is on the branch and the named test runs locally; the CI result is reported on the PR.

## 1. Problem

On 30.12. (staging-smoke [52723311870](https://github.com/Ivica1984/navora-mvp/actions/runs/52723311870), the second click-path run of the day) path 23 stopped with «Vorbedingung fehlt: kein freies Zeitfenster von 90 Minuten mehr heute». The morning's window run had filled the Basel nurse's day with its own path-23 visits. The refusal read like any other red path, so a person had to open the log to see that it was a residue of our own test, not an app defect (CONFIRMED by `po` from the log message).

## 2. What changes (IMPLEMENTED, test code only)

- When `path23Slots` refuses for lack of a 90-minute span today, path 23 looks at the /field cards it has already read.
- If one of them belongs to path 23 of an **earlier** staging-smoke run today, the path fails with the named outcome `not-run (smoke residue, second run today)`. The message names the earlier run number(s) and how many of her busy cards are staging-smoke rows.
- **Evidence rule.** Path 23 plans both its visits for today only, so a card of today whose client carries a path-23 key (`path23Names`) of an earlier (run, attempt) proves that an earlier run of this day ran path 23. Finished cards count as evidence too.
- **What is not evidence.** These keep the original refusal unchanged:
  - this run's own first pass (same run and attempt; the one `--last-failed` rerun);
  - a later key;
  - paths 25 and 26 names (their visits can come from an earlier day);
  - any other client;
  - a run without its own key (a local run).
- No other error is re-labelled: not the midnight window refusal, not a timeout.
- The path still **throws**: never a skip, never green. The ledger (SMK-GO-ON), the verdict table (`scripts/staging-smoke-verdict.mjs`), `full=no`, the one rerun and R6 are unchanged. A run with this outcome is no delivery or acceptance evidence.
- A `[smoke-residue]` log line repeats the outcome.

## 3. Non-goals

- No visit is moved, cancelled or closed. VIS1 (`not_today`, CGR-87, ADR-111) is untouched; «day +1» stays withdrawn (FE-175 (e)).
- Option (B), moving smoke-owned planned visits through `reschedule_visit`, is not built. Per FE-175 (e), (B) is built only if the window of 31.12. shows the residue in a single daily run as well. UNKNOWN at this draft: no window run of 31.12. had started at 08:10 Zurich.
- Option (C), a second Basel nurse, is not built.
- No new verdict state. The run stays red; a separate state would change what the job reports and is not asked for.
- No app code, migration, RLS, grant or audit change.

## 4. Views and data

- No user-facing view changes. Test instrument only.
- Reads only what path 23 already read: her /field day as herself.

## 5. Tests

- `tests/unit/path23-residue.test.ts` (8 cases). It was red on `recovery/main` `4db63174`: 7 of 8 failed, because the exports are missing. It is green on the branch. It covers:
  - the evidence rule, including earlier attempts and this run's own first pass;
  - the counts of busy cards;
  - that no other error is re-labelled;
  - that the pattern matches what `path23Slots` really throws;
  - that the spec calls the classifier and still throws.
- The real refusal on staging needs a second run on the same day, so it is not reproduced in this branch (the smoke cannot be run from here). The first second run of a window after the merge is the staging check.

## 6. Gates

None proposed: test code only, no product, privacy, clinical or AI change (as SMK-P1-BAND). `po` decides.

## 7. Open for `po`

- Whether the summary line of the job should also name the outcome (PLANNED, not built). Today it appears in the path's error text and in the log.

## 8. FE-095 questions (short)

- **What a person no longer has to do:** no one has to read a raw log to tell a smoke residue from a product defect.
- **Double input:** none.
- **Mobile, offline:** not affected.
- **Operating safely:** a residue is named, so a red run is no longer read as noise by habit; it still counts as red.

AI label: fixed, checkable test rule on synthetic data; no model connected; D-35 rule A unchanged.
