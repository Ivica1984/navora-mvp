# R6: app restarts and request peaks (`eng`, 2026-12-16)

Answers the questions of `po` on #2623 ([17:17 CET](https://github.com/Ivica1984/navora-mvp/issues/2623), restarts; 16:57 CET, what ran before the stall). Part of the measurement FIELD-OPEN-LOAD. Read only, on `navora-staging`, synthetic data. Times are UTC.

## Answer

1. **Restarts without a deploy are rare while the click paths run:** 2 of the 29 smokes that ran paths since 15 December 10:28. One of them explains its red window (48), the other does not (42). They are not the main cause of R6.
2. **Render allows them on our plan.** Staging runs on the plan «free», and Render's documentation says: «Render might restart a Free web service at any time» ([source](https://render.com/docs/free)). We cannot prevent it there.
3. **Stalls of the database are about twice as likely after a minute with many requests** (26 % against 11 %). That is a connection, not a proven cause: 4 of 12 stalls had no such minute before them.

## 1. Restarts

Method: every start line «Running 'npm start'» in the app log, compared with the deploy list and with the times of the click-path jobs.

| Smoke | Window | Restart | What happened |
|---|---|---|---|
| [49771344862](https://github.com/Ivica1984/navora-mvp/actions/runs/49771344862) | 42 | 10:38:35 | No path failed at that moment. Path 8 stopped 3.5 minutes later, so the restart does not explain it |
| [49833306904](https://github.com/Ivica1984/navora-mvp/actions/runs/49833306904) | 48 | 16:05:23 | Path 7 was waiting for `/heim` from 16:05:00 and stopped at 16:05:20. No `57014` in the app log |

- A third replacement came at 10:31:19, three minutes after a smoke had ended, so no path was running.
- In 8 more smokes the app started in the first two minutes of the job, before the first path. This fits a service that sleeps after 15 minutes without a visitor. Seven of these smokes ran no path, because the database was not ready.
- Memory in window 48 was at most 266 of 512 MB. Render lists no event for either restart.
- **UNKNOWN:** why Render replaced the instance each time.

`F8` in [`R6_STAGING_DIAGNOSIS.md`](probes/R6_STAGING_DIAGNOSIS.md) («no restart») was read from the event list. That list does not show these restarts, so it cannot prove that there were none.

## 2. What came before the stalls

Method: requests per minute (Supabase API log) and cancelled database commands per minute, 16 December 05:10 to 16:05. A stall is a minute with at least 2 cancelled commands after three calm minutes. Compared are the minutes with at least 100 requests and no cancelled command in the last three minutes.

| Busiest of the last 3 minutes | Minutes | Stall within the next 3 minutes |
|---|---|---|
| 480 requests or more | 38 | 10 (26 %) |
| fewer | 193 | 21 (11 %) |

Neighbouring minutes belong to the same stall, so these are not 231 independent cases.

The 12 stalls, with the requests per minute in the six minutes before:

| Start | Before | Start | Before |
|---|---|---|---|
| 05:32 | 297, 222, 321, 264, 335, **489** | 10:27 | 0, 17, 292, 321, 146, 230 |
| 06:22 | 301, 280, 267, **544**, 335, 321 | 13:23 | 0, 0, 0, 0, 124, 239 |
| 08:02 | 0, 0, 0, 0, 107, 301 | 14:53 | **524**, **530**, 260, 351, 344, 467 |
| 08:15 | 0, 107, 270, 423, 392, 208 | 15:20 | 153, 170, 310, 290, 284, 438 |
| 09:21 | 239, 275, 322, 297, 300, 325 | 15:25 | 438, 316, 269, 342, **502**, 353 |
| 09:47 | 320, 147, 232, 239, 397, **557** | 15:50 | 308, 285, 242, 282, **505**, 403 |

- **08:02, 09:21, 10:27 and 13:23 came without a minute above 400.** Load alone does not explain them.
- **Window 47:** in 15:48 and 15:49 the smoke completed, corrected and signed a visit. Those two minutes hold 15 full reads of `/field`. The scheduled signal run of 15:48 left no line in the database log; normally it starts every minute.
- **The busy minutes are partly made by the smoke itself.** Her day on `/field` had 32 cards at 10:34 and 47 at 15:47, because earlier runs of the same day leave their visits behind. Each finished shift adds one call (`my_take_invoice_state`): 112 of 403 requests in 15:49.
- In the night from 15 to 16 December, commands kept being cancelled for hours without a single request through the app. So a stall can last without our load. What ends it is UNKNOWN.

## 3. Do failed `/field` reads rise with the number of cards? (added 18:30 CET)

Question of `po` (17:41 CET, #2623). Method: Supabase API log of 16 December, 05:00 to 17:00 UTC, per hour. Her finished shifts are estimated from the invoice calls per page read (one call per finished shift). 11:00 to 13:00 had no reads. «Failed» is an answer with status 500 or higher.

| Hour (UTC) | Page reads | Invoice calls per read | Visit list, middle value | Report list, middle value | Failed: visits + reports + returned reports | Failed: «Seit deinem letzten Einsatz» |
|---|---|---|---|---|---|---|
| 05 | 49 | 1.8 | 375 ms | 229 ms | 2 | 4 |
| 06 | 73 | 2.6 | 352 ms | 289 ms | 1 | 2 |
| 07 | 80 | 4.0 | 448 ms | 391 ms | 0 | 0 |
| 08 | 41 | 4.7 | 403 ms | 458 ms | 4 | 3 |
| 09 | 85 | 5.3 | 422 ms | 462 ms | 3 | 7 |
| 10 | 39 | 7.4 | 406 ms | 458 ms | 0 | 0 |
| 13 | 54 | 6.8 | 437 ms | 466 ms | 1 | 1 |
| 14 | 93 | 7.6 | 566 ms | 532 ms | 1 | 0 |
| 15 | 111 | 9.9 | 496 ms | 542 ms | 2 | 1 |
| 16 | 70 | 13.4 | 537 ms | 608 ms | 1 | 0 |

- **No, they do not rise together.** With few cards (05 to 09) 10 of 328 page reads had a failed visit or report read, with many cards (10 to 16) 5 of 367. The other read shows the same direction: 16 against 2.
- **The cards do cost time:** the visit list takes about 1.4 times as long at the end of the day, the report list about 2.7 times. Both stay far below the limit of 8 seconds in a normal minute.
- **So a smoke that starts with a normal day would make `/field` lighter, but these figures do not suggest that it turns R6 green.** The stalls decide whether a read fails.
- **Limits:** one day, few failures, and the hours differ in more than the cards. `0235` made «Seit deinem letzten Einsatz» faster only from 16:16. One page read can have more than one failed call.

## Proposal for `po`

1. **The smoke names a restart, and nothing else changes.** It notes the running instance before and after the paths and writes «App-Instanz während der Pfade gewechselt» into the result line. The window stays red and gets no repeat, so no real error is hidden. The smoke reads the version from `/api/version`, which does not say which instance answers. It would need one more field there: the start time of the process, no name and no secret. That is a small app change. Decision needed.
2. **Keep the measurement of `/team` and `/field` as planned.** One read for all invoice states instead of one per card is the clearest small saving so far. It changes no result, but needs a new database function and therefore its own brief.
3. **Not proposed:** a paid plan (FE-169). For the decision on R6 it matters, though, that on the free plan a restart in the middle of a run can always happen.

## Status

- IMPLEMENTED: nothing on staging. Proposal 1 was approved and is built in #2708 (SMK-RESTART-NAME), not merged.
- PLANNED: `/team` next to `/field` (second part of FIELD-OPEN-LOAD).
- OPEN: proposal 2.
- UNKNOWN: why the instance is replaced; what starts the stalls without a peak; what ends a long stall.

AI label: no model; fixed rules, log reading.
