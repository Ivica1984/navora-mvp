# Team flow inventory on staging (TEAM-0)

**Author:** `eng` · **Package:** TEAM-0, first package of block TEAM «Ganzer Team-Ablauf» (brief [`docs/agents/briefs/TEAM-0.md`](../agents/briefs/TEAM-0.md), approved by `po` 2026-12-04 22:39; FE-153) · **Written:** 2026-12-05 00:55 Europe/Zurich, founder live session with `eng` («Ja» to starting TEAM-0 now) · **Read from:** `recovery/main` `3b9e950d` and, read only, the Supabase project `navora-staging` (migration level `20261021000206`, 204 migrations applied).
**Successor of** BD-1 [`DURCHGANG_INVENTORY.md`](DURCHGANG_INVENTORY.md) (2026-11-11). No code, no migration, nothing written to `navora-staging` (T6). Synthetic data only. No rule is added or invented here.

**How staging was read (T2 evidence):** read-only SQL on `navora-staging` in a `read only` transaction: accounts and their organisation and team, a password **state** per account (compared with the public seed password, never printed), and row counts per organisation. No row was changed. Code facts are from `recovery/main` with file names. «IMPLEMENTED on staging» is used only where a `staging-smoke` path or staging rows prove it; a step that only runs in CI says so (negative case of the brief).

## 0. The short answer

1. **On staging today, the team can operate only the shift variant of the flow:** client orders a shift → team member takes it → `/field` card → report signed → invoice draft sent → client reads it (`staging-smoke` paths 1–3; staging rows: 834 confirmed shift orders, 788 take visits, 145 final reports, 141 invoice drafts sent, all in Testorganisation S).
2. **The outpatient care flow has never run on staging:** referral → case → team decision → needs assessment → care plan → care visit → care report → billable fact. In Testorganisation S (the Basel simulation organisation that holds the three demo accounts) staging has **0 cases, 0 care-plan items, 0 care visits, 0 care referrals, 0 billable facts**. In the other test organisations every care visit lies in the past (latest 2026-11-23) and no organisation has an active care-plan item, so the nightly PLAN2 job (`navora-plan2-daily`, active) has nothing to plan.
3. **In CI the outpatient chain runs end to end:** `tests/e2e/durchgang-ambulant.spec.ts` (BD-2, Testorganisation S) covers referral → case → team takes it → assessment → care plan → care visit → report → billable fact. So the first gap is **not product code; it is staging access and a staging path.**
4. **The first blocker on staging is an account, not a feature:** step 1 (referral, `/intake`) needs an Operations account of Testorganisation S. `opsbs.test` exists, but it signs in only with the seed password that is public in this repository (see §5). The founder has no safe credential for it.
5. **Automatic team planning (FE-153 (4)) is not built:** the day proposal exists only on request, for one day, with confirmation per value; no automatic run, no week proposal, no travel time, no redistribution inside the team after an absence. These are contract work for TEAM-AUTOPLAN and the AIG1 decision.

## 1. Accounts on `navora-staging` (who can operate what)

| Account | Organisation / team / role | Safe credential for the founder | Can operate |
|---|---|---|---|
| `pflegebs.test` | Testorganisation S (simulation, Basel) · Testteam Basel · nurse | **yes** (own password, secret `STAGING_SMOKE_PW_PFLEGEBS`) | `/team`, `/field` |
| `kundebs.test` | client account (no organisation) | **yes** (`STAGING_SMOKE_PW_KUNDEBS`) | `/order` (shift and household orders only) |
| `pflege.test` | Testorganisation A · Testteam Nord · nurse | **yes** (`STAGING_SMOKE_PW_PFLEGE`) | `/team`, `/field` (Bern region, not a simulation organisation) |
| `stationsleitung.test`, `stationsleitung2.test`, `mitarbeit.test` | home accounts (GM-2, `/heim`) | yes (own passwords) | not part of the team flow |
| `opsbs.test` | Testorganisation S · operations | **no**: public seed password | would operate `/intake` (referral, case) |
| `assistbs.test` | Testorganisation S · Testteam Basel · nurse role, care assistant profile | **no**: public seed password | would show signing by a care assistant and the countersignature |
| (none) | administrator of Testorganisation S | – | **missing:** nobody can use `/admin` for org S on staging (switches, members, second team) |

Testorganisation S has exactly **one team**. Cross-team cover (COVER1) needs another active team in the same region, so it cannot happen inside org S on staging today.

## 2. The chain, step by step (T1, T2, T3)

Status words: **IMPLEMENTED on staging** (staging rows or a `staging-smoke` path prove it) · **IMPLEMENTED in CI only** (code merged, a CI test proves it, never run on staging) · **PLANNED** · **OPEN** (needs a decision) · **UNKNOWN**. AI label per row: *fixed rule* · *test substitute* · *connected model*.

| # | Step | Role and click path on `navora-staging` | Status | Evidence | AI label | Gap waits for |
|---|---|---|---|---|---|---|
| 1 | **Request (Anfrage)** for ongoing home care | Operations: menu «Aufnahme» (`/intake`) → «Neue Anfrage» → `record_partner_request` | IMPLEMENTED in CI only | e2e `intake.spec.ts`, `durchgang-ambulant.spec.ts`; staging: 0 care referrals in any organisation since the seed | fixed rule | **founder**: a safe credential for an Operations account of org S (§5). Then buildable now. |
| 1a | Request made by the client or private person themselves | `/order` offers only `shift` and `household` (`partner_requests_order_shape`, migration 0129) | PLANNED nowhere | 0129:137–143 | – | **`po`** (scope: may a private person or home ask for ongoing home care in the app, or only through a referrer?) |
| 2 | **Case (Fall)** | Operations: card «Prüfen und in Fall überführen» → «Fall eröffnen» → `convert_partner_request` (opens the team search) | IMPLEMENTED in CI only | same tests; staging org S: 0 cases | fixed rule | step 1 |
| 3 | **Matching → team decides** | Nurse: `/field` «Zu erledigen» link to the offers (UXR-155) → `/team` «Offene Anfragen» → `decide_matching_request` | IMPLEMENTED in CI only | e2e `journey.spec.ts`, `durchgang-ambulant.spec.ts`, `src/features/field/todo.ts:28` | fixed rule | step 1 |
| 4 | **Needs assessment** (visit + ASM1 record) | Nurse: `/team` case card «Abklärungsbesuch planen» → `plan_visit`; `/field` → start/end; `/team` «Bedarfsabklärung erfassen» → `record_assessment`, `confirm_assessment` | IMPLEMENTED in CI only | e2e `durchgang-ambulant.spec.ts`, `asm1.spec.ts`; pgTAP 014, 025, 100, 101, 107 | fixed rule | step 1. The instruments are synthetic seed rows; any real instrument or threshold is **`clinical`** (D-27). |
| 5 | **Care plan** (items, frequency, window) | Nurse: `/team` care-plan section → `add_care_plan_item` (structured frequency, PLAN2) | IMPLEMENTED in CI only | e2e `planning.spec.ts`, `durchgang-ambulant.spec.ts`; staging: 0 active items in any organisation | fixed rule | step 4 |
| 6 | **Qualification check** (QUAL1 matrix) on every assignment and at start | no own screen; inside `plan_visit`, `take_open_visit`, PLAN3 lines and visit start | IMPLEMENTED in CI only (simulation organisation) | pgTAP 120–122, 124; org S is `simulation = true` on staging | fixed rule | content of the matrix: **`clinical`** (D-27; matrix stays PROPOSED) |
| P1 | **Planning: series from the care plan** (rolling 4 weeks, primary nurse, else deputy, else uncovered) | automatic, nightly job `navora-plan2-daily` (01:15); `/team` case card «Automatische Planung» (`auto-plan.tsx`) | IMPLEMENTED in CI only | e2e `planning.spec.ts`; pgTAP 030; staging: job active, 0 generated visits (nothing to plan) | fixed rule | step 5 |
| P2 | **Planning: day proposal** (who takes which open visit) | Nurse: `/team` link «Tagesvorschlag» → `/team/tagesplan` → team switch, date, «Tag vorschlagen» → `propose_day_plan`; ticks → `confirm_suggestions` | IMPLEMENTED in CI only | e2e `plan3.spec.ts` (12 tests), `aig1.spec.ts` (13), `durchgang-ambulant.spec.ts`; staging org S: agent `plan3_day_proposal` = on, team switch not set | fixed rule (rule agent, `kind = 'rule'`, no AI) | step 5 |
| P3 | **Planning: automatic proposal ahead of time** | – | PLANNED nowhere as a contract | `propose_day_plan(p_team_id, p_date, …)` runs only on request; no cron job for it (cron: plan2, cover1, sig1, bk-c2 only) | – | **`po`** contract TEAM-AUTOPLAN; **AIG1 decision** (confirm per value or per day/week plan: `po` with `aia`, `cra`, then a founder Ja/Nein, FE-150) |
| P4 | **Planning: whole-week proposal** | – | PLANNED nowhere | no week function for outpatient teams (only `/heim` month proposals, GM-2) | – | same as P3 |
| P5 | **Planning: travel time between clients** | – | not in the outpatient planning | `postcode_distances` is read only by BK reach and take functions (0130, 0132, 0135, 0158, 0163), never by PLAN2/PLAN3 | – | buildable for the simulation with the synthetic table; a real distance source needs **`lca`** (source check) |
| P6 | **Absence** (own or a colleague's, two taps) | Nurse: `/field` «Abwesenheit erfassen» → `record_absence`; her visits in the period are released at once | IMPLEMENTED in CI only for care visits | e2e `field.spec.ts:548`; pgTAP 046, 048, 050, 052; staging org S: 0 absences, and no care visit a release could act on | fixed rule | step 5 (needs planned care visits to show an effect) |
| P7 | **Redistribution inside the team after an absence** | – | PLANNED nowhere | today a released visit is simply uncovered (`private.release_member_visits`) and then waits for P2 or P8 | – | TEAM-AUTOPLAN and AIG1 (as P3) |
| P8 | **Cover by other teams** (COVER1: offer 24 h to 4 h before start, first acceptance assigns) | Nurse of another team: `/field` cover section (`cover-section.tsx`) → accept | IMPLEMENTED in CI only (database) | pgTAP 028, 029; **no e2e**; staging: job `navora-cover1-events` active; org S has one team only | fixed rule | **`po`** or founder: a second Basel team on staging (needs an administrator of org S or a seed-free creation path, ADR-190) |
| 7 | **Visit** (depart, start, pause, end, time correction at 390 px) | Nurse: `/field` «Heute» → `depart_visit`, `start_visit`, `complete_visit`; «Zeiten ansehen und korrigieren» → `correct_visit_time` | IMPLEMENTED on staging for **shift takes only**; for care visits IMPLEMENTED in CI only | `staging-smoke` path 2 (shift card on `/field`), path 3; e2e `field.spec.ts`, `vis1*.spec.ts`, `vis2.spec.ts`, `field-err-f2-step-interrupt.spec.ts` | fixed rule | step 5 |
| 8 | **Dictation** | – | PLANNED (B6) | structured observation (`record_observation`, F4, OBS1) is IMPLEMENTED in CI (`obs1.spec.ts`) | – | **provider decision** (D-41, AI1); D-35 rule A |
| 9 | **AI documentation draft** | `/field` report section, draft from the visit data | IMPLEMENTED in CI as **test substitute** («regelbasiert, keine KI», AI1 #1697, migrations 0166–0170 on staging) | `IMPLEMENTATION_STATUS.md` row AI1; ADR-227 | **test substitute** | **provider decision** (D-41) and AI1-F1 |
| 10 | **Report, return, signature, countersignature** (F6, F6R, F7) | Nurse: `/field` report section → `create_report_draft` → `sign_report`; care assistant → «Zur Gegenzeichnung» → registered nurse `countersign_report` or `return_report` | IMPLEMENTED on staging for **shift takes only** (path 3; 145 final, 9 draft reports in org S); for care visits IMPLEMENTED in CI only | e2e `field.spec.ts` (F6, F6R, F7), `field-err-f1-report-interrupt.spec.ts` | fixed rule | step 7; countersignature on staging also needs a safe credential for `assistbs.test` (§5) |
| 11 | **Quality** (P1 safety signal, quality hold) | automatic SIG1 run every minute (`navora-sig1-signals`); `/team` signal cards, run line (SIG-RUN-HEALTH); quality hold QG1 on `/team` | SIG1 job IMPLEMENTED on staging (job active, 0206 applied); signals from care visits IMPLEMENTED in CI only | e2e `signals.spec.ts`, `sig-run-health.spec.ts`, `quality.spec.ts`; no care visit on staging can raise a signal | fixed rule | step 7. Clinically tolerable P1 delay stays UNKNOWN (**`clinical`**, D-27). SIG-RUN-ISOLATE (#2215) in review. |
| 12 | **Billable fact** (J5) | Nurse: `/team` «Abrechnungsvorschau» → «Abrechnungsfakten erzeugen» → `generate_billable_facts(month)` | IMPLEMENTED in CI only | e2e `billing.spec.ts`, `durchgang-ambulant.spec.ts`; staging: 0 facts in any organisation | fixed rule | step 10. CR-029 `below_minimum` is UNVALIDATED (reading disputed, D-18). Tariff and billing values are synthetic: **`lca`** and founder. |
| 13 | **Invoice draft** | shift: `/team` «Rechnungsentwürfe» → «Bestätigen und senden»; client reads it under «Rechnungen» on `/order` | IMPLEMENTED on staging for **shift takes only** (path 3; 141 sent, 3 draft, 1 refused) | `staging-smoke` path 3; e2e `bk-f-invoice.spec.ts`; migration 0156 (`team_invoice_drafts` is built from a take: `private.take_invoice_build`) | fixed rule | for **care visits** no invoice draft exists (only the billable fact): **`lca`** and founder (payer chain, KLV tariff, patient share). FE-078: no money flows through NAVORA. |

## 3. `staging-smoke` coverage of the team flow (T4)

| Path | What it covers of the team flow |
|---|---|
| 1 | client orders a shift → another team never sees it → the Basel nurse takes it → client reads «Gedeckt» (steps 1a-shift, 3-shift) |
| 2 | a night shift taken by the nurse is one «Übernommene Schicht» card on her `/field` day, 390 px (step 7-shift) |
| 3 | the nurse signs a worked shift → invoice draft → team sends it → client reads it under «Rechnungen», 390 px (steps 10, 13 for shifts) |
| 4–22 | `/heim` (GM-2 home planning, HEIM-ACL); not part of the outpatient team flow |

**Steps with no staging path at all:** 1, 2, 3 (care request), 4, 5, 6, P1–P8, 7 for care visits, 8, 9, 10 for care visits, 11 for care visits, 12, 13 for care visits.

**Open question 1 of the brief (which steps need the founder's test accounts):**
- One new path can prove steps 1–5, 7, 10 and 12 on staging, as the CI test `durchgang-ambulant.spec.ts` already does. It needs **one new secret** for an Operations account of Testorganisation S (§5). All other actors exist with safe credentials (`pflegebs.test`).
- The countersignature part of step 10 needs a second secret for `assistbs.test`.
- Step P8 (cover) needs a second team in a Basel region on staging and a nurse account in it. Creating one is a data question, not a code question (ADR-190: no seed on staging).
- P2 can run with `pflegebs.test` (the team switch is set through the screen, PLAN3-10; the org-level agent is already on).

## 4. Proposed package order (T5; proposal by `eng`, the order is a `po` decision)

All estimates are **estimates**, not measurements. Every package adds its click path to `staging-smoke` (STAGING 3a).

1. **TEAM-1 «Ambulanter Ablauf auf Staging bedienbar»** (steps 1–5, 7, 10, 12). Mainly test code: a new `staging-smoke` path 23 built from the existing CI chain `durchgang-ambulant.spec.ts`. It creates its own referral each run, plans the visits for today and corrects the times (F3, as BD Q-BD-1 (A)). Product code only where the path finds a staging-only break. **Waits for:** the founder's Ja to §5 (a safe Operations credential for org S, and the public-password accounts locked). **Estimate:** 2–3 `eng` runs. **Risk:** a long path on the throttled free-tier database. Mitigation: run it alone with `STG-SMK-SELECT` and bound every wait (LEARNINGS 2026-12-02, 2026-12-03).
2. **TEAM-2 «Abwesenheit und Vertretung auf Staging»** (P6, P8). Absence on `/field` → visits released → COVER1 offer → a nurse of a second Basel team accepts. There is no COVER1 e2e test yet, so the CI test is written first. **Waits for:** a `po` decision on how a second Basel team and its nurse come onto staging. **Estimate:** 2–3 runs.
3. **TEAM-AUTOPLAN-0 (ADR and decision only)**. Technical design that reuses the deterministic `/heim` optimizer as a sector configuration on the shared records (no fork). Also prepares the AIG1 question (per value or per day/week plan) for `po`, `aia` and `cra`, then a founder Ja/Nein. **Estimate:** 1 run.
4. **TEAM-AUTOPLAN-1..3** (P3, P4, P5, P7). (1) A nightly proposal for the next days, built on `propose_day_plan`. (2) A whole-week proposal plus travel time from `postcode_distances` (synthetic). (3) Redistribution inside the team after an absence, before COVER1. The same hard limits apply (J3, QUAL1, ADM2, LEAVE1, ABS1, overlap); NAVORA never assigns without a team decision (FE-039). **Waits for:** item 3. **Estimate:** 3–5 runs each.
5. **Later, behind decisions:** dictation and the AI draft (steps 8–9, D-41 provider, AI1-F1); an invoice draft for care visits (step 13, `lca` and founder); a client's own care request (step 1a, `po`); real assessment instruments and the qualification matrix (D-27).

Reasoning for this order: the shortest way to something the founder can operate is TEAM-1, because the chain exists and is tested in CI. It only has to reach staging. Automatic planning only shows value once care visits exist on staging, so TEAM-AUTOPLAN comes after TEAM-1 and TEAM-2.

## 5. Finding outside the scope: 15 staging accounts sign in with the public seed password

Read on `navora-staging` 2026-12-05 00:40 (password state only; no hash or value printed):
- **15 accounts still accept the seed password that is public in `supabase/seed.sql`:** `admin`, `admind`, `assist`, `assistbs`, `coach`, `fremd`, `ohnequal`, `ops`, `opsbs`, `opsf`, `opsg`, `teamc`, `teame`, `teamf`, `teamh` (all `….test@navora.test`). They include administrator and Operations roles.
- 6 accounts have their own passwords: the three demo accounts and the three station accounts.
- 15 accounts have no usable password.
- **No account is banned.**

FE-086b (1) asked to lock the unused test accounts. FE-086a (d) allows the public password only while staging holds synthetic data, which is still true; no real person's data is exposed. The risk is integrity: anyone who reads this repository can sign in to `navora-staging` as an administrator and change the synthetic state that the smoke paths and the founder's tests depend on. **Status: OPEN.** `eng` changed nothing (writing to staging accounts is not part of TEAM-0). Proposal for the founder (Ja/Nein): `eng` locks the 15 accounts in one controlled, audited step, either by a ban or by a random password nobody keeps. `opsbs.test` and `assistbs.test` would instead get new passwords that only the founder sets as repository secrets, as for the demo accounts. That step is also the precondition of TEAM-1.

## 6. Contradictions and deviations found

- `ADR-190` point 4 says staging has «no account and no client data», but FE-086a (b) records that the seed was loaded onto `navora-staging` once by `eng`. The staging rows (36 seed accounts, test organisations A–H and S) match FE-086a. ADR-190 describes only the automatic CI path. Documented here; nothing changed.
- `/partners` is a static mock behind `demoPagesEnabled` (ADR-006), not a referral intake. Referrals come only through `/intake`.

AI label of this document: none (inventory). Every step above that exists is a fixed, checkable rule, except step 9, which is a test substitute. No model is connected; synthetic data only; D-35 rule A unchanged.
