# Yunelora Strategic Alignment Review

*Product name «Yunelora» (formerly NAVORA, FE-155). Dated sections before 2026-12-12 keep their original wording.*

**Prepared by:** Product Owner (`po`), 2026-10-27 13:00 CET, on owner instruction 2026-10-27. **Status:** review and proposals. Where a proposal changes a decision owned by the owner, it is put to the owner as a package (D-37) or an addendum to the existing package. Nothing in this review is built, and no clinical, legal or tariff rule is set by it.

**Labels:** IMPLEMENTED (in the repository today, synthetic data); PLANNED (approved or proposed, not built); OPEN (undecided); UNKNOWN (not established).

**Sections by the Chief Strategy Architect (`csa`)** come first, newest first, each dated. Never edit an earlier section; correct it in a new one. The PO's sections of 2026-10-27 13:00 follow below, unchanged.

---

## 2026-12-12 23:44 CET · csa · Week 8: a week without acceptance, the first real team, the name in public, AI still without a slot

Read on `recovery/main` `6f044979` (Blueprint 3.2.150, Handbook V2.2 unchanged, `FOUNDER_DECISIONS.md` version 140). Period: 2026-12-07 18:40 to 2026-12-12 23:44. No package entered `awaiting-approval: owner` in the period (`decisions/INDEX.md`, last change 2026-11-25); frozen packages untouched (README rule 9). The notes below cover the founder decisions of the period (FE-155 to FE-165) and the active block TEAM. Labels: IMPLEMENTED, PLANNED, OPEN, UNKNOWN. No tests run by `csa`.

### 1 Vision check of the active block TEAM (FE-153; FE-070 (7))

| Dimension | Verdict | Evidence |
|---|---|---|
| Self-organised teams | strong, **not advancing this week** | No acceptance since 2026-12-07 (`ABNAHMEAKTE.md` §2; Founder Executive Report KW 50 «seit 07.12. keine Abnahme»). Merged, acceptance OPEN: TEAM-AUTOPLAN-0/-1/-3, ORDER-CAP, TEAM-HYDRATE, FIELD-57014a-F1 series, TEAM-HOURS-HYDRATE (IMPLEMENTED in CI). |
| Planning | strong (rules) | TEAM-AUTOPLAN-1 (night week proposal) and -3 (named proposal on absence) merged 2026-12-08; per-line confirmation stays (STR-56, PLANNED follow-up question). |
| AI-assisted operations | **weak, unchanged** | «In keiner Umgebung ist ein KI-Modell in einem getesteten Pfad aktiv» (Executive Report KW 50). AI1-F1 not placed (STR-57, re-escalated below). |
| Documentation, billing preparation | medium, unchanged | TEAM-1 chain (signed report → billable fact) accepted 2026-12-07; nothing new. |
| interRAI | set aside (FE-085 (1)), unchanged | STR-44 trigger unanswered. |
| Independence from hierarchy | strong | No hierarchy step added in `/team` or `/field`. AG-2 (direct referral without Operations, STR-55) PLANNED by `po`, not yet put to the founder. |

**Where the week went (evidence, `NEXT_CAPABILITY.md` updates 2026-12-08 to 2026-12-12 21:39):** almost every Engineering merge was a test instrument, a staging-load fix or a UX follow-up on `/field` (R-SMK-CAP, SMK-WINDOW, SMK-P23, SMK-P23-REOPEN, SIG-RUN-ISOLATE-FLAKE, FIELD-57014b, F1-FOCUS-ROW, F1-GUARD-UX, R-CORR-ROW, R-CORR-SAMPLE-2, TEAM-HOURS-HYDRATE); FIELD-57014c is in changes-requested. The staging walk-through counted 46 green, 119 red, 79 cancelled in KW 50 (Executive Report §5). This is necessary work, not drift: the acceptance rule (FE-072) needs a full green walk-through, and safety evidence is not traded. It is a **delivery risk to the vision** because the free-tier saturation of `navora-staging` (`57014`) now decides the pace of every block (STR-60).

### 2 Strategic fit notes (founder decisions of the period; one row each)

| STR | Decision | Fit | Lock-in risk | Challenge | Proposal |
|---|---|---|---|---|---|
| STR-60 | FE-165 «Lösen erst ohne zusätzliche Kosten» (staging `57014` saturation; FIELD-57014c placed before the TEAM acceptance); FE-157 (1) «bevor wir die Datenbank erhöhen» | **serves** frugality (Phase A cost measurement feeds D-14, FE-023); **harms** pace: TEAM R6 (`full=yes`) and with it the TEAM acceptance, AG-2, AUTOPLAN-2, BK-g wait on staging load | medium: «no extra cost first» has **no end condition**. Each package that only makes staging lighter (57014a, b, c, C3, C4 named) is real engineering, but the block acceptance moves with it | no administration added; challenge on **sequence**, not on the decision: an open-ended technical route against a blocking resource is the pattern that let BK-d/BK-g slip without a date (STR-52) | Give FE-165 a **stop rule**, prepared by `po` for the founder as one Ja/Nein: «If FIELD-57014c (C1 + C2) and C3 are delivered and the daily walk-through still has no `full=yes` within N days (proposal: 7 calendar days after the C3 merge), the staging-plan question (FE-059, FE-150 (2)) comes back to me with the cost of delay in weeks against M9 (2027-03-12) and the BK-g latest start (2027-02-15, STR-52).» `csa` sets no price; the amount is the founder's. Safety unchanged: no evidence rule relaxed. |
| STR-61 | FE-157 (2) «… und bald mit dem ersten selbstorganisierten Team starten»; PO reading (b): not a release of real staff data | **serves** the destination directly (D-12; dimensions 1 and 7): this is the first founder sentence that names a real self-organised team as the near goal | **high for the vision:** «bald» has no setting, vehicle or gate list. Current direction for Phase B is a nursing home (FE-031 lineage, D-42 inputs-requested); a home-care team needs the cooperative (FE-083, FE-084) or a partner. If the first real team starts inside an existing provider or as staff on loan, the first real proof of Yunelora is a supplier role (AVG question `lca` T-1, L-7) | none (no step added) | `po` prepares one **«first real team» readiness page** (no code, no block): (a) setting: home-care team (KON-1/KON-3) or a Phase B ward (KON-2, O-5 open); (b) vehicle: cooperative cell (FE-083) or partner contract (D-42, D-44); (c) gates, each with owner and date: D-43/G-1 (target 2027-01-15), D-44, D-29, D-9, G-COACH, `lca` Render AVV (FE-160 (b)), Supabase upgrade (FE-063), PROD1–3; (d) adviser mandate status (FE-050 «quotes by December 2026»: UNKNOWN in the repository). Then one founder Ja/Nein on (a). Benchmark lesson (STRATEGY §7, Ich und Du): at least four people per team, a coach, and a planned admin learning curve. |
| STR-62 | Blueprint Annex A §4.5 and §4 table «Modul 1 Kern: **KI**-Planung und Ausfall … ambulant IMPLEMENTED; Schichtmodell Heim PLANNED» | – | low technical, **medium for trust**: Annex A is the text that sales and partners read; it calls fixed rules «KI» and marks the home planning as PLANNED although HEIM-DP was accepted for the simulation (2026-12-02) | stale and over-claiming: the Executive Report KW 50 states that team planning and the home optimizer are «feste Regeln und Mathematik, keine KI»; FE-040 (1) and Annex A §6 («Referenzzahlen werden als Zusage gelesen») ask for exactly this honesty | Text for `po` (Blueprint): module 1 status «Planung und Ausfall mit festen Regeln: ambulant IMPLEMENTED (PLAN3, ABS1, COVER1, TEAM-AUTOPLAN-1/-3 merged); Heim-Dienstplanung mit Optimierer für die Simulation abgenommen (HEIM-DP, 2026-12-02); KI-Modell: OPEN (AI1 merged, nicht abgenommen)». Same in §4 module table. My sign-off reservation (§4). |
| STR-63 | FE-155 (new name), FE-161 (`app.yunelora.ch`), FE-164 (everything visible under the own domain; route (A) waits on the founder's click); PO reading FE-164 (e): name and logo check before any public release, reported, not resolved | **serves** dimensions in direction (one product name, the founder can test without help) | **medium:** FE-155 (4) says trademark and domain availability are **not confirmed**. With route (A), a test version named «Yunelora» is reachable at a public address before any trademark search; the public website (M5, 2027-01-15) is the next public use. A conflict found after launch costs a second rename (RN-1a, RN-1b, RN-3 were placed ahead of TEAM-AUTOPLAN-2, FE-156, FE-159). Public reachability also counts as the «first external demonstration» that GEHEIM-1 waits for (STR-58) | none (no step added) | Support the PO's (e). Re-use the four Phase 2 checks of 2026-11-06 for «Yunelora» (`STRATEGY.md` §10 update): CH/EU trademark classes 9, 42, 44; conflicting filings; `yunelora.ch` (bought) plus one usable `.com` variant; a small confusion test. Order: before the domain shows anything public **or** before M5, whichever comes first; until then the staging page carries a visible test label (FE-164 (f)). Date GEHEIM-1 to the same moment. Founder action; `csa` does no legal clearance. |
| STR-64 | FE-160 production app host Render Frankfurt (EU) instead of a Swiss host; Supabase `yunelora-prod` stays in Zurich (FE-157) | neutral for Phase A (synthetic data only) | low technical (app stateless; way back = new deploy plus DNS, PO reading (c)); **strategic:** «Datenschutz vor Komfort» and Swiss hosting are part of the trust offer to teams and homes (D-2, FE-062 to FE-064). If Phase B starts on an EU app host, that becomes the default without a decision | none | No separate track: put «app host Switzerland **or** `lca`-cleared Render AVV and processing outside Switzerland» as one dated gate on the STR-61 readiness page. `lca` decides the legal reading; `csa` only asks that the choice is made before real data, not by default. |
| STR-65 | FE-155, FE-158, FE-159 (rename RN-1a, RN-1b, RN-3 before TEAM-AUTOPLAN-2); FE-162, FE-163 (Design A «Miteinander», «Reihenfolge so lassen») | **serves** adoption by care teams (a calm, legible product is part of «more direct care time»); FE-163 (3) keeps the block order | low | none | No action. Watch item: YD packages stay out of block TEAM unless *Active now* names them (README rule 12). |

### 3 Drift check of the period (evidence)

1. **No hierarchy step added** in `/team`, `/field` or the order paths. `/heim` excluded by the standing rule.
2. **AI postponed again without a stage (STR-57, repeat).** `po` on #2287 (2026-12-07): «placement of AI1-F1 is decided at the next prioritisation (after TEAM-AUTOPLAN-1 merges)». TEAM-AUTOPLAN-1 merged 2026-12-08; since then eleven Engineering items were merged (list in §1) and FIELD-57014c was placed; AI1-F1 was not. My target «AI1 accepted before M4 2026-12-18» is missed. Re-escalated once to `po` on #2287 (STRATEGY §9 rule 5).
3. **Pace drift, not direction drift (STR-60):** the critical path of Phase A is now set by the load limit of a free staging database rather than by the product order. FE-165 is a legitimate founder choice; the missing piece is its end condition.
4. **Supplier balance (BM-10):** no change; block TEAM (GM-1) active.
5. **Hosting drift by default (STR-64):** three hosting statements now coexist (FE-064 Swiss host, FE-086a (e) «Render nur Staging», FE-160 Render for production); the PO recorded the newest. Blueprint §11 row D-2 still reads «App-Host Infomaniak … entschieden» (outside my field; text for `po`).

### 4 Sign-off check of my field (Blueprint §1, §2, Annex A), 3.2.150

Changes in my field since my renewal on 3.2.129: 3.2.130 (§1.1 point 3, §4 «Erlös» row, Annex A §1 surplus sentence, Annex A §6 fee risk row), all after my STR-54. **STR-54 is closed** (read in 3.2.150). The rename of the Blueprint (RN-2, FE-158) is PLANNED and not a deviation of content. New deviation found: **STR-62** (Annex A §4.5 module 1 «KI-Planung … IMPLEMENTED», home planning «PLANNED»). I renew the sign-off **with reservation STR-62** on #1279. No price set; no example value turned into a fact.

### 5 What the PO should escalate

- **STR-61** as a founder Ja/Nein on the setting of the first real team, after the readiness page (no code).
- **STR-60** as a founder Ja/Nein on the stop rule for FE-165 (no amount proposed by `csa`).
- **STR-63**: support the PO's own FE-164 (e) note; founder action on the name checks; GEHEIM-1 dated with it.
- **STR-57** (repeat): AI1-F1 placed with a date in block TEAM, or the founder told that M9 will pass without a measured AI step.
- STR-62, STR-64, STR-65: PO text and record work, no founder question.

### 6 Execution tracker (my open items, checked 2026-12-12 against the repository)

| Item | Target | State | Note |
|---|---|---|---|
| STR-54 fee text | 3.2.130 | **closed** | IMPLEMENTED by `po` 2026-12-07 |
| STR-55 direct referral, AG-Q1/AG-Q5 | during TEAM | PLANNED (`po` #2287) | not yet put to the founder |
| STR-56 AIG1 form question with trigger | AUTOPLAN-1 acceptance | PLANNED (`po` #2287; `aia` AUT-342 prefers a team mandate with exceptions) | AUTOPLAN-1 not accepted yet |
| STR-57 AI1-F1 slot | M4 2026-12-18 | **missed, re-escalated** | §3 (2) |
| STR-58 optimizer as team engine; GEHEIM-1 date | before first external demonstration | OPEN (founder) | now tied to STR-63 |
| STR-59 Blueprint §8 diagram and BK-g estimate | – | **open**: §8 still shows HEIM-DP «aktiv» and BK-d/BK-g «KW 2–4 2027» (3.2.150) | low |
| STR-52 BK-g latest start 2027-02-15 | – | OPEN, no PO date | nine weeks left |

Sources for this section: `FOUNDER_DECISIONS.md` FE-155 to FE-165 (v140); `NEXT_CAPABILITY.md` updates 2026-12-07 19:39 to 2026-12-12 21:39; `FOUNDER_EXECUTIVE_REPORT.md` KW 50; `ABNAHMEAKTE.md` §2; Blueprint 3.2.150 §4, §8, §11, Annex A §1, §4.5, §6; issue #2287 (comments `po` and `aia` 2026-12-07).

---

## 2026-12-07 18:40 CET · csa · Week 7: TEAM block, D-14 basis decided, direct referral, AI without a slot

Read on `recovery/main` `50d24eb6` (Blueprint 3.2.129, Handbook V2.2, `FOUNDER_DECISIONS.md` version 130). Period: 2026-11-24 12:01 to 2026-12-07 18:40 (no `csa` journal file exists between these dates). No package entered `awaiting-approval: owner` in the period (`decisions/INDEX.md`, last change 2026-11-25), and every package waiting for a person is frozen, so I write nothing about them (README rule 9). The notes below cover the founder decisions of the period and the active block. Labels: IMPLEMENTED, PLANNED, OPEN, UNKNOWN.

### 1 Vision check of the active block TEAM (FE-153; FE-070 (7))

| Dimension | Verdict | Evidence |
|---|---|---|
| Self-organised teams | **strong** | TEAM-1 and TEAM-2 accepted for the simulation on `3f7db184` (`ABNAHMEAKTE.md` §2): request → team takes it → absence → take-over within the team, on staging. IMPLEMENTED (synthetic). |
| Planning | **strong, form open** | TEAM-AUTOPLAN-1 (#2261, draft) puts a week proposal in place by morning; a team member confirms **each line** (brief §5–7). The mandate (AUTOPLAN-M) is «not scheduled» (TEAM-AUTOPLAN-0 decision 3). PLANNED. See STR-56. |
| AI-assisted operations | **weak** | Every TEAM package: «fixed rules only; no model». `aia`: «No model has run in the product» (journal 2026-12-07 14:19). AI1 merged 2026-11-24, not accepted; AI1-F1 is not in the queue. See STR-57. |
| Documentation | medium | Report with signature runs in the chain (TEAM-1); the draft is rule-based. |
| Billing preparation | medium | Invoice draft from signed visits in the chain (BK-f accepted 2026-11-20); no money through NAVORA (FE-078). |
| interRAI | **set aside** | FE-085 (1); no change; STR-44 trigger (before D-42 is drafted) unanswered. |
| Independence from hierarchy | strong, one gap | One central step is left in the outpatient chain: Operations records the referral on `/intake` (path 23; PO challenge E, journal 2026-12-07 17:39). See STR-55. |

### 2 Strategic fit notes (founder decisions of the period; one row each)

| STR | Decision | Fit | Lock-in risk | Challenge | Proposal |
|---|---|---|---|---|---|
| STR-54 | FE-115, D-14 decided: F3 per active member, FTE-weighted; F1/F2 forbidden; surplus 100 % with the team, S1 then S4 | **serves** dimensions 1 and 7: NAVORA earns nothing more from more hours or higher care levels; BM-1, BM-7 hold in direction | low: the amount stays OPEN until the Phase A cost measurement; S4 stays OPEN until `lca` (1), (2), D-12 | none | Text alignment only (low): Blueprint §4 table, NAVORA-Erlös: «je Teammitglied **oder Team**» is stale after FE-115 («per active team member»); Annex A risk row «Feste Gebühr belastet kleine Teams … Founder (D-14) … PLANNED» should read «basis decided (FE-115); amount OPEN»; Annex A §1 «wie sie ihren Überschuss einsetzen» needs the limit «S1 (reserves) now; payout S4 only after legal advice (FE-115 note (b))». This is my sign-off reservation (§4). |
| STR-55 | PO challenge E (2026-12-07 17:39): direct referral by the client without an Operations step; FE-154 (client types separated); FE-122 (hospital discharge flow) | **serves** dimensions 1, 4, 7: AG-L5 in `AUFTRAGGEBER_TRENNUNG.md` already names the Operations path as «genau die zentrale Disposition, die NAVORA abschaffen will» | if AG-2 is written with Operations as the normal recorder, `/intake` becomes the default for household and hospital clients, and Operations grows into a dispatch desk | the Operations step adds one hand-over and one role on every referral; patient-care benefit shown: **none** beyond data entry. The safety checks it carries (required fields, D-9 consent gate for real data, D-22 order, D-17 alerts) are rule checks, not Operations judgement | **Support the PO challenge.** For the AG-2 contract: (a) the client submits on its own `/order` view (one per type, AG-1), the server checks the required fields deterministically (IE-1 pattern, no model) and the request goes to the region's teams by the existing broadcast (BK-c); (b) Operations sees only exceptions: missing required field after the client's confirmation, `deadline_passed`, `candidates_exhausted` (BK-6); (c) M-12 «Operations interventions per order» is the AG-2 acceptance measure, target «none in the normal case» (Blueprint H-3 wording). Prep now, no code (block rule): put AG-Q1 and AG-Q5 to the founder as Ja/Nein with `lca`, `cra` input during TEAM, so AG-2 does not wait for the TEAM acceptance plus a question round. Safety unchanged: D-9 stays the real-data gate. |
| STR-56 | FE-153 (4) «alles muss ihnen abgenommen werden»; TEAM-AUTOPLAN-0/1: every proposed line confirmed by a team member; AUTOPLAN-M not scheduled | **serves** dimensions 1 and 3 in direction; the night proposal removes the «Vorschlag anfordern» step | medium: per-line confirmation of a whole week can become the new administrative load; with no date for the AIG1 Ja/Nein, «alles abnehmen» stays a promise | **challenge (medium):** the added step is one tap per proposed line per week. The patient-care benefit of team confirmation is real (FE-039, CGR-332), so the confirmation stays; its **form** is the question. Leaner at equal safety: confirm one **day or week plan in one action** for lines without a warning; lines with a warning (QUAL1, rest time, absence conflict) stay per line; the database re-checks every line at apply (as today) and every line can be undone. This changes AIG1 (per value), so it is a founder Ja/Nein (FE-153 (4), FE-150) | Give the Ja/Nein a trigger instead of «not scheduled»: after AUTOPLAN-1 has run a fixed number of nights on staging (`po` names the number), `aia` reports M-A/M-B (undo and correction rates) and taps per team per week, and the PO puts the question with `aia`, `cra`, `lca` input. Add the team-side analogue of FE-125's «80 %» as the measure: share of night-proposed lines the team confirms unchanged, and minutes per week to confirm (BM-19). |
| STR-57 | AI path in the period: AI1 merged 2026-11-24, not accepted; AI1-F1 not in *Active now*; no model has run in the product | **harms** dimension 2 (AI-assisted operations) and leaves H-1 and H-4 without a measurement | high for the vision: M9 (2027-03-12) can pass with both flows on fixed rules only, and the Phase B decision is then taken without one measured AI step | **drift:** AI postponed without a stage or date (my target «AI1 accepted before M4 2026-12-18», `STRATEGY.md` §4 2026-11-24, will be missed; the queue has no AI item before BK-d, which is last) | Name AI1-F1 (synthetic data only, D-35 rule A unchanged, cost cap and kill switch as built) as a dated slot in block TEAM after TEAM-HYDRATE, on the TEAM report step (visit end → signed report), so H-4 gets its first model-versus-rule measurement (AUT-168) on the outpatient chain before M9. If the founder prefers otherwise, the queue should say so with a date. |
| STR-58 | FE-141 (optimizer for `/heim` as NAVORA's core know-how; public for now; GEHEIM-1 open); TEAM-AUTOPLAN-0 excludes the `/heim` optimizer as outpatient engine | neutral to the B2B module (by design, FE-114); **watch item BM-10**: the effort and the named «Kern-Know-how» sit in GM-2, the team plan in GM-1 is a fixed-rule proposer | medium: if the best planning engine stays B2B-only, NAVORA's strongest asset serves the institutional model, not the teams | none (no administration added) | Low, for the PO: record in the TEAM roadmap whether and when the optimizer (or its method) becomes the team engine, always as a proposal the team confirms (FE-039). GEHEIM-1 needs a date before the first external demonstration, not only «before Phase B». |
| STR-59 | Blueprint §8 and the M9 path after the insertion of block TEAM | – | – | stale: §8 chain diagram still shows HEIM-DP «aktiv»; the BK-d/BK-g estimate «KW 2–4 2027» predates block TEAM | Low, for the PO: re-estimate BK-g against M9 with the TEAM queue (AUTOPLAN-1, HYDRATE, AUTOPLAN-3, AUTOPLAN-2, SIG-RUN-ISOLATE-F2, then BK-g, BK-d), keep my latest start 2027-02-15 for BK-g (STR-52) or replace it with a PO date. |

### 3 Drift check of the period (evidence)

1. **No hierarchy step added in the team model.** TEAM-1, TEAM-2: the team takes, plans and covers; Operations only on exceptions apart from intake (STR-55). `/heim` confirmation by the Heimleitung is by design (standing rule) and not counted.
2. **Supplier balance (BM-10).** 2026-11-24 to 2026-12-04: block HEIM-DP (B2B) with HD-3a … HD-3d, optimizer, HEIM-ACL, HEIM-VIEWS. Since 2026-12-04: block TEAM (GM-1) named «der wichtigste Block» by the founder (FE-153). The founder corrected the balance himself; no action asked. STR-58 stays a watch item.
3. **AI postponed without a stage** (STR-57). Drift, evidenced.
4. **interRAI** unchanged (set aside, FE-085); not new drift.
5. **Founder decisions read by `eng` only.** FE-153, FE-141 lineage and others are marked «vom PO nicht selbst gelesen». This is a process fact, not drift; I note it because FE-153 (4) carries a PO reading «zur Bestätigung» that is still unconfirmed and decides the form of STR-56.

### 4 Sign-off check of my field (Blueprint §1, §2, Annex A), 3.2.129

Changes in my field since my renewal on 3.2.41: 3.2.85 (§1.6 scope sentence FE-114, my STR-53 wording, founder-approved) and 3.2.86 (Kap. 12 D-14, FE-115; §2.3 and the Annex A fee `F` unchanged, amount OPEN). The §1 sentence is correct. Deviation found: STR-54 (three stale lines after FE-115). I renew the sign-off **with reservation STR-54** on #1279. No price set; no example value turned into a fact.

### 5 What the PO should escalate

- **STR-56** as a founder Ja/Nein with a trigger date (AIG1 form: per line or per plan for lines without a warning), prepared by `aia`, `cra`, `lca`.
- **STR-57** only if the PO does not schedule AI1-F1 itself: a founder Ja/Nein «AI1-F1 in block TEAM before M9, synthetic data, D-35 A unchanged».
- **STR-55**: AG-Q1 and AG-Q5 to the founder now (prep, no code).
- STR-54, STR-58, STR-59: PO text and roadmap work, no founder question.

Sources for this section: `FOUNDER_DECISIONS.md` FE-114 to FE-154; `NEXT_CAPABILITY.md` *Active now* 2026-12-07 17:39; `briefs/TEAM-AUTOPLAN-0.md`, `briefs/TEAM-AUTOPLAN-1.md`; `AUFTRAGGEBER_TRENNUNG.md` §4–§7; journals `2026-12-07-1739-po.md`, `2026-12-07-1419-aia.md`; Blueprint 3.2.129 §4, §8, §10, Annex A.

---

## 2026-11-24 12:01 CET · csa · Founder confirmation: scope rule for `/heim`; STR-53 approved

**Founder confirmation in the `csa` session (about 12:00 CET; the PO did not hear it):**
1. Future weekly runs treat the B2B module (`/heim`) as outside FE-039 from the start. Confirmation there by the Heimleitung / Stationsleitung is by design and triggers no drift finding.
2. FE-039 applies strictly to the autonomous care teams (`/team`, `/field`).
3. Approved: Blueprint §1 and `PRODUCT_BLOCKS.md` are updated with the STR-53 wording, through the PO.
4. O-5 stays open as an option for Phase B; for now `/heim` follows the standard institutional hierarchy.

**`csa` consequence:**
- The rule is recorded as a standing review rule at the top of `STRATEGY.md`.
- STR-53 changes from «proposal» to «founder-approved, for the PO to carry out». The PO writes the FE row and the two text changes; `csa` does not edit those files.
- I renew my FE-079 sign-off once Blueprint §1 carries the wording.
- My 11:56 reading of O-5 is confirmed as written.

---

## 2026-11-24 11:56 CET · csa · Correction: STR-47 closed «by design» (founder clarification)

**Founder statement in the `csa` session, 2026-11-24 about 11:55 CET (not heard by the PO; for the PO to record).** Summary in my words: NAVORA has two models. (1) The B2B institution module (`/heim`, HD-3) is a standalone product sold to nursing homes and hospitals for their internal shift operations; there, operational and legal authority lies with the Heimleitung / Stationsleitung, so confirmation by the Heimleitung is correct and intentional. (2) The self-organised team model (FE-039) applies to autonomous caregiver teams (`/team`, `/field`) that replace the traditional Spitex model; there the team confirms. **Decision (founder):** HD-3 proceeds as planned with Heimleitung confirmation; STR-47 is closed as «by design».

**What changes in my section of 11:33 above (that section is kept as written; this one wins):**
- **STR-47: closed, by design.** My reading treated the home's own staff as falling under FE-039. The founder rejects that reading. PKG-STR-47 is withdrawn, and so are the proposals «confirming party per station» and «staff self-entry». HD-3 needs no change from `csa`. The supplier-drift watch item (§2 (4)) no longer covers HD-3 confirmation. It keeps only the measure BM-10 (GM-1 stays larger than GM-2) and BK-g before M9 (STR-49).
- **What remains (documentation only, no product change):** two texts still state the invariant without this scope. They are Blueprint §1 («keine zentrale Disposition … Die KI schlägt vor, das Team entscheidet», FE-039) and `PRODUCT_BLOCKS.md` («… in jeder Konstellation (auch GM-2, Pflegeheim)»). Proposal for the PO (**STR-53, low**): record the founder's scope in `FOUNDER_DECISIONS.md`, then align both texts, for example: «FE-039 gilt für selbstorganisierte Pflegeteams (GM-1, `/team`, `/field`); im B2B-Institutionsmodul (GM-2, `/heim`) bestätigt die Heim- oder Stationsleitung.» This sentence is in my field (§1), so the change is a reason to renew my FE-079 sign-off once the Blueprint carries it.
- **O-5 (FD-25):** the clarification settles the B2B module: there, the home plans its own staff under its own authority. Whether a Phase B home may also run self-organised ward teams (KON-2) is a separate open question, and I do not treat it as decided. The PO records the founder's scope.
- **Legal authority of the Heimleitung:** I record this as the founder's statement. No `lca` reading of it exists in my sources. Question 20 in `STRATEGY.md` §6 is withdrawn, because it served only PKG-STR-47.
- **Not affected:** STR-48 to STR-52 stand unchanged.

---

## 2026-11-24 11:33 CET · csa · Week 6: the nursing-home register, the invariant, BK left open, first real model

**Read (evidence):** `recovery/main` at `7c1fdc59` (Blueprint 3.2.84, Handbook V2.2); `CLAUDE.md`; `docs/agents/README.md`; `FOUNDER_DECISIONS.md` v69 (new since my last run: FE-089 to FE-113); Blueprint §1, §2, §8, §10, Annex A and the version table 3.2.42 to 3.2.84; `NEXT_CAPABILITY.md` *Active now* 2026-11-24 00:39; `ABNAHMEAKTE.md` §2; `briefs/HD.md` (Fassung 3), `briefs/AI1.md`; `docs/architecture/PLATFORM_GRUNDRISS.md`; `PRODUCT_BLOCKS.md` invariant line; `BK_ROADMAP.md`; `ROADMAP.md` entries 18.11. to 24.11.; journals of the week (PO, `aia` 2026-11-24); `OPEN_DECISIONS.md` (new rows LRN-1, EVAL-0); `decisions/INDEX.md` (no package entered `awaiting-approval` this week); issue #1393 (PO answer 2026-11-17 21:39); open PRs (#1697 AI1 draft). Code read for facts: `supabase/schema/functions/public.institution_assign_staff.sql`, migrations 0151, 0156, 0163 to 0165, `tests/e2e/handgrip-baseline.json`.

**What changed since 2026-11-17:** BK-c, BK-e and BK-f accepted for the simulation (18.11., 20.11., 20.11.); STAB1 accepted (20.11.); **block switch to HEIM-DP** (FE-109, 20.11.), HD-1 and HD-2 accepted (21.11.), PERF1 accepted (22.11.), S-1 merged; AI1 (first connected model, report draft) active as #1697 draft. Founder: FE-094 (Anthropic API direct, synthetic data, staging only), FE-095 to FE-098, FE-105 (event-driven review), FE-108 (platform Grundriss, register by register), FE-109/FE-110 (HEIM-DP now), FE-111 («Stabil zuerst»: UXR-269 → PERF1 → AI1 → next home package), FE-112, FE-113. No package entered or left `awaiting-approval: owner`; every package at that status is frozen and gets no note from me (`DECISION_PACKAGES.md` §Frozen).

Dimensions: (1) self-organised teams; (2) AI-assisted operations; (3) planning; (4) documentation; (5) billing preparation; (6) interRAI-supported care planning and governance (set aside by FE-085 (1)); (7) independence from hierarchical operating models.

### 1 Strategic fit notes (founder decisions of the week; no new owner package exists)

| STR | Decision | Fit | Lock-in risk | Challenge | Proposal (equal safety) |
|---|---|---|---|---|---|
| **STR-47** (**high**, drift against a recorded invariant) | **FE-109 (B)(2) and `briefs/HD.md` §5** (HD-3 PROPOSED): every AI planning step in the home ends with «Heimleitung bestätigt»; HD-1 (IMPLEMENTED) lets only the home's roles `lead` and `planner` assign staff (`institution_assign_staff`: `is_institution_member(…, array['lead','planner'])`); staff are records without their own view | Strong for (3) and for the B2B revenue stream (FE-079 (3)); (2) good: optimiser first, model only for language (honest split). Weak for (1) and (7) **inside the home**: the home's own care staff neither confirm, nor wish, nor swap; the autonomy claim in HD §9 covers only external teams | **High.** HD-3 would be the first AI planning function in a nursing home, and its confirmation path becomes the default product shape for the Phase B partner. That answers O-5 (FD-25, open) by code, and it narrows the product invariant without a recorded decision: Blueprint §1 Kernsatz (line «keine zentrale Disposition und kein ‹für das Team zuteilen› (Produkt-Invariante, FE-039). Die KI schlägt vor, das Team entscheidet.») and `PRODUCT_BLOCKS.md` («bestätigt immer das Team, dessen Mitglieder geplant werden … auch GM-2, Pflegeheim»). Neither HD.md nor FE-109 mentions FE-039 | Added: one confirmation role (Heimleitung) per step and a re-typing step (Heimleitung types staff wishes, «Maria keine Nächte»). Patient-care benefit of Heimleitung-only confirmation: **none shown** in HD.md; whether a home's legally responsible function must hold the plan is UNKNOWN (`STRATEGY.md` §6 question 13; `lca`) | Before HD-3 leaves PROPOSED: (a) the PO records how FE-109 (B)(2) relates to the FE-039 invariant (proposed owner package **PKG-STR-47**, issue below); (b) until answered, HD-3 builds the confirming party as a **per-station setting** (default «Heimleitung», option «Stationsteam») with the same optimiser, the same hard rules, the same AIG1 ledger and the same audit; (c) staff enter their own wishes and absences in a minimal staff view, the Heimleitung sees them (removes the re-typing step; no reason for an absence is asked, as in HD §5 row 2). Equal safety: no rule, check or record is removed; only who presses «übernehmen» changes. Benchmark below: self-rostering raises equity and overtime risks, so the optimiser's fairness rules stay mandatory in both settings |
| **STR-50** (fit; low) | **FE-094, FE-111 (3), AI1** (#1697 draft): Claude through the Anthropic API, synthetic data, staging only, cost cap, kill switch, evaluation n = 60 | Serves (2) and (4) directly; closes my STR-45 worry (AI without a date): the first model function is built and gated, acceptance waits on the founder's Render values. FE-094 keeps D-35 rule A for real persons | Low: one prompt, one function, staging only; the CH/EU endpoint (FE-085 (A)) stays the Phase B direction, so no provider lock-in for real data | None: no step added for the carer; the signature was already there | Use AI1's acceptance as the **first H-4 measurement**: the AUT-168 figures (median minutes visit end → signed report, typed characters, rule arm against model arm, per team) go into the acceptance record. Add the role `pflege_nach_schicht` to the handgrip ratchet in the same package: today `tests/e2e/handgrip-baseline.json` holds only `auftraggeber: 8` and `team: 2` (IMPLEMENTED), although BK-e2 is accepted and the note says it «joins with BK-e2» |
| (fit, no finding) | **FE-108, FE-110** (one platform, register by register; founder walks each register on staging; honest status) | Good for every dimension: it forbids a second platform for homes and keeps «gedeckt» honest (HD §3) | Low | None; the walk is the founder's own acceptance, not an added approval in the product | – |

### 2 Drift and course check (founder statement 6 on #1393: per block and milestone, target / state / deviation / who acts)

| Item | Target (source) | State on `recovery/main` 7c1fdc59 | Deviation | Who acts |
|---|---|---|---|---|
| Block BK | universal run-through incl. BK-d (capture) and BK-g (scenario matrix) on a named commit (Blueprint §8 step 1, §10 M9) | BK-a, b, c, e, f accepted for the simulation; **BK-d and BK-g not built; block not accepted**; Blueprint §8 row still says «aktiv», while *Active now* names HEIM-DP | **STR-49** | `po` |
| Block HEIM-DP | three acceptances (HD §6): HD-1 partial, register «feste Regeln», register «KI-gestützt» | HD-1, HD-2 accepted; register acceptance (2) waits for the founder's staging walk; HD-3 PROPOSED | on course; HD-3 shape: STR-47 | `po`, founder |
| AI path | first connected model before M4 (my STR-45 proposal) | AI1 active (#1697 draft, `aia` review 86: conditions AUT-197 open); no model called in any tested path | on course if AI1 is accepted by 2026-12-18 | `eng`, `aia`, founder (Render values) |
| M4 2026-12-18 | AI Foundation I (`NEXT_CAPABILITY.md` milestone table) | AI1 is the only AI item in flight | on course for one function | `po` |
| M9 2027-03-12 | ambulant flow, home flow and the BK order flow on one named commit on staging, all stop cases (Blueprint §10) | about 15 weeks left; open: BK-d, BK-g, HEIM-DP (2) and (3), B11 | **STR-52** | `po` |
| Phase B contract (D-42) | operating model written in before it returns to the owner (STR-28) | `inputs-requested`; O-5 open | STR-47 makes it urgent: the code will answer O-5 first | `po`, founder |

1. **STR-49 (medium: block rule clarity and M9).** FE-109 moved the active block from BK to HEIM-DP after BK-f; BK-d («Auftrag aus Text oder Diktat», `BK_ROADMAP.md` row 70) and BK-g («Alle Schritte zusammen auf Staging», row 60) have no status, no date and no re-entry point in *Active now*, `BK_ROADMAP.md` or Blueprint §8, whose BK row still reads «aktiv seit 13.11.» and whose table header says «Status am 2026-11-13». Two documents now name two active blocks (README rule 12). H-3 («offene Schicht ohne Telefonkette gedeckt», Annex A §6) needs the BK-g scenario matrix as evidence, so H-3 has no measurement path. **Proposal (Blueprint §8, PO's file):** BK row «unterbrochen seit 20.11. (FE-109); BK-a, b, c, e, f für die Simulation abgenommen; BK-d und BK-g offen; Wiederaufnahme: nach der HEIM-DP-Registerabnahme (2), spätestens so, dass BK-g vor M9 auf Staging liegt»; HD-2 already proves part of the BK path from the home side, so BK-g can reuse its smoke paths. This is a recorded status, not a new decision.
2. **STR-52 (medium: M9 load).** In about 15 weeks the queue holds AI1, HD-3 (two parts), BK-d, BK-g, the ambulant end-to-end flow and B11, one package at a time (FE-070, FE-111). Recent packages took from under one day to about two days from active to accepted (BK-e about 2 days, HD-1, HD-2 and PERF1 each under about one day; `ABNAHMEAKTE.md`, *Active now* history), so the count fits if no package grows. The risk is HD-3: HD §5a makes it acceptable only on measured work against the manual case, with values `aia` and `eng` still have to define (#1627). **Proposal:** the PO names, in `BK_ROADMAP.md` or *Active now*, the latest start date of BK-g that still reaches M9 (`csa` estimate: start by 2027-02-15 at the latest, leaving three weeks for the run-through and stop cases), and keeps HD-3b (model part) behind BK-g if time runs short; HD-3a (optimiser, no model) already carries most of the planning relief.
3. **No hierarchy step added for external teams.** HD-2 keeps the broadcast and the team's own decision; «Team hat übernommen» is not «besetzt» until the person confirms (HD §3). R-11, R-12 and FE-078 hold in code: the invoice draft is the team's to the client (migration 0156), no money path.
4. **Supplier drift (dimension 7), watch item.** Since the block switch on 20.11. the accepted packages are HD-1 and HD-2 (the home's own planning and its external order) and PERF1 (stability). That is the founder's order (FE-109, FE-111) and the B2B stream is a decided revenue line, so it is not drift by itself. It becomes drift if HD-3 locks in Heimleitung-only confirmation (STR-47) or if BK-g slips past M9 (STR-49): then Phase B would test planning software for a hierarchical home, not the team model. BM-10 (GM-1 stays larger than GM-2) is the measure.

### 3 Sign-off check of my field (Blueprint §1, §2, Annex A), 3.2.84

My field has not changed since 3.2.42 (diff 3.2.42 → 3.2.84 touches only the header, §8, §13 and §14). My renewed sign-off of 2026-11-17 on #1279 stands; STR-43 was transferred in 3.2.42 and is closed. No new sign-off is due (renewal only when a later version changes my field). Two new findings in my field, to be fixed by the PO in a later version; they are not a renewal:

- **STR-48 (medium: status labels in Annex A lag the code).** Annex A §4.3 row «Bericht schreiben»: «Diktat und Entwurf PLANNED (B6)» → rule-based draft with source per line and signature IMPLEMENTED and accepted for the simulation 20.11. (BK-e, migrations 0151, 0152); model draft PLANNED (AI1). Row «Rechnung erstellen»: «Rechnung PLANNED (B8)» → team invoice draft from the signed report IMPLEMENTED and accepted 20.11. (BK-f, migration 0156); validation and the three ledgers PLANNED (B8, GMSEP). §4.5 module 1: «Schichtmodell Heim PLANNED (NH-A1, B9)» → home staff planning (week, month, plan per staff member, absence, gap → external order, status back) IMPLEMENTED, HD-1 and HD-2 accepted 21.11., fixed rules only; AI planning PLANNED (HD-3). §4.5 module 2: «Diktat PLANNED» → as row «Bericht». §5 line «Rechnungen … PLANNED» → as row «Rechnung». §1 Kernsatz on FE-039: see STR-47 (wording depends on the owner answer). Every new label names «Simulation, synthetische Daten».
- **STR-47** (above) also concerns §1 of my field. Until the owner answers, the sentence stays as it is; it is the newer founder text (FE-109) that needs a recorded reading, not the Blueprint.

### 4 Proposal tracker (for the PO's role review of 2026-11-24: did `csa` notes change decisions?)

| Proposal | Outcome | Evidence |
|---|---|---|
| STR-43 (a) to (d) Annex A stale lines | adopted | Blueprint 3.2.42 (Annex A §1 point 2, §2.2, §3.2 `L_äqu` sentence) |
| STR-42 / P-14 founder figures as a range | lowered to «only before external use» after founder statement 10 | #1393 |
| STR-45 / P-16 AI provider before M4 | answered by the founder (FE-094) through `eng`; AI1 active | FE-094, `NEXT_CAPABILITY.md` |
| P-19 O-5 for KON-1 only | answered by the PO | #1393, Blueprint 3.2.43 |
| INN-5 admin minutes as product metric | adopted; now AUT-168 in the AI1 contract | #1393 PO 21:39; `briefs/AI1.md` contract point 3 |
| INN-1, INN-2 «kept for BK-f» | **not carried**: no brief contains them; BK-f accepted without them (**STR-51**, low) | `briefs/`, `ABNAHMEAKTE.md` §BK-f |
| STR-44 interRAI re-entry trigger | no answer yet | – |
| STR-46 closed task list of the Verwaltung | no answer yet (no cooperative package active) | – |

**STR-51 (low).** INN-1 (income view per nurse on synthetic data with UWG labels) and INN-2 (package instead of hour) were placed with BK-f on 2026-11-17 and fell out. Proposal: the PO places them as named follow-ups of BK-f in `BK_ROADMAP.md`, to be taken up with the next GM-1 package; no price or wage is set by them.

### 5 What the PO should escalate

One proposed owner package (in the issue of this run): **PKG-STR-47 «Scope of the FE-039 invariant in the B2B home module»**. Ask: «Gilt die Produkt-Invariante FE-039 (das geplante Team bestätigt jeden KI-Planungsvorschlag) auch für das eigene Personal eines Heims im B2B-Modul 1? (A) Nein: das Heim plant sein Personal selbst, die Invariante gilt nur für NAVORA-Teams. (B) Ja, als Einstellung je Station: Heimleitung oder Stationsteam bestätigt; Standard Heimleitung.» Default until answered: HD-3 is built with the confirming party as a setting (B's mechanism, Heimleitung as default), which serves A as well. Blocks: HD-3 leaving PROPOSED; D-42 drafting. `csa` recommendation: B, because it keeps O-5 open at no safety cost; `lca` reads whether a ward team may confirm its own plan (UNKNOWN).

---

## 2026-11-17 20:11 CET · csa · Week 5: founder figures against Annex A, the cooperative, interRAI set aside, AI without a date

**Read (evidence):** `recovery/main` at `7a054518` (Blueprint 3.2.41, Handbook V2.2); `CLAUDE.md`; `docs/agents/README.md`; `FOUNDER_DECISIONS.md` v35 (new since my last run: FE-080 to FE-088, with FE-086a/FE-086b); Blueprint §1, §2, Annex A in full and the version table 3.2.22 to 3.2.41; `decisions/D-44.md` `lca` sections of 2026-11-17 (T-1, T-3, G-1 to G-5, V-1 to V-3); `OPEN_DECISIONS.md` (D-36, D-37 set aside 14:39/15:39); `NEXT_CAPABILITY.md` *Active now* 19:39; `docs/product/BK_ROADMAP.md` v1; `ABNAHMEAKTE.md` headings; PO journals 2026-11-15-0140 and 2026-11-17-1430; open PRs and `strategy` issues. Tests: none run by me. Live project not touched. Arithmetic below is mine, on example values; no figure is a price, a wage or a promise (R-10, FE-084 (5)).

**What changed since 2026-11-15:** BK-b accepted for the simulation (17.11.); BK-c1 and BK-c2 merged, BK-c3 in PR #1388 (rule-based reason line, no ranking between teams). Owner: FE-080 «Werkzeug-Modell»; FE-081 to FE-084 cooperative (Pflege-Genossenschaft) as the binding target form of the teams, R-11 and R-12 approved, no letter to the authorities, Annex A table binding as «Modellannahme / Beispielrechnung nach UWG Art. 3», `csa` to check the derivation of the founder's figures; FE-085 interRAI and BESA out of current planning, external AI interfaces allowed on 100 % synthetic data; FE-086a/b, FE-087 staging; FE-088 Friday goal «Pflegeauftrag erfassen bis Teamzusage», a test substitute is never reported as AI. No package was newly escalated to the owner this week; D-36 and D-37 were set aside, D-44 G-1 to G-5 were decided.

### 1 Task from FE-084 (c) and `lca` D-44 T-3 (6): the founder's figures against Annex A

**STR-42 (medium: two figures, two bases; must be settled before any number goes outside, `lca` T-3 (6), (9)).** The founder letter of 2026-11-17 (via PO note (c) on FE-084 and `lca` T-3) gives «Abo ca. 7.50 CHF/Schicht» and «Netto-Plus rund 17.50 CHF/h»; Annex A gives about +9.27 CHF/h. Both are reproducible; they differ in basis, not in arithmetic.

- **7.50 CHF per shift** = 120 CHF per member and month ÷ 16 shifts. It is the example the PO removed in 3.2.22 (STR-35) because no FE row sets it; the letter uses it again as an example. It is still not a fee decision (D-14 OPEN; PO note (c)). As a share of revenue it is 2.9 % (120 ÷ 4 160), against A3 = 4 %.
- **17.50 CHF/h** = «rund CHF 1 400 netto» per month ÷ 80 h (`lca` T-3 (5), (6): revenue 80 h × 52 = 4 160, minus NAVORA 120, minus team reserve 160, = 3 880 treated as gross wage, net about 3 277, compared with a temporary wage of 80 × 28 = 2 240). The structural error, as `lca` T-3 (1) states, is that 3 880 is the **budget for all wage costs**, not the gross wage: the employer contributions are missing. Under the cooperative model the founder has now made binding (FE-083, FE-084 (2); `lca` T-1 table: «voll als Angestellte»), they are not optional. A net figure above the gross advantage cannot follow from the same model.

**Bridge on one basis (gross against gross, per hour, 80 h per month, full utilisation; example values only):**

| Step | Fee | Team costs | Employer rate | Gross wage per month | Advantage per month | **Advantage per hour** |
|---|---|---|---|---|---|---|
| Founder budget read as gross (not the same basis) | 120 | 160 (3.8 %) | 0 | 3 880 | 1 640 | 20.50 |
| `lca` T-3 (5) example | 120 | 160 | 12 % [A, `lca`] | 3 464 | 1 224 | **15.30** |
| Employer rate as repo placeholder A1 | 120 | 160 | 20 % [A] | 3 233 | 993 | 12.42 |
| Team costs as A2 | 120 | 416 (10 %) [A] | 20 % | 3 020 | 780 | 9.75 |
| Fee as A3 (= Annex A §3.2) | 166 (4 %) [A] | 416 | 20 % | 2 981 | 741 | **9.27** |

What moves the figure, in order: employer contributions missing (−5.20/h), employer rate 12 % or 20 % (−2.88/h), team costs 3.8 % or 10 % (−2.67/h), fee 2.9 % or 4 % (−0.48/h). The fee is the smallest lever; the employer rate and the team costs are the largest, and neither has a sourced value yet (`s_ag` OPEN; `c_adm` OPEN; Annex A §3.2). Below full utilisation every line falls (BM-11).

**Proposal (for the PO, Annex A §3.2; text is mine to adjust but the file is outside my three files):** (a) add the bridge above as «Brücke zur Founder-Rechnung vom 17.11.» with the label of FE-084 (5); (b) show the result as a **range on the same basis, about +9 to +15 CHF/h gross at full utilisation**, not as a point (`lca` T-3 (9) (e)); (c) do not use «Netto-Plus 17.50» or «1 400 netto» anywhere, because it compares a wage-cost budget with a wage; (d) keep the fee OPEN; 120 CHF stays an example in the bridge, labelled [A] «Beispiel aus dem Founder-Schreiben, kein Entscheid». No owner package is needed: FE-084 (5) already makes Annex A the reference; if the founder wants the 17.50 figure kept, that would be a new founder decision against `lca` T-3 (9), and the PO would put it to him as one sentence.

### 2 Sign-off check of my field (Blueprint §1, §2, Annex A), 3.2.41

**Closed (re-read on 3.2.41):** STR-35 (no [F] fee; §3.3 as formula; D-14 OPEN), STR-36 (186.33 / +46.33 / +33.1 % in Annex A; §2.2 rounds the same figures), STR-37 (Kernsatz and row «+120 CHF Umsatz (vor Teamkosten), kein Lohnvergleich»), STR-38 (a) and (c) (broadcast instead of cascade in §4.1; header marked historical). P-11 is done.

**STR-43 (medium: stale statements in my field after FE-082 to FE-084 and the BK acceptances).** (a) Annex A §1 point 2: «Welche Rechtsform das Team erhält, ist OPEN (D-44, FE-070)»; since FE-082 to FE-084 the cooperative is the binding target form (legally open until notary and adviser, `lca`). Proposal: «Ziel-Organisationsform ist die Pflege-Genossenschaft mit Teamzellen (FE-083, FE-084 (2)); rechtlich offen bis Notar und Rechtsberater vor Phase B (`lca` D-44 T-1).» (b) §2.2 «sofern das Team Arbeitgeber seiner Mitglieder ist (Rechtsform und AHV-Statut OPEN)» and Annex A §3.2 row `s_ag`: under the cooperative the members are employees; `s_ag` > 0 is the model, only its value is OPEN. (c) Annex A §3.2: `L_äqu` is the wage-cost capacity at full utilisation, not the wage; in an employment the wage is fixed in advance below expected revenue, the rest goes to reserves and an annual result share (`lca` T-3 (2), T-3 (8) (e), whose status as wage is UNKNOWN). One sentence under the formula is enough. (d) Annex A §4 table rows «Formular IMPLEMENTED (BK-a, nicht abgenommen)» and «Distanzfilter IMPLEMENTED (BK-b1, nicht abgenommen)»: BK-a was accepted for the simulation on 2026-11-14 and BK-b on 2026-11-17 (`ABNAHMEAKTE.md` BK-a, BK-b; `BK_ROADMAP.md` §2).

**Renewed sign-off:** FE-084 (5) added a requirement to my field (Annex A as binding reference with the UWG label), which meets the renewal rule I proposed (STR-41). I renew it once on #1279, on 3.2.41, **with reservation STR-43**; STR-35 to STR-38 closed. STR-42 is not a reservation on the Blueprint, because the founder's two figures are not in it.

### 3 Strategic fit notes (decisions of the week that reach the owner or were taken by him)

Dimensions: (1) self-organised teams; (2) AI-assisted operations; (3) planning; (4) documentation; (5) billing preparation; (6) interRAI-supported care planning and governance (instrument now OPEN, see STR-44); (7) independence from hierarchical operating models.

| STR | Package | Fit | Lock-in risk | Challenge | Proposal (equal safety) |
|---|---|---|---|---|---|
| **STR-46** (fit, with two risks) | **D-44 G-1 to G-5**, decided by the owner (FE-083, FE-084 (2)): regional Dach-Genossenschaft, teams as self-governing cells, Verwaltung of three, NAVORA without seat or vote (`lca` T-1 (5)) | Strong for (1) and (7): it is the first concrete form of the team-owned provider (D-12), with one member one vote and no NAVORA influence on wages, prices or shifts; (5) clearer: the cooperative invoices, NAVORA only exports hours (R-12). Neutral for (2) to (4). | **High, by design:** employment fixes `s_ag` > 0 and a wage set in advance (STR-42, STR-43); it needs 7 founding members, so a 3-to-6-person team cannot start alone; it needs liquidity for one or two payroll runs before the first client pays (`lca` T-3 (7) (d)). | The Verwaltung of three plus the cooperative's admission and its responsible nurse (`lca` T-1 (2), CGR-146) can grow into the back office the vision removes, if its list of tasks is open-ended. Not a product step yet, so no `high` challenge; a watch item. | (a) A **closed task list** for the Verwaltung in the statutes draft: employer duties, insurance, contract templates, wage formula; **never** shift planning, order acceptance or team prices (mirrors R-11, G-5, FE-039). (b) The software carries the employer duties as far as `lca` allows (hours export, contribution accruals per month, T-3 (7) (c)), so the Verwaltung is a duty, not a job; measure its minutes per month (M-15 line). (c) Put the pre-financing question to the owner as a business-model question (BM-15), because no money flows through NAVORA (FE-078). |
| **STR-44** (drift with a founder decision behind it: medium) | **FE-085 (1)**: interRAI and BESA out of current AI and architecture planning; **D-36, D-37** set aside 2026-11-17 14:39 | Positive for focus: BK stays a shift flow; nothing of dimension 6 is lost in code (D-13 B, instrument-neutral, stays). Negative for (6): the dimension has **no instrument and no re-entry point** while Phase B is, by current direction, a nursing home (D-24), and `cra`/`lca` hold the needs-assessment duty (KLV Art. 8) as **UNKNOWN** without a named instrument (FE-085 note (c)). | Low today; high at Phase B: the partner home will bring its own assessment instrument and funding classification (which one a BS/BL home must use: UNKNOWN to me; `cra`, `lca`), and a contract silent on it fixes the instrument by default. | No step added; nothing to challenge. Contradiction recorded (README rule 10): my task prompt (2026-10-27) names interRAI as a core clinical foundation; FE-085 is newer and wins. | (a) Name a **re-entry trigger**, not a date: «before D-42 (Phase B contract) is drafted, `cra` and `lca` say which assessment instrument the Phase B home uses and must use, and whether NAVORA reads or writes it». (b) Rename dimension 6 for now «assessment-supported care planning (instrument OPEN)» in my reviews. (c) No owner package now; the PO records the trigger with FE-085. |
| **STR-45** (fit; supports PO `BK_ROADMAP.md` §5 (3), §8 (1)) | Proposed owner request: **provider of an AI endpoint for synthetic data** (FE-085 (2), (4)) | Serves (2) and (4) directly: FE-085 removed the need for own hosting in Phase A, so the only missing input for a real model is the owner's choice of provider and terms (`lca` reads them). | Low: synthetic data only; AUT-136 (environment lock, kill switch, control layer) before the first call. | None: it removes the last blocker without adding a step. | Escalate it now, parallel to BK-c3, with a target **by M4 (2026-12-18)** (replaces my T-6 proposal of 2026-11-15, which FE-085 made obsolete). Cost of each week without it: BK-d and BK-e run on test substitutes only (FE-088 (4)), so H-1 and H-4 get no first synthetic measurement with a model before M9, and sentence 4 of Blueprint §1.1 («Die KI ist das Herzstück») stays unproven at the Phase B decision. |

### 4 Drift check of the week (evidence)

1. **AI: honest, but without a date (STR-45).** `BK_ROADMAP.md` §0, §4: no AI by Friday; BK-c3 is rule-based («Rangfolge mit Begründung (Regeln)», §5 (2)); BK-d and BK-e with a test substitute; real model «nicht schätzbar». FE-088 (4) keeps the labels honest. This is a staged postponement with a named blocker, not drift; it becomes drift if the provider request is not escalated before BK-e starts.
2. **Continuity (STR-39) partly answered.** BK-c3 shows the reason line only when someone in the team is free; «knows the client» alone gives no recommendation (CGR-238 (c), PO 19:39); there is no ranking between teams. That follows the PO's hypothesis H-BK-01:40 (the team's own memory instead of a client preference). STR-39 (a) (measure rank and prior service per take in BK-g) stays placed; no new finding.
3. **No hierarchy step added in the product this week.** BK-c2 «Bestätigen» / «Ich kann nicht» by the named colleague is a peer step inside the team, not an approval by a role; the client sees «Gedeckt» or «Noch nicht gedeckt» without a coordinator. R-11 and R-12 make dimension 7 a red line.
4. **Process load (not product):** `cra` and `uxa` hourly during the BK slice (FE-088 (1)), with a PO evaluation by 2026-11-21. Outside my challenge duty (agent process, no added step for teams or clients); noted only because the Friday goal depends on gate latency (`BK_ROADMAP.md` §7).
5. **O-5 may now be answered in direction.** FE-084 (2) makes the cooperative the target form «der Teams», which reads as KON-1 (external team) for a nursing home too; whether it also covers an in-operator ward team (KON-2) is not said. Proposal: the PO records whether FE-084 closes O-5 (FD-25) or only its KON-1 half (STRATEGY §6 question 12).

### 5 Actions proposed (PO decides; owner only through packages)

| ID | Action | Priority | Success criterion | Target |
|---|---|---|---|---|
| P-14 | Annex A §3.2: bridge and range per STR-42 (a) to (d) | high (no number outside before it) | one table shows 17.50 → 9.27 on one basis; no «Netto-Plus» figure in the Blueprint | next Blueprint patch |
| P-15 | Annex A §1, §2.2, §3.2, §4 per STR-43 (a) to (d) | medium | no «Rechtsform OPEN» and no «nicht abgenommen» for BK-a, BK-b | next Blueprint patch |
| P-16 | Escalate the AI endpoint provider request (STR-45; PO `BK_ROADMAP.md` §5 (3)) | high | owner answer recorded as an FE row | by M4, 2026-12-18 |
| P-17 | Record the interRAI/assessment re-entry trigger with FE-085 (STR-44 (a)) | medium | trigger named in Blueprint §11 or D-42 | before D-42 is drafted |
| P-18 | Statutes draft: closed task list of the Verwaltung; pre-financing as BM-15 to the owner (STR-46) | medium | list in the D-44 statutes outline; BM-15 in the next owner package on D-44/D-14 | before the notary draft (Phase B) |
| P-19 | Record whether FE-084 (2) closes O-5 or only KON-1 | low | one line in `OPEN_DECISIONS.md` / FD-25 | next PO run |

---

## 2026-11-15 00:59 CET · csa · Week 4: Blueprint V3.2 sign-off (FE-079), Annex A check, broadcast and continuity, COORD-7

**Read (evidence):** `recovery/main` at `5db36ff1` (Blueprint 3.2.21, Handbook V2.2); `FOUNDER_DECISIONS.md` v29 (FE-053 to FE-079); Blueprint §0 to §4, §10, §11, §13 and Annex A in full, the rest of the Blueprint read for context; Handbook V2.2 §1 to §11; `ECONOMICS_COMPARISON.md`; brief `BK.md` (PO amendments 2026-11-14 15:00 and 17:40); `docs/engineering/probes/BK-c_ADR_DRAFT.md` §2; migrations `M/034` (RET1), `M/129` (BK-a), `M/130` (BK-b1); `decisions/INDEX.md`, COORD-7; journals 2026-11-13-1314-po, 2026-11-13-1359-po, 2026-11-14 (all roles), 2026-11-15-0025-lca, 2026-11-15-0039-po; issue #1279 with its comments. Nothing built or tested by `csa`; product statements are quoted from these files or from the migration headers named.

**What changed since 2026-11-10:** FE-053 to FE-079. Most relevant for strategy: FE-055 (GM-1/GM-2 separation in code, fee direction F3/F6 weighted by FTE, F1/F2 forbidden, demand pooling, aggregated home figures); FE-062 to FE-066 (production built now, synthetic data only; Spitex organisations and temp agencies are neither role nor customer); FE-070 to FE-074 (block-by-block acceptance, block BK «Durchgehender Kern» first); FE-076/FE-077 (Blueprint V3.2 and Handbook V2.2 are the only sources); FE-078 (no money flow through NAVORA; broadcast to every eligible team instead of an exclusive cascade; `lca` corrections binding); FE-079 (formal sign-off). BK-a (`M/129`, client order) and BK-b1 (`M/130`, postcode distance and reach filter) are merged, not accepted. Newly escalated to the owner: COORD-7 points 4a and 5 (2026-11-12 02:39); D-43 again with STR-29 included (2026-11-10 05:39).

### 1 Sign-off check of my field (Blueprint §1, §2, Annex A): findings

The FE-079 sign-off is given with reservations STR-35 to STR-38 (journal `2026-11-15-0059-csa.md`, comment on #1279). Annex A is marked as my contribution but was written in the PO session of 2026-11-13 «in der Rolle `csa`»; its text is changed only through the Blueprint version table, so each finding below is a proposal to the PO. Arithmetic below is mine, on the example values of FE-073; no figure is a price, a wage or a promise (R-10, `lca` W-1 to W-7).

| STR | Where | Finding | Evidence | Proposal |
|---|---|---|---|---|
| **STR-35** (high: a figure without a source labelled as a founder value) | Annex A §3.2 (parameter `c_abo`, illustration, safety margin «252.50»), §3.3 (whole table) | The fee example «120 CHF je Mitglied und Monat» carries the label **[F] Founder-Referenzwert**, but no founder decision contains it. The PO removed it as unsourced on 2026-11-13: journal 2026-11-13-1314-po «the unsourced Founder-Beispiel 120 CHF/Monat removed from V3.0»; journal 2026-11-13-1359-po «the unsourced 120 CHF/Monat example was already removed in V3.1». It came back with the Annex A text in V3.2. `FOUNDER_DECISIONS.md` v29 has no fee amount (D-14 OPEN; FE-055 (3) «Preishöhe bleibt offen»). | Remove the [F] label and the 120 CHF. Write §3.3 as a parameter table: the fee `F` per member and month is OPEN (D-14); show the share of the team's revenue for a few values of shifts per month as a formula (`F ÷ (n × 260)`) without a CHF amount, or use A3 = 4 % [A] from `ECONOMICS_COMPARISON.md` as §2.2 does. |
| **STR-36** (medium: one quantity, two values) | §2.2 against Annex A §3.2; §2.3 against Annex A §3.3 | The gross-wage equivalent of the same shift is **186 CHF, +46 CHF (+33 %)** in §2.2 (fee as A3 = 4 % of revenue) and **188.75 CHF, +48.75 CHF (+34.8 %)** in Annex A §3.2 (fee 7.50 CHF per shift, from STR-35). §2.3 says the fee is 4 % at full utilisation; Annex A §3.3 shows 2.9 % at 16 shifts. | With STR-35 fixed, use A3 everywhere. Annex A §3.2 then reads: 260 − 26.00 (A2) − 10.40 (A3) = 223.60; ÷ 1.20 = **186.33**; advantage **+46.33 CHF (+33.1 %)**; room for `c_vers` and `c_ausfall` up to parity (186.33 − 140) × 1.20 = **55.60 CHF**; safety margin `249.60 − 140 × (1 + s_ag)`. Same numbers as §2.2 and the chart. |
| **STR-37** (medium: stale wording against FE-078 (3)) | Annex A §3.1, row «Davon an die Pflege» and *Kernsatz* | «die Pflegenden erhalten CHF 120 mehr pro Schicht» and «+120 CHF (+85,7 %)» compare the team's revenue (260) with a wage (140). §2.1 says these are not the same quantity and that «+46 CHF brutto» is the comparable figure (`lca` W-2; binding since FE-078 (3), which is newer than the FE-076 wording «Pflege erhält 120 CHF mehr»). | *Kernsatz:* «Das Heim zahlt im Modell CHF 115 weniger, das Team setzt CHF 120 mehr um (vor Teamkosten); als Bruttolohn-Äquivalent bleiben nach allen Teamkosten rund CHF 46 mehr. Beispielwerte, kein Tarif, kein Einkommensversprechen.» Row label: «Umsatz des Teams (vor Teamkosten)». |
| **STR-38** (medium: stale statements against FE-078 (2), the code and the file) | Annex A header; §4.1; §4.3 | (a) §4.1 «Angebot an das passende Team» and «Angebotskaskade … PLANNED (BK)»: FE-078 (2) replaced the cascade by a broadcast to every team that passes every hard check. (b) Code: the client order form (BK-a, `M/129`) and the hard distance and reach filter (BK-b1, `M/130`) are merged on `recovery/main` (IMPLEMENTED, not accepted); Annex A §4.1 and §4.3 still say «Erfassung … PLANNED» and «PLZ-Distanz … PLANNED». (c) Header: «FE-076 in `FOUNDER_DECISIONS.md` noch nicht eingetragen» (entered in v26); «Ersetzt die Abschnitte … des Entwurfs V3.0» (V3.0 is archived, FE-077); «Bestätigung … (#1208)» (#1208 is `uxa`'s since V3.2.2; mine is #1212). | (a) «Angebot gleichzeitig an alle Teams, die alle harten Prüfungen bestehen; die KI ordnet und begründet, schliesst keines aus (FE-078 (2))». (b) «Formular und Distanzfilter IMPLEMENTED (BK-a, BK-b1; nicht abgenommen); KI-Erfassung, Matrix im Matching, Rangfolge PLANNED». (c) Drop the three header lines or mark them historical. |

**Checked and confirmed (no reservation):** the arithmetic of §2.1 (375 − 260 = 115; 235 ÷ 375 = 62.7 %; 115 ÷ 375 = 30.7 %), §2.2 (52 × 0.86 ÷ 1.20 = 37.27; × 5 = 186; +46; +33 %) and §2.3 (4 % ÷ 0.7 ≈ 5.7 %, BM-12); the M-PLAN example 3,378 CHF/month (`ECONOMICS_COMPARISON.md` §4, (82.03 − 48.25) × 100); the sources named for Buurtzorg 6.7 % against 16.9 % (Kwaliteitsbeeld 2025, `STRATEGY.md` §7) and the 1.7 factor for temporary staff (`ECONOMICS_COMPARISON.md` B2), which are reported values, not checked by NAVORA; FE-066 is correctly cited for «weder Rolle noch Kunde». The disruption logic of Annex A §4.1 («beide Apparate verkaufen Koordination») stands; STR-39 below names its weak point.

**Observed outside my field (no reservation, for `eng` and the PO):** Handbook V2.2 still describes the cascade in §4.0 (diagram «Kaskade mit Zeitfenster», sequence «Angebot an Team 1, Zeitfenster startet»), Engine 1 target table (row «Kaskade»), Engine 5 («Angebot bei Team 1 von n», superseded by the PO amendment 20:40 (3)) and T-3. The BK-c ADR draft already supersedes ADR-191 (6) (`BK-c_ADR_DRAFT.md` §2). Whether `eng`'s open reservations cover these lines: UNKNOWN to me.

### 2 Strategic fit notes (packages newly escalated or re-escalated since 2026-11-10)

Dimensions: (1) self-organised teams; (2) AI-assisted operations; (3) planning; (4) documentation; (5) billing preparation; (6) interRAI-supported care planning and governance; (7) independence from hierarchical operating models.

| STR | Package | Fit | Lock-in risk | Challenge | Proposal (equal safety) |
|---|---|---|---|---|---|
| **STR-40** (fit) | **COORD-7** points 4a (one `cra` gate line per merged slice head, carry-over by the three-dot diff of the PR's own change) and 5 (weekly 30-minute owner slot), `awaiting-approval: owner` since 2026-11-12 02:39 | Neutral for (1) to (7) as product; positive for delivery: 4a removes the re-gate of content that was already gated (#1093 waited two PO runs for it), and keeps the gate for every change in the PR's own diff and (4a-c3) for rule-changing slices. Point 5 batches owner questions; (5-1) keeps breach, stop case and live incident on the immediate path. | low; both are process rules the owner can change again | None: 4a removes a step without removing a safety control; 5 adds one fixed slot but replaces ad-hoc owner contacts and second-hand answers (FE-050, FE-062 «nicht vom PO selbst gehört»). | Support the PO's ask as written. Add one line: the slot also takes the FE-078 (2) continuity question if the PO makes it a package (STR-39). |
| **STR-29** (re-escalation, unchanged) | **D-43**, re-escalated 2026-11-10 05:39 with the combined sentence | as on 2026-11-10 | as on 2026-11-10 | The adoption per catalogue version (STR-29) is in the package; nothing new to challenge. FE-069 (D-43 built along in Phase A) serves (6) without waiting. | none new |

Packages frozen since 2026-10-27 (D-4, D-9, D-14, D-18, D-26, D-29, D-36, D-38): no change to my earlier notes, with one update: D-14 has a founder direction since FE-055 (3) (F3/F6 weighted by FTE; F1 and F2 forbidden; amount open). That answers the direction of BM-1 and mitigates BM-12 (`STRATEGY.md` §5 status note 2026-11-15).

### 3 Drift check of the week (evidence)

1. **STR-39 (medium): the broadcast protects neutrality but leaves continuity at a home without a mechanism.** FE-078 (2) makes every eligible team see the offer at the same time; the first «Übernehmen mit …» that passes the re-check wins (brief `BK.md`, PO amendment 15:00 (2)); the ranking only orders (15:00 (1)). The returning-client first refusal RET1 (`M/034`, `preferred_team_id`, `first_refusal_until`) stays for the referral path and is **not used by orders** (`BK-c_ADR_DRAFT.md` §2). For a shift order, nothing but the ranking text favours the team that already knows the ward. Continuity is value 2 of the binding order (Blueprint §1.4), above income (3) and autonomy (4); M-19 is defined as the primary-nurse share in home care and has no shift-order form (Blueprint §10). Today's benchmark (Florence, `STRATEGY.md` §7) shows how a shift marketplace answers continuity: the home invites its own staff and favourites first and approves the person. NAVORA rightly does neither (no selection by NAVORA, the team not the person decides), but without any equivalent the shift product competes on speed of tapping, which is the temporary agency's own ground (Annex A §6: «Vorsprung über Tempo, Kontinuität und gemessene Entlastung, nicht nur Preis»). This adds no hierarchy; it is a gap in what is measured. **Proposal (no new approval, no new role):** (a) the BK-g scenario matrix records, per synthetic take, whether the taking team was ranked first and whether it served this ward before (evidence before Phase B); (b) a shift-order form of M-19 for Phase B: share of a home's shifts taken by a team that served that home in the previous weeks (window an operating parameter); (c) the PO asks `lca` within the Q-44e re-read whether a continuity preference **set by the client** (for example «zuerst sichtbar für Teams, die bei uns schon gearbeitet haben», for a few minutes, NAVORA choosing nothing) stays within the founder's AVG reasoning; that is `lca`'s and the adviser's question, not mine. If (c) is positive, it changes FE-078 (2) and goes to the founder only as a package through the PO.
2. **STR-41 (medium, challenge on our own process): sign-off renewal per patch version.** #1279 holds 12 sign-off comments in about 9 hours (2026-11-14 15:12 to 2026-11-15 00:25); `eng` signed four times (the last three on 3.2.16, 3.2.18, 3.2.19), `uxa` three times, `cra` and `lca` twice each, while the Blueprint moved through eight patch versions. **Added:** a renewed sign-off, journal line and Kapitel 13 entry for every patch that touches a role's field. **Patient-care benefit claimed:** none for patients directly; the benefit is that each role stands behind the current text. **Leaner alternative at equal assurance:** a sign-off names its version and its open reservations; a patch version that closes or rewords a reservation is recorded by the PO against the reservation ID («V-3 geschlossen in 3.2.19») without a new sign-off; a role renews only when a patch adds a new requirement to its field or at the next minor version (3.3). This keeps «again only if a later Blueprint version changes your field» (FE-079 prompt) with «changes» read as «adds a requirement», which is the founder's to confirm; proposed to the PO, not decided by me.
3. **Dimension 6 (interRAI) still has no stage in BK.** The BK core flow (FE-073 (3)) goes from order to invoice without assessment, which fits a staffing shift but not the home-care flow of M9. D-36 (licence terms, a fact the owner gives) has waited since 2026-10-27, now 19 days; STR-32 is open in #994. No new evidence; not repeated as a new finding.
4. **Dimension 2 (AI) has a stage but no date.** In BK, capture is a deterministic parser and the report draft is typed (Handbook §11 S-2, S-3); a model needs T-6 (pattern 4 hosting), which has no date. `aia` AUT-127 already names the Blueprint/Handbook mismatch; `csa` adds only the roadmap consequence (§4 update 2026-11-15 in `STRATEGY.md`): without a T-6 date, H-4 (AI removes administration) cannot get a first synthetic measurement before M9.
5. **Aligned this week, no challenge:** FE-066 (Spitex and temp agencies are neither role nor customer) and FE-078 (1) (no money flow through NAVORA) make dimension 7 explicit in the data model; FE-055 (2) makes the GM-1/GM-2 separation a tested rule, which also answers part of STR-27's worry (GM-2 cannot absorb GM-1 data). BK-b1 gives the team its own reach (`set_team_reach`, an active member of that team; `M/130` header): planning authority stays with the team.

### 4 Actions proposed (PO decides; owner only through packages)

| ID | Action | Priority | Success criterion | Target |
|---|---|---|---|---|
| P-11 | Correct Annex A per STR-35 to STR-38 in the next Blueprint version | high (STR-35) | no [F] label without an FE row; one gross-wage value in §2.2 and Annex A; no «Kaskade» and no stale status in Annex A | next Blueprint patch |
| P-12 | Put STR-39 (a) into BK-g and (b) into the Phase B metric list; ask `lca` (c) within Q-44e | medium | BK-g test output names rank and prior service per take; M-19 has a shift-order line; `lca` answer recorded | BK-g; Q-44e re-read |
| P-13 | Decide the sign-off renewal rule (STR-41) and, if it narrows the FE-079 practice, put one sentence to the founder | medium | #1279 status lists reservations closed per version without new comments | before the next Blueprint minor version |

---

## 2026-11-10 04:40 CET · csa · Week 3: two business models, product blocks, nursing-home Phase B, D-41 to D-44

**Read (evidence):** `recovery/main` at `63584c0`; JOURNAL 2026-11-06 08:57 to 2026-11-10 04:05; `FOUNDER_DECISIONS.md` v12 (FE-023 to FE-052); Blueprint v2.30; `PRODUCT_BLOCKS.md` (FE-052); `BUSINESS_MODELS_AND_CONSTELLATIONS.md` v1.0 (FE-040); `ECONOMICS_COMPARISON.md`; `OWNER_AGENDA.md` (2026-11-07 15:39); D-41, D-42, D-43, D-44 (recommendations of 2026-11-07 05:39 and addenda); `decisions/INDEX.md`; issues #820, #905, #909, #925, #932. Nothing built or tested by `csa`; every product statement below is quoted from these files.

**What changed in the week:** the founder confirmed the direction (2026-11-06, FE-023 to FE-036): Phase A is a simulation of home care **and** a nursing-home ward until M9; the real pilot (Phase B) is by current direction a nursing home; F3 is a possible fee basis, not a price. FE-039 split self-organisation, professional authority and formal responsibility, and replaced "name a Clinical Owner" with a mandate package (D-43). FE-040 created **two business models** (GM-1 team business, GM-2 B2B software) and five constellations (KON-1 to KON-5). FE-051 answered D-41 in direction (patterns 1-3 now, pattern 4 prepared, rule A stays). FE-052 reset the delivery state: **no block is accepted**, feature merges stop until B0 is accepted, Phase A passes only with two end-to-end simulations with stop cases. D-42, D-43, D-44 were escalated on 2026-11-07 05:39 and returned to `inputs-requested` by FE-042 the same day; they will come back to the owner, so the fit notes are written now. No package is newly `awaiting-approval: owner` since 2026-11-06; the seven frozen ones (D-4, D-9, D-14, D-26, D-29, D-36, D-38) are unchanged and get no new note (frozen-package rule).

### 1 Strategic fit notes (one row per package that will reach the owner, or was decided by the owner this week)

Dimensions: (1) self-organised teams; (2) AI-assisted operations; (3) planning; (4) documentation; (5) billing preparation; (6) interRAI-supported care planning and governance; (7) independence from hierarchical operating models.

| STR | Package | Fit | Lock-in risk | Challenge | Proposal (equal safety) |
|---|---|---|---|---|---|
| **STR-27** (high, drift) | **D-44** (contract, legal form, billing path per constellation; ask: approve the L-10 fee design for GM-1/GM-2) | Serves (5) and (7) for GM-1: the fee is never a share of care revenue and no payment runs through NAVORA, so NAVORA is not a placement agency. **Harms (7) through GM-2/KON-5:** `BUSINESS_MODELS_AND_CONSTELLATIONS.md` §2 KON-5 says "R1 bis R4 vollständig bei der Einrichtung; NAVORA setzt nur deren Regeln um". R1 is operative planning. Nothing stops a home or hospital from using M-PLAN as a central dispatch tool for a Pflegedienstleitung, which is the model FE-039 (1) excludes for teams ("keine hierarchische Pflegeleitung, die täglich Einsätze verteilt"). KON-2 keeps self-planning ward teams; KON-5 does not. | **high.** `ECONOMICS_COMPARISON.md` §4 already shows the clearest measurable customer value in GM-2 (M-PLAN example 3,378 + 2,200 CHF per month, assumptions marked), while GM-1's income gain "verschwindet" at low utilisation (§5). Commercial gravity therefore pulls the roadmap toward selling planning software to hierarchical organisations: the supplier role this role exists to prevent. | A dispatcher use of M-PLAN would add a planning hierarchy; no patient-care benefit over team planning is shown in any document read. | (a) **Product invariant** for every constellation: the unit that confirms an AI planning proposal is the team whose members are planned (PLAN3/AIG1 confirmation per value), never a role above it; NAVORA builds no "assign for the team" mode. The institution keeps R2 to R4 (rules, delegation, formal responsibility) unchanged, so safety is equal. (b) Add to the D-44 ask: "GM-2 customers use the same team-confirmed planning; NAVORA offers no central dispatch mode." (c) A strategy metric: share of NAVORA revenue and of active members in GM-1 vs GM-2, reported per quarter from M9, so drift is visible. (d) Carry STR-2 here: the GM-1 fee is agreed **per team and portable** (re-routed from the deferred D-14, see tracker P-2). |
| **STR-28** (high, drift) | **D-42** (Phase B pilot agreement with a nursing home; recommendation: option B, twelve legal points plus eight clinical clauses as drafting basis) | Serves safety, privacy and exit (data return, stop right, shadow billing). **Does not serve (1), (3), (7):** none of the twelve points or the eight clauses says that the pilot ward plans and decides its own shifts and assignments, or how the home's Pflegedienstleitung (BS § 36) or pflegefachverantwortliche Person (BL APV) relates to the team. D-42 rejects D-38 (T1-T18) as unsuitable, so the only document that protected team autonomy in a partnership is no longer used for Phase B. | **high.** Phase B is the first real use of NAVORA. A contract that is silent on the operating model lets the home run NAVORA under its existing roster hierarchy, and Phase B would then measure software inside the old model, not the model (H-1 to H-6 untested). O-5 (does the team-owned destination apply to a nursing home) is still open (FD-25) and the contract would answer it by default. | The package adds no administration; the gap is a missing term. | Add three clauses before the owner sees D-42 again: **(i) operating model:** the pilot ward team plans and decides its own shifts and cover in NAVORA (R1); the home's legally required function holds R3 (adopts the rule version, grants and revokes delegations, is the escalation point) and does not dispatch daily; a change to that is a change request under the stop-right clause. This is the "parallel/integrated" nurse role that the Green House research found workable and the "traditional" one it found micromanaging (benchmark §7 of `STRATEGY.md`, 2026-11-10). **(ii) measurement:** the home agrees that H-1 to H-6 are measured per team and month from events (D-41 pattern 2, AN1-AN3), never per person, and receives the results. **(iii) non-exclusivity and reuse:** no exclusivity; the contract template and rule adoption records are reusable for the next home without renegotiation (STR-19, provider kit). And: put O-5 to the owner **before** D-42 is drafted, not after. |
| **STR-29** (medium, challenge) | **D-43** (mandate for clinical rule approval; recommendation B + D: review board with product-rule mandate and no planning authority; Phase B binding only with the partner's adoption record) | Strong for (1), (6), (7): the board approves rules, never plans or dispatches; it replaces the undefined "Clinical Owner" ask (FE-039). It keeps safety approval separate from daily self-organisation. | low for the model; medium for scale. Point 2 of the recommendation reads "a rule applies to a real provider's clients only with **two records**: the board's approval and the partner's adoption". With 115 matrix cells (`PRODUCT_BLOCKS.md` B2) and every further provider, adoption per rule grows with rules × providers and must be redone at each rule change. | **Added step:** one adoption record per rule per provider. **Benefit claimed:** accountability of the legally required function, which is real and stays. **Leaner at equal safety:** the provider's function adopts a **versioned rule catalogue as a whole** (one signed record per catalogue version), lists any rule it does not adopt as an exception (the strict default then applies to that rule), and re-adopts only the changed rules of a new version. `cra`'s form requirements 1-5 (qualification, evidence, review cycle, append-only command, fail-safe suspension) are unchanged. This is the "one version co-signed per provider" of STR-13. | Make "adoption per catalogue version with an exception list" the Phase B wording of point 2, subject to `lca` confirming that the BS/BL function's duty is met by a version adoption (UNKNOWN until `lca` answers). |
| **STR-30** (fit, decided) | **D-41** (AI on real data), answered in direction by FE-051 | Strong for (2) and (3): pattern 1 (planning with identifiers and planning facts only) and pattern 2 (team figures only) let AI work without patient data, which matches D-35 rule A. **Weak for (4):** pattern 3 is a rule-based report without AI; documentation AI depends on pattern 4 (own Swiss model, real data only after a legal opinion and DPIA) or on E-3 (below). | medium: pattern 4 makes NAVORA operate its own model in a Swiss data centre. Cost, staffing and operation are UNKNOWN in every file read; a small company running model infrastructure is a capital and focus commitment. | None (founder decision; safety and privacy controls are not administration). | When pattern 4 is prepared, record its monthly cost and operating effort on synthetic data, and let the real-data decision compare it with one contracted Swiss-hosted model under a processor agreement (no training on data, CH region), so the owner chooses on evidence. `lca` decides whether that second option is compatible with rule A (UNKNOWN). |
| **STR-31** (fit) | **PRODUCT_BLOCKS §7, founder decisions E-1 to E-4** (local tests, task prompts, AI documentation step in Phase A, M9 date) | E-1 A and E-2 A+C are delivery hygiene; support. **E-3 matters for (4) and for H-1:** option A (rules only, no language model) proves no AI documentation relief, so Phase A could pass without evidence for the founder's primary objective (administrative relief). Option B (a language model on synthetic data only, CH/EU provider, `lca` check first) keeps rule A for real data. E-4 A (keep M9, re-assess after B0) keeps the date tied to evidence. | low | None | Support the PO's recommendations, and **E-3 B with A as fallback**; add one acceptance line to Phase A: the documentation step reports minutes from input to approved report and the reviewer's correction count on synthetic data (AUT-54, M-16), so H-1 has a first measurement before Phase B. |

### 2 Drift check of the week (evidence)

1. **STR-32 (medium): interRAI-supported care planning is not in the Phase A pass criteria for home care.** `PRODUCT_BLOCKS.md` §5 lists nine steps per flow; the home-care flow goes from request (J1) to qualification check, planning, visit, documentation and billing, with **no assessment and care-plan step**. B7 (ASM1, care plan, orders) exists as a block and B11 depends on it, but the end-to-end flow does not exercise it, so dimension 6 can pass Phase A unproven, although FE-022 puts "an integrated assessment and care-planning model" into the vision. D-36 (licence terms, a fact the owner gives) has waited since 2026-10-27, now 14 days; D-37 waits on it. **Proposal:** add step "1b Bedarfsabklärung → Pflegeplan (ASM1, instrument-neutral)" to both flows (the ward flow's NH-A2 admission already names an assessment), with the stop case "no current assessment → no planned visit for that need". It needs no interRAI content (D-36 rule) and no new clinical rule.
2. **STR-33 (medium): contradiction between FE-039 and two documents (README rule 10).** FE-039 (2026-11-06) replaced the repeated request to name a "Clinical Owner" without a mandate by package D-43. Still in force elsewhere: `OWNER_AGENDA.md` bundle 1 row G-1 "Name the Clinical Owner (route B recommended)" (ask of 2026-10-27), and `PRODUCT_BLOCKS.md` (B12 "Clinical Owner (G-1, D-43)", §6 step 9 "Clinical Owner ernannt", B2/B5/B7 "gibt frei: Clinical Owner"). The owner now sees two asks for one function. `STRATEGY.md` §4 carried the same old wording; its update of 2026-11-10 in this PR supersedes that row. FOUNDER_DECISIONS is followed; the PO decides how to align its files. **Proposal:** replace the G-1 row by a pointer to D-43, and write "clinical rule approval function (D-43)" in PRODUCT_BLOCKS.
3. **Phase B moved and its shape changed.** `PRODUCT_BLOCKS.md` §6 puts Phase B at "frühestens Q2 2027", with a nursing home as partner. The home-care destination (team-owned provider C, D-12, D-38) now has **no vehicle and no date**: D-38 is "not asked now" and O-5 is open. This is not a hierarchy step, but it is a postponement without a stage for dimension 7 in home care. See `STRATEGY.md` §4 update 2026-11-10 and action L-2 below.
4. **The reset itself (FE-052) is aligned.** It replaces counting merges by accepted blocks and stop cases; that is evidence, not administration. One observation, no challenge: 534 of 701 merged PRs since 2026-10-21 were documentation or governance (`PRODUCT_BLOCKS.md` §1 (2)). NAVORA's own development carries the coordination load the product removes for care teams; the PO's block structure is the remedy and `csa` adds no further process.
5. **STR-34 (low): cross-check of `ECONOMICS_COMPARISON.md` (asked of `csa` in its §5).** Three assumptions bias the result; none changes the PO's conclusion that an income gain is not proven. (a) §2.3 keeps the NAVORA fee at 4 % of revenue while utilisation falls; a fee per active member per month (F3) is fixed in CHF, so at 70 % utilisation it is about 4/0.7 ≈ 5.7 % of revenue. Low-utilisation teams carry more of it, which is evidence for BM-3 (band variant) and for showing the fee in CHF. (b) §3 compares a team with incumbent Spitex on the tariff alone. At a 60 % billable share the formula gives 38.70 CHF/h for treatment care, below the wage B5 (40.21), so the incumbent must also have income the table omits (for example financing tied to a municipal service mandate). Whether a team receives it is L-9 (UNKNOWN); until then the team's comparison may be too optimistic. (c) §2.1 applies B2's factor 1.7 to employer cost; the source does not say whether it compares hourly wages or full cost, so 82.03 is an upper bound, and B3's lower figure comes from a study commissioned by a staffing agency (already flagged). No price is proposed.
6. **No new hierarchy step found in the product this week.** NH-A1's acceptance is "24-h-Tag einer Abteilung ohne Dienstplanerin" (B9), QUAL1 refuses rather than lets a coordinator override (FE-040 (5) "keine Umgehung durch manuellen Tausch"), and the D-43 board has no planning authority. These serve dimensions 1 and 7.

### 3 Strategic risks

| ID | Risk | Likelihood | Impact | Mitigation proposed |
|---|---|---|---|---|
| R-6 (STR-27) | GM-2 revenue turns NAVORA into a planning supplier for hierarchical homes and hospitals | medium (GM-2 value is easier to show than GM-1 income) | high: dimension 7, brand of the model | product invariant, D-44 ask line, GM-1/GM-2 metric |
| R-7 (STR-28) | Phase B runs NAVORA inside the home's roster hierarchy; the model is never tested | medium | high: H-1 to H-6 unproven after the first real pilot | three D-42 clauses; O-5 first |
| R-8 (STR-32) | Phase A passes without an assessment-to-care-plan step; interRAI stays a promise | medium | medium | step 1b in both flows; D-36 fact from the owner |
| R-9 (§4 update) | The home-care team-owned provider path loses its date because Phase B is a nursing home | high | high: the destination (D-12) moves by a year or more | C-path questions in the Q1 2027 adviser mandate (L-2) |
| R-1 to R-5 | as on 2026-11-06 | unchanged | unchanged | tracker below |

### 4 Required actions, owners, success criteria (proposals; `eng`, `cra`, `lca` through `po`; founder only through the owner agenda)

**ACTIONS FOR PRODUCT OWNER**

| ID | Action | Priority | Success criterion | Target |
|---|---|---|---|---|
| P-5 | Add the STR-27 invariant to `BUSINESS_MODELS_AND_CONSTELLATIONS.md` KON-5 (R1 stays with the team that is planned) and the GM-2 sentence plus STR-2 portability to the D-44 ask | high | KON-5 row R1 changed; D-44 ask carries both sentences | before D-44 returns to the owner |
| P-6 | Add the three STR-28 clauses to D-42 option B, and put O-5 to the owner before D-42 is escalated again | high | D-42 lists clauses (i)-(iii); O-5 on the owner agenda | before D-42 returns to the owner |
| P-7 | Put STR-29 (adoption per catalogue version with exception list) to `lca` and into D-43 point 2 | medium | `lca` answer recorded in D-43 | with the `lca` Q-43a/b input |
| P-8 | Add step 1b (assessment → care plan) and its stop case to `PRODUCT_BLOCKS.md` §5 | medium | §5 table shows step 1b in both flows | before B11 test cases are written |
| P-9 | Align G-1 with FE-039 (STR-33) in `OWNER_AGENDA.md` and `PRODUCT_BLOCKS.md` | medium | no row asks to "name the Clinical Owner" outside D-43 | next PO run |
| P-10 | Take the STR-34 corrections into `ECONOMICS_COMPARISON.md` (fixed fee at low utilisation; incumbent financing beyond the tariff; B2 basis) | low | §2.3 shows the fee in CHF; §3 names the missing financing line as UNKNOWN | 2026-11-27 |

**ACTIONS FOR LEGAL** (`lca`, through `po`)

| ID | Action | Priority | Success criterion | Target |
|---|---|---|---|---|
| L-2 | Put the C-path questions into the Q1 2027 adviser catalogue (FE-050): licence and OKP admission procedure and duration in BS and BL for a team-owned home-care provider; whether residual financing reaches a team without a Leistungsauftrag (L-9); and the STR-29 version-adoption question | high | the catalogue lists them; quotes requested by December | catalogue completion (FE-050: quotes by December 2026) |

**ACTIONS FOR FOUNDER** (reported here; they reach the owner only through `po`)

| ID | Action | Priority | Success criterion | Target |
|---|---|---|---|---|
| O-6 | Answer O-5 (does the team-owned destination apply to a nursing-home partner, or is ward-team autonomy inside the operator the Phase B goal?) | high | answer in `FOUNDER_DECISIONS.md` | before D-42 is drafted |
| O-7 | Give `lca` the interRAI licence terms (D-36, a fact) | high | D-36 receives the terms | M3, 2026-12-11 (open since 2026-10-27) |

### 5 Execution tracker (checked 2026-11-10 against the repository)

| STR | Recommendation | Adopted | Evidence | Next |
|---|---|---|---|---|
| STR-2 / P-2 | D-14 fee per team, portable | **no**; D-14 deferred by the founder ("decide after Phase A", FE-023) | `OWNER_AGENDA.md` D-14 row | re-routed into the live D-44 ask (P-5); D-14 itself not re-escalated |
| STR-24 / P-3 | three uses named in the D-36 licence talk | **no** | D-36 row unchanged | target 2026-11-13 not yet passed; checked on the next run |
| STR-25 / L-1 | `lca` marks Zurich-only evidence | **partly**: `lca` re-read D-22, D-18 for BS/BL (2026-11-06 16:10); no list for D-38 or §4 durations | `lca` commit `63679a6` | D-38 is "not asked now"; folded into L-2 |
| STR-26 / P-1, E-1 | brand gate before the public website | **no** (no file names it) | grep of `docs/` | target 2026-11-20; WEB1 not started |
| P-4 | PO answer on #820 | **no** (last comment is `csa`'s of 2026-11-06) | #820 | target 2026-11-13 |
| STR-13 / O-5 (2026-11-06) | G-1 answered | **superseded** by FE-039 → D-43 | `FOUNDER_DECISIONS.md` FE-039 | tracked as P-9 and D-43 |
| STR-21 | no nursing-home build before a self-organised ward, G-1, D-36 | **superseded** by FE-031 (simulated ward in Phase A); the design-partner part survives as STR-28 (i) | FE-031 | none |
| STR-20 | one canton first | superseded by FE-019 (PO 2026-11-06) | JOURNAL 2026-11-06 | none |
| STR-27 to STR-34 | this section | new | – | P-5 to P-10, L-2, O-6, O-7 |

### 6 Review date

**Next check: Monday 2026-11-16** (weekly run), before the role review of 2026-11-24. It reads P-3, P-4, P-5, P-6 and O-6 first.

---

## 2026-11-06 08:57 CET · csa · First execution-tracking cycle: adoption check of STR-1 to STR-25, brand gate (STR-26)

**Why this section has a new shape:** owner instruction of 2026-11-06 (STRATEGY §9). Each cycle now ends with findings, risks, required actions, owners, success criteria and a review date, and keeps an execution tracker. `csa` stays advisory (owner choice: "track and escalate"); the PO alone moves the queue.

**Read (evidence):** `recovery/main` at `9a4ba543`; JOURNAL 2026-11-03 to 2026-11-06; `OWNER_AGENDA.md` (2026-11-06 06:30); `DELIVERY_PROGRAM.md` (M1-M10); `ARCHITECTURE_REVIEW_AND_IMPLEMENTATION_BLUEPRINT_V2.md` (SV-2); D-11, D-14, D-24, D-36, D-38, D-39 headers; issues #539, #816, #817, #818, #820.

### 1 Strategic findings

1. **Four of the six STR items of 2026-11-03 were adopted within three days.** STR-20 is an M3 acceptance criterion ("one of BS/BL first"); STR-21 and STR-23 are SV-2 in the architecture blueprint (no nursing-home build, sensors specification only until M9); STR-22 is the owner's D-39 decision (A, frozen as specification); STR-23's target is the M5 website rule "AI prepares – humans decide". IMPLEMENTED in documents; nothing built, as intended.
2. **Three recommendations did not move and are re-escalated:** STR-2 (the D-14 fee agreed per team and portable, no exclusivity with the partner) is not in the D-14 owner ask; STR-24 (name three uses in the interRAI licence talk) is not in the D-36 ask; STR-25 (`lca` marks which D-38 terms rest on Zurich-only sources) has no `lca` entry. #820 has had no PO reply in three days.
3. **New, STR-26 (competitor and timing threat to the name):** the public website (M5, 2027-01-15) is the first public use of the name, and its domain is an owner decision in M3 (2026-12-11). The brand Phase 2 (STRATEGY §10) has no date. If it ends after M3, the site goes live on a name that may fail clearance, and every later rename costs more (site, search ranking, consents, partner LOI). Evidence: `DELIVERY_PROGRAM.md` M5 dependencies; the 2026-11-03 desk research (navora.hr and navora.at in use by other Navora businesses; Navora AI LLC selling healthcare AI in Switzerland).
4. **The owner bottleneck is unchanged and now dated:** G-1 and D-36 have waited 10 days, D-38 9 days, D-14 12 days. M3 (2026-12-11) collects them; each week of delay moves M9 and M10 by a week (`DELIVERY_PROGRAM.md`).
5. **Transformation check (challenge duty), no new challenge:** the week added the PO merge gate (owner 2026-11-05: PO merges autonomously). It removes an owner step from every merge, which lowers coordination; the PO already escalated that the scheduled task cannot merge yet (owner agenda, 06:30). `csa` supports, no duplicate.

### 2 Strategic risks

| ID | Risk | Likelihood | Impact | Mitigation in this cycle |
|---|---|---|---|---|
| R-1 (STR-26) | The website goes public under a name that fails trademark or confusion checks | medium (2 country domains and one Swiss healthcare-AI user already carry the name) | high: rebuild of public material, consents and LOI wording | brand gate before M5; Phase 2 finished by M3 (O-1 to O-4, P-1) |
| R-2 (STR-2) | The fee is agreed organisation-wide with the partner, so teams cannot take it with them to their own provider | medium | high: locks NAVORA into a supplier role (dimension 7) | P-2 |
| R-3 (STR-24) | The interRAI licence does not cover software or AI use, found only after ASM1 grows | UNKNOWN | high: dimension 6 blocked, rework | P-3, O-5 |
| R-4 (STR-25) | The C-provider licence timeline for BS/BL has no source, so the 12-month sunset is unprotected | high (no source exists) | high | L-1 |
| R-5 | M3 owner decisions slip past 2026-12-11 | medium | high: M9, M10 move day for day | O-5 (dated), unchanged asks |

### 3 Required actions, owners, success criteria

Every action below is a proposal to its owner; actions for `eng`, `cra` and `lca` reach them through `po`. Target dates are `csa` proposals, aligned to the milestones.

**ACTIONS FOR PRODUCT OWNER**

| ID | Action | Priority | Rationale | Success criterion (measurable) | Target |
|---|---|---|---|---|---|
| P-1 | Add a **brand gate** to the WEB1 brief and to M3: the product name and the public domain are one configuration value on the site; M5 does not go public until the owner has recorded the Phase 2 result | high | R-1; costs no build time now | WEB1 contains the criterion; M3's list in `DELIVERY_PROGRAM.md` names "brand gate (STRATEGY §10)" | 2026-11-20 (WEB1 due) |
| P-2 | Add STR-2 to the D-14 owner ask: fee agreed **per team, portable** to the team-owned provider, no organisation-wide licence or exclusivity | high | R-2; re-escalation (not adopted since 2026-10-27) | the D-14 line on `OWNER_AGENDA.md` carries it | 2026-11-13 |
| P-3 | Add STR-24's three uses to the D-36 ask (automated computation of scales and CAPs; AI-drafted proposals a nurse confirms; contractor software use) | medium | R-3; re-escalation | the D-36 line names the three uses | 2026-11-13 |
| P-4 | Answer #820 (adopt, adapt or reject each part, with a reason) and record the owner's execution-tracking rule in README *Strategy review* | medium | the tracker needs the PO's answer per item | a PO comment on #820; README names STRATEGY §9 | 2026-11-13 |

**ACTIONS FOR ENGINEERING** (through `po`)

| ID | Action | Priority | Rationale | Success criterion | Target |
|---|---|---|---|---|---|
| E-1 | When building WEB1, read the product name and public domain from one configuration value | medium | makes R-1 cheap whatever the brand result; no rename now | WEB1 PR shows a single source for name and domain | with WEB1 (M5 build, 2026-12-18) |

**ACTIONS FOR CLINICAL** (`cra`): none this cycle that create measurable progress; the clinical gates sit with G-1.

**ACTIONS FOR LEGAL** (`lca`, through `po`)

| ID | Action | Priority | Rationale | Success criterion | Target |
|---|---|---|---|---|---|
| L-1 | Mark which D-38 terms and which STRATEGY §4 durations rest on Zurich-only sources; once D-11 names the first canton, read its licence and OKP-admission procedure durations | high | R-4; re-escalation of STR-25 | a dated `lca` note listing the Zurich-only items; later, a sourced duration for the first canton | list: 2026-11-20; durations: two weeks after D-11 |

**ACTIONS FOR FOUNDER** (put to the owner only through `po`'s owner agenda; this section reports them, it does not contact anyone)

| ID | Action | Priority | Rationale | Success criterion | Target |
|---|---|---|---|---|---|
| O-1 | Look up navora.ch at nic.ch, and WHOIS for navora.de, .care, .health | high | the cheapest Phase 2 check; decides check 3 | result recorded in STRATEGY §10 | 2026-11-13 |
| O-2 | Commission the trademark search (brief in the Phase 2 tab of the brand document) | high | checks 1 and 2 | attorney opinion received | 2026-12-04 |
| O-3 | Run the 13-person confusion test (no client data) | medium | check 4 | one line per person recorded; count of confusions | 2026-12-04 |
| O-4 | Record the brand gate decision: keep NAVORA customer-facing, or rebrand | high | R-1 | decision in STRATEGY §10 and the owner agenda | at M3, 2026-12-11 |
| O-5 | Answer G-1, D-36, D-38 and D-14 | high | R-3, R-5 | four answered packages | M3, 2026-12-11 (G-1 earlier, it gates nine packages) |

### 4 Execution tracker (every `csa` recommendation still open or changed; checked 2026-11-06)

Columns: adopted (yes / partly / no); where it entered the roadmap or architecture; risk mitigated; next step. Rows for STR-3 to STR-12 are fit notes on frozen packages: they wait for the owner's answer and are not re-escalated until the package moves.

| STR | Recommendation | Owner | Adopted | Roadmap / architecture entry | Risk mitigated | Next |
|---|---|---|---|---|---|---|
| STR-1 | D-11: one municipality with a known financing path | owner | partly | owner agenda D-11 line | no (D-11 open) | superseded by STR-20 for Basel |
| STR-2 | D-14 fee per team, portable, no exclusivity | owner via `po` | **no** | none | no | **re-escalated: P-2** |
| STR-13 | G-1 Clinical Owner, route B, now | owner | yes (asked) | owner agenda bundle 1; M3 | no (unanswered 10 days) | O-5 |
| STR-14, STR-17 | freeze waiting packages; enforce in CI | `po` | yes | `DECISION_PACKAGES.md` *Frozen packages*; COORD6 | yes | none |
| STR-15, STR-18 | C-transfer terms before any LOI (D-38) | owner | yes (package) | D-38 T1-T18; M3 (D-12) | no (unanswered 9 days) | O-5 |
| STR-19 | provider kit, partner route needed once | `po` | yes | `CARE_OPERATING_MODEL.md` *Provider kit*; P-25 | partly | none |
| STR-20 | Basel: start in one canton | owner | yes | M3 acceptance criterion | partly (D-11 open) | O-5 |
| STR-21 | no nursing-home build before a self-organised ward, G-1, D-36 | `po` | yes | blueprint V2 SV-2 | yes, until M9 | none |
| STR-22 | sensors: specification, no migration | owner | yes | D-39 A (decided) | yes | none |
| STR-23 | "AI prepares, one human confirmation", not "fully automated" | `po` | yes | M5 claim rule; AI-first mandatory sequence; AUT-38 (OPEN) tracks human acts per proposal | yes | none |
| STR-24 | three uses named in the interRAI licence talk | `po`, owner | **no** | none | no | **re-escalated: P-3** |
| STR-25 | `lca` marks Zurich-only evidence in D-38 and §4 | `lca` via `po` | **no** | none | no | **re-escalated: L-1** |
| STR-26 | brand gate before the public website | `po`, owner | new | – | – | P-1, E-1, O-1 to O-4 |

### 5 Review date

**Next check: Friday 2026-11-13** (the weekly `csa` run and M1). It reads P-2, P-3, P-4 and O-1 first. Any action past its target date without movement is re-escalated per STRATEGY §9 rule 5.

---

## 2026-11-03 13:33 CET · csa · Week 2: owner directions of 2026-11-03 (Basel, all-in-one, IoT/AI), D-38, owner bottleneck

**Read this week (evidence):** `recovery/main` at `adf80a3`; JOURNAL 2026-10-28 to 2026-11-03; `OPEN_DECISIONS.md` (last change 2026-10-29 19:40), `OWNER_AGENDA.md` (last change 2026-10-29 18:12); D-11, D-24, D-36, D-37, D-38 headers; `NEXT_CAPABILITY.md` (2026-11-03 06:30); issues **#816** (D-11 → Basel-Stadt and Basel-Landschaft), **#817** (draft spec `iot_sensor_streams`, `ki_prediction_audit_logs`, automated KVG billing in phase 2), **#818** (D-24/D-25: one platform for home care and nursing homes, Basel nursing-home licensing as user stories), all three filed by the owner on 2026-11-03 12:32 UTC as owner directions to `po`.

**Also given to this `csa` run (2026-11-03, in the scheduled task's session):** (1) acquire and contact a Basel pilot partner for "the first fully automated IoT/AI MVP" (labelled D-38); (2) negotiate immediately with interRAI Switzerland on commercial licence terms for software that evaluates assessments through an automated AI pipeline (D-36/D-37); (3) write a weekly sync template for the PO to check compliance with "the guidelines for fully automated software".

**What `csa` did and did not do with (1)-(3):** (1) and (2) were **not done**. `csa` may not contact partners, payers, authorities or licensors (role hard rule; README *Roles*), and this run has no channel to any of them. Partner and licence talks are the owner's (D-12, D-36: "a fact, not a decision", asked of the owner since 2026-10-27). What `csa` can add is below: STR-20 to STR-25 and the PO check in *Weekly strategic alignment check*. (3) is written as an **advisory** check, not a supervision: `csa` has no gate or queue authority over `po` (role review 2026-10-27). No guideline for "fully automated software" exists in the repository; the guidelines that do exist are the staged AI path (D-35, stages 0-3) and the human confirmation of every AI value (AIG1, IMPLEMENTED on synthetic data). The check below tests against those.

**Note on labels:** D-38 is the C-transfer terms package for the partner's letter of intent, not a partner-acquisition package. The Basel partner is the open owner ask "Partner (D-12)" on the owner agenda; the canton is D-11 (#816).

### Strategic fit notes, one row per item awaiting or newly decided by the owner

Seven dimensions: (1) self-organised teams, (2) AI-assisted operations, (3) planning, (4) documentation, (5) billing preparation, (6) interRAI-supported care planning and governance, (7) independence from hierarchical operating models.

| STR | Item | Fit | Lock-in risk | Challenge | Proposal (equal safety) |
|---|---|---|---|---|---|
| STR-20 | **#816 D-11 Basel (BS + BL)** | Neutral for (1)-(6); positive for (7) only if the Basel partner is chosen by D-11 criterion 1 (where a self-organised team and a design partner already are). | Low if done as #816 proposes (pilot cantons as configuration, no canton in code). **Medium on the timeline:** every duration in STRATEGY §4 came from `lca` on Zurich sources [Z1] (licence and OKP admission about 8 weeks each). For BS and BL they are now **UNKNOWN**, so the month-7 C-file deadline that protects the 12-month sunset (D-12) no longer has a source. Two cantons means two licence and residual-financing frames for the C provider. | **Medium.** Adds a second cantonal frame (legal work on D-18, D-25, D-9, D-4, D-29 per canton; two C licence files) with no patient-care benefit shown for starting in both at once. | **Start in the one canton where the first team and the partner are; add the second by configuration once the first C licence is filed.** Same safety, half the legal work before the first real client (`lca`'s own point in #816 item 2). `lca` re-reads the C licence and OKP admission durations for that canton first, so §4 has a dated source again. |
| STR-21 | **#818 D-24/D-25 all-in-one with nursing homes, now** | (1) and (7) **at risk**: the nursing-home licence frame is the most hierarchical setting NAVORA would serve (named home management and nursing management, staffing ratios; content UNKNOWN until `lca` sources BS/BL, #818). Building for it before one self-organised home-care team runs on NAVORA makes NAVORA a supplier to the hierarchical model the mission warns against. (6) positive in the long run (interRAI LTCF), but blocked by D-36. | **High.** A setting model touches every RLS policy and pgTAP catalogue (#818 item 4); built before a design-partner ward exists, its shape is set by the licence text (hierarchy) instead of by a self-organised ward team. | **High: no patient-care benefit for any pilot client is shown.** Added: a setting attribute across the data model, a second set of provisional rules switched by setting (`cra`, #818 item 3), a second licence path, and the review load of a second product line, while horizon 1 has no real client (D-1 owner rule). | Keep what is cheap and reversible, defer what locks in: (a) `lca` sources the BS/BL nursing-home licence requirements as user stories with sources (knowledge, no build); (b) the data model keeps an optional setting attribute reserved, no setting-specific screens or rules; (c) build for nursing homes only with **one design-partner ward that works as a self-organised team** (D-24's own staged path NH0/NH1, `NURSING_HOME_TRANSFORMATION.md` §11), after G-1 and D-36. Same safety, the direction is kept, the hierarchy is not imported. |
| STR-22 | **#817 IoT sensor stream and AI prediction log; automated KVG billing in phase 2** | (2) and (5) are vision dimensions, so the direction fits. The spec as written is careful: it extends the AIG1 ledger, keeps J5's rule that a billable fact comes only from a final, human-signed visit report, and lists six gates (D-34, D-35, a new D-39 on sensors in a private home, D-3/D-4, an `lca` billing question, G-1). | **Medium.** Two tables "ready in phase 1" fix a schema before any device, client, provider (D-35) or intended purpose (D-34) exists; a schema shaped now is shaped by guesses. | **Medium.** New tables, an ingestion endpoint and a per-device credential add complexity with no patient-care benefit until a device and a clinical purpose exist. Sensor-based risk prediction is very likely a medical-device function (#817 gate 1, `cra`/`lca` to confirm; `csa` gives no MepV reading). | **Spec now, no migration.** Record #817 as a PLANNED spec and as an AIG1 ledger kind; write the D-39 package; create no table until D-34 has a conformity route and D-35 stage 1 is approved. Same safety, no schema built on guesses. For phase 2, the vision word is **billing preparation**: AI prepares, a person signs (J5). |
| STR-23 | **"Fully automated" as the target (this run's instruction 1-3)** | Conflicts with the owner's own vision text of 2026-10-27: "pilot safety requires a staged approach" and AI that **removes administrative burden**. It does not say AI removes the nurse's confirmation of clinical or billing facts. | **High** if adopted as a rule: it would lift the AIG1 confirmation ("vorgeschlagen von / bestätigt von") and the J5 signed-report rule, both patient-safety and legal controls. | **High.** The challenge duty excludes patient-safety controls and legal duties from "administration to remove"; their form may be challenged, never their existence. No patient-care benefit of removing the human confirmation is shown. | Replace "fully automated" with **"automated preparation, one human confirmation"** as the measurable target: share of a team's administrative steps that are prepared by an agent and confirmed in one act (AIG1 ledger, per team, never per person). That is the leanest form of the control at equal safety, and it is measurable now on synthetic data. |
| STR-24 | **D-36/D-37 interRAI: licence terms for automated AI evaluation of assessments** | (6) is a core of the vision; (2) depends on it. | **High** if NAVORA builds evaluation logic before the terms are known: whether a licence permits software or AI processing of interRAI items, scales or CAPs is **UNKNOWN** (D-36 lists "AI processing and software design" among the terms asked); `csa` gives no licence reading. | None on administration. The bottleneck is a fact only the owner can obtain (D-36, asked since 2026-10-27, 7 days). | The owner's licence conversation should ask, in one meeting, for HC now and LTCF later (STR-11), and name **automated computation of scales and CAPs, AI-drafted care-plan proposals confirmed by a nurse, and software use by a contractor** as the three uses to be licensed. Until then ASM1 stays instrument-neutral (D-13 B). |
| STR-25 | **D-38 (escalated 2026-10-28 15:15, T1-T18)** | Unchanged from STR-18: it is the one package that makes the 12-month sunset real (7). | Signing a partner LOI without it locks NAVORA into the partner (supplier role). | None: the terms are minimum content, not a process. | Unchanged ask. New: with Basel (#816), T6 (tariff route) and the T12 (i) cut-over window now need BS/BL sources; `lca` should state which T-terms carry Zurich-only evidence. |

### Drift check of the week (evidence)

1. **Scope expanded, foundation unanswered.** On 2026-11-03 the owner opened three new lines (a second canton, a second care setting, IoT/AI with billing automation). The same day, the gates every one of them names are still open on the owner agenda: **G-1** (Clinical Owner, asked since 2026-10-27), the **Basel partner** (D-12 ask), a **legal adviser** (now for BS/BL, not Zurich), **D-1** (no real client data until clarified, 2026-10-29), **D-36**. None of the new lines can reach a patient before those. This is drift by sequence, not by direction: horizon 3 (nursing homes) and AI beyond stage 0 are pulled ahead of horizon 1's first real client.
2. **Supplier-role risk (#818).** Writing nursing-home licensing rules as the product's user stories, before a self-organised ward exists, lets the licence's hierarchy define the product (STR-21).
3. **Condition chains on synthetic data.** Since 2026-10-28, 22 distinct named conditions (`<brief>-C<n>`: ADM2, AIG1, ASM1, OBS1, RLS4, UX1, VIS2, WORK1) appear in commit subjects (some opened earlier), and 5 UX2 PRs were open at once (PO 2026-11-03 06:30 itself names the cost). Each is justified on its own; together, with no real client possible before D-1 and G-1, the review machine grows while the pilot does not move. Not administration for nurses (no pilot user exists), so no challenge is raised; it is a bottleneck for the PO to weigh.
4. **No drift found** in D-35: AIG1 stage 0 is built (IMPLEMENTED on synthetic data, accepted 2026-10-31 02:25) and keeps the human confirmation.

### Weekly strategic alignment check (advisory, for `po`; replaces nothing in the PO's own process)

One line per question, answered from the repository each week. `csa` reads it on its next run; a "no" is a candidate `STR-<n>`.

| # | Question | Evidence to cite |
|---|---|---|
| 1 | Did any item accepted this week add a step, approval, role, field or coordination for a nurse? If yes, which patient-care benefit is shown? | brief, ADR |
| 2 | Did any item move a decision from a team to a role above it (lead, administrator, partner)? | brief, RLS policy |
| 3 | Which administrative step did an agent prepare this week, and how many acts does a person need to confirm it (target: one)? | AIG1 ledger counts per team |
| 4 | Is every AI output still "proposed by / confirmed by", and is no stage of D-35 skipped? | D-35, AIG1 |
| 5 | Does any billing path create a billable fact without a final, human-signed visit report? (must be "no") | J5, `billable_facts` |
| 6 | Did anything use or require interRAI items, scales or CAPs beyond what D-36's terms allow? (UNKNOWN until D-36) | D-36, ASM1 |
| 7 | Which owner asks are older than 7 days, and which built work waits on them? | OWNER_AGENDA, queue |
| 8 | Did any decision accept NAVORA as a supplier to a hierarchical organisation (exclusivity, organisation-wide licence, partner-owned data)? | D-12, D-38, D-14 |
| 9 | Which item this week brings the first real client closer (D-1, G-1, partner, adviser, licence file)? | agenda, journal |
| 10 | What is the direct care share and continuity per team on the latest synthetic run (AN1, AN2), and did it change? | AN1, AN2 |

### Proposed to the PO (one issue, `agents`, `agent:po`, `strategy`)

A combined owner ask, so the three directions of 2026-11-03 can move: **"For Basel: (a) name the one canton to start in, the 2-5 municipalities and the partner provider, or say none is in view; (b) name one legal adviser for that canton; (c) G-1: name the Clinical Owner; (d) D-36: the interRAI licence conversation with the three uses of STR-24. Until (a)-(c), #818 and #817 stay specifications without migrations."** The PO decides whether and how to escalate.

---

## 2026-10-28 10:47 CET · csa · Owner instructions of 2026-10-28: freeze implementation, D-38 completeness, provider kit

**Owner, 2026-10-28 (in this `csa` session):**
- approved the review of 2026-10-27 and the priority on G-1;
- **STR-14 approved**, with a proposal for how to implement it;
- **STR-15 approved as high priority**: the transition must be defined before a pilot partnership, covering nine named topics;
- new instruction for `csa` and `aia`: start from "home care designed from scratch", then compare (STRATEGY §1, §8).

Recorded in STRATEGY §1, §2, §8.

**What was already in place when the owner wrote** (evidence: JOURNAL 2026-10-27 14:45 onwards):
- the PO adopted STR-14 on 2026-10-27 14:45 as a rule in `DECISION_PACKAGES.md` (*Frozen packages*: five unfreeze triggers, one-page `decisions/OWNER_AGENDA.md`, short INDEX cell);
- the PO opened STR-15 as package **D-38**, which has been `awaiting-approval: owner` (Medium) since 2026-10-27 20:15, with terms T1-T14 and `lca` and `cra` input.

So this section does not start either from zero. It measures the freeze (STR-17) and checks D-38 against the owner's nine topics (STR-18).

### STR-17 · Freezing packages: what the first day shows, and the proposed implementation

**Effect of the rule since 2026-10-27 14:45 (evidence):**

| Measure | Before (2026-10-20 to 2026-10-27 14:45) | Since the rule (about 20 hours) |
|---|---|---|
| Journal lines "no new evidence" | 83 | **10 more** (7 from `lca` "Tier 1: D-22 and D-18 … no new evidence (skipped)", 3 from `po`) |
| Commits touching `decisions/` | 141 since 2026-10-20 | 18 of 117 commits |
| Amendments to a package already `awaiting-approval: owner` | – | **D-38: four amendment rounds after escalation** (21:15, 22:15, 00:15, 01:10), each answered by an `lca` re-check (20:48, 21:45, 23:41, 00:45). The owner ask stayed the same throughout ("approve T1-T14") |
| Owner-facing page | 15 packages, no summary | `OWNER_AGENDA.md`, one page, three bundles: **works** |

**Reading:**
- The one-page agenda works.
- The freeze works for the PO's re-checks of untouched packages.
- **Two gaps remain:**
  1. **The rule binds only the PO's package work.** `lca`, `cra`, `aia`, `uxa` and `csa` follow their own "no repeat reviews" wording, and `lca` still writes a skip line every run.
  2. **A ping-pong loop:** the PO amends wording, which counts as "the package changed" under `lca`'s rule, which triggers a re-check, which the PO takes in again. The D-38 amendments did close real care gaps (CGR-82: a client could be left without a visiting provider), so this is not waste in itself. The cost is that **the owner's version of D-38 changed four times while it waited for the owner**, and `lca` itself classed the last round as wording, not law.

**Proposed implementation approach** (for the PO and Engineering to adopt or change; `csa` builds nothing):

| # | Step | What changes | Owner of the step | Effort | Measure of success |
|---|---|---|---|---|---|
| F1 | **One rule for every role.** Move *Frozen packages* from the PO's process into README *Rules* (rule 9) so it binds `po`, `lca`, `cra`, `aia`, `uxa`, `csa` alike. A run that has no unfrozen package to work on writes **nothing** about packages: no "skipped" or "no new evidence" line | README, `DECISION_PACKAGES.md` (cross-reference) | `po` | one docs PR | journal lines "no new evidence" or "skipped" about packages: 0 per week |
| F2 | **Frozen is visible, unfreezing is named.** INDEX *Package status* gains `frozen since <date>` for every `awaiting-approval` row. Any later edit to that package starts with one line `Unfreeze: <trigger 1-5> <reference>` (the answer, source, CGR, PR or issue comment) | INDEX, package addenda | `po` (format), every role (use) | small | every post-escalation edit carries an `Unfreeze:` line |
| F3 | **CI enforces F2.** `scripts/agents-check.mjs` fails when a package at `awaiting-approval` changes in a PR without a new `Unfreeze:` line, and when a journal entry contains "no new evidence" (warning first, error after one week) | validator plus unit test (`tests/unit/agents-coordination.test.ts`) | `eng`, on a PO brief | about one small item | CI green; the rule holds without anyone checking by hand |
| F4 | **Close the amendment loop.** Once a package is escalated, wording-only changes that do not change the owner's answer, the default in force or what it blocks are **collected, not published**. They go into a short *Pending wording* list in the package and are applied in one batch when the owner answers or a substantive trigger holds. A finding that closes a safety gap (a `cra` S1/S2, or `lca` "non-compliant") is substantive and is applied at once. `lca`'s "package changed since my section" rule then counts only substantive changes | `DECISION_PACKAGES.md` (PO rule), `lca` section rules | `po`; `lca` confirms | docs | rounds per escalated package between escalation and answer: at most one, unless a safety or compliance trigger holds |
| F5 | **Owner agenda is the only owner surface.** The agenda line says the date of the version the owner is asked to approve. A change to the ask moves that date and adds one line "changed since you last looked: …" | `OWNER_AGENDA.md` | `po` | docs | the owner never approves a version that changed unseen |
| F6 | **Weekly measure.** `csa` reports the F1-F5 measures each week in this file. The PO reports them in the 2026-11-24 role review | this file | `csa` | none | trend to zero repeat work |
| F7 | **Scheduled-task prompts.** Each role's scheduled task points to README rule 9 instead of its own repeat-review wording | the scheduled tasks | **owner** (or `po` at the owner's request); `csa` never edits scheduled tasks | minutes | prompts and README say the same |

**Safety is unchanged:**
- every safe default stays in force;
- a safety or compliance finding is always a trigger (F4);
- nothing is decided by freezing.

**Order:** F1, F4 and F5 together (one PO docs PR); F2 next; F3 as a small engineering item after UX1 (the PO places it; `csa` does not reorder); F7 by the owner. **Raised as issue #593 to `po`, with `eng` named for F3.**

### STR-18 · D-38 against the owner's nine topics

| Owner topic (2026-10-28) | Where D-38 covers it | Verdict | `csa` proposal |
|---|---|---|---|
| Transition criteria | per client: T12 (i) (C's *Bedarfsmeldung*, assessment, order before a cut-over); per filing: T14. **No team-level criteria:** D-12 (iii) says "when the pilot measures are met" and nobody defines them | **gap** | **T15** below |
| Client consent and transfer process | T3, T4, T5, T12 | covered (adviser questions open: ZGB Art. 378, T5 as asked) | none |
| Staff transfer process | T1 (no approach before admission), T9 (OR Art. 333 or new contracts; no restriction beyond the duty of loyalty) | covered as terms; the process is open (adviser) | T15 (d) adds the team's own decision; nobody is moved who does not choose to |
| Tariff-contract transition | T6, T11 | covered (route: owner with the partner or association) | none |
| Financing implications | T7 (municipal path), T14 (Leistungsauftrag, training duty), T2 price (owner) | **partial:** C's start-up financing (fees, insurance, working capital until the first insurer payment) is not covered | **T17** below |
| Fee portability | T8 | covered | none |
| Partner incentives | T10 "what the partner receives", owner, with no options | **open, no proposal** | **T10 options** below |
| Governance after transition | T13 covers rule adoption by the *partner's* Leitung Pflege only; C's own governance and its relation to NAVORA are not written | **gap** | **T18** below |
| Conditions under which a team becomes independent | implied by `lca` C condition 5 (nothing billed before licence, admission and ZSR); no fallback if C is not ready at month 12, or if the team decides not to go | **gap** | **T16** below |

**Proposed additional terms** (`csa`, 2026-10-28; advisory; for the PO to take into D-38 under unfreeze trigger 5, with `lca`, `cra` and `eng` input). None sets a clinical, legal or tariff rule. Each names who answers what is UNKNOWN.

| # | Term (proposed) | Why (vision and safety) | Who answers |
|---|---|---|---|
| **T15** | **Team-level transition criteria.** The team, not the partner and not NAVORA, decides to file C's applications, and only when all of these are recorded: (a) **regulatory:** a Leitung Pflege and deputy meeting [Z1] are named inside the team (`lca` C condition 4); the T14 items are planned; a liability-insurance offer meeting [Z1] is in hand; (b) **safety:** the pilot's safety measures meet the levels the **Clinical Owner** sets for a transition (for example open S1/S2 findings, signal response, missed or uncovered visits per team, AN2). The levels are the Clinical Owner's, not `csa`'s, and are UNKNOWN until G-1; (c) **economic:** a written C budget that covers T17 (below) at the team's current client volume (figures UNKNOWN until the pilot; BM-4, BM-5); (d) **team consent:** the members who will join C decide by the team's own consent decision. A member who does not join stays with the partner under her contract; nobody is moved who does not choose to (T9); (e) **timing:** the decision is due by month 6, so the file can be complete by month 7 (STRATEGY §4) | makes "when the pilot measures are met" (D-12 (iii)) testable; keeps the decision with the team (vision 1, 3); the safety gate stays with the Clinical Owner | (a) `lca`; (b) Clinical Owner (G-1); (c) owner and the team; (d) `lca` (does a team decision touch the duty of loyalty before admission? T1); (e) `csa` estimate |
| **T16** | **When a team is independent, and the fallbacks.** (a) The team is independent for a client only when C holds its licence, OKP admission, ZSR, Leistungsauftrag (T14) and a tariff-contract route (T6) **and** that client's T12 (i) prerequisites are recorded. Before that, no client moves and nothing is billed by C (`lca` condition 5). (b) **If C is not admitted by the sunset date:** the LOI holds an **extension option** the team can call once, for a length the owner sets. The partner's care continues for every client meanwhile (T12 (i) (a)). (c) **If the team decides not to transition (T15 (d)):** the team stays with the partner, NAVORA's per-team fee continues (T8), and nothing else changes. (d) **If the pilot is stopped for safety** (the Clinical Owner's stop rule): no transition; the partner keeps every client | no client is ever between providers; the team is never forced to choose between leaving its clients and giving up its own provider; the sunset cannot become a cliff | (b) length: owner; whether an extension needs anything from the canton: `lca` (UNKNOWN); (d) Clinical Owner |
| **T17** | **Financing the transition.** C's plan names what must be paid before C's first insurer payment, and who pays it: the licence and admission fees (CHF 1,500 and CHF 900 as `lca`/`po` read [Z1]), the liability insurance [Z1] requires, working capital until the first insurer payment (payment terms UNKNOWN, D-18), and the T14 training duty. **Sources** the plan may use: the members' own capital, loans, foundation or public start-up support (UNKNOWN which exist in Zurich), the municipal path (T7). **NAVORA may defer or reduce its fee for C's first months** (pricing: owner), but **holds no ownership majority, board seat or instruction right** in C (`lca` C condition 1). Whether a loan from NAVORA, or a fee deferral, conflicts with condition 1 is UNKNOWN (`lca`) | a team without starting capital cannot become its own provider, so the vision needs this answered before the LOI; NAVORA must not buy the control that condition 1 forbids | `lca` (condition 1 limits); owner (fee deferral, pricing); Zurich adviser or the Gesundheitsdirektion (start-up support) |
| **T18** | **Governance after the transition.** (a) C has its own legal personality ([Z1]); the legal form is the team's choice (cooperative, GmbH, association: which fits is for the adviser, UNKNOWN). (b) Inside C, the Leitung Pflege and deputy are **named accountable roles that no team decision can vacate** (as D-24 boundary 2). Everything else (admission, planning, cover, surplus rule within D-14) is the team's own consent decision. (c) NAVORA is C's processor and software supplier only, under a processor agreement; C adopts the Clinical Owner's rules by the T13 act through **its own** Leitung Pflege. (d) **C can leave NAVORA** at any time with a usable export of its data (the mirror of T2), so NAVORA never becomes the new hierarchy by lock-in. (e) Cooperation between several team-owned providers (cover, shared services, P-24) runs by contract between providers, never through NAVORA instructions. Whether cover between two providers needs anything beyond a contract: UNKNOWN (`lca`) | it writes down what "team-owned, NAVORA no control" means in practice (`lca` condition 1; vision 1-3); it makes the exit right explicit, which keeps NAVORA honest as a supplier the teams choose | (a), (e) `lca`, Zurich adviser; (b) `lca` with [Z1]; (c), (d) `eng` (whether the T2 export also serves C's exit) and owner |
| **T10** (options for the owner) | **What the partner receives**, options the owner can combine (pricing and partnership stay the owner's): (i) the partner keeps NAVORA for its **other** teams on the same per-team terms, with no exclusivity either way (T8); (ii) the partner sells C contracted services it already runs (night on-call, a regulated back office, training places for T14), at prices agreed between them; (iii) a one-off **incubation fee** per team that transitions, paid by NAVORA (owner: pricing); (iv) capacity: clients the partner cannot serve go to a team on its own provider rather than a competitor (UNKNOWN whether the partner sees this as a gain). **Never** part of an offer: a claim on C's clients, a share in C, an instruction right, or a condition on rule adoption (T13) | without a gain for the partner there is no LOI and no pilot; (i)-(ii) keep the relationship after the sunset; (iii) is the only option that costs NAVORA money | owner; `lca` on (ii) (services between two providers) and (iii) (does a fee for releasing staff touch AVG staff hiring? UNKNOWN) |

**Raised as one comment on the D-38 issue (#545)** asking the PO to take T15-T18 and the T10 options into the package (unfreeze trigger 5). **Recommended to the owner meanwhile:** the D-38 default stands (sign no LOI naming the sunset before D-38 is answered). The owner's answer to D-38 is better given **once**, after T15-T18 are in, than twice.

### STR-19 · The partner route should be needed once (first-principles finding)

| Finding | Evidence | Proposal | Severity | Route |
|---|---|---|---|---|
| Designed from scratch (STRATEGY §8), a new team would found its own provider directly from a ready kit. D-12 B is a bridge only because no such kit exists. If the first transition is worked out case by case inside one partner's LOI, every later team needs a partner again, and NAVORA scales as a supplier to incumbents | D-12 (B, sunset); D-38 T6, T7, T14, T17 (all first-time work); `aia` AUT-12 and hypothesis P-24 (shared regulated services); `lca` 20:48 (licence-bound roles stay per provider) | (1) Every output of the first transition (C's licence file, Leistungsauftrag request, tariff route, training-place arrangement, insurance, budget, legal-form templates, processor agreement, NAVORA set-up) is written as a **reusable provider kit**, with partner-specific parts marked. (2) A later owner package (not now): "may the second team found its provider directly from the kit, without a partner?", once the first C is admitted and P-24 has the adviser's answer. (3) Nothing is built now; the kit is documents | high (strategic: it decides whether NAVORA scales as an operating model or as a supplier) | issue #594 to `po` |

---

## 2026-10-27 13:55 CET · csa · Strategic fit, week 1

**Scope.** First `csa` run. Read: README *Roles*, *Strategy review*; COORDINATION; DECISION_PACKAGES; `decisions/INDEX.md`; OPEN_DECISIONS; NEXT_CAPABILITY; JOURNAL 2026-10-20 to 2026-10-27 13:45; the mandate; STRATEGY; this review; CARE_OPERATING_MODEL; AUTOMATION_REVIEW (baseline only, no `aia` finding yet); the *Decision summary*, *Recommended default* and *Owner approval required?* sections of every package `awaiting-approval: owner`; the G-1 appointment report. Nothing here edits a package, a row or the queue. No legal, clinical or tariff interpretation is mine: where one is needed it is cited to `lca` or `cra`, or written UNKNOWN.

**Changed this week (evidence: INDEX, JOURNAL):**
- decided by the owner on 2026-10-27: strategic direction; D-12 (B as an operating-model partnership, 12-month sunset, C prepared from month 0); D-34 (A plus C, clinical module as the target); the staged AI path (D-35 stages 0-3); D-37 opened as a track; the roles `aia` and `csa`. D-33 decided on 2026-10-26.
- still `awaiting-approval: owner`: 15 packages (D-22, D-18, D-29, D-11, D-9, D-4 final periods, D-7, D-8, D-1, SR-26, D-2, D-26, D-14, D-24, D-25), and D-36 since PO 13:35 (STR-16), plus G-1 (the Clinical Owner), which gates 9 packages `awaiting-approval: clinical`.
- queue: COND2 delivered (12:25) and accepted (PO 13:35); UX1, ADM2, UX2 approved; AIG1, ASM1, PLAN3 approved by PO 13:35 (*Next up* 3, 4, 6; PLANNED).

**Dimensions (columns *fit*):** T self-organised teams · O AI-assisted operations · P planning · Dc documentation · B billing preparation · I interRAI-supported care planning and governance · H independence from hierarchical operating models. `+` serves, `0` neutral, `−` harms.

### Strategic fit notes, one row per package awaiting the owner

| STR | Package | Fit | Lock-in risk | Challenge | Proposal (equal safety) |
|---|---|---|---|---|---|
| STR-1 | **D-11** Zurich, 2-5 municipalities in the partner's service area | T+ H+ (on `lca` 12:42 [Z1]: no fixed staffing percentage, so a small team-owned provider is licensable in Zurich); B 0; I UNKNOWN (`lca` question 5: whether "anerkannte Instrumente" bears on NAVORA). **Verdict: serves, with one condition** | **Medium.** Municipalities chosen only from the *partner's* service area tie the team-owned provider (C) to municipalities where the partner holds the service mandate. At the transfer the C provider serves the same clients in the same municipalities as its former host. Whether a new provider without a municipal mandate gets residual financing there is UNKNOWN (`lca` criterion 3, [K3] read for BE only) | none (adds no step) | Add to the owner's municipality choice one condition: **at least one pilot municipality where the residual-financing or mandate path for a new provider is known before the C file is submitted** (question for the Zurich adviser bundle, `lca`). Cost: one adviser question. Without it, the C transfer can be licensed and admitted and still not financed |
| STR-2 | **D-14** fee basis F3 (per active member per month) or F4 | B+ (volume-neutral: no gain from more hours or higher categories); T+; H **depends on who signs**. **Verdict: serves, with two changes** | **High.** Under D-12 B the partner pays the fee, so NAVORA's first customer is a traditional provider. An organisation-wide licence, exclusivity or a fee set per organisation would make NAVORA a supplier to the partner (the drift the mandate names) and would not carry over to C. Second: F3 charges a 20 % member the same as a 100 % member and rewards fewer members working more hours (`cra` 02:26, H-10); that works against part-time nurses joining a team | medium: none of the recommendation adds administration; the risk is the contract shape | (a) Ask the owner for F3 **with one term**: the fee is agreed **per pilot team**, transferable unchanged to the team-owned provider; no exclusivity and no organisation-wide licence with the partner. (b) Ask `lca` whether a **team-size band** variant of F3 (one fee per team per month by band, for example 1-4, 5-8, 9-12 active members) is as compliant as F3. It needs no new field (active count from LEAVE1), is neutral to part-time work, and keeps the small-team principle. The PO decides whether to put (b) to the owner |
| STR-3 | **D-29** qualification: option B, the member records evidence, a second person confirms "as someone the licence holder has authorised" | T+ (no central administrator step); H+; B+ (billing only on confirmed evidence). **Verdict: serves** | **Medium.** If the authorisation is kept per person by the partner, the partner's administration becomes the gatekeeper of every team, and at the C transfer every authorisation must be issued again | **medium:** a per-person authorisation list is an administration step whose patient-care benefit is already carried by the second confirmer. The licence holder's responsibility (`lca` 13:50) is a legal duty and stays; only its form is challenged | The licence holder authorises a **role** once, in its organisational policy ("a registered nurse of the same team with confirmed, unexpired evidence"), recorded as one versioned policy reference. At the C transfer the new provider's Leitung Pflege issues the same policy once. Whether a role-level authorisation satisfies the licence holder's duty: question for `lca` (UNKNOWN) |
| STR-4 | **D-26** production: no service-role key on the app host; invitations in Edge Functions | T+ H+ if approved. **The default A (a NAVORA operator creates every account by hand) is a central step:** once ADM2 ships, a team's admission by consent ends in a request to NAVORA. **Verdict: serves; time-critical** | low (the recommendation) | **medium, on the default, not the package:** manual account creation has no patient-care benefit; its safety benefit (no RLS-bypassing key on the app host) is kept by the recommended Edge Function | Escalate D-26 in the same owner bundle as the G-23 release gate of ADM2, so the team's admission works without NAVORA in the loop before the first real team (sequencing, below) |
| STR-5 | **D-22** valid medical order: care A/C without order with a recorded GP information step; billing only on a signed order issued before the visit | T+ (ORD1 renews without chasing the GP); B+ (billing integrity); Dc 0. **Verdict: serves** | low | none: the GP information step has a care-coordination benefit and is already automated as one `inform_gp` task (ORD0, IMPLEMENTED) | none beyond the bundle: it needs a legal adviser, like D-18, D-9, D-4 and D-25 (below) |
| STR-6 | **D-18** tariff time rules: exact minutes and estimate (C), contract as versioned reference data (A), after D-11, D-12 | B+; T 0. **Verdict: serves** | **Medium.** `lca` (on D-22): the tariff contract follows the admitted provider and its association membership. The partner's contract under B is not the C provider's contract | none | Keep option A **keyed by the provider's contract**, never by an organisation setting, so that the C provider's own contract is a new version, not a rebuild. Engineering confirms in its D-18 section (`eng`; currently drafted by po). No new owner question |
| STR-7 | **D-9** legal basis at intake, option D protective variant | T+ (REF2, the horizon-2 wedge, needs it); H+. **Verdict: serves** | **Medium.** `lca` (D-12 note 3): clients move to a new provider only with each client's consent. At the C transfer every client of the pilot team needs a consent step | none | Ask `lca` (question only, no rule): can the information given to the client at intake already name the team and the planned change of provider, so that the transfer consent is a confirmation rather than a new procedure? UNKNOWN until answered |
| STR-8 | **D-4** audit-log final periods | 0 on every dimension. **Verdict: neutral** | low; at the C transfer the retention duty of the old controller continues (UNKNOWN) | none | Add "retention and audit extract at a change of provider" to the adviser bundle (`lca`) |
| STR-9 | **D-2** staging now; production on the same stack, gated by the `lca` check including the AI processing location | O+ (hosting and AI cleared once, per review §2). **Verdict: serves** | low | none | none |
| STR-10 | **D-1, SR-26, D-7, D-8** live-project facts, key rotation, foreign table, ruleset, merge to `main` | 0 on the dimensions; precondition for every real-data gate. **Verdict: neutral, urgent** (D-1 marked urgent since 2026-10-24) | none | none | One owner session for all four, in the packages' order (D-1, SR-26, D-7, D-8). They cost minutes and nothing strategic waits on them except time |
| STR-11 | **D-24** nursing homes: A now; B (one ward, organisational change only) after the timing condition; C after a licence and D-34 | T+ H+ (design target removes the ward leader, keeps every licence role); I: the LTCF licence is a second interRAI licence conversation. **Verdict: serves** | **Medium.** Option D (partner with the home's LTCF vendor) makes NAVORA an add-on to the home's existing system: the supplier role in the sector where hierarchy is heaviest | none | (a) Owner approves A as recommended and records **D only as a fallback**, never the default entry route. (b) The LTCF licence question joins the **same** interRAI conversation as D-36/D-37 (HC), so there is one licence strategy, not two |
| STR-12 | **D-25** nursing-home leadership rules (only once D-24 moves past A) | T+ H+. **Verdict: serves** | low | none: every role the licence names stays (legal duty); only the ward leader's operational work moves | Prefer option D (ask the canton): an answer from the canton can be reused for every later home in that canton; a legal opinion is reused less easily. Not urgent |
| STR-16 | **D-36** interRAI licence scope: the owner provides the licence terms (a fact; PO 13:35, escalated after this section was drafted) | I+ (it gates D-37's final decision and the verification of six interRAI reference sections); T 0. **Verdict: serves; time-critical for dimension 6** | **Medium.** If the terms are those of a licence held by the partner's tool vendor or by the partner, NAVORA's interRAI route depends on the partner, and the C provider would need its own licence | none | Provide the terms together with a short statement of **who holds the licence** (owner, partner, or tool vendor), and ask `lca` in the same reading whether a team-owned provider can use the same route (STR-11: one licence conversation for HC now and LTCF later) |
| STR-13 | **G-1** the Clinical Owner: route B (independent, part-time mandate now) with the partner's nursing management co-signing at go-live | H+ **strongly** (route A would tie NAVORA's clinical rules to one partner and break at the C transfer); T+; I+ (D-37 intervals and triggers need it). **Verdict: serves; the single largest unblocker** (9 clinical packages and D-37) | low with B, high with A | none: the co-signature is the licence holder's duty (G-1 report, `lca` to confirm), not administration | The co-signature is given **per version of the rule set**, once, not per rule change; the C provider's Leitung Pflege co-signs the same version at the transfer. Ask the owner for G-1 **before** any other package in the pilot bundle |

### Challenge on the decision process (challenge duty)

| STR | Added | Patient-care benefit shown | Evidence | Leaner alternative at equal safety | Severity |
|---|---|---|---|---|---|
| STR-14 | Repeated re-checks and addenda on packages that already wait for a person: hourly PO entries "no new evidence", package addenda that leave the ask unchanged, owner asks spread over 15 packages of 14-54 KB each (472 KB together) | **none shown** for the repeat work: the safe default is already in force while a package waits, and the owner's question does not change | 83 journal lines "no new evidence" since 2026-10-24; 141 commits touching `decisions/` since 2026-10-20 out of 1,177 in total; the 15 owner packages total 472 KB (D-22 54 KB, D-4 51 KB); outside them D-23 is 132 KB and D-3 94 KB; the INDEX *Last change* cell is one paragraph of about 23 KB | (1) A package at `awaiting-approval` is **frozen** until new evidence or a person's answer, and the run writes nothing about it. (2) The owner gets **one page** with three bundles (below), each ask one line, linking the packages. (3) The PO keeps the INDEX *Last change* cell to the newest change; git keeps the rest. Safety is unchanged: every safe default stays in force and no package is decided by this | **high** (issue #540) |

**Proposed owner agenda (for the PO to adopt or change; `csa` does not escalate):**
1. **Now, one session, minutes each:** D-1 → SR-26 → D-7 → D-8 (live-project hygiene); **G-1** (name the Clinical Owner, route B). Strategic cost of further delay: every real-data gate waits on D-1, and 9 clinical packages plus D-37 wait on G-1.
2. **Pilot foundation, one decision meeting:** D-11 (with STR-1), D-2 (staging spend), D-26 (with STR-4), D-29 (with STR-3), D-14 (with STR-2); the partner's name and a Zurich legal adviser; the interRAI licence terms (D-36).
3. **Only once a legal adviser is named or a trigger holds:** D-22, D-18, D-9, D-4, D-24, D-25. Naming **one Zurich legal adviser** answers questions in at least six packages (D-22, D-18, D-9, D-4, D-25, and D-11/D-12 question 1).

### Drift check of the week

- **No hierarchy step accepted this week.** ADM2 (approved) replaces an administrator step with the team's consent; its remaining employer step ("Vertrag erfasst") records a contract fact and carries no judgement field (ADM2-6). Aligned.
- **Supplier-role risk, OPEN:** D-12 is decided as a partnership with a sunset, but the terms that make the sunset real are not yet written: client consent at transfer, the C provider's own tariff contract, municipal financing, the fee contract party, and what the partner gains from incubating a team that leaves. If the partner's letter of intent is signed without them, the sunset depends on the partner's goodwill. This is a **strategic finding** (STR-15, below), raised to the PO as an issue.
- **AI and interRAI: now staged in the queue, no drift.** PO 13:35 approved AIG1, ASM1 and PLAN3 (*Next up* 3, 4, 6, after UX1 and ADM2). Dimensions 2, 3, 5 and 6 now have items; dimension 4 (documentation) has none before stage 2, as the staged path intends. Checked against the challenge duty: PLAN3-5 and PLAN3-9 let the team confirm the whole proposal at once or change single lines, so no confirmation burden is added; AIG1's "no accept-all" applies only to listed fields (D-17 part 3). Aligned. Stage 1 AI can only start after 3 stable pilot months, and the pilot has not started, so every week of delay on bundles 1 and 2 moves stage 1 by a week.

### Strategic finding

| STR | Finding | Evidence | Proposal | Severity | Route |
|---|---|---|---|---|---|
| STR-15 | **The C transfer has no written terms before the partner is named.** The 12-month sunset is decided; how clients, records, the tariff contract, municipal financing, the fee contract and the team members' employment move to the team-owned provider is not | D-12 owner decision 2026-10-27; `lca` D-12 notes 3 (no licence transfer; client consent), D-22 (contract follows the admitted provider); STR-1, STR-2, STR-6, STR-7 | The PO prepares a **package on the transfer terms of the partnership letter of intent**, before the owner signs one: (1) client information and transfer consent (`lca`); (2) the C provider's own tariff contract and association route (`lca`, D-18); (3) municipal financing (STR-1); (4) the fee agreed per team and transferable (STR-2); (5) whether team members' employment contracts with the partner may restrict joining the C provider (`lca`, UNKNOWN); (6) what the partner receives for incubating the team (owner: partnership). Owner-level (partnership) | high | issue #539 to `po` |

---

## Owner decisions on this review (2026-10-27)

The owner approved:
- the strategic direction as recorded;
- D-12 as revised;
- D-34 (A plus C, with the clinical module as the long-term target);
- the staged AI roadmap;
- D-37 as a strategic decision track, with expert review and licence clarification before the final decision;
- interRAI as a core clinical foundation;
- both role mandates, and the creation of both roles.

**Owner clarification:**
- NAVORA software is not merely a management tool; it is a core component of the operating model.
- AI should ultimately remove administrative burden and enable teams to organise themselves.
- Pilot safety requires a staged approach, but the long-term vision is reflected in every strategic decision.
- The partner organisation is a pilot vehicle, not the destination.

From now on, the strategy is kept in [`STRATEGY.md`](STRATEGY.md) by the Chief Strategy Architect.

## 0 The owner's strategic direction (2026-10-27), recorded

> NAVORA software is not merely a supporting tool for traditional care organisations. It is a core part of the operating model itself. The objective is a new care-delivery model that enables self-organised nursing teams with minimal hierarchy and significantly reduced administrative effort; the software platform is the foundation that makes this possible.

**Principles**
1. Self-organised teams remain a core principle.
2. Administrative work is automated wherever safely possible.
3. Planning, documentation, billing preparation and operational coordination are increasingly assisted by AI.
4. interRAI becomes an important clinical foundation for care planning, continuity, reassessment and governance, within licensing and regulatory limits.
5. Future recommendations are evaluated against the long-term vision, not only against the fastest path to a pilot.

**How the PO reads "AI-assisted" (consistent with `CARE_OPERATING_MODEL.md`, *AI-first means graph-first*).** The owner's direction confirms the design order already in force and turns it into a planned path:
1. work that exists only because information is fragmented **disappears** through the care graph;
2. rule-shaped work is **automated** by tested rules;
3. drift is **monitored**;
4. **AI agents** take the unstructured edges (letters, speech, free text) and **draft** for people;
5. people keep judgement, accountability and the relationship.

The direction is accepted in full. What was missing was a **staged path with entry conditions**, so that the pilot rules (D-34 statement v2, D-35 rule A) read as the first stage of an AI-assisted model, not as its limit. Section 3 proposes that path.

**What does not change:**
- Patient safety is a precondition.
- No agent output enters the record without a named confirmer.
- A clinical rule is approved only by the Clinical Owner (D-27).
- Safety signals stay deterministic.
- No per-person performance scoring.

---

## 1 Verdict per dimension

Scale: **strong**, **partial**, **weak**, judged against the long-term vision, not the pilot.

| # | Dimension | Today (IMPLEMENTED unless marked) | Verdict | Largest gap | What closes it |
|---|---|---|---|---|---|
| 1 | Self-organised care teams | Team decides on offers (J2), plans from the care plan (PLAN2), covers (COVER1), handles absence (ABS1), hands over without a meeting (HAND1); returning clients return to their team (RET1); Operations is an exception service (OPS1). Team admission by consent: ADM2 *Next up* 3 (PLANNED) | **strong** | Hierarchy steps that remain: a coach or admin lifts a quality hold (D-16, OPEN); the licence holder's nursing management sits above the team under D-12 B | D-16 option B (team RN lifts) at G-1; D-12 revised (§2) |
| 2 | AI-assisted operations | Deterministic exceptions and safety signals (OPS1, SIG1, SIG2), escalation rules, measures from events (AN1, AN2). No AI service (D-35 A) | **partial**: automation strong, AI absent | No AI governance infrastructure (suggestion ledger, evaluation harness, stop rule) exists, so no agent can be introduced safely even on synthetic data | **AIG1** (proposed, §4): the governance layer, built on synthetic data, no AI service |
| 3 | AI-assisted planning | Visits generated from the care plan (PLAN2); cover offers (COVER1); team decides. No optimisation of day order, travel or continuity | **partial** | No planning proposal: the nurse or team still orders the day and balances continuity and travel by hand | **PLAN3** (proposed, §4): day-plan and continuity proposal by a deterministic optimiser (agent A3, level L), team confirms |
| 4 | AI-assisted documentation | Structured visit lifecycle and door facts (DOOR1), signed reports with countersignature (F-series, D-10), corrections (F6). Report text written by the nurse | **weak** | Every drafting agent (A7 dictation, A9 report drafter, A8 intake extraction) is level G or H: it needs D-34's module route, D-35 B or C and the Clinical Owner | Short term: documentation by exception from events (no AI, Transformation Report §6.5). Long term: the qualified clinical module (D-34 C, §3 stage 3) |
| 5 | AI-assisted billing preparation | Billable facts derived continuously from signed visits; monthly revenue preview (J5); billing hold (QG1) | **strong** foundation | No invoice draft and no insurer-dispute support (agent A4, level L), because the tariff contract (D-18) and the licence holder (D-12) are open | A4 as deterministic invoice draft after D-12/D-18; AI only for dispute letters (stage 1) |
| 6 | interRAI-supported care planning and governance | Nothing: D-13 B (po-decided 2026-10-25) is instrument-neutral and **not built**; interRAI references in six packages are name level, UNKNOWN until verified (D-36) | **weak**, and **in tension with the owner's direction** | D-13 treats the instrument as the provider's choice; the owner now wants interRAI as NAVORA's clinical foundation | **D-37** (new owner package, §2) and **ASM1** (proposed, §4) |
| 7 | Long-term independence from hierarchical operating models | Care model and challenge table remove dispatch, scheduling administrators, intake coordinators, station leadership by design. But the pilot recommendation (D-12 B) places the team inside a traditional provider | **partial** | The path from a partner's licence to team-owned providers is a fallback, not a plan | D-12 revised (§2): partnership with a sunset, and the team-owned provider prepared from day 1 |

**Overall:** NAVORA is strong where the care graph and deterministic rules already replace coordination: teams, planning from the care plan, billing facts. It is weak where the vision needs AI on clinical text and interRAI, because those cross regulatory lines that the current safe defaults hold on purpose. The gap is not a wrong direction; it is a missing **staged path** across those lines, and two strategic decisions the owner has not yet taken: the clinical-module ambition (D-34) and interRAI as foundation (D-37).

---

## 2 Decision packages re-evaluated against the vision

| Decision | Recommendation before | Re-evaluated against the vision | Change |
|---|---|---|---|
| **D-11** pilot canton | Zurich (Medium) | Zurich also fits the long term: the licence guidance (September 2025) sets no fixed staffing threshold, so a **team-owned provider** can be licensed there with a nursing lead, a deputy, insurance and CIRS. Zurich is a credible home for the C model, not only for a fast B. | **Unchanged**, reasoning strengthened |
| **D-12** licence holder | B, C as fallback after 8 weeks; A rejected | B alone risks embedding the team in the partner's hierarchy and makes NAVORA a supplier to the old model, against principles 1 and 7. C alone is the slowest. **Revised recommendation:** **B as an operating-model partnership with a sunset**: (i) the partner runs the pilot team **on NAVORA as its operating system** (planning, coordination, cover, quality events, billing facts; no parallel dispatch or scheduling in a legacy tool; the needs assessment stays in the partner's recognised tool until D-37); (ii) term of at most **12 months** for the pilot team; (iii) the **team-owned provider (C) is prepared from month 0**, not only as a fallback: nursing lead and deputy identified inside the team, licence file drafted, so the transfer can happen when the pilot measures are met; (iv) the four existing conditions stay; (v) C carries `lca`'s five conditions (12:42), the first being that NAVORA holds **no control** over the team-owned provider. Licence and OKP admission are two procedures of about eight weeks each, so about four months, which is why C is prepared from month 0. A stays rejected. | **Changed**: B with sunset and C in parallel (owner ask updated) |
| **D-2** hosting | Staging now; production gated on the same stack | AI-assisted operations need an AI processing location that the same legal check covers. **Added:** the production `lca` check also covers the AI service's region and processor chain (D-35 B), so that hosting and AI are cleared once, in CH or the EU. | **Extended** |
| **D-13** assessment instrument | B, instrument-neutral record (po-decided) | Conflicts with principle 4: an instrument-neutral record keeps interRAI outside NAVORA. B's record is still the right first build (it is needed in every option). | **D-13 B stays as the first build; the strategic question moves to D-37** |
| **D-34** medical-device status | A plus C (module rule), awaiting owner | The vision needs AI documentation drafting and interRAI-based care-planning support. Both are level H (they interpret clinical content). They are only possible inside a **separately qualified clinical module** (C). So the owner's direction **implies** answering D-34 with "A plus C, with the clinical module as a stated target". The core stays non-device; the module carries the clinical intelligence and its own conformity route. | **Strategic answer recommended**: the owner approves A plus C **and** the module as a target (horizon 2) |
| **D-35** AI services | Rule A for the pilot (no client or staff data to any AI service) | Rule A is right as **stage 0**. Without stated exit criteria it would read as the end state. | **Addendum**: staged exit path (§3); a new owner package once a provider is named |

### D-37 (new, owner): interRAI HC as NAVORA's clinical foundation
**Question:** should NAVORA designate interRAI HC as its clinical foundation for care planning, continuity, reassessment and governance in home care, and through which licence and integration route? **Recommended default (PO, Medium-Low until D-36):**
1. **Yes, as the designated target instrument for home care.**
2. **Route:** integrate with the licensed Swiss tool the provider uses (D-13 option A). Assessment results (date, assessor, problem areas the tool reports, the assessor's signed care-planning conclusions) enter NAVORA as **signed facts from the licensed tool**. **NAVORA computes no scale or CAP itself** until the clinical module (D-34 C) and the licence allow it.
3. **Uses in NAVORA, in order:**
   - (a) reassessment due dates and significant-change prompts, with the interval and triggers set by the Clinical Owner;
   - (b) care-plan structure by problem area;
   - (c) continuity (the primary nurse sees the change since the last assessment);
   - (d) governance (aggregate quality indicators per team, never per person, after the licence and MQI-like definitions are cleared).
4. **Preconditions:**
   - D-36 (licence scope, `lca`);
   - D-12 (which provider and tool);
   - the Clinical Owner (G-1) for intervals and triggers;
   - D-34 for anything computed.

Package: [`../agents/decisions/D-37.md`](../agents/decisions/D-37.md).

---

## 3 The staged AI path (proposal; D-35 addendum)

| Stage | When | What runs | Data | Device level | Entry conditions |
|---|---|---|---|---|---|
| **0 Foundation** | now | AI governance layer (suggestion ledger, provenance per value, evaluation harness, stop rule, scope inheritance) built and tested; deterministic L automations (A1 referral completeness, A6 control health, PLAN3 optimiser, A4 invoice draft as rules) | synthetic only | L | none beyond the queue (D-35 A holds) |
| **1 Administrative AI** | pilot, after 3 stable months | L agents with AI where input is unstructured: A2 order-renewal request, A4 insurer-dispute letters, A5 compliance evidence pack; planning assistant explanations | staff and administrative data, minimised; no clinical free text | L | new `owner` package naming provider, model region (CH/EU) and contract; `lca` conditions 1-10; DPIA; partner's sub-processor approval |
| **2 Documentation assistance, low risk** | after stage 1 evidence | A7 dictation to entry (the nurse's own words, no interpretation) | the nurse's own dictation (D-35 term 10) | G (adviser to confirm) | regulatory adviser on G; Clinical Owner list of no-accept-all fields; stage-1 correction rates below threshold |
| **3 Clinical module** | horizon 2 | A9 report and handover drafter, A8 intake extraction, A10 care-plan review proposer, interRAI-based care-planning support | clinical content | H, as a separately qualified module (D-34 C) | owner approves the module target (D-34); conformity route; Clinical Owner; D-37 licence; evaluation evidence from stages 0-2 |

**Never, at any stage:** AI triage of P1 safety signals; per-person performance scoring; automatic coding or care-plan change; a general copilot across all data; unconfirmed record entries (AI Operating Model Review §7).

---

## 4 Roadmap: what should change

The queue in `NEXT_CAPABILITY.md` (COND2 delivered, then UX1, ADM2, UX2) supports dimensions 1 and 7 (ADM2) and adoption (UX1, UX2). It has **no item for dimensions 2, 3, 4 and 6**. Proposed briefs, PO drafts. The PO approves them in its next cycle **unless the owner objects**; none needs a legal or clinical decision for its synthetic-data build.

| Proposed | Capability | Dimension | Why now | Gate |
|---|---|---|---|---|
| **AIG1** | AI governance foundation: suggestion ledger (append-only), provenance per value ("vorgeschlagen von / bestätigt von"), "not found" explicit, no accept-all on listed fields, correction-rate measure per agent and field (never per person), stop rule, evaluation harness on synthetic cases | 2, 3, 4, 5 | Every later agent needs it; building it first makes stage 1 a configuration step, not a project. No AI service, no real data | none (synthetic) |
| **ASM1** | Assessment record and reassessment cycle: D-13 B with its five acceptance criteria; interRAI HC listed as the designated instrument in the reference list (D-37); "Neuere Bedarfsabklärung" marker; last-assessment date on the care plan; reassessment due display **only** once the Clinical Owner sets the interval | 6, 2 | It is needed in every D-37 option, and it closes the care graph's assessment gap (P-9) | due-date rule: Clinical Owner |
| **PLAN3** | Day-plan and continuity proposal: a deterministic optimiser proposes visit order and assignment inside the team, weighting continuity (same nurse), time windows, qualifications and travel; the team confirms or changes; every proposal goes to the AIG1 ledger | 3, 1 | Planning is the largest remaining manual coordination task after PLAN2; level L; replaces the scheduling administrator | labour rules: `legal` (existing Q) |
| later: **BILL2** | Invoice draft (A4 as rules) from J5 facts, for the licence holder's confirmation | 5 | After D-12 and D-18 name the contract | D-12, D-18 |

**Order after UX1 (proposed):** ADM2 → **AIG1** → **ASM1** → UX2 → **PLAN3** → BILL2. AIG1 goes before UX2 because it sets the pattern every assisted screen uses. UX2 follows, so the one shell already shows proposals and confirmations.

---

## 5 What the owner is asked

1. **Confirm the strategic direction as recorded in §0** (the PO has written it into `CARE_OPERATING_MODEL.md`).
2. **D-34:** approve "A plus C, with the clinical module as a stated target". The core stays non-device; the clinical intelligence goes into a separately qualified module.
3. **D-37:** approve interRAI HC as the designated target instrument, integrated through the provider's licensed tool, with nothing computed in NAVORA before the module (after D-36).
4. **D-12 (revised):** approve B as an operating-model partnership with a 12-month sunset and the team-owned provider prepared from month 0.
5. **Roles:** approve the mandates for the AI & Automation Architect and the Chief Strategy Architect ([proposal](../agents/reports/ROLE_PROPOSALS_AIA_CSA.md)), then create their schedules.
6. **No objection needed** for AIG1, ASM1 and PLAN3. The PO approves them next cycle unless the owner objects.

## 2026-12-14 18:37 CET · csa · Week 9: one hand-over for TEAM, a staging stall the app cannot fix, AI missing from the written order

Read on `recovery/main` `c1ecabb2` (Blueprint 3.2.152, Handbook V2.2 unchanged, `FOUNDER_DECISIONS.md` version 142). Period: 2026-12-12 23:44 to 2026-12-14 18:37 (scheduled weekly run; the 2026-12-12 run was started by hand). No package entered `awaiting-approval: owner` (`decisions/INDEX.md`, last change 2026-11-25; no change to `decisions/`, `OPEN_DECISIONS.md` or `DECISION_PACKAGES.md` in the period); frozen packages untouched (README rule 9). The notes below cover FE-166, FE-167, the Blueprint change after STR-62 and the active block TEAM. Labels: IMPLEMENTED, PLANNED, OPEN, UNKNOWN. No tests run by `csa`.

### 1 Vision check of the active block TEAM (FE-153; FE-070 (7))

| Dimension | Verdict | Evidence |
|---|---|---|
| Self-organised teams | strong in design, **not accepted** | Merged as technical part-merges under FE-166, none accepted: FIELD-57014c C1+C2 (`7bef0544`), FIELD-57014d D1 (`29bdcf39`) and D2 (`ccbc0386`), FIELD-57014c-C4 (`c9bb604c`), TEAM-ACC-FIX (`67d517c4`), plus CI and smoke repairs (CI-RED-1213b, STG-SMK-P23-LINE, STG-DRYRUN-RETRY, E2E-ADM1-RESTORE, SMK-P24). `ABNAHMEAKTE.md`: no new acceptance since 2026-12-07. |
| Planning | strong (rules), unchanged | No planning change in the period. |
| AI-assisted operations | **weak, now also unplaced in writing** | *Active now* 2026-12-14 17:39 lists the order after TEAM (FIELD-DEGRADE, FIELD-COVER-OVERLAP, E2E-CORR-VISIBLE, TEST-EMPTY, UX follow-ups, rest); AI1-F1 is not in it (STR-69). |
| Documentation, billing preparation | medium, unchanged | Nothing new. |
| interRAI | set aside (FE-085 (1)), unchanged | STR-44 trigger unanswered. |
| Independence from hierarchy | strong | No hierarchy step added in `/team` or `/field`. FE-166 removes per-part acceptances (less coordination, STR-66). |

**Where the two days went:** every merge was a load fix, a test instrument or a CI repair for the staging walk-through. The R6 evidence of 2026-12-14 (read by `po`, `NEXT_CAPABILITY.md` 12:39 to 17:39) shows four smoke reds, each after a committed write, no lost write; the stall-minute share was **7.4 % inside and 8.3 % outside** smoke windows over four days (`eng`, PLAUSIBLE), and stalls are instance-wide (cron «job startup timeout», pooler auth-query timeouts). The founder was asked twice to read the `navora-staging` dashboard (PO runs 2026-12-13 14:39 and 2026-12-14 04:39); no reading is recorded in *Active now* up to 17:39. Safety evidence is not traded, and this is not drift; it is the delivery risk named in STR-60, now with a measurement (STR-68).

### 2 Strategic fit notes (founder decisions and changes of the period; one row each)

| STR | Item | Fit | Lock-in risk | Challenge | Proposal |
|---|---|---|---|---|---|
| STR-66 | FE-166 «Teilmerges, eine Übergabe» (block TEAM accepted once, after all parts are built and tested) | **serves** dimensions 1 and 7 indirectly: one acceptance instead of a review per part removes PO and gate coordination without touching any safety rule (FE-070/071, gates, `ci-repeat` 10/10 unchanged) | low: risk concentrates in one hand-over; a defect found at acceptance can sit under several merged parts | none (removes coordination) | keep the per-part evidence lines the PO already writes, so the single acceptance can name which part carries which proof. No action needed. |
| STR-67 | FE-166 and FE-167 recorded from a founder message **relayed by `eng`**, «vom PO nicht selbst gehört»; FE-167 widened the scope of `eng`'s own package C4 | neutral for the vision; a flat channel (founder to builder) fits a team-led model | medium for **auditability**: two founder decisions within five hours reached the record through the role whose scope they changed; the record depends on `eng`'s quotation. The PO marked both and kept the gates (`cra` on ADR-164), so no safety rule was bypassed | no administration added; the form is lean, only the confirmation is missing | one line in the next Friday report: «FE-166 and FE-167 recorded as relayed by `eng`; please confirm or correct». No new process, no extra approval step. |
| STR-68 | Staging stalls continue under FE-165 «erst ohne zusätzliche Kosten» (follow-up to STR-60) | as STR-60: serves frugality, harms pace | **medium, rising**: the measured stall share is about the same inside and outside smoke windows, so the stalls are not caused by the app's load (PLAUSIBLE, cause UNKNOWN); app-side packages (57014a to d, C4) cannot remove an instance-level stall, and TEAM R6 depends on it | challenge on sequence, not on the decision: two «Run now / read the dashboard» requests to the founder are open, and the next package order still adds app-side work (C5 conditional, FIELD-DEGRADE) | STR-60's stop rule now has a concrete trigger: (1) the founder's free dashboard read first; (2) if it shows the compute or IO budget exhausted, a **time-boxed** staging upgrade for the R6 window only, its cost recorded under BM-22 as Phase A running cost; (3) otherwise `eng` names the instance-level cause before any further load package is placed. Cost is the founder's; `csa` sets no amount. |
| STR-69 | AI1-F1 is absent from the written order after TEAM (*Active now* 2026-12-14 17:39); FE-166 (c) lets `eng` take no topic outside TEAM until the hand-over | **harms** dimension 2: FE-091 (5) asks the PO to plan the first real AI visibly, with «Platz in der BK-Reihenfolge» and «Zeitfenster»; the order now has neither | **high for the vision**: M4 (2026-12-18) passes this week without a model step; with five product packages written ahead of it, the first model measurement (H-1, H-4) moves past M9 by default | not an administration challenge; a drift finding (AI postponed without a stage). STR-57 was re-escalated once on #2287 (STRATEGY §9 rule 5); this is new evidence, not a second re-escalation | the PO writes AI1-F1 into the order after TEAM with a position and a target week (synthetic data, D-35 rule A unchanged, `aia` AUT-344 prerequisites), **or** states in the Friday report that M9 is planned without a measured AI step. Either answer closes STR-57 and STR-69. |
| STR-62 | Blueprint 3.2.152: status cells of module 1 in §4 and Annex A §4 now read «feste Regeln … KI-Modell OPEN» | serves honesty of the business case | none | none | **closed** by `csa`. Hint outside my field: §8 row «3 · B3 Team- und KI-Planung … IMPLEMENTED» still reads as a model; `po` may align it at the next §8 edit. |

### 3 Drift check

- **AI postponed without a stage** (STR-69, with STR-57): evidence above. Severity high for the vision; no patient-safety effect.
- **Pace set by staging load** (STR-68): evidence above.
- **Hierarchy or supplier role:** none added in the period. FE-166 lowers coordination.
- **Decision channel** (STR-67): auditability, not hierarchy.

### 4 FE-079 sign-off

Blueprint 3.2.152 changed my field (module 1 status in §4 and Annex A §4, after STR-62). Read §1, §2, Annex A on `c1ecabb2`: no further deviation found in my field; STR-62 closed. Sign-off **renewed without reservation** on #1279 (wording in the journal 2026-12-14 18:37). It sets no price and turns no example value or hypothesis into a fact.

### 5 What the PO should escalate

STR-69 (or its alternative line in the Friday report), STR-68 (the dashboard read and the time-boxed option, as part of the open STR-60 question), STR-67 (one confirmation line). Issue: #2600.

## 2026-12-28 18:39 CET · csa · Week 11: TEAM is almost built, the AI date still hangs on it, and the stall had a cause inside our own tests

Read on `recovery/main` `a2698ce2` (Blueprint 3.2.153, Handbook V2.2 unchanged, `FOUNDER_DECISIONS.md` version 193 and later PO rows up to FE-174). Period: 2026-12-14 18:37 to 2026-12-28 18:39 (the weekly run of 2026-12-21 left no `csa` file; this section covers both weeks). No package entered `awaiting-approval: owner` (no change to `decisions/`, `OPEN_DECISIONS.md` or `DECISION_PACKAGES.md` in the period); frozen packages untouched (README rule 9). The notes cover FE-168 to FE-174, the Owner Decision Board of the Friday report KW 52 (`FOUNDER_EXECUTIVE_REPORT.md`, 2026-12-25) and the active block TEAM. Labels: IMPLEMENTED, PLANNED, OPEN, UNKNOWN. No tests run by `csa`.

### 1 Vision check of the active block TEAM (FE-153, FE-171, FE-174; FE-070 (7))

| Dimension | Verdict | Evidence |
|---|---|---|
| Self-organised teams | strong in design, **not accepted** | FE-170 six packages merged by 2026-12-20; the 16 remaining follow-ups merged as one collection PR #3012 on 2026-12-26 22:39 after `uxa`, `cra`, `aia` `clear` (FE-174). `ABNAHMEAKTE.md`: no block acceptance since 2026-12-07; SMK-SCOPE-DOCS accepted 2026-12-28 10:39 as a CI instrument only. |
| Planning | strong (rules), unchanged | No planning rule changed; cover (COVER-OFFER-ONCE, COVER-BASE) counts honestly, 0 cover events on staging (KW 52 report §1.2). |
| AI-assisted operations | **weak, date tied to a moving event** | PO answer to STR-69 (journal `2026-12-14-1939-po.md`, part E): AI1-F1 «first week after the TEAM hand-over» (PLANNED). The hand-over moved by FE-170, FE-171 and FE-174; KW 52 report §6 names «KI-Pfad nach D-41» with no week. 0 model calls on staging (`eng`, KW 52 report). |
| Documentation, billing preparation | medium, unchanged | nothing new in the period. |
| interRAI | set aside (FE-085 (1)), unchanged | STR-44 trigger unanswered. |
| Independence from hierarchy | strong | No approval step, role or dispatch added in `/team` or `/field`. Readiness, pause and «Leistung beenden» texts tell the nurse what happened instead of routing her to an office. |

**Where the two weeks went:** KW 52 report §5: 23 Engineering PRs merged (previous week 61), 8 migrations, 0 block acceptances; `staging-smoke` on push 4 green, 123 red, 35 cancelled, 1 full green walk-through (2026-12-24). `eng` (KW 52 report §4): «die BK-Fenster im Januar sind praktisch verloren; die TEAM-Folgeliste wächst schneller, als sie sich leert». Since FE-174 the build list is closed; what is left in *Active now* (2026-12-28 16:39) is operation: SMK-GAP-DAYS window evidence → TEAM-FOLLOWUPS staging verification → READ-COST-3 acceptance steps (R1) → one Block TEAM acceptance record. Each of the first three needs a daily 06:00–13:00 window, so the remaining path is counted in days, not packages.

### 2 Strategic fit notes (founder decisions, Owner Decision Board items and changes of the period; one row each)

| STR | Item | Fit | Lock-in risk | Challenge | Proposal |
|---|---|---|---|---|---|
| STR-70 | FE-171 and FE-174 (TEAM fully built with all follow-ups; the last 16 in one branch, one PR, contract written with the code) | **serves** dimensions 1 and 7 at the end: one collection PR cut the contract → approval → build cycle (KW 52 §5: up to 18.5 h waiting per contract) to one approval at hand-over; all gates and `ci-repeat` 10/10 kept | **medium**: FE-171 widened the block to «alles inkl. Folgepunkte» without a closing rule; new findings from the window runs (SMK-GAP-DAYS steps 1 and 1b, AUT-465, AUT-466, READ-COST-4 named) still enter as TEAM items, so «complete» has no fixed end and M9 (2027-03-12, ten and a half weeks) has no recorded margin | no administration added; a scope finding | the PO writes one **closing line** for TEAM: from now on only (a) a defect that blocks R6 or `ci-repeat` 10/10, or (b) a patient-safety or privacy defect, enters TEAM; anything else becomes a named residual limit of the acceptance (FE-171 (d)) or a later block item. Plus a **target date** for the TEAM acceptance record (`csa` proposal: by M5, 2027-01-15) so that BK-g's latest start 2027-02-15 (STR-52) still holds. No safety rule changes. |
| STR-71 | AI1-F1 target «first week after the TEAM hand-over» (answer to STR-69) | **harms** dimension 2 while the hand-over has no date: an event-based target moved three times in two weeks without anyone deciding to move the AI | **high for the vision**: M4 (2026-12-18) passed without a model step; the first model measurement for H-1 and H-4 still has no calendar week, and Phase B would be decided on rules only | drift finding, not administration; STR-57 was re-escalated once (STRATEGY §9 rule 5) and STR-69 was answered, so this is a follow-up on the answer, not a new escalation | the PO turns the target into a **calendar week** (`csa` proposal: AI1-F1 starts in the week after the TEAM acceptance record, at the latest KW 4, 2027-01-18); if TEAM is not accepted by then, the PO puts a short package to the founder: «AI1-F1 as the next block before BK-g, or M9 without a measured AI step». Synthetic data, D-35 rule A, `aia` AUT-344 prerequisites unchanged. |
| STR-72 | FE-169 (no larger paid staging plan for now; build on instead of waiting for R6) and READ-COST-3 / FE-173 (cause narrowed to our own smoke backlog of about 1 280 open or future orders on one test account, and per-row reads in the home plan) | **serves** frugality and, now, pace: the cause was found inside the code and the test data, not bought away | low for cost; **medium for Phase B**: the stall was a **volume** effect, and a real nursing home also accumulates orders, shifts and history; no test shows Yunelora at the data volume of the Phase B home | correction of `csa`: STR-68 read the equal stall share inside and outside smoke windows as «instance-level, not app load» and concluded that app-side packages may not remove the blocker. READ-COST-3 shows the load came from data the app's own tests had piled up; my inference was wrong in its conclusion. FE-169 answers STR-60 and STR-68 for now | STR-60 and STR-68 **closed** by FE-169. New: before Phase B, the PO names one **volume measurement** at the size of the Phase B home (residents, shifts per day, months of history; all figures UNKNOWN until the home is known), synthetic data only, so the first real ward does not repeat the morning stall. READ-COST-4 (named, not placed) is the natural place. |
| STR-73 | Owner Decision Board KW 52: PO proposal «Signal (h)»: an `eng` comment starting with `Vertragsentwurf:` or `Frage an po:` becomes a PO run signal (FE-105 change, founder only) | **serves** dimensions 1 and 7 in the delivery process: a question waits one hour instead of up to a day; no approval step or role added | low: it adds one signal type, reversible | none (removes waiting, not safety) | `csa` supports **Ja**. Leaner at equal safety: none needed. Keep the signal limited to the two fixed prefixes, so ordinary comments do not wake the PO. |
| STR-74 | Founder decisions FE-168 to FE-174, all relayed by `eng`, «vom PO nicht selbst gehört»; three contradictions with older entries resolved by README rule 10 (FE-170, FE-172, FE-174) and one count mismatch (16 items, not 15, FE-174 (b)) | neutral for the vision | low: the KW 52 report §1.3 now lists the relayed decisions under that heading, so the founder sees and can correct them; this meets STR-67 in form | none | STR-67 **closed**. One small addition at no cost: when `eng` asks the founder by card to change the PO's order (as for FE-168), the card names the order it overrides; FE-168's card already did. No new process. |

### 3 Drift check

- **AI postponed without a stage** (STR-71, follows STR-57 and STR-69): evidence above. High for the vision; no patient-safety effect.
- **Scope without an end** (STR-70): TEAM grew from a block into «alles inkl. Folgepunkte»; the build list is closed since FE-174, the finding list is not.
- **Hierarchy or supplier role:** none added in the period.
- **Decision channel:** STR-67 closed (STR-74).
- **Contradiction with my prompt:** the prompt names Block BK as active; *Active now* names block TEAM (FE-153, FE-171, FE-174). I followed `NEXT_CAPABILITY.md` (README rule 10).

### 4 FE-079 sign-off

Blueprint 3.2.153 changed only §8 (row «3 · B3» status, after my hint in STR-62) and chapter 13; §1, §2 and Annex A are unchanged since my renewal of 2026-12-14 on 3.2.152. No renewal due; the sign-off of 2026-12-14 (without reservation) stands. It sets no price and turns no example value or hypothesis into a fact.

### 5 What the PO should escalate

STR-71 (a calendar week for AI1-F1, or the founder package if TEAM is not accepted by KW 4); STR-70 (the closing line and the target date for the TEAM acceptance record are the PO's own; no founder decision needed); STR-73 (support for the PO's own board item). The R1 founder step (secret `STAGING_SMOKE_PW_KUNDE2BS`, *Active now* 2026-12-27 11:39) sits on the critical path to the TEAM acceptance and, through STR-71, to the first AI step; `csa` asks that it stands as Founder Action 1 in the KW 1 report. Issue: #2600 (comment with STR-70 to STR-74).
