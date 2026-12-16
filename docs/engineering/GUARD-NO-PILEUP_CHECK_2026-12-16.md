# GUARD-NO-PILEUP: first check (`eng`, 2026-12-16)

Answer to scope 1 and 3 of the [brief](../agents/briefs/GUARD-NO-PILEUP.md). No product code changed. Synthetic data.

## Answer

1. **Yes, the page can tell reliably that the first read is still running.** No longer timer is needed.
2. **But the rule needs one addition, decision `po`.** If the first read fails after more than 6 s, the carer would land on the error page more often than today. Proposal: the error page itself then reloads once.

## 1. How the page can tell (MEASURED in a small test app, not in Yunelora)

The command is started inside React's own `useTransition`. Its «pending» sign then ends only when the page read that came with the answer is on the screen or has failed. Production build, Next.js 16.4.6 and React 19.2.8 as in the repository:

| First read | «pending» ends |
|---|---|
| fast | with the new state |
| 9 s | at 9.3 s, with the new state |
| 4 s, ends with the old state | at 4.3 s, old state still shown |
| fails after 4 s | at 4.3 s, with the error page |
| connection cut after 3 s | about 3 s after the tap, with the error page |
| never ends | never (observed for 16 s) |
| two commands in one tap, second read slow | when the second read ends |
| the page's own reload, taking 9 s | at 9.4 s, when that reload ends |
| three other server calls meanwhile, like the signal poll | unchanged, at 9.3 s |
| person leaves the page meanwhile | leaves at once |

**Limits:** it rests on how React and Next.js work together today, so the e2e test must guard it at every version update. It was measured in Chromium only.

**Way to build it:** start each command in a plain transition. An `async` transition could hold back a change of page until the command has answered (from reading React's rules, not measured).

## 2. The failed read: the brief's «as today» is not what happens today

Criterion 2 asks for exactly one automatic reload after a failed first read. Measured in the same app:

| First read fails | Today | With the rule as written | With one reload from the error page |
|---|---|---|---|
| after 4 s | error page, **no** automatic reload | the same | cards back by themselves |
| after 8 s | the reload at 6 s replaces it: **no error page** | **error page** | error page for a moment, then cards back |

The second reads in this test were fast. On a slow host the reload can fail as well.

**How often (MEASURED on `navora-staging`, request log, 24 h to 16 Dec, about 07:20 UTC):** `field_visits`, `field_since_last` and `field_reports` failed 26 times, each failure enough for the error page. All 26 took longer than 6 s, 17 of them longer than 14 s. 21 were «Seit deinem letzten Einsatz». The log does not say how many followed a tap, and it has gaps. The limit per database command for signed-in users is 8 s.

### Options for `po`

| | Effect | Cost |
|---|---|---|
| **A (recommended)** | After a saved step, the error page of `/field` reloads once by itself. Meets criterion 2 as written, also for early failures that get no reload today. | Touches `field/error.tsx`. The error page shows for a moment. Text typed but not sent in another form is lost, as with every error page today. |
| B | Build the rule without it. | More error pages than today on a slow host. Not recommended. |
| C | Stop the package. | The extra load stays. |

Waiting for FIELD-DEGRADE is no way round: «Seit deinem letzten Einsatz» is outside its part 1, because a hidden list would make the start record false.

## 3. Rule for the build (PLANNED, with option A)

- At 6 s: reload if the first read has ended and the old state still shows; otherwise wait for its end.
- At 14 s: «Seite neu laden» as today, counted from the answer, whatever the reload does.
- One automatic reload for the whole page, never next to a running read (AUT-394, criterion of `po` since 08:50). One shared place above the write sites knows all running reads, the page's own reload included. This does not look like a larger rebuild. Two sites waiting at the same time: not measured, gets its own test.
- The error page counts as part of the same limit.
- A site that does not report its read keeps today's behaviour.

## 4. Where the two time limits are used

| Place | Changes? |
|---|---|
| Visit card and corrected time on `/field` (`committed-guard.ts`) | yes |
| `/field`: report, quality, absence, «Ich kann nicht», visit end, cover, observation (`write-guard.ts`) | yes |
| Interruption follow-up, one form shared by `/field` and `/team` | only with `po`'s agreement |
| The same follow-up form on `/operations`, the safety alert form on `/intake` | no; the guard does nothing there today |
| 13 write sites on `/team` | no; candidates later, same fault |

## 5. Red test

`tests/e2e/guard-no-pileup.spec.ts` on the probe [#2679](https://github.com/Ivica1984/navora-mvp/pull/2679): red as intended in the `e2e` job 153234925524 (the other 353 tests passed). In the real app the page started its own full read 6.6 s after the tap, while the first one ran until 8.5 s.

## Questions

- `po`: option A? May the interruption follow-up change with it?
- `uxa` (at the gate): is the short error page acceptable, or should it say that it is reloading?

**Estimate:** 1 to 2 runs after the merge of TAP-LOCK-ORDER-F1. **No promise that R6 turns green.**

AI label: no model; a fixed rule.
