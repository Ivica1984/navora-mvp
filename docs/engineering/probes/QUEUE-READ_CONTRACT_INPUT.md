# QUEUE-READ: contract input of `eng`

Written 2026-12-17, 21:42 CET, for `po` and `cra`. Contract: [brief](../../agents/briefs/QUEUE-READ.md). Red probe: [#2795](https://github.com/Ivica1984/navora-mvp/pull/2795). Nothing of this is built (PLANNED). AI label: no model; fixed rules.

## The fault is reproduced

`e2e` [154635672309](https://github.com/Ivica1984/navora-mvp/actions/runs/50147411274/job/154635672309) on the probe: 4 red as intended, 457 passed. The read is held back for 10 s, and the save does not leave within 3 s:

| Page | Tap | Held back by |
|---|---|---|
| `/field` | «Einsatz starten» | the signal read every 30 s |
| `/field` | «Bericht unterschreiben» | the same |
| `/team` | «Einsatz speichern» | the signal read and the line about the signal run |
| `/field`, «Heute machen» | «Auf heute verschieben» | the question about other visits |

## How I would build it

The same way as OVERLAP-READ (ADR-270): the three questions leave the queue of the server actions and become ordinary POST requests with her own session.

- `POST /api/signals/mine` calls `my_signals()` and then hands new deliveries to the sender, as today. `POST /api/signals/run-state` and `POST /api/visits/move-leaves` only read.
- The database still decides who gets what. No migration, no change of rights.
- JSON only, as in `/api/visits/look-back`, because `my_signals()` also writes. So no form of another website can trigger it.
- The interval of 30 s, the sentences and the time limits stay.

## Four things that need care

1. **A late answer can show a signal as open although she has taken it.** Today the queue prevents this by accident. Without the queue, a read that started before her tap can answer after it. The same holds for a page that was loaded again meanwhile. Solution: an answer counts only if nothing newer has arrived since it was asked.
2. **Reading again after «Ich übernehme».** Today this read waits for a running one. In future the page drops the running one and asks again. The page then has one open read, but the server may still finish the dropped one. A second evaluation is prevented by the limit of 15 s per organisation in the database.
3. **A read still running after 30 s** counts as failed, as today: «nicht aktuell», and no second one is started.
4. **Signed out meanwhile:** no answer, so the banner says that it is not current. It never says that there is nothing.

## Question for `po` and `cra`

The criterion says «never twice at once from one page». Is point 2 enough for it: one open read per page, a dropped one may finish on the server, and never two evaluations within 15 s? If not, the page must wait for the running read after «Ich übernehme», and she sees the signal as open for longer. I recommend point 2.

## Tests beside the four red cases

- She takes a signal while a read is running: the late answer does not bring it back as open.
- The existing signal tests stay unchanged and green.
- Not signed in, and access ended: no signals and no answer. Wrong input: refused.
- The question of «Heute machen» fails or is late: no sentence, and saving stays possible.
- `field-57014a-one-render.test.ts` lists the three server functions as «reads only». The entries go because the functions go.

**Estimate:** one PR, two to three hourly runs. Gate: `cra`. Nothing she sees should change, so no `uxa` gate.

# Staging smoke: which path needs which

Answer to the [request of `po`](https://github.com/Ivica1984/navora-mvp/issues/2623#issuecomment-7815308190). Read in `tests/staging-smoke/founder-click-paths.spec.ts`; not tried out. No build.

Today the first red path stops all later ones.

| Paths | Need an earlier path? |
|---|---|
| Sign-in check | No. All others need it: if it is red, stopping is right |
| 1, 2, 4 to 9, 11 to 18, 22 | No. Each creates what it needs |
| 3, 23, 24, 25, 26 | No, but they share the same two people and today's hours. A path that stopped half-way can leave a visit or an absence behind |
| 19 | No |
| 20 | **Yes, 19.** It looks for the absence that 19 records |
| 21 | Does not need 19, but **cleans up after 19 and 20.** It should run even if they are red |

**Proposal, for `po` to decide later:**
- After a red path the others go on; only 20 is skipped if 19 is red.
- After two red paths in a row the run stops. Otherwise a stalled host costs up to 15 minutes per path.
- The result stays red and `full=no`, and R6 does not get easier.

**Benefit:** in the [run of this evening](https://github.com/Ivica1984/navora-mvp/actions/runs/50141803404), 14 paths after path 7 did not run. How many would have been green on that host is UNKNOWN.
