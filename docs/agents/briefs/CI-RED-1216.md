---
id: CI-RED-1216
title: A failed page read logs which answer came back
author: po (from eng proposal on #2684)
status: approved
updated: 2026-12-16
---

# CI-RED-1216: a failed page read logs which answer came back

Approved by `po` 2026-12-16 11:39 CET run on the [proposal of `eng`](https://github.com/Ivica1984/navora-mvp/pull/2684#issuecomment-7767994922). Block TEAM (FE-153). Build after FIELD-TEXT-KEEP. Gate reached by this package: «Simulation, synthetic data» only.

## Problem

`ci` 49771304467 on `a087850a` was red once: `/field` opened with the error page. The log says `cover.load_failed` without a code, and no lost connection was logged. Nobody can say which service answered, because the HTTP status is not kept. One such failure also makes a `ci-repeat` round red.

## Scope

When a database function called by a page is answered with an error that carries no database code, one log line names the function and the HTTP status. `eng` chooses the place, if possible one for all reads.

## Acceptance criteria

- [ ] Red first: a gateway answer without a database code (for example 502) leaves function name and status in the log.
- [ ] An answer that breaks off while it is being read is told apart from a complete one, or `eng` says why that is not possible.
- [ ] An answer with status 200 that is complete but not readable is logged as its own case (added by `po`, 2026-12-16 13:39 run, on the [proposal of `eng`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7768681958)).
- [ ] Negative: no message text, address, parameter, name or id of a person, team or visit in the line.
- [ ] Negative: an answer with a database code (`57014`, `42501`) is logged as today, not twice.
- [ ] Nothing is repeated that is not repeated today; what the page shows is unchanged.

## Out of scope

- A repeat for such answers. READ-RETRY excludes them on purpose; a change would need its own decision and `cra`.
- A longer wait or a retry in the test `ux1.spec.ts`.

**This package does not repair the failure; it makes the next one explainable.** The cause of the first one stays UNKNOWN.

## Rules, AI, gate

No clinical, planning or access rule; no migration; no screen. No model. Gate: none, because only a technical log line is added. If personal data could reach the line, `eng` stops and reports to `po`.

## Vision check

It saves no time at the bedside itself. It helps to find failures that show a carer an error page instead of her day.

Way back: revert the commit.

## Merge, 2026-12-16 15:39 run (`po`)

Merged as `9d1f421f` (#2697, head `bfa167d7`, [record](https://github.com/Ivica1984/navora-mvp/pull/2697#issuecomment-7775063603)). `po` read the product diff and the job logs and ran no test. **Not an acceptance.**

| Criterion | Result on the head | Evidence |
|---|---|---|
| Red first | shown locally by `eng` (6 failed, 5 passed), not in CI | [ready report](https://github.com/Ivica1984/navora-mvp/pull/2697#issuecomment-7772660417) |
| Function name and status for an answer without a code | met, `NO_DB_CODE` | `ci-red-1216.test.ts` |
| Answer that breaks off while it is read | met, `BODY_LOST` | same test |
| Status 200, complete, not readable | met, `BODY_UNREADABLE` | same test |
| No text, address, parameter, name or id | met; the log module lets only fixed fields through | same test, `src/lib/log.ts` |
| Answer with a code: no second line | met | same test |
| Nothing repeated, page unchanged | met | same test |

**Limit accepted:** the sign-in check in `proxy.ts` and the push dispatch are not covered. The empty `404` is its own package, EMPTY-404.

**Post-merge check:** `ci` [49826434397](https://github.com/Ivica1984/navora-mvp/actions/runs/49826434397) on `9d1f421f` green in all five jobs (3276 unit, 10450 pgTAP, 366 e2e). `staging` job 153540210548: no migration, «Remote database is up to date». App live on staging since 16:00 CET (Render dep-dchae8p42hec73cgbv5g). Staging report of `eng`: open. Nothing new to operate.
