---
id: GUARD-ORDER
title: The AUT-415 test also keeps the order: the session check comes before the first read in every server command, queries function and public route (with AUT-421 and PAGE-GUARD)
author: eng (contract draft, scheduled run 2026-12-22 01:09); approved by po 2026-12-22 01:39
status: approved
updated: 2026-12-22
---

# GUARD-ORDER (with AUT-421, PAGE-GUARD)

**Approved by `po` in the scheduled run of 2026-12-22 01:39 CET, with the amendments G1 to G4 below.** Block TEAM (FE-153). Names from AUT-415 G2 (PAGE-GUARD), G3 (GUARD-ORDER) and `aia` AUT-421. The text below is the draft of `eng` from [`contract-drafts/GUARD-ORDER.md`](../../engineering/contract-drafts/GUARD-ORDER.md) (merged with #2908 as `b8f7bb9d`), copied word for word without its front matter; where an amendment and the draft differ, the amendment holds. Test code only, no migration, no route, no right. AI label: no model; a fixed rule kept by a test.

## PO amendments (2026-12-22 01:39)

- **G1 (placement, `eng` question 1):** no gap was found (inventory on `a915cc94`), so GUARD-ORDER stays after the TEAM hand-over evidence, as `eng` recommends. The build may start now (test code only, no product or staging effect); `Paket prüfbereit:` and the merge come after the TEAM hand-over commit has its `ci-repeat` 10/10 and its `staging-smoke` `full=yes`, so the hand-over commit is not moved by a test-only merge. If the hand-over evidence is still missing on 2026-12-23 12:00, `po` may merge GUARD-ORDER earlier on a green head with its gate (it changes no product behaviour).
- **G5 (2026-12-22 17:39, FE-171 (b)):** the founder order of 2026-12-22 moves the one TEAM hand-over to the very end, after all follow-ups. The reason of G1 («the hand-over commit is not moved by a test-only merge») falls away: `Paket prüfbereit:` and the merge may come now, on a green head with the `aia` gate, never in the same run as another Engineering merge. G2 to G4 unchanged.
- **G2 (body before session, `eng` question 2):** option (a). The parse of the JSON body before `refuseWithoutSession` in `api/visits/look-back` and `api/visits/overlap` reads no data; it is named in the ADR-284 amendment as a known limit of rule 1 (rule 1 is about data reads). Option (b) is not placed; `aia` may name it in its gate as a follow-up, not a merge condition.
- **G3 (`*-queries.ts`, `eng` question 3):** agreed. The pattern widens to `src/features/**/*queries.ts`; `day-plan-queries.ts` and `team-queries.ts` count.
- **G4 (gate, residual list):** gate `aia` only (rules 5 to 7, the limits, any new list entry). No `cra`, no `uxa`. The residual list is the acceptance criteria below plus G1 to G3. If the package test finds a real read before the session check on its head, the draft's non-goal holds: stop, report it as a safety finding with its own red test, no fix inside this package (AUT-415 G1).

## PO review at merge (2026-12-22 19:39)

PO status **merged** (`2bce7327`, head `03f3b689`); not an acceptance (the one TEAM hand-over comes at the end, FE-171). `po` ran no test locally; the evidence is CI and the ready report.

| Criterion | Result | Evidence |
|---|---|---|
| Rule 5 red and green fixtures | met | ready report: 10 red fixtures give exactly one finding each under rules 5 to 7; `app` job 157865369928 (unit) `success`; `aia` (1) |
| Rule 6 red and green fixtures | met | `order-guard-in-branch`, `public-guard-not-ending`, `public-await-before-guard`; `aia` (2) |
| Rule 7 red and green fixtures; real 22 pages and layout | met | ready report: real tree 0 findings (246 exports, 196 readers, 22 pages, 1 layout, 3 public routes) |
| Rules 1 to 4 and the two lists unchanged; CI all jobs green | met | `ci` 51120741625 (`app`, `db` 11006 pgTAP, `e2e` 526 passed, `ui-screenshots`, `staging`), `codeql` 51120741636 |
| Diff only under `tests/` and `docs/` | met | PR files: `tests/unit/…`, `docs/agents/…`, `docs/engineering/DECISIONS.md` |
| G4 gate `aia` | clear | [`aia-gate: #2913 03f3b689 clear`](https://github.com/Ivica1984/navora-mvp/pull/2913#issuecomment-7963289884) |
| G5 never with another Engineering merge in the same run | met | only Engineering merge of the 19:39 run |

Follow-up (not a condition, G4): **GUARD-ORDER-F1 (AUT-433, low)**, four shapes `aia` probed that pass silently and do not occur in `src` today: namespace member call, method of a module-level object, function alias, helper that catches the `requireUser` failure. Placed in *Active now* after READ-COST-2.

## Vision check (FE-070 (7), short)

Patient safety and privacy (precondition): the order «session check, then data» is kept by `npm test` in every PR, also during a sign-in outage, before real persons. Direct care time, continuity, income, autonomy, administration: neutral (no screen, no step). Scalability: a rule that holds itself instead of a hand review. No hierarchy, dispatch or new role added.

---

# GUARD-ORDER (with AUT-421, PAGE-GUARD): contract draft of `eng`

**Why `eng` writes this draft:** *Active now* (`po`, 2026-12-21 15:39 and 16:39) orders «TEAM hand-over evidence in parallel with UXR-505 → GUARD-ORDER with AUT-421, PAGE-GUARD (contract draft by `eng`; «after TEAM unless a gap is found») → the rest unchanged». UXR-505 is ready-reported (#2906, head `5da3eefd`, written by another session) and waits for `uxa` and `cra`; `ci-repeat` 10/10 on `0507e620` is done; the smoke `full=yes` can come only in the window from 06:00. This run therefore prepares the next contract (EACH RUN D). The names come from AUT-415 G2 (PAGE-GUARD) and G3 (GUARD-ORDER) and from `aia` AUT-421 («a public route's guard must return before any other awaited call», `po` 2026-12-20 17:39). Nothing here is a new rule: the rule is ADR-017 («every query and command checks the session itself»).

Block TEAM (FE-153). Test code only. No migration, no product behaviour change unless `po` chooses option (b) of question 2. AI label: no model; a fixed rule kept by a test.

## The «gap» question first (IMPLEMENTED code, measured on `recovery/main` `a915cc94`, 2026-12-22 01:20)

`po` placed this package «after TEAM unless a gap is found». **I found no gap that lets data out.** Inventory of this run (TypeScript compiler API over `src/`, script in the session scratchpad, not committed; the numbers are facts of `a915cc94`; the heuristic is coarser than the package test would be, so the package test on its head is the binding count):

| What | Count | Finding |
|---|---|---|
| exported functions of `"use server"` files, `route.ts` handlers and `features/**/queries.ts` | 255 | |
| … that call a guard (`requireUser`, `answerJsonQuestion`, `refuseWithoutSession`) directly | 209 | **0** with a `.rpc(` or `.from(` before the guard |
| … that do not call a guard directly | 46 | reach it through a helper (AUT-415 rule 2), are on the AUT-415 lists, or read nothing; 2 read with a client handed in by a caller that has already called `requireUser`: `regions/queries.ts` `getRegionOptions`, `getUnmappedRegions` (callers `admin/queries.ts` l. 79, `intake/queries.ts` l. 98) |
| awaited calls before the guard | 5 functions | `home-plan/commands.ts` `proposePlan` awaits `getDraftPlan` (a queries function whose first statement is `requireUser`) before its own `requireUser`: order safe in effect; `api/order/days`, `api/order/state` create the server client before the check (needed, the check takes it; reads nothing); **`api/visits/look-back` and `api/visits/overlap` parse the request body before `refuseWithoutSession`** (question 2) |
| public routes (AUT-421) | 3 | all three return before any other awaited call: `push/dispatch` (bearer check l. 18 to 20, then `dispatchPending`), `auth/sign-out` (`isSameOriginRequest` l. 64, then `endServerSession`), `api/version` (no await) |
| `page.tsx` and `layout.tsx` under `(protected)` (PAGE-GUARD) | 22 pages, 1 layout | **0 pages** with a direct `.rpc(`, `.from(` or server client; the layout reads `my_access_state` after its own `requireUser`. Every page import that reads is a `requireUser`-first module: `features/**/queries.ts`, plus `planning/day-plan-queries.ts` and `orders/team-queries.ts` (named `*-queries.ts`, outside the AUT-415 pattern `queries.ts`, each export starts with `requireUser`) |

So today the order holds everywhere I can see. What is missing is only a test that keeps it: AUT-415 rule 1 already checks order for non-public routes; rule 2 checks **reach**, not order, for commands; nothing checks queries functions, public routes or pages. A later change that reads before `requireUser` in a command, or a page that reads directly, passes CI today.

**Why it matters (and why it is not urgent):** in the App Router the protected layout and the page render in parallel; the layout's `requireUser` does not stop a page's own read. And since SIGNED-OUT-SAID the proxy lets requests through while the sign-in service does not answer. During such an outage a read before the session check would run with an unverified cookie; RLS would still refuse a wrong user, so the risk is a defence layer, not an open door. Hence my recommendation in question 1.

## User flow and benefit

None for a carer or client: no screen changes. Benefit for the platform: the order «session check, then data» (ADR-017) is kept by `npm test` in every PR, also for pages and queries, so an outage of the sign-in service cannot meet a read that runs before the check. It also closes the three names GUARD-ORDER, AUT-421 and PAGE-GUARD in one package instead of three.

## Scope

All in `tests/unit/support/session-guard-inventory.ts` and `tests/unit/aut415-session-guard.test.ts` (new rules 5 to 7; rules 1 to 4 unchanged), with fixtures under `tests/unit/fixtures/aut415/` (never under `src/`).

1. **Rule 5 (GUARD-ORDER):** in every export of a `"use server"` file and every export of `src/features/**/*queries.ts` (widened from `queries.ts`, so `day-plan-queries.ts` and `team-queries.ts` count), no read (`.rpc(`, `.from(`, a call handed the server client, a call to a same-file function that reads) sits before the first guard statement. A call to a function that is itself rule-5 clean and starts with `requireUser` counts as the guard (that is `proposePlan` → `getDraftPlan`). An export that takes the client as a parameter (`getRegionOptions`) is clean by construction (its caller holds the session) and needs no entry; rule 5 then checks the caller. Exceptions of AUT-415 stay exceptions; no new list.
2. **Rule 6 (AUT-421):** every file on the public list: its guard (`mustContain` of its entry) is a statement of the handler's own body whose failure branch returns, and no other `await` comes before it.
3. **Rule 7 (PAGE-GUARD):** every `page.tsx` and `layout.tsx` under `src/app/(protected)` has no direct read (`.rpc(`, `.from(`, `createSupabaseServerClient`, `createServerClient`), and every module it imports that reads is a module whose every exported reader is rule-5 clean. The protected layout itself is checked like a command (its `requireUser` before `my_access_state`).
4. Each rule gets a red fixture (a file that breaks it) and a green fixture, as AUT-415 did; the real tree must pass all seven rules.
5. ADR-284 gets an amendment (rules 5 to 7, the limits below).

## Non-goals

- No change to `requireUser`, the proxy, the layout, RLS or any route's behaviour (unless question 2 (b)).
- No runtime check; it stays a static test (RLS stays the last line).
- Dynamic calls (a function passed around and called later) are followed one level, as in AUT-415; deeper is a named limit, not a silent pass: a reader the rule cannot follow fails closed.
- If the package test finds a real gap on its head, the AUT-415 G1 rule applies: stop, report it as a safety finding with its own red test, no fix inside this package.

## Acceptance criteria

Red first (TESTS 1): the fixtures of rules 5 to 7 fail before the rule exists and pass after; on the real tree the new rules are green (the inventory above says so; if not, see non-goals).

- [ ] Rule 5: red fixtures (a) command with `.rpc(` before `requireUser`; (b) queries function that awaits a same-file reader before `requireUser`; (c) command that awaits an imported function that is not guard-first, then `requireUser`. Green fixtures: `proposePlan` shape; client-parameter shape.
- [ ] Rule 6: red fixture: a public route that awaits something before its bearer check; green: the three real public routes.
- [ ] Rule 7: red fixtures: a page with `.from(`; a page that imports a reader that is not guard-first. Green: the real 22 pages and the layout.
- [ ] Rules 1 to 4 and the two AUT-415 lists unchanged; `npm test` green; CI all jobs green.
- [ ] Permission/data: diff only under `tests/` and `docs/`; no route, command, RPC, grant, RLS or audit path.

## Questions for `po` (and `aia`)

1. **Placement:** no gap found, so I recommend keeping it «after TEAM» as placed. If `po` wants it earlier, it can run beside the hand-over (test code only, no product code, no staging effect).
2. **Body before session (found this run, low):** `api/visits/look-back` and `api/visits/overlap` parse and validate the JSON body before `refuseWithoutSession`. A request without a valid session gets `400 invalid_input` for a bad body instead of `401`; no data is read. Normally the proxy sends such a request to `/login`, so it matters only during a sign-in outage. Options: (a) accept and name it in ADR-284 (rule 1 is about data reads, not body parsing); (b) move the parse after the check in both routes (product code, two small diffs, one e2e or unit case each; then not test-only). My recommendation: (a) inside this package, (b) as a separate small follow-up only if `aia` sees a reason; I see none beyond tidiness.
3. **`*-queries.ts`:** widening the pattern also covers two files AUT-415 did not see. Agreed?

## Gates

- **`aia`:** on rules 5 to 7 and the limits (it raised AUT-421, and its gate covered AUT-415's lists). No new list entries are planned; if the package head needs one, `aia` reviews it.
- No `cra`, no `uxa`: no user flow, no words.

## Staging

None: test code only; no `staging-smoke` path (nothing to click). CI (`app` job, «Unit tests») is the evidence.

## Dependencies and estimate

Depends on AUT-415 (merged `2205ea93`). No dependency on UXR-505. **Estimate (labelled as estimate):** one to two hourly runs for the rules and fixtures, one more for CI and the ready report.

## ENGINEERING EXCELLENCE 2 (short)

No step disappears for a carer, and none is added. What the platform gains: a defence-in-depth rule that holds itself in every PR, which matters before real persons, because an outage of the sign-in service is exactly the moment nobody reviews code paths by hand. A proposal for later, not in this package: the same AST inventory could also keep the idempotency key of every write command and the time limit of every JSON question (ASK-JSON-LIMIT), as `aia` suggested at AUT-415.

AI label: no model; a fixed rule kept by a test. Status: IMPLEMENTED: the order holds today by reading and by this run's inventory. PLANNED: rules 5 to 7 (this draft). OPEN: questions 1 to 3. UNKNOWN: none.
