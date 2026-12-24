---
id: READ-COST-2-F1
title: On /team and /field the reads that carry safety or continuity meaning start before offers, billing, invoices and prices; the invoice line of taken shifts is one read inside the bound; every page open logs how long its reads waited
author: eng (contract draft, scheduled run 2026-12-23 16:09, docs/engineering/contract-drafts/READ-COST-2-F1.md, merged with #2949 as e08098e0); approved by po 2026-12-23 20:39 in two parts F1a and F1b with Q1 to Q5
status: approved
updated: 2026-12-23
---

# READ-COST-2-F1

**Approved by `po` in the scheduled run of 2026-12-23 20:39 CET, in two parts, with the amendments Q1 to Q5 below.** Block TEAM (FE-153, FE-171), follow-up of READ-COST-2 (CGR-414, CGR-415, AUT-437, AUT-441). The draft of `eng` is [`docs/engineering/contract-drafts/READ-COST-2-F1.md`](../../engineering/contract-drafts/READ-COST-2-F1.md); its sections «Facts», «Options weighed», «Scope», «Non-goals», «Tests», «Migration and staging effect», «Measures» and «Gates» are the contract, except where Q1 to Q5 say otherwise.

## Answers to the open points

1. **Placement:** SMK-RESIDUE-2526 first (test instrument; [brief](SMK-RESIDUE-2526.md)), then **F1a**, then **F1b**. AUT-431 (signal evaluation inside `my_signals`) is the larger lever by the P6 window (9 of 18 `57014` lines), but it waits on `cra`'s freshness answer (SIG1-3 promises a P1 within 60 s). It is placed before F1b as soon as that answer exists; until then F1b may go. `po` does not answer the freshness question itself.
2. **Scope 3:** option 2 (one set read `public.my_take_invoice_states(uuid[])`, one migration, same guards incl. LEAVE1). One request for N taken visits is the lasting fix; option 1 keeps N round trips.
3. **Scope 4 alone first:** yes. It is small, has no migration and gives the next clean window its wait and p95 figures, so AUT-431 and READ-COST-3 can be decided from numbers.

## Parts

- **F1a = scope 4** (`page.reads_settled`, one platform-level line per labelled `boundedAll` call). Gate `aia`. No `cra`, no `uxa`: nothing on screen and no order changes.
- **F1b = scopes 1, 2, 3 and 5** (start order per CGR-414 (a) and (b), the set read with its migration, ADR-290 amendment). Gates `cra` (start order, LEAVE1 guard kept) and `aia` (AUT-437, cap). No `uxa`.

## Amendments by `po`

- **Q1 (name the measure, AUT-441):** `page.reads_settled` measures server read time per group. ADR-290 and every status name it «server-side lower bound of the time until she sees anything», never «what she sees». A felt figure, if needed, comes from the existing e2e or smoke timing to the first rendered safety element; no new client beacon.
- **Q2 (cap hit is visible, AUT-441):** above 200 ids the function raises `22023` as drafted; the app then logs one platform-level line (count only, no person, team or visit field) and hides the invoice line as today. The cap is never hit silently. One negative unit case for the log line.
- **Q3 (log field allow-list):** the unit test asserts the exact field list of `page.reads_settled` and of the cap line; any new field fails the test.
- **Q4 (no change of *K*, no streaming):** as the draft's non-goals; *K* changes only with `po`'s word after a clean window (P1 of READ-COST-2), READ-COST-3 only by its trigger.
- **Q5 (clean window):** the staging evidence of F1a and F1b is read only from a window without a Render deploy during the click paths (P6 record point 1). `po` merges nothing else to `recovery/main` from an Engineering merge until that merge's `staging-smoke` click-path job has ended. The Render build filter (FE-165 (e)) stays a founder option.

Residual list fixed at the draft's scope and tests plus Q1 to Q5 (FE-089 (3)). Findings at the gates go to named follow-ups.

ESTIMATE (from `eng`): two runs plus CI and one gate window, now split over two packages. AI label: no model; fixed rules on synthetic data.

PO did not run tests locally; this is an approval of a contract, not a review of built code.

## Merge evidence F1a (`po`, 2026-12-24 00:39 run)

PO did not run tests locally; evidence read from the API, the ready report, the diff and the gate line. **Merged, not accepted** (FE-171: one TEAM hand-over).

| Criterion | Result | Evidence |
|---|---|---|
| Scope 4: one `page.reads_settled` line per labelled `boundedAll` call | built | `src/lib/bounded-all.ts` (label argument, logged once after every task settled); labels at `/field` groups `1`, `carried` and `/team` groups `1`, `2` |
| Q1 measure named as server-side lower bound | met | code note and ADR-290; `aia` Q1 yes |
| Q2 cap hit logged | F1b | no set read in F1a |
| Q3 exact field allow-list asserted | met | `tests/unit/read-cost-2-f1a-reads-settled.test.ts` (11 tests, `app` job 158985835872); closed lists for `page`, `group`; `aia` Q3 yes |
| Q4 no *K* or order change | met | only the label argument added at the call sites; *K* = 4 |
| Q5 clean window | OPEN | staging evidence from the first morning window without a deploy during the click paths |
| Logger failure never changes the page result | met | swallowed in `try/catch`; first rejection still rethrown; `aia` question 3 yes |
| Red first | yes | `6523bc5b` 10 red / 6 green locally (per `eng`), fix `ba045ed1` |
| CI on the head | green | `ci` 51449067475 (`app` 305 files / 3923 tests, `db` 245 / 11016, `e2e` 523 passed / 3 clock-skipped, `ui-screenshots`, `staging` no migration); `codeql` 51449067509 |
| Gate | `aia` clear | [`aia-gate: #2955 c27a8f71 clear`](https://github.com/Ivica1984/navora-mvp/pull/2955#issuecomment-8013337029), 00:42 |
| Merge | `5e4e8955` | [record](https://github.com/Ivica1984/navora-mvp/pull/2955#issuecomment-8013401291); push `ci` on `5e4e8955` running at the end of this run |
| Known limits | named | `unavailable` is a lower bound (composite answers, empty-list fallbacks); AUT-443 per-open closing line; invoice-state read outside the bound until F1b |

Gate: Simulation, synthetic data.

## Merge evidence F1b (`po`, 2026-12-24 02:39 run)

PO did not run tests locally; evidence read from the API, the ready report, the migration, the file list and the gate lines. **Merged, not accepted** (FE-171: one TEAM hand-over).

| Criterion | Result | Evidence |
|---|---|---|
| Scope 1: `/team` start order per CGR-414 (a) | met | `cra` question 1 yes; `tests/unit/read-cost-2-loaders.test.ts` lines 137, 147 (per `cra`) |
| Scope 2: `/field` start order per CGR-414 (b) | met | `cra` question 2 yes (five safety reads first, then continuity incl. `getLookBackSeen`, then quality and countersign); test line 152 |
| Scope 3: set read `my_take_invoice_states(uuid[])` inside the bound, same guards incl. LEAVE1-3 | met | migration `20261021000244` (one new function, `security definer`, `search_path ''`, revoke all, execute `authenticated`, `service_role`); pgTAP 252 B10, B11; `cra` question 3 yes; `aia` question 2 yes |
| Scope 5: ADR-290 amendment (reads vs. requests, fan-out per read) | met | `docs/engineering/DECISIONS.md`; `aia` question 1 yes |
| Q1 measure named as server-side lower bound | met (F1a) | unchanged |
| Q2 cap hit visible | met | `22023` above 200 ids; `bk_f.take_invoice_states_cap` line; `tests/unit/take-invoice-states.test.ts`; `aia` question 3 yes |
| Q3 exact field allow-list | met | cap line fields `code`, `count` only, asserted |
| Q4 no *K* or streaming change | met | *K* = 4 |
| Q5 clean window | OPEN | staging evidence from the first morning window without a deploy during the click paths |
| Results by name | met | `boundedNamed` in `src/lib/bounded-all.ts`, refuses whole-number names before any read starts; `aia` question 4 yes |
| Red first | yes | `29f70934` 8 red locally (per `eng`); `ci` 51470707621 `app` red |
| CI on the head | green | `ci` 51476465831 (`app` 306 files / 3937 tests, `db` 246 files / 11045 tests, `e2e` 525 passed / 1 clock-skipped, `ui-screenshots`, `staging` dry run would push 0244); `codeql` success |
| Gates | `cra` clear, `aia` clear | [`cra-gate`](https://github.com/Ivica1984/navora-mvp/pull/2960#issuecomment-8016471189) 02:43, [`aia-gate`](https://github.com/Ivica1984/navora-mvp/pull/2960#issuecomment-8016439240) 02:42 |
| Merge | `1b1d92b8` | [record](https://github.com/Ivica1984/navora-mvp/pull/2960#issuecomment-8016575272); push `ci` 51485588479 on `1b1d92b8` `success`; `staging` job 159126941335 applied 0244 to `navora-staging` |
| Known limits | named | fifth continuity read `getLookBackSeen` (accepted); `plpgsql` instead of `sql`; `my_take_invoice_state` kept (later clean-up); `unavailable` is a lower bound (AUT-443); `/field` can emit three settled lines per open |

Gate: Simulation, synthetic data.
