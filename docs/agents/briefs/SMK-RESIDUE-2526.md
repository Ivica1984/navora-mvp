---
id: SMK-RESIDUE-2526
title: Smoke paths 25 and 26 leave no leftover cases, choose only a free slot, and say why the day proposal named nobody
author: eng (proposal on #2949, scheduled run 2026-12-23 15:09; red probe #2951 at 9a4beb1e, run 19:09); approved by po 2026-12-23 20:39 with R1 to R4 (aia AUT-440)
status: merged (not accepted)
updated: 2026-12-23
---

# SMK-RESIDUE-2526

**Approved by `po` in the scheduled run of 2026-12-23 20:39 CET as a test-instrument package (test code only).** Block TEAM (FE-153, FE-171). The contract is `eng`'s proposal (a) to (c) in the [15:09 note on #2949](https://github.com/Ivica1984/navora-mvp/pull/2949) and the red probe [#2951](https://github.com/Ivica1984/navora-mvp/pull/2951) (5 red cases, 1 green documenting case, `app` job 158830806834 red by design), with the amendments R1 to R4 below from `aia` [AUT-440](https://github.com/Ivica1984/navora-mvp/pull/2951).

**Problem (IMPLEMENTED as a reading by `eng`, read-only on `navora-staging`, 15:10):** paths 25 and 26 fail with «kein Vorschlag» because the day proposal refuses with `not_found_reason = overlap`: earlier aborted smoke runs left open cases with planned visits in the same slot. The double-booking rule works; the test instrument does not clean up after itself and its day choice ignores visits already in the slot. Every aborted run adds one more visit, so the next run fails too. This blocks `full=yes` for the one TEAM hand-over (FE-171) whatever `57014` does.

**Benefit:** a smoke verdict about paths 25 and 26 means something again: a red is a product or load fault, not leftover test data. No product benefit for carers by itself; it is the evidence the TEAM hand-over needs.

## Scope (as proposed by `eng`)

- **(a)** Before path 25 or 26 starts, close the leftover «Test Wochenvorschlag…» and «Test Abwesenheitsvorschlag…» cases of earlier runs through the UI, like path 23's residue step, with the same `[smoke-residue]` log line.
- **(b)** Choose the day only if no open team visit already lies in `PATH25_SLOT` or `PATH26_SLOT`.
- **(c)** Print `day-plan-reason` and the slot's free, absent and busy counts (no names) before the assertion (AUT-438).

## Amendments by `po` (from AUT-440)

- **R1 (source fix):** each of paths 25 and 26 closes the cases it created in its own `finally` step, also after a failed assertion or a time-out, with the same `[smoke-residue]` line. In a healthy run (a) then finds 0.
- **R2 (monitored number):** the count closed by (a) and by R1 is logged per run as a number, no names, no ids.
- **R3 (no hidden fault):** if no day 2 to 7 days ahead is free after (a), the path fails with «residue not cleaned». It never moves silently to a later day.
- **R4 (no weaker check):** the assertion «a colleague is named (not «kein Vorschlag»)» and every other assertion of paths 23 to 26 stay as they are. Nothing in this package changes product code, a migration, a rule, a word on screen or the team's confirmation.

## Non-goals

- No product code, no migration, no `src/` or `supabase/` change.
- No manual clean-up of the seven residue cases on `navora-staging` outside a smoke run (writes only by the smoke itself, as path 23 does).
- No change of the smoke schedule, the host-readiness rule or other paths.

## Tests

- Red first: the five `RED:` unit cases of #2951 turn green; the documenting case stays green.
- New unit cases for R1 (clean-up runs after a thrown assertion), R2 (count logged, no name field) and R3 (no free day → «residue not cleaned»).
- `npm test`, `db`, `e2e` complete in CI; staging evidence: the first `staging-smoke` window after the merge with the `[smoke-residue]` counts and the paths 25 and 26 result. A green path 25 or 26 on 2026-12-24 alone proves nothing (date moves past the residue day, `eng` 15:09), so the evidence is the logged counts plus (c).

## Gates

- **`aia`** (author of AUT-438 and AUT-440): R1 to R4 met. `cra`, `uxa`, `lca`: not needed (no product, word or rule change).
- Residual list fixed at (a) to (c) and R1 to R4 (FE-089 (3)).

ESTIMATE (from `eng`): one to two runs. AI label: no model; fixed rules on synthetic data.

PO did not run tests locally; this is an approval of a contract, not a review of built code.

## Merge evidence (`po`, 2026-12-23 22:39 run)

PO did not run tests locally; evidence read from the API, the ready report and the gate line. **Merged, not accepted** (FE-171: one TEAM hand-over).

| Criterion | Result | Evidence |
|---|---|---|
| (a) leftover cases of earlier runs closed before paths 25 and 26 | built; staging proof OPEN | unit cases in `tests/unit/smk-residue-2526.test.ts` (22 tests, `app` job 158922737266); `[smoke-residue]` count due from the first morning window |
| (b) day chosen only if the slot is free | built | unit cases (overlap, day choice); `aia` R3 yes |
| (c) reason and counts printed before the assertion, no names | built | `aia` R2 yes; AUT-442 (low) on `FAILED:` lines quoting a synthetic case name |
| R1 own clean-up after failure or time-out | built as `afterEach` in a fresh context | `aia` R1 yes (body `finally` cannot run on a Playwright time-out; global time-out covered by (a) of the next run) |
| R2 count logged per run, no names or ids | built | `aia` R2 yes |
| R3 «residue not cleaned» instead of a silent day move | built | unit cases; `aia` R3 yes (wording nit in AUT-442) |
| R4 no assertion weakened | yes | `aia` R4: no `expect` removed; removed lines only import, comment, `planDay`, path 23 regex (same pattern), path 26 message (now conditional) |
| Red first | yes | five `RED:` cases of probe #2951 green on `2f6f0737` |
| CI on the head | green | `ci` 51430691427 (`app`, `db` 245 files / 11016 tests, `e2e` 526 passed, `ui-screenshots`, `staging` no migration); `codeql` 51430691371 |
| Gate | `aia` clear | [`aia-gate: #2953 2f6f0737 clear`](https://github.com/Ivica1984/navora-mvp/pull/2953#issuecomment-8009936117), 22:42 |
| Merge | `b947427e` | [record](https://github.com/Ivica1984/navora-mvp/pull/2953#issuecomment-8009948394); push `ci` on `b947427e` still running at the end of this run |
| Staging evidence | OPEN | first `staging-smoke` click-path window on a commit containing `b947427e` |

Gate: Simulation, synthetic data.
