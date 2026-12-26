# READ-COST-2-F1 (F1a, F1b): first clean morning window (Q5), 2026-12-24 (`eng`)

Record of the first `staging-smoke` click-path window after READ-COST-2-F1a (`5e4e8955`) and F1b (`1b1d92b8`), [brief](../agents/briefs/READ-COST-2-F1.md) Q5. Scheduled `eng` run of 08:09. Read-only: GitHub job log, Render deploy list and app log of `navora-staging`. Nothing written on `navora-staging`; `yunelora-prod` not touched. Times Europe/Zurich (CET). AI label: no model; fixed rules on synthetic data.

## Window (IMPLEMENTED facts, read)

- Run [51528243936](https://github.com/Ivica1984/navora-mvp/actions/runs/51528243936) on `a7071b95`; host readiness 159248243969 `success` (07:38 to 08:14); click-path job **159266786312, 08:14:55 to 09:05:47**, conclusion **failure**: **24 passed, 3 failed** (paths 23, 25, 26), 50.1 min.
- **Clean by Q5:** the job's own line says «Render served `4054e9d2` before and after the click paths (no deploy during the run)». Render deploy `dep-dcmbvabbc2fs73brfio0` (`4054e9d2`) live since 07:47:36, before the click paths. `4054e9d2` is a docs merge on top of F1a and F1b; AUT-431 (#2969) is **not** in it.
- The earlier run 51519827845 (on `3a3b6270`) ran no click path: its host-readiness job lost the hosted runner («The hosted runner lost communication with the server»), infrastructure.

## The three red paths: one cause, the page's main read hit the statement timeout

| Path | Failing step (smoke) | Render app log, same minute |
|---|---|---|
| 23 | 08:40:36 `route-error` on the guard reload of `/field` after «Einsatz starten» | 08:40:34 `field.load_failed` `57014`; 08:40:35 `page.reads_settled` field group 1: `total_ms` 39208, `longest_wait_ms` 33234, `unavailable` 2; 08:40:36 «Deine Einsätze konnten nicht geladen werden.» thrown into `field/error.tsx` |
| 25 | 08:51:07 `route-error` on `/operations` after sign-in | 08:51:07 `operations.load_failed` `57014` |
| 26 | 08:53:49 `route-error` on `/field` | 08:53:14 `field.load_failed` `57014` |

- No assertion failed on a result; all three are the error page after the main list read of the page timed out (8 s statement timeout of `authenticated`). Not a test fault, not a deploy.
- Path 25 also logged «leftover cases 8 of 11 closed, 3 left» (SMK-RESIDUE-2526 working as designed); path 26 «clean-up FAILED: page.goto: Timeout 20000ms exceeded» (same slow host).

## `page.reads_settled` (F1a line), 254 lines in the window

| Page, group | Opens | Reads per open | `total_ms` p50 / p95 / max | `longest_wait_ms` p50 / p95 / max | Opens with `unavailable` > 0 |
|---|---:|---:|---|---|---:|
| `field`, `1` | 95 | 21 | 2,523 / 15,947 / 39,208 | 1,765 / 14,515 / 33,234 | 6 (9 reads) |
| `field`, `invoice` (F1b set read) | 45 | 1 | 66 / 537 / 1,102 | 0 / 0 / 0 | 0 |
| `team`, `1` | 57 | 16 | 1,604 / 17,561 / 34,257 | 1,179 / 12,939 / 33,692 | 5 (7 reads) |
| `team`, `2` | 57 | 7 | 1,658 / 11,148 / 18,165 | 105 / 2,133 / 10,713 | 2 (2 reads) |

Percentiles nearest-rank over the opens. Server-side lower bound of the time until she sees anything (Q1), not time to first render in the browser.

- F1b's set read of the take-invoice states is cheap (p95 0.5 s) and never waits: Q5 evidence for F1b scope 3 met.
- The waits are the problem: on `/field` p95 wait 14.5 s for a group of 21 reads at *K* = 4; on the worst open a read waited 33 s and the main day list then timed out.

## `57014` lines (Render app log, 08:14 to 09:06): 27

| Event | Lines |
|---|---:|
| `team.visit_alerts_unavailable` | 6 |
| `signals.load_failed` | 5 |
| `signals.poll_failed` | 3 |
| `orders.team_offers_failed`, `field.since_last_load_failed`, `field.load_failed`, `billing.preview_load_failed` | 2 each |
| `query.failed` (`institution_plan`), `command.failed` (`propose_after_absence`), `operations.load_failed`, `assessment.load_failed`, `absence.load_failed` | 1 each |

Clusters: 08:40:09 to 08:40:34 (5), 08:44:03 to 08:45:51 (7), 08:48:10 to 08:48:13 (3), 08:51:07 to 08:53:14 (6). Signal reads are 8 of 27 (AUT-431 targets these and is not in this window). Comparison: P6 window 18 lines (confounded by two deploys), the window before READ-COST-2 9. One window is not a trend; «`57014` gone» is not claimed, and «worse» is not claimed either (different residue, different day).

## Reading (hypotheses, UNKNOWN until measured)

1. **A queued read now waits long enough that the page's own main read times out, or the main read itself is slow under the same load.** The log cannot tell which (the F1a line counts the longest wait and the slowest read of the group, not which read). A per-read line naming the read that waited (possible follow-up, next to AUT-443) would tell.
2. The start order of F1b puts safety and continuity reads first; on `/field` the day list itself (`field_visits`) still sits in the same group of 21 and fails the whole page when it times out. A page that throws on its main read shows the error page, not a partial page.
3. This is the condition CGR-415 named as the trigger for **READ-COST-3** («p95 worse or a safety alert held behind a slow lane»): p95 wait 14.5 s on `/field`, a page lost after a 33 s wait. Whether the trigger is met is `po`'s call; `eng` reports the numbers and does not start READ-COST-3.

## What this is not

- Not a deploy effect (no deploy during the click paths).
- Not AUT-431: it is not in this window. Its staging effect needs the next window after its merge.
- No path was rerun in this run; host minutes job of the run was still logging at 09:07.
