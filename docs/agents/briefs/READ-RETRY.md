---
id: READ-RETRY
title: A page read is repeated once when the connection was lost
author: po (from eng proposal on #2623)
status: approved
updated: 2026-12-15
---

# READ-RETRY: a page read is repeated once when the connection was lost

Approved by `po` 2026-12-15 12:42 CET on the `eng` proposal in [#2623](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7733098676). Block TEAM (FE-153), fix on the acceptance path (FE-166 (b), (c)). Gate reached by this package: «Simulation, synthetic data» only. Estimate by `eng`: 1 to 2 runs.

## Problem

In R6 window 22 (smoke 49516078505; raw log read by `po`: path 3 red, host 0 bad minutes) six database calls got no answer. One of them took the whole `/team` page down. The server-log evidence is `eng`'s ([`R6_CAUSES_2026-12-15.md`](../../engineering/R6_CAUSES_2026-12-15.md), cause C), not repeated by `po`.

The client library repeats a lost GET, never a POST, and our database functions are called by POST. So one lost connection is enough for an error page. This can happen to a real carer too.

**Honest limits:** seen clearly in one window. Why the connection was lost is UNKNOWN. Windows 18 to 21 had another cause (`57014`), so this package alone will not turn R6 green.

## Users and journey step

Everyone who opens a page that reads through the listed functions, first `/team` and `/field`. No screen, text or grant changes.

## Outcome

One lost connection while a page loads no longer shows an error page. Nothing is ever saved twice.

## Acceptance criteria

- [ ] Red first: the first connection is dropped, the page read succeeds on the second attempt.
- [ ] One repeat at most. A second loss shows the error exactly as today.
- [ ] Repeated only when **no answer arrived at all**. Any answer of the database, `57014` included, or of the gateway is never repeated (negative tests).
- [ ] **Fixed list of functions.** A function that is not on the list, and every write, gets exactly one attempt (negative test with a write whose answer is lost after it was saved).
- [ ] **`stable` alone is not proof of read-only.** PostgreSQL lets a `stable` function call a `volatile` one that writes. The catalogue test therefore requires both: each listed function is `stable` or `immutable`, and no function it reaches writes. If `eng` cannot show the second part for a function, that function stays off the list.
- [ ] No function that writes an access or audit record is on the list.
- [ ] The total waiting time of a page has a limit, named in the ready report. A repeat must not double a long wait on a stalled host.
- [ ] **The loss stays visible.** Each «no answer» writes one log line with a fixed code, the function name and whether the repeat succeeded; no ids, names or parameters. The R6 classification counts these lines, so a green window shows how many repeats it needed.
- [ ] POST stays; no visit, team or person id moves into a URL.
- [ ] Same user token, same function, same RLS. No migration, no new dependency, no new secret.

## Rules and their input class

None added or changed. This is transport behaviour.

## AI leverage

None: a fixed technical rule. No model, synthetic data.

## Integration (FE-136)

1. Views: unchanged.
2. Records: read only.
3. Downstream: none.
4. Notifications and audit: none; one technical log line.
5. Protection: fixed list plus catalogue test in `ci`.
6. Staging path: the existing push smoke. A lost connection cannot be forced there; the proof is the CI test.

## Gate

`cra`, one window after `Paket prüfbereit:` on a stable green head (FE-089 (2)). Question: can a repeated read show a carer an outdated or mixed state that one attempt would not show? `uxa`, `lca`, `aia`: not required.

## Out of scope

- Repeating writes, sign-in or `57014`.
- `field_since_last` and other failures of a single list on `/field` (FIELD-DEGRADE).
- `my_take_invoice_state` in one read instead of one per visit: named follow-up `TAKE-INVOICE-SET-READ`, not placed.
- Any hosting or cost change (FE-165).

Way back: revert the commit.
