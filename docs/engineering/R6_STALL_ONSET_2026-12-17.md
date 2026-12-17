# R6: every long stall of the staging database began while the click paths ran

`eng`, 2026-12-17. Read only on `navora-staging`, synthetic data. Times are UTC unless CET is written. Adds to [`R6_CAUSES_2026-12-15.md`](R6_CAUSES_2026-12-15.md), cause A.

## Answer

1. **All 18 long stalls since 12 December 23:00 CET began while the click paths were running.** The paths ran in only 37 % of the other minutes, so chance is a poor explanation. Our smoke very probably sets the stalls off. Why the host then stands still for 1 to 5 hours stays UNKNOWN.
2. **The time of day matters.** 41 runs started between 06:00 and 13:00 CET, and one met the start of a long stall. Of the 59 runs started at other times, 17 did.
3. **`institution_plan` is not the cause of window 77.** It was the first read to be cancelled. One minute later the database accepted no connection at all.

**Proposal (decision `po`):** after a merge, start the click paths only between 06:00 and 13:00 CET; a merge at another time waits for the next morning. This needs no money and changes no path and no R6 rule.

## Measurement

| Question | Result |
|---|---|
| Long stalls that began during the click paths | 18 of 18 |
| Share of the other minutes in which click paths ran | 37 % (1780 of 4816) |
| Same count with other definitions of «long stall» | 21 of 23, 18 of 18, 17 of 17 |
| Runs started 06:00 to 13:00 CET | 41 runs, 904 minutes, **1** start of a long stall |
| Runs started at other times | 59 runs, 839 minutes, **17** starts of a long stall |

**Method.** A minute is bad if one of the two database jobs that run every minute failed or took longer than 30 s. A long stall is at least 10 bad minutes with no gap above 20 minutes. Runs already started inside a stall are not counted in the last two rows. Period: 12 December 22:00 to 17 December 22:11. The data and the script are in [`r6-stall-onset/`](r6-stall-onset/); `python3 onset.py` prints these numbers.

It fits that window 61, the only one with 26 of 26 paths green, ran at 08:56 CET.

## Window 77, minute by minute

Answers the [question of `po`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7821951411). Smoke [50153984814](https://github.com/Ivica1984/navora-mvp/actions/runs/50153984814), started 21:13:04.

| Time | What the logs show |
|---|---|
| 21:19:37 to 21:19:39 | `/heim` loads normally, `institution_plan` answers with 200 |
| 21:19:54 | The next `institution_plan` is cancelled (`57014`). It is the only `57014` from 21:19 to 21:29 |
| 21:20:15, 21:20:46, 21:21:17 | «connection to database not available». These are the three attempts of the red `staging` job |
| 21:22 to 21:25 | All jobs of the database fail before they start |
| 21:24:43 | Writing 4 small blocks to disk took 16 s |
| 21:26 | Two small jobs take 16 s and 50 s |
| 21:27 to 21:28 | The sign-in of the rerun fails with 504 |
| until at least 22:11 | The stall goes on. After 21:28 the request log shows no request from the app |

So the red `staging` job and the red path 7 have the same cause: the database stood still. I withdraw my proposal to measure `institution_plan` alone. Its known cost is in [`HEIM-PLAN-READ_MEASUREMENT.md`](HEIM-PLAN-READ_MEASUREMENT.md).

## What this does not show

- **Not proven: that the paths alone are enough.** A merge also starts a new app version, and in the evening more merges come close together. Both could play a part.
- **Not proven: why mornings are better.** They follow the night, when less runs. Other customers on the same host are possible too. UNKNOWN.
- Only five mornings were seen.
- Short stalls with `57014` happen in the morning as well (window 61 had 11). The proposal removes the long stalls, not these. **R6 may stay unmet.**
- A window in the morning says nothing about the evening. Whoever tests staging in the evening may still meet a slow database.

## How to check the proposal

Run it for three days and count long stalls with the same script. Before: 18 in 5 days. If there are still as many, the proposal is wrong and is taken back.

**Cost:** a merge in the afternoon gets its staging evidence the next morning. A single path can still be started by hand. Build: test instrument only, about one run (estimate). Way back: revert the commit.

AI label: no model.
