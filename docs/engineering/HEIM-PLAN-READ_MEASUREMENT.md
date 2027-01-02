# HEIM-PLAN-READ: which plan reads can go, and what one read costs

`eng`, 2026-12-16, scheduled run 05:09 CET. Asked for by `po` on [#2623](https://github.com/Ivica1984/navora-mvp/issues/2623). Measurement only: no product code, no migration, nothing written on staging. The package is placed, **not approved**.

## Answer in short

1. **8 of the 17 plan reads in smoke path 4 are avoidable.** Seven only choose a station, a shift or a person from a plan the server has just read. One is the second read of the overview.
2. **The shifts shown on the page cost almost nothing. The hours arithmetic does.** For a ward of 36 people, one week takes 321 ms, and nearly all of it is spent working out shift lengths again for every single assignment.
3. **A trial that works out each shift length once per day and shift type gives the same answer in 49 ms** (week) and in 101 ms instead of 458 ms (month). Local, synthetic.
4. **Proposal: do the database step first.** It changes nothing anyone sees and needs no decision about how old a shown plan may be. The fewer-reads step does need one.

## 1. Which reads can go

`getPlan` asks for the home, a first day and a last day. The chosen person, station and shift are not part of the question. So choosing one of them reads exactly the same plan again. The server keeps nothing between two page views, and the browser receives the finished page, not the plan.

| Step in path 4 (window 32) | Reads | Avoidable | Why |
|---|---|---|---|
| Open `/heim` (overview) | 2 | 1 | Shown week and «Zu erledigen» (today + 13 days) overlap; in the current week one read of at most 20 days covers both |
| Open the shift, twice: week, station, shift | 6 | 4 | Station and shift are choices within the week already read |
| Month, choose station | 2 | 1 | Same |
| Staff page, choose person, page after saving, twice | 6 | 2 | The person is a choice within the month already read |
| Page after assigning | 1 | 0 | Needed: it shows what was saved |
| **Sum** | **17** | **8** | |

**The price of avoiding them:** today every tap also refreshes the plan. If a choice no longer reads, the home may look at a plan that is some minutes old, for example without an absence a colleague has just entered. Every save is still checked again by the database. How old a shown plan may be, and how the page says so, is a question for `cra` and `uxa`; I set no value.

**Size matters on a phone:** the plan of one ward month is 470 KB before compression, a week 123 KB. Sending the whole plan to the browser is therefore not free; the page would have to send only what the choice needs.

## 2. What one read costs, by part

Method: copies of `public.institution_plan` in a local database, each with one part left out, 25 reads each, median. The difference is the cost of that part. Parts can overlap, so they do not add up exactly. Script and raw output: [`heim-plan-read/`](heim-plan-read/).

| Home and period | Whole read | Rule check per shift | Monthly hours per person | Shifts and cover | Rest |
|---|---|---|---|---|---|
| Example home (8 people), week with 54 shifts | 28 ms | 14 ms | 9 ms | 2 ms | 3 ms |
| Example home, 14 days | 28 ms | 14 ms | 9 ms | 2 ms | 2 ms |
| Example home, month without shifts | 8 ms | 1 ms | 0 ms | 4 ms | 2 ms |
| Ward of 36 people, week | 321 ms | 140 ms | 172 ms | 5 ms | 3 ms |
| Ward of 36, 14 days | 358 ms | 174 ms | 172 ms | 4 ms | 3 ms |
| Ward of 36, month with 900 shifts | 458 ms | 257 ms | 178 ms | 24 ms | 3 ms |
| 42 days, one external order a day, 4 taken | 16 ms | 1 ms | 0 ms | 12 ms | 2 ms |

| Same read, trial version | Today | Trial |
|---|---|---|
| Example home (8 people), week with 54 shifts | 28 ms | 12 ms |
| Example home, 14 days | 28 ms | 13 ms |
| Example home, month without shifts | 8 ms | 8 ms |
| Ward of 36 people, week | 321 ms | 49 ms |
| Ward of 36, 14 days | 358 ms | 65 ms |
| Ward of 36, month with 900 shifts | 458 ms | 101 ms |
| 42 days, one external order a day, 4 taken | 16 ms | 17 ms |

**Why it is slow:** `private.institution_shift_minutes` turns every assignment into real start and end times, with the clock change in mind. All people on the same shift on the same day have the same length, so 900 assignments need at most 120 calculations, not 900. Both the rule check and the monthly hours repeat it per assignment.

**The trial** does it once per day and shift type in both places. Its answer was identical to today's in all seven cases (whole answer compared). Where there are no shifts it gains nothing, and external orders cost the same as before (about 0.3 ms each).

## 3. Proposal for the package (decision `po`)

| Step | What changes | Who sees it | Needs |
|---|---|---|---|
| **A. Once per day and shift type** | `private.institution_rule_breaches_set` and `public.institution_plan`, each as a complete file | Nobody; `/heim` loads faster | Same answer against a frozen copy (pattern of pgTAP 206, with split shifts, both clock changes, month and year borders, absences); a counted test that calculations no longer grow with the number of people. Gate proposal: `cra`, because the rule check is touched |
| **B. One read for the overview** | `/heim` page only | Nobody | Unit test for the two cut-outs; e2e unchanged |
| **C. Choose without a new read** | `/heim` page only | The home: faster taps, but a plan that can be minutes old | First the answer of `cra` and `uxa` on age and wording |

Order: A, then B, then C only if A is not enough. Estimate (not measured): A 1 to 2 runs, B 1 run, C 3 to 4 runs. No access rule, grant or stored data changes in any of them.

**Way back for A:** the two previous function files in one new migration.

**Not proposed:** keeping a plan in a server cache. Two people would then see different plans of the same ward, without knowing it.

## 4. What this does not show

- **Staging times.** I ran no plan read there: the host was stalled (§5). How much A helps on staging is UNKNOWN. The home there may hold few shifts per week, and then the gain per read is only some milliseconds at rest.
- **That R6 turns green.** The host stalled today without any visitor.
- Local PostgreSQL 16, not 17, and no other load. The trial was not compared on days when the clocks change; the package test must do that.

## 5. When did the staging host recover? It had not, by 05:27 CET

- The click paths of window 33 stopped at 04:21 CET. From 04:25 CET on the API log of staging has no request at all, so no visitor and no test used the database through the app.
- Even so, scheduled jobs kept failing with «job startup timeout» in every five-minute block from 04:35 to 05:30 CET, except 04:45 to 04:50. There were short good spells of two to five minutes (for example 04:44 to 04:49 and 04:53 to 04:56).
- At 05:10 CET one of the few programs running was the minute job for the safety signals, at that moment for 47 seconds; normally it needs under one second.
- Smoke 49712795281 (`99f9274b`) therefore ran no click path («Host nicht bereit», 05:19 CET). **No R6 window; the count stays 33 of 33 red.**
- **Reading (PLAUSIBLE, not proven):** this fits a host that is held back after a busy phase and not one that is overloaded by our requests. The proof would be the CPU graph in the Supabase dashboard, which I cannot see.

## Status

- IMPLEMENTED: nothing; measurement script only.
- PLANNED: HEIM-PLAN-READ, placed by `po`, not approved.
- OPEN: steps A to C; how old a shown plan may be (`cra`, `uxa`).
- UNKNOWN: effect on staging; cause of the host stall.

AI label: no model; fixed rules on synthetic data.
