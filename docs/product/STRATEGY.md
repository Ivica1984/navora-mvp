# Yunelora Strategy

*Product name «Yunelora» (formerly NAVORA, FE-155). Earlier dated updates keep their original wording.*

**Owner:** Chief Strategy Architect (`csa`, owner 2026-10-27). **Process:** [`../agents/README.md`](../agents/README.md), *Strategy review*. Seeded by `po` on 2026-10-27 13:30 CET from the owner's decisions of the same day; `csa` maintains it from its first run.

Every claim below is labelled:
- IMPLEMENTED: true in the repository today, synthetic data;
- PLANNED: approved or proposed, not built;
- OPEN: undecided;
- UNKNOWN: not established.


**Standing review rule (founder, 2026-11-24 about 12:00, confirmed in the `csa` session; for the PO to record in `FOUNDER_DECISIONS.md`):**
- The B2B institution module (`/heim`, including HD-3) is **outside FE-039**. There the Heimleitung / Stationsleitung confirms planning by design, and `csa` raises no drift finding on it.
- FE-039 (the team confirms) applies strictly to the autonomous care teams (`/team`, `/field`).
- O-5 stays open as an option for Phase B; for now `/heim` follows the standard institutional hierarchy.
- `csa` still checks the team model and the balance between the business models (BM-10).
---

## 1 Vision (owner, 2026-10-27)

NAVORA software is not a management tool. **It is a core component of the operating model itself.** NAVORA creates a new care-delivery model in which self-organised nursing teams provide care with minimal hierarchy and much less administration; the platform is what makes this possible.

**Long-term objectives:**
- self-organised care teams;
- maximum team autonomy;
- minimal hierarchy;
- maximum direct care time;
- AI-assisted operations, planning, documentation, billing preparation and coordination.

**AI's purpose:** remove administrative burden and enable teams to organise themselves.

**Clinical foundation:** interRAI is a core clinical foundation for care planning, continuity, reassessment and governance, within licensing and regulatory limits.

**How the vision is applied:** pilot safety requires a staged approach, but every strategic decision reflects the long-term vision.

**How opportunities are judged (owner, 2026-10-28, for `csa` and `aia`):** do not start from "how can we improve the current way of working?". First ask: **"If we were designing home care from scratch today, how would we organise it?"** Then compare that future-state model with current practice, and say what NAVORA should **eliminate, redesign, automate or replace entirely**. The goal is a superior care-operating model, not incremental optimisation. The model `csa` uses is in §8.

## 2 Owner decisions of 2026-10-27

| Topic | Decision | Status |
|---|---|---|
| Strategic direction | Approved as recorded in [`STRATEGIC_ALIGNMENT_REVIEW.md`](STRATEGIC_ALIGNMENT_REVIEW.md) §0 | decided |
| D-12 licence holder | B as an operating-model partnership: the pilot team runs on NAVORA as its operating system; 12-month sunset; the team-owned provider (C) prepared from month 0, with `lca`'s five conditions (NAVORA holds no control over it). **The partner is a pilot vehicle, not the destination.** | decided |
| D-34 medical-device status | A plus C: the core stays outside medical-device scope (statement v2); the clinical intelligence (AI documentation drafting, interRAI-based planning support) goes into a separately qualified clinical module, the long-term target | decided (adviser questions still open for the module's route) |
| D-35 AI services | Staged path approved: stage 0 now (governance layer and rules, synthetic data); stage 1 administrative AI after 3 stable pilot months, through a new owner package; stage 2 dictation; stage 3 clinical module | decided (stage 0 in force) |
| D-37 interRAI | Strategic decision track approved; expert review and licence clarification (D-36) before the final decision | OPEN |
| Roles | AI & Automation Architect (`aia`) and Chief Strategy Architect (`csa`) created | IMPLEMENTED (schedules) |

**Owner decisions of 2026-10-28** (in the `csa` session):

| Topic | Decision | Status |
|---|---|---|
| `csa` strategic review of 2026-10-27 | Approved, with the overall direction and the priority on G-1 and on removing blockers to the long-term model | decided |
| STR-14 (freeze packages that wait for a person) | Approved; `csa` to propose an implementation approach (STRATEGIC_ALIGNMENT_REVIEW, STR-17) | decided; implementation PLANNED |
| STR-15 (C-transfer terms before the partner's letter of intent) | Approved as high priority: the transition must be defined before entering a pilot partnership. The package (D-38) must cover transition criteria, client consent and transfer, staff transfer, tariff-contract transition, financing, fee portability, partner incentives, governance after transition, and the conditions under which a team becomes independent | decided; D-38 already exists (PO, from STR-15); `csa` proposes the missing terms T15-T18 and a T10 proposal (STR-18) |
| How opportunities are judged | "Designed from scratch" first, then compare (§1, §8) | decided |

## 3 Horizons

From [`CARE_OPERATING_MODEL.md`](CARE_OPERATING_MODEL.md):
1. **Home care, now.** Pilot in Zurich (D-11 recommended, OPEN).
2. **Transitions of care with hospitals, next** (REF2).
3. **Nursing homes, later** (D-24, OPEN).
4. **Integrated care networks.**

*Note `csa` 2026-11-10:* item 1 is superseded by FE-019 (Basel-Stadt and Basel-Landschaft) and FE-031/FE-021 (Phase A simulates home care and a nursing-home ward; the real Phase B partner is by current direction a nursing home). Nursing homes are therefore in Phase A as a simulation, not "later"; hospitals and private persons are in scope (FE-027), not built at once.

## 4 Regulatory and organisational roadmap (PLANNED unless marked)

Updated by `csa` 2026-10-27 13:55 CET. Month 0 = the partner's letter of intent (D-12; the 8-week trigger makes C the route if none by about week 8). Durations come from `lca` 12:42 on [Z1]; everything else is a `csa` planning estimate, labelled.

| Track | Next step | When it must happen | Depends on | Cost of each month of delay |
|---|---|---|---|---|
| **Clinical Owner (G-1)** | owner names the person, route B (independent mandate) | **now**: before the pilot bundle (STR-13) | owner | 9 clinical packages and D-37's intervals stay blocked; the pilot cannot start; AI stage 1 moves by the same month |
| **Live-project hygiene** (D-1, SR-26, D-7, D-8) | one owner session | **now** | owner | every real-data gate stays closed |
| **Pilot foundation** (D-11, D-2, D-26, D-29, D-14; partner; Zurich legal adviser) | one owner decision meeting (STR-1 to STR-4) | before month 0 | G-1 for the go-live gates | the pilot start moves; with it the 12-month sunset and stage 1 AI |
| **Team-owned provider (C)** | transfer-terms package before the letter of intent (STR-15); nursing lead and deputy qualified under [Z1] identified in the team; Zurich licence file drafted from month 0 | licence and OKP admission are **two procedures of about 8 weeks each** (`lca`), so about 4 months after a complete file. To be admitted inside the 12-month sunset, the file must be complete by **month 7 at the latest** (`csa` estimate: 12 − 4 − about 1 month of margin for questions from the authority) | D-11, partner letter of intent, Zurich legal adviser, STR-15 terms | after month 7 the sunset either slips or the team leaves the partner without an admitted provider (no billing, `lca` condition 5) |
| **Clinical module (D-34 C)** | intended purpose and boundary of the module; conformity route with a regulatory adviser | route chosen before stage 2 starts, because stage 3 needs it and a conformity route takes UNKNOWN time (no source read) | adviser questions in D-34; stage-0 evidence (AIG1) | stage 3 (AI documentation drafting, interRAI-based planning support) cannot start; documentation stays dimension 4 *weak* |
| **interRAI foundation (D-37)** | owner provides the licence terms to `lca` (D-36, `awaiting-approval: owner` since PO 13:35), saying who holds the licence (STR-16); `eng`, `cra`, `lca` inputs; one licence conversation covering HC now and LTCF later (STR-11) | terms before ASM1 is built beyond D-13 B | owner (terms), G-1 (intervals, triggers) | ASM1 stays instrument-neutral; dimension 6 stays *weak* |
| **AI stages (D-35)** | stage 0 now: AIG1 approved (*Next up* 3, PO 13:35; PLANNED); stage 1 package naming provider, region, contract | stage 1 package written during pilot months 1-3 so it is ready at month 3 of stable operation | 3 stable pilot months; DPIA; partner's sub-processor approval | each month before the pilot starts moves stage 1 by a month |

**Update `csa` 2026-11-03 13:33 CET (owner directions #816, #817, #818; STR-20 to STR-25).** The rows above are kept as written; where they conflict, this update wins.

| Track | Change | When it must happen | Cost of each month of delay |
|---|---|---|---|
| **Pilot canton (D-11)** | Owner direction: Basel-Stadt and Basel-Landschaft (#816), replacing the Zurich recommendation. The 8-week licence and admission durations above were read on Zurich sources and are **UNKNOWN for BS and BL**; the month-7 C-file deadline has no source until `lca` re-reads them. `csa` proposes starting in one of the two cantons (STR-20). | `lca` re-read before the partner's LOI | each month without a dated duration leaves the 12-month sunset unprotected |
| **Partner, legal adviser** | Now a Basel partner and a BS/BL adviser (owner agenda bundle 2). Only the owner may contact them. | before month 0 | the pilot start and every C-file date move by the same month |
| **Nursing homes (D-24, D-25)** | Owner direction: one platform for both settings (#818). `csa`: user stories with sources now, build only with one self-organised design-partner ward after G-1 and D-36 (STR-21). | stories: any time; build: after G-1, D-36, a partner ward | building earlier fixes the product shape on licence hierarchy, not on a team |
| **IoT and AI prediction (#817)** | Draft spec; gated by D-34, D-35, a proposed D-39 (sensors in a private home), D-3/D-4, G-1. `csa`: spec without migration until D-34 has a conformity route (STR-22). Billing stays "prepared by AI, signed by a person" (STR-23). | after D-35 stage 1 and D-34 route | none for patients today; earlier build costs rework |
| **interRAI (D-36)** | Owner's licence conversation should name three uses: automated computation of scales and CAPs, AI-drafted proposals confirmed by a nurse, contractor software use (STR-24). Whether they are licensable: UNKNOWN. | before ASM1 goes beyond D-13 B | dimension 6 stays *weak*; all-in-one LTCF stays blocked too |

**Update `csa` 2026-11-10 04:40 CET (FE-019 to FE-052; Phase A/B; D-41 to D-44).** Rows above are kept as written; where they conflict, this update wins. Dates are taken from `PRODUCT_BLOCKS.md` §6 (PO targets, "keine Zusagen") unless marked as a `csa` estimate.

| Track | Change | When it must happen | Cost of each month of delay |
|---|---|---|---|
| **Phases** | Phase A = simulated home care **and** a simulated nursing-home ward, synthetic data, passed only with two end-to-end flows and stop cases on staging (FE-031, FE-036, FE-052). Phase B = a real partner, by current direction a nursing home, **earliest Q2 2027** (PRODUCT_BLOCKS §6 step 9). "Month 0" in the rows above now means the Phase B partner agreement, not a home-care LOI. | B0 accepted by 2026-11-20, staging by 2026-12-04, M9 2027-03-12 (PO targets) | PRODUCT_BLOCKS §6: a week of B0 delay moves M9 by about a week; every Phase B date moves with it |
| **Clinical rule approval (replaces the G-1 row)** | FE-039 replaced "name a Clinical Owner" with **D-43**: a review board with a product-rule mandate and no planning authority; Phase B rules bind only with the partner's adoption record. `csa` proposes adoption per catalogue version (STR-29). | owner answer by 2027-01-15 (D-43, for M9.0 clinical plausibility) | every rule stays PROPOSED; M9.0 and Phase B cannot start |
| **Team-owned provider (C), home care** | No vehicle and no date: D-38 "not asked now", O-5 open (FD-25), the Phase B partner is a nursing home. The C file needs the BS/BL licence and OKP-admission durations and the residual-financing answer (L-9), none sourced. `csa`: put them into the one adviser mandate of Q1 2027 (FE-050, action L-2), because the next mandate is otherwise after Phase B. | in the adviser catalogue before quotes are requested (FE-050: quotes by December 2026) | if they miss this mandate, the C path waits for a second mandate: `csa` estimate, a year or more |
| **Nursing-home destination (O-5)** | Whether the team-owned goal applies to a nursing home is open. Green House research (benchmark 2026-11-10) shows self-managed ward teams working inside an operator, with outcomes driven by how the nurse role is cut. `csa`: decide O-5 **before** D-42 is drafted, and write the operating model into D-42 (STR-28). | before D-42 returns to the owner | a contract silent on the model answers O-5 by default for the first real pilot |
| **Business models** | GM-1 team business and GM-2 B2B software (FE-040); fee never a share of care revenue (D-44 L-10, `lca` compliant). `csa`: one product invariant, team-confirmed planning in every constellation (STR-27). | before D-44 returns to the owner | without it, GM-2 sales can define the product as central planning software |
| **AI path** | D-41 answered in direction (FE-051): patterns 1-3 now, pattern 4 (own Swiss model) prepared on synthetic data, real data only after a legal opinion and DPIA; rule A stays. Phase A AI documentation step open (E-3; `csa` supports B with A as fallback, STR-31). The D-35 stage 1 "after 3 stable pilot months" now means Phase B months. | E-3: `lca` provider check by 2027-01-08 (PRODUCT_BLOCKS E-3) | without E-3 B, Phase A gives no first measurement of documentation relief (H-1) |
| **interRAI** | D-36 (licence terms, a fact) open since 2026-10-27; D-37 waits on it; FE-022 puts an integrated assessment and care-planning model in the vision. Phase A flows have no assessment step yet (STR-32). | D-36 terms by M3, 2026-12-11; step 1b before B11 test cases | dimension 6 can pass Phase A unproven |
| **Legal adviser** | Not a precondition for Phase A (FE-026); one bundled mandate, quotes by December 2026, mandate January 2027, answers before M9 (FE-050). | as stated | the questions not in this mandate wait for Phase B |
| **Hosting, repository** | D-2: Supabase Zurich, Swiss app host, staging now (FE-048); D-7 stage 1 decided but not clicked (PRODUCT_BLOCKS §1 (8): repository public, no ruleset). | D-7 stage 1 now; staging 2026-12-04 | B0 cannot be accepted; every later block waits |

**Update `csa` 2026-11-15 00:59 CET (FE-053 to FE-079; Blueprint V3.2 and Handbook V2.2 as the only sources, FE-077).** Rows above are kept as written; where they conflict, this update wins. Dates are PO or founder targets, not commitments, unless marked as a `csa` estimate.

| Track | Change | When it must happen | Cost of each month of delay |
|---|---|---|---|
| **Delivery (block rule)** | One active block: BK «Durchgehender Kern» (FE-071 to FE-074). BK-a (client order, `M/129`) and BK-b1 (distance and reach filter, `M/130`) are merged, **not accepted**; a block is accepted only on a named commit with `ci` green, `ci-repeat` 10/10 and a record in `ABNAHMEAKTE.md` (FE-072). | M9 Phase A passed 2027-03-12 (Blueprint §10) | every block after BK (home-care flow, nursing-home ward, B2B modules) waits; M9 moves by the same time |
| **Production on synthetic data** | Production is built now to production standard, synthetic data only (FE-062 to FE-066: Supabase Zurich, Infomaniak host); no release for real data. | as `eng` delivers PROD1 to PROD3 (whether they are an exception to the block rule is the owner's, FE-062) | none for patients; it removes the later production step from the critical path to Phase B |
| **Money flows** | No payment between client and team runs through NAVORA (FE-078 (1)); NAVORA invoices only its own fee; three separate ledgers (FE-055 (2)). | in the data model of BK-f / GMSEP (Handbook T-7) | without it, AVG and trust questions (Blueprint §4.4) stay open for the first real order |
| **Offer model** | Broadcast to every team that passes every hard check, ranking only orders (FE-078 (2)); `lca` re-reads Q-44e; the AVG verdict waits for the adviser (Q1 2027, FE-050). Continuity at a home has no mechanism yet (STR-39). | `lca` Q-44e re-read before BK-c is accepted; adviser answer before Phase B | a speed-only shift market before Phase B would test the temp agency's game, not NAVORA's (STR-39) |
| **Fee (D-14)** | Direction decided: F3/F6 weighted by effective FTE, F1 (per hour) and F2 (share of revenue) forbidden; amount open (FE-055 (3)). | amount after the Phase A cost measurement (FE-023) | none before Phase B; no price may appear in any external document (STR-35) |
| **Clinical rule approval (D-43)** | Built along in Phase A (FE-069); owner answer target 2027-01-15. | as stated | every rule stays PROPOSED; Phase B cannot start |
| **AI path** | BK uses a deterministic parser for capture and typed report drafts (Handbook §11 S-2, S-3); a model needs T-6 (pattern 4 hosting), which has **no date**. | `csa` proposal: T-6 decided by M4 (2026-12-18) so that one synthetic AI capture and one synthetic AI draft are measured before M9 | without a T-6 date, H-4 has no first measurement in Phase A and the AI stage of the vision is untested at the Phase B decision |
| **interRAI (D-36, D-37)** | Unchanged: D-36 waits on the owner since 2026-10-27 (19 days); BK has no assessment step (STR-32, #994). | D-36 terms by M3 (2026-12-11) | dimension 6 can pass Phase A unproven |
| **Team-owned provider (C)** | Unchanged since 2026-11-10: no vehicle, no date; the BS/BL licence and admission durations and L-9 must be in the Q1 2027 adviser mandate (FE-050). Phase B test environment for a Basel home from March 2027 (FE-055 (8)). | adviser catalogue before quotes (December 2026) | `csa` estimate: a missed mandate moves the C path by a year or more |

**Update `csa` 2026-11-17 20:11 CET (FE-080 to FE-088).** Rows above are kept as written; where they conflict, this update wins. Dates are PO or founder targets (`BK_ROADMAP.md` v1: «Schätzungen, keine Zusagen») unless marked as a `csa` estimate.

| Track | Change | When it must happen | Cost of each month of delay |
|---|---|---|---|
| **Delivery (block BK)** | BK-a accepted 14.11., BK-b accepted 17.11. (simulation); BK-c1, BK-c2 merged, BK-c3 in #1388 (rule-based reasons, no ranking between teams). Order c → e → f → d → g kept by the PO. Friday 2026-11-20: «Pflegeauftrag erfassen bis Teamzusage» clickable on staging, explicitly not a BK run-through (FE-088 (3)). Staging migrations 0136, 0137 not applied (OPEN, founder action). | BK-g with test substitutes earliest 1.-2.12. (`BK_ROADMAP.md` §3); M9 2027-03-12 | every BK slice moves the nursing-home ward and the home-care flow behind it |
| **Team-owned provider (C) → cooperative** | Direction decided: Pflege-Genossenschaft as the binding target form, regional Dach-Genossenschaft with team cells (FE-082 to FE-084; `lca` D-44 T-1, G-1 to G-5); no letter to AWA/KIGA before Phase B (FE-081 (1), FE-084 (3)). Legal status: «unresolved: needs legal adviser» for the AVG question (Auftragnehmerin or Verleiherin), Art. 51 KVV admission, result share (`lca` T-1, T-3 (8) (e)). Practical gates: 7 founding members, public deed, Handelsregister, Verwaltung of three, pre-financing of one or two payroll runs (`lca` T-1 (4), T-3 (7) (d)). | questions in the Q1 2027 adviser mandate (FE-050); founding file ready before the Phase B partner agreement (`csa` estimate) | without the adviser answer the cooperative cannot take a real order; without 7 members it cannot be founded. `csa` estimate: a missed Q1 mandate moves the first real cooperative by a year |
| **interRAI (D-36, D-37)** | **Set aside by FE-085 (1)**; interRAI and BESA out of current planning; D-13 B (instrument-neutral) stays. The needs-assessment duty without a named instrument is UNKNOWN (`cra`, `lca`; FE-085 note (c)). | re-entry trigger proposed (STR-44): before D-42 is drafted | none in Phase A; at Phase B a contract silent on the home's instrument fixes it by default |
| **AI path** | FE-085 (2): external AI interfaces allowed on 100 % synthetic data; real data stay under D-35 until a checked Swiss/EU endpoint exists; own model only at scale (FE-051 pattern 4 replaced). AUT-135 adapter prepared for BK-d; AUT-136 guards first. The only missing input for a real model is the owner's provider choice (`BK_ROADMAP.md` §0, §8 (1)). My T-6 proposal of 2026-11-15 is obsolete. | provider request escalated now; answer by M4 2026-12-18 (`csa` proposal, STR-45) | each month without it: BK-d, BK-e on test substitutes only, H-1 and H-4 without a model measurement before M9 |
| **Money flows and payroll** | R-12 approved (FE-084 (4)): NAVORA never controls team accounts; the cooperative pays wages through a Swiss payroll provider; NAVORA sends hours only (`lca` T-2, D-44 brief text). | in the data model of BK-f and GMSEP | without it BK-f could imply a money path the red line forbids |
| **Fee (D-14)** | Unchanged: amount OPEN. The founder letter uses 120 CHF per member and month (= 7.50 CHF per shift at 16 shifts) as an example; the PO did not adopt it (FE-084 note (c)). | after the Phase A cost measurement (FE-023) | none before Phase B; no amount in any external text |

**Update `csa` 2026-11-24 11:33 CET (FE-089 to FE-113).** Rows above are kept as written; where they conflict, this update wins. Dates are PO or founder targets unless marked as a `csa` estimate.

| Track | Change | When it must happen | Cost of each month of delay |
|---|---|---|---|
| **Delivery (block rule)** | Active block **HEIM-DP** since 20.11. (FE-109); HD-1, HD-2, PERF1 accepted for the simulation; package AI1 active (#1697 draft). Block BK: a, b, c, e, f accepted; **BK-d and BK-g open without status or date**; Blueprint §8 still shows BK «aktiv» (STR-49). | BK-g on staging before M9 2027-03-12 (`csa` estimate: start by 2027-02-15 at the latest, STR-52) | without BK-g, M9 cannot pass (Blueprint §10) and H-3 has no evidence |
| **AI path** | FE-094: Anthropic API direct for synthetic data on `navora-staging`; FE-085 (A) (CH/EU endpoint, zero retention) stays the direction for real data; D-35 rule A unchanged. AI1 built with cost cap (CHF 50/month, 300 calls/day, FE-099 (7)), kill switch and evaluation; acceptance needs the founder's Render values. HD-3b (model for planning language) follows AI1. | AI1 accepted before M4 2026-12-18 | each month moves the first H-4 measurement (AUT-168) and HD-3b by a month |
| **Nursing home (B2B module, O-5)** | B2B module 1 (home staff planning, `/heim`) is a standalone B2B product; the Heimleitung / Stationsleitung confirms planning, including HD-3 (founder clarification 2026-11-24 about 11:55, STR-47 closed «by design»; to be recorded by the PO). FE-039 applies to the self-organised teams (`/team`, `/field`). Whether a Phase B home may also run self-organised ward teams (KON-2) stays OPEN (O-5). | founder scope recorded in `FOUNDER_DECISIONS.md`; Blueprint §1 and `PRODUCT_BLOCKS.md` aligned (STR-53) | none for HD-3; until the texts are aligned, roles read two different scopes of FE-039 |
| **Cooperative (C path)** | Unchanged since 2026-11-17 (FE-082 to FE-084; legal points with the adviser, Q1 2027). No package this week. | adviser catalogue before quotes (December 2026) | unchanged |
| **interRAI** | Unchanged: set aside (FE-085 (1)); STR-44 re-entry trigger unanswered. | before D-42 is drafted | unchanged |
| **Clinical rule approval (D-43)** | Unchanged: owner target 2027-01-15. HD-1 and HD-2 rely on a PROPOSED qualification matrix for the simulation (HD §3, FE-108 note (6)). | as stated | every rule stays PROPOSED; Phase B cannot start |
| **Fee (D-14), B2B price** | Unchanged: amount OPEN; no B2B module price exists. HEIM-DP makes the B2B stream the first visible one (BM-17). | after the Phase A cost measurement (FE-023) | none before Phase B |

**Update `csa` 2026-12-07 18:40 CET (FE-114 to FE-154).** Rows above are kept as written; where they conflict, this update wins. Dates are PO or founder targets unless marked as a `csa` estimate.

| Track | Change | When it must happen | Cost of each month of delay |
|---|---|---|---|
| **Delivery (block rule)** | Block HEIM-DP accepted by `po` for the simulation (2026-12-02, parts to 2026-12-04). Active block **TEAM** since 2026-12-04 (FE-153): TEAM-1 and TEAM-2 accepted on `3f7db184` (2026-12-07); queue TEAM-AUTOPLAN-1 → TEAM-HYDRATE → AUTOPLAN-3 → AUTOPLAN-2 → SIG-RUN-ISOLATE-F2 → BK-g, BK-d. Blueprint §8 diagram still shows HEIM-DP active (STR-59). | BK-g latest start 2027-02-15 (`csa` estimate, STR-52) for M9 2027-03-12 | every week of TEAM growth moves BK-g; M9 needs both flows and the BK run-through |
| **Client types (FE-154)** | Households, hospitals and homes become separate clients with own accounts, views and order paths (`AUFTRAGGEBER_TRENNUNG.md`); AG-0 now (no code), AG-1 and AG-2 after the TEAM acceptance. `csa`: AG-2 without Operations on the normal path (STR-55). | AG-Q1, AG-Q5 answered before AG-2 is written (`csa` proposal: during TEAM) | each month without AG-2 keeps the last central intake step for household and hospital referrals |
| **AI path** | No model has run in the product (`aia` 2026-12-07). AI1 merged 2026-11-24, not accepted; AI1-F1 not queued. My target «AI1 accepted before M4 2026-12-18» will be missed (STR-57). FE-122 IE-2 (model extraction) and BK-d depend on it. | `csa` proposal: AI1-F1 as a slot in block TEAM after TEAM-HYDRATE, measured before M9 | without it, H-1 and H-4 reach the Phase B decision with no model measurement |
| **Fee (D-14)** | **Basis decided (FE-115):** F3 per active member, FTE-weighted; F1 and F2 forbidden; surplus 100 % with the team, S1 (reserves) now, S4 (payout) only after `lca` (1), (2), D-12 and legal advice. Amount OPEN until the Phase A cost measurement; `lca` L-14 OPEN. | amount after the Phase A cost measurement (FE-023) | none before Phase B; no amount in any external text |
| **Planning know-how (FE-141)** | The optimizer is built for `/heim` and named NAVORA's core know-how; the repository stays public for now; GEHEIM-1 (protection) OPEN, «before Phase B or an external demonstration». The team plan uses a fixed-rule proposer (TEAM-AUTOPLAN-0). | `csa` proposal: GEHEIM-1 dated before the first external demonstration (STR-58) | every public push adds to what can be copied |
| **Clinical rule approval (D-43)** | Unchanged: owner target 2027-01-15, five weeks away; frozen package. | as stated | every rule stays PROPOSED; Phase B cannot start |
| **Cooperative (C path), adviser mandate** | Unchanged in the repository: FE-050 named quotes by December 2026; no record of requested quotes found in this run (UNKNOWN). | quotes in December 2026 (FE-050) | `csa` estimate: a missed Q1 2027 mandate moves the first real cooperative by a year |
| **interRAI** | Unchanged: set aside (FE-085 (1)); STR-44 trigger unanswered. | before D-42 is drafted | unchanged |

**Update `csa` 2026-12-12 23:44 CET (FE-155 to FE-165).** Rows above are kept as written; where they conflict, this update wins. Dates are PO or founder targets unless marked as a `csa` estimate.

| Track | Change | When it must happen | Cost of each month of delay |
|---|---|---|---|
| **Delivery (block TEAM)** | No acceptance since 2026-12-07. Merged, acceptance OPEN: TEAM-AUTOPLAN-0/-1/-3, ORDER-CAP, TEAM-HYDRATE, FIELD-57014a-F1 series, TEAM-HOURS-HYDRATE. Blocker: no full green staging walk-through (`full=yes`, TEAM R6) because of `57014` saturation on the free staging database; FE-165: solve without extra cost first; FIELD-57014c in changes-requested (2026-12-12 21:39). | `csa` proposal: a stop rule for FE-165 (STR-60), so the cost question returns with a date | `csa` estimate: each week without `full=yes` moves the TEAM acceptance, AG-2 and BK-g by a week; BK-g latest start 2027-02-15 (STR-52) for M9 2027-03-12 |
| **First real team (FE-157 (2))** | Founder: «bald mit dem ersten selbstorganisierten Team starten». No setting, vehicle or gate list exists; PO reading: not a release of real staff data. | `csa` proposal: readiness page by `po` before the founder's next prioritisation; setting decided before D-42 or D-44 return (STR-61) | without it, the first real team starts in whatever vehicle is at hand, possibly a supplier role (AVG, `lca` T-1) |
| **Production environment** | `yunelora-prod`: Supabase Zurich (empty, Free), app on Render Frankfurt, Starter (FE-157, FE-160); PROD1–3 after the running acceptances and the team block (FE-161); `app.yunelora.ch` to show the staging app via the founder's click (FE-164 (A), OPEN). | before real data: `lca` on the Render AVV and processing outside Switzerland (FE-160 (b)), Supabase upgrade (FE-063) | none in Phase A; at Phase B an unmade host choice becomes the default (STR-64) |
| **Name and brand** | «Yunelora» replaces NAVORA in all visible texts (RN-1a, RN-1b, RN-3 IMPLEMENTED); trademark and domain availability **not confirmed** (FE-155 (4)); `yunelora.ch` bought (FE-157). | name checks before the domain shows anything public or before M5 (2027-01-15), whichever is first (STR-63) | a conflict found after the public website costs a second rename and the website itself |
| **AI path** | Unchanged in substance: no model active in any tested path (Executive Report KW 50); AI1-F1 not placed after TEAM-AUTOPLAN-1 merged (2026-12-08). My M4 target (2026-12-18) is missed. | `csa`: a dated AI1-F1 slot in block TEAM, synthetic data, D-35 rule A unchanged (STR-57) | H-1 and H-4 reach the Phase B decision without a model measurement |
| **Clinical rule approval (D-43), cooperative, interRAI** | Unchanged: D-43 owner target 2027-01-15 (five weeks); adviser quotes «by December 2026» (FE-050) with no record in the repository (UNKNOWN); interRAI set aside (FE-085 (1)). | as stated | as stated; all three are gates of STR-61 |

**Update `csa` 2026-12-14 18:37 CET (FE-166, FE-167; STR-66 to STR-69).** Rows above are kept as written; where they conflict, this update wins.

| Track | Change | When it must happen | Cost of each month of delay |
|---|---|---|---|
| **Delivery (block TEAM)** | FE-166: one hand-over and one acceptance after all parts; parts merged technically (D1, D2, C1+C2, C4, TEAM-ACC-FIX; IMPLEMENTED, none accepted). Blocker unchanged: TEAM R6 (`full=yes` without `57014`). Stall share 7.4 % inside vs 8.3 % outside smoke windows (`eng`, PLAUSIBLE): instance-level, not app load (STR-68). | `csa`: founder's dashboard read now; a time-boxed staging upgrade only if it shows the budget exhausted (STR-60, STR-68) | every week without R6 moves the TEAM acceptance, AG-2, AUTOPLAN-2 and BK-g by a week; M9 (2027-03-12) has no recorded margin |
| **AI path** | AI1-F1 not in the written order after TEAM (*Active now* 2026-12-14 17:39); FE-166 (c) keeps `eng` inside TEAM. M4 (2026-12-18) passes without a model step. | `csa`: AI1-F1 written into the order with a position and a target week, or a Friday-report line that M9 passes without a measured AI step (STR-69, FE-091 (5)) | H-1 and H-4 reach the Phase B decision without a model measurement |
| **Founder decision channel** | FE-166, FE-167 relayed by `eng`, not heard by `po` | one confirmation line in the next Friday report (STR-67) | none for patients; auditability of the record |

**Update `csa` 2026-12-28 18:39 CET (FE-168 to FE-174; STR-70 to STR-74).** Rows above are kept as written; where they conflict, this update wins.

| Track | Change | When it must happen | Cost of each month of delay |
|---|---|---|---|
| **Delivery (block TEAM)** | Build list closed: FE-170 six packages and the 16 follow-ups of FE-174 (one PR #3012) merged, IMPLEMENTED, not accepted. Left: SMK-GAP-DAYS window evidence, TEAM-FOLLOWUPS staging verification, READ-COST-3 R1 (founder secret), one acceptance record. Cause of the morning stalls narrowed to our own smoke backlog and per-row reads (READ-COST-3); FE-169: no paid staging plan for now. | `csa`: TEAM acceptance record by M5 (2027-01-15), with a closing line for new findings (STR-70) | `csa` estimate: each week past M5 eats the margin before BK-g's latest start 2027-02-15 (STR-52) and M9 2027-03-12 |
| **AI path** | AI1-F1 target «first week after the TEAM hand-over» (PO answer to STR-69, 2026-12-14); the hand-over moved three times; 0 model calls on staging (KW 52). | `csa`: a calendar week, at the latest KW 4 (2027-01-18); if TEAM is not accepted by then, a founder package «AI1-F1 before BK-g, or M9 without a measured AI step» (STR-71) | H-1 and H-4 reach the Phase B decision without a model measurement |
| **Phase B readiness (volume)** | The stall was a data-volume effect; no test runs at the data volume of a real home | `csa`: one synthetic volume measurement at the Phase B home's size before Phase B (STR-72; figures UNKNOWN until the home is known) | the first real ward may meet the same morning stall |
| **Staging cost (FE-165, FE-169)** | Answered for now: no larger paid plan; STR-60 and STR-68 closed | returns only with new measurements (PO, KW 52 §3) | none now |

## 5 Business model hypotheses (OPEN)

Each hypothesis names the evidence it needs. `csa` sets no price and no amount.

| # | Hypothesis | Status | Evidence needed | Source of evidence |
|---|---|---|---|---|
| BM-1 | NAVORA's fee is volume-neutral: per active team member per month (D-14 F3) | OPEN, awaiting owner | that teams do not shrink or shift to fewer full-time members because of it (`cra` H-10) | AN2 hours per active member per team, month on month (pilot) |
| BM-2 | The fee is agreed **per team and is portable** to the team-owned provider; no organisation-wide licence or exclusivity with the partner (STR-2) | proposed by `csa` | the partner's acceptance in the letter of intent | owner, partnership |
| BM-3 | A team-size band variant of F3 is fairer to part-time nurses at equal compliance (STR-2) | proposed by `csa` | `lca` compliance check; whether pilot teams mix part-time members | `lca`; pilot team composition (UNKNOWN) |
| BM-4 | A self-organised team generates a surplus after pay and costs that it can reinvest (S1 now) or later share (S4 with an equal split, after a legal adviser) | OPEN | real invoicing (D-18) and recorded working time (D-23, WORK1) | J5, WORK1, AN1 in the pilot; UNKNOWN until then |
| BM-5 | Nurse income rises in a team-owned provider compared with employment by a traditional provider (value 3) | OPEN, UNKNOWN | a comparison of pay under B and under C, legal form of C, residual financing (STR-1) | the C file; Zurich adviser |
| BM-6 | Low overhead is NAVORA's margin: a team-owned provider on NAVORA runs below the overhead of a Buurtzorg-like back office (benchmark §7: 6.7 % of total costs) | hypothesis | the C provider's cost structure after its first year | C provider accounts (UNKNOWN) |
| BM-7 | Revenue (value 9) grows with the number of teams, not with billed hours | follows from BM-1 | as BM-1 | – |
| BM-8 | (2026-11-03) The F3 fee unit (per active team member) also fits a nursing-home ward team, so all-in-one (#818) needs no second pricing model | hypothesis, `csa` | that a ward team is a stable unit with members, and that nothing in a BS/BL nursing-home licence ties the unit to a hierarchy | `lca` sources (#818); a design-partner ward (UNKNOWN) |
| BM-9 | (2026-11-03) Sensor and AI functions (#817) are not a revenue line before D-34 and D-35 stage 1; pricing them earlier prices a medical-device risk nobody has assessed | hypothesis, `csa`; no price set | D-34 conformity route; D-35 provider and contract | `cra`, `lca`, regulatory adviser |

| BM-10 | (2026-11-10) GM-1 stays the larger part of NAVORA's activity than GM-2, so the platform is shaped by self-organised teams, not by institutions buying planning software (STR-27) | hypothesis, `csa` | share of revenue and of active members per business model, per quarter from M9 | NAVORA accounts; AN data (none before Phase B) |
| BM-11 | (2026-11-10) A GM-1 team's income advantage depends first on utilisation, not on the fee: at 85 % booked hours it shrinks to +6 % (price 70) or −2 % (price 65), and at 70 % it is negative at both prices tested (`ECONOMICS_COMPARISON.md` §2.3) | hypothesis, from the PO's figures | real bookings of a team across several orders (KON-1 with KON-4) | Phase B; UNKNOWN until then |
| BM-12 | (2026-11-10) A fixed fee per active member weighs more on low-utilisation teams (≈ 5.7 % of revenue at 70 % if it is 4 % at 100 %; STR-34) | arithmetic on assumption A3, no price | the cost per active member measured in Phase A (D-14 deferred to then, FE-023) | Phase A measurement; `PRICING_MODEL_COMPARISON.md` |

**Status note 2026-11-10:** BM-1: F3 is "a possible basis, not a chosen price" and D-14 is decided only after Phase A (FE-023). BM-2: re-routed into the D-44 ask (P-5), because D-14 is not asked now. No price, amount or percentage above is a proposal.

| # | Hypothesis | Status | Evidence needed | Source of evidence |
|---|---|---|---|---|
| BM-13 | (2026-11-15) With no money flow through NAVORA (FE-078 (1)), the fee is invoiced and collected separately from care revenue, so each team carries a payment run and NAVORA carries collection risk; a fixed monthly fee stays small enough per team that this costs less than the commission it replaces | hypothesis, `csa`; no price | collection rate and days to payment of the fee; minutes of team administration per fee invoice (M-15 line) | NAVORA ledger A in Phase B; UNKNOWN until then |
| BM-14 | (2026-11-15) Under the broadcast (FE-078 (2)), shift takes spread across eligible teams rather than concentrating on the fastest; if they concentrate, utilisation (BM-11) and income diverge between teams and continuity at a home falls (STR-39) | hypothesis, `csa` | distribution of takes per team; share of takes by the top-ranked team; share by a team that served the home before | BK-g scenario matrix (synthetic); Phase B |

**Status note 2026-11-15:** BM-1 direction decided by FE-055 (3) (FTE-weighted F3/F6; F1, F2 forbidden; amount open); BM-12 is mitigated in direction by the FTE weighting and stays a check for brief FEE1. Blueprint Annex A §3.3 uses a fee of 120 CHF per member and month labelled as a founder value; no founder decision contains it (STR-35). No amount in this file or in Annex A is a fee proposal.

| # | Hypothesis | Status | Evidence needed | Source of evidence |
|---|---|---|---|---|
| BM-15 | (2026-11-17) A regional cooperative can pre-finance one or two payroll runs from member shares and a credit line without NAVORA holding money, because clients pay weeks after the shift while wages are due monthly (`lca` T-3 (7) (d)) | hypothesis, `csa`; no amount | days to payment of the first clients; size of the member shares; whether a bank grants a line to a new cooperative | Phase B; UNKNOWN until then (owner, adviser) |
| BM-16 | (2026-11-17) On one basis (gross against gross, full utilisation) the income advantage of a cooperative team over the temporary wage is about **+9 to +15 CHF/h** with the example values; the employer rate and the team costs, not the fee, decide where in that range it lands (STR-42) | arithmetic on example values and placeholders A1, A2, A3 and `lca` T-3 (5); no wage, no promise | sourced employer rate for the cooperative (AHV/IV/EO and ALV read by `lca`; FAK, BVG, UVG, KTG UNKNOWN); team costs of a first cooperative | `lca`, Ausgleichskasse, adviser; Phase B accounts |

**Status note 2026-11-17:** BM-5 and BM-6 now refer to the cooperative (FE-083, FE-084 (2)) instead of an unnamed team-owned provider. BM-4 (surplus): in an employment the surplus reaches the nurse as an annual result share whose status as wage is UNKNOWN (`lca` T-3 (8) (e)); the hypothesis stays OPEN. No amount above is a fee or wage proposal.

| # | Hypothesis | Status | Evidence needed | Source of evidence |
|---|---|---|---|---|
| BM-17 | (2026-11-24) The B2B home module (scheduling) is the door to KON-1: a home that plans in NAVORA turns its gaps into external team orders instead of agency calls, so B2B revenue pulls GM-1 care revenue to the teams rather than replacing it | hypothesis, `csa`; no price | share of gaps sent as external orders vs filled internally or left; share of external orders taken by a team; time from gap to «gedeckt» | HD-2 counts on the synthetic home (Phase A); the Phase B home |
| BM-18 | (2026-11-24, **withdrawn** 11:56) Staff self-entry in the home module: withdrawn with STR-47 («by design», founder); in the B2B module the home decides its own planning process | withdrawn | – | – |

**Status note 2026-11-24:** H-4 gets its first measurement path with AI1 (AUT-168: minutes from visit end to signed report, typed characters, rule against model, per team); the handgrip ratchet still lacks the role `pflege_nach_schicht` (STR-50). BM-10 (GM-1 larger than GM-2) is now the measure for the supplier-drift watch item (`STRATEGIC_ALIGNMENT_REVIEW.md` 2026-11-24 §2 (4)). No amount in this file is a price, fee or wage proposal.

| # | Hypothesis | Status | Evidence needed | Source of evidence |
|---|---|---|---|---|
| BM-19 | (2026-12-07) A team accepts most of a night-proposed week unchanged, so confirming the plan costs the team minutes per week, not a planning session (team-side analogue of FE-125's «80 %» for `/heim`) | hypothesis, `csa` | share of night-proposed lines confirmed unchanged per team and week; undo and correction rates (M-A, M-B); confirm taps and minutes per team and week | TEAM-AUTOPLAN-1 on staging (synthetic); Phase B |
| BM-20 | (2026-12-07) A self-organised team on NAVORA needs fewer coordination minutes per visit than a centrally coordinated digital provider that automates its coordinators (benchmark Cera, §7), because the coordination layer is removed rather than automated | hypothesis, `csa`; no figure | M-15 admin minutes per visit and M-12 Operations interventions per order on NAVORA; a published, independent figure for the comparator (none found: UNKNOWN) | Phase A synthetic; Phase B; comparator UNKNOWN |

**Status note 2026-12-07:** BM-1 and BM-7: basis **decided** by FE-115 (F3, FTE-weighted; F1, F2 forbidden); amount OPEN. BM-4: S1 now, S4 only after legal advice, decided in direction by FE-115; the payout stays OPEN. BM-3 (team-size band) is not part of FE-115 and stays a `csa` proposal for brief FEE1 only. No amount in this file is a price, fee or wage proposal.

| # | Hypothesis | Status | Evidence needed | Source of evidence |
|---|---|---|---|---|
| BM-21 | (2026-12-12) A self-organised team takes over its own planning and administration only if the software removes the administrative learning curve that the German pilot «Ich und Du» reports as the main burden (benchmark §7): the team spends its admin minutes on decisions, not on data entry | hypothesis, `csa`; no figure | M-15 admin minutes per visit and confirm minutes per team-week (BM-19) in Phase A on staging and in the first real team; nurses' own account of admin load in the first months | Phase A measurement (synthetic, structural only); first real team (UNKNOWN) |
| BM-22 | (2026-12-12) Running costs of the platform in Phase A (staging and production hosting, model calls) are part of the cost measurement that sets the D-14 amount (FE-023); the choices «Render Starter» (FE-160) and «no extra cost first» (FE-165) are inputs to it, not the fee | hypothesis, `csa`; no amount | the monthly infrastructure cost per active synthetic member at the end of Phase A, and the cost of the staging plan the founder may choose (STR-60) | Phase A accounts (founder); `eng` usage figures |

**Status note 2026-12-12:** no change to BM-1 to BM-20. No amount in this file is a price, fee, wage or hosting proposal.

| # | Hypothesis | Status | Evidence needed | Source of evidence |
|---|---|---|---|---|
| BM-23 | (2026-12-14) The shared services of a network of self-organised teams (exchange between teams, coaching on call, one rule set) need a running funding source; a network funded only by a project grant stalls when the grant ends (benchmark BooST, §7). The fixed platform fee (D-14) can be that source without a commission and without a central hierarchy | hypothesis, `csa`; no amount | which network services teams actually call on per quarter, and their cost per active member | Phase B; UNKNOWN until then |

**Status note 2026-12-14:** no change to BM-1 to BM-22. No amount in this file is a price, fee, wage or hosting proposal.

| # | Hypothesis | Status | Evidence needed | Source of evidence |
|---|---|---|---|---|
| BM-24 | (2026-12-28) In a nursing home, the B2B suite is worth more to the home when the ward team plans its own shifts and the management coaches, as in the Tubbe model (benchmark §7), than when the suite only speeds up a central planner; today `/heim` keeps planning confirmation with the home's authority (answer to question 13), so this is the O-5 question in money terms | hypothesis, `csa`; no amount | planning minutes per ward-week and staff turnover in the Phase B home, with and without ward-team planning | Phase B; UNKNOWN until then |

**Status note 2026-12-28:** no change to BM-1 to BM-23. No amount in this file is a price, fee, wage or hosting proposal.

## 6 Open strategic questions for `csa`

1. **How fast can the pilot move from the partner (B) to a team-owned provider (C) without a gap in licence or admission?** *Partial answer, 2026-10-27:* not by a licence transfer, which `lca` reads as impossible (D-12 note 3); only by a new licence and a new OKP admission, two procedures of about 8 weeks each, plus each client's consent to move. Earliest admission about month 4-5 if the file is complete at month 0; latest safe file date about month 7 for the 12-month sunset (§4). What is still unknown is written as STR-15.
2. Which hospital or region gives the strongest wedge for horizon 2? OPEN: depends on D-11's municipalities and D-9 (REF2).
3. What does the clinical module's conformity route cost, and when must it start so that stage 3 is not late? OPEN: no source read; the route must be chosen before stage 2 (§4).
4. How does NAVORA scale to many team-owned providers without rebuilding a central hierarchy (network services: cover, quality, the Clinical Owner)? *Partial answer:* each provider needs its own Leitung Pflege and deputy (`lca` on [Z1]: no job-sharing of the Leitung Pflege), so the clinical lead cannot be centralised into a network role; what a network can share is the rule set (one version co-signed per provider, STR-13), cover between teams (COVER1), the software and the back office. Whether providers may share a quality function: UNKNOWN (`lca`).
5. **New:** what does the partner gain from incubating a team that leaves after 12 months (fee share, a model contract for its own other teams, staff retention, reputation)? OPEN; owner (partnership); part of STR-15.
6. **New:** may a team member's employment contract with the partner restrict her from joining the team-owned provider, and with it her clients? UNKNOWN; `lca`, then the Zurich adviser (STR-15).
7. **New:** does the client information at intake allow the planned change of provider to be named in advance, so the transfer consent is light? UNKNOWN; `lca` (STR-7).

8. **New 2026-11-03:** with two Basel cantons, should the first team and the C provider start in one canton only? *Partial answer:* `csa` recommends one (STR-20); the cantonal difference in licence, residual financing and tariff contract is UNKNOWN until `lca` reads BS and BL sources.
9. **New 2026-11-03:** does a nursing-home licence in BS or BL leave room for a self-organised ward team (who must be named, which staffing rules)? UNKNOWN; `lca` sources (#818). The answer decides whether all-in-one serves dimension 7 or works against it.
10. **New 2026-11-03:** can any OKP billable service be prepared from sensor data or an AI output, and what must the nurse still document and sign? UNKNOWN; `lca` (#817 gate 5). `csa` assumes the signed visit report stays the only billing basis (J5).
11. **New 2026-11-03:** what do Swiss incumbents that adopted Buurtzorg principles still keep centrally, and can NAVORA's software replace it? *Partial answer:* see the Spitex Zürich Limmat benchmark (§7): planning, recruitment and holidays moved to teams; IT, HR, quality, specialist services and insurer and city relations stayed central, and data-entry deadlines were set by payroll and billing.

12. **New 2026-11-10 (O-5, owner):** in a nursing home, is the destination a team-owned provider or ward-team autonomy inside the operator? *Partial evidence:* Green House homes (benchmark 2026-11-10) run self-managed teams inside an operator; outcomes depend on how the nurse role is cut (parallel or integrated worked, traditional micromanaged, "visitor" raised safety concerns). In FE-040 terms, the team-owned path in a nursing home is KON-1 (an external team), the in-operator path is KON-2. Which one Phase B tests is the owner's decision; `csa` asks only that D-42 says which (STR-28).
13. **New 2026-11-10:** may a GM-2 customer use M-PLAN without team-confirmed planning? `csa` proposes no (STR-27); the owner decides through D-44. Whether a home's legally required function may hold R3 without dispatch rights is UNKNOWN (`lca` L-2 of the matrix, D-25, CGR-146).
14. **New 2026-11-10:** does a team without a municipal service mandate receive the residual financing that the BS tariff table shows (L-9)? UNKNOWN; `lca`, adviser mandate Q1 2027. It decides whether BM-5 can hold in home care.

*Update to question 4 (2026-11-10):* `BUSINESS_MODELS_AND_CONSTELLATIONS.md` §1 names R3-b, one network-wide responsible professional for several teams, as a variant to check; its legality for several licences is UNKNOWN. The D-43 board is the first shared network service that exists on paper (rules, not supervision).

15. **New 2026-11-15:** under the broadcast, how does a nursing home keep continuity with a team that knows its ward, without NAVORA choosing a team? OPEN; `csa` proposes measurement first and a client-set preference only if `lca` finds it compatible with Q-44e (STR-39). *Partial evidence:* Florence (benchmark 2026-11-15) answers it with home-chosen tiers and favourites and approval of the person, which NAVORA excludes by design.
16. **New 2026-11-15:** what does fee collection cost a team and NAVORA once no money runs through NAVORA (BM-13)? UNKNOWN until Phase B.

*Update to question 4 (2026-11-17):* the founder chose one route (FE-083, FE-084 (2)): one regional Dach-Genossenschaft with self-governing team cells (`lca` T-1 (5)). The risk moves from «many providers» to «one Verwaltung»: the network stays lean only if the Verwaltung's task list is closed (STR-46 (a)).
*Update to question 12 (2026-11-17):* FE-084 (2) names the cooperative as the target form «der Teams»; for a nursing home that answers the KON-1 half (external team) in direction; KON-2 (ward team inside the operator) is not addressed (`STRATEGIC_ALIGNMENT_REVIEW.md` 2026-11-17 §4 (5), P-19).

17. **New 2026-11-17:** which assessment instrument does the Phase B nursing home use and have to use, and does NAVORA read, write or ignore it? UNKNOWN; `cra`, `lca`; proposed as the re-entry trigger for dimension 6 (STR-44).
18. **New 2026-11-17:** who pre-finances the first payroll runs of a new cooperative when no money runs through NAVORA (BM-15)? OPEN; owner, adviser.

*Update to question 13 (2026-11-24, corrected 11:56):* answered for the B2B module by the founder: in `/heim` the home's own authority (Heimleitung / Stationsleitung) confirms planning; FE-039 applies to the self-organised teams. Recording by the PO (STR-53).

19. **New 2026-11-24:** can BK-d and BK-g still be accepted before M9 while HEIM-DP and HD-3 run first? *Partial answer:* yes by count (recent packages took under one to about two days), no margin if HD-3 grows; `csa` proposes a latest start date for BK-g (STR-52). OPEN; `po`.
20. ~~**New 2026-11-24:** may staff of a BS or BL nursing home roster themselves?~~ Withdrawn 11:56 with STR-47 (founder clarification); it served only PKG-STR-47.

*Update to question 19 (2026-12-07):* block TEAM was inserted before BK-g (FE-153); the earlier PO estimate (BK-g KW 3–4 2027) predates it. Still OPEN; STR-59 asks the PO for a new estimate against M9.

21. **New 2026-12-07:** may a team confirm a night-proposed day or week plan in one action for the lines without a warning, while lines with a warning stay per line (AIG1 form)? OPEN; founder Ja/Nein after `aia`, `cra`, `lca` and measured undo rates (STR-56).
22. **New 2026-12-07:** does the planning optimizer, named NAVORA's core know-how (FE-141), become the engine of the team plan as well, always as a proposal the team confirms? OPEN; `po` (STR-58).

23. **New 2026-12-12:** where and in which vehicle does the first real self-organised team start: a home-care team (cooperative cell, FE-083) or a ward team in the Phase B home (O-5)? OPEN; founder, after the readiness page (STR-61). *Partial evidence:* the German pilot «Ich und Du» (benchmark §7) started as four teams of one newly founded provider (a GmbH, 2017) and reported at least four members per team, a coach and management backing as conditions.
24. **New 2026-12-12:** what ends the «no extra cost first» route for staging saturation (FE-165)? OPEN; `csa` proposes a stop rule with a date (STR-60); the cost is the founder's.

*Update to question 22 (2026-12-12):* unchanged, OPEN; GEHEIM-1 is now tied to the first public reachability of the product (STR-63).

*Update to question 24 (2026-12-14):* still OPEN. New evidence: the staging stalls are about as frequent inside as outside smoke windows (`eng`, PLAUSIBLE), so further app-side load packages may not remove the blocker; `csa` proposes the founder's dashboard read as the first step of the stop rule (STR-68).

25. **New 2026-12-14:** can the platform fee alone fund the shared services a network of self-organised teams needs (coaching, exchange, rule set), or does the network need a second source? OPEN; evidence in Phase B (BM-23). *Partial evidence:* the German network project BooST (benchmark §7) ended with its grant and returned unused funds.

*Update to question 24 (2026-12-28):* **answered for now** by FE-169 (no larger paid staging plan; build on). The cause was narrowed inside the code and our own test data (READ-COST-3, FE-173); `csa`'s STR-68 inference «app-side packages may not help» was wrong (STR-72). The question returns only with new measurements.

26. **New 2026-12-28:** at which data volume (residents, shifts per day, months of history, orders) will the Phase B home run, and has Yunelora been measured at that volume on synthetic data before the first real ward? OPEN; `po`, `eng`; figures UNKNOWN until the home is known (STR-72).

## 7 Benchmarks (one per `csa` run, newest first)

### 2026-12-28 · The Tubbe model (Sweden; pilots in Belgian care homes)

**What it is (my words, from the sources):** a participative way of running nursing homes that began in the municipality of Tjörn in Sweden. Residents take part in planning and running their own living conditions; the home is described as run by the residents with the support of the staff, «not the other way round». Staff share in decisions and management works as a coach, in a deliberately flat structure. The Swedish rationale was a shortage of nurses: give good care with the staff available by drawing on the residents themselves. In Belgium, six care homes started a Tubbe pilot in 2017; an evaluation of the first one and a half years reported more satisfaction and more say for residents and a closer bond with carers, with a large part of the staff agreeing. A new assessment of its potential impact runs 2025–2027 (VUB and University of Liège, funded by the King Baudouin Foundation); no results yet.

**Sources:** AGE Platform Europe, «Tubbemoddelen: Innovative participative management model in Swedish nursing homes» (2018-06-25), https://age-platform.eu/tubbemoddelen-innovative-participative-management-model-in-swedish-nursing-homes; King Baudouin Foundation, «Naar meer relatiegerichte zorg in Belgische woonzorgorganisaties» (2019), https://kbs-frb.be/nl/Activities/Publications/2019/20191810avc; BRISPO (VUB), «Assessment of the potential impact of the Tubbe approach in elderly care and support» (2025–2027), https://brispo.research.vub.be/en/assessment-of-the-potential-impact-of-the-tubbe-approach-in-elderly-care-and-support (all read 2026-12-28 through page summaries; full reports not read).

**Where Yunelora must exceed it:**
1. **Measured, not reported.** The Belgian evaluation reports satisfaction; none of the pages read gives staffing, planning time or quality figures. Yunelora's nursing-home case (BM-24) needs planning minutes per ward-week and turnover, per ward, never per person.
2. **The resident's voice as data, not as a meeting.** Tubbe uses residents' participation as a principle. Yunelora can carry a resident's stated preferences into the ward plan as a fact the team sees, without a new committee or approval step; what may be recorded and who may see it is for `lca` and `cra` (UNKNOWN to `csa`).
3. **Management as coach, in software.** Today `/heim` keeps planning confirmation with the home's authority (answer to question 13). Tubbe shows the other cut working in practice; O-5 (FD-25) decides which one Phase B tests, and `csa` asks that D-42 names it (STR-28). The product should make both cuts possible without a rebuild.
4. **Shortage as the reason, relief as the proof.** Tubbe was born from too few nurses. Yunelora's claim is the same (H-1, more direct care time); it must show which administrative steps disappear for a ward team, and the AI step that would remove more is still without a calendar week (STR-71).


### 2026-12-14 · BooST, «Netzwerk Selbstorganisierte Pflegeteams» (Germany; final report to the Federal Ministry of Health)

**What it is (my words, from the source):** a small German network project for self-organised care teams (mainly outpatient care, with hospitals and inpatient long-term care also discussed), run from 15 October 2025 to 31 December 2025 with a grant of about 5,800 EUR. It held seven events (workshops and a network meeting) with about 70 participants. The report describes self-organised teams as promising when introduced in small steps, proposes the word «selbstorganisiert» instead of «autonom» to avoid unrealistic expectations, names high bureaucracy as the main limit on team autonomy, says digitalisation makes self-organisation easier, and reports that time-based billing («Abrechnung nach Zeit») has stalled at federal level although the authors expect it to lower sickness rates. It gives no measured figures for administrative load, satisfaction or sickness (only that sickness in care is about twice the all-industry average). The network homepage was not updated and the related funds were returned. Open questions it names: keeping teams connected to their provider, fear of change, older staff, cooperation with general practitioners.

**Source:** Bundesministerium für Gesundheit, «Schlussbericht BooST» (PDF; project 2025-10-15 to 2025-12-31; no publication date on the pages read), https://www.bundesgesundheitsministerium.de/fileadmin/Dateien/5_Publikationen/Pflege/Berichte/Schlussbericht_BooST.pdf (read 2026-12-14). Read through a page summary; no page numbers in the document.

**Where Yunelora must exceed it:**
1. **Numbers, not impressions.** Like the Freiburg report (2026-12-12), BooST has no measured admin load. Yunelora's claim (H-1, H-4) needs per-team figures from the first real team (M-15 admin minutes per visit; confirm minutes per team-week), never per person (Blueprint §10).
2. **Bureaucracy removed by the software, not by willpower.** BooST names bureaucracy as the limit and digitalisation as help, without saying what software does. Yunelora must show which administrative steps disappear (night plan proposal, take-over on absence, billing preparation from signed visits); the AI step that would remove more is still unplaced (STR-69).
3. **A network that outlives a grant.** The German network stopped with its funding. Yunelora's fixed fee should fund the few shared services teams call on (BM-23), so the network does not depend on project money and does not grow a central hierarchy.
4. **Words that set honest expectations.** Yunelora already says «selbstorganisiert»; product texts should keep it and avoid promising full autonomy where rules, gates and the D-43 board still apply.
5. **Billing basis as a design question.** Whether the Swiss billing basis helps or hinders team self-organisation is UNKNOWN to `csa` (no `lca` source read); it belongs in the Q1 2027 adviser mandate (FE-050) together with L-9.

### 2026-12-12 · «Ich und Du Pflege» and the project «Agile Nachbarschaftspflege» (Freiburg, Germany; Buurtzorg-inspired home care)

**What it is (my words, from the source):** Ich und Du Pflege GmbH, founded 2017 in Freiburg im Breisgau, started with about 45 staff in four self-organised home-care teams plus a shared flat for people with dementia. In the project «Agile Nachbarschaftspflege» (1 April 2019 to 30 November 2021, Innovationsprogramm Pflege of the Baden-Württemberg Ministry of Social Affairs, with Fraunhofer IAO, a software firm and the CoopCare initiative) the teams planned their own tours, shifts and holidays, recruited clients and staff and kept their own financial overview, supported by a team coach. Admin time was planned into the tours of one team. The evaluation was qualitative (eight nurse interviews of about an hour in mid-2020). Nurses valued autonomy, teamwork and development; they also reported extra workload, admin and care tasks in parallel, overtime and a steep learning curve in administration and business thinking. Neighbourhood network work and the guidance of informal helpers were not refinanced. The report names gradual introduction, coaching, communication training and willingness to take responsibility as conditions; staff said a team needs at least four people to cover absence and planning. The report gives no admin-time figures and no billing or legal analysis.

**Source:** Ministerium für Soziales, Gesundheit und Integration Baden-Württemberg, «Innovationsprogramm Pflege: Abschlussbericht Agile Nachbarschaftspflege» (PDF, project 2019–2021; no publication date in the document), https://sozialministerium.baden-wuerttemberg.de/fileadmin/redaktion/m-sm/intern/downloads/Downloads_Pflege/Innovationsprogramm-Pflege_Abschlussbericht_Agile-Nachbarschaftspflege.pdf (read 2026-12-12).

**Where Yunelora must exceed it:**
1. **Self-organisation without the admin learning curve.** In Freiburg the teams took over planning and business tasks by hand and paid for it with overtime. Yunelora's claim is that the software does that work (night plan proposal, take-over on absence, billing preparation from signed visits). It must show it in numbers the Freiburg report does not have: admin minutes per visit (M-15) and confirm minutes per team-week (BM-19, BM-21).
2. **Measured, not only felt.** The German evaluation rests on eight interviews. Yunelora's Phase A gives structural measures on synthetic data; the first real team must add a small, repeated measure of admin load from the nurses themselves, per team and never per person (Blueprint §10).
3. **A vehicle that is the teams' own.** The Freiburg teams worked inside a GmbH. Yunelora's destination is the cooperative with team cells (FE-083, FE-084). The first real team should not repeat the «inside a provider» start by default (STR-61).
4. **Coaching as a named, lean service.** Freiburg needed a team coach; Buurtzorg has one per many teams. Yunelora's G-COACH gate exists; it should stay a service the team calls on, not a supervisor role (challenge duty).
5. **Minimum team size as a product fact.** «At least four people» is the practitioners' figure, not a rule. Yunelora's team views and the readiness page (STR-61) should show cover capacity per team, so a team below that size sees the risk itself.

### 2026-12-07 · Cera (UK digital-first home-care provider with AI agents)

**What it is (my words, from the source):** Cera is a UK home-care provider that runs on its own software. In January 2026 it announced about 1,000 AI agents across a workforce of about 10,000 staff. An «AI Care Coordinator Agent» organises last-minute cover; a «Field Care Supervisor Agent» summarises clinical data for supervision, spot checks and quality reviews; a retention agent flags staff at risk of leaving and routes them to wellbeing or rostering changes; a recruitment agent runs first interviews. The claims (call and admin time for cover «halved», recruitment volume «doubled») are the company's own; the article cites no independent evaluation. Who holds decision authority over the agents' outputs is not described.

**Source:** Digital Health News, «Cera launches AI agents to automate home care», 2026-01-08, https://www.digitalhealth.net/2026/01/cera-launches-ai-agents-to-automate-home-care (read 2026-12-07).

**Where NAVORA must exceed it:**
1. **Remove the coordinator layer, not automate it.** Cera keeps coordinators, supervisors and a wellbeing team and gives them agents. NAVORA's cover runs inside the team (TEAM-2, COVER1); Operations handles exceptions only. NAVORA must show fewer coordination minutes per visit (BM-20, M-15, M-12), otherwise a centrally coordinated provider with good AI is the simpler offer.
2. **AI must actually run.** Cera has agents in daily operation; NAVORA has none in the product (STR-57). Fixed rules carry NAVORA's safety case, but the vision's AI dimension needs a first measured step before M9.
3. **No retention scoring of individuals.** A model that flags «staff at risk of leaving» is individual scoring of the kind Blueprint §10 excludes («je Team und nie je Person») and FE-136 (13) forbids as punitive metrics; it also needs personal data that D-35 rule A keeps from any AI service. NAVORA must achieve retention through income and autonomy (H-5, H-6), not surveillance.
4. **Decision rights stated.** The source does not say who decides on an agent's output; NAVORA's FE-039 does (the team confirms). This is a selling point and must stay visible in the TEAM views.

### 2026-11-24 · Self-rostering of nursing staff (systematic review 2024; NHS Royal Free London case)

**Sources:** M. O'Connell, J. Barry, I. Hartigan, N. Cornally, M. M. Saab, «The impact of electronic and self-rostering systems on healthcare organisations and healthcare workers: A mixed-method systematic review», *Journal of Clinical Nursing*, published 2024-03-13 (abstract read via https://read.qxmd.com/read/38481071/the-impact-of-electronic-and-self-rostering-systems-on-healthcare-organisations-and-healthcare-workers-a-mixed-method-systematic-review, 2026-11-24; full text not read); NHS England, «Improving joy at work – electronic self-rostering (The Royal Free London NHS Foundation Trust)», https://www.england.nhs.uk/looking-after-our-people/the-programme-and-resources/we-work-flexibly/improving-joy-at-work-electronic-self-rostering-the-royal-free-london-nhs-foundation-trust/ (no date shown; read 2026-11-24 through a summarising fetch tool).

**In my words:** The review pools 18 studies (12 on self-rostering, 6 on electronic rostering; mostly descriptive or non-randomised). It reports gains in roster efficiency, staff satisfaction and sense of control, work-life balance, retention and absence, and two costs: self-rostering was less equitable than fixed rostering and came with more overtime and more requests to change shifts. It asks for randomised and longitudinal studies. The NHS case is one hospital ICU and then 32 wards in London (2018–2019): turnover fell from 29.8 % to 17.2 % and the vacancy rate from 33.6 % to 27.1 % while staff-requested shifts rose from about 4 % to 38 % of duties; a single before-after series without a comparator. Neither source is about nursing homes, and neither says who gives the final approval of the roster.

**Where NAVORA must exceed it:**
- **Fairness by rule, not by goodwill.** The known cost of self-rostering is unequal spread and overtime. Wherever NAVORA lets people choose shifts (the teams' own planning in `/team`), the planning rules must enforce fairness and rest, so choice never buys inequity. In the B2B module the home sets its own process (founder, 2026-11-24).
- **Choice without losing coverage.** The NHS gains came from choice. NAVORA's self-organised teams have that choice by design (FE-039). On top of that, a gap in a home becomes a visible external order (HD-2), which a self-rostering tool alone does not do.
- **Measured, not asserted.** The evidence base is weak. NAVORA should measure planning minutes, overtime and spread before and after on the synthetic home (HD §5a) and in Phase B, and claim nothing before that.
- **Nursing homes are a gap in the evidence.** Neither source covers nursing homes. Team-level retention and absence in NAVORA's teams (GM-1) would be new evidence; measure them in Phase B before claiming any effect.

### 2026-11-17 · Home-care worker cooperatives in the US (Cooperative Home Care Associates and the sector)

**Sources:** S. Leadem, «Worker Retention in Homecare: Could Cooperatives Be the Solution?», OnLabor, 2022-06-15, https://onlabor.org/worker-retention-in-homecare-could-cooperatives-be-the-solution; UCLA CTSI, «Researchers reveal how home care cooperatives are a …», 2025-07-16, https://ctsi.ucla.edu/researchers-reveal-how-home-care-cooperatives-are-a; The ICA Group, «Transforming Home Care», https://www.icagroup.org/homecare (undated page). All read 2026-11-17 through a summarising fetch; figures are as reported by these sources, not checked by NAVORA.

**In my words:** Cooperative Home Care Associates in the South Bronx is reported as the largest worker cooperative in the US (over 1 000 worker-owners among about 2 600 employees in 2021); workers can buy a 1 000 USD share after three months, paid from their wages; a training programme with PHI guarantees a job on completion (about 600 graduates a year); the aides are also unionised. For the sector, OnLabor reports 38 % annual turnover in home-care cooperatives against 82 % in the industry (2018 figure) and a wage premium of only 0.52 USD per hour. UCLA interviews (Gusoff et al., 2025) link cooperatives to more say over care and schedules, teamwork, recognition, and pay plus profit sharing. How CHCA's management layer is organised is not described in these sources (UNKNOWN).

**Where NAVORA must exceed it:**
- **Income, not only ownership.** Ownership alone bought retention, but a wage premium of about half a dollar an hour. NAVORA's lever is the removed intermediary share (Blueprint §2) and utilisation (BM-11), and it must show it on one basis (STR-42, BM-16), never as a net-against-budget figure.
- **Retention as a measured result.** The strongest cooperative result is turnover. NAVORA should carry member retention per cooperative and team as a Phase B metric next to direct care time (M-13); proposal for the PO's metric list, no new field before Phase B.
- **A way in.** CHCA grew through a training pipeline with a job guarantee. A Dach-Genossenschaft needs 7 founding members (`lca` T-1 (4)); NAVORA's onboarding of a team (qualification evidence, BK-b) is where the cooperative's entry path must be cheap.
- **Back office as software.** A cooperative still runs payroll, contracts and insurance centrally. NAVORA must make those duties a closed, software-carried task list (STR-46), so the cooperative keeps a smaller back office than a classic employer, not the same one with an election.


### 2026-11-15 · Florence (UK shift-staffing app for care homes and the NHS)

**Source:** Florence, «FAQs» for care organisations, https://florenceapp.com/en/care-organisations/faqs/, and «How to fill shifts», https://florenceapp.com/en/care-organisations/how-to-fill-shifts/, both read 2026-11-15 through a summarising fetch (pages undated; vendor self-description, not checked by NAVORA).

**In my words:** Florence is a digital-first replacement for parts of the temporary agency in UK care homes. The home posts a shift and invites in tiers: its own staff first, then «trusted» Florence temps, then chosen agencies; Florence temps apply and the home approves the person of its choice in one click. Matching is described as rule-based and controlled by the home; there is a favourites feature to invite the same people back. Florence vets each worker (interview, training, qualifications, right to work, background) and pays workers weekly with holiday pay shown on the payslip, so money flows through Florence. The home pays only when a shift is filled («pay as you go»); no fee amount is published on these pages.

**Where NAVORA must exceed it:**
- **No toll on the shift.** Florence earns when a shift is filled, which is a per-shift intermediary model. NAVORA's fixed fee and 0 % on care revenue (FE-055, FE-078 (1)) is the structural difference, and Blueprint §2 must show it with sourced figures only (STR-35).
- **The team, not the home, decides who goes.** Florence leaves the selection of the individual to the home; NAVORA's broadcast lets the team decide (FE-039, FE-078 (2)). This is the step beyond the marketplace and must stay.
- **Continuity without a client picking people.** Florence keeps continuity through home-chosen favourites. NAVORA has no equivalent for shift orders yet (STR-39): it must reach equal or better continuity at a home through ranking, measurement and, if `lca` allows, a client-set preference for teams that served it before.
- **Coordination removed, not moved.** Florence still asks the home to post, review and approve. NAVORA's BK aims at «gedeckt» without a coordinator in the home (BK-6, H-3); the minutes from report to «gedeckt» and the actions per order (Blueprint §10, new BK metrics) are where NAVORA must beat it.
- **Verified checks as hard rules.** Florence vets workers once at entry; NAVORA checks distance, level, attributes, availability and valid evidence at offer and again at take (BK-2, BK-5a), which is the safety claim to prove in BK-g.

### 2026-11-10 · The Green House Project (US small-house nursing homes with self-managed teams)

**Source:** B. J. Bowers and K. Nolet, "Developing the Green House Nursing Care Team: Variations on Development and Implementation", *The Gerontologist* 54 (Suppl 1), S53-S64, 2014, doi:10.1093/geront/gnt109, full text at https://pmc.ncbi.nlm.nih.gov/articles/PMC3894791/, read 2026-11-10 through a summarising fetch; findings as reported by the authors, qualitative, not verified. Earlier quantitative studies are cited in that article, not read here.

**In my words:** Green House homes are small houses for about 8-12 residents, often two or three on one site next to a conventional nursing home. Direct-care workers (*Shahbazim*) form self-managed teams and do care, meals, housekeeping, activities and their own scheduling. Nurses cover two or three houses (more at night) and focus on clinical care and coaching; a "Guide" oversees the non-clinical work of a site. The study (interviews with 11 Guides, visits to 8 sites, 37 nurses, 68 Shahbazim) found four ways the nurse role was cut: *traditional* (nurses direct the work; high nurse load, staff feel micromanaged), *parallel* (separate tasks, frequent contact; good work life on both sides), *integrated* (overlapping roles, nurses teach clinical skills; highest collaboration and satisfaction, nurse load rises) and *visitor* (nurses barely involved, "often the last ones to know"; the authors raise resident-safety concerns). Nurses in early homes resisted losing supervision. The authors conclude that outcomes depend on how the nurse role is implemented and ask for clearer guidance. Cited earlier work reports more time on direct care and engagement in Green House homes and higher quality of life, with mixed clinical findings.

**Where NAVORA must exceed it:**
- **Write the nurse role down instead of letting it vary.** The study's main problem is that the role drifted per site. NAVORA's five levels (R1 team planning; R2 authority per activity; R3 the legally required function) are that guidance in software: the R3 function adopts rules, grants delegations and is the escalation point, and never plans (STR-28 clause (i)). That is the parallel/integrated cut, made the default.
- **Make "the last to know" impossible.** The visitor model's risk is information that does not reach the responsible nurse. NAVORA's safety signals and escalation (B5) and the handover record (HAND1) must reach the R3 function deterministically without making it a dispatcher.
- **No Guide layer.** Green House keeps a site Guide for non-clinical oversight. NAVORA's ward acceptance is "a 24-hour day of a ward without a rota planner" (B9); the remaining coordination should be rules and team decisions, not a new supervisory role.
- **Measure what Green House could not.** The study measured no clinical outcomes and no direct-care time. NAVORA computes direct-care share and continuity per team from events (B10) and must show them for the simulated ward in Phase A and the real ward in Phase B.
- **Ownership stays with the operator in Green House.** Whether NAVORA's nursing-home destination goes further (an external team-owned provider, KON-1) is O-5.

### 2026-11-03 · Spitex Zürich Limmat, Buurtzorg-inspired pilot (2018)

**Source:** M. Radtke, interview with Christina Brunnschweiler, CEO Spitex Zürich Limmat, "We stumbled across Buurtzorg", 6 August 2018, PDF on buurtzorg.com (https://www.buurtzorg.com/wp-content/uploads/2018/08/Spitex-We-stumbled-across-Buurtzorg.pdf), read 2026-11-03 through a summarising fetch; statements as reported, not verified. What became of the pilot after 2018: UNKNOWN (not found in this run's search).

**In my words:** a large Swiss Spitex organisation (about 1,000 staff, 6,724 clients in 2017) ran a pilot in Zürich-Schwamendingen with self-organised teams. Interest was so high that seven teams formed instead of two. Teams took over holiday and duty planning, recruited with HR support, and in two teams planned their own visits. Two management levels (centre and team management) were removed. Central services kept IT, HR, quality, specialist care (for example palliative) and the relations with insurers, the city and suppliers. Teams had to use the company's IT system and enter data by a binding deadline set by payroll and billing. Early signals were fewer sick days and lower recruitment costs; the CEO stressed that the aim was satisfied clients and staff, not cost cutting.

**Where NAVORA must exceed it:**
- **Visit planning in every team, not two.** NAVORA's team-owned day plan (PLAN3, PLANNED) must make visit planning the default for every team, with continuity weighted in.
- **No data-entry deadline set by the back office.** Documentation should be captured once at the point of care and turned into payroll and billing preparation automatically (WORK1, J5; AI stages per D-35), so the deadline disappears instead of being enforced.
- **Central functions as software and network services, not a centre.** Quality, cover and insurer communication should be rules and shared services a team uses (STR-13, COVER1, QG1), so removing management levels does not leave a central office in their place.
- **Ownership.** The Zürich pilot stayed inside one employer. NAVORA's destination is the team-owned provider (D-12 C), which is why D-38's terms matter before any partner LOI, Basel included.
- **Basel lesson:** an incumbent can adopt self-organisation inside its hierarchy. A Basel partner that does so is a good design partner (B), but only D-38's sunset terms keep it from becoming the destination.

### 2026-10-27 · Buurtzorg Nederland, *Kwaliteitsbeeld 2025*

**Source:** Buurtzorg Nederland, *Kwaliteitsbeeld Buurtzorg Nederland 2025* (PDF, https://www.buurtzorgnederland.com/assets/Bestanden/d1741ff61f/2025-Kwaliteitsbeeld-Buurtzorg-Nederland-1.pdf), read 2026-10-27 through a summarising fetch; figures as reported by Buurtzorg, not verified.

**In my words:** Buurtzorg runs district nursing through small, fixed, self-steering teams that plan and coordinate their own work. Teams are mixed by qualification level. Regional coaches support a team when it asks. The report gives **overhead of 6.7 % of total costs**, against **16.9 %** at comparable organisations in its benchmark. It reports more than **72,000 clients in 2025**, about 2,000 more than in 2024 at about the same capacity, because care input per client fell. Client satisfaction averages **9.2**. Client NPS is **83.8 %** (sector 54.8 %) and employee NPS **66 %** (sector 4 %). Care planning uses the **Omaha System**, a classification, together with *Positieve Gezondheid*. Buurtzorg names its own open problems: continuity of care (less external hiring, more permanent contracts), agreements with family carers, multidisciplinary work in the neighbourhood, and learning from incident reports. A neighbourhood "ecosystem" project started in 20 municipalities in 2025.

**Where NAVORA must exceed it:**
- **No coach layer.** Buurtzorg keeps regional coaches and a central back office. NAVORA's model replaces both with the care graph, deterministic rules (OPS1, SIG1, COVER1, ABS1) and team consent (ADM2). NAVORA must show it reaches **at or below 6.7 % overhead without a coach layer**. That needs a measure of overhead at provider level, which the pilot does not have yet (UNKNOWN; BM-6).
- **Continuity measured, not only promised.** Buurtzorg names continuity as a problem. NAVORA has a primary nurse (J6, IMPLEMENTED) and proposes a continuity-weighted day plan (PLAN3, PLANNED). It must report continuity per team from events (AN2), never per person.
- **Direct care share from events.** The report gives overhead and satisfaction. NAVORA's North Star is direct care share, computed from events (AN1, IMPLEMENTED on synthetic data), with the 60 % Buurtzorg reference already in `CARE_OPERATING_MODEL.md` and a 75 % hypothesis.
- **Assessment instrument.** Buurtzorg plans with Omaha. NAVORA's direction is interRAI HC (D-37, OPEN), integrated through the provider's licensed tool (D-37 option B), for reassessment, continuity and governance. NAVORA must turn the assessment into reassessment prompts and continuity (ASM1, PLANNED) without computing scales before the clinical module and the licence allow it.
- **Ownership.** Buurtzorg's teams are employees of one foundation. NAVORA's destination is **team-owned providers** (D-12 C). That is a step beyond Buurtzorg and is only credible once STR-15's transfer terms exist.

## 8 Home care designed from scratch (future-state model, `csa` 2026-10-28)

Owner instruction 2026-10-28 (§1). This is the reference `csa` judges packages, briefs and roadmap changes against. It is a strategic model, not a rule: no clinical, legal or tariff rule follows from it, and every regulated role it names stays (Clinical Owner, Leitung Pflege, licence holder). Status of every element: PLANNED or hypothesis unless marked.

### 8.1 If we designed home care today

1. **The unit is a neighbourhood team that owns its provider.** About 8-12 nurses of mixed qualification serve a few contiguous municipalities. The team is the licensed, admitted provider, legally and economically. It holds the licence-bound roles (Leitung Pflege and deputy) inside itself. Nobody above it plans, admits or disposes.
2. **Coordination is a property of the shared record, not a job.** Intake, planning, cover, handover, absence, quality signals and billing facts are states and events in one care graph. A role that exists only to move information between people (dispatcher, scheduler, intake coordinator, billing clerk) does not exist.
3. **One clinical language.** A standardised assessment (interRAI HC is the owner's direction, D-37) is the source of the care plan, the reassessment cycle, continuity and the billing basis. Nothing is typed twice.
4. **Machines propose, people decide.** Rules do rule-shaped work. AI drafts from unstructured input. A named person confirms every entry. Safety signals stay deterministic (D-35 path; never-list unchanged).
5. **Shared services without a headquarters.** What a small provider cannot carry alone is bought as a contracted service shared by many team-owned providers: a regulated back office (tariff contracts, invoicing submission, quality reporting), night and weekend on-call, training places, and the Clinical Owner's rule catalogue. Each provider adopts rules and buys services; none takes instructions (`aia` AUT-12, hypothesis P-24; `lca`: licence-bound roles stay per provider).
6. **Starting a provider is a product.** A team founds its provider from a ready kit: legal-form templates, a licence file, insurance, a tariff-contract route, its training-place arrangement and its NAVORA set-up. An incumbent's licence is not needed as a bridge.
7. **Income follows care.** The team keeps the provider margin. NAVORA's fee is volume-neutral (D-14). Surplus rules reward care delivered with quality held, never hours or categories.

### 8.2 Compared with current practice and with NAVORA today

| Element | Current practice (typical Spitex organisation; general description, not a sourced survey) | NAVORA today | Verdict |
|---|---|---|---|
| Who plans and assigns | Einsatzplanung or dispatcher above the teams | team plans from the care plan (PLAN2), proposal + team confirmation (PLAN3, PLANNED) | **eliminate** the scheduling role (in progress) |
| Who admits colleagues | management or HR | team consent (ADM2, PLANNED); account creation still manual (D-26 default) | **redesign**, then automate the account step (D-26) |
| Handover | team meeting, phone | record shows "since you were last here" (HAND1, IMPLEMENTED) | **eliminate** the meeting (done) |
| Working time | timesheet | proposed from visits, confirmed (WORK1, IMPLEMENTED) | **automate** (done) |
| Assessment | separate tool; re-typed into the plan | instrument-neutral record (ASM1, PLANNED) | **redesign**: one clinical language (D-37) |
| Documentation | free text after the visit | structured lifecycle; report text by hand | **automate** in stages (stage 2 dictation, stage 3 module) |
| Billing preparation | back office checks minutes and orders | billable facts derived from signed visits (J5, IMPLEMENTED) | **automate**; invoice draft later (BILL2) |
| Who holds the licence | the organisation; teams are employees | partner holds it during the pilot (D-12 B) | **replace**: team-owned providers (D-12 C, D-38) |
| How a provider starts | founding project, years | not defined beyond D-38 | **replace** with a provider kit (STR-19) |
| Shared functions | headquarters | none; hypothesis P-24 | **redesign** as contracted shared services |

### 8.3 What follows for current decisions

- **The partner route should be needed once, not per team.** From scratch, nobody would incubate each new team inside an incumbent. D-12 B is a bridge for the first team because no provider kit and no shared regulated service exist yet. Every term in D-38 that the first team works out (licence file, Leistungsauftrag, tariff route, training places, financing) should be written so that the **second team can found its provider directly**. This is STR-19.
- **Judge each package by the end state it leaves behind.** A term that is safe but only works inside the partner (for example a per-person authorisation kept by the partner, STR-3) is a cost the second team pays again.
- **Shared services are the scale path, not a central management.** P-24 needs the adviser's answer (one Leitung Pflege for several providers: UNKNOWN; `lca`). Until then each provider carries its own licence-bound roles.

## 9 Execution tracking (owner, 2026-11-06)

**Owner instruction, 2026-11-06 (in a `csa` session):** a strategic recommendation is complete only when it has an owner, acceptance criteria, an entry in the roadmap or architecture, and measurable progress. `csa` tracks every recommendation until then and re-escalates what has not moved.

**How `csa` applies it (owner choice, same session: "track and escalate", not "write to the roadmap"):** `csa` stays advisory. The PO keeps the only queue and roadmap authority, so priorities are still set in one place. `csa`:
1. ends every review cycle with six parts: strategic findings, strategic risks, required actions, assigned owners, success criteria, review date;
2. for every strategic risk, market shift, business-model threat, competitor threat or transformational opportunity, asks whether `po`, `eng`, `cra`, `lca` or the founder must act, and gives each action an owner, priority, rationale, expected outcome and target date;
3. lists only actions that create measurable progress, grouped as actions for the Product Owner, Engineering, Clinical, Legal and Founder;
4. keeps one execution tracker in `STRATEGIC_ALIGNMENT_REVIEW.md` (newest section) and checks, every cycle, from the repository: was action taken, was the recommendation adopted, did the roadmap change, was the architecture updated, was the risk mitigated;
5. re-escalates an item that has not moved by its target date: once to `po` on the item's issue; a second time as a proposed owner-agenda line through `po` (never to the owner directly);
6. never assigns work to `eng`, `cra` or `lca` directly: actions for them are proposals that `po` accepts into a brief, a package input request or the queue.

Healthcare hierarchy, administration, coordination, planning, documentation, quality management and assessment workflows stay under the challenge duty; each challenge ends in an execution path, not only a finding.

## 10 Brand (owner, 2026-11-03 to 2026-11-06)

**Update `csa` 2026-12-12 23:44 CET: superseded in part by FE-155 (2026-12-09).** The product and platform name is now «Yunelora»; «Decision in force: KEEP NAVORA FOR NOW» below no longer applies to the visible name (FE-155 replaces the project-memory entry of 2026-11-03 for the visible name). Technical identifiers stay (FE-155 (4)). What carries over: the four Phase 2 checks of 2026-11-06 were written for NAVORA; for «Yunelora» they are **not done** (FE-155 (4): trademark and domain availability not confirmed). Known facts: `yunelora.ch` bought by the founder (FE-157); `app.yunelora.ch` CNAME set (FE-161). Trademark status, conflicting filings, a `.com` variant and confusion: UNKNOWN. `csa` proposal (STR-63): run the four checks for «Yunelora» before the domain shows anything public or before M5 (2027-01-15), whichever comes first; GEHEIM-1 dated to the same moment. No legal clearance by `csa`.

**Decision in force: KEEP NAVORA FOR NOW.** NAVORA remains the project name, the repository name and the working product name. No rebranding activity is approved. No Engineering, Product, UX/UI, Clinical or Legal work may be delayed by branding discussions. (Owner, 2026-11-06.)

**Phase 2 brand validation (approved by the owner 2026-11-06):** decides whether a customer-facing rebrand is needed before the pilot launch. Four checks, all of which must pass for NAVORA to stay customer-facing: (1) trademark clearance in CH, the EU and HR, classes 9, 42, 44; (2) no conflicting filing by Navora AI LLC, or a coexistence agreement; (3) navora.ch and one usable .com variant obtainable; (4) a 13-person confusion test with at most 2 confusions. The working document is the owner's Claude Doc *NAVORA Brand Assessment* (tabs: assessment, shortlist, Phase 2 validation); it holds the sources.

**Facts found 2026-11-03 (desk research, not clearance):** navora.com, navora.ai, navora-ai.com in use by others; navora.hr (a Croatian consultancy named Navora) and navora.at (a clothing shop branded NAVORA) in use; navora.de, navora.care, navora.health registered (content unknown); navora.eu and navora.app offered for sale; navora.ch UNKNOWN. Eleven uses of "Navora" on record; the strongest confusion risk is Navora AI LLC (US; AI for regulated sectors including healthcare; Swiss partner in Geneva). Trademark registers were not reachable; trademark status UNKNOWN.

**Timing (`csa` STR-26):** the public website (M5, 2027-01-15) is the first public use of the name and needs a domain decision by the owner in M3 (2026-12-11). Phase 2 should therefore conclude by M3, not only by the pilot launch.

