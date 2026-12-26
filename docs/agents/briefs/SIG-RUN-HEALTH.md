---
id: SIG-RUN-HEALTH
title: The platform reports a late or skipped safety-signal run by itself
author: po
status: approved
updated: 2026-12-04
---

# SIG-RUN-HEALTH — the platform reports a late or skipped safety-signal run by itself

**Draft by `po`, scheduled run 2026-12-04 08:39 Europe/Zurich** (step G after the SIG-JOB-COST acceptance). ~~Not approved, not active. Start needs a founder «Ja» …~~ **Approved by `po` 2026-12-04 15:39** with the amendment at the end of this file, which fixes the residual list and overrides the draft criteria where they differ. Reason the founder «Ja» is no longer needed: FE-150 (3) kept `eng` on HEIM-DP only until HEIM-DP was complete; HEIM-DP is complete from the PO side since 15:39 (FE-150 (7)(b), `ABNAHMEAKTE.md` §2).

Sources: `cra` CGR-325 (gate record on #2185, `docs/agents/reports/CLINICAL_GOVERNANCE.md`), `aia` AUT-313 (review 135), AUT-314 (review 136), AUT-188 (#1679); PO proposal in journal `2026-12-04-0539-po.md` (E).

## Problem

IMPLEMENTED (fact): `private.evaluate_all_signals()` runs every minute (pg_cron `navora-sig1-signals`) with a per-organisation advisory lock; a concurrent run skips that organisation (proven exactly-once, pgTAP 210 B3, CI step `concurrency-sig1-lock`). `signal_scheduler_runs (organization_id, ran_at)` records runs; the existing health line shows «Signalprüfung läuft nicht» when the last run is older than 5 minutes (SIG2-11, migration 0064).

Gap (CGR-325, S2): a run longer than 60 s, or a skipped organisation, delays a new P1 signal by a minute or more, and **nothing reports it**. Today only a person reading `cron.job_run_details` by hand would notice (SIG-JOB-COST measurement, staging median 3.5–10 s in throttled hours before 0205). AUT-188 (#1679, open): a failed read of the health shows nothing either, so a delay report could fail silently.

## Users and journey step

Visit → Quality (safety signals). Readers: the team and the home lead who rely on P1 signals at the minute; Operations, who reads the health line today. Journey step unchanged; no new screen.

## Outcome

When a signal run is late, overruns or skips an organisation, the existing health line of that organisation says so in words, without anyone reading logs, and clears itself when the next run is on time. A failed health read is shown as «Status unbekannt», never as «alles gut».

## Acceptance criteria (proposed fixed residual list; final at approval)

- [ ] **(1) Record:** every run records start, end and, per organisation, done or skipped (lock held). No change to how signals are computed, to cadence, thresholds, recipients or routing.
- [ ] **(2) Report on the existing line (AUT-314 (1)):** the health line of an organisation shows a delay item in fixed words when a run exceeded the limit **L** or skipped that organisation within the last window **W**. **L and W are OPEN and set by `cra` at the gate** (CGR-325 names 60 s; `po` sets no clinical number). No new screen, channel or notification.
- [ ] **(3) No acknowledgement (AUT-314 (2)):** the item clears when the next run for that organisation is on time; the count per organisation and day is the measure.
- [ ] **(4) Failed read (AUT-188, #1679):** if the health read itself fails, the line shows «Status unbekannt» in words, never empty and never green.
- [ ] **(5) Positive test:** a synthetic long run in CI (pgTAP, injected delay or held lock) produces exactly one delay item for the affected organisation.
- [ ] **(6) Negative tests:** a normal run produces none; another organisation's run never shows on this organisation's line; roles without access to the health line see nothing new; the evaluation result (signals, deliveries, escalations) is identical with and without the recorder (equivalence as in SIG-JOB-COST 209/210).
- [ ] **(7) Regression:** all pgTAP, unit and e2e green; after the merge a full `staging-smoke` on the merge commit or later; the health line at 390 px in `ui-screenshots`.

## Rules and their input class

One monitoring rule: «run late or organisation skipped» — input class *visit/schedule fact* (system timing fact). Its limit L and window W are set by `cra`; no clinical content.

## AI leverage

No AI leverage, with reason: this is deterministic self-monitoring. Steps: Remove: nobody reads `cron.job_run_details` by hand; Rules: fixed limit L/W; Monitor: continuous, per run; AI prepares / human reviews / decides / signs: not touched. Data: synthetic only; D-35 rule A unchanged. The AI must never change a signal rule, threshold or cadence in this item.

## Integration (FE-136)

1. Views changed: the existing health line on `/operations` and the signal banner area on `/team` (exact place confirmed by `uxa`); all other views unchanged.
2. Shared records: `signal_scheduler_runs` (extended or one small run table, `eng` decides); no duplicate signal data.
3. Downstream workflows: none; signals and deliveries unchanged.
4. Notifications and audit: no notification (by design, AUT-314); the run record is the audit.
5. Deterministic protection: tests (5), (6); catalogue guards as in SIG-JOB-COST criterion (5).
6. Staging path: none new; the full smoke is the regression proof.

## Out of scope

Push or e-mail alerts; any change to signal rules, cadence, thresholds, recipients; auto-remedy of a slow run; compute upgrade (FE-059); SIG-JOB-COST-LAPSE; STG-LOAD-1.

## Constraints and references

CGR-325, AUT-313, AUT-314, AUT-188 (#1679); SIG1–SIG5, SIG2-11; D-28, D-32; FE-150 (3), FE-151, FE-059, FE-089 (3). Before «released for real persons and data» (CGR-325).

## Reviews

Gate `cra` (limit L, window W; no signal lost or delayed by the recorder), `uxa` (wording and place on the health line, 390 px). `aia` advisory (AUT-313/314 met). `lca` not needed (no personal data added).

## Vision check (FE-070 (7), short)

Value 1 and 2 protected indirectly (P1 reaches the team on time, and a delay is visible); value 5 (nobody watches logs). No hierarchy, no dispatcher: the team sees its own line. No money flow, no new data. Estimate: 2–3 `eng` runs (estimate, not measured).

## Open questions for engineering

1. Is `signal_scheduler_runs` enough to derive «skipped» and «overran», or does the run need its own record?
2. Can the long run be simulated in pgTAP without a real sleep (injected clock), so the test stays fast and deterministic?

## PO status

**2026-12-04 08:39 Europe/Zurich:** `draft`. Not in *Next up*. Waits for a founder «Ja» (FE-150 (3)) or for the HEIM-DP hand-over to close.

## PO amendment and approval 2026-12-04 15:39 (scheduled PO run; after the HEIM-DP acceptance; inputs `eng` [`SIG-RUN-HEALTH_ENG_ANSWER.md`](../../engineering/SIG-RUN-HEALTH_ENG_ANSWER.md) §1–§9, `cra` CGR-326/CGR-327 (`CLINICAL_GOVERNANCE.md` 2026-12-04 15:30, #2201), `uxa` UXR-394/UXR-395 and design proposal P-1 to P-4 (`UX_REVIEW.md` 2026-12-04 15:24, #2200), `aia` AUT-315 to AUT-317 (reviews 137, 138, #2199))

**Status: `approved`, synthetic data only, gate «Simulation, synthetic data».** A named safety package (CGR-325, S2) in Block HEIM-DP's slot: HEIM-DP is complete from the PO side, the next feature block waits for the founder (journal 15:39). One package in build. `eng` decides HOW; this amendment fixes WHAT. **Fixed residual list (FE-089 (3)) = criteria A1–A10 below**; they replace draft criteria (1)–(7). Findings after the gate window go to named follow-ups.

**Why `eng`'s finding changes the draft (IMPLEMENTED facts, `eng` §2–§3, read-only check of `navora-staging`, not re-measured by `po`):** a run that fails, is cancelled or never starts cannot record itself; on 2026-12-03 evening the evaluator was absent for up to 13.6 min, and 22 gaps of 2–5 min were invisible to everyone. So lateness is measured from the **gap**, not from the late run.

**Acceptance criteria (fixed):**

- **A1 Measure (CGR-326):** lateness of an organisation = the gap since its last **committed evaluation**: the moment an evaluation by the cron run or by the page poll is committed, not when it starts (`signal_evaluations.evaluated_at` holds the start of the evaluating transaction and can lie earlier; it is not the measure point). *Wording corrected 2026-12-04 20:05, founder order; see «PO wording correction 2026-12-04 20:05» below.* A cancelled, failed or never-started run is therefore reported by construction; a lock-skip covered by a poll is not a gap. No separate «harmless skip» rule. `signal_scheduler_runs` and CR-077 («läuft nicht», 5 min) stay unchanged for «is the scheduled evaluator running». No change to how signals are computed, to cadence, thresholds, recipients, routing; `private.evaluate_signals` stays unchanged (pgTAP equivalence as in 209/210: same signals, deliveries, escalations with and without the recorder).
- **A2 Limit and window (`cra`, PROVISIONAL technical limit):** **L_live = greater than 2 × `private.signal_evaluator_interval()`** (today > 120 s), as an expression, never a literal. **W = the current Europe/Zurich day.** The clinically tolerable P1 delay is UNKNOWN (owner `clinical`, D-27); this package sets no clinical number.
- **A3 Live and after the fact (AUT-316, CGR-326):** the reader shows «verzögert» while the gap at read time exceeds L_live (no write); after the evaluator is back, «heute verzögert» stays for the rest of W with the time span (Operations/admin line), and clears by itself at the end of W. No acknowledgement, no new channel, push or e-mail (AUT-314).
- **A4 State order (CGR-326; words by `uxa`):** «Status unbekannt» → «läuft nicht» (CR-077, unchanged) → «verzögert» → «heute verzögert» → normal. One line, one component per place (UXR-395 P-1); never two boxes for one evaluator.
- **A5 Places:** `/operations` and `/admin` in the existing `EvaluatorHealthNotice`. **`/team`: yes, the team sees its own line** (PO decision: `cra` «safe to show to the team», AUT-315, value 4 team autonomy, no Operations relay). Team reader returns per caller organisation **booleans only** (`running`, `late_live`, `late_today`), no time stamps, counts or per-person fields; `signal_evaluator_health()` is not widened. Separate reader or extension of `my_push_state()`: `eng` decides, with the catalogue test on the return type either way.
- **A6 Weight (UXR-395 P-2, P-3):** a technical condition, not a patient signal: amber `attention` with ⚠ and the word, `role="status"`, announced once on change; never the P1 colour, never `role="alert"` (except the unchanged «läuft nicht»). On `/team` the line stands **after** the open P1 cards inside «Sicherheitssignale», never between or above them; the S-1 read-failure line stays first.
- **A7 Failed read (AUT-188 #1679, UXR-394):** a failed health read returns `null` (not `[]`) and shows «Zustand der Signalprüfung konnte nicht gelesen werden.» with «Erneut laden» (≥ 44 px), on `/operations`, `/admin` and `/team`; never empty, never green. Closes #1679 when accepted.
- **A8 Positive tests:** with the injected clock `private.now()` (0067), a gap > L_live yields exactly one «verzögert» live state and one «heute verzögert» record for that organisation and none for another; a failed run (rolled back) followed by a successful one is reported (CGR-326); lock-held skip proven with the existing two-session CI step `concurrency-sig1-lock` (not faked inside one session).
- **A9 Negative tests:** on-time runs produce nothing; organisation A never sees B; `anon` cannot execute any reader; a `team`/`field` member gets booleans only (catalogue test on the return type); equivalence (A1); catalogue guards on `evaluate_all_signals` (`security definer`, `search_path ''`, `push_dispatch_kick`, no execute for `anon`/`authenticated`) and RLS on any new table with no grant to `anon`/`authenticated`; migration idempotent (second apply a no-op); e2e: the first `safety-signal` card stays above the delay line; read-failure e2e (route stub) on all three pages at 390 × 844; `ui-screenshots` 390 and 1440, no horizontal scroll.
- **A10 Regression and staging:** all pgTAP, unit, e2e green; after the merge, migration via the `staging` job, a full `staging-smoke` on the merge commit or later (all 21 paths), `eng` reports Render commit and database version; `ci-repeat` 10/10 for the acceptance.

**Gates (one window, PO_MERGE_PROCESS §4a):** `cra` (A1–A4, A8: nothing lost, nothing delayed by the recorder; L/W as set) and `uxa` (A4–A7, A9 screens). `aia` advisory (AUT-188, AUT-313–316). `lca` not needed: no personal data added (booleans per organisation).

**Out of scope (added):** **SIG-RUN-ISOLATE** (per-organisation sub-transaction so one organisation's error does not abort every organisation's evaluation; `query_canceled` never caught; CGR-327, `eng` §6): named later item with its own `cra` gate, not part of this package. STG-SMK-SCOPE-PRE: moot (AUT-317 closed).

**Estimate:** 3–4 `eng` runs (estimate, not measured: `eng` §7 2–3 plus about one for the team reader).

**Vision check:** value 1/2 protected (a P1 that may be late is visible to the people who act on it); value 4 (the team sees its own safety pipeline, no dispatcher relays it); value 5 (nobody reads `cron.job_run_details`). No money flow, no new personal data, no AI model.

AI label: fixed, checkable rules; no model; no test substitute; synthetic data only; D-35 rule A unchanged.

## PO wording correction 2026-12-04 20:05 (PO live session, founder order «ja korrigiere die fehlermeldung»)

**Why:** `eng` (comment on #2203, 2026-12-04 18:39 UTC) reported that the parenthesis in A1 named `signal_evaluations.evaluated_at` as the committed evaluation, but in the code that field holds the **start** of the evaluating transaction (IMPLEMENTED fact as reported by `eng`, not re-checked by `po` in the database). Brief and code disagreed; the brief was wrong, not the code.

**What changed:** only the parenthesis of A1. The measure stays the one A1 always named in bold: the gap since the last **committed** evaluation. The measure point is the commit, not the transaction start and not the field `evaluated_at`. HOW the commit time is captured is `eng`'s decision (FE-089). No other criterion changed; no criterion added; the fixed residual list A1–A10 stays closed (FE-089 (3)).

**Not decided here:** whether commit-to-commit is the clinically intended measure of CGR-326 is `cra`'s question at the gate window (`eng` asked it on #2203); `po` does not answer it (D-27). The clinically tolerable P1 delay stays UNKNOWN (A2).

AI label: documentation only; fixed, checkable rules; no model; no test substitute; synthetic data only; D-35 rule A unchanged.

## PO status 2026-12-04 21:39 (scheduled PO run; signal (a))

**`in-review`.** `eng` posted `Paket prüfbereit:` on #2203 naming head `3d678c2d4f7ccbbef7c539ddaa299562ddff6ad5`. `po` read the six check runs on that head (`app`, `db`, `e2e`, `ui-screenshots`, `staging` dry run, `codeql`): all `success`; `clean`; not draft. PO did not run tests locally and has not yet read the raw job logs for the evidence table; that table is written at acceptance (after merge, staging and `ci-repeat` 10/10, criterion A10).

**Gate window on `3d678c2d`:** `cra` (A1–A4, A8) and `uxa` (A4–A7, A9 screens) started ca. 21:40 (FE-091 (bh)); `aia` advisory; `lca` not needed. Fixed residual list A1–A10 unchanged (FE-089 (3)).

**UXR-396 / UXR-397:** wording is `cra`'s (UXR-396) and `po`'s with `cra` (UXR-397, whom the team informs when «läuft nicht»). Not a merge condition; `po` decides after the `cra` answer, as a follow-up if needed.

**Recorded, not this package:** `eng` observation (journal 2026-12-04 21:20) that a second no-show of Testfall 08 on the same day breaks later plan saves of that case in `vis1`/`vis2` e2e (cause UNKNOWN); named follow-up **E2E-TF08-ORDER** for `eng` after the merge.

AI label: fixed, checkable rules; no model; no test substitute; synthetic data only; D-35 rule A unchanged.

## PO status 2026-12-04 22:39 (scheduled PO run; signal (b): both gate lines on `3d678c2d`)

**Merged, not accepted.** `cra-gate: #2203 3d678c2d clear` ([7423719744](https://github.com/Ivica1984/navora-mvp/pull/2203#issuecomment-7423719744)) and `uxa-gate: #2203 3d678c2d clear` ([7423701656](https://github.com/Ivica1984/navora-mvp/pull/2203#issuecomment-7423701656), [7423728591](https://github.com/Ivica1984/navora-mvp/pull/2203#issuecomment-7423728591)); PO_MERGE_PROCESS §4 conditions 1–7 met ([record](https://github.com/Ivica1984/navora-mvp/pull/2203#issuecomment-7425008778)). #2203 merged on head `3d678c2d` → `9269f902`. Founder order FE-152 (build to the end, then to `po`) was already met on that head. PO did not run tests locally.

**Open for acceptance (A10):** `ci` green on the merge commit; the `staging` job log shows 20261021000206 applied to `navora-staging`; full `staging-smoke` on the merge commit or later; `eng` reports Render app commit and database version; `ci-repeat` 10/10 (`db`, `e2e`) inside the ADR-198 window. Then evidence table and `ABNAHMEAKTE.md`.

**Named follow-ups (no merge condition, FE-089 (3)):**
- **SIG-RUN-HEALTH-F1** (CGR-328, advisory S3; before «released for real persons and data»): no false delay after one swallowed recorder error (`t_prev` from the later of commit and evaluation), and a recorder that failed on the last commit is visible on the Operations line; pgTAP as `cra` names it.
- **SIG-RUN-HEALTH-F2** (wording and place; words `uxa`, safety `cra`): CGR-329 (a) = UXR-396, (b) name the pages that keep the evaluation running («Team, Einsatz oder Operations»); UXR-401 place of the amber items on `/operations` (`cra` decides the position of a safety signal); UXR-402 never-answering poll on `/team`; UXR-403 read time or poll on `/operations` and `/admin`.
- **UXR-397, decided by `po`:** when the line reads «läuft nicht», the team's next step is to keep one of the pages Team, Einsatz or Operations open and to tell Operations of its organisation (`cra` CGR-329 (c)); `uxa` writes the words in F2. No new recipient, no new notification.
- Clinically tolerable P1 delay stays UNKNOWN (owner `clinical`, D-27); the limit stays technical and PROVISIONAL (CR-295).

## PO status 2026-12-05 03:39 (scheduled PO run; signal (d): `ci-repeat` 10/10 on an integrated commit containing `9269f902`)

**`accepted` for the simulation** (gate «Simulation, synthetic data»; not released for real persons and data) on the named integrated commit **`24e7ead7`** (`recovery/main`; contains merge commit `9269f902`, checked by `po` with git). The `ci-repeat` was started by `eng` for SIG-RUN-ISOLATE; it runs the whole `db` and `e2e` suites on `24e7ead7` and therefore covers A10 as well. PO did not run tests locally; evidence read by `po` from GitHub job logs unless marked.

| Criterion | Result | Evidence |
|---|---|---|
| A1–A4 measure, limit, live and after the fact, state order | met | `cra-gate: #2203 3d678c2d clear` ([7423719744](https://github.com/Ivica1984/navora-mvp/pull/2203#issuecomment-7423719744)); pgTAP `211_sig_run_health` «ok» in all 10 `db` repeat logs |
| A5–A7 places, weight, failed read | met | `uxa-gate: #2203 3d678c2d clear` ([7423701656](https://github.com/Ivica1984/navora-mvp/pull/2203#issuecomment-7423701656)); e2e `sig-run-health.spec.ts`, `zz-sig-run-health-a6-order.spec.ts` inside «302 passed» ×10 |
| A8, A9 positive and negative tests | met | pgTAP 211 ×10; `concurrency-sig1-lock` step in `db`; e2e as above |
| A10 regression and staging | met | `ci` 47431030203 on `9269f902` all jobs `success`; `staging` job 145391564686 applied 20261021000206 (read 2026-12-04 22:39); `staging-smoke` 47431030104 on `9269f902` green only after one rerun (path 18 in a Render deploy swap, cause UNKNOWN), therefore counted: full `staging-smoke` **47448644422 on `25eaac32` (later commit) «22 passed», `FAILED_PATHS: 0`, no rerun**; Render and database version from the `eng` report 7426025866 (then 20261021000206, now 20261021000207); **`ci-repeat` [47465934440](https://github.com/Ivica1984/navora-mvp/actions/runs/47465934440) on `24e7ead7`, 22/22 in attempt 1 inside the window 03:10–03:31; `db` ×10 «Files=208, Tests=8770», «Result: PASS», 0 «# SKIP»; `e2e` ×10 «302 passed», no failed, flaky or skipped line** |

**What a team or Operations can additionally see on staging:** a line «Signalprüfung» on `/team` and `/operations` (and `/admin`): nothing, «verzögert», «heute verzögert» or «läuft nicht»; an open P1 card always stays above it. A delay cannot be provoked on staging (CI only). Honest limits and follow-ups unchanged: SIG-RUN-HEALTH-F1 (CGR-328), SIG-RUN-HEALTH-F2 (CGR-329, UXR-396, UXR-401–403), E2E-TF08-ORDER; clinically tolerable P1 delay UNKNOWN (`clinical`, D-27). #1679 (AUT-188) closed by `po` in this run: A7 verified in the e2e logs of the repeat (`sig-run-health.spec.ts:45` «a failed evaluator health read is «Status unbekannt», never silence» on `/operations`, `/admin`, `/team` at 390 × 844, ✓ in each `e2e` repeat log). AI label: fixed rules only; no model; no test substitute; synthetic data only; D-35 rule A unchanged.
