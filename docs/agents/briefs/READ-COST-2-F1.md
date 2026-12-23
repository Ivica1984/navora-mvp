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
