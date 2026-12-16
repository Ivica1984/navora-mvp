# FIELD-OPEN-LOAD, question 1: which calls does a carer not need? (`eng`, 2026-12-16)

Answer to the first question of `po` on [#2623](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7764440285). Found by reading the code on `cea24f1d`. Nothing was measured or built. Times come from [`FIELD_LOAD_COST_2026-12-15.md`](FIELD_LOAD_COST_2026-12-15.md) (quiet `navora-staging`) and are named as such. Synthetic data.

## Answer

1. **Opening `/field` makes 30 database calls; 6 of them are not needed at that moment.** Leaving them out hides nothing she sees on opening. But they are small reads: the number of calls falls by a fifth, the database time probably by much less.
2. **The larger saving is after a tap.** A saved step such as «Pause» reads all 30 again, although only a few can have changed through it.
3. **No safety alert, door note, signal or report may be left out.** They stay in the first load.

So I would not build point 1 alone and expect a calmer host from it. The measurement (question 2) should compare it with point 2.

## The 30 calls

5 come from the frame around every page, 25 from `/field` itself. Of these 25, 22 start together, and 3 follow when an earlier one has answered. More are added only for taken shifts with a signed report (one each) and for a night visit from the day before (7).

| Group | Calls | On opening |
|---|---|---|
| Her visits and what she must know at the door | `field_visits`, `field_door_notes`, `field_safety_alerts`, `field_since_last`, `my_signals` | needed first |
| The rest of the visit cards | `field_notes`, `field_reports`, `field_quality`, `field_visit_status_notes` | needed |
| «Zu erledigen» line at the top | `team_visit_alerts`, `field_returned_reports`, `field_countersign_queue`, `my_assessments_to_confirm`, `team_offers` | needed, could follow the visits |
| Below her visits | `team_open_visits`, `team_absences`, `cover_offers`, `my_covers`, `team_open_reports` | needed, could follow the visits |
| Access | `my_access_state`, `organization_memberships`, `my_client_accounts`, `my_institutions`, one `team_memberships` | needed |
| **Not needed on opening** | the 6 below | **leave out** |

`team_open_visits` also feeds the one-tap offer for today's earliest open visit. If it comes later, that button comes later too.

## The 6 calls that can be left out

| Call | Why | What to settle first |
|---|---|---|
| `sync_cover_offers` | It writes: each opening records new and expired cover offers for her whole organisation. A job does the same for all organisations every 10 minutes (migration 0029). | A new or expired offer could be recorded up to 10 minutes later than today. Is that acceptable? Question for `cra`. Whether the job runs on staging was not checked. |
| `team_memberships`, 2 of 3 | Three places read the same table: the menu, her own qualification, the list of colleagues. One read can serve all three. | It must not read more about colleagues than today, so their qualification stays out. |
| `member_profiles` | Names of colleagues, used only inside the «Ich kann nicht arbeiten» form. | Load on opening the form. If that fails, she must still be able to report herself absent. |
| `quality_event_types` | List of event types, used only inside the quality form. | Load on opening the form. A failed load must not look like «no types approved». **Seven e2e files use this table to slow the page down**, and the new test of GUARD-NO-PILEUP does too; they would need another table. |
| `field_safety_alert_history` | Only the closed «Verlauf» under «Zugang». The current value and its note come from `field_safety_alerts`. | The line shows «Verlauf (n)» today. Without the read it has no number, so it needs `uxa`. |

**Not proposed: asking by role.** `field_countersign_queue` and `team_open_reports` are always empty for anyone who is not a registered nurse. The page could skip them, but then the rule would exist twice, in the app and in the database. An error there would hide an open countersignature. One read that returns all five numbers of the «Zu erledigen» line would save 4 calls without a second rule. It is a new database function and needs `cra`.

## After a tap

The commands tell Next.js that `/field` is out of date, and the answer brings the whole page again.

- A status step («Losfahren», «Pause», «Fortsetzen») changes her visit and its events. From the code I expect no change through that step itself in the door notes, safety alerts, since-last list, cover offers, absences, menu or access reads. This must be proven per command before anything is built.
- `field_since_last` alone took 132 to 135 of about 373 ms on a quiet staging host. `field_visits` took 33 ms, `field_reports` 60 ms.

**The price:** today every tap also brings what others have changed meanwhile, for example a new safety alert. If a tap refreshes only her visit, these facts get older. Signals already refresh by themselves every 30 seconds; the other lists do not. So this needs a rule for how old each list may be, and that is not a decision for `eng` alone (`cra` for safety alerts and door notes, `uxa` for what she sees).

## One call fails more often than the others: `field_since_last`

Smoke window 39 ([49755914380](https://github.com/Ivica1984/navora-mvp/actions/runs/49755914380)), Render app log, 09:21:30 to 09:22:50 UTC: `/field` could not be read 5 times, and **each time `field_since_last` had hit the time limit** (`57014`). `field_visits` and the absence reads failed once each, both together with it. In the 24 hours before, 21 of 26 such failures were also this read ([check](GUARD-NO-PILEUP_CHECK_2026-12-16.md)).

It cannot be left out: the list is part of what she must know before she starts. But it can be made cheaper with the same result. That is candidate 2 of the cost measurement, planned for after the TEAM hand-over.

**Limit:** it is also the most expensive read on a quiet host, so it may simply be the first to fail when the host is slow. Whether a cheaper version would have passed in these minutes is UNKNOWN.

## Proposal for `po`

0. **Consider candidate 2 (`field_since_last`, same result) before FIELD-OPEN-LOAD.** It addresses the read that fails. Estimate from 15 December: 2 to 3 runs, gate `cra`, one migration.
1. Take question 2 (local measurement) in three variants: today, without the 6 calls, and her visits first with the rest after them. One more number: the cost of a tap that refreshes only her visit.
2. Decide the build only then. My expectation, not proven: the tap brings more than the opening.

The local measurement needs a database. This session had none (no Docker service).

## Status

- IMPLEMENTED: nothing.
- PLANNED: question 2 and 3, after `Paket prüfbereit:` of GUARD-NO-PILEUP.
- OPEN: the questions in the table; the rule for how old a list may be.
- UNKNOWN: time saved by leaving out the 6 calls; quiet cost of `my_signals`; effect on R6.

AI label: no model; fixed rules, code reading.
