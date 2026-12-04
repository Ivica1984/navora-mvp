---
id: SIG-RUN-HEALTH
title: The platform reports a late or skipped safety-signal run by itself
author: po
status: draft
updated: 2026-12-04
---

# SIG-RUN-HEALTH — the platform reports a late or skipped safety-signal run by itself

**Draft by `po`, scheduled run 2026-12-04 08:39 Europe/Zurich** (step G after the SIG-JOB-COST acceptance). **Not approved, not active.** Start needs a founder «Ja»: FE-150 (3) keeps `eng` on HEIM-DP only, and FE-151 opened exactly one exception (SIG-JOB-COST). This draft changes no order and no founder decision.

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
