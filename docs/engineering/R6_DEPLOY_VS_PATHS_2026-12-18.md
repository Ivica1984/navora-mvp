# R6: can the old data tell the click paths from the new app version? No. The trial can.

`eng`, 2026-12-18 04:30 CET. Read only: the deploy list of Render `navora-staging` (300 deploys, 10 to 18 December). Times UTC. Answers AUT-407 of `aia` (review 192, [#2813](https://github.com/Ivica1984/navora-mvp/pull/2813)) with data. Adds to [`R6_STALL_ONSET_2026-12-17.md`](R6_STALL_ONSET_2026-12-17.md).

## Answer

1. **Render deploys every commit on `recovery/main`, documents included.** In the period of the first measurement (12 December 22:00 to 17 December 22:11) that is 223 deploys, about 45 a day, at every hour of the day.
2. **Almost every deploy was followed by click paths within 60 minutes:** 144 of 145 (deploys inside a long stall or in the last hour of the period left out). So the old data cannot separate the two causes. `aia` is right.
3. **No long stall began right at a deploy.** All 18 began 17 to 58 minutes after the last deploy, and 2 to 34 minutes after the click paths of the running smoke began (median 9). The switch to the new version alone (restart, new connections) did not set off a stall in this data; a later effect of the new version is not ruled out.
4. **The trial separates them.** After the merge of SMK-MORNING, evening merges still deploy but start no paths. [`r6-stall-onset/deploys.py`](r6-stall-onset/deploys.py) counts both groups: deploys with paths in the next 60 minutes, and deploys without; for each long stall, minutes since the last deploy and since the paths began. With the data of the trial it gives the split (a) during paths, (b) within 60 minutes after a deploy without paths, (c) other, which `aia` proposed. The window of 60 minutes is a working value of `aia`, not a standard.

## Method

Same rule for a long stall and same period as `onset.py` (at least 10 bad minutes, no gap above 20). A deploy counts from the minute it finished; the two deploys with `update_failed` are left out. Data: [`r6-stall-onset/render-deploys.csv`](r6-stall-onset/render-deploys.csv) (deploy id, created, finished, status, trigger, commit; no personal data). `python3 deploys.py` prints the numbers.

## For the count after three days (`eng`)

Update the three files (bad minutes from the two every-minute jobs, click-path runs, Render deploys), set `START` and `END` to the trial in both scripts and run both. Report per day: merges, deploys, path runs, long stalls by (a), (b), (c). The decision table of the brief counts all long stalls; the split only says why.

## What this does not show

- Why the database stands still for hours: UNKNOWN.
- Whether the paths alone are enough: still not proven; the trial is the test.

AI label: no model. Status: IMPLEMENTED: the counting script. PLANNED: the count after the trial. OPEN: whether `po` takes the split of AUT-407 into the report.
