# NAVORA AI Operating Model Review

**Maintained by:** AI & Automation Architect (`aia`) from 2026-10-27 (owner). The staged AI path approved by the owner on 2026-10-27 is in [`STRATEGIC_ALIGNMENT_REVIEW.md`](STRATEGIC_ALIGNMENT_REVIEW.md) §3; findings go to [`../agents/reports/AUTOMATION_REVIEW.md`](../agents/reports/AUTOMATION_REVIEW.md).

**Author:** Product Owner (`po`) · **Date:** 2026-10-26 (Europe/Zurich) · **Requested by:** the owner ("Follow-up Review", after the [Transformation Alignment Report](TRANSFORMATION_ALIGNMENT_REPORT.md)) · **Status:** strategic review. It approves no build. It opens one decision (D-35, §9). **Repository state read:** `recovery/main` after #458.

**Question:** what does a care operating system look like when it is designed AI-first? The aim is not a better LTCF or interRAI workflow, but a superior operating system for self-organised care.

**Status labels:** IMPLEMENTED (exists, synthetic data only) · PLANNED · OPEN (needs a decision) · UNKNOWN.

**Superseded doctrine (`aia` 2026-11-03 14:40):** the design order of this review ("graph-first, agents at the edges", §1, §7) is replaced by the owner's AI-first method and its mandatory human-in-the-loop sequence in [`AI_FIRST_ARCHITECTURE_UPDATE.md`](AI_FIRST_ARCHITECTURE_UPDATE.md) §0 and §3 (PO #822, owner directives 2026-11-03). The controls in §8 and §12 remain in force and apply to every agent of the update's ten domains.

**Boundaries this review keeps.** It does not weaken them; it designs around them.
- No clinical, PAG, MQI or LTCF rule is invented, and no licensed instrument is reproduced (D-13 B, D-24).
- Any AI that **interprets clinical content** to produce information for an individual's care is D-34 level **H**. It lives in a separately qualified module, after the regulatory adviser's answer and the Clinical Owner's approval (D-34 module rule, [Intended Purpose Assessment](../agents/reports/D34_INTENDED_PURPOSE_ASSESSMENT.md)).
- No AI provider, model or hosting country is chosen yet (`ARCHITECTURE.md`: "Anbieter und Betriebsort OPEN"). Sending client data to any AI service is a data-protection and professional-secrecy question (DSG, StGB Art. 321 as raised by `lca` in D-12). It is OPEN and opened here as **D-35**.
- No control is removed without a parallel run (principle P-1, `CARE_OPERATING_MODEL.md`).

---

## 1. Answer in one page

**1. Most of the work an AI agent would "take over" should disappear instead.**
- Coordination, re-typing, chasing, checking and meeting about information exist mainly because information is **fragmented**: across people, shifts, organisations, paper and periodic projects.
- If NAVORA keeps one **continuously updated care graph**, that work is not delegated to an agent; it stops existing. The graph links every client, need, plan, visit, observation, decision, person, order, consent and outcome, with source, time and access scope.
- NAVORA is already most of that graph. About 60 tables hold the case, plan, visits, events, observations, reports, signals, quality events, orders, safety values, memberships, absences, cover, working days and billing facts (IMPLEMENTED).

**2. The AI-first order of design:**
- (1) **eliminate** the work through the graph;
- (2) **automate** what is rule-shaped with deterministic, tested rules;
- (3) **monitor continuously** what can drift: service delivery, data completeness, controls, agents, access;
- (4) use **agents** only where the input is unstructured (letters, speech, free text) or the output is a draft for human judgement;
- (5) keep **people** for judgement, accountability and relationship.

This order is safer, cheaper and more auditable than putting an AI agent in every former role. It also keeps most of the gain at device-risk level **L**.

**3. Agents are worth most at the edges of the graph**, where information enters from outside:
- discharge letters, GP orders, dictation;
- documents leaving for insurers, cantons and GPs;
- drafts of text that people still have to write.

Inside the graph, rules and monitoring usually beat agents.

**4. The new control layer is AI governance itself.** Every AI suggestion is recorded in an append-only ledger, which makes AI-assisted care more auditable than today's human-only care:
- input reference;
- model and version;
- output;
- who confirmed it;
- what she changed.

Every agent carries:
- its correction rate;
- the errors found later;
- a stop switch.

**5. What stays human, and is strengthened:**
- the registered nurse's assessment, judgement and signature (KLV Art. 8a as quoted in the NH report);
- the team's decisions;
- the Clinical Owner's rules (D-27);
- the licence holder's accountability;
- the GP's order (D-22);
- the client's consent and preferences (D-9);
- the relationship at the door.

---

## 2. The care graph

### 2.1 What it is
A continuously updated, provenance-carrying record of the client's care. Its nodes and edges are written by the work itself: a visit event, a signature, a decision, a release, an order. Nobody types them for reporting. Every node carries:
- **who** wrote it, **when**, from **which source** (nurse, client, relative, GP, hospital, system);
- its **version** (append-only; corrections link to what they correct);
- its **access scope** (team, cover, purpose-bound reader; RLS2, RLS3, AUD1);
- its **consent basis** where one is needed (D-9 g4).

### 2.2 What NAVORA already holds (IMPLEMENTED, synthetic data)

| Graph area | Tables (migrations) |
|---|---|
| Client journey | `partner_requests`, `cases`, `referral_links` (RET1), `case_lifecycle_events`, `case_tasks` |
| Matching and team decision | `matching_requests`, `match_candidates`, `team_decisions`, `response_deadlines` |
| Plan | `care_plan_items`, `plan_slot_skips`, `visit_plan_changes` |
| Visit | `care_visits`, `visit_events`, `visit_time_corrections`, `visit_status_notes` (incl. at-the-door fact) |
| Documentation | `visit_observations`, `care_notes`, `visit_reports` (versions, snapshot hash), `visit_report_returns`, `handover_shown` |
| Safety and quality | `safety_signals`, `signal_deliveries`, `signal_takes`, `exception_events`, `quality_events`, `quality_holds`, `case_safety_alert_values` |
| Doctor link | `case_gp_notices` (ORD0); order status and validity on the case |
| People and work | `team_memberships`, `member_profiles`, `member_absences`, `absence_releases`, `cover_events`, `member_access_events`, `working_day_versions`, `working_time_facts` |
| Money | `billable_facts`, `tariff_rates`, `billing_rules` |
| Trust | `audit_events`, `audit_read_log`, `change_log` |

### 2.3 What the graph still misses
None of these is approved; each names its gate.

| Missing | Why it matters | Gate |
|---|---|---|
| **Consents per recipient** (who may see what, for which purpose) | every cross-boundary read (cover, hospital, GP, relative) depends on it | D-9 g4 (`owner`) |
| **Structured medical order** (issuer GLN or ZSR, issue and effective date, services) | ends re-typing and chasing (ORD1) | D-22 (`owner`) |
| **Assessment reference** (instrument, version, assessor, link to the licensed tool, minutes) | a needs assessment as a fact, not a document | D-13 B (decided), brief not written |
| **External actors as nodes**: GP practice, hospital discharge unit, relative or contact | most phone coordination is with them | REF2, ORD1, D-9, D-17 (contact) |
| **Outcome events** (candidates only: falls, pressure injuries, unplanned admissions) | quality by outcome, not process | G-5, Clinical Owner |
| **Client voice** (preferences, concerns, visit-window wishes) | the client as an actor, not an object | D-9 |
| **Nurse-linked evidence to instrument items** (NH2′) | assessment as a by-product of care | D-24, licence |
| **AI suggestion ledger** | auditable AI | D-35 (§9) |

### 2.4 What the graph must never become in the core
- It is **not** a clinical inference engine: no derived risk, score, prognosis or need in the core (D-34 exclusion list v2).
- It is **not** a person-performance profile: never per nurse, only per team (AN1, AN2, WORK1).
- It is **not** an identity matcher across cases without an explicit, audited link (RET1).
- It is **not** readable beyond its scopes for "AI training". Any secondary use is only anonymised and aggregated, judged in the DPIA (D-12 condition 4).

---

## 3. Roles

Columns:
1. **Automate:** a deterministic rule or the system does it.
2. **Monitor:** watched continuously instead of reviewed periodically.
3. **Agent:** an AI draft that a named person confirms.
4. **Fragmentation:** does the part exist only because information is scattered?
5. **Care graph:** does it disappear when the graph is current?

The last column gives the D-34 level of the agent part (L / G / H).

| Role (home care · nursing home) | 1 Automate | 2 Monitor | 3 Agent (confirmer) | 4 Fragmentation? | 5 Gone with the care graph? | Stays human | Agent level |
|---|---|---|---|---|---|---|---|
| **Dispatcher / scheduling administrator** | visit series from the plan (PLAN2); release on absence (ABS1); team pull (J2) | uncovered, overdue, stuck visits (SIG1) | day order and route proposal (team) | **yes**: who is free, qualified and near | **yes** (IMPLEMENTED for home care; NH1 for shifts) | the team's choice when two options are equal | L |
| **Intake coordinator** | readiness check (J1); missing-item list back to the referrer (REF2) | referral completeness; deadline | **intake extraction** from discharge letters (receiving nurse) | **yes**: letter, phone and form hold the same facts | **mostly**: a structured referral removes re-typing; extraction only for paper | the receiving nurse's acceptance; consent questions | **H** (extraction of clinical facts); L for administrative fields |
| **Team lead / ward leader** | rosters, release, cover (PLAN2, NH1, COVER1) | team health (AN2 decision rules) | roster proposal (team) | **yes**: the lead is the place where information meets | **yes as a rank** | conflicts, conduct, hiring (team decision, D-20) | L |
| **Coach** | – | signals call the coach (OPS1, AN2) | team-health brief from aggregates (coach) | partly | partly | coaching itself | L (aggregates only) |
| **LTCF coordinator** | due dates (NH3) | evidence completeness per item (NH2′) | none needed if evidence is nurse-linked; a link **suggestion** agent only as a module | **yes**: the observation project exists because evidence is not continuous | **yes as a role** (pending licence acceptance, UNKNOWN) | the primary nurse's assessment and signature | L for dates; **H** for link suggestions |
| **LTCF supervisor** | completeness before signature (structural) | completeness, staleness, contradictions **in presence and dates** | coherence check of content (signing nurse) | **yes**: checks after the fact because evidence was collected apart | **largely** | clinical care planning with the team | L structural; **H** content |
| **LTCF expert / controlling** | evidence pack from the trail (NH6) | full trail, not samples | controlling-answer drafter (expert or licence holder) | **yes**: insurers ask because the evidence is scattered | **largely**; network expert remains | the expert's judgement in a dispute | L (assembles facts) |
| **Quality manager / steering group** | indicators from routine data (AN1, AN2) | decision rules mark crossings; balancing pairs (P-5) | explanation of indicator changes (team) | partly: indicators were compiled by hand | **the compilation yes; the learning no** | the team's improvement choice; the Clinical Owner's rules | L (aggregates); G for MQI computed from clinical items |
| **Billing back office** | facts from signed reports (J5); invoice draft | billing blockers (holds, missing order) | invoice dispute drafter (licence holder) | **yes**: re-collecting what was done | **yes** for preparation | the release of an invoice | L |
| **Data-protection officer** | reads limited by design (RLS2, RLS3); purpose-bound reading (AUD1) | unusual read patterns (exceptional reads only) | access-request extract drafter (DPO) | partly | partly | judgement on a breach; DPIA | L |
| **Operations (NAVORA's own)** | exceptions closed by their cause | untaken signals only (SIG1-5) | exception summary for the person on duty | **yes** for intake; partly for exceptions | **shrinks** to a fallback (P-3) | the fallback decision | L |
| **Discharge planner (hospital side)** | one referral to all eligible teams (REF2, J2) | the answer deadline | – | **yes**: phoning several providers | **yes** (REF2) | the discharge decision | L |
| **GP practice (external)** | prepared renewal (ORD1) | order expiry (OPS1) | renewal request drafter from the care plan (primary nurse sends) | **yes**: fax and phone | **largely** (ORD1, D-22) | the medical order | L ("NAVORA adds nothing clinical", ORD1) |
| **Primary nurse** | – | her own open work (signals, reports) | dictation-to-structured-entry; draft of the report text (she confirms and signs) | no | no: the role grows | assessment, judgement, signature, relationship | G (transcription); **H** (interpretive drafts) |
| **Licence holder / nursing management** | named duties as signals and records | untaken escalations; serious events | compliance evidence pack (licence holder) | partly | the line layer yes; the duty no | accountability | L |

---

## 4. Meetings

| Meeting | 1 Automate | 2 Monitor | 3 Agent | 4 Fragmentation? | 5 Gone with the care graph? | What remains |
|---|---|---|---|---|---|---|
| Daily handover (*Rapport*) | "since your last visit" (HAND1) | – | a **summary** of changes (next nurse). HAND1 deliberately does not summarise | **yes** | **yes** (IMPLEMENTED) | a call when a nurse wants to talk |
| Weekly planning meeting | PLAN2 | uncovered and overload signals | – | **yes** | **yes** | – |
| LTCF focus, planning and closing meetings (QSys pp. 4-5, as recorded in the NH report) | due dates; completeness list | completeness | – | **yes** | **yes**, except the resident's focus conversation | the conversation with the resident |
| Case discussion | the graph prepares the facts in advance | – | a case brief from the record (team) | partly | the fact-gathering part yes | the shared clinical judgement |
| Quality steering group | indicators | decision-rule crossings | indicator explanation | partly | the standing meeting yes | an occasional decision |
| Monthly pilot review | AN2 decision rules | crossings marked | – | partly | **yes** (IMPLEMENTED) | – |
| Team meeting about finances | J7 figures | – | – | **yes** | largely (after D-14) | decisions about the surplus |

---

## 5. Validation activities and controls

| Validation or control | 1 Automate | 2 Monitor | 3 Agent | 4 Fragmentation? | 5 Gone with the care graph? | Superior replacement, after a parallel run (P-1) |
|---|---|---|---|---|---|---|
| Countersignature of care-assistant reports | locks on signature (F7 hash); return path (F6R) | return share and latency (F6R-9) | a pre-check drafting questions for the countersigner (H) | partly | no: the risk is competence, not information | risk-based review (D-10 B, `clinical`) |
| Supervisor coding check | presence of evidence per item | completeness and dates | coherence of content (H) | **yes** | **largely** | structural completeness plus a sampled human check during the parallel run |
| Expert sample audit | full trail | 100 %, continuously | – | **yes** | **yes** | full traceability |
| Billing plausibility (back office) | facts only from final, unheld reports (J5) | blockers | dispute drafter | **yes** | **yes** | rule-derived facts |
| Time-correction approval | trail, original kept (F3) | correction share (AN1) | – | partly | no approver needed (never introduced) | trail |
| Hold lift by coach or admin | hold by rule (QG1) | open holds and their age | – | no | no | named role with reason; review after lift (D-16 B, `clinical`) |
| Data-protection log reading | impossible reads (RLS) | exceptional reads | – | partly | largely | design plus targeted signal |
| Consent check at intake | consent as a coded record (D-9 g1-g4) | expiry, scope | – | **yes**: consent on paper | **yes** once recorded per recipient | coded consent |
| Order validity check | order dates (J3, J5) | expiry (OPS1) | – | **yes** | **yes** with the structured order (D-22) | structured order |
| Qualification check | RN rules in the database (J3) | qualification state (D-29) | – | partly | partly | verified qualification (D-29) |
| **Control health** (are the controls themselves working?) | evaluator liveness (SIG2-11, IMPLEMENTED) | **every** scheduled rule, sender and job | – | – | – | **new:** one control-health view, extending SIG2-11 to PLAN2, COVER1, the billing build and the AI agents |
| **Agent quality** (new) | ledger of every suggestion | correction rate, later errors, drift | – | – | – | **new:** per-agent stop rule (P-6) |

---

## 6. Documentation activities

| Documentation | 1 Automate | 2 Monitor | 3 Agent (confirmer) | 4 Fragmentation? | 5 Gone with the care graph? | Agent level |
|---|---|---|---|---|---|---|
| Re-typing a referral | structured referral (REF2) | completeness | extraction from a letter (receiving nurse) | **yes** | **yes** for digital referrers | **H** |
| Visit times and states | events at the tap (F1-F4) | missing or implausible times | – | no | already gone | – |
| Visit report narrative | report from facts (F6, F7) | free-text share (P-2) | dictation to entry (G); narrative draft from facts and notes (H) | partly: proof of delivery is re-written | the proof-of-delivery part yes (P-2) | G / **H** |
| Handover notes | flag on an observation (`for_handover`) | – | summary across visits (H) | **yes** | the meeting yes; the summary is optional | **H** |
| Stable items documented again (LTCF, QSys p. 4) | "unchanged since" over existing evidence, if the licence allows (UNKNOWN) | staleness per item | – | **yes** | **yes**, if allowed | L |
| Coding the assessment | – | completeness | coding draft (NH4; RN signs) | **yes** | the collection part yes; the determination no | **H** (module) |
| Timesheet | day from events (WORK1) | confirmation gaps | – | **yes** | already gone | – |
| Monthly working-time export | – | – | – | **yes** | **yes**: the employer reads the record (challenge row) | – |
| Invoice and statutory statistics | from facts | – | – | **yes** | **yes** | L |
| Transfer summary to a hospital or nursing home | – | – | transfer draft (sending nurse) | **yes** | **largely**: a consented, scoped view of the same graph replaces the extract (D-9, D-3) | **H** for a draft; L for a scoped view |
| GP information ("Hausärztin informiert") | task from rule (ORD0) | open task | message drafter from recorded facts (primary nurse sends) | **yes** | largely (ORD1) | L if it only states recorded facts |
| Access request (client's own data) | one-command extract (D-4 r1) | – | – | **yes** | **yes** | L |

---

## 7. The agent catalogue: where agents are worth it

Each agent:
- drafts and never decides;
- runs inside the team's access scope (F0, RLS2, RLS3);
- writes every suggestion to the ledger (§8);
- has a named confirmer, a correction-rate measure and a stop rule.

The order follows value and risk: **L first**, because L agents need no clinical approval and no device qualification. They are still subject to D-35 if any client data reaches an AI service.

| # | Agent | Input | Output (draft) | Confirmer | Replaces | Value | Level | Gate |
|---|---|---|---|---|---|---|---|---|
| A1 | Referral completeness | structured referral | list of missing administrative items to the referrer | referrer | intake re-typing and phoning | 5, 1 | L (may be a deterministic rule, no AI) | REF2, D-9 |
| A2 | Order renewal | care plan, order, GP | renewal request (ORD1) | primary nurse | GP chasing | 5, 2 | L | D-22, D-9, D-35 |
| A3 | Roster and day plan | plan, windows, qualifications, labour rules | roster or day order proposal | team | scheduling administrator | 1, 4 | L | NH1, Q7 (location), `legal` (labour rules) |
| A4 | Billing and dispute | J5 facts | invoice draft; answer to an insurer question | licence holder | back office | 9, 5 | L | D-12, D-18 |
| A5 | Compliance evidence | audit trail, decisions, gates | evidence pack for canton, insurer, DPIA | licence holder | manual compliance work | 5, 7 | L | D-4, D-12 |
| A6 | Control health | job runs, deliveries, agent ledgers | "what is not working" list | Operations, admin | nobody does this today | safety | L (rules, no AI needed) | none (first PLANNED instance: J5-S catch-up and team count, B8; `aia` 2026-11-11 20:20, AUT-92) |
| A7 | Dictation to entry | the nurse's speech | structured entry in her words | the nurse | typing on a phone | 1 | **G** (transcription; adviser to confirm) | D-35, D-34 |
| A8 | Intake extraction | discharge letter | structured referral and safety values | receiving nurse | re-typing | 1, 5 | **H** | D-34 module, Clinical Owner, D-9, D-35 |
| A9 | Report and handover drafter | visit facts, notes | report text or handover summary | performing nurse; next nurse | writing | 1 | **H** | D-34 module, Clinical Owner, D-35 |
| A10 | Care-plan review proposer | observations, events, measured minutes | review proposal | primary nurse | calendar review | 6, 2 | **H** (L if it only shows facts) | D-34 module, Clinical Owner |
| A11 | Evidence link suggester (NH2′) | observations | suggested item links | primary nurse | coordinator's project | 1 | **H** | D-24, licence, D-34 module |
| A12 | Transfer drafter | the graph | transfer draft | sending nurse | transfer letter | 2 | **H** (prefer a scoped view, L) | D-9, D-3, D-34 |
| A13 | Demand pooling matcher (POOL1, PLANNED; added 2026-11-11 by `aia`, AUT-84) | team idle intervals from existing facts (plan, ABS1), QUAL1 state in context NH-EXT, released demand | matches shown to the named member, fixed published order | the named member, within the team's pooling mandate (AUT-83) | phone and agency chains for short-term cover | 1, 4 | L (a deterministic rule, kind `rule`, stage 0) | `po`, `cra` CGR-173, `lca` L-7 before real use |
| A14 | Order capture (BK-1a/b, PLANNED; added 2026-11-13 by `aia`, contract K-1, AUT-112) | the client's own words for one order, PLZ, level and tag lists | order fields «erkannt» with source span; shift type derived by rule | the client (per line for recognised slot, level and required-tag values) | retyping the need, the agency phone call | 5, 1 | L (`kind = 'rule'` parser in BK, stage 0) | `po`, `cra`, `lca`, `eng` (ledger scope ADR); model only after T-6 (AUT-115) |
| A15 | Offer ranking and reason (BK-3/BK-4, PLANNED; added 2026-11-13 by `aia`, contract K-2, AUT-113) | eligible teams from Engine 1 with their facts, the order's preferred tags and language, history with the client or institution, distance | order of eligible teams, reason line per team; never a record value | none for the order; the team decides on its own offer | a dispatcher choosing who to call | 1, 4 | L (published lexicographic rule, `kind = 'rule'`, stage 0) | `po` (criterion order), `cra` (continuity vs distance), `lca` (attributes) |
| A16 | Home roster planning (HD-3, PROPOSED; added 2026-11-20 by `aia`, AUT-171 to AUT-177) | the home's own plan (`institution_plan`): stations, shift types, minimum staffing as the home's data, grades, assignments, absences; for HD-3b the lead's own words, names replaced by request keys | HD-3a: copied week, valid draft and re-plan options (fixed rules, `kind = 'rule'`); HD-3b: soft criteria with source span, order of rule-made options with reasons | the home lead or planner, per criterion and per picked option; every write re-checked by `institution_assign_staff` | manual one-by-one rostering, phone round after an absence | 5, 1 | L (HD-3a stage 0; HD-3b stage 1, synthetic only) | `po`, `cra` (no refused person counted present), `uxa`; HD-3b after AI1, `lca` before real persons (staff data, D-35 rule A) |

**Agents not to build:**
- **Signal triage:** P1 signals stay deterministic and rule-based (D-28). An AI that re-ranks safety signals is H and less auditable than the rule.
- **Nurse performance scoring:** never per person.
- **Automatic coding or care-plan changes:** a person always confirms, and NAVORA never codes into a billing system by itself (NH report §5).
- **A general "care copilot" across all data:** it breaks the access scopes and the D-34 boundary at once.
- **Unconfirmed record entries** *(added by po 2026-10-26 16:20, D-35 `lca` 15:04 note 4 and condition 6):* no agent output enters the record without a named confirmer who can in fact reject it, with the source of each claim shown. No agent output is a decision.
- **A per-person view of confirmations** *(added by po 2026-10-26 18:10, D-35 `lca` 17:55 term 9):* the per-value confirmer is read per value, or through the AUD1 purpose reader for a stated audit; no reader, report or export aggregates confirmations, edits or rejections per person.
- **Dictation of a conversation** *(added by po 2026-10-26 18:10, D-35 `lca` 17:55 term 10):* A7 records only the nurse's own dictation, outside the client's presence, or with the consent of everyone present. A7 is not the first agent to use real data.

---

## 8. AI governance: the new control layer
PLANNED. Nothing here is built; D-35 decides the basis.

| Control | What it is | Why it is superior |
|---|---|---|
| **Suggestion ledger** | append-only row per suggestion: agent, model and version, input reference (no copy of the payload outside the scope), output, confirmer, edits, time | every AI influence on a record is traceable; today a human's influence is not |
| **Source per claim** | each drafted statement links to the entries it came from; unsupported statements are marked, not hidden | counters automation bias (H-03); follows the NH report rule "never codes without an entry" |
| **Forced attention on uncertainty** | the confirmer must act on each marked item; no "accept all" | confirmation is not a click-through |
| **Provenance per value** *(po 2026-10-26 18:10, `cra` D-35 2(a))* | an agent value is stored as a proposal (agent, version, input reference) and becomes record content only when a named person confirms it; the record shows "vorgeschlagen von … / bestätigt von … am …"; signing a draft is not confirming every value | the record says who stands behind each fact |
| **"Not found" is explicit** *(`cra` 2(b))* | "im Dokument nicht gefunden", never an empty or "keine" value; a safety field cannot be confirmed without the source open beside it | an omission never reads as "none" (H-03, H-20) |
| **No accept-all on safety fields** *(`cra` 2(c); scoped by field class in AIG1-5, see §12)* | fields that feed the safety alerts (D-17), the care plan or a medical order are confirmed one by one; the list is the Clinical Owner's (D-17 part 3) | the fields that hurt when wrong get the attention |
| **Correction rate and later errors** | per agent and field, per team; never per person (`cra` 2(e), `lca` term 9) | the agent earns its scope with evidence (P-1) |
| **Stop rule (P-6)** | an agent stops by itself when its correction rate or later-error count crosses its written threshold, or when its provider, region or model changes without review | no silent drift |
| **Evaluation on synthetic data first** | every agent is tested on synthetic cases before any real data | consistent with "synthetic only" until the gates |
| **Scope inheritance** | an agent reads only what its confirmer may read | no new access path (RLS2, RLS3) |
| **Provider and region** | chosen under D-35; data minimised before leaving the scope (`ARCHITECTURE.md`: minimisation → provider → schema → validation → human review → immutable approved state) | privacy by design |

---

## 9. Decision opened: D-35

**D-35 (package [decisions/D-35.md](../agents/decisions/D-35.md); decided by po 2026-10-26 18:10: option A as the pilot rule).** May NAVORA send client or staff data to an AI service, and on what basis? **Answer for the pilot: no.** B or C (provider, region, contract) is a later `owner` decision through a new package, on `lca` conditions 1-10 and the controls in §8.
- Covers provider and hosting country, processor terms, professional secrecy, consent or legal basis, minimisation, the suggestion ledger, and which agent levels (L, G, H) may run before which gates.
- **Safe default in force:** no client or staff data reaches any AI service; agents run only on synthetic data; L agents that need no AI are built as deterministic rules.
- Inputs: `eng`, `lca`, `cra`.

---

## 10. Explicit answers to the five questions, across the operating model

1. **Which part can be automated?** Everything rule-shaped:
   - planning, release, cover offers, deadlines, escalations;
   - billing facts, working time, completeness checks, consent and order validity;
   - evidence packs, statistics, extracts.

   Most of it is IMPLEMENTED or drafted. The rest waits for decisions (D-9, D-12, D-18, D-22), not for AI.
2. **Which part can be continuously monitored?** Service delivery (IMPLEMENTED), data completeness, staleness of evidence, the controls themselves (extending SIG2-11), agent quality, access, and team health through decision rules (AN2). **Not in the core:** a client's health condition (D-34: "Überwachung", level H).
3. **Which part can be delegated to an intelligent agent?** Drafting at the edges of the graph: referral and order requests, invoices and disputes, compliance packs, rosters (L); dictation (G); extraction, report and handover drafts, review proposals, evidence links, transfer drafts (H, module). Always with a named confirmer.
4. **Which part exists only because information is fragmented?**
   - re-typing, chasing, handover meetings, the observation project, "who documents what";
   - after-the-fact checking and sample audits;
   - transfer letters, monthly exports, compiled reports;
   - most of the intake and dispatch roles.

   On the PO's reading, this is the larger share of coordination and validation work. Its size is **UNKNOWN** and is measured in the pilot (hypothesis P-7).
5. **Which part disappears with a continuously updated care graph?** Everything in 4, once the missing nodes exist: consents, structured orders, assessment references, external actors, outcomes, client voice. **It does not remove:**
   - the nurse's judgement and signature;
   - the team's decisions;
   - the GP's order;
   - the Clinical Owner's rules;
   - the licence holder's accountability;
   - the relationship.

**Bottom line:** the AI-first care operating system is mostly a **graph-first** system. AI is the interface at its edges and the drafting help for people. The superior part is not that an agent does the coordinator's job. The coordinator's job, the meeting and the check stop being necessary, and every remaining control, human or AI, is continuous, complete and evidenced.

---

## 11. Proposals recorded

| # | Proposal | Where |
|---|---|---|
| P-6 | **Agent stop rule and suggestion ledger** before any agent touches real data | challenge row; D-35 |
| P-7 | **Fragmentation share hypothesis:** in the pilot, classify Operations and coordination minutes (AN2 events, Operations exceptions) by cause. If most are explained by a missing graph node (order, consent, external actor), the next brief completes that node before any agent is built | challenge row |
| P-8 | **Control-health view:** one list of every scheduled rule, sender and job that is not running, extending SIG2-11 | challenge row; brief when the first hosted environment exists (D-2) |
| P-9 | **Graph completion before agents:** the next capability briefs are, in order: the consent record (D-9 g4), the structured order (D-22), the D-13 B assessment reference, the external-actor nodes (REF2, ORD1) | `CARE_OPERATING_MODEL.md`; each waits for its decision |

---

## 12. Stage tracking and open control questions (`aia`)

The current state of each entry condition is in the newest section of [`AUTOMATION_REVIEW.md`](../agents/reports/AUTOMATION_REVIEW.md), §3 *Stage tracking*.

**Control question settled (AUT-1, #543; `aia` 2026-10-27 20:30):** how far does "no accept-all" (§8) reach?
- **PLANNED (approved brief, not built):** AIG1-5 as amended by po 2026-10-27 15:20 and 18:10, with `cra` CGR-78. The rule:
  - every proposed field has a class, `schedule` or `record`, and `record` is the default;
  - a bulk confirm is allowed only for `schedule` fields of level-L `rule` agents that are not on the Clinical Owner's list;
  - a bulk confirm is an unticked list with one tap per line, no "select all", and a confirm button that names its count;
  - each line is its own ledger confirmation, and the consuming command re-checks every line;
  - safety-alert, care-plan, order and assessment fields, and any field that sets a visit's date, time, team, minutes or category, can never be `schedule`.
- **First `schedule` field:** PLAN3 `responsible_user_id`.
- **Consequence for inferred values (AUT-7, closed):** an inferred visit time is a `record` value and is confirmed one by one (AIG1-3, AIG1-5; `cra` 17:35). Removing taps by inference therefore saves nothing at equal safety.

**Delivered rule proposers outside the register (`aia`, AUT-9):**
- WORK1 proposes the working day. Per-segment provenance (`from_proposal`) is IMPLEMENTED.
- It has no register entry, no correction-rate read and no stop rule. The PO decides after AIG1 whether to register it or exempt it, with `lca` on D-23 term (b).

**Assessed minutes as agent input (ASM1-1, ASM1-11; `cra` CGR-81, CGR-84; `aia` 2026-10-28 02:20):**
- **PLANNED (approved brief, not built):** ASM1 records assessed minutes per KLV category with the period they refer to, as entered or from the organisation's own list; no period list is hard-coded.
- **Control for A10 (care-plan review proposer) and any later agent reading these values:** no sum, difference or per-period conversion of assessed minutes against care-plan items, and no mark derived from them, until a brief with `cra` review allows it. Care-plan `planned_minutes` are per occurrence and `frequency` is free text, so any computed comparison today would show a false gap (H-24).
- **Import instead of transcription (AUT-13, low):** a later deterministic import of the header values (date, instrument, assessor, minutes, period; no item, score or CAP, D-36 A) from the provider's assessment tool into an ASM1 draft, confirmed value by value (assessment fields are never `schedule`). OPEN: the tool's export format and the licence and processor questions (`lca`, D-36).
- **`cra` conditions for that import (05:30, PR #582; `aia` 2026-10-28 08:20):** (1) an imported draft is no assessment record until confirmed value by value: it neither satisfies a reassessment due date nor feeds A10; (2) the period is imported as the tool states it, never mapped or converted (CGR-84); (3) the record keeps per value whether it was imported or typed (H-22). Condition (3) is the provenance-per-value control of §8.

**Derived readiness views are rules, not agents (AUT-14, AUT-15; `aia` 2026-10-28 14:41):**
- **OPEN (proposal, not briefed):** a provider transition's safety kinds (D-38 T15 (b)) shown as a read of the record (open signals without a taker, P1 reach, order validity, qualification), and kit entries that are record facts filled as a draft confirmed entry by entry.
- **Control:** such a view never sets or shows a level, threshold or pass mark (Clinical Owner, G-1); a kind without data is shown as manual, never as met; it proposes nothing and needs no ledger entry. Any AI drafting of kit text waits for a D-35 stage that allows it and `lca`.

**Early visits after VIS1 (AUT-16; `cra` CGR-87; `aia` 2026-10-28 20:19):**
- **PLANNED (VIS1 approved, not built):** field actions refuse a visit dated after today (Europe/Zurich).
- **Control for PLAN3, the day-order agent (AUT-5) and any shortcut:** a proposal to do a visit earlier is a proposed `reschedule_visit` (its date is a `record`-class field, confirmed one by one, AIG1-5), never a start; nothing starts a visit dated after today, and a one-confirmation move on `/field` (AUT-16, OPEN) calls the same audited command with its existing checks.
- **Added 2026-10-28 22:00 (`cra` CGR-89, `aia` review 7):** every proposed or one-confirmation earlier move shows, as a fact read from the plan, whether another visit for the client is planned on the date the visit leaves; no level, no "replacement needed" rule (Clinical Owner, UNKNOWN). The move reason stays typed by the confirmer; no agent drafts or prefills it (`cra` 21:30).
- **Updated 2026-10-29 02:45 (`aia` review 8):** VIS1-1 to VIS1-7, VIS1-3a and VIS1-3b are IMPLEMENTED (#624, merged `5d85b8f`); VIS1-3c to VIS1-3g, VIS1-8 to VIS1-10 PLANNED (#633 open; VIS1-10 placed in PO PR #640, open).
- **Control added (VIS1-10, PO challenge 02:15; AUT-18):** a command that means "now" (a move to today, a start, a proposal "do it today") takes its day from the database (`private.now()`, Europe/Zurich), never from a device or a rendered page. A value the database stores must be the value the confirmer saw: when the day changed between showing and confirming, the command refuses and the confirmer is shown the new value to confirm again; it is never silently replaced. This holds for every agent proposal as well (a proposal rendered yesterday is not confirmed today without being re-shown).
- **Taking a released visit (AUT-19, OPEN):** when a move releases a visit (ABS1-C4), the take-over is the existing `take_open_visit` with its existing checks (qualification `may_perform_visit`, absence, first wins, `taken` row); no agent and no shortcut assigns responsibility without that command and the person's own tap.
- **Updated 2026-10-29 08:25 (`aia` review 9):** VIS1-3c to VIS1-3g, VIS1-8, VIS1-9 IMPLEMENTED (#633, merged `35b5a96`); VIS1-10 IMPLEMENTED (#655, merged `dcd5ffa`, ADR-116), the first built case of the "stored value is the shown value" control (`day_changed`, confirmation offered again); `cra` VIS1-7 gate on #655 pending. VIS1-11 (AUT-19) PLANNED as UX2-17.

**Ownerless visits and owner proposals (AUT-20, OPEN; `aia` 2026-10-29 08:25):**
- **IMPLEMENTED:** `visit_uncovered` (0044, CR-049; P2, 24 h, PROVISIONAL until D-28) is a deterministic monitor of an ownerless planned visit; at P2 it is shown on OPS1 only, and SIG1 delivers it to the owning team only at P1.
- **Design order for P-30:** the existing monitor delivered to the team (its priority and window are D-28: `cra`, Clinical Owner) comes before any agent that proposes a named owner.
- **Control for a PLAN3 (or later) owner proposal:** the candidate order is a fixed rule shown with its reason (primary nurse, deputy, knows the client, free capacity); the proposal is confirmed only by the named person's own tap through `take_open_visit`; a person who does not take it leaves no record about her (no per-person decline count, no per-person view of confirmations); correction rate per agent and field at team level only; nothing assigns responsibility by itself.
- **Control for every proposal, signal or item that asks for an action (PO general rule 2026-10-29 08:15, ADM2-15 (c)):** it links to the place where the action is done, and any identifier it shows is visible on that place.

**Authorship and provenance of clinical entries (OBS1; `aia` 2026-10-29 14:55):**
- **PLANNED (OBS1 approved by the PO 14:35, PR #670 open, not built):** every observation shows its author and, where set, a marker fixed at write time that the author had no recorded qualification in the visit's team; handover and new report snapshots carry both; signed snapshots unchanged; per entry only (RLS3-4).
- **Control for any later documentation draft (A-catalogue drafts, D-35 stage 1 or later):** the author shown is always the confirming person; the draft origin (agent and version) is a separate per-entry fact on the same line, never in place of the author; an agent is never shown as an author; origin is never shown as a list, count or filter per person. This is the §8 "provenance per value" control applied to clinical entries.

**Confirmer read per value only (AUT-22, OPEN; `aia` 2026-10-29 20:20; #686):** the per-value confirmer and outcome (§8 "provenance per value", AIG1-2, AIG1-3) are not selectable through the table API; they are read per value on the record line ("vorgeschlagen von / bestätigt von") and through the AUD1 purpose reader only (D-35 `lca` term 9; the RLS3-4 pattern of 0070 and OBS1-7). The correction rate (AIG1-7) remains the only aggregate and has no person key. This is the table-level form of "no per-person view of confirmations" (§7, *agents not to build*).

**Authorship state (OBS1; `aia` 2026-10-29 20:20):** IMPLEMENTED (#673, 0095, ADR-118, accepted with OBS1-C1 and OBS1-C2 by the PO 19:40): author and marker per observation in the handover and in new report snapshots; OBS1-C1 (per-visit read paths only) PLANNED.

**Stage 1 precondition added (`aia` 2026-10-29 20:20):** the owner precaution of 2026-10-29 (no real client data for tests or pilot runs until D-1 is clarified) applies to every agent path in addition to the D-35 entry conditions.

**Confirmer read per value only, state (`aia` 2026-10-29 23:15):** adopted by the PO as AIG1-11 (21:15, with the AUD1 reader as the per-record `read_audit_record`); PLANNED with AIG1 (claimed by `eng` 23:07).

**Stop with a recovery path (AIG1-12, PO 22:10 from `cra` CGR-95; PLANNED):** a stopped agent's OPS1 exception links to the records holding a value from it confirmed unchanged in the stop window (or since the last switch-on after a version, provider or region change); no person column or filter, existing record readers and Operations only. **Control added (AUT-23, OPEN):** re-confirmation from that list is always value by value, whatever the field class (no bulk confirm of a stopped agent's values); a value the record no longer holds leaves the list as "überholt" by rule, unless the Clinical Owner names fields where a superseded value still needs a clinical re-check (UNKNOWN, D-17 part 3).

**AIG1 part (a) delivered (`aia` 2026-10-30 02:18; #701, 0097, ADR-120):** IMPLEMENTED at database level: append-only ledger (every role), provenance per value, confirmer per value or per record only (no table grant at all; AUT-22 closed), field classes and bulk rules (bulk only while `on`, never for a decided or look-back value; AUT-23 (a)), correction share per agent, field, team and month with the rule of three per cell, stop rule with OPS1 `agent_stopped` (evaluated at the next proposal, bulk confirm or health read), fixture harness with a synthetic test agent, look-back with superseded values labelled "überholt" and out of the open count (not removed; AUT-23 (b) in the PO's form). Screens and e2e (part (b)) PLANNED. The only registered agent is the synthetic test agent.
- **Control added: a confirmation never stands for a check that did not run** (AIG1-15, `cra` CGR-98, PLANNED): a re-confirmation from the look-back list runs the open-visit, qualification, contract and absence checks of a first confirmation; on refusal no confirmation row is written.
- **Control added: monitor the monitor** (AIG1-16, `cra` CGR-100, PLANNED): a threshold that cannot fire is refused; the health list shows the written threshold and whether the last window reached its minimum count.
- **`not_found` is no stop criterion at stage 0** (ADR-120 (4), accepted): each agent's brief states whether its "no proposal" share is one, and its share is measured per team as the agent's usefulness (AUT-25, OPEN for PLAN3).

**Team switch under the organisation's switch (PLAN3-10, PLANNED; `aia` 2026-10-30 02:18):** the organisation's AIG1 switch is for accountability (threshold, stop); whether a team uses an assistant for its own work is the team's switch, default off, audited with the actor per record only (no per-person list of switches). A team switch can only narrow use. This is the default pattern for every later assistant that supports a team's own planning or coordination.

**AIG1 part (b) database half and a stop that can end (`aia` 2026-10-30 20:18):** IMPLEMENTED (#770, 0103, ADR-128): AIG1-15 (a re-confirmation on an open visit runs the first confirmation's checks; refusal writes nothing) and AIG1-16 (a threshold that cannot fire is refused; the health read returns threshold and minimum reached). PLANNED: AIG1-C1 (no re-confirmation recorded on a visit no longer open). **Control added (AUT-29, high, #774, OPEN):** a monitor's open count holds only what someone can still act on. A look-back line that no action can clear (a past visit) stays listed, labelled as a visit fact ("Besuch nicht mehr offen"), and is counted apart; a stop exception must be able to reach "0 offen" while the agent stays stopped, so that restarting a stopped agent is never the way to silence it. Re-check duty for past values: Clinical Owner (D-17, UNKNOWN).

**A stop's follow-up ends with its work, not with the agent's state (`aia` 2026-10-31 02:40):** IMPLEMENTED (#787, 0104, ADR-130): AIG1-C1/-C2/-C3; a past-visit look-back line is labelled "Einsatz nicht mehr offen" and counted apart (AUT-29 closed), and a team member re-confirms or changes an open-visit line one by one on the record page. **Control added (AUT-30, high, #793, OPEN):** a stop's exception and its link to the look-back list live as long as the stop has open lines, whatever the agent's state (switching a stopped agent off or on never removes the path to open lines), and close by themselves at "0 offen"; the agent's state is a status, never a to-do. **Expired proposals (AIG1-C4, PLANNED, PO 02:25):** an undecided proposal of a visit no longer open leaves the team's list without anyone's act and is never a correction; its share and lead time are a usefulness measure per team, never a stop criterion or a fault shown to the team (AUT-31, low).

**Administrator steps after a team decision (AUT-21, OPEN; `aia` 2026-10-29 14:55):** where a team decision is followed by an employer act (ADM2 "Vertrag erfasst", the qualification under D-29), all acts of that sitting are offered on one card, each still the administrator's own explicit choice (no preselected value, no accept-all), and a state that blocks the team (a member who cannot perform) stays visible where it is resolved.

**Care-plan review after a reassessment (AUT-26, OPEN, #732; `aia` 2026-10-30 08:25):** ASM1 (#727, in review) marks a care plan resting on an older assessment. **Control:** the marker is cleared by one confirmed review act per plan (actor per record only), never by retyping unchanged items; who may confirm is `cra`/Clinical Owner (UNKNOWN). A later care-plan review proposer (A10) ends in that act, its proposed item changes confirmed value by value (care-plan fields are never `schedule`, §8); no due date, reminder or signal until the Clinical Owner sets an interval.

**Care-plan review after a reassessment, state (`aia` 2026-10-30 15:04):** the AUT-26 control is built as ASM1-C4 on PR #747 (migration 0101, ADR-125; open, CI green on head `fcb84eb` as GitHub reports, `cra` 13:30 clear to merge): one act per plan, append-only, actor not selectable, no `care_plan_items` row changed (pgTAP 101 hash), one confirming step (ASM1-C4 (d), P-36 measures whether it stays). IMPLEMENTED once merged. **Basis by identity (ASM1-C6 (8), `cra` CGR-104, PLANNED):** the plan's basis is compared with the current record by which record it is, not by date; any later agent reading "which assessment is this plan based on" reads the same identity, never a date match.

**A void states its cause, not a story (ASM1-C6 (4), P-37, PROPOSED; `aia` 2026-10-30 15:04):** where a correction act needs a reason, the expected common cause is one tap ("Falsche Klientin oder falscher Klient gewählt") and free text only for "Anderer Grund"; nothing preselected. Less typing and less third-party detail in free text. Pattern for later correction acts, including the rejection of an agent's draft (§8 correction rate per field counts the preset reasons, never per person).

**Acts per record only, state (`aia` 2026-10-30 08:25):** IMPLEMENTED for the care records (RLS4, #715, 0099, ADR-122; G-18 met). The SIG1 "übernommen von <Name>" reader stays per signal (AUT-24 closed, pgTAP 099). Any later per-value confirmer display follows the same pattern.

**One decision per name in data reconciliation (AUT-27, medium, OPEN):** where a person must map legacy free text to members (RLS4-C1, G-25), the person decides once per name and team, exceptions per visit; never automatic name matching; count before and after.

**One decision per name, state (`aia` 2026-11-03 02:40):** IMPLEMENTED (#792, `OWNER_RUNBOOK.md` §5c, pgTAP 105): grouped by team and legacy name, a person decides once per name and team, exceptions per visit, no matching rule; AUT-27 closed. **AUT-30 state:** adopted as AIG1-C5 (PO 2026-10-31 02:55), PLANNED with AIG1-C4.

**Measure before automating (AUT-32, OPEN; `aia` 2026-11-03 02:40):** a bottleneck proposed for elimination or automation has a team-level baseline from timestamps NAVORA already stores before the change reaches the pilot (P-19: report draft → signed, countersign latency, travel share beside WORK1-6, ORD0 task age, request → case ready), per team and month with AN1 suppression, no new tap, never per person. Without it no agent or rule can show its gain, and the governance work an assistant creates (look-back, expiry, confirmations) cannot be weighed against the work it removes.

**Measure acts, not only spans (AUT-33, OPEN; `aia` 2026-11-03 08:20):** AN3 (P-19, draft, PO 2026-11-03 06:30) answers AUT-32 with per-step spans. An elimination removes acts (a countersignature, an order task, a hand-set responsible member, a changed proposal), so the baseline also counts recorded acts per 100 completed visits per team and month, from rows NAVORA already writes; one definition per measure (AUT-34: the countersign span is `countersign_latency_hours`, F6R-9). Minutes per act stay UNKNOWN until observed.

**Human acts per proposal do not rise (AUT-38, OPEN; `aia` 2026-11-03 14:40):** under the mandatory sequence (update §3), review and decision are one act by the named confirmer with sources and "nicht gefunden" in view, unless a law or the Clinical Owner requires a second person; a signature is named only where one exists or is legally required. Each brief states the human acts per proposal before and after; the count is measured per team (AUT-33), never per person.

**Contract before switch-on, harness before provider (AUT-37, OPEN; `aia` 2026-11-03 14:40):** every agent in the AIG1 register carries its contract (update §5.1) before it can be switched on, and each agent version runs its synthetic evaluation set in CI against its written stop threshold. The model-call pipeline, minimisation step and provider adapter are designed with the D-35 stage-1 package, not before.

**Rank by recoverable time (AUT-36, OPEN; `aia` 2026-11-03 14:40):** the opportunity ranking shows the bottleneck-map rank beside the value order; the largest estimated bottleneck (travel and day order) has a stage-0 candidate on synthetic geography (AUT-5), pending the owner's allowed list and Q7.

**Stage-0 state (2026-11-03 14:40):** AIG1-C4/-C5 built on #814 (open; AUT-30 met on head); AN3 approved; allowed on synthetic data: PLAN3, AN3, AIO1, OPS2, HAND2 (owner 14:00); D-39, D-40 frozen.

**An answer goes where the question arises; a read is not a proposal (AUT-40, OPEN; `aia` 2026-11-03 20:30):** an assistant screen is added only for an intent no existing screen can answer (at stage 0 none: the four M6 intents of domain 10 read only `field_visits`, `field_since_last`, `team_open_visits` and `field_reports`, which C-01, the visit card and the absence flow already show). The AIG1 ledger records proposals with a target field and a confirmer, never reads, so the correction rate per agent and field stays the stop rule. Domain 10 (A-catalogue row "AI Nurse Assistant", update §5) returns as an entry point with the first language intent (A7 dictation, A9 drafting; D-35 stage 2, D-34 module).

**Stage-0 state (2026-11-03 20:30):** Delivery Program M1-M10 merged (PLAN3, AN3 in M4 2026-12-18; AIO1, OPS2, HAND2 in M8 2027-02-19; PO targets); AN3 built on #841 (AUT-34 met, AUT-33 open); AIR1 guards for the prohibitions on #828; AIG1-C4/-C5 on #814; all open, none merged.

**AUT-40 decided (PO 2026-11-03 22:00):** no assistant screen at stage 0; reads never enter the ledger (M6 pgTAP criterion). The control above is adopted; status PLANNED until M6 is built.

**A time recorded without a connection enters billing only through the audited correction path, without an extra act (AUT-41, OPEN; `aia` 2026-11-04 02:20):** a timeline tap made offline is queued as a reasoned F3 correction with the device time as the claimed time and a preset reason set by the command kind, so the nurse does not re-type times from memory after reconnecting; the server time stays the server time (`cra` CGR-122 (2), (3)). Whether the device time is the documented time: Clinical Owner with `lca`, UNKNOWN. No AI involved.

**AUT-41 state (PO 2026-11-04 06:10):** adopted as the target design (`DELIVERY_PROGRAM.md` §0c (3), ADR-143 1b), gated on the Clinical Owner with `lca` (which time is the documented time of an offline visit) and `cra` (offline corrections told apart by reason kind); until then CGR-122 (1): timeline commands are never queued. The offline share per team and month is measured first (pilot hypothesis).

**Nothing that raises a safety signal waits in a queue; no act with one possible outcome (CGR-123, AUT-42, AUT-43; `aia` 2026-11-04 08:18):** no-show, broken-off visit and absence are never queued (PO §0c (2)); the escalation is a phone call now, and membership of the never-queued list is derived from the migrations by a failing test, not reviewed by hand (ADR-143 1d). An entry refused only for a device clock ahead of the server is resent once automatically without the device time, with "Gerätezeit verworfen" recorded and shown (AUT-42, OPEN, `cra` and `eng` to confirm); a mandatory tap with a single outcome is not a control. The double report of an offline no-show (call, then the entry) is measured from stored spans before any design (AUT-43, low).

**A relative's view is rule-based and costs the team one act (D-40, FAM1; AUT-44, AUT-45; `aia` 2026-11-04 14:20):** the owner excluded AI from the relative path; no agent, suggestion row or AIG1 path may reference the relative principal (FAM1-12, AIR1 pattern). Recording a relative's consent is proposed as the same act that invites her (AUT-44, OPEN), and the pilot gain is measured without a running count of calls by nurses (AUT-45, OPEN). D-39 decided A: no sensor or prediction agent at any stage of the pilot.

**No derived consent, no periodic re-confirmation (CGR-130, AUT-46, AUT-47; `aia` 2026-11-04 20:20):** a relative consent's capacity fact is an explicit act of the recording RN; no AIG1 path writes the consent record, and no function reads assessment, diagnosis or AI output to set, pre-fill, check or revoke it (CGR-130 (2), AIR1 pattern). A consent question with one possible answer is stated, not asked (AUT-46, OPEN). A later capacity re-check, if the Clinical Owner sets one, appears as an exception line on events already recorded, never as a calendar re-confirmation of every consent (AUT-47, OPEN).

**Stage-1 checklist (D-34, `lca` 2026-11-04 05:20; PO 06:10):** the eleven minimum AI-provider terms and the stage-1 contents list are the checklist for D-35 stage 1 when the owner opens it; domain 10 "no open clinical Q&A" is a tested technical limit. Stage 1 not opened; D-39 and D-40 escalated with recommendation A.

**First agent beyond the test agent built at database level (PLAN3 part (a), #872, not merged; `aia` 2026-11-05 14:20):** the day-plan rule agent carries every stage-0 control of §8 in the database (ledger, provenance, named confirmer without a per-person view, ticked-list bulk only for `schedule`, explicit `not_found`, stop, synthetic fixture, team switch, no record write). Added control: **a fresh request replaces stale lines without manual clean-up** (AUT-51, OPEN): when the situation changes (absence, sick call), a new proposal for the same team and day closes the earlier undecided lines with a recorded outcome instead of refusing until each is decided by hand; one list per visit stays (H-20) and every line is still re-checked at confirm.

**Mandated rule lines (PLAN4, Blueprint SV-7, FE-028; `aia` 2026-11-06 14:40, review 34):**
- **PLANNED (no brief; draft due 2026-12-04):** routine assignment applied by a team-set deterministic rule under an explicit, revocable team mandate. Not an AI agent; no AI service.
- **Controls the brief must carry:** (1) the mandate is a recorded team act with the members who set it, revocable by any member; (2) only `schedule`-class fields (AIG1-5) can be applied, never a `record` field, a date, time, minutes or category; (3) every applied line is a ledger row with its own outcome and the rule version; (4) undo by any member in one act, counted with the other planning acts (M-11); (5) the PLAN3-2 limits and any unclear qualification, conflict or overlap leave the line as a proposal for a person; (6) the stop rule applies: an undo rate per team over the team's own threshold returns the mandate to proposals; (7) no per-person view of applied or undone lines. Gates: `cra`, `lca` (automated decision affecting staff).

**Documentation drafts (DOC-AI, Blueprint §1, FE-028; AUT-54, high; `aia` 2026-11-06 14:40):**
- **IMPLEMENTED:** the structured report is a deterministic server snapshot of the recorded facts (F6, F7, F6R, OBS1). It is a rule, needs no agent and no review step.
- **Proposed scope (OPEN, `po`):** an agent only at the edge, turning the nurse's own unstructured note into proposed observations with their source span, confirmed value by value (A7 limits apply); a narrative report or handover text stays A9 in the separate clinical module (D-34 C). Level of DOC-AI: the Blueprint says G, §7 says A9 is H: UNKNOWN until `cra`.

**Administration measures (Blueprint §10.2 M-11, M-15; AUT-55, AUT-56; `aia` 2026-11-06 14:40):** M-15 is computed from recorded administrative segments and acts, never as paid minus care time (that holds travel, meetings and training); in a ward no time tap per resident is introduced for measurement. M-11 counts undo and override of mandated lines.

**State 2026-11-06 20:20 (`aia` review 35):**
- **IMPLEMENTED on `recovery/main`:** the stage-0 governance layer of §8 for the register: AIG1 with C1 to C5 (#814, 0105: expired proposals counted apart from decisions, a stop followed up by its open lines whatever the agent's state) and AIR1 (#828, 0107: no register field on a billing or safety-signal target, refused in code). Only the synthetic test agent is registered on the main line; PLAN3 is on the unmerged stack. The D-35 stage-1 entry condition "governance layer merged" is met; provider, contract and pilot months are not.
- **DOC-AI (AUT-54 adopted by the PO 15:00; `cra` 17:30):** level G; H as soon as a proposal interprets. Controls the brief must carry: a validator "a proposal restates a span; it never adds a finding"; the note stays in the record beside the confirmed observations; unproposed spans marked inline in the same confirm list, no extra "read" act (AUT-60, OPEN).
- **Billing pre-send checks (BILL1, AUT-59, OPEN):** a check that can be stated as a rule raises a QG1 hold (stage 0); an AI check, if D-41 allows it, reads only free text and shows a remark beside the hold list; it can never raise a hold or propose a billing value (AIR1). Which checks exist: UNKNOWN (`cra`, Clinical Owner, `lca`).

**State 2026-11-07 02:20 (`aia` review 36):**
- **IMPLEMENTED on `recovery/main`:** PLAN3, the day-plan rule agent (level L), with its stage-0 controls (#934, `48cdb0c`, accepted 2026-11-07 01:39): the first registered agent beyond the synthetic test agent. D-35 stage-1 entry conditions now met: governance layer, first rule agent with controls; missing: provider and contract (D-41, escalated), pilot months (Phase B).
- **Qualification boundary (QUAL1, #939 not merged):** the AIR1 prohibited targets gain the class `qualification` (evidence, delegations, matrix): no agent proposes an evidence state, a delegation or a matrix value. A member's own confirmation writes `self_confirmed`, which never counts for E or D. Control added: **an agent never drafts into a prohibited table; a qualification profile draft, if one is built, lands in a separate `record`-class draft field, from unstructured input only, on synthetic data only** (AUT-64, OPEN).
- **Care-graph rule for QUAL1 activities (AUT-61, OPEN, `cra`):** the activity list of a visit is inherited from its case, order line or series, never entered per generated visit; a change re-runs the check on future planned visits.
- **QUAL1 on `recovery/main` (`4878ace`, `f1bfe55`):** the prohibited class `qualification` is IMPLEMENTED; PLAN3 proposes no member who fails the QUAL1 check and re-checks at confirm (rule before agent). The care-graph rule above is adopted as QUAL1-20 (PLANNED). Controls added: **a lapse foreseeable from recorded end dates is shown at planning, never first at the start** (AUT-67, OPEN); **a refusal at confirm caused by a lapse after the proposal is counted apart from the agent's correction rate, per team only** (AUT-68, OPEN).
- **Expiry forecast before release (AUT-63, OPEN):** expiring evidence and delegations are shown as a self-closing fact on the affected planned visits and limit the day-plan proposal, so the release at the instant of expiry stays the backstop, not the normal path.
- **M-DOK (FE-040 GM-2 add-on, AUT-65, OPEN):** within the DOC-AI scope (AUT-54); any recording of a conversation needs a recorded consent of everyone present before it starts; no real audio or text to any AI service before D-41.

**State 2026-11-07 14:20 (`aia` review 38):**
- **Ward planning (NH-A1, approved 13:39, PLANNED, synthetic only):** no agent. The continuity default ("wie letzte <Schicht>") is a deterministic rule on schedule facts, outside the AIG1 ledger; if it is ever registered as an agent it needs the full §8 set. Control added: **a rule default on schedule facts takes effect with a logged source and stays changeable in one act; it is not wrapped in a team-wide accept-all confirm, and an "uncovered" list counts only what is left empty after the default** (AUT-69, OPEN, #969; whether a clinical acknowledgement is needed: UNKNOWN, `cra`). Own recurring shift patterns as a series with exceptions (AUT-70, OPEN). Ward measures come from the responsibility and roster events, never from a time tap per resident (AUT-71, AUT-55 rule).
- **QUAL1:** AUT-67 adopted as QUAL1-22 (PLANNED); AUT-68 adopted as the QUAL1-15 refusal record shape (PLANNED).

**State 2026-11-10 02:20 (`aia` review 39; FE-051, FE-052):**
- **Model path per FE-051 (proposal to the D-41 package, OPEN, `po`):** patterns 1 to 3 run as rules, solvers and SQL aggregates inside NAVORA's database and need no AI service (stage 0, kind `rule`); a language model exists only under pattern 4, in NAVORA's own Swiss hosting (option C's hosting with option B's governance: orchestrator only route, minimisation allow-list, model version in the ledger, evaluation harness with the Clinical Owner's bar, stop rule and kill switch reaching the model server, kind-`ai` refusal lifted per approved agent). An external model provider is at most a synthetic-only stand-in (`lca` O-4 (i)-(iv)). Order inside pattern 4: unstructured referral intake (L) before A7 (G) (AUT-73).
- **Field allow-list for every agent, rule agents included:** the `cra` list of admitted planning facts (17:29) is a register field per agent with a test that refuses any other field (AIR1-C1, CGR-115); facts that are health data (KLV category, activity name, condition-naming signal kinds, ward plus *zuständig*) stay inside the database and never reach a model.
- **Documentation step of Phase A (E-3, AUT-72, OPEN, owner):** report by rule (pattern 3) plus A7 at the edge, behind the pattern 4 interface; no model re-drafts the structured report (AUT-54).
- **Phase A measures administration, not only stops (AUT-74, OPEN, `po`):** acts per flow step from existing events, team level only.
- **FE-052:** nothing is block-accepted; every IMPLEMENTED control above is "gemergt" with CI on its PR, not "abgenommen".

**State 2026-11-10 08:30 (`aia` review 40):**
- **Model path (D-41, PO 04:39):** the default now reads "C's hosting with B's governance for real data; an external provider only as a synthetic-only stand-in" (AUT-73 closed). The next-stage entry condition is a model server inside the D-2 hosting, not a provider contract.
- **Documentation step (E-3, PO recommendation 04:39, owner decides):** report by rule plus A7 at the edge behind the pattern 4 interface (AUT-72 closed on the recommendation).
- **Control added: a due date the record already holds is shown before it passes, never only as overdue** (AUT-76, OPEN): today an order end is shown 7 days ahead, a care-plan review date only after it passed. The lead value is a clinical rule (`cra`), UNKNOWN. The same control applies to evidence and delegation end dates (AUT-67, QUAL1-22) and must be part of the block test, not only the start backstop (AUT-77, OPEN).
- **Control added: a lapse recorded after assignment releases the dependent visits at once, and the person whose act causes the release sees the count before saving** (2026-11-10 14:30; AUT-77 closed: QUAL1-22 (1) is IMPLEMENTED as a refusal at every assignment path (CGR-164), QUAL1-22 (2) is PLANNED as B2-T12b with (b2), (b3)). The preview is one function with the release, shows a team-level count only and adds no step when nothing is released (AUT-78, OPEN); a released visit must reach the team's normal open list and PLAN3 request, not a migration listing (AUT-79, OPEN).
- No agent added or removed.
- **Control added: a one-way state is not a safe state** (2026-11-10 20:30; AUT-80, OPEN): a qualification contradiction refuses assignment and start (CR-181), but it must end through a recorded fact owned by the verification path (never an app user or agent), or every later release it causes becomes permanent re-planning work for the team. A delegation correction records the replacement before revoking (AUT-81, OPEN). AUT-78 adopted as B2-T12d, AUT-79 as B2-T12b (b4).

**State 2026-11-11 02:30 (`aia` review 43; FE-053 to FE-055):**
- **A13 added (PLANNED):** the POOL1 matcher is a rule registered in AIG1 like PLAN3 (kind `rule`, off by default, ledger, stop threshold, allow-list without residents' or institution staff data), not an AI model (AUT-84). Idle capacity is derived from facts NAVORA already holds, never from a new availability entry, and the named member accepts within a standing team mandate (AUT-83, OPEN).
- **Control added: a fee or other incentive must not penalise the entries NAVORA's measures depend on** (AUT-82, CGR-172): the working-time record feeds the North Star and the administration measure; a fee taken from it at the margin rewards leaving days unconfirmed and declaring less administration.
- **Control added: every state only a verification path can end has an age signal to that path** (AUT-86; CR-205 option B adopted as B2-T12e test basis, AUT-80 adopted).
- FEE1, GMSEP, ONB1 and RDATA1 state "no AI"; confirmed. Stage 0 only; stage 1 entry conditions unchanged (D-41, D-2 OPEN).

**State 2026-11-11 08:20 (`aia` review 44; BD, D-18):**
- **Control added: no agent input reads a billing parameter, tested deny-by-default on both sides** (D-18 invariant (I1), `cra` 05:26): database side pgTAP 125 (#1064, OPEN until merged); app side AUT-87 (OPEN): every source file guarded except a named list of billing readers, so each new agent folder (A7, A13) is covered from its first commit.
- **Measurement before AI:** BD-2 is the first end-to-end run; AUT-88 (OPEN) proposes the human-act count per step there, so later agent stages are compared against a measured baseline, not an estimate.
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged (D-41, D-2 OPEN).

**State 2026-11-11 14:24 (`aia` review 45; D-18 M3, B8 items):**
- **(I1) control IMPLEMENTED on both sides:** pgTAP 125 and the deny-by-default app guard (#1064 merged; AUT-87 closed).
- **Control added: a consistency check runs where the person who knows the facts acts, not only on a later record** (AUT-93, OPEN): the sequence and overlap check of CGR-180 (2) is shown at the F3 save, never as a refusal, and the fact carries the warning only for what was saved knowingly. One check function for both places.
- **Control added: a background derivation that may fail has a team-level monitor, not a manual catch-up act** (AUT-92, OPEN; CGR-181): derive-on-sign plus a scheduled catch-up and a count of final reports without a fact.
- **Re-entry is a rule gap, not a form detail** (AUT-91, AUT-94, OPEN): values the care graph already holds (care-plan minutes, the client's municipality) are offered as defaults; PLAN3 uses the same source.
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged (D-41, D-2 OPEN).

**State 2026-11-11 20:20 (`aia` review 46; AUT-88 measured, J5-S K-3):**
- **Measurement before AI IMPLEMENTED:** the BD-2 spec counts human acts per step; the measured baseline (61 product acts on the synthetic seed, CI run 43037240509) is the BD reference (PO 18:39; AUT-88 closed). Later agent stages are compared with the same counter.
- **A6 control health, first PLANNED instance:** J5-S scheduled catch-up with one team count and no catch-up button (PO 16:39 K-3; AUT-92 closed). A deterministic job, kind `rule`, stage 0. The consistency check at the F3 save is adopted (CGR-180 (2), CGR-183; AUT-93 closed).
- **Control added: one entry for a value, every display derived from it** (AUT-95, OPEN): a care-plan item's frequency is entered once as structure and its text generated, so what the next nurse reads and what a planner (PLAN2, PLAN3, later A3) uses cannot differ. Any agent input must read the structure, never a parallel free text.
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged (D-41, D-2 OPEN).

**State 2026-11-12 02:22 (`aia` review 47; CGR-184 aligned, ORD0-C3):**
- **Control added: a signal that an upstream fact changed after planning is derived at read time, in one family and one team count** (AUT-97, OPEN): ORD0-C3 joins `order_expired` in `visit_flags`; no stored task or exception to close by hand. Any later agent that reads visit signals (A3, A6) reads the derived flag, never a copy.
- **Correction:** my review-46 support of the CGR-182 text is replaced by support of CGR-184 (whoever holds the right to plan sees the count only). The control "no per-person view" is unaffected.
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged (D-41 OPEN; staging Free with synthetic data only, FE-059; Phase B billing inputs OPEN, FE-060).

**State 2026-11-12 14:25 (`aia` review 49; PO questions on the departure tap, AN2 no-show category, «Fall eröffnen»):**
- **Control added: an automation never derives a fact the person did not record** (AUT-100): a gap between visits is not «travel» in the working-day proposal; only a `departed` event makes a travel segment. The departure tap stays optional (IMPLEMENTED).
- **Measures count what they say** (AUT-101): AN2 measure 8 classifies the first event other than `departed`, so «picked up» and «not reached» stay apart; AN2 stays a pilot hypothesis, never a safety monitor.
- **Intake as rule plus monitor** (AUT-102, OPEN): complete referrals open the team search by a deterministic check with the CGR-193 controls done where data are entered; people handle exceptions. The edge for a later stage (structured alerts proposed from the referrer's free text for a named team confirmer) is named, not proposed: real referral text is client data (D-35 rule A).
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**State 2026-11-12 08:23 (`aia` review 48; #1109 measured, PO challenge on minutes):**
- **PLAN3 ledger exercised in the BD run (IMPLEMENTED in test, #1109):** one proposed line, one-tap confirmation, `day_plan` line with reason and state read back through RLS. Correction rate and stop rule are not exercised by a one-line run (B5 measure).
- **Control added: a planning default may come from a confirmed care-graph value of the same unit; a clinical translation between units is never carried** (AUT-98, OPEN): visit minutes may default from the care-plan item (minutes per occurrence, AUT-91); the care-plan item never defaults from the assessment (minutes per period, ADR-123, CGR-84). Any later agent (A3, A10) follows the same line.
- **Measurement before AI:** the act counter reports each act's scope (once, per day, per visit, per case) so a proposer's per-visit cost is read correctly (AUT-99, OPEN). Measured: 75 product acts (#1109) against the 61-act baseline.
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged (D-41 OPEN; production on synthetic data only is an application host, not an AI host, FE-062 to FE-064).

**Matching: rules decide eligibility, no score, no AI order among parallel offers (`aia` 2026-11-12 20:20, AUT-103 to AUT-105; input to FE-070 Lieferung 3):**
- **Control:** team eligibility for an offer and for «Versorgung zugesagt» is a versioned deterministic rule; each criterion is shown as checked, not met or not checked, never as a number. No score among teams, also none that only explains. While every eligible team receives the offer at once, an AI order of teams has no reader and is not built; the only preference among teams is RET1 continuity (a rule, window set by the organisation, CGR-196).
- **Control:** in a simulation organisation the offer and the commitment ask the same QUAL1 answer the planning paths ask, at team level, never a membership label alone (AUT-104, PLANNED for B1.2; activity mapping UNKNOWN, `cra`).
- **Edge:** the only AI role in matching is upstream: structured facts and alert proposals from a referrer's text for a named confirmer (A8, H, stage 2 or later). It never decides eligibility, fills a missing qualification, ranks teams or commits.
- **Measures:** team or organisation level only; the «Wir prüfen» signal is never read as a team's responsiveness (AUT-105).


**Lieferung 4 input: prediction as projection, dictation staged, relatives by rule (`aia` 2026-11-13 02:20, AUT-106 to AUT-109; FE-072 (7)):**
- **Control:** in Phase A «predictive planning» is a projection of recorded facts (series, ABS1, QUAL1, ORD0, review dates), kind `rule`, stage 0; it names gaps and offers existing acts and plans nothing itself. A learned forecast is not built on synthetic history, because its accuracy would measure the seed generator; it needs real approved history and a later stage (AUT-107). Never a per-person sickness or availability prediction.
- **Control (OPEN, `lca`):** text entered through a phone's own keyboard dictation reaches an AI service outside NAVORA's ledger; before any gate «released for real persons and data» `lca` states whether that is allowed in client fields and how it is enforced (AUT-108 (1)). A7 is prepared only on synthetic dictated notes with the §8 controls and the act counter (AUT-108 (2)).
- **Control:** a time typed without a date gets its day from a rule over the visit's effective neighbouring events and now; the person chooses the day only when the rule finds none or two (AUT-106). The general form: an automation fills a value only when the recorded facts admit exactly one, otherwise it asks.
- **Edge:** relatives' status is a rule-derived view of recorded facts (AUT-109); no AI-drafted message in Phase A.
- No agent added or removed (A3 gains the gap forecast as its stage-0 rule part; A7 gains the synthetic evaluation step). Stage 0 only; stage 1 entry conditions unchanged.

**Referral region: consistency of facts already held before any new datum (`aia` 2026-11-13 08:19, AUT-110, AUT-111; B1.1 review):**
- **Control:** where two recorded facts describe the same thing (the referral's region and the case's residence canton), a rule checks that they agree and proposes one from the other for confirmation before a new field or an external reference table is added (AUT-110). A mismatch blocks the search as a named readiness item; nothing is rejected or rewritten by rule.
- **Control:** no duplicate detector on free text; duplicates are measured first and prevented later only by a rule over structured facts the referrer records (AUT-111).
- **Scope note:** `lca` (V-a) «no dictation invitation in free-text fields» holds until A7 is released at its own stage; A7's controlled entry then replaces the OS keyboard (AUT-108).
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**BK AI contracts (`aia` 2026-11-13 16:00, review 53, answer to #1202; AUT-112 to AUT-116):**
- **K-1 capture (A14), K-2 ranking (A15), K-3 report draft (A7 pattern):** full contracts in [`AUTOMATION_REVIEW.md`](../agents/reports/AUTOMATION_REVIEW.md) review 53 §2. PLANNED; all three as `kind = 'rule'` at stage 0 for BK.
- **Control «the ledger follows the confirmer» (AUT-112):** an agent whose confirmer is not a team member (the client) is registered with a ledger scope of the confirmer's account; no proposer writes «erkannt» flags outside the register. IMPLEMENTED today: the ledger and confirmations require a team (0097:187, 213, 714).
- **Control «confirmation by risk, not by count» (AUT-112):** typed or picked values need no extra act; recognised slot, level and required-tag values are confirmed per line with their source words; the rest in one named-count summary act. AIG1-5 unchanged.
- **Control «a ranking is a published order, never a weighted score; a failed ranking falls back, it never delays cover; teams are ranked, people never» (AUT-113, AUT-116).** Supersedes for BK the «no AI order among parallel offers» part of the matching controls above (AUT-103 (4), (5), closed by FE-073/FE-074); «rules decide eligibility, no score» stays.
- **Control «a report draft places the carer's own words; rewording is A9 (H)» (AUT-114):** verbatim placement makes «nothing dropped» (CGR-208) hold by construction; unplaced segments default into the report, removal is an audited act.
- **Control «no `kind = 'ai'` in a BK slice» (AUT-115):** a model on synthetic data is its own item after T-6, with the lock opened only for simulation organisations.
- Agents added: A14, A15 (§7). Stage 0 only; stage 1 entry conditions unchanged.

**BK design drafts: the team owns its reach and its price, no dictation cap (`aia` 2026-11-13 20:21, review 54, AUT-117 to AUT-120):**
- **Control «the team sets what the team carries» (AUT-117, AUT-119):** a team's service postcodes, maximum distance and standing price are set by an active member of that team with audit (admin only for the seed and teams without active members); the client may only narrow (optional radius, optional price ceiling); a filter excludes with a reason, never by a central act. No approval step.
- **Control «no step between take and cover» (AUT-119):** the price in force at «Übernehmen» is copied onto the accepted offer; the client confirms nothing after the take.
- **Control «no time cap on a carer's input; no audio in BK» (AUT-118):** BK-8 at stage 0 is a rule over text segments; every segment is placed verbatim or listed as «nicht übernommen» before signing; speech-to-text inside NAVORA stays A7 (G, D-41), a later item.
- **Control «a relative date is filled only when it admits exactly one» (AUT-120)** applies to the order preview (AUT-106 form).
- AUT-112 narrowed: ledger scope `client_account_id` (ADR-192) at `confirm_client_order`, or closed if BK-1a has no recognised values. No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**BK-a as built: no proposer, measures that cannot point at a person (`aia` 2026-11-14 02:19, review 55, AUT-121, AUT-122):**
- **Correction of the AUT-114 control above (PO amendment 21:39 (5) wins):** a report draft still places the carer's own words verbatim; an unplaced segment is **listed**, not defaulted in; signing stays disabled while one is unhandled; «Bewusst weglassen» is one audited act per segment, never in bulk. Before real data the Clinical Owner confirms or replaces this (D-27, OPEN).
- **Control «a team measure is shown only above a minimum group size, and never carries the actor» (AUT-122):** a team-level measure built from audit rows drops the actor column; for a team below *k* active members in the period the figure is rolled into the organisation value. *k*: UNKNOWN, `lca`. Until set, no team row of the BK-8 «weglassen» measure is shown on any screen.
- **Control «a relative date is resolved against the date at resolution, not at page load» (AUT-121):** extends the «exactly one» rule (AUT-106, AUT-120) to time passing while a form is open.
- AUT-112 closed for BK-a (no recognised value from free text; `confirm_client_order` has no text parameter); its K-1 contract becomes the BK-d criterion. AUT-120 closed (IMPLEMENTED, unit test). No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**Team measures under K-1 to K-7; repeat orders through the graph (`aia` 2026-11-14 08:30, review 56, AUT-122 closed, AUT-123, AUT-124):**
- **Control AUT-122 made concrete (PO amendment 04:39 (1), `lca` D-44 04:20; Phase A only):** a team row of a measure built from audit rows needs at least 5 distinct **contributors** in a fixed calendar period (K-1), no person with 50 % or more of the events (K-2), no recalculation from the organisation figure (K-3), no free or sliding range (K-4); no actor column; one configured constant (K-7). Owner confirms the values before real data (OPEN). This replaces «*k* active members, UNKNOWN» in the block above.
- **Evidence control «a withheld measure is shown to work» (AUT-124):** because most seed teams are below *k*, acceptance of a team measure needs one scenario with a team above *k* and the record of which rows are withheld.
- **Control «a copy is filled, never confirmed» (AUT-123):** a repeat order is prefilled from the client's own past order, the date is never copied, and the copied values pass the same preview, summary and single confirmation act as a fresh order; no tick per copied value unless `cra` names a check the summary does not make.
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**BK-b1 gate; a team setting sees its effect; one reading in the form (`aia` 2026-11-14 14:22, review 57, AUT-125, AUT-126):**
- **Control «a distance never leaves NAVORA» (`lca` B-2 (b), checked on #1268 `f3b2a5c`):** screening reads only the precomputed `postcode_distances`; a missing pair excludes the team (fail-closed). Any external call in screening is a gate failure.
- **Control «a team setting shows its effect, never a suggestion» (AUT-125):** a screen where the team sets a value that filters work (reach) shows the team's own recent exclusion counts by reason, without order detail and without a proposed value. PLANNED.
- **Control «the form offers what the guard accepts, from one reading» (AUT-126):** a choice restricted by a rule is restricted in the form from the same server function the confirm check uses; the confirm check stays as the guard. PLANNED (BK-g candidate).
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**FE-079 sign-off; BK-b1s and CGR-220 gates; the engine is named in its BK form (`aia` 2026-11-14 20:25, review 58, AUT-127 to AUT-129):**
- **Gates:** #1270 `1cb6e09` and #1295 `2614ccb` clear for «Simulation, synthetic data»; neither proposes, drafts or ranks.
- **Control «a document names the BK form of an engine first» (AUT-127):** where a step can later use a model, the Blueprint/Handbook status names the stage-0 form (rule, typed text, no audio) first and the model only with its stage condition (D-35, D-41, AUT-115). PLANNED (Blueprint 3.2.17, Handbook V2.3).
- **Control «a ranking is tested on the rows the team sees» (AUT-128):** the shown set of teams equals the `order_offers` rows; ranking only reorders. PLANNED (BK-c/BK-5).
- **Agent contract (AUT-129):** the Handbook contract gains named confirmer with ledger scope, no accept-all on listed fields, correction rate per agent and field at team level with stop rule (by reference to §8). PLANNED (`eng`).
- FE-079 sign-off with reservations AUT-127 to AUT-129 (#1279). AUT-115 lock and D-35 rule A unchanged. No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**BK-b2 gates; one member step for confirm and take (`aia` 2026-11-15 02:17, review 59, AUT-130):**
- **Gates:** #1273 `c2ffef1`, #1291 `6abf9f8`, #1276 `1600588`, #1295 `b0b0da4` clear for «Simulation, synthetic data»; none proposes, drafts or ranks.
- **Control «eligibility is private and names a step, never a person» (checked on #1273):** the per-member hard rule runs in a `private` function that no app role can call; the stored reason is a step; no per-person view of eligibility.
- **Control «one member step for every check» (AUT-130):** the re-check at the take (CGR-204 (b)) and the no-double-take rule (CGR-224) call the same member step; an accepted take is one more availability source inside it. PLANNED (BK-c).
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**Bottleneck map v4; one entry for one gap (`aia` 2026-11-17 02:19, review 60, AUT-131):**
- **Map v4** follows Blueprint V3.2 §6.3: two of seven order-path steps built (one client act in total); no direct care time returned before BK-c (estimate).
- **Control «one entry for one gap» (AUT-131):** when the ward cannot cover its own shift, the BK order is opened from the ward's shift plan, not typed again; the required level is always entered by the home, never derived. PLANNED (B9, after BK).
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**BK-c1 gate; the caller sees only her own state (`aia` 2026-11-17 08:25, review 61, AUT-132):**
- **Gate:** #1342 `abe0c5d` clear for «Simulation, synthetic data»; it proposes, drafts and ranks nothing.
- **Control «a ranking is tested on the rows the team sees» (AUT-128):** database part IMPLEMENTED on the branch (`team_order_offers` = current-round offer rows of own teams); screen (BK-c2) and ranking (BK-c3) PLANNED.
- **Control «one member step for every check» (AUT-130):** IMPLEMENTED on the branch (take and re-check call `order_member_step`; a live take is an availability source).
- **Control «the caller sees only her own state» (AUT-132):** a pre-tap «frei / nicht frei» comes from the same step and shows only the caller's own result; a colleague list shows only members who pass, never a colleague's failing step. PLANNED (BK-c2).
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**BK-c2 pre-read; a reason names facts, never a choice (`aia` 2026-11-17 14:24, review 62, AUT-133):**
- **Pre-read:** #1358 draft `3232c89`; no gate line before it leaves draft. It proposes, drafts and ranks nothing.
- **Control «the caller sees only her own state» (AUT-132):** IMPLEMENTED on the branch (`caller_free` from `order_member_step`; `order_take_candidates` step 4 only, no step, no score).
- **Control «a ranking is tested on the rows the team sees» (AUT-128):** screen part IMPLEMENTED on the branch; ranking part PLANNED (BK-c3).
- **Control «a reason names facts, never a choice» (AUT-133):** Engine 2 reasons cite only Engine 1 facts of the team for the order, follow `lca` D-44 V-3 words (FE-080), name no member, and the ranking only reorders teams already offered. PLANNED (BK-c3).
- No agent added or removed. Stage 0 only; stage 1 entry conditions unchanged.

**Founder direction «API-first, own infrastructure at scale» (`aia` 2026-11-17 14:31, review 63, AUT-134, AUT-135):**
- **Direction (founder message in the `aia` session, recorded verbatim in review 63; FE entry by `po` OPEN):** Phase A and pilot start without own hardware; Engine 1 deterministic SQL (IMPLEMENTED); Engine 3 voice-to-report and drafts through enterprise endpoints in CH/EU with zero retention, only «mit D-35-Freigabe»; an own Swiss model on own infrastructure in the scale phase. Moves FE-051 Muster 4 to the scale phase.
- **Open before a real endpoint (AUT-134):** (a) D-35 release given or still to come; (b) block rule for AI pipelines; (c) foreign access law for a CH/EU region of a US-owned service (`lca`).
- **Control «build the pipeline at stage 0» (AUT-135):** provider-neutral adapter with a deterministic fake, governance layer first (§8), synthetic seed only, no endpoint configured. PLANNED.
- No agent added or removed. Stage 0 only; D-35 rule A in force.

**Founder release for synthetic data; interRAI and BESA out (`aia` 2026-11-17 14:38, review 64, AUT-136):**
- **Founder decision (live in the `aia` session, called «FE-085» by the founder; FE entry by `po` OPEN):** Phase A, synthetic data only: AI interfaces (speech-to-text, KLV report extraction) may be connected and tested; real data stays under D-35 rule A until a checked Swiss/EU endpoint; block rule holds (real voice connection in BK-d); Phase B on open-weight models on rented Swiss cloud capacity (owner chooses, `lca` checks); interRAI and BESA out of current planning.
- **Stage:** stage 1 for synthetic data only; stage 0 for real data.
- **Control «a synthetic release stays synthetic» (AUT-136):** endpoint key only where the database holds the synthetic seed only; one switch stops all calls; control layer (§8) before the first call; KLV extraction drafts are G/H with a `cra` gate. PLANNED.
- No agent added or removed.

**BK-c3 gate; a reason line must add what the card does not show (`aia` 2026-11-17 20:25, review 65, AUT-137):**
- **Gate:** #1388 `8744acd` clear for «Simulation, synthetic data». Engine 2 is a rule (AUT-115): codes from stored facts of the own team, no AI call, no `ai_suggestions` row.
- **Control «a ranking is tested on the rows the team sees» (AUT-128):** ranking part IMPLEMENTED on the branch (row set and order A unchanged; no ranking between teams in Phase A). Closes on merge.
- **Control «a reason names facts, never a choice» (AUT-133):** IMPLEMENTED on the branch, now read as «stored facts of the own team» (PO 17:39 (3) adds `knows_client`, a scheduling fact, not an Engine 1 step); before real persons a delivery record or words that say only what is stored (CGR-238 (a)).
- **Control «a reason line adds what the card does not show» (AUT-137):** drop the sole `member_free` clause, which repeats the candidate list; count first on the synthetic seed. PLANNED (`uxa`, PO).
- No agent added or removed. Stage 1 for synthetic data only, stage 0 for real data.

**BK-d cut; one control layer for every AI proposal (`aia` 2026-11-18 02:20, review 66, AUT-138 to AUT-140):**
- **View:** the PO 00:39 cut (adapter, deterministic fake, control layer and red tests on synthetic data first; the real call as its own gated sub-slice) is supported; it is the AUT-135 path. `cra`'s four conditions (01:26) are supported.
- **Control «one control layer for every AI proposal» (AUT-138):** BK-d reuses AIG1 (`0097`, `0104`, `0105`: ledger, provenance, confirmation path, field classes, correction share, stop rule, version-change stop; IMPLEMENTED, team scope only). Fit gaps for client capture (client-account scope, a target before the order exists) are `eng`'s ADR. The fake is a `rule` agent; the real call a separate `ai` agent, refused until AUT-136 (1) holds. PLANNED.
- **Stop rule, clarified (PO 01:39):** the stop rule stops proposals; it does not govern a later relaxation of confirmation. Fail-closed is code: no written threshold, no switch-on (`threshold_missing`). The simulation threshold is an operating parameter the PO names, labelled «Simulation»; the threshold before real persons is UNKNOWN (owner names who sets it). `aia` sets no number.
- **Control «a source is the matched words, never the whole text» (AUT-139):** source per value without keeping unmapped free text (BK-1e). PLANNED (`lca`, `eng`).
- **Control «confirm each value once, in the summary» (AUT-140):** per-value confirmation inside the BK-1d summary, no second pass. PLANNED (`uxa`, `cra`, PO).
- No agent added or removed. Stage 1 for synthetic data only, stage 0 for real data.

**BK-e report draft; three source classes; planned is not performed (`aia` 2026-11-18 08:22, review 67, AUT-141 to AUT-143):**
- **View:** PO H-BK-02:39 (2026-11-18: the draft starts from recorded facts; her typed words add only what the system cannot know) supported. Three source classes per report line: (a) recorded fact (F1–F4 times, place), no act and no ledger row; (b) ordered activity, one tick per item during the visit (H-BK-04:39), her own act, no ledger row; (c) her typed words, one AIG1 proposal per placement by the registered `rule` agent. Only (c) is agent output; only (c) feeds the correction share and the stop rule. PLANNED.
- **AIG1 fit:** a take visit has a team and no case; `ai_suggestions.case_id` is nullable, so BK-e2 writes proposals against `care_visits` with no schema change (IMPLEMENTED parts read in 0097, 0138). The fake still needs its `(agent_key, field)` rows and a written simulation threshold at switch-on (PO).
- **Control «planned is not performed» (AUT-141):** today the signed snapshot copies the planned `services_provided` as `services` (0016); BK-e1b fills that field from the order. The signed version keeps `planned_services` and takes `services` only from per-item ticks; the CGR-245 test asserts on the snapshot. PLANNED (`cra`, `eng`, `lca`).
- **Control «count the acts after the shift» (AUT-142):** actions from «Einsatz beendet» to «unterschrieben» counted per report from existing rows, team median and 90th percentile, never per person; placed own words confirmed by the signature in context is a `cra` question (UNKNOWN). PLANNED.
- No agent added or removed. Stage 1 for synthetic data only, stage 0 for real data.

**Closed by default; a metric names its action (`aia` 2026-11-18 14:23, review 68, AUT-144):**
- **View:** PO H-BK-11:39 (new signal kind closed by default, inventory per kind) supported; it is the AIG1 pattern (no proposal without an `ai_agent_fields` row and a written threshold, IMPLEMENTED). The BK-e2 fake is registered field by field. H-BK-13:39 (serial oracle) supported. PLANNED.
- **Control «a kind that leaves a base stays visible» (AUT-144):** when a team metric counts only signals where its action exists (H-BK-12:39), each excluded P1 kind gets its own team row; an inventory test is red for a kind in no base and no row. Team level only. PLANNED (PO, `csa`, `eng`).
- No agent added or removed. Stage 1 for synthetic data only, stage 0 for real data.

**First real AI function: decision template; rule before and after the model (`aia` 2026-11-18 15:46, review 69, AUT-145 to AUT-148):**
- **View:** the PO's choice «Auftrag aus Freitext» (BK-d) as the first external call is supported: level L, harmless and visible errors, and it proves key, guard, ledger, confirmation, stop and cost limits before the report draft (G or H, `cra`) uses the same adapter. Template in `AUTOMATION_REVIEW.md` review 69 §1 (German, for `BK_ROADMAP.md` §9). PLANNED.
- **Labelling (FE-089 (5)):** every function is stated as fixed rule, test double or connected model. Today: rules BK-b, BK-c3, `resolveOrderDate`; no test double merged; no model connected.
- **Control «rule before and after the model» (AUT-145):** one deterministic reader is validator (a model value stays only if its source words are in the input and the reader derives the same value), CI test double and baseline (the model is switched on only if it beats the reader with 0 invented values). PLANNED (PO, `eng`).
- **Control «the first agent proposes four fields» (AUT-146):** date, start, end, PLZ only; shift label by rule; grade and activity tags hand-entered (CGR-241). PLANNED (`cra`, `lca`).
- **Control «a call carries the text and nothing else» (AUT-147):** no account ID, name, e-mail or client name in the request; no free text in logs; visible test-data line; character cap; synthetic demo accounts only. PLANNED (`lca`, `uxa`).
- **Gate path (AUT-148):** FE-089 (4) allows the PO to start only `cra` and `uxa` for the active slice; the provider reading by `lca` needs a founder-named path. OPEN (founder).
- No agent added or removed. Stage 1 for synthetic data only, stage 0 for real data.

**BK-e2a chain: gate on part 1; value in source; facts are context; a stop rule without the AIG1 switch (`aia` 2026-11-19 02:18, review 71, AUT-149 to AUT-152):**
- **Gate:** `aia-gate: #1494 cf1b6e9 clear` (Simulation, synthetic data). The adapter, the control layer, the honest labels and the guards are IMPLEMENTED on the branch. Nothing calls them.
- **Control «value in source» (AUT-149):** every number, time and unit token in a draft line must occur in its cited sources, or the line is rejected. This holds for the rule and the model provider alike. PLANNED (`eng`, `cra`).
- **Control «guards fail closed» (AUT-150):** any kill-switch value other than empty or `off` stops the model. The project host is compared exactly. PLANNED (`eng`).
- **Control «recorded facts are context, not decisions» (AUT-151):** only lines from the carer's own words are decided one by one. A model line that cites only facts must repeat the fact text exactly. PLANNED (`eng`, `uxa`, `cra`).
- **Control «stop rule without the AIG1 switch» (AUT-152):** under ADR draft option A, the server applies the AIG1 predicate before each model call. Without a threshold row, the model mode is closed. PLANNED (`eng`, `po`, `cra`).
- No agent added or removed. Stage 1 for synthetic data only, stage 0 for real data.

**BK-e2a part 2a gated; guard in one place; first measured handgrips (`aia` 2026-11-19 08:18, review 72, AUT-153 to AUT-155):**
- **Gates:** `aia-gate: #1497 24105ec clear` and `aia-gate: #1503 869e35d clear` (Simulation, synthetic data). The ledger guard (AUT-138) forces the rule substitute while `MODEL_LEDGER_READY = false`. IMPLEMENTED on the branch.
- **Control «one guard, every caller» (AUT-153):** the ledger check lives in the single provider resolver, so no second caller can reach a model without the ledger. PLANNED (`eng`, 2b-1).
- **Part 2b, option A:** supported, on two conditions: the source ids stay in the proposal row, and the AUT-152 stop rule applies. No services in the model payload in Phase A (L-1497-1). PLANNED (PO).
- **Measure:** ADR-208 handgrips (client 8, team 2; synthetic, one path) are the first measured map input. Per role, never per person.
- No agent added or removed. Stage 1 for synthetic data only, stage 0 for real data.

**BK-e2a 2b-1 (a) gated; gate lines carry over after a merge-up (`aia` 2026-11-19 14:22, review 73, AUT-156, AUT-157):**
- **Gates:** `aia-gate: #1503 cf02fa1 clear` and `aia-gate: #1527 c63f177 clear` (Simulation, synthetic data). The control «one guard, every caller» (AUT-153) is IMPLEMENTED on the #1527 branch. So are the fail-closed stop switch and the exact staging host (AUT-150).
- **Control «gate line carry-over» (AUT-156):** an `aia` line stays valid on a merged-up head if four things hold: the PR-own code diff is byte-identical, all other changes are already-gated `recovery/main` content or PR docs, CI is green on the new head, and the PO records the comparison. PROPOSED (PO).
- No agent added or removed. Stage 1 applies to synthetic data only; stage 0 to real data.

**BK-e2a 2b-1 (a) on its merged head; package checks named (`aia` 2026-11-19 19:05, review 74, AUT-158):**
- **Gate:** `aia-gate: #1527 e638c57 clear` (Simulation, synthetic data). Content equal to `c63f177`; only #1503 came in.
- **Control «named checks before the package» (AUT-158):** for the BK-e2 Abschlusspaket, the `aia` gate checks only nine named items (ledger-only `MODEL_LEDGER_READY`, ledger row per draft, AUT-149, AUT-152 fail closed, S2 in CI, exact labels, no accept-all, AUT-150 guards, team-level correction rate). PLANNED (`eng`, #1549).
- No agent added or removed. Stage 1 applies to synthetic data only; stage 0 to real data.

**BK-e2 Abschlusspaket gated; first registered `ai` agent on the branch (`aia` 2026-11-20 02:18, review 75, AUT-159 to AUT-161):**
- **Gate:** `aia-gate: #1549 e149e04 clear` (Simulation, synthetic data; comment 7027369915). All nine AUT-158 checks are met in code or CI on the PR branch. IMPLEMENTED on the branch, not merged.
- **Catalogue:** agent `report_draft_model` (kind `ai`, level G, provider `anthropic`, region `us`; field `summary_line`) is registered by migration 0151. It cannot be switched through `set_agent_state`. It opens only through the database gate: performer, open draft, simulation organisation, threshold row, stop rule. Until a threshold row exists it stays closed (`no_threshold`). This is IMPLEMENTED on the branch; on `recovery/main` the agent is PLANNED until the merge.
- **Controls proposed:**
  - AUT-159: one label constant on every model path.
  - AUT-160: model lines still undecided when the report is signed count as unused in the stop-rule window. This is my proposal on CGR-262.
  - AUT-161: the share of omitted sentences per team and week, cells under three suppressed. This is my proposal on CGR-213 (b)(iii).
  - All three are PROPOSED (`eng`, `cra`, PO) and none is a merge condition.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**BK-f contract pre-read; an invoice never routes through the signed report (`aia` 2026-11-20 08:19, review 76, AUT-162 to AUT-164):**
- **Label check:** BK-f is fixed rules only (contract point 9). Migrations 0154 and 0155 on draft PR #1581 contain no model, no ranking and no proposed amount or time. IMPLEMENTED on the branch, not merged. No agent added to the catalogue.
- **Control «billing never routes through the record» (AUT-162):** when recorded and ordered times disagree, the way to an invoice is a team confirmation of the recorded time with a reason, never a correction of a correct signed report. PROPOSED (PO, `cra`, `lca`).
- **Control «a refusal is re-evaluated when its cause goes away» (AUT-163):** hold lifted, tolerance row added or price set → the draft is rebuilt without a tap; no permanent refusal. PROPOSED (PO, `eng`).
- **Measure (AUT-164):** share of final take reports that reach a sent draft, by refusal reason, per team and week; counts only. PROPOSED (later package).
- **Stage tracking:** since 0153 (#1572) the `report_draft_model` database gate can open in simulation organisations; no model is called because `AI_REPORT_DRAFT_MODE` and the provider key are unset (founder, FE-094 (d); `lca`, D-35). AUT-152 and AUT-158 closed.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**AI1 reviewed: the first connected model function, six controls before its contract (`aia` 2026-11-20 13:52, review 77, AUT-165 to AUT-170):**
- **Recommendation:** AI1 (report draft from the carer's own words, Claude on `navora-staging`, synthetic data) is supported as the first connected model function (FE-099 (4)). It is assistance at the edge with a named confirmer and a safe failure. Not a gate; AI1 is PLANNED after STAB1.
- **Controls proposed for the AI1 contract:**
  - AUT-165: the model input stays the carer's text plus recorded start and end time; no services in the payload (L-1497-1). The brief text deviates from the code; the code is narrower and stays.
  - AUT-166: the cost gateway reserves a call and a token budget in the database before the call, per environment; month budget in tokens with a recorded price version; CHF labelled estimate until measured.
  - AUT-167: the system prompt and output schema are pinned to the registered agent version; a prompt change raises the version and restarts the stop-rule window.
  - AUT-168: measures of the purpose at team level: taps and characters per report (rule against model arm), ledger outcome shares per team and week, minutes from end of visit to signed report.
  - AUT-169: the evaluation set is frozen before the first real-model run; `cra` co-signs the safety-case expectations; three runs per case, zero invented facts in all three; share of invalid or cut JSON reported.
  - AUT-170: NAVORA offers no dictation control; OS keyboard dictation is outside NAVORA and needs a `lca` reading before real persons.
  - All PROPOSED (PO for the contract; `eng`, `cra`, `lca`, `uxa` as named). None needs a new founder decision.
- **Catalogue:** `report_draft_model` unchanged (registered, closed by app configuration). BK-f (0154 to 0156) merged as fixed rules; no agent added.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**HEIM-DP HD-3: the optimiser does the planning work, the model only orders and translates (`aia` 2026-11-20 20:18, review 78, AUT-171 to AUT-177; answer to #1627):**
- **Label check:** HD-1 (#1623, not merged) is fixed rules only; no agent, no ledger write. No agent opened.
- **Recommendation:** the largest gain in home rostering is deterministic. First slice of HD-3a: «Vorwoche übernehmen», every copied row re-checked like a manual one (AUT-171). HD-3a needs no AI1; HD-3b (model) follows AI1.
- **Controls proposed:**
  - AUT-172: §5a measures on a frozen 20-person synthetic fixture, acts not minutes, per home and period, never per planner or staff member; no target set by `aia`.
  - AUT-173: «Sprache → Abwesenheit» is not the first model function (small gain, staff-data risk); if built: no reason field, IDs only from the home's list, ambiguous name → question, input text not stored.
  - AUT-174: soft criteria from a closed list of types, each with a source span, confirmed one by one; never relax a hard rule.
  - AUT-175: the model returns a permutation of rule-made option IDs; the gateway refuses foreign, missing or duplicated IDs; the pick is written through the re-checking command; cost through the AI1 reservation.
  - AUT-176: request-scoped keys instead of names; unit test on the request body.
  - AUT-177: fewer changes to other persons ranks first; each option shows how many others it moves.
  - All PROPOSED (PO; `eng`, `cra`, `lca`, `uxa` as named). None is a condition of HD-1.
- **Catalogue:** A16 added as PROPOSED.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**HD-1 merged as fixed rules; the residual list's way outs become commands, not re-typing (`aia` 2026-11-21 02:18, review 79, AUT-178, AUT-179):**
- **Label check:** HD-1 on `recovery/main` (`2378c2a`, migration 0160, ADR-223) is fixed rules only; no agent, no ledger write. No agent opened.
- **Controls proposed:**
  - AUT-178: «Dienst ersetzen ab Datum» as a planner command next to «Vorwoche übernehmen» (HD-3a); every row re-checked like a manual one; past rows untouched; R2 unchanged.
  - AUT-179: future assignments of a deactivated person shown as open items; release only by the lead's tap, row by row in the list; freed cells are ordinary gaps for HD-2.
  - Both PROPOSED (PO; `eng`, `uxa`, `cra` as named). Neither is a condition of HD-1 or HD-2.
- **HD-2:** prefilled order from a gap supported (eliminate step); «Nicht mehr gedeckt · kein Angebot offen» (FE-110 (b), #1636 probe) supported as a safety monitoring fix.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**HD-2 draft pre-read: one order path, prefill and withdrawal stay lean; an unsent draft needs an end (`aia` 2026-11-21 08:19, review 80, AUT-180 to AUT-182):**
- **Label check:** HD-2 draft #1641 (`5781ecd`) is fixed rules only; the send goes through `confirm_client_order`; no agent, no ledger write. No agent opened.
- **Controls proposed:**
  - AUT-180: a prepared, unsent order is listed before its shift starts and stops blocking the cell once the shift has started; no automatic send, no invented lead time.
  - AUT-181: «Lücken dieser Woche vorbereiten» as one prepare for all open gaps; each order still sent by its own tap with its own preview (no select-all).
  - AUT-182: prefill source and prefilled activities stored on the draft, so the unchanged-prefill share per home is the baseline any later activity proposer must beat.
  - All PROPOSED (PO; `eng`, `uxa` as named). None is a condition of HD-2.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**FE-111 places AI1 third; the AI1 brief carries the open controls (`aia` 2026-11-21 14:18, review 81, AUT-183):**
- **Label check:** HD-2 merged (`ca334ce`) and UXR-269 (#1661, `9e6612c`) are fixed rules only; no agent, no ledger write. AUT-180 stands on the merged code.
- **Control proposed:** AUT-183: AUT-166 to AUT-169 go into the AI1 brief before start; T-2 for AI1 is a double tap (one call), two reservations at the cap (one granted) and a timeout or truncated answer (no model line, the carer can still sign). PROPOSED (PO; `eng`, `cra` as named).
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**PERF1 reviewed: fail visible for hint lists, never for safety lists by default (`aia` 2026-11-21 20:18, review 82, AUT-184 to AUT-186):**
- **Label check:** PERF1 (`briefs/PERF1.md`) and ADR-226 DRAFT are fixed rules only; no agent, no ledger write, no model.
- **Controls proposed:**
  - AUT-184: one shared degrade helper for the overdue/stuck visit list on `/field` and `/team`; load failures counted per team and day on staging, and a smoke run fails when a hint list failed.
  - AUT-185: a safety list (safety alerts and any list `cra` names) is never put behind the generic degrade helper; its failure form is `cra`'s; until then it stays fail-hard.
  - AUT-186: the deterministic call-count budget is the acceptance signal, N from a stated horizon (UNKNOWN, PO).
  - All PROPOSED (PO; `eng`, `uxa`, `cra` as named). None changes PERF1's scope by itself.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**S-1 reviewed: safety reads fail visible, and so must the evaluator monitor (`aia` 2026-11-22 02:20, review 83, AUT-187 to AUT-189):**
- **Label check:** S-1 (#1677, `97d0256`) and PERF1 (#1671, draft `49d8325`) are fixed rules only. No agent, no ledger write, no model.
- **Controls proposed:**
  - AUT-187: signal read failures (server read, failed and hung poll) are counted per team and day under their own safety key; `staging-smoke` fails when the banner's unavailable or stale line appeared. Not a condition for #1677.
  - AUT-188 (high, #1679): the SIG2-11 evaluator health read returns `[]` on error and shows no warning. It must show a visible line (S-1 pattern).
  - AUT-189: a deterministic guard over getters that return an empty value on error, with an allowlist that names each getter's class.
  - All PROPOSED (PO; `eng`, `uxa`, `cra` as named).
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**ADR-227 reviewed: the AI1 integration adopts the reservation and T-2 controls; the live evaluation needs a reference (`aia` 2026-11-22 08:18, review 84, AUT-190 to AUT-193):**
- **Label check:** ADR-227 (DRAFT, `eng` 07:20) proposes a database reservation before every model call, one draft per report version and one retry, a kill-switch row that needs no restart, and an evaluation run on staging. Nothing is built; no model has run. PERF1 (`448e9c4`) is fixed rules only.
- **§8 controls on the AI1 path:** ledger, provenance per value, named confirmer, no accept-all, correction rate per agent and field, stop rule: IMPLEMENTED. Cost cap before the call (AUT-166) and T-2 (AUT-183): PLANNED in ADR-227.
- **Controls proposed:**
  - AUT-190: the live evaluation set is separate from the S2 control set. Each note carries a reference quoted from its own words (values, negations, side and place words; `cra` co-signs). Notes are multi-sentence. The size is stated with its upper bound (0 of n invented gives about 3/n).
  - AUT-191: AUT-167 (prompt pinned to the agent version) and AUT-168 (purpose measure, rule against model arm) go into the AI1 contract.
  - AUT-192: the price row is a dated reading with source and conversion rate, owned by `po` or `lca`. CHF is an estimate until then.
  - AUT-193: a snapshot refreshed by events for hint lists; safety signals stay live until `cra` decides.
  - All PROPOSED (PO; `eng`, `cra`, `lca` as named).
- **Catalogue:** `report_draft_model` unchanged (registered, closed by configuration). No agent added.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**AI1 draft #1697 pre-read: prompt pin met; a new version must not lift a reached stop (`aia` 2026-11-24 02:19, review 85, AUT-194 to AUT-196):**
- **Label check:** #1697 is a draft on `d5912c6`. Reservation, caps, kill switch and the prompt pin are IMPLEMENTED on the branch, not merged. No model has run. The purpose measure (AUT-168) and the live evaluation set (AUT-190) are not built yet.
- **Controls proposed:**
  - AUT-194: a fresh stop-rule window never opens a stop. The closed-check also reads the previous version's last window. A reached stop is lifted only by a switch event (`eng` and `cra`).
  - AUT-195: the measured values in the evaluation report and in AUT-168 come only from rows the server settled (supports `eng` R1).
  - AUT-196: the window key is (prompt version, model id). A model change repeats the evaluation run. Follow-up after the AI1 merge.
  - All PROPOSED (PO; `eng`, `cra`, `lca` as named).
- **Catalogue:** `report_draft_model` unchanged (version 1 registered on the branch, closed by configuration). No agent added.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**AI1 #1697 re-read: stop carry-over met; the stop rule must count only lines a reserved call produced (`aia` 2026-11-24 08:21, review 86, AUT-197 to AUT-199):**
- **Label check:** #1697 is a draft on `20e81b3`. AUT-194 (a stop carries over a prompt version change until a `cleared` event) is IMPLEMENTED on the branch, not merged. No model has run. AUT-168 and AUT-190 are not built yet.
- **Controls proposed:**
  - AUT-197: a report-draft proposal needs a settled `ok` reservation of the same report, one proposal per reservation; agent version and model id come from the reservation. Only such lines count in the stop rule and the correction rate (supports `eng` R7).
  - AUT-198: a `cleared` event names what it clears; only a `stop_rule` clear lifts a carried stop. Follow-up after the AI1 merge.
  - AUT-199: evaluation and AUT-168 figures use `measured_tokens` rows only and show the `bounded` and `reserve` counts; the kill-switch claim names in-flight calls.
  - All PROPOSED (PO; `eng`, `cra`, `lca` as named).
- **Catalogue:** `report_draft_model` unchanged. No agent added.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**AI1 #1697 re-read: proposals bound to a reserved call; the CI fake must never feed a measure (`aia` 2026-11-24 14:24, review 87, AUT-200):**
- **Label check:** #1697 is a draft on `2e4d5d8`. AUT-197 (a proposal needs a settled `ok` reservation of the same report, once; agent version from the reservation) is IMPLEMENTED on the branch (0170, pgTAP 170), not merged. The model id is still named by the session (residual carried to AUT-196). The CI fake provider is a test substitute, labelled so, guarded to the local CI stack. No model has run.
- **Controls proposed:**
  - AUT-200: every measure of the model (stop-rule window, correction rate, evaluation and AUT-168 reports, cost figures) excludes `ci-fake` rows; a `ci-fake` settle is labelled a fixture, not `measured_tokens`.
  - AUT-196 extended: when the window is keyed by model id, the id comes from the server, not from the session.
  - All PROPOSED (PO; `eng`, `cra` as named).
- **Catalogue:** `report_draft_model` unchanged. The CI fake is not an agent and is not listed. No agent added.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**HD-3a pre-read and INTAKE-E2E controls (`aia` 2026-11-24 20:20, review 88, AUT-201 to AUT-206):**
- **Label check:** AI1 merged at step (a) (`2f2d785`), status «regelbasiert, keine KI» until step (b); no model has run. HD-3a (#1729, draft `0c79ae8`) is a fixed-rule optimiser with the mark «Optimierung (feste Regeln)»; no model plans (FE-125 (1)). INTAKE-E2E IE-1 is fixed rules; IE-2 (model extraction) is PLANNED after AI1-F1 and step (b).
- **Controls proposed:**
  - AUT-201: a draft takeover writes one run record and stamps each inserted assignment with its run id; hand changes keep the stamp, so M1 is a query. Team level only.
  - AUT-202: M1 (founder wording), M1b (unchanged automatic shifts over all shifts of the plan) and gaps, at a named cut-off; M2 as measured durations plus hand steps; every figure «Simulation, synthetische Daten»; no target reported as reached on a scripted lead.
  - AUT-204: IE-1 uses Engine 1 as built (reach, eligibility, offer reasons, take); the click is the team's take.
  - AUT-205: extraction agent controls: source span per value, `null` kept, no accept-all on J1 safety items and J3 orders, catalogue entry only from the Fedlex list, correction rate and stop rule per field, synthetic evaluation set with absent, contradictory and negated values before any model call.
  - AUT-203, AUT-206: form proposals (own wish entry; countersignature inside the existing RN step).
  - All PROPOSED (PO; `eng`, `cra`, `lca`, `uxa` as named).
- **Catalogue:** `report_draft_model` unchanged. Candidate (PLANNED, not registered): `intake_extraction_model` (IE-2, level G, stage 1 synthetic only). The HD-3a optimiser is a rule, not an agent. No agent added.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**FE-126 target architecture, HEIM-DP controls (`aia` 2026-11-25 02:20, review 89, AUT-207 to AUT-211):**
- **Label check:** HD-3a on `d2696ac` is fixed rules (slice 2d wishes, no model); HD-3b HiGHS is a fixed rule; HD-3c (text → rules) and HD-3d (explanations of re-planning options) are a connected model only after AI1 step (b), test substitute before. The model never plans (FE-126 (3)).
- **Controls proposed:**
  - AUT-209 (HD-3c): proposals only for existing typed parameters, shown as a change with the source sentence, one confirmation per rule, no silent out-of-range value, same command and audit as a typed setting, correction rate and stop rule, synthetic evaluation set before any model call.
  - AUT-210 (HD-3d): the solver orders the options by its objective; the model explains from solver data only and never adds, drops or reorders an option; every shown option passes `verifyDraft`.
  - AUT-211: weight-profile and fairness reports at home level only, no person identifier.
  - AUT-207, AUT-208: rule proposals (pause per shift type; dated wishes as wishes, never as absences).
  - All PROPOSED (PO, founder via PO; `eng`, `cra`, `lca`, `uxa` as named).
- **Catalogue:** `report_draft_model` unchanged. Candidates (PLANNED, not registered): `plan_rule_parser_model` (HD-3c, level L, G where R-q), `replan_explainer_model` (HD-3d, level L, text only). The HD-3a and HD-3b optimisers are rules, not agents. No agent added.
- Stage 1 applies to synthetic data only; stage 0 to real data. No provider chosen by `aia`, no data moved.

**HD-3a slice 3 take-over record (`aia` 2026-11-25 08:19, review 90, AUT-201, AUT-212):**
- **Label check:** `institution_apply_draft` and `institution_draft_runs` on `409356f` are fixed rules; provenance is `optimizer_rules` only, checked by the database. No model.
- **Control status:** AUT-201 (provenance per take-over) met in substance; open until the M1 query matches the e2e figure. AUT-212 (PROPOSED): store proposed rows and gaps per draft; M1 reports at home level, never by actor.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3a slice 4 draft screen (`aia` 2026-11-25 09:45, review 91, AUT-212):**
- **Label check:** «Plan vorschlagen» and «Vorschlag übernehmen» on `e83fbc8` are fixed rules; the draft view saves nothing; provenance `optimizer_rules`. No model.
- **Control status:** one decision per shown plan, no accept-all question arises (no model values). AUT-212 narrowed: deselection is 0 by construction (all shown rows are sent); gaps left and solver ms are still not in the run record (PROPOSED).
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3a slice 6 planning inputs (`aia` 2026-11-25 14:21, review 92, AUT-213):**
- **Label check:** the FE-128 forms on `a2df8eec` are fixed rules; NAVORA proposes no planning value; a missing Pensum or weekly target makes the draft fail closed and name the field. No model.
- **Control status:** no model value, so no accept-all question arises. AUT-212 unchanged (PROPOSED). AUT-213 (PROPOSED, medium): one table form for Pensum of all persons; import only in Phase B with `lca`.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3a gate and FE-130 (`aia` 2026-11-25 16:53, review 93, AUT-214 to AUT-216):**
- **Label check (gate):** HD-3a on `203507b` is fixed rules; marks «Optimierung (feste Regeln)» and «Arbeitszeitgesetz nicht abschliessend geprüft» in the draft head on every branch; provenance `optimizer_rules` only. No model. `aia-gate: #1729 203507b clear` (7167436021), «Simulation, synthetic data».
- **Control status:** M1 retention is computable from `institution_draft_runs` plus the unassign audit (insert/delete only). AUT-214 (PROPOSED, low): name the M1 form in the acceptance record. AUT-215 (PROPOSED, low): M1 per home only, `applied_by` never read per person. AUT-212 unchanged.
- **FE-130 (D-16, QG2 PLANNED):** all fixed rules; no AI triage of quality events or severities (hard rule). AUT-216 (PROPOSED, medium): one open care-plan review signal per client, not one per event.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**ORDER-F1 stabilisation (`aia` 2026-11-26 02:20, review 94, AUT-217 to AUT-219):**
- **Label check:** ORDER-F1 on `992a7e3c` is a performance and availability fix of a deterministic reading (fixed rules, no model). A failed list read is shown as a failure, never as an empty list.
- **Control status:** no model value, so no suggestion-ledger or accept-all question arises. AUT-217 (PROPOSED, medium): a parallel-render smoke check so the `57014` criterion does not rest on a manual Render-log read alone. AUT-218, AUT-219 (PROPOSED, low): smoke path 3 picks the next valid day; a reporter that cannot read results says so.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**ORDER-F1 follow-up fixes (`aia` 2026-11-26 08:18, review 95, AUT-220, AUT-221):**
- **Label check:** ORDER-F1-F2 (`00b59f9d`), F3 (`57d1ae4d`) and F5 (#1780, not merged) are speed fixes of deterministic readings, including the Engine 1 offer reasons (fixed rules, no model). The `/team` offer list now fails visibly and never reads as «no offer».
- **Control status:** no model value, so no suggestion-ledger or accept-all question arises. AUT-220 (PROPOSED, low): budget tests also under forced join orders. AUT-221 (PROPOSED, low): the parallel-render smoke check of AUT-217 also on `/team`.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3s split shift (`aia` 2026-11-26 14:25, review 96, AUT-222 to AUT-224):**
- **Label check:** HD-3s (brief approved 11:39, draft #1790 `2ef2dfe5`) is fixed rules in solver, verifier and database; marks «Optimierung (feste Regeln)» and «Arbeitszeitgesetz nicht abschliessend geprüft» per the brief. No model, no proposed AI value.
- **Control status:** no model value, so no suggestion-ledger or accept-all question arises. A split-shift gap is not orderable (fail closed, visible reason). AUT-222 (PROPOSED, medium): count remaining split-shift gaps on the seed and order HD-3s-F2 before the HD-3b acceptance if any remain. AUT-223 (PROPOSED, low): one PO rule on `planner` for shift type commands. AUT-224 (PROPOSED, low): one shared plan-pinning helper for new budget tests. AUT-220 closed.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3s gate and `lca` follow-ups (`aia` 2026-11-26 20:18, review 97, AUT-225, AUT-226):**
- **Label check:** #1790 head `27cb1fc6` (code unchanged since `2ef2dfe5`) and follow-ups HD-3s-F1, F3, F4, F5 (PLANNED, before real data) are fixed rules; values only from the `lca` reading and the founder (FE-127). No model, no proposed AI value.
- **Control status:** no model value, so no suggestion-ledger or accept-all question arises. AUT-225 (PROPOSED, medium): checks fixed by the split type (span, block length, night time) once at type save, not at every «übernehmen», to keep plan warnings meaningful. AUT-226 (PROPOSED, low): «Pause frei» as one audited attribute per split type, default not confirmed (gap counts as working time).
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3s-F2, HD-3a-F3, HD-3b-0 and FE-136 (`aia` 2026-11-27 02:19, review 98, AUT-227 to AUT-230):**
- **Label check:** HD-3s (merged `7e48a7a4`, not accepted), draft #1808 HD-3s-F2 (`0866c705`), the HD-3a-F3 draft and the HD-3b-0 direction (FE-134) are fixed rules. FE-134 keeps any future solver a fixed rule behind the existing checks (never a model, never a direct database write). FE-136 (14): AI may explain, never override a hard rule; consistent with §8. No model, no proposed AI value.
- **Control status:** no model value, so no suggestion-ledger or accept-all question arises. AUT-227 (PROPOSED, medium): one report and signature per split take instead of two (later follow-up; `cra`, `lca`). AUT-228 (PROPOSED, medium): monthly target entered once with a validity, warning at entry. AUT-229 (PROPOSED, medium): HD-3b-0 measures lexicographic in the founder's order, fairness as team dispersion without names. AUT-230 (PROPOSED, low): order offer as the first notification candidate.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3s-F2 accepted, STG-SMOKE-3, HD-3s-F2-F1 (`aia` 2026-11-27 08:20, review 99, AUT-231 to AUT-234):**
- **Label check:** HD-3s-F2 (accepted for the simulation on `1aeb5459`), STG-SMOKE-3 (#1821) and HD-3s-F2-F1 (brief) are fixed rules. No model, no proposed AI value.
- **Control status:** AUT-231 (PROPOSED, medium): every writer, including the automatic PLAN2 series and the AI1 day-plan apply, reads the take-window check before it writes and leaves a conflicting slot open with a reason; this is the control a future model behind AI1 inherits (a proposal never reaches a write that silently releases a take). AUT-232 (PROPOSED, medium): offer-to-take time at home/team level from existing timestamps, never per member; aggregation floor UNKNOWN (`lca`). AUT-233, AUT-234 (PROPOSED, low). AUT-222 closed (count 0 named).
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**STG-SMOKE-3 accepted, draft #1825 HD-3s-F2-F1 (`aia` 2026-11-27 14:18, review 100, AUT-235 to AUT-238):**
- **Label check:** STG-SMOKE-3 (accepted as test guard on `4130c011`) and draft #1825 (`c790a43b`, not merged) are fixed rules. No model, no proposed AI value.
- **Control status:** AUT-235 (PROPOSED, medium): a proposer reads the same busy truth as its confirmer (the AI1 day plan `plan3_lines` must read `member_take_window`), so no line is proposed that the confirm must refuse; a precondition before any model sits behind AI1, because a weaker proposer inflates the correction rate. AUT-236 (PROPOSED, medium): every writer names the take on the backstop refusal; the series leaves the conflicting slot open (AUT-231 (2)). AUT-237, AUT-238 (PROPOSED, low). AUT-231 (1) and AUT-233 reflected on the branch.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**FE-137, HD-3a-F1 and HD-3a-F3 contract-ready (`aia` 2026-11-27 20:18, review 101, AUT-239 to AUT-242):**
- **Label check:** HD-3s-F2-F1 (merged `2ca16e9c`, not accepted), HD-3a-F1 and HD-3a-F3 (approved briefs, not built) are fixed rules and arithmetic («Keine KI»). No model, no proposed AI value.
- **Control status:** AUT-241 (PROPOSED, medium) extends the AUT-235 control to the nursing-home planner: proposer and take-over read one database reading of R-h (`private.institution_rule_breaches`), with a parity test (0 refusals after a fresh proposal on unchanged inputs). This is a precondition before HD-3b-0 compares solvers and before any ranking engine (Engine 2) sits behind the planner. AUT-239, AUT-240 (medium) and AUT-242 (low) are form proposals for the monthly target and the refusal path.
- **Stage note:** AI1-F1 placed before the first package with a connected model; BK-d (needs a model) formally deferred to «BK-Abschluss» (FE-137 (4)).
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3a-F1 merged, ENG-PH1, ADR-231 draft HD-3a-F3 (`aia` 2026-11-28 02:18, review 102, AUT-243 to AUT-245):**
- **Label check:** HD-3a-F1 (merged `bf9185c0`, not accepted), the ADR-231 draft (HD-3a-F3) and HD-PEN-HAND (ENG-PH1, not briefed) are fixed rules and arithmetic («Keine KI»). No model, no proposed AI value.
- **Control status:** AUT-241 IMPLEMENTED in `bf9185c0` (one database reading of R-h on «übernehmen»); ADR-231 keeps the monthly target inside the same rule source with a planner parity test, so the precondition before HD-3b-0 and any ranking engine (Engine 2) holds in the draft. AUT-243 (medium): a confirm that appears on every hand assignment is a click-through risk; fix in place. AUT-244 (medium): no weekly maximum bounds a week under a monthly target; optional home value, no number from `aia`. AUT-245 (low): spread reported at home level, no per-person list.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3a-F3 merged, HD-3a-F1 accepted, ADR-232 draft HD-PEN-HAND (`aia` 2026-11-28 08:19, review 103, AUT-246, AUT-247):**
- **Label check:** HD-3a-F3 (merged `bf64e753`, not accepted), HD-3a-F1 (accepted for the simulation on `c2a38a9a`) and the ADR-232 draft (HD-PEN-HAND) are fixed rules and arithmetic («Keine KI»). No model, no proposed AI value.
- **Control status:** the one-rule-source property (AUT-241, closed with the HD-3a-F1 acceptance) now holds for R-m as well: planner and confirmer read one database reading, so the precondition before HD-3b-0 and any ranking engine (Engine 2) stands. AUT-246 (medium): one audited «aus Vormonat übernehmen» for the whole home and «an Leitung melden» for the planner. AUT-247 (medium): the fail-open backlog of HD-PEN-HAND shown as one count line with the fix, not as a click-through. AUT-245 closed; AUT-240 implemented.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-PEN-HAND accepted, HD-3s-F2-F1-F1 branch #1872, HD-PEN-HAND-F1 brief (`aia` 2026-11-28 14:25, review 104, AUT-248 to AUT-250):**
- **Label check:** HD-3a-F3 (accepted `8fa8f90a`), HD-PEN-HAND (accepted `ed7759e8`), HD-3s-F2-F1-F1 (branch #1872, not merged) and HD-PEN-HAND-F1 (brief) are fixed rules and display («Keine KI»). No model, no proposed AI value.
- **Control status:** the AUT-235 control (a proposer reads the same busy truth as its confirmer) holds for open visits in the pause of a split take on branch #1872; for assigned take visits under «zugewiesene neu planen» it does not yet (AUT-248, medium; probe #1868 §4). Entry condition for AI1-F1 «every proposed line is confirmable on unchanged inputs»: partly met. AUT-249 (low): a pre-save note that announces a refusal should also name the next step. AUT-250 (medium): the missing value, entered by the lead in the warning box, replaces a confirmation; no value is filled in by NAVORA or an AI.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3s-F2-F1-F1 accepted, HD-PEN-HAND-F1 PR #1885, draft #1893 (`aia` 2026-11-28 20:18, review 105, AUT-251):**
- **Label check:** HD-3s-F2-F1-F1 (accepted `9d5d90fa`), HD-PEN-HAND-F1 (#1885, `37d43908`, not merged) and HD-3s-F2-F1-F2 (draft #1893, not active) are fixed rules, navigation and display («Keine KI»). No model, no proposed AI value.
- **Control status:** new control pattern on #1885, supported: a return path never carries an earlier confirmation; the database re-reads every rule when the person comes back (no stale rule list confirmed). The AUT-235 control (proposer reads the confirmer's busy truth) is accepted for the pause of a split take and implemented on draft #1893 for assigned take visits (AUT-248): one predicate shared by proposer and confirm. AUT-251 (low): keep the pending assignment after a failed save as well.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**HD-3s-F2-F1-F2 and HD-PEN-HAND-F1-F1 merged, brief HD-PEN-HAND-F1-F2 (`aia` 2026-11-29 02:18, review 106, AUT-252):**
- **Label check:** HD-3s-F2-F1-F2 (`7fa5597e`), HD-PEN-HAND-F1-F1 (`67438d35`), both merged, not yet accepted, and HD-PEN-HAND-F1-F2 (brief) are fixed rules and display («Keine KI»). No model, no proposed AI value.
- **Control status:** the return-path control (no carried confirmation, fresh rule check) now holds on `recovery/main` for success, removal and every known error code; the brief extends it fail closed to unknown codes (classification by the closed success list). This is the pattern any later AI-proposal return path should follow: an unrecognised result is treated as «nothing saved». AUT-252 (medium) is a process finding, not a control.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**ADR-234 DRAFT HD-3b-0 solver benchmark and probe #1922 (`aia` 2026-11-29 08:25, review 107, AUT-253 to AUT-255):**
- **Label check:** ADR-234 (DRAFT, PROPOSED, no brief, founder release open) and the probe (test only, red by design) are fixed rules plus a deterministic optimiser («mathematischer Optimierer, kein gelerntes Modell»). This is Engine 1 (hard rules and their best valid plan), not Engine 2 (AI ranking). No model, no proposed AI value.
- **Control status:** supported controls: the planner never writes (only `institution_apply_draft`), fail closed to the greedy on any violation, timeout or solver error, constraints generated from the same rule functions (one rule reading). Added proposals: compare a dependency-free improvement pass beside HiGHS before choosing (AUT-253); a database parity case for candidate rows (AUT-254); `scoreDraft` output team level only, no person id (AUT-255). Rule for a later Engine 2: an explanation may only rephrase a recorded rule reason code, never create one.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**Brief FIELD-ERR-F1, HD-TXT-F2 #1934, ADR-234 addendum (`aia` 2026-11-29 14:20, review 108, AUT-256 to AUT-258):**
- **Label check:** FIELD-ERR-F1 (approved, not built) and HD-TXT-F2 (#1934, gate window) are fixed rules and honest display, «Keine KI»; correct.
- **Control added (applies to every confirmer field, including later Engine 3 report drafts):** a failed or refused save never drops the text the confirmer typed and never shows a draft as signed; the error text is shown only while the refreshed stored status is unchanged (`eng` 14:13). Proposed test: AUT-256 (PROPOSED, medium). Retry by one idempotency key per intent: AUT-257 (PROPOSED, low). One shared error helper for `/field` actions: AUT-258 (PROPOSED, low).
- **ADR-234 addendum:** AUT-253 to AUT-255 adopted in the plan (PLANNED, DRAFT); they stay open until delivered.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**Brief HD-3b-0 approved, FIELD-ERR-F1 #1944 (`aia` 2026-11-29 20:20, review 109, AUT-259, AUT-260):**
- **Label check:** HD-3b-0 (approved, FE-139; not built) is fixed rules plus a deterministic search, Engine 1, «kein KI-Modell angebunden»; correct. FIELD-ERR-F1 is a fixed rule, «no AI»; correct.
- **Control added (applies to every deterministic planner or search, and later to any Engine 2 ranking):** the result must not depend on wall-clock time; only a fixed iteration limit decides, and a time limit may only return the complete fallback plan, proven by one test with an injected clock (AUT-259, PROPOSED, medium). A measure that leaves a group out reports that group's load as a team-level sum, so a gain cannot come from moving burden onto unmeasured people (AUT-260, PROPOSED, low).
- **Status:** AUT-253 to AUT-255 in the approved contract (PLANNED). AUT-256, AUT-258 implemented on branch `db87e784` (not merged).
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; stage 0 real data.

**Gate HD-3b-0 #1952, brief HD-3b-0-H (`aia` 2026-11-29 21:38, review 110, AUT-261 to AUT-264):**
- **Label check:** HD-3b-0 (#1952, head `5f27b070`) is fixed rules plus a deterministic search, «kein KI-Modell angebunden», in the code, the report and the PR. That is correct, and `aia-gate` is clear. HD-3b-0-H (approved 21:20, FE-141) is mathematical optimisation plus a seeded Monte-Carlo measure, with no model. That is correct too. Both are Engine 1 and D-35 stage 0.
- **Controls added:** they apply to every exact or heuristic solver, and later to any Engine 2 ranking.
  - (1) The solver runs on one thread with a fixed seed. A deterministic work limit decides the stop, and a canonical tie-break picks among equal optima. The wall clock is only a safety net (AUT-261, PROPOSED, medium).
  - (2) A probability used for simulation or planning is keyed by day or shift class, or is one global rate. It is never an attribute of a person, and never estimated per person from real data (AUT-262, PROPOSED, medium).
  - (3) The PRNG is in the repo and seeded. No `Math.random` or `Date.now` in the result path (AUT-263, PROPOSED, low).
  - (4) The load of every group a rank cannot measure is reported as team sums. On the 60-person home that is 48 of 60 persons (AUT-264, PROPOSED, medium; follows AUT-260).
- **Status:** AUT-253 to AUT-255 and AUT-259 met on `5f27b070`, not merged. They close with the merge. AUT-256 and AUT-258 are merged in #1944 (`4026c9fb`), not yet accepted.
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Gate HD-3b-0-H #1966 (`aia` 2026-11-29 23:43, review 111, AUT-265 to AUT-267):**
- **Label check:** HD-3b-0-H (#1966, head `499bc3c1`) is branch and bound plus a seeded Monte-Carlo measure, «kein Modell». The label is correct in the code, the report and the PR, and `aia-gate` is clear. It is Engine 1, D-35 stage 0.
- **Controls added:**
  - (1) A team-level sum over a group is shown only when the group reaches a minimum size. Below it, only the count is shown. `lca` sets the size, and no number is set here. This applies to every planner report, and later to any Engine 2 explanation (AUT-265, PROPOSED, medium).
  - (2) A planner may be switched on for a screen only when its work limit binds before the wall clock on the target machine, or when the safety-net rate there has been measured as zero. Otherwise the same input gives a different plan depending on machine speed (AUT-266, PROPOSED, medium; extends AUT-259 and AUT-261 from tests to production).
- **Status:** AUT-261 to AUT-264 are met on `499bc3c1`, not merged; they close with the merge. AUT-253 to AUT-255 and AUT-259 are merged in #1952 (`9764b171`); they close with its acceptance.
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**ADR-237 draft and probe #1973 for HD-3b (`aia` 2026-11-30 02:18, review 112, AUT-268 to AUT-271):**
- **Label check:** ADR-237 keeps the planner a rule proposer (Engine 1, «kein Modell», D-35 stage 0). Storing the proposal gives this proposer shown rows, source, a named confirmer and a team-level correction rate from the difference.
- **Controls added:**
  - (1) A proposal record that the user path can write is labelled «Vorschlag laut App»; its attribution value is re-opened with `lca` before any real-data gate (AUT-268, PROPOSED, medium).
  - (2) Where an optimizer can trade one shift class against another, a fixed per-class guard is the default and the fallbacks are counted per home and period; a per-use clinical trade-off is not put on the lead without a Clinical Owner weight (AUT-269, PROPOSED, medium).
  - (3) Correction or change rates of any proposer are reported per home and period only, never per actor or assigned person (AUT-270, PROPOSED, medium; extends the no-per-person rule of §8).
- **Status:** AUT-261 to AUT-264 merged in #1966 (`e1d725b7`), close with its acceptance. Register entry for the planner still needs a stop rule and an evaluation record.
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Gate HD-3b #1975 (`aia` 2026-11-30 04:42, review 113, AUT-272 to AUT-275):**
- **Label check:** HD-3b (head `d083511e`) switches the optimizer on in `/heim` as a stored proposal, «Vorschlag laut App», provenance `optimizer_rules`, no model. It is Engine 1, D-35 stage 0. The register needs for this proposer are now partly met: shown rows, a source per proposal (solver, reason), a named confirmer (the person who clicks «übernehmen»), and a team-level change measure from the difference. A stop rule and an evaluation record are still OPEN.
- **Controls added:**
  - (1) A stored proposal that nobody applies is not kept without end: replace it or prune it after a period `lca` sets (AUT-273, PROPOSED, medium).
  - (2) A safety signal on a hand change is a count line after the act, not an approval before it, unless the Clinical Owner sets a weight (AUT-275, PROPOSED, low).
- **Status:** AUT-261 to AUT-264 closed (HD-3b-0-H accepted on `17ee41cc`). AUT-267 to AUT-271 are met on `d083511e`, not merged. AUT-265 and AUT-266 are OPEN.
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Gate HD-3b #1975 renewed head (`aia` 2026-11-30 05:45, review 114, AUT-276 to AUT-278):**
- **Label check:** unchanged on `2ee75da1`: stored rule proposal, «Vorschlag laut App», `optimizer_rules`, no model; Engine 1, D-35 stage 0. New: only the newest proposal of a home and period can be confirmed (`proposal_superseded`), so the confirmed reference is always the newest shown proposal.
- **Controls added:**
  - (1) A proposal that can no longer be confirmed keeps no person rows; a stub is enough (AUT-276, PROPOSED, medium; extends AUT-273).
  - (2) A runtime margin is recorded as p95 and maximum on the target machine, not read from one CI run (AUT-277, PROPOSED, low).
- **Status:** AUT-267 to AUT-271 still met on `2ee75da1`, not merged. AUT-265, AUT-266, AUT-273 OPEN. AUT-278 (PROPOSED, low) is a count only.
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Gate HD-3c-0 #1998 (`aia` 2026-11-30 13:26, review 115, AUT-279 to AUT-281):**
- **Label check:** HD-3c-0 (head `496351d4`) has a fixed-rule validator (the unchanged staffing and wish commands) and an empty-form test substitute for text to form. No parser, no model. Engine 1, D-35 stage 0. `effective` is computed live, so a rule that does not act is never shown as acting.
- **Controls added:**
  - (1) A confirmation that overwrites a stored rule names the value it replaces and keeps it in the record (AUT-279, PROPOSED, medium).
  - (2) A model proposal is kept in an append-only ledger that survives deletion of its source note, without the free text (AUT-280 (1), PROPOSED, medium).
  - (3) A model never fills a person field from free text; the human picks the person (AUT-280 (2), PROPOSED, medium).
  - (4) A model whose input is free text that can hold staff data runs on synthetic homes only until the owner decides a later stage (AUT-280 (3); D-35 rule A).
- **Status:** `plan_rule_parser_model` (HD-3c-1) stays a PLANNED candidate, not registered. Its open register needs are a ledger, a stop rule and an evaluation set.
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Brief HD-3d-0 and draft #2004 (`aia` 2026-11-30 14:23, review 116, AUT-282 to AUT-286; early read, no gate line):**
- **Label check:** the replacement options are a fixed rule (`blockFor` plus `verifyDraft`, fixed order key), the «warum» text is a fixed template, and there is no model (branch `cc1482b6`, not merged). Engine 1, D-35 stage 0. AUT-210 is adopted: a later model explains and never orders.
- **Controls added:**
  - (1) A rule that offers options records the position chosen and the number shown, at home level, so its order can be measured without storing the options (AUT-282, PROPOSED, medium).
  - (2) A plan cell filled for a person who was neither asked nor informed is never presented as confirmed by that person; the confirmation text says the app does not notify her (AUT-283, PROPOSED, medium).
  - (3) An explaining model gets structured option facts only (no names, ids or free text), may name only facts in its input, never ranks, and fails closed to the fixed template (AUT-286, PROPOSED, medium).
- **Catalogue:** `replan_explainer_model` (HD-3d-1) stays a PLANNED candidate, not registered. Its register needs are the AUT-286 contract, a ledger of shown texts, a stop rule and a synthetic evaluation set. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Gate HD-3c-0 #1998 delta (`aia` 2026-12-01 00:41, review 117, AUT-287, AUT-288; AUT-279 closed):**
- **Label check:** head `f4a05e22`. The CGR-305 lowering check is a fixed rule; `would_lower` writes nothing. Text → form is still the empty-form test substitute. No model. Engine 1, D-35 stage 0.
- **Control (1) of the HD-3c-0 block (AUT-279) is IMPLEMENTED on the branch:** `previous` and `lowered` are in the answer and the audit row; «bisher → neu» is on screen for a lowering.
- **Control added:** a refused safety-relevant confirmation is counted per home and period, without text or person, so the guard's effect can be measured (AUT-287, PROPOSED, low).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Early read HD-3d-0 #2004 rebuilt head (`aia` 2026-12-01 02:20, review 118, AUT-289; AUT-282, AUT-285, AUT-283 (1) met on the branch):**
- **Label check:** head `7330b0bd`. Fixed rules, one rule and order source with the weekly draft (score tuple), fixed template, no model. Engine 1, D-35 stage 0. No gate line until the merge-up after #1998 (AUT-288).
- **Controls of the HD-3d-0 block:** «chosen position and count shown recorded at home level» IMPLEMENTED on the branch; «no cell presented as confirmed by an uninformed person» met in part (view note; the person's own accept stays a follow-up).
- **Control added:** a measure input is range-checked where it is written, and a null is reported as unknown, never as a value (AUT-289, PROPOSED, low).
- **Catalogue:** unchanged. `replan_explainer_model` (HD-3d-1) stays a PLANNED candidate. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Gate HD-3d-0 #2004 merge-up head (`aia` 2026-12-01 08:19, review 119, AUT-290; AUT-288 closed; `aia-gate` clear on `e531edfa`):**
- **Label check:** head `e531edfa`. No HD-3d-0 code changed since `7330b0bd`; fixed rules, one order source, fixed template, no model. Engine 1, D-35 stage 0.
- **Control added:** a list cap never removes the only option that restores a missing grade; the order is one key sequence in one source (AUT-290, PROPOSED, low; with `cra` CGR-311 and the PO order decision 05:39).
- **Catalogue:** unchanged. `replan_explainer_model` (HD-3d-1) stays a PLANNED candidate; it may explain the order, never change it. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Gate HD-3b-F1 #2012 (`aia` 2026-12-01 12:42, review 120, AUT-291; AUT-274 met, AUT-275 line met; `aia-gate` clear on `211d7ea1`):**
- **Label check:** head `211d7ea1`. «Vorschlag laut App, gespeichert.» is unchanged. The code has fixed rules plus the existing optimizer and no model, `fetch` to an AI host or new dependency. Engine 1, D-35 stage 0.
- **Controls met (IMPLEMENTED on the branch; they close with the merge):** no actor key, and no key outside the fixed list, in the proposal read-back (AUT-274, pgTAP 197). A hand change that takes out a required grade is shown as a count per shift class, with no weight, no person and no dialog (AUT-275 line; CGR-301 (a)(b)).
- **Control added:** a monitor line that cannot be computed says so instead of disappearing (AUT-291, PROPOSED, low).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Gate HD-3b-F-MONAT #2017 (`aia` 2026-12-01 13:53, review 121, AUT-292; `aia-gate` clear on `2e7efa7a`):**
- **Label check:** head `2e7efa7a`. The month view keeps «Vorschlag laut App, gespeichert.» It runs the same fixed rules plus the optimizer under work limits, stored once. No model, no `fetch` to an AI host, no new dependency. Engine 1, D-35 stage 0.
- **Control added:** a proposal that replaces another one of the same lead is counted per home and period, with no actor, before any notice or lock is built (AUT-292, PROPOSED, low; it widens AUT-278).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Early read HD-3c-0-S1 #2044 draft (`aia` 2026-12-01 14:21, review 122, AUT-293; no gate line, not ready-reported):**
- **Label check:** head `138bf9e2`. Fixed rules only (lowering box, `stale` check, per-cell key); no model, no `fetch` to an AI host, no new dependency. D-35 stage 0.
- **Control added:** the audit row of a staffing-rule write says whether the lowering went through the box, so a one-step lowering on the direct path is countable; a future HD-3c-1 draft may lower only through the box (AUT-293, PROPOSED, low; stage-1 precondition for HD-3c-1 with AUT-280).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Gate HD-3b-0-P #2019 (`aia` 2026-12-01 14:44, review 123, AUT-294; `aia-gate` clear on `03384694`):**
- **Label check:** a fixed, checkable rule plus a seeded measure with example rates (test substitute, «Beispielwert, keine Statistik»). No model, no `fetch` to an AI host, no new dependency. D-35 stage 0.
- **Founder contract:** robustness steers no plan. `absenceRobustness` has no caller in `src/`; only the bench and the unit tests use it. ADR-241 (2) is not built.
- **Control added:** if a robustness figure is ever reported beyond the bench, it is split by shift class at team level only, never per person (AUT-294, PROPOSED, low; extends AUT-262).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Brief HEIM-DP-R (`aia` 2026-12-01 20:20, review 124, AUT-295 to AUT-297):**
- **Label check:** «AI leverage: Keine» is correct. R1 to R6 are fixed rules, texts and tests; the month proposal stays the stored mathematical proposal; no model, no AI host, no new dependency. D-35 stage 0.
- **Control added:** the guard that keeps the robustness figure out of the plan matches the resolved module (relative imports inside `home-plan` included), proven by a red-before probe (AUT-295, PROPOSED, medium). AUT-293 closes when R2 enforces the confirmation on every path.
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Pre-read R2 CGR-315 #2062 (`aia` 2026-12-01 21:20, review 125, AUT-298; no gate line, no ready report):**
- **Label check:** fixed, checkable rule; no model, no AI host, no new dependency. D-35 stage 0.
- **Control added:** the lowering confirmation is caller-asserted, so a future HD-3c-1 draft path never sends it; the lead's box is the one write, proven by a red-before test (AUT-298, PROPOSED, low; replaces AUT-293 (3); stage-1 precondition for HD-3c-1 with AUT-280).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Pre-read HEIM-DP-R hand-over R3 to R6 (`aia` 2026-12-01 23:23, review 126, AUT-299; no gate started, FE-145):**
- **Label check:** #2069, #2070, #2072, #2073 are fixed rules, texts, tests and staging maintenance; no model, no AI host, no new dependency. D-35 stage 0.
- **Controls met:** the robustness guard matches the resolved module and is proven red-before in CI (AUT-295, #2073); an unread grade check shows «nicht geprüft», never a count (AUT-291, #2072). Both close on their merge commits.
- **Control added:** the count of replaced month proposals counts only open (not taken over) proposals, orders by the insert sequence as the database does, and lives in a repository file (AUT-299, PROPOSED, low; corrects the AUT-292 query).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**Gate R4 #2072 `a2a89687` (`aia` 2026-12-02 02:18, review 127):**
- Label check: fixed rules, texts, a read-only SQL file and tests; no model, no provider, no data moved (D-35 rule A).
- **Control met:** the replaced-month count counts only open proposals, orders by `seq` and lives in `scripts/monitoring/aut-292-superseded-month-proposals.sql` (AUT-299, IMPLEMENTED on the PR head, not merged).
- `aia-gate` clear on `a2a89687`; valid after a merge-up only with a byte-identical PR diff (AUT-50).

**HEIM-DP-R merged R1 to R6 (`aia` 2026-12-02 08:18, review 128):**
- Label check: R2 is a fixed database rule (no lowering without the shown confirmation, on every path), R5 a test guard; no model, no provider, no data moved (D-35 rule A).
- **Controls met on merge commits:** AUT-291 and AUT-292/AUT-296/AUT-299 on `4016b215`, AUT-295 on `5da9971c`; AUT-293 superseded by migration 0201 (AUT-298 stays open as the HD-3c-1 precondition).
- **Control proposed:** the founder walk-through and a later ward-lead onboarding are generated from the tested smoke paths, never kept by hand (AUT-303, PROPOSED, low).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**HEIM-DP accepted for the simulation; hypothesis E; ADR-243 draft (`aia` 2026-12-02 14:18, review 129):**
- Label check: block HEIM-DP accepted by `po` on `6a93445e` (gate «Simulation, synthetic data»); fixed rules and mathematical optimisation, no model, no provider, no data moved (D-35 rule A).
- **Control proposed:** the month take-over stays one action of the ward lead (the named confirmer); rows that pass the fixed rules are never taken over automatically; the database re-checks every row (IMPLEMENTED). An «exceptions-only» view may hide clean days but never confirm them (AUT-304, PROPOSED, low).
- **Measure proposed:** plan-load failures per home and week (AUT-305, low; ADR-243 draft, #2110).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**HEIM-ACL station access (`aia` 2026-12-02 20:19, review 130):**
- Label check: brief HEIM-ACL (FE-148) and draft #2116 `29e89516` are fixed access rules in the database, fail closed; no model, no provider, no data moved (D-35 rule A); no `aia` gate needed.
- **Boundary for later agents:** any agent acting for a station lead or a staff member reads and writes only through the same role- and station-checked functions; never a wider read for the agent than for the person it acts for (IMPLEMENTED as the boundary on #2116, not merged).
- **Control proposed:** a person is identified in the plan through one account ↔ roster link, never by matching a display name; for staff, the readable station follows the roster's home station, and an inactive roster row ends the station access (AUT-306, PROPOSED, medium; `lca`).
- **Measure proposed:** minutes from a short-notice absence recorded by a station lead to a gap order sent, per home and month (AUT-307, medium).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**HEIM-VIEWS station views and «Zu erledigen» (`aia` 2026-12-03 02:30, review 131):**
- Label check: brief HEIM-VIEWS (FE-149) and #2120 `20fd03df` are fixed view logic over the one `institution_plan` read; no model, no provider, no data moved (D-35 rule A); no `aia` gate needed.
- **Control for later agents:** an agent that drafts «what to do» for a lead may order and word stored facts, never mark an item done or hide one; only a stored action (assignment, order, absence) removes an item.
- **Control proposed:** an exceptions list states the window it checked and reads from today forward, never only a calendar week, so «nothing to do» is never shown for days not checked (AUT-308, PROPOSED, medium; `po`, `uxa`, `cra`).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**HEIM-VIEWS-F2 follow-ups (`aia` 2026-12-03 08:20, review 132):**
- Label check: brief HEIM-VIEWS-F2 and #2141 `48517b1a` are fixed view logic over `institution_plan`; no model, no provider, no data moved (D-35 rule A); no `aia` gate needed.
- **Control met on #2141 (closes on merge):** the exceptions list reads from today over a named window (14 days, PO decision), never only a calendar week (AUT-308).
- **Control recorded:** an exceptions list fails closed on an input it does not understand: a rule code the app does not know reads as an open warning in words, never as confirmed or as nothing to do (`unknown_open`, #2141).
- **Control proposed:** an exceptions list counts each open cause once; a summary line and per-item lines must not count the same fact twice (AUT-309, PROPOSED, medium; `po`, `cra`, `uxa`).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**HEIM-VIEWS-F3 and STG-DB-57014 (`aia` 2026-12-03 14:18, review 133):**
- Label check: brief HEIM-VIEWS-F3 (PO approved 12:39) and #2158 STG-DB-57014 (`e05b1ab2`, ready for review) are fixed view logic and fixed, checkable rules; no model, no provider, no data moved (D-35 rule A); no `aia` gate needed.
- **Control adopted (closes with F3 on merge):** an exceptions list counts each open cause once (AUT-309 → F3 criterion 4, with the negative case «hours line missing → rule point stays»; red probe #2160).
- **Control recorded:** one sign means one thing: a sign that reads as «in order» is never shown for a breach that is still open, inside or outside the list window (F3 criteria 1–2, CGR-322, CGR-323).
- **Control recorded:** a proposer and the check that refuses its result read the same rule function (#2158: plan read, hand assignment and the candidate grid read one set function, frozen-copy equality in pgTAP 206). Any later planning agent must call that function, never a copy of the rules.
- **Control proposed:** before work on an open item is claimed by a person, the item is shown to the role that can close it; a claim field is added only if double work is measured (AUT-311, PROPOSED, medium; `po`, `uxa`, `lca`).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**HEIM-VIEWS-F3 built (`aia` 2026-12-03 20:25, review 134):**
- Label check: #2167 `4da41ae2` is fixed view logic and fixed texts; no model, no provider, no data moved (D-35 rule A); no `aia` gate needed.
- **Control met on #2167 (closes on merge):** an exceptions list counts each open cause once (AUT-309: the rule point of a shift whose only open code is `hours_unknown` is dropped while the hours line stands; any other or unreadable open breach keeps it; negative cases in unit tests).
- **Control recorded:** an input a proposer or a check cannot read is an open item the app cannot name, never «nothing to do» (CGR-324 (a): `rules` that is not an array counts as one open unknown breach; `[]` stays «no rule»). Any later planning or documentation agent must treat an unreadable value the same way.
- **Control proposed:** a sign's visible legend and its screen-reader text come from one constant, so both channels say the same thing (AUT-312, PROPOSED, low; `uxa`).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**SIG-JOB-COST and STG-SMK-SELECT (`aia` 2026-12-04 02:19, review 135):**
- Label check: brief SIG-JOB-COST (PO approved 2026-12-03 23:39), draft #2185 `8d7cf2fd` and #2181 STG-SMK-SELECT are fixed rules and test code; no model, no provider, no data moved (D-35 rule A); no `aia` gate needed.
- **Control recorded:** a time-triggered safety check keeps its full periodic pass; an agent or optimisation may make the pass cheaper but never replace it by «evaluate only on writes» (brief SIG-JOB-COST decision 1). Any later agent that watches visits must keep a clock-driven path for what happens without a write.
- **Control proposed:** a monitor of a safety pipeline reports how late it is, not only whether it ran (AUT-313, PROPOSED, medium; `po`, `cra`, `uxa`). The limit is set by `po` with `cra`; none is proposed here.
- **Controls closed:** «count each open cause once» (AUT-309) and the visible half of «one sign means one thing» (AUT-310) are on `recovery/main` with #2167.
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**SIG-JOB-COST merged; SIG-RUN-HEALTH proposed (`aia` 2026-12-04 08:17, review 136):**
- Label check: SIG-JOB-COST (#2185, merged `a1691270`) is fixed rules; no model, no provider, no data moved (D-35 rule A); no `aia` gate.
- **Control proposed (extends AUT-313):** a safety monitor's own health appears where the health already appears, needs no acknowledgement per report, and a failed read of it shows «unknown», never nothing (AUT-314, PROPOSED, low; with AUT-188 #1679). Applies to any later agent's stop-rule or health line as well.
- **Open, not `aia`'s item:** the PLAN4 mandated-rule-lines brief named «draft due 2026-12-04» above has no brief; the date is not met. Recorded for `po`; no order changed.
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**SIG-RUN-HEALTH drafted (`aia` 2026-12-04 14:19, review 137):**
- Label check: draft brief SIG-RUN-HEALTH and `eng` answer #2197 are fixed rules; no model, no provider, no data moved (D-35 rule A); no `aia` gate.
- **Control recorded (from `eng` #2197):** a run that fails or never starts cannot report itself; a monitor of a time-triggered safety pipeline derives lateness from the gap between successful runs and from the clock at read time, never only from the late run's own record. Applies to any later agent's stop rule or heartbeat.
- **Control proposed:** a delay of a safety pipeline is shown live, while it lasts, not only counted afterwards (AUT-316, PROPOSED, medium; `cra` sets the limits).
- **Control proposed:** the health of a pipeline that serves a team is visible to that team on its own view, organisation-scoped, not only to a central role (AUT-315, PROPOSED, medium; `po`, `uxa`, `cra`).
- **Catalogue:** unchanged. No agent added. Stage 1 is synthetic only; real data stays at stage 0.

**SIG-RUN-HEALTH, `eng` answer (`aia` 2026-12-04 15:22, review 138):**
- AUT-315: `eng` proposes a team reader that returns booleans only (`running`, `late_recent`, `late_live`), no time stamps, counts or per-person fields, read error «Status unbekannt»; this keeps the control «no per-person view» intact. Leaner variant noted for `eng`/`po`: extend `my_push_state()` instead of a second reader. Still PROPOSED until the brief is approved.
- AUT-316: agreed by `eng`. AUT-317: closed as moot (founder secrets set; paths 19–21 green as `eng` reports).
- **Catalogue:** unchanged. Stage 1 synthetic only; real data stage 0.

**SIG-RUN-HEALTH approved and in build (`aia` 2026-12-04 20:19, review 139):**
- Label check: approved brief (A1–A10) and draft #2203 are fixed rules; no model, no provider, no data moved (D-35 rule A); no `aia` gate.
- Controls «lateness from the gap and the clock», «show a delay live» (AUT-316), «report on the existing line, no acknowledgement» (AUT-314) and «the team sees its own pipeline health, booleans only» (AUT-315) are now in the approved brief (PLANNED) and in build on #2203; IMPLEMENTED only on acceptance.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; real data stage 0.

**Block TEAM, automatic team planning (`aia` 2026-12-05 02:25, review 140):**
- Label check: TEAM-0 and TEAM-1 are fixed rules; the `/field` documentation draft stays a test substitute (AI1); no model, no provider, no data moved (D-35 rule A); no `aia` gate.
- **As read (IMPLEMENTED in CI only):** PLAN2 assigns series visits without a confirmation act to the primary, else the deputy nurse, each only if qualified (`qual_may_perform_in`) and not absent, else open in the team (0030, 0122). The team's standing choice on the case already works as a mandate for routine lines.
- **Control proposed for TEAM-AUTOPLAN (AUT-318, PROPOSED, medium):** «the team's standing choice is the mandate; exceptions per line». No whole-plan confirmation (it is a select-all under AIG1-5 and the CGR-332 risk); routine lines that pass every hard check are applied under a recorded, revocable team mandate (FE-028; controls (1)–(7) of «Mandated rule lines» above); every other line stays a proposal per line; an autoplan never sets a visit's date, time, minutes or category. Founder Ja/Nein through `po` (FE-150), after `cra` and `lca`.
- **Control proposed (AUT-319, PROPOSED, medium):** an absence record triggers a fresh team proposal for the affected days before COVER1 (AUT-51 rule reused).
- **Dependency:** QUAL1-20 (AUT-61) is not built; series visits carry no inherited activity list, so an autoplan line's qualification check runs on the CGR-149 fail-safe.
- **Catalogue:** unchanged. No agent added (PLAN3 stays the only planning rule agent in the register). Stage 1 synthetic only; real data stage 0.

**TEAM-2 approved; SIG-RUN-HEALTH accepted (`aia` 2026-12-05 08:19, review 141):**
- Label check: TEAM-2 (absence → release → take in the own team, cover off) and SIG-RUN-ISOLATE-F1 are fixed rules; no model, no provider, no data moved (D-35 rule A); no `aia` gate.
- Controls of SIG-RUN-HEALTH (AUT-188, AUT-313–AUT-316) are IMPLEMENTED and accepted for the simulation only (`24e7ead7`); closed in the findings table.
- **Measure proposed (AUT-321, PROPOSED, low):** the sick-call round is measured by the existing AN hypothesis 1 measures (`uncovered_taken_by_team_share`, `uncovered_hours_to_take`), team level only; a notification is decided by that measure, not before.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; real data stage 0.

**TEAM-AUTOPLAN-0 ADR draft (`aia` 2026-12-05 14:19, review 142):**
- Label check: ADR draft #2238 and probe #2239 are fixed rules; no model, no provider, no data moved (D-35 rule A); no `aia` gate; package not active.
- **Design rule recorded (supported):** an automatic planner reuses the optimiser *pattern* but keeps eligibility in one SQL rule source; the chooser picks only among pairs SQL passed; every write re-checks under a row lock.
- **Control proposed (AUT-322, PROPOSED, medium):** a scheduled proposal run keeps a still-valid undecided line instead of closing and re-creating it; closings by a system run are counted apart from closings by a team request (team level).
- **Control proposed (AUT-323, PROPOSED, medium):** a released visit of a later day gets the existing primary/deputy rule at release, not at the next PLAN2 run; a same-day released visit is never assigned silently, only proposed for a person.
- **Conditions added to AUT-318 (mandate slice only):** QUAL1-20 (AUT-61) and the PS-129 overlap remedy before any line is applied without a tap.
- **Catalogue:** unchanged. No agent added (`plan3_day_proposal` would only gain a version for the nightly run). Stage 1 synthetic only; real data stage 0.

**Released visits and the audit trail (`aia` 2026-12-05 20:19, review 143):**
- Label check: nothing read proposes, drafts or ranks with a model; PLAN2 and PLAN3 are rules; no `aia` gate.
- **Control proposed (AUT-324, PROPOSED, medium):** every plan change that changes the responsible person records the responsible person before and after (a silent PLAN2 re-assignment today logs two identical slots, as read), and the team measures that rebuild «who was responsible» (AN hypothesis 1, measure 4) read it. Preferred at the source: AUTOPLAN-3 replaces the silent pick for released visits by a named line the deputy confirms (AUT-323, reproduced and adopted by `eng`).
- AUT-322 and AUT-323 recorded as adopted into the TEAM-AUTOPLAN-0 draft (PROPOSED).
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; real data stage 0.

**Client kinds and the test agent (`aia` 2026-12-06 02:17, review 144):**
- Label check: FE-154 / AG-0–AG-2 are fixed rules and screens; no model in the product; no `aia` gate.
- **Control proposed (AUT-325, PROPOSED, low):** recipient, payer and representation basis are recorded once per relationship and inherited by each order; the client-account choice is shown only to people with more than one account and is never a silent default.
- **Tooling boundary proposed (AUT-326, PROPOSED, medium):** UXT-0 release 3 (synthetic staging screenshots to the agent's model) is read as inside D-35 rule 1 with term 11, not as a stage step, under four conditions: current G-22 statement for `navora-staging`; stop rule on real-looking free text, never quoted; screenshots only as Actions artifacts with stated retention; the model sees the role's page only, one account per run. `lca` reading prevails.
- **Measure proposed (AUT-327, PROPOSED, low):** UXT measured values (taps to goal, wait time) per workflow step feed the bottleneck map as a labelled proxy for administrative effort; Soll lines reference existing brief criteria or smoke paths.
- AUT-324 recorded as executed red by `eng` (probe 216) and as CGR-335 by `cra`.
- **Catalogue:** unchanged. No product agent added (UXT would be a tooling agent, not in the catalogue). Stage 1 synthetic only; real data stage 0.

**Team measures after an absence (`aia` 2026-12-06 08:18, review 145):**
- Label check: TEAM-1 path 23 and TEAM-2 path 24 are tests of fixed rules (ABS1, QUAL1 PROPOSED); no model; no `aia` gate.
- **Measure proposed (AUT-328, PROPOSED, medium):** release → cover over all releases, per team and organisation, never per person: share taken inside the own team before the start, median hours release → take, share without a responsible person at the start; read from the existing `visit_plan_changes` rows. AN hypothesis 1 stays as the late-cover measure (it counts only releases still uncovered inside the exception window). Corrects AUT-321.
- **Catalogue:** unchanged. No agent added. Stage 1 synthetic only; real data stage 0.

**Night proposal per team (`aia` 2026-12-06 14:19, review 146):**
- Label check: TEAM-AUTOPLAN-1 (approved) runs `plan3_day_proposal`, a fixed-rule proposer, nightly per team (version bump, system actor; R5 with the member as actor); no model; `aia` gate on the ready head (version, actor, kill switch, label).
- **Controls as read in the contract (PLANNED):** ledger line per proposal, confirm per line under a row lock with every check re-run, no accept-all, AIG1 stop as kill switch with an `agent_stopped` state row, state row per team and run without person, visit or client.
- **Control proposed (AUT-330 (b), (c), PROPOSED, low):** the kill switch stops the proposer only, never PLAN2; PLAN2's case set inside the night procedure equals `generate_all_plans`; a proposer fault does not roll back that night's PLAN2 for the team.
- **Control proposed (AUT-329, PROPOSED, medium):** the PLAN2 `regenerated` row records the responsible person before and after (AUT-324 (a)), cheapest in the R2 rewrite of `generate_case_plan`; otherwise the morning strip's «nichts zu entscheiden» hides a silent re-assignment after an absence.
- **Catalogue:** unchanged (`plan3_day_proposal` gains a version, no new agent). Stage 1 synthetic only; real data stage 0.

**Night proposal per team, R2 built (`aia` 2026-12-06 20:19, review 147):**
- **Control proposed (AUT-331, PROPOSED, medium):** the named confirmer's act must not fail for a lock reason: single and bulk confirm lock rows first (date, time, id), then persons sorted (`eng` design on #2261); a failed confirmation says nothing was saved and leaves the line open; no retry by NAVORA without the member's tap.
- **Control proposed (AUT-332, PROPOSED, low):** with PLAN2 committed per case in the night run, a proposer fault keeps PLAN2 (AUT-330 (c) met by design); the strip derives its day cells from the state row and shows «nicht berechnet», never «nichts zu entscheiden», when the proposer did not run.
- **Catalogue:** unchanged. Stage 1 synthetic only; real data stage 0.

**Night proposal per team, R3–R5 built (`aia` 2026-12-07 02:19, review 148):**
- **Control proposed (AUT-333, PROPOSED, medium):** a confirmed line is never also closed and re-proposed: the confirm path takes the team row `for share` before its closed check (single and bulk), visit rows before persons; fix placed before the package ready report, since R5 runs the closing step during the day.
- **Control proposed (AUT-334, PROPOSED, medium):** a fail-closed rule after a PLAN2 case fault holds for every trigger (night, member week run, day request) or for none (`cra` decides A or B); operator signal on consecutive failed nights per team.
- **Measure proposed (AUT-335, AUT-336, PROPOSED, low):** member runs per team after a night `ok`; share of teams with an `ok` night row before their first shift. Team level only.
- **Provenance:** the team-wide refusal after a PLAN2 case fault (0212) is `eng`'s fail-closed choice, not AUT-332.
- **Catalogue:** unchanged. Stage 1 synthetic only; real data stage 0.

**Night proposal per team, R6 and R7 built (`aia` 2026-12-07 08:17, review 149):**
- **Control met (AUT-335, IMPLEMENTED on #2261 as read, not merged):** the week strip shows team-level counts only, names no person, reads «current» only for a run of today, and never reports counts for a `too_soon` or `duplicate` press.
- **Control proposed (AUT-339, PROPOSED, low):** a failed PLAN2 case stays visible on the strip after a member run (with the `cra` choice of AUT-334).
- **Control proposed (AUT-337, PROPOSED, medium):** a one-tap write command (taking a case, «Woche jetzt vorschlagen», confirming a line) is never lost before the page is ready: native form post with an idempotency key; the smoke fails at once when a write step sends no request.
- **Catalogue:** unchanged. Stage 1 synthetic only; real data stage 0.

**Write taps before the page is ready, F3 read (`aia` 2026-12-07 14:19, review 150):**
- **Control met (AUT-337, IMPLEMENTED on #2272 as read, not merged):** a write tap on `/team` and `/field` is never lost silently: buttons are disabled until the page is ready; the smoke harness fails at once when a write step sends no request.
- **Control proposed (AUT-340, PROPOSED, low):** the same rule for every route in scope (`po`), with one not-ready line after a bound, delivered as one package with one gate window.
- **Measure refined (AUT-336, PROPOSED, low):** night run at scale: share of teams with an `ok` night row at the deadline, and the longest run of nights without `ok` for any single team. Team level only.
- **Catalogue:** unchanged. Stage 1 synthetic only; real data stage 0.

**Night proposal: confirmation form, referral without Operations, first AI slot (`aia` 2026-12-07 20:17, review 151):**
- **Control restated (AUT-342, PROPOSED, medium):** a whole-plan confirmation for warning-free lines is a select-all under AIG1-5 and records responsibility for unseen lines (CGR-332). The leaner form at equal safety is the team mandate with exceptions per line (AUT-318 (C)). Rates for the AIG1 Ja/Nein count only person-operated team-weeks; harness confirmations (staging path 25) are excluded by a marker, and with none the rates are UNKNOWN.
- **Control proposed (AUT-343, PROPOSED, medium):** a referral reaches teams without Operations by the client's own order and a deterministic required-field check; a model proposes values only from unstructured documents (IE-2), each value with its source passage and confirmed per value by the client, synthetic only; no model rates urgency or routes a referral.
- **Control proposed (AUT-341, PROPOSED, low):** a saved write whose reload fails is never shown as not done, on `/field` as on `/team`.
- **Stage tracking (AUT-344):** first model slot (AI1-F1, report draft) still lacks AI1 acceptance, a synthetic evaluation set, stop rule and correction rate per field, `lca` on the provider, Clinical Owner rules. Closed: AUT-340 (adopted in TEAM-HYDRATE).
- **Catalogue:** unchanged. Stage 1 synthetic only; real data stage 0.
**Night proposal per team, gate on the ready head (`aia` 2026-12-08 00:43, review 152; `aia-gate: #2261 c6b44ec0 clear`):**
- **Controls met (IMPLEMENTED on #2261 `c6b44ec0` as read, not merged):** no version bump of `plan3_day_proposal` (rules unchanged; a bump would stop the agent everywhere), so the review-146 line «version bump» is corrected; night audit rows with a null actor and the command named, member runs with her id; kill switch (`agent_off`, `agent_stopped`, `team_off`) rolls back the days written and leaves PLAN2 running; every line unticked, no «select all», bulk confirm refuses the whole list when a colleague decided one line.
- **Control proposed (AUT-339, PROPOSED, raised to medium):** the fail-closed rule after a PLAN2 case fault holds for the member's week press too, or the strip keeps the failed case visible next to the member's proposal; `cra` rates the clinical weight.
- **Measure proposed (AUT-345, PROPOSED, medium):** PLAN3-7 counts only member requests; night closures counted apart, so the correction rate per agent and field (§8) is read against the right base before any stage-1 evaluation.
- **Catalogue:** unchanged; `plan3_day_proposal` keeps its version (no new agent). Stage 1 synthetic only; real data stage 0.

**Order list without silent loss; attention first (`aia` 2026-12-08 02:18, review 153):**
- **Control supported (ORDER-CAP OC1–OC6, PLANNED, named fix):** no upcoming order is hidden by an API row cap; past orders bounded to 30 days (display bound, not a clinical rule); a reached cap is shown in text. No model; D-35 rule A unchanged.
- **Monitor proposed (AUT-347, PROPOSED, low):** a reached cap writes one account-level event, counted for the operator; no person, no order in it.
- **Eliminate proposed (AUT-348, PROPOSED, low):** `/order` opens on orders not covered, decided by the database's `cover_state`; a filter, never a triage; no model rates or escalates an uncovered order. Window set by `po`/`uxa`; clinical weight `cra`.
- **Follow-ups on `recovery/main`:** AUT-339 (= CGR-344) and AUT-345 open since `eea05bed`; the stage-1 correction rate of `plan3_day_proposal` is not readable until AUT-345 is fixed.
- **Catalogue:** unchanged. Stage 1 synthetic only; real data stage 0.

**Absence → proposal at once, no silent deputy (`aia` 2026-12-08 08:18, review 154):**
- **Control supported (TEAM-AUTOPLAN-3 contract input R2–R4, PROPOSED, not built):** PLAN2 never sets a person on a released visit («no responsible person and a `released` row exists»); the proposal after an absence is its own command, the release never rolls back with it; the night run is the safety net. Every change of the responsible person is a member's confirmation in the AIG1 ledger. No model; D-35 rule A unchanged.
- **Audit control proposed (AUT-349, PROPOSED, medium):** a person change by PLAN2 records the responsible person before and after; a hand assignment logs `taken` so PLAN2 cannot overwrite it silently (`eng`'s R2-b), or the brief names the limit.
- **Measure proposed (AUT-351, PROPOSED, low):** corrections and confirmations of `plan3_day_proposal` readable per trigger (`night`, `request`, `absence`) and team, before any stage-1 evaluation reads them.
- **Catalogue:** unchanged; `plan3_day_proposal` gains a trigger, not a new agent. Stage 1 synthetic only; real data stage 0.

**Absence → proposal at once, gate on the ready head (`aia` 2026-12-08 14:17, review 155; `aia-gate: #2319 5cd397fb clear`):**
- **Controls met (IMPLEMENTED on #2319 `5cd397fb` as read, not merged):** no version bump of `plan3_day_proposal` (rules unchanged, new trigger on the state row only; a bump would stop the agent everywhere, AIG1-8); kill switch re-read after the team lock (`agent_stopped` → state row, no ledger line) and never undoes a release; the night run is the safety net for every released visit left open; caller sees counts only. No model; D-35 rule A unchanged.
- **Measure proposed (AUT-352, PROPOSED, low):** a withdrawal's line closures are not a team request; fixed together with AUT-345 before any stage-1 evaluation reads PLAN3-7.
- **Catalogue:** unchanged; `plan3_day_proposal` keeps its version (trigger `absence` added, no new agent). Stage 1 synthetic only; real data stage 0.

**Travel orders equals, never decides suitability (`aia` 2026-12-08 20:18, review 156):**
- **Control supported (TEAM-AUTOPLAN-2 contract input, PROPOSED, not built):** distance orders only candidates that passed every PLAN3-2 limit, only inside tiers 3 and 4, never above the primary nurse, the deputy or «kennt Klient:in»; same-team previous visit only; no km figure, no km→minutes factor; missing data gives today's order. Version bump of `plan3_day_proposal` agreed (the rank changes which colleague a line names); `decided_by_distance` is the provenance of the choice. No model; D-35 rule A unchanged.
- **Control proposed (AUT-354, PROPOSED, medium):** «no previous visit» must not rank an idle colleague after a busy nearby one; tier-4 order decided by `po` on two team-level numbers (synthetic km sum, load spread) from both orders.
- **Measure placement proposed (AUT-353, PROPOSED, medium):** AUT-345 + AUT-352 fixed in the same slice as the bump, so the new version's first window counts only member requests.
- **Catalogue:** unchanged; `plan3_day_proposal` gains a rank version, not a new agent. Stage 1 synthetic only; real data stage 0.

**Saved means shown as saved (`aia` 2026-12-09 08:18, review 157):**
- **Control supported (FIELD-57014a-F1, #2359, PLANNED, draft):** after an ok write on the `/field` card whose state has not reached the screen, the card shows «gespeichert», hides the old buttons, reloads once, then says «nicht aktuell» with a reload button; never the old buttons as if nothing happened (AUT-338, AUT-341). Fixed rule, no model.
- **Open (AUT-357, AUT-358, low):** the same guarantee for `/team` writes named by a test; a team-level count of «nicht aktuell» lines before Phase B.
- **Catalogue:** unchanged; not an agent. Stage 1 synthetic only; real data stage 0.

**Production with synthetic data; membership owned by the team (`aia` 2026-12-09 14:17, review 158):**
- **Control supported (PROD brief, approved; PROD1 #2373, draft):** migrations and build only from the CI, no seed and no service-role key on production, a red job on a missing secret, no agent access outside the CI. Operations rule, no model. Production carries synthetic data only (FE-157 (b)); no AI stage changes.
- **Control supported (FIELD-57014a-F1-FOCUS, #2374):** after the card guard, focus goes to the card heading and the saved line is read from a status region mounted before the tap. Fixed screen state, no model.
- **Open (AUT-359, medium):** before any real team, membership changes must be the team's own (mandated member invites and removes, audited), not the founder's. **Open (AUT-360, AUT-361, low):** night-job status on production read by the CI; one seed generator for CI and PROD3.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One guard for every stored write; Design A visual only (`aia` 2026-12-09 19:32, review 159):**
- **Control proposed (AUT-362, medium):** one page-level committed-write guard on `/field` and `/team` (option (A) on #2359), so no stored act is ever shown as undone without a mark. Signal sites keep wording and next step (`cra`). One team-level count of waiting and stale phases per write kind (no person). Fixed screen state, no model. Absorbs AUT-357 and AUT-358.
- **Control supported (FE-162, YD-4):** signals unchanged in position, colour and wording by test; confirmation per line unchanged. The no-accept-all rule (§8) holds under the new look.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One act, one write, also while the page catches up (`aia` 2026-12-09 20:17, review 160):**
- **Control supported (F1-GUARD, PO decision 19:39):** one committed-write guard on `/field` and `/team`; `cra` on the signal forms; counts as follow-up F1-GUARD-OBS. Fixed screen state, no model.
- **Control proposed (AUT-363, medium):** while a stored act is not yet shown, its control is not offered again for the same object, so a doubtful tap cannot create a second act with a fresh key. One rule in the hook.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One act, one write: built (`aia` 2026-12-10 02:17, review 161):**
- **Control met (AUT-363, IMPLEMENTED, merged in `cb18d23d`):** the hook reports `blocked` while the saved line shows; `runFieldStep` sends nothing; every guarded `/field` site disables its write controls; the reload button is never held back; a held key is kept for a failed transport. Red first on #2393, e2e green per `eng`. `cra` CR-303: stored signal and next step stay visible. AUT-363 closed; the team-level count stays with F1-GUARD-OBS.
- **Open (UXR-426, supported):** list sections hold every row, not only the written one; per-object hold in F1-GUARD-UX if the F1-GUARD-OBS stale count shows it matters.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A quieter monitor is not a faster one (`aia` 2026-12-10 08:17, review 162):**
- **Controls met (IMPLEMENTED, delivered on staging per `po` 04:39):** F1, F1-CORR, F1-GUARD; path 23 green in the first pass of an in-window push smoke. AUT-338, AUT-341, AUT-362 closed; the team-level count stays with F1-GUARD-OBS (OPEN).
- **Control proposed (AUT-364, medium):** if 57014b backs off the signal evaluator's cadence, the SIG-RUN-HEALTH live limit stays at today's 120 s instead of following `2 × interval`; skip-while-running alone needs no condition. P1 limit changes only through `cra` / `clinical` (D-27 UNKNOWN).
- **Measure added:** STG-SMK-GUARD's per-site «guard reload» lines as the first synthetic count for UXR-426, read only on a recovered staging database.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Batch the small items, turn back to the big ones (`aia` 2026-12-10 14:17, review 163):**
- **Delivered (IMPLEMENTED, per `po` 13:39):** F1-FOCUS, screen behaviour only; no control added or changed.
- **Proposed (AUT-365, low):** after F1-GUARD-UX, remaining 57014 accessibility items without safety or lost-write effect go into one batch with one gate window, so the queue returns to TEAM-AUTOPLAN-2 and PROD (supports PO challenge E, 12:39).
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One component, not one package per screen (`aia` 2026-12-10 20:17, review 164):**
- **Delivered (IMPLEMENTED, per `po` 16:39 and 18:39):** F1-FOCUS-ROW, screen behaviour only; R-CORR-ROW a test change. No control added or changed.
- **Proposed (AUT-366, low):** one shared «committed write» component as the 57014b deliverable; new write sites only through it (supports PO challenge E, 15:39).
- **Control question for `cra` (AUT-367, medium):** a cover on `/field` has no overlap check (`eng` 15:15, PLAUSIBLE); refuse, warn or allow is UNKNOWN until `cra` and the Clinical Owner decide; any agent that later proposes a cover must pass the same check and never decide it.
- **Retirement condition (AUT-368, low):** the smoke-only read route of R-SMK-CAP-A stops being called once STG-SMK-GROWTH holds; then a product user or removal.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One rule per class, a monitor that is red only when something broke (`aia` 2026-12-11 02:22, review 165):**
- **Delivered (IMPLEMENTED, per `po` 23:39 to 01:39):** F1-GUARD-UX (hold per object, act names), R-SMK-CAP (smoke read route), SIG-RUN-ISOLATE-FLAKE (test script). No control added or changed.
- **Proposed (AUT-369, low):** the static render-time clock guard of TEAM-HOURS-HYDRATE widened to all protected routes when OPS-AGE-HYDRATE is placed; no package per route.
- **Proposed (AUT-370, medium):** smoke paths outside their window report «not run (window)», not red; acceptance still needs one all-paths run; one scheduled daytime run. No path or assertion relaxed.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Signals on write, budgets per class (`aia` 2026-12-11 08:17, review 166):**
- **Delivered (IMPLEMENTED, per `po` 04:39 to 07:39):** TEAM-HOURS-HYDRATE (display only); SMK-WINDOW (window-aware smoke verdict, one full-evidence job as R6, daily `eng` duty). AUT-370 met and closed. No control relaxed: no path, assertion or window removed.
- **Proposed (AUT-371, medium):** with the PO question CRON-CADENCE, write-caused signal kinds evaluated on write, a clock only for time-caused kinds at a cadence the Clinical Owner sets (UNKNOWN today); P1 latency never worse; SIG-RUN-HEALTH stays the monitor of the remaining clock. Deterministic only; no AI triage of any signal.
- **Proposed (AUT-372, low):** the scan-count pattern of FIELD-57014b pgTAP 229 as one catalogue budget for every protected read function, instead of one package per function after a staging timeout.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Bounded residue before product change (`aia` 2026-12-11 14:18, review 167):**
- **Read (IN REVIEW, #2478):** FIELD-57014b scope complete; items 1–2 behaviour-preserving plan work, items 3–4 measured only. No control changed.
- **Proposed (AUT-373, medium):** the smoke releases its own takes or uses one persona per path, so live future takes per smoke persona stay bounded; a residue count at smoke start. The BK-C1 re-check stays complete; narrowing it only on a `cra` answer (UNKNOWN).
- **Stage tracking:** AI1-F1 not placed (W50 status #2482), so no entry condition of the next stage moved. 0 AI call reservations on staging.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One busy fact, a test that cannot be empty (`aia` 2026-12-11 20:20, review 168):**
- **Delivered (IMPLEMENTED, per `po` 17:39):** FIELD-57014b (index and set-based readers); no control added or changed. AUT-373 stays open (residue not bounded).
- **Proposed (AUT-374, medium):** the `app` job fails when an included test file collects zero cases, so green CI cannot hide a test that never ran; replaces a manual log read.
- **Control question for `cra` (AUT-375, medium):** one shared «person at this visit» fact (responsible or covering) for every overlap reader; refuse or show stays UNKNOWN for the Clinical Owner. Any future cover-proposing agent reads this fact and never decides the rule.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One predicate for «busy», the clash on the offer (`aia` 2026-12-12 02:17, review 169):**
- **Delivered (IMPLEMENTED, per `po` 21:39):** SMK-P23 (test instrument); path 23 green end to end on staging; no control added or changed.
- **Read (PROPOSED, #2495):** one predicate `visit_held_by` for every «busy» reader with a catalogue test (AUT-375 part 1); covers in test fixtures through `accept_cover` still open (AUT-375 part 2).
- **Proposed (AUT-376, medium):** the overlap shows on the cover offer before the tap, no confirmation dialog; refuse or show stays UNKNOWN for the Clinical Owner. **(AUT-377, low):** a budget red with all stored states reached is named by the smoke, not by a log read.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Absence after presence, the cover test through the product (`aia` 2026-12-12 08:17, review 170):**
- **Read (PROPOSED, #2495 `628871c2`):** the covered visit in the new test file is made through `accept_cover` with a setup assertion (AUT-375 part 2); AUT-375 met in the proposal, open until built. AUT-376 recorded by `eng` for a second cut.
- **Proposed (AUT-378, low):** in smoke and e2e, a row's absence check reads only after that row's positive anchor, enforced by a unit scan.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Absence after presence at the smoke sites (`aia` 2026-12-12 14:17, review 171):**
- **Read (PROPOSED, #2498 `1d014b95`):** both smoke correction sites assert the row visible before the count-0 check and re-open the time line after a guard reload; AUT-378 met for the smoke in the proposal. Remainder: the e2e correction loop (order swap, scan extended to it), low.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Access check once per query, residue without deletion (`aia` 2026-12-12 20:17, review 172):**
- **Read (approved brief FIELD-57014c, not built):** C1 drops the per-row LEAVE1 check inside RLS row helpers where the restrictive `leave1_access_open` policy already enforces it; C2 makes `client_order_counts()` set-based. Output-identical, no model, no user step added; no challenge.
- **Proposed (AUT-379, medium):** the `rls_` helpers are never called outside RLS policies (no function body or view) and only where the restrictive policy covers the same role and command; two catalogue assertions. **(AUT-380, low):** residue ended through product paths without deletion; C3 places AUT-373 part 1.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Re-read is not creation, closing AUT-379 (`aia` 2026-12-13 02:17, review 173):**
- **Read (IMPLEMENTED, `7bef0543`):** FIELD-57014c C1 + C2 merged with the A5 privacy guard (live-catalogue scan, validity sentence on each `rls_` helper); AUT-379 closed; rest is `cra` CGR-355 with C4. **(PLANNED, #2522 draft):** C3 option A, one new smoke order per path per Zurich day, other runs re-read; no challenge.
- **Proposed (AUT-381, medium):** a record relying on order-creating smoke paths names a `created` line on a deploy containing the commit; quota per app commit only if needed. **(AUT-382, low):** smoke slot logic logged and unit-tested at clock borders.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One eligibility predicate for take candidates (`aia` 2026-12-13 08:18, review 174):**
- **Read (PLANNED, #2532 `9bd02ba1`, gate `cra` open):** FIELD-57014d D1 reads the take candidates of all open offers in one call; the Engine 1 hard rule «step 4 only» (AUT-132) sits in one private helper used by both callers. Deterministic, no ranking, no proposal, no ledger entry; no control change. AUT-381 and AUT-382 closed.
- **Proposed (AUT-383, low):** the «open offer» filter, now written twice, kept in step by a header line or a containment pgTAP. **(AUT-384, low):** D1's gain reported as `/team` load on staging at team level.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One eligibility source if D2 rewrites it (`aia` 2026-12-13 14:18, review 175):**
- **Read (PROPOSED, `eng` D2 pre-measurement, docs only):** `order_member_step`, the Engine 1 eligibility function, runs once per order × member only in `team_order_offers()`; `eng` proposes D2 for that reader only. Repairs E2E-ERRCTX, STG-SMK-P23-LINE, CI-RED-1213b merged without control change.
- **Proposed (AUT-385, low):** if D2 rewrites the eligibility reading, it stays one source shared with D1's helper, with an equality pgTAP over the states that change eligibility.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One rule body, and a read window from order facts (`aia` 2026-12-13 20:18, review 176):**
- **Read (PLANNED, draft #2558 `e253e8d9`):** D2 change (b) gives the Engine 1 eligibility rule one body (`order_member_step_on`), the old function a wrapper; screening, take candidates, offer list and take read the same rule; qualification facts read once per call, no rule or matrix change. D1 merged and delivered on staging. No control change. AUT-385 and AUT-383 met on the branch, close at merge.
- **Proposed (AUT-386, medium):** TEAM-READ-WINDOW derived from facts the order holds, with no user filter or setting; horizon value decided by `po`/`uxa`, not invented; kept apart from smoke-residue hygiene.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Gate on one rule body (`aia` 2026-12-14 02:17, review 177):**
- **Read (IMPLEMENTED on #2558 `85191e3b`, not merged):** `aia-gate` clear; Engine 1 eligibility has one body (`order_member_step_on`), the old name a wrapper, every caller reaches it; containment (AUT-383) green in `db`. C4 (#2563) read without control change; its `p_open` LEAVE1 shortcut is held by `cra`'s CGR-358 assertion (one owner, no `aia` duplicate).
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One rule body merged (`aia` 2026-12-14 14:17, review 178):**
- **Read (IMPLEMENTED on `recovery/main`, not accepted):** D2 merged at `ccbc0386`; Engine 1 eligibility has one body with the equality and containment test 234 green on the merge commit; the `p_open` calling convention (CGR-358) green as 237 at `67d517c4`. AUT-385 and AUT-383 closed. No control change.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One reading of «busy» for proposal and confirmation (`aia` 2026-12-14 20:17, review 179):**
- **Read (PLANNED, #2604 `4860d2be`, FE-168):** FIELD-COVER-OVERLAP counts a covered visit as busy in all member-overlap readers; the PLAN3 proposal plans around it; an overlap is shown, never refused (D-27). Engine 1 hard-rule input, no model, no ledger; no control change.
- **Proposed (AUT-387, low):** the same yes/no fact at `accept_cover`, shown to the covering nurse, no refusal. AI1-F1 placed (STR-69 (a)); AUT-344 entry conditions unmet.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Map v8 and act counts (`aia` 2026-12-15 02:25, review 180):**
- **Read:** planning and cover agents (night proposal, absence proposal) IMPLEMENTED on `recovery/main`, not accepted; no team-level correction or confirmation figure read yet. No control change.
- **Proposed (AUT-388, low):** handgrip counts of the planning and cover paths in the `e2e` job on the synthetic seed.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**The hard rule and the contract end (`aia` 2026-12-15 08:21, review 181):**
- **Read (IMPLEMENTED):** Engine 1 eligibility (`order_member_step_on`) does not compare the shift date with the recorded contract end; a shift stays «gedeckt» past it (AUT-389, high, #2626; reproduced locally on synthetic data).
- **Control consequence:** Engine 2 may rank only what Engine 1 lets through, so this gap must be closed before any ranking of shift candidates is evaluated; otherwise it would rank people who will have left.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Takes that exist before the contract rule (`aia` 2026-12-15 14:20, review 182):**
- **Read:** the brief CONTRACT-END-COVER (PLANNED) closes AUT-389 for contract ends recorded after delivery. Takes past an end recorded earlier need one re-check at delivery (AUT-390, low; local trial on synthetic data).
- **Control consequence:** when an Engine 1 rule is tightened, the delivery re-checks the existing takes once. Otherwise the stored takes and the rule disagree, and a ranking evaluation on synthetic data would start from a wrong state.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Taking back an adopted plan (`aia` 2026-12-15 20:20, review 183):**
- **Read:** a home can adopt a whole month in one action but must remove it shift by shift. A fixed rule can take it back from the stored run record (AUT-391, medium, PROPOSED; local trial on synthetic data).
- **Control consequence:** whatever adopts many lines at once must also be reversible at once, without touching what a person decided since. A take-back counts in the correction rate of that proposer, per home or team, never per person.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**What an act releases must be named (`aia` 2026-12-16 02:25, review 184):**
- **Read:** an absence releases the carer's taken shifts and offers them to all suitable teams, but the command answers «0 released» and a withdrawal does not bring them back (AUT-392, medium, PROPOSED; local run on synthetic data).
- **Control consequence:** when a fixed rule releases or re-offers work because of a person's act, the answer to that act names it. A silent release cannot be corrected, and it also falls out of any later measure of the rule.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A fact already recorded is not asked again (`aia` 2026-12-16 08:21, review 185):**
- **Read:** a colleague who joins a second team of the same organisation gets a second contract entry. It replaces the first one and can release her shifts (CGR-366). Joining on the team's decision without a contract entry removes the cause (AUT-393, medium, PROPOSED; local run on synthetic data).
- **Control consequence:** before a confirmation step is added to an act, check whether the act needs to write that fact at all. A fact the system already holds is neither asked again nor overwritten as a side effect.
- **Engine 1:** the contract end is now part of the eligibility rule on `recovery/main` (AUT-389, AUT-390 closed). This one precondition for evaluating Engine 2 is met; the others stay open (AUT-344, AUT-345, AUT-352).
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**The system, not the person, recognises a repeat (`aia` 2026-12-16 14:23, review 186):**
- **Read:** FIELD-TEXT-KEEP brings a report draft back after the error page with her decisions, the source per line and the origin label; signing waits as before. A second save after a lost answer is stored twice in 5 of 9 acts, the input record of the draft among them (AUT-395, medium, PROPOSED; local run on synthetic data).
- **Control consequence:** every act that stores a person's decision or input carries one key per content. A repeat is recognised, a changed content gets a new key, and the database looks for the key after it holds the lock. Otherwise an input record or a rate can count one act twice.
- **Correction rate:** not affected today, because the stop rule counts only the latest decision per line. `visit_report_inputs` is not a base for any rate until AUT-395 is closed.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A failed read is never shown as a fact (`aia` 2026-12-16 20:22, review 187):**
- **Read:** after one failed read, several pages show the normal empty state. On two of them the person can save it as a record (AUT-397, high, #2712, PROPOSED; local run on synthetic data). The look-back after an AI stop is affected too: the list says «Keine offenen Werte eures Teams auf der Liste.» (AUT-399, read in the code).
- **Control consequence:** a human control counts only if its list says when it could not be loaded. This covers open suggestions, look-back lines and confirmations. A form whose current content could not be read is not offered.
- **Later agents:** an input that could not be read is marked as missing, never passed on as «none». Otherwise a draft could state that there was no visit.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**The rule also holds before the first page (`aia` 2026-12-17 02:24, review 188):**
- **Read:** #2729 (open) makes the look-back after an AI stop say when it could not be loaded, and a unit test guards the read functions in `*queries.ts`. The start page and the menu are not covered: after a failed read a nurse can land on «Ausnahmen» or lose the way to «Dein Team» (AUT-400, medium, PROPOSED; local run on synthetic data).
- **Control consequence:** open suggestions and look-back lines are reached through the menu. If it could not be read, the page says so. Access stays closed as today.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**An expected date is not a confirmed fact (`aia` 2026-12-17 08:23, review 189):**
- **Read:** when the expected end of a pause has passed, the next visits are live although nobody confirmed that the client is back (AUT-403, medium, PROPOSED; local run on synthetic data).
- **Control consequence:** a rule or a later agent that plans, drafts or ranks keeps «expected» and «confirmed» apart. An expected date may lead to a question to a named person. It never changes a case status by itself, and a draft never states it as having happened.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A question hangs on the fact, not on a record that may be missing (`aia` 2026-12-17 14:24, review 190):**
- **Read:** after a pause of four weeks or more, no visit exists for the day of return. A question planned «before the first visit» would never come (AUT-404, medium, PROPOSED; local run on synthetic data).
- **Control consequence:** monitoring by a rule or a later agent starts from the date or the state itself. If the expected record is missing, that is a reason to ask, not silence. An act that changes a plan answers with what comes next.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**What was not on her screen is not put away (`aia` 2026-12-17 20:29, review 191):**
- **Read:** FIELD-DEGRADE-1a (#2789) records which entries were on the nurse's screen. At the start the section closes anyway, also over entries she has not seen (AUT-406, medium, PROPOSED).
- **Control consequence:** a rule, or a later agent that summarises the handover, works from what was recorded as shown. It names what is new to her and does not hide it by itself. «On the screen» is not «read», and no figure about it is kept per person.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A sign-out ends what the person meant to end (`aia` 2026-12-18 02:20, review 192):**
- **Read:** «Abmelden» calls `supabase.auth.signOut()` without a scope, so it ends all her sessions. On a shared ward tablet that also signs her out on her own phone, where typed text can be lost (AUT-408, medium, PROPOSED; input to SIGN-OUT-SCOPE, OPEN with `lca`, `cra`, `uxa`).
- **Control consequence:** an act that ends access does what its words say and no more. Ending every session is its own, named act. Any later assistant that keeps a draft on a device is bound to the same session rule and never keeps it past a sign-out without `lca`.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**«Not answered» is not «signed out», also at the first gate (`aia` 2026-12-18 08:19, review 193):**
- **Read:** the proxy sends to `/login` whenever `getClaims()` returns no claims; with a symmetric signing key that asks the sign-in service on every request. An outage there then looks like a sign-out and costs her typed text (AUT-409, medium, PROPOSED; input to SIGNED-OUT-SAID, contract by `po`).
- **Control consequence:** every gate (proxy, page, JSON question) uses one rule that tells a real end of the session from a service that did not answer, and fails closed in both. Any later assistant that holds a draft keeps it through an outage under the same rule and drops it on a change of person.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A list a rule depends on lives as data, not in a report (`aia` 2026-12-18 14:25, review 194):**
- **Read:** brief SMK-GO-ON asks for the path dependencies of the staging smoke as a list in the ready report (AUT-410, low, PROPOSED: one table in the test code, from which the skip and the report follow; a missing row counts as dependent).
- **Control consequence:** any rule that a later agent or check relies on (which input a step needs, which field a draft may fill) is kept as versioned data next to the code that uses it and checked by a test for completeness, never only in prose. A missing entry fails closed.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0 (0 model call reservations on `navora-staging`, read by `eng` 2026-12-18).

**One wording per state, one store per text (`aia` 2026-12-18 20:18, review 195):**
- **Read:** briefs SIGNED-OUT-SAID and FIELD-DEGRADE-1-F1 (approved 2026-12-18 19:39, FE-170). AUT-411 (low, PROPOSED): `/login` names the unsent text with the existing `unsentLostText`, and an outage of the sign-in service reuses the no-connection words. AUT-412 (low, PROPOSED): the keep helper builds on `useLastLoaded`; one e2e where a sign-in again and a failed list meet.
- **Control consequence:** where a later agent draft or a proposal must be shown as «not sent» or «not confirmed», it uses the one existing text and the one existing store for that state; a new state is added only when the person can do something different in it. AUT-409 is placed as a fix in SIGNED-OUT-SAID; `aia` gate (A2) checks the shared session rule and «a retryable error never grants access».
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A refusal names what is missing, and whoever reopens can finish (`aia` 2026-12-19 02:19, review 196):**
- **Read:** contract drafts SIGNAL-READ-LIMIT, PAUSE-MOVE-F2 and SAVED-SAID (`eng`, #2834). AUT-413 (medium, PROPOSED): a team may reopen its own case but cannot add the six entries that block it, and no Operations list shows such a case; the refusal should name the missing entries, and a team form for them should be queued with `lca`/`cra` deciding which entries stay with intake. AUT-414 (low, PROPOSED): the window of the new client-overlap read matches the cards it marks, or its limit is tested.
- **Control consequence:** a refusal that a person must resolve names the missing input from the rule that refused (never a second copy), and the role that can resolve it is the one that acts, or a list shows the open item; any later agent proposal that is refused follows the same rule. Silence is never a statement: where a line marks some items, the items outside its window are named as a limit.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A guard that carries an outage alone is kept by a test (`aia` 2026-12-19 08:18, review 197):**
- **Read:** SIGNED-OUT-SAID on #2833 head `ebba3b5f` (`aia` gate clear). The proxy now lets a request on when the sign-in service does not answer (AUT-409 fix); the page, every JSON question and every command refuse it by one shared rule (`session-rule.ts`), and RLS stands behind them. AUT-415 (low, PROPOSED): one unit test lists every non-public JSON route and every exported command and requires the session check, so a later route cannot forget it.
- **Control consequence:** when an outer guard is relaxed so that a short outage does not cost a person her work, each inner guard that now carries the case alone is listed and checked by a test, not only by reading. The same holds for a later agent endpoint: no agent route without the shared session rule and a listed test row.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A keep rule lives in one place, held by a test (`aia` 2026-12-19 14:18, review 198):**
- **Read:** FIELD-DEGRADE-1-F1 on #2842 head `7fb5d5e4`: one shared rule `useKeptRows` keeps only the rows she typed in while a later read of their list fails; a kept form cannot send until the list is read again. AUT-412 part 1 closed (one copy, a unit test forbids a third); part 2 (a sign-in again meets a failed list) open, low.
- **Control consequence:** any later agent draft that waits for its source list behaves the same way: it stays with her text, says that sending waits, never shows an earlier value as current, and sends only on her own tap once the source is read again. One shared rule, one test that forbids a second copy.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One fact, every screen that acts on it (`aia` 2026-12-19 20:18, review 199):**
- **Read:** SIGNAL-READ-LIMIT delivered as reviewed (`3f5609d2`). PAUSE-MOVE-F2 in build (#2856, `233a6d35`): the carer's card says that a case is closed (CGR-394); the team's overdue row for the same visit does not (AUT-417, low, PROPOSED). AUT-413 stays open (the refusal names who acts, not which entries).
- **Control consequence:** where a person and her team act on the same object, a state that changes the right action (closed, paused, not ready) is read from one source and shown on every screen that offers the action. A later agent proposal or draft about such an object carries that state from the same source, never a copy.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Information instead of an approval (`aia` 2026-12-20 02:18, review 200):**
- **Read:** PAUSE-MOVE-F2 merged (`5f3a63af`). CGR-409 (`cra`): an intake edit that empties a readiness entry leaves planned visits standing; remedy «names the planned visits (or waits for confirmation)». AUT-418 (medium, PROPOSED): store the edit, name the visits in its result and on the team's rows from the one readiness rule, keep the audit row; no confirmation step unless `cra` names a care reason. AUT-417 proposed into CASE-CLOSED-WORDS with UXR-499, UXR-500.
- **Control consequence:** when a change by one role affects work another role has planned, the default is a fact shown where the other role acts, from the same rule, with an audit row; a confirmation step is added only with a named care reason. A later agent that detects such a consequence follows the same rule: it shows the fact to the team, it never asks a second role to approve and never changes the plan itself.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A read that grows with history, not with its window (`aia` 2026-12-20 07:41, review 201):**
- **Read:** SAVED-SAID #2864 (`14c03415`), `aia-gate` clear on E4: `team_client_overlaps` is one read per team per render, guards before the fact, no access check per row. Both index scans filter the date after the key, so the cost grows with visit history (AUT-419, low, into TEAM-OVERLAP-INDEX).
- **Control consequence:** a read that runs on every render of a working screen is judged by how it grows with history, not only by its time on the CI seed; its plan is kept in a test's diagnostics, and an index is added only when a larger synthetic seed shows the growth. A later agent that reads the same facts (a planning proposal, an overlap hint) uses the same bounded read, never a scan of its own.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**One rule, both teams: no hand-over through a central role (`aia` 2026-12-20 08:18, review 202):**
- **Read:** SAVED-SAID merged (`4abb52a3`). CGR-410 (`cra`, #2869): the overlap line without times has no next step; proposed minimum names a role that sees both visits. The fact is symmetric (one rule, both teams' rows). AUT-420 (medium, PROPOSED): the line says the other team sees the same overlap; the two teams clarify directly; a third role only with a care reason named by `clinical`.
- **Control consequence:** when a deterministic rule shows the same fact to two teams, the default next step is the two teams, told that the other sees it; a central role is added only with a named care reason. A later agent that detects a conflict between teams shows it to both teams from the same rule; it never routes it to a dispatcher by default and never resolves it itself.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A read that grows with history, second case (`aia` 2026-12-20 11:42, review 203):**
- **Read:** LOOK-BACK-UNSEEN #2871 (`475ad347`), `aia-gate` clear on F4: `field_look_back_seen` is one read per render, guards once, no timer, and a failed read names more unseen entries, never «shown». Its index path (`handover_shown_nurse_case_idx`) reads all of her rows since 0238, so the control «a read that grows with history, not with its window» (AUT-419) now covers this read too: measured in TEAM-OVERLAP-INDEX; a bound on `created_at` only if the time grows.

**A guard held by text is not held by order (`aia` 2026-12-20 17:42, review 204):**
- **Read:** AUT-415 #2877 (`af05d43f`), `aia-gate` clear on the two lists. The three public routes and four exceptions are right to need no session. Rule 4 holds each public route's stated guard by its text, not by its position before the work (AUT-421, low, into GUARD-ORDER).
- **Control consequence:** a test that keeps a guard asserts where the guard runs, not only that its name appears. The same holds for a later agent's stop rule or confirmation check: the test proves that the check runs before the effect.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A lock where the order already holds (`aia` 2026-12-20 20:19, review 205):**
- **Read:** ADR-285 draft (READINESS-LOCK, #2884). Readiness is read from the case row, which the intake edit, `plan_visit` and `generate_case_plan` already lock first; the night run plans many cases in one transaction. AUT-422 (medium): lock only the paths without the row lock, prove the others with two-session cases. From the code, readiness gates planning and moves only for reopened cases (scope for CGR-409 and AUT-418).
- **Control consequence:** before a new lock or check is added to every command, a two-session test shows which paths are already serialised; the lock goes only where the test is red. A later agent that writes plans in a batch is checked the same way: its stop rule and its locks are proven in the batch, not per call.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Correct one's own finding in the open (`aia` 2026-12-21 02:20, review 206):**
- **Read:** ADR-285 amendment (#2884 `77b7449e`). `eng` showed that the night run commits per case, so one part of AUT-422 was wrong; the rest was taken up, and the design now locks only the move. AUT-423 (low): `link_returning_referral` can take the pause lock without a second read, after its request row and before its case row.
- **Control consequence:** a review finding carries the code line it rests on, so the answering role can check it in one read; a finding shown wrong is withdrawn in the next review, not left standing. The same holds for a later agent's explanation: each statement names its source, and a confirmer's correction is recorded against that source.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Prove absence by the cause, not by a wait (`aia` 2026-12-21 08:18, review 207):**
- **Read:** second ADR-285 amendment (#2884 `91804178`). The organisation is checked before the exclusive pause lock, as `extend_pause` already does; the lock's stated invariant is rewritten to match the code. AUT-424 (low): the permission case («no lock of another organisation is taken») is one pgTAP check on `pg_locks` in one session, not a second session that waits to see nothing happen.
- **Control consequence:** a test that something does not happen asserts the missing cause directly (no lock held, no row written, no call made) instead of waiting for a timeout. The same holds for a later agent's stop rule: the test shows the suggestion was not stored, not that nothing appeared within a time.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A rule that acts late must be seen when it acts (`aia` 2026-12-21 14:20, review 208):**
- **Read:** READINESS-LOCK brief (approved 12:39) and draft #2892. The brief adds no step and needs no AI. Gap 2 is not «nothing happens»: the PLAN2 rule already removes the untouched generated future visits of a reopened case that is not ready. After an emptying edit it does so only at the next night run, because no readiness column is a plan-trigger column. No view shows the removal (AUT-425, high, #2894).
- **Control consequence:** a deterministic rule that removes or changes planned care shows its result where the team plans, at the time it acts, with its reason. Its timing does not depend on which field triggered it unless a stated reason says so. The same holds for any later proposer (PLAN3, the night run, an agent): a change that reaches the plan without a person's confirmation is shown, never only logged.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**Distance breaks a tie only; show how often (`aia` 2026-12-30 20:18, review 253):**
- **Read:** TEAM-AUTOPLAN-2 draft #3104 (`01fb2ba4`, chooser step, not merged): `private.plan3_choose` stays the one chooser; optional `km` orders only inside tiers 3 and 4 after known visits and load; `by_distance` marks a pick it decided; no km figure, factor, limit, home or GPS. Controls of review 156 met as drafted.
- **Control consequence:** a deterministic proposer that gains a ranking key reports, at team level, how often the key decides a line (AUT-474), so the team and `po` see whether it does anything before it is described as a gain. A rank change with a version bump names who switches the proposer on again and what the team sees meanwhile (AUT-475).
- **Catalogue:** unchanged; `plan3_day_proposal` gains a rank version (PLANNED), not a new agent. Stage 1 synthetic only; real data stage 0.

**A changed rule is a new switch-on (`aia` 2026-12-31 02:19, review 254):**
- **Read:** TEAM-AUTOPLAN-2 draft #3104 (`f09dafd2`/`c94262b6`, not merged), contract §8 version-bump row with options (A) screen, (B) audited switch-on in `staging-smoke`, (C) no bump; AIG1-8 and CR-143 (version change → `stopped`; restart is a new audited switch-on; stop windows run from the switch-on).
- **Control consequence:** when a deterministic proposer's rule can change a proposed value, its version is bumped in the same migration and it restarts only through an audited switch-on by the organisation administrator with its thresholds. A per-line provenance flag (`decided_by_distance`) is kept but does not replace the version, because the stop share is per agent and window. Phase A may do the switch-on as the synthetic administrator in test code (B); a switch-on screen (A) is an entry condition before Phase B and before any stage-1 evaluation (AUT-477).
- **Catalogue:** unchanged; `plan3_day_proposal` gains a rank version (PLANNED), not a new agent. Stage 1 synthetic only; real data stage 0.

**A restart names a person who proved she acts (`aia` 2026-12-31 08:17, review 255):**
- **Read:** #3104 `78f6a5e6` (not merged): version 1 → 2 in migration 0251, restart through the existing audited `set_agent_state` as the administrator with the thresholds `agent_health` returns; pgTAP 262 per `eng`; smoke decision `restartDecision` only for `stopped` + `version_changed`. Staging step for org S not built (no administrator account without the founder secret).
- **Control consequence:** an automated restart in a test environment signs in as the administrator (her credentials), never writes under borrowed database claims, and never restarts after a person's stop or a threshold stop; a rule change reaches an environment only together with its restart step (AUT-479). A proposed value's kind is written from the care graph at the one write, not fixed to one kind (AUT-480).
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A need is stated once, by the person who assesses it (`aia` 2026-12-31 14:17, review 256):**
- **Read:** AG-2 draft #3115 (`f3fa2858`, not merged), contract §8 D-AG2-1 and red probe #3116: a client-sent request carries no care need, so readiness item 5 blocks the team search; options (a) Operations states it, (b) the client picks non-treatment services, (c) the registered nurse's assessment sets it. On `recovery/main` the case need gates readiness, is only displayed to teams, and is a planning fallback without care-plan items; `assessment_first` holds.
- **Control consequence:** a value that a confirmed clinical step sets later is not entered earlier by a central role as a guess; where a Phase-A bridge enters it anyway, it carries its source («von Operations erfasst, vor der Abklärung») and is replaced by the confirmed step (AUT-482). A kind written at one place is checked where another path chooses the record by it (AUT-483).
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A copied value follows its source, and says where it came from (`aia` 2026-12-31 20:17, review 257):**
- **Read:** AG-2 #3115 `2b5195ff` (not merged): D-AG2-1 (a) built in migration 0258 (Operations states `care_needs` at intake); the team offer card shows the need without source while the urgency shows its source; `matching_requests.required_services` is copied once at the opening and never updated (D-AG2-2). AG-1 #3112 `d6c724b6`: order kind from the client kind, gap order refuses `account_not_home`.
- **Control consequence:** a value shown to the people who decide carries its source per value (AUT-485); a copy shown for a decision follows its source while the decision is open, and a change is marked to those who see it, instead of asking the changer for a reason (AUT-484).
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A change is shown where the team already reads, not in a new place (`aia` 2027-01-01 02:17, review 258):**
- **Read:** AG-2 #3115 (not merged): 0261 need source on the offer card; 0262 the open request's copy follows a changed need with «Bedarf geändert am …»; after acceptance the case card and `/field` already read the case's current list.
- **Control consequence:** a change to a value a team has already accepted is marked, with its source, on the card the team already reads (AUT-486); no inbox or acknowledgement is added for it. A decision on a value that changed while the person read it is refused by name and offered again in one tap, never logged against the person (AUT-487).
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A request is ended by its sender or refused by rule, not by a central verdict (`aia` 2027-01-01 08:17, review 259):**
- **Read:** AG-2 #3115 (not merged): 0263 the client withdraws her own request before a case exists, two taps, no reason; an Operations decline left OPEN (D-AG2-3); on `recovery/main` `refusalText("")` in `src/features/ai/labels.ts` returns an empty sentence.
- **Control consequence:** a request that no one will serve is refused at sending by a named rule, or ended by its sender; no person's verdict is put in front of the teams for household requests (AUT-488; a discharge only with `cra`). The confirmer of a suggestion always reads a sentence for a value not taken, also for an empty reason (AUT-489).
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

**A gate the search opened with stays true while the search is open (`aia` 2027-01-01 14:17, review 260):**
- **Read:** AG-2 #3115 `48730fb1` (not merged): emptying the care need of a case in an open team search empties the offer's list (0262, pgTAP 273 N8); readiness then reports `care_need` missing, but the search stays open and can be accepted, and `ready_for_matching_at` keeps the case off `/intake`. TEAM-AUTOPLAN-2 #3104 `498ab302`: one ranking source for the three proposers, version step 1 → 2 with an audited restart.
- **Control consequence:** an item the readiness rule requires before a search opens may be changed while the search is open, but not emptied; the refusal is named and adds no step (AUT-490; whether an acceptance without a stated need is a safety defect is `cra`'s). A changed producer of a proposed value keeps its version step (AIG1-8); the switch-on screen (A) stays the entry condition before Phase B.
- **Catalogue:** unchanged; no agent. Stage 1 synthetic only; real data stage 0.

## Change log

| Date (Europe/Zurich) | Who | Change |
|---|---|---|
| 2026-10-27 14:48 | `aia` | First `aia` maintenance. Added §12: the stage-tracking pointer, the open "no accept-all" scope question (AUT-1, #543) and WORK1 as a rule proposer outside the register (AUT-9). Sections 1-11 unchanged |
| 2026-10-27 20:30 | `aia` | §12: the AUT-1 control question is marked settled. It records the AIG1-5 field-class rule as amended, with CGR-78, and its consequence for inferred values (AUT-7). §8: one pointer to §12 in the *No accept-all* row. No agent added or removed |
| 2026-10-28 02:20 | `aia` | §12: added the control on assessed minutes as agent input (no computed comparison before a `cra`-reviewed brief, CGR-81) and the import-instead-of-transcription note (AUT-13). No agent added or removed |
| 2026-10-28 08:20 | `aia` | §12: added `cra`'s three conditions for an assessment-header import (AUT-13). No agent added or removed |
| 2026-10-28 14:41 | `aia` | §12: added the control for derived readiness views (AUT-14, AUT-15): rules, no level or pass mark, no unmet kind shown as met. No agent added or removed |
| 2026-10-28 20:19 | `aia` | §12: added the control for early visits after VIS1 (AUT-16): a proposal to do a visit earlier is a confirmed move, never a start. No agent added or removed |
| 2026-10-28 22:00 | `aia` | §12: early-visit control extended with the CGR-89 fact line for every proposed move and a typed, never drafted reason. No agent added or removed |
| 2026-10-29 02:45 | `aia` | §12: VIS1 state updated; added the "now is the database's day, the stored value is the shown value" control (VIS1-10, AUT-18) and the take-over of a released visit through `take_open_visit` only (AUT-19). No agent added or removed |
| 2026-10-29 08:25 | `aia` | §12: VIS1 state updated (VIS1-10 built, #655); added the ownerless-visit design order and owner-proposal controls (AUT-20) and the "item links to the place of action" control (PO 08:15). No agent added or removed |
| 2026-10-29 14:55 | `aia` | §12: added the authorship and provenance control for clinical entries (OBS1; agent drafts show the confirmer as author and their origin beside it) and the "employer acts of one sitting on one card" control (AUT-21). No agent added or removed |
| 2026-10-29 20:20 | `aia` | §12: added the "confirmer read per value only" control (AUT-22, D-35 term 9 at table level), the OBS1 authorship state (IMPLEMENTED) and the D-1 precaution as an added stage-1 precondition. No agent added or removed |
| 2026-10-29 23:15 | `aia` | §12: AIG1-11 state (adopted); added the stop recovery path (AIG1-12) and the look-back controls of AUT-23 (one by one, "überholt" by rule pending the Clinical Owner). No agent added or removed |
| 2026-10-30 02:18 | `aia` | §12: AIG1 part (a) state (IMPLEMENTED at database level, synthetic test agent only); added the controls "a confirmation never stands for a check that did not run" (AIG1-15), "monitor the monitor" (AIG1-16), the usefulness measure for "no proposal" (AUT-25) and the team switch pattern (PLAN3-10). No agent added or removed |
| 2026-10-30 08:25 | `aia` | §12: added the care-plan review control after a reassessment (AUT-26: one confirmed act, no retype; A10 ends in it), the RLS4 acts-per-record state (IMPLEMENTED, AUT-24 closed) and the one-decision-per-name reconciliation rule (AUT-27). No agent added or removed |
| 2026-10-30 15:04 | `aia` | §12: care-plan review control state (ASM1-C4 built on #747, open; AUT-26 met in code), basis-by-identity control (ASM1-C6 (8), CGR-104) and the preset-reason pattern for correction acts (P-37). No agent added or removed |
| 2026-10-30 20:18 | `aia` | §12: AIG1 part (b) database half state (AIG1-15/-16 IMPLEMENTED, AIG1-C1 PLANNED) and the control "an open count holds only what can still be acted on; a stop exception can reach 0 while the agent stays stopped" (AUT-29). No agent added or removed |
| 2026-10-31 02:40 | `aia` | §12: AIG1-C1/-C2/-C3 state (IMPLEMENTED, AUT-29 closed); added the control "a stop's follow-up ends with its open lines, not with the agent's state" (AUT-30) and the expired-proposal control (AIG1-C4, AUT-31). No agent added or removed |
| 2026-11-03 02:40 | `aia` | §12: one-decision-per-name state (IMPLEMENTED, AUT-27 closed), AUT-30 adopted as AIG1-C5; added the control "measure before automating" (AUT-32). No agent added or removed |
| 2026-11-03 08:20 | `aia` | §12: AUT-32 answered by the AN3 draft; added the control "measure acts, not only spans" (AUT-33) and one definition per measure (AUT-34). No agent added or removed |
| 2026-11-03 14:40 | `aia` | Header: doctrine of §1/§7 marked superseded by the AI-first update §0/§3 (controls of §8/§12 stay). §12: added "human acts per proposal do not rise" (AUT-38), "contract before switch-on, harness before provider" (AUT-37), "rank by recoverable time" (AUT-36), stage-0 state. No agent added or removed |
| 2026-11-03 20:30 | `aia` | §12: added the control "an answer goes where the question arises; a read is not a proposal" (AUT-40) and the stage-0 state after the Delivery Program. No agent added or removed |
| 2026-11-04 02:20 | `aia` | §12: AUT-40 marked decided (PO 22:00); added the control "an offline time enters billing only through the audited correction path, without an extra act" (AUT-41). No agent added or removed |
| 2026-11-04 08:18 | `aia` | §12: AUT-41 state (target behind the Clinical Owner gate); added the control "nothing that raises a safety signal waits in a queue; no act with one possible outcome" (CGR-123, AUT-42, AUT-43) and the D-34 stage-1 checklist. No agent added or removed |
| 2026-11-04 14:20 | `aia` | §12: added the control "a relative's view is rule-based and costs the team one act" (D-40 owner decision, FAM1, AUT-44, AUT-45); D-39 A recorded (no sensor or prediction agent in the pilot). No agent added or removed |
| 2026-11-04 20:20 | `aia` | §12: added the control "no derived consent, no periodic re-confirmation" (CGR-130 (2), AUT-46, AUT-47). No agent added or removed |
| 2026-11-06 02:15 | `aia` | No control changed: the PLAN3 stack (#880 to #888, not merged) meets the stage-0 controls on screen (unticked list, no "select all", no per-person view, team look-back entry keyed on the stop); CGR-140 (rejected lines in neither share) answered with a separate share; AUT-52 (the team sees its own assistant measures). No agent added or removed |
| 2026-11-06 08:25 | `aia` | No control changed: the correction rate per agent now includes rejections ("Abgelehnt", #890) and reaches the team that holds the switch (#894); AUT-53 withdraws my own "no primary nurse set" clause (not a stored "kein Vorschlag" reason). No agent added or removed |
| 2026-11-05 20:20 | `aia` | No control changed: PLAN3-14 (#876, not merged) meets "every line re-checked at confirm" for the cross-team overlap limit, with no other team's data in ledger or readers; AUT-51 shown in the #876 code (a line refused at confirm blocks a fresh proposal). No agent added or removed |
| 2026-11-05 14:20 | `aia` | §12: PLAN3 part (a) recorded as the first agent beyond the test agent with every §8 control at database level (#872, not merged); added the control "a fresh request replaces stale lines without manual clean-up" (AUT-51). AUT-48 closed (owner merge decision). No agent added or removed |
| 2026-11-05 10:15 | `aia` | No control changed: `cra` option C conditions and CGR-135 are repository merge controls, not AI controls; AUT-50 proposes a deterministic gate-head check. AIG1 (#814) and AIR1 (#828) still unmerged (AUT-48). No agent added or removed |
| 2026-11-05 08:20 | `aia` | No control changed: CGR-132 (both pairs), CGR-134 and the `lca` AUT-46 addition are wording and deterministic refusals covered by the 2026-11-04 controls; AUT-49 is a repository process finding. AIG1 (#814) and AIR1 (#828) still unmerged (AUT-48, owner option C). No agent added or removed |
| 2026-11-05 02:25 | `aia` | No control changed: AUT-46 form and CGR-131 to CGR-133 are single-source wording, covered by the 2026-11-04 controls; AIG1 (#814) and AIR1 (#828) still unmerged (AUT-48, delivery hand-off). No agent added or removed |
| 2026-11-06 14:40 | `aia` | §12: added the controls for mandated rule lines (PLAN4, seven conditions), the DOC-AI scope note (AUT-54: structured report stays the F7 rule; agent only for unstructured input; level UNKNOWN until `cra`) and the administration-measure rule (AUT-55, AUT-56). No agent added or removed |
| 2026-11-06 20:20 | `aia` | §12: governance-layer state (AIG1-C1 to C5 and AIR1 IMPLEMENTED on `recovery/main`; stage-1 entry condition "layer merged" met), DOC-AI level G with its validator and inline omission control (AUT-54, AUT-60), billing pre-send checks bounded by AIR1 (AUT-59). No agent added or removed |
| 2026-11-07 02:20 | `aia` | §12: PLAN3 recorded as the first rule agent on `recovery/main` (stage-1 entry condition met); added the controls "no agent drafts into a prohibited table; a profile draft lands in a separate `record`-class field" (AUT-64), the inherited activity list (AUT-61), the expiry forecast before release (AUT-63) and consent of everyone present for M-DOK recordings (AUT-65). No agent added or removed |
| 2026-11-07 08:20 | `aia` | §12: QUAL1 state on `recovery/main` (prohibited class `qualification` IMPLEMENTED, PLAN3 rule before agent, AUT-61 adopted as QUAL1-20); added the controls "a foreseeable lapse is shown at planning" (AUT-67) and "a confirm-time lapse is not a correction" (AUT-68). No agent added or removed |
| 2026-11-07 14:20 | `aia` | §12: NH-A1 recorded (no agent; continuity default is a rule); added the control "a rule default takes effect with a logged source, no team-wide accept-all confirm; uncovered counts what stays empty" (AUT-69), own shift patterns (AUT-70), ward measures from events (AUT-71); AUT-67/-68 adopted. No agent added or removed |
| 2026-11-10 02:20 | `aia` | §12: FE-051 model path mapped (patterns 1-3 without an AI service; pattern 4 own Swiss hosting with option B governance; external provider synthetic-only stand-in at most; AUT-73), field allow-list for every agent (`cra` 17:29), E-3 documentation step as rule plus A7 (AUT-72), Phase A administration measure (AUT-74), FE-052 wording (gemergt, not abgenommen). No agent added or removed |
| 2026-11-10 08:30 | `aia` | §12: D-41 default and E-3 recommendation as amended by the PO (AUT-72, AUT-73 closed); control "a recorded due date is shown before it passes, never only as overdue" added (AUT-76), with QUAL1-22 as block test (AUT-77). No agent added or removed |
| 2026-11-10 14:30 | `aia` | §12: QUAL1-22 state corrected (part 1 IMPLEMENTED as refusal, part 2 PLANNED as B2-T12b; AUT-77 closed); control "a post-assignment lapse releases at once, with a count shown to the acting person before saving" added (AUT-78), released visits through the normal open list and PLAN3 (AUT-79). No agent added or removed |
| 2026-11-10 20:30 | `aia` | §12: control "a one-way state is not a safe state" added (AUT-80: grade contradiction has no resolution path in code; AUT-81: delegation correction order); AUT-78/-79 adopted into B2. No agent added or removed |
| 2026-11-11 02:30 | `aia` | §7: A13 demand pooling matcher (rule, stage 0, PLANNED) added; §12: FE-055 briefs recorded, controls "no fee penalises the entries the measures depend on" (AUT-82) and "a state only verification can end has an age signal" (AUT-86) added, AUT-80/-81 adopted. One agent added (A13, rule) |
| 2026-11-11 08:20 | `aia` | §12: control "no agent input reads a billing parameter, deny-by-default on both sides" (D-18 (I1), pgTAP 125, AUT-87) and "measure acts before agent stages" (AUT-88, BD-2) added. No agent added or removed |
| 2026-11-11 14:24 | `aia` | §12: controls "a consistency check runs where the person who knows the facts acts" (AUT-93) and "a failing background derivation has a monitor, not a catch-up act" (AUT-92) added; re-entry of care-graph values recorded as a rule gap (AUT-91, AUT-94); (I1) control IMPLEMENTED (AUT-87 closed). No agent added or removed |
| 2026-11-11 20:20 | `aia` | §7 A6: first PLANNED instance (J5-S catch-up and team count, AUT-92) noted in the gate column; §12: measured act baseline IMPLEMENTED (AUT-88 closed), AUT-92/-93 adopted, control "one entry for a value, every display derived" (AUT-95) added. No agent added or removed |
| 2026-11-12 02:22 | `aia` | §12: control "a changed upstream fact is a derived signal in one family and one count" (AUT-97, ORD0-C3) added; review-46 CGR-182 support corrected to CGR-184. No agent added or removed |
| 2026-11-12 08:23 | `aia` | §12: PLAN3 ledger exercised in the BD run (#1109); control "a planning default from a same-unit care-graph value, never a carried clinical translation" (AUT-98) and the scoped act counter (AUT-99) added. No agent added or removed |
| 2026-11-12 14:25 | `aia` | §12: controls «no derived fact the person did not record» (AUT-100) and «measures count what they say» (AUT-101); intake as rule plus monitor with the later-stage edge named (AUT-102). No agent added or removed |
| 2026-11-12 20:20 | `aia` | §12: matching controls «rules decide eligibility, no score, no AI order among parallel offers», «QUAL1 answer at offer and commitment» and «signal never read as responsiveness» (AUT-103 to AUT-105, input to FE-070 Lieferung 3). No agent added or removed |
| 2026-11-13 02:20 | `aia` | §12: controls «prediction as projection of recorded facts, no learned forecast on synthetic history» (AUT-107), «keyboard dictation is an AI service outside the ledger, `lca` before real data» (AUT-108), «a value is filled only when the facts admit exactly one» (AUT-106); relatives by rule (AUT-109); input to FE-072 (7) Lieferung 4. No agent added or removed |
| 2026-11-13 08:19 | `aia` | §12: controls «consistency of facts already held before a new datum» (AUT-110) and «no free-text duplicate detector, measure first» (AUT-111); (V-a) scope note for A7 (AUT-108). No agent added or removed |
| 2026-11-13 16:00 | `aia` | §7: A14 order capture and A15 offer ranking added (BK contracts K-1, K-2); §12: BK AI contracts and controls «ledger follows the confirmer», «confirmation by risk», «published order, fallback, no ranking of people», «draft places her own words», «no `kind = 'ai'` in BK» (AUT-112 to AUT-116); AUT-103 (4), (5) superseded by FE-073/FE-074 |
| 2026-11-13 20:21 | `aia` | §12: controls «the team sets what the team carries» (AUT-117, AUT-119), «no step between take and cover» (AUT-119), «no time cap, no audio in BK» (AUT-118), relative date «exactly one» (AUT-120); AUT-112 narrowed. No agent added or removed |
| 2026-11-14 02:19 | `aia` | §12: block «BK-a as built»: AUT-114 control corrected to the PO variant (21:39 (5)); controls «team measure above a minimum group size, no actor column» (AUT-122) and «relative date resolved at resolution time» (AUT-121); AUT-112 closed for BK-a, AUT-120 closed. No agent added or removed |
| 2026-11-14 08:30 | `aia` | §12: block «team measures under K-1 to K-7; repeat orders»: AUT-122 control made concrete (k = 5 contributors, dominance, no recalculation, fixed periods; Phase A); controls «a withheld measure is shown to work» (AUT-124) and «a copy is filled, never confirmed» (AUT-123). No agent added or removed |
| 2026-11-14 14:22 | `aia` | §12: block «BK-b1 gate; a team setting sees its effect; one reading in the form»: controls «a distance never leaves NAVORA» (`lca` B-2 (b), checked on #1268), «a team setting shows its effect, never a suggestion» (AUT-125), «the form offers what the guard accepts, from one reading» (AUT-126). No agent added or removed |
| 2026-11-14 20:25 | `aia` | §12: block «FE-079 sign-off; BK-b1s and CGR-220 gates»: controls «a document names the BK form of an engine first» (AUT-127), «a ranking is tested on the rows the team sees» (AUT-128), agent contract lines (AUT-129). No agent added or removed |
| 2026-11-15 02:17 | `aia` | §12: block «BK-b2 gates; one member step for confirm and take»: controls «eligibility is private and names a step, never a person» (checked on #1273) and «one member step for every check» (AUT-130). No agent added or removed |
| 2026-11-17 02:19 | `aia` | §12: block «bottleneck map v4; one entry for one gap»: map v4 on Blueprint §6.3; control «one entry for one gap» (AUT-131). No agent added or removed |
| 2026-11-17 08:25 | `aia` | §12: block «BK-c1 gate; the caller sees only her own state»: AUT-128 database part and AUT-130 met on #1342 `abe0c5d`; control «the caller sees only her own state» (AUT-132). No agent added or removed |
| 2026-11-17 14:24 | `aia` | §12: block «BK-c2 pre-read; a reason names facts, never a choice»: AUT-132 and AUT-128 screen part met on #1358 `3232c89` (draft); control «a reason names facts, never a choice» (AUT-133). No agent added or removed |
| 2026-11-17 14:31 | `aia` | §12: block «Founder direction API-first, own infrastructure at scale»: founder message recorded (review 63); open points AUT-134; control «build the pipeline at stage 0» (AUT-135). No agent added or removed; D-35 rule A in force |
| 2026-11-17 14:38 | `aia` | §12: block «Founder release for synthetic data; interRAI and BESA out»: founder answer recorded (review 64); AUT-134 closed; stage 1 for synthetic data only; control «a synthetic release stays synthetic» (AUT-136). No agent added or removed |
| 2026-11-17 20:25 | `aia` | §12: block «BK-c3 gate; a reason line must add what the card does not show»: AUT-128 ranking part and AUT-133 met on #1388 `8744acd`; AUT-133 read as «stored facts of the own team»; control AUT-137. No agent added or removed |
| 2026-11-18 02:20 | `aia` | §12: block «BK-d cut; one control layer for every AI proposal»: PO 00:39 cut supported; stop rule clarified (stops proposals; fail-closed in code); controls AUT-138 (reuse AIG1), AUT-139 (source words only), AUT-140 (one confirmation pass). No agent added or removed |
| 2026-11-18 08:22 | `aia` | §12: block «BK-e report draft; three source classes; planned is not performed»: H-BK-02:39 supported with three source classes; AIG1 fits BK-e2 without schema change; controls AUT-141 (planned is not performed), AUT-142 (count the acts after the shift). No agent added or removed |
| 2026-11-18 14:23 | `aia` | §12: block «Closed by default; a metric names its action»: H-BK-11:39, H-BK-12:39, H-BK-13:39 supported; control AUT-144 (a kind that leaves a base stays visible). No agent added or removed |
| 2026-11-18 15:46 | `aia` | §12: block «First real AI function: decision template; rule before and after the model»: PO choice BK-d supported; FE-089 (5) labelling; controls AUT-145 (validator, test double, baseline in one rule), AUT-146 (four fields), AUT-147 (minimal request); gate-path gap AUT-148. No agent added or removed |
| 2026-11-19 02:18 | `aia` | §12: block «BK-e2a chain: gate on part 1; value in source; facts are context; a stop rule without the AIG1 switch»: `aia-gate: #1494 cf1b6e9 clear`; controls AUT-149 to AUT-152. No agent added or removed |
| 2026-11-19 08:18 | `aia` | §12: block «BK-e2a part 2a gated; guard in one place; first measured handgrips»: `aia-gate` lines on #1497 and #1503; control AUT-153; option A supported with conditions. No agent added or removed |
| 2026-11-19 14:22 | `aia` | §12: block «BK-e2a 2b-1 (a) gated; gate lines carry over after a merge-up»: `aia-gate` lines on #1503 and #1527; controls AUT-156 and AUT-157; AUT-138 closed. No agent added or removed |
| 2026-11-19 19:05 | `aia` | §12: block «BK-e2a 2b-1 (a) on its merged head; package checks named»: `aia-gate` line on #1527 `e638c57`; control AUT-158. No agent added or removed |
| 2026-11-20 02:18 | `aia` | §12: block «BK-e2 Abschlusspaket gated; first registered `ai` agent on the branch»: `aia-gate` line on #1549 `e149e04`; controls AUT-159 to AUT-161. Catalogue: `report_draft_model` IMPLEMENTED on the PR branch (closed, `no_threshold`) |
| 2026-11-20 08:19 | `aia` | §12: block «BK-f contract pre-read; an invoice never routes through the signed report»: fixed-rule label check on #1581; controls AUT-162 to AUT-164; AUT-152 and AUT-158 closed. No agent added or removed |
| 2026-11-20 13:52 | `aia` | §12: block «AI1 reviewed: the first connected model function, six controls before its contract»: controls AUT-165 to AUT-170 (PROPOSED). No agent added or removed |
| 2026-11-20 20:18 | `aia` | §7: agent A16 «Home roster planning (HD-3)» added as PROPOSED. §12: block «HEIM-DP HD-3: the optimiser does the planning work, the model only orders and translates»: controls AUT-171 to AUT-177 (PROPOSED); HD-1 label check (fixed rules) |
| 2026-11-21 02:18 | `aia` | §12: block «HD-1 merged as fixed rules; the residual list's way outs become commands»: label check on `2378c2a`; controls AUT-178, AUT-179 (PROPOSED). No agent added or removed |
| 2026-11-21 08:19 | `aia` | §12: block «HD-2 draft pre-read: one order path, prefill and withdrawal stay lean; an unsent draft needs an end»: label check on `5781ecd`; controls AUT-180 to AUT-182 (PROPOSED). No agent added or removed |
| 2026-11-21 14:18 | `aia` | §12: block «FE-111 places AI1 third; the AI1 brief carries the open controls»: label check on `ca334ce` and `9e6612c`; control AUT-183 (PROPOSED). No agent added or removed |
| 2026-11-21 20:18 | `aia` | §12: block «PERF1 reviewed: fail visible for hint lists, never for safety lists by default»: label check on `briefs/PERF1.md` and ADR-226 DRAFT; controls AUT-184 to AUT-186 (PROPOSED). No agent added or removed |
| 2026-11-22 02:20 | `aia` | §12: block «S-1 reviewed: safety reads fail visible, and so must the evaluator monitor»: label check on `97d0256` and `49d8325`; controls AUT-187 to AUT-189 (PROPOSED; AUT-188 high, #1679). No agent added or removed |
| 2026-11-22 08:18 | `aia` | §12: block «ADR-227 reviewed: the AI1 integration adopts the reservation and T-2 controls; the live evaluation needs a reference»: label check on ADR-227 DRAFT and `448e9c4`; controls AUT-190 to AUT-193 (PROPOSED). No agent added or removed |
| 2026-11-24 02:19 | `aia` | §12: block «AI1 draft #1697 pre-read: prompt pin met; a new version must not lift a reached stop»: label check on `d5912c6`; controls AUT-194 to AUT-196 (PROPOSED). No agent added or removed |
| 2026-11-24 08:21 | `aia` | §12: block «AI1 #1697 re-read: stop carry-over met; the stop rule must count only lines a reserved call produced»: label check on `20e81b3`; controls AUT-197 to AUT-199 (PROPOSED). No agent added or removed |
| 2026-11-24 14:24 | `aia` | §12: block «AI1 #1697 re-read: proposals bound to a reserved call; the CI fake must never feed a measure»: label check on `2e4d5d8`; control AUT-200 and AUT-196 extension (PROPOSED). No agent added or removed |
| 2026-11-24 20:20 | `aia` | §12: block «HD-3a pre-read and INTAKE-E2E controls»: label check (AI1 step (a), HD-3a fixed rules); controls AUT-201 to AUT-206 (PROPOSED); `intake_extraction_model` named as a PLANNED candidate, not registered. No agent added or removed |
| 2026-11-25 02:20 | `aia` | §12: block «FE-126 target architecture, HEIM-DP controls»: label check (HD-3a slice 2d fixed rules; HD-3c/HD-3d model only after AI1 (b)); controls AUT-207 to AUT-211 (PROPOSED); `plan_rule_parser_model` and `replan_explainer_model` named as PLANNED candidates, not registered. No agent added or removed |
| 2026-11-25 08:19 | `aia` | §12: block «HD-3a slice 3 take-over record»: label check (`409356f`, fixed rules); AUT-201 met in substance (open until the M1 query matches); control AUT-212 (PROPOSED). No agent added or removed |
| 2026-11-25 09:45 | `aia` | §12: block «HD-3a slice 4 draft screen»: label check (`e83fbc8`, fixed rules); AUT-212 narrowed (deselection 0 by construction; gaps and solver ms still open). No agent added or removed |
| 2026-11-25 14:21 | `aia` | §12: block «HD-3a slice 6 planning inputs»: label check (`a2df8eec`, fixed rules, no proposed value); AUT-213 (PROPOSED). No agent added or removed |
| 2026-11-25 16:53 | `aia` | §12: block «HD-3a gate and FE-130»: gate clear on `203507b` (fixed rules); AUT-214, AUT-215 (PROPOSED, low), AUT-216 (PROPOSED, medium, QG2). No agent added or removed |
| 2026-11-26 02:20 | `aia` | §12: block «ORDER-F1 stabilisation»: label check (`992a7e3c`, fixed rules); AUT-217 (PROPOSED, medium), AUT-218, AUT-219 (PROPOSED, low). No agent added or removed |
| 2026-11-26 08:18 | `aia` | §12: block «ORDER-F1 follow-up fixes»: label check (F2 `00b59f9d`, F3 `57d1ae4d`, F5 #1780; fixed rules); AUT-220, AUT-221 (PROPOSED, low). No agent added or removed |
| 2026-11-26 14:25 | `aia` | §12: block «HD-3s split shift»: label check (draft #1790 `2ef2dfe5`, fixed rules); AUT-222 (PROPOSED, medium), AUT-223, AUT-224 (PROPOSED, low); AUT-220 closed. No agent added or removed |
| 2026-11-26 20:18 | `aia` | §12: block «HD-3s gate and `lca` follow-ups»: label check (`27cb1fc6`, fixed rules); AUT-225 (PROPOSED, medium), AUT-226 (PROPOSED, low). No agent added or removed |
| 2026-11-27 02:19 | `aia` | §12: block «HD-3s-F2, HD-3a-F3, HD-3b-0 and FE-136»: label check (fixed rules; FE-134 solver stays a fixed rule); AUT-227, AUT-228, AUT-229 (PROPOSED, medium), AUT-230 (PROPOSED, low). No agent added or removed |
| 2026-11-27 08:20 | `aia` | §12: block «HD-3s-F2 accepted, STG-SMOKE-3, HD-3s-F2-F1»: label check (fixed rules); AUT-231, AUT-232 (PROPOSED, medium), AUT-233, AUT-234 (PROPOSED, low); AUT-222 closed. No agent added or removed |
| 2026-11-27 14:18 | `aia` | §12: block «STG-SMOKE-3 accepted, draft #1825 HD-3s-F2-F1»: label check (fixed rules); AUT-235, AUT-236 (PROPOSED, medium), AUT-237, AUT-238 (PROPOSED, low); AUT-231 split, AUT-233 reflected on the branch. No agent added or removed |
| 2026-11-27 20:18 | `aia` | §12: block «FE-137, HD-3a-F1, HD-3a-F3»: label check (fixed rules and arithmetic, «Keine KI»); AUT-239, AUT-240, AUT-241 (PROPOSED, medium), AUT-242 (PROPOSED, low); AUT-237 closed (STG-P10); stage note: AI1-F1 placed before the first model package, BK-d deferred. No agent added or removed |
| 2026-11-28 02:18 | `aia` | §12: block «HD-3a-F1 merged, ENG-PH1, ADR-231 draft HD-3a-F3»: label check (fixed rules and arithmetic, «Keine KI»); AUT-243, AUT-244 (PROPOSED, medium), AUT-245 (PROPOSED, low); AUT-241 implemented in `bf9185c0`. No agent added or removed |
| 2026-11-28 08:19 | `aia` | §12: block «HD-3a-F3 merged, HD-3a-F1 accepted, ADR-232 draft HD-PEN-HAND»: label check (fixed rules and arithmetic, «Keine KI»); AUT-246, AUT-247 (PROPOSED, medium); AUT-241, AUT-245 closed; AUT-240 implemented in `bf64e753`. No agent added or removed |
| 2026-11-28 14:25 | `aia` | §12: block «HD-PEN-HAND accepted, HD-3s-F2-F1-F1 branch #1872, HD-PEN-HAND-F1 brief»: label check (fixed rules and display, «Keine KI»); AUT-248, AUT-250 (PROPOSED, medium), AUT-249 (PROPOSED, low); AUT-247 (1), (2) closed; AUT-235 implemented on branch #1872. No agent added or removed |
| 2026-11-28 20:18 | `aia` | §12: block «HD-3s-F2-F1-F1 accepted, HD-PEN-HAND-F1 PR #1885, draft #1893»: label check (fixed rules and navigation, «Keine KI»); return-path control (no carried confirmation) recorded; AUT-251 (PROPOSED, low); AUT-235 closed; AUT-248, AUT-249, AUT-250 (return path) implemented on branches. No agent added or removed |
| 2026-11-29 02:18 | `aia` | §12: block «HD-3s-F2-F1-F2 and HD-PEN-HAND-F1-F1 merged, brief HD-PEN-HAND-F1-F2»: label check (fixed rules and display, «Keine KI»); fail-closed return-state control recorded; AUT-252 (PROPOSED, medium, process); AUT-251, AUT-250 (return path) closed. No agent added or removed |
| 2026-11-29 08:25 | `aia` | §12: block «ADR-234 DRAFT HD-3b-0 solver benchmark and probe #1922»: label check (deterministic rules and optimiser, Engine 1, «Keine KI»); controls supported (no write, fail closed to the greedy, one rule reading); AUT-253, AUT-254 (PROPOSED, medium), AUT-255 (PROPOSED, low); AUT-248, AUT-249 closed. No agent added or removed |
| 2026-11-29 14:20 | `aia` | §12: block «Brief FIELD-ERR-F1, HD-TXT-F2 #1934, ADR-234 addendum»: label check («Keine KI»); control «a failed save never drops the confirmer's text, never shows signed» added; AUT-256 (PROPOSED, medium), AUT-257, AUT-258 (PROPOSED, low); AUT-253 to AUT-255 adopted in the plan. No agent added or removed |
| 2026-11-29 20:20 | `aia` | §12: block «Brief HD-3b-0 approved, FIELD-ERR-F1 #1944»: label check (deterministic search, Engine 1, «kein KI-Modell»); controls «no wall-clock dependence of a planner result» and «report the load of an unmeasured group» added; AUT-259 (PROPOSED, medium), AUT-260 (PROPOSED, low); AUT-256, AUT-258 implemented on branch. No agent added or removed |
| 2026-11-29 21:38 | `aia` | §12: block «Gate HD-3b-0 #1952, brief HD-3b-0-H»: label check (deterministic search; mathematical optimisation plus seeded simulation; no model); controls «single-thread, seeded, work-limited solver with canonical tie-break», «no per-person probability», «in-repo seeded PRNG», «report every unmeasured group» added; AUT-261, AUT-262, AUT-264 (PROPOSED, medium), AUT-263 (PROPOSED, low). No agent added or removed |
| 2026-11-29 23:43 | `aia` | §12: block «Gate HD-3b-0-H #1966»: label check (branch and bound plus seeded simulation; no model); controls «minimum group size before a team sum is shown» and «work limit binds before the clock on the target machine before a planner is switched on» added; AUT-265, AUT-266 (PROPOSED, medium), AUT-267 (PROPOSED, low). No agent added or removed |
| 2026-11-30 02:18 | `aia` | §12: block «ADR-237 draft and probe #1973»: label check (rule proposer, no model); controls «user-written proposal labelled, attribution re-opened before real data», «fixed per-class guard with counted fallbacks», «change rates per home and period only» added; AUT-268 to AUT-270 (PROPOSED, medium), AUT-271 (PROPOSED, low). No agent added or removed |
| 2026-11-30 04:42 | `aia` | §12: block «Gate HD-3b #1975»: label check (stored rule proposal, no model); controls «no unbounded store of unapplied proposals» and «safety signal on a hand change as a count line, not an approval» added; AUT-273 (PROPOSED, medium), AUT-272, AUT-274, AUT-275 (PROPOSED, low); AUT-261 to AUT-264 closed. No agent added or removed |
| 2026-11-30 05:45 | `aia` | §12: block «Gate HD-3b #1975 renewed head»: label check (newest proposal only, no model); controls «no person rows in a proposal that can no longer be confirmed» and «runtime margin as p95 and max on the target machine» added; AUT-276 (PROPOSED, medium), AUT-277, AUT-278 (PROPOSED, low). No agent added or removed |
| 2026-11-30 13:26 | `aia` | §12: block «Gate HD-3c-0 #1998»: label check (fixed-rule validator, empty-form test substitute, no model); controls «an overwrite names the replaced value», «append-only proposal ledger that survives the note», «no person field filled from free text», «free-text model input on synthetic homes only» added; AUT-279, AUT-280 (PROPOSED, medium), AUT-281 (PROPOSED, low). No agent added or removed |
| 2026-11-30 14:23 | `aia` | §12: block «Brief HD-3d-0 and draft #2004»: label check (fixed rule, fixed template, no model); controls «chosen position and count shown recorded at home level», «no cell presented as confirmed by an uninformed person», «explaining model on structured facts only, never ranks, fails closed» added; AUT-282, AUT-283, AUT-286 (PROPOSED, medium). `replan_explainer_model` still PLANNED, not registered. No agent added or removed |
| 2026-12-01 00:41 | `aia` | §12: block «Gate HD-3c-0 #1998 delta»: label check (fixed lowering rule, no model); control (1) of the HD-3c-0 block (AUT-279) IMPLEMENTED on the branch and closed; control «refused safety confirmation counted per home» added (AUT-287, PROPOSED, low); AUT-288 (merge order, low). No agent added or removed |
| 2026-12-01 02:20 | `aia` | §12: block «Early read HD-3d-0 #2004 rebuilt head»: label check (fixed rules, score-tuple order, no model); AUT-282 and AUT-285 met on the branch, AUT-283 (1) met in part; control «measure input range-checked where written» added (AUT-289, PROPOSED, low). No agent added or removed |
| 2026-12-01 08:19 | `aia` | §12: block «Gate HD-3d-0 #2004 merge-up head»: label check (no HD-3d-0 code change, no model); AUT-288 closed; control «a list cap never removes the only grade-restoring option» added (AUT-290, PROPOSED, low). No agent added or removed |
| 2026-12-01 12:42 | `aia` | §12: block «Gate HD-3b-F1 #2012»: label check (fixed rules plus optimizer, no model); AUT-274 and AUT-275 (line) met on the branch; control «a monitor line that cannot be computed says so» added (AUT-291, PROPOSED, low). No agent added or removed |
| 2026-12-01 13:53 | `aia` | §12: block «Gate HD-3b-F-MONAT #2017»: label check (fixed rules plus optimizer, stored once, no model); control «a replacement by the same lead is counted before a notice or lock is built» added (AUT-292, PROPOSED, low). No agent added or removed |
| 2026-12-01 14:21 | `aia` | §12: block «Early read HD-3c-0-S1 #2044 draft»: label check (fixed rules, no model); control «the audit says whether a lowering went through the box; an HD-3c-1 draft lowers only through the box» added (AUT-293, PROPOSED, low). No agent added or removed |
| 2026-12-01 14:44 | `aia` | §12: block «Gate HD-3b-0-P #2019»: label check (seeded measure with example rates, no model, no caller in `src/`); control «a robustness figure beyond the bench is split by shift class, team level only» added (AUT-294, PROPOSED, low). No agent added or removed |
| 2026-12-01 20:20 | `aia` | §12: block «Brief HEIM-DP-R»: label check (fixed rules, texts, tests, no model); control «the robustness guard matches the resolved module, proven by a red-before probe» added (AUT-295, PROPOSED, medium); AUT-293 to close with R2. No agent added or removed |
| 2026-12-01 21:20 | `aia` | §12: block «Pre-read R2 CGR-315 #2062»: label check (fixed rule, no model); control «an HD-3c-1 draft never sends the lowering confirmation; the box of the lead is the one write» added (AUT-298, PROPOSED, low; replaces AUT-293 (3)). No agent added or removed |
| 2026-12-01 23:23 | `aia` | §12: block «Pre-read HEIM-DP-R hand-over R3 to R6»: label check (fixed rules, texts, tests, no model); AUT-295 and AUT-291 met on #2073 and #2072; control «the replaced-month count counts open proposals by insert sequence, from a repository file» added (AUT-299, PROPOSED, low). No agent added or removed |
| 2026-12-02 02:18 | `aia` | §12: block «Gate R4 #2072 `a2a89687`»: AUT-299 control met on the PR head; `aia-gate` clear. No agent added or removed |
| 2026-12-02 08:18 | `aia` | §12: block «HEIM-DP-R merged R1 to R6»: AUT-291, AUT-292, AUT-295, AUT-296, AUT-299 met on merge commits; AUT-293 superseded by migration 0201; control «walk-through and onboarding generated from the tested smoke paths» proposed (AUT-303, low). No agent added or removed |
| 2026-12-02 14:18 | `aia` | §12: block «HEIM-DP accepted for the simulation; hypothesis E; ADR-243 draft»: label check (fixed rules, no model); control «the month take-over stays one action of the lead; no automatic take-over of rows that pass the rules» recorded (AUT-304, PROPOSED, low); plan-load failures per home and week added as measure (AUT-305, low). No agent added or removed |
| 2026-12-02 20:19 | `aia` | §12: block «HEIM-ACL station access»: label check (fixed access rules, no model, no `aia` gate); boundary «an agent never reads wider than the person it acts for»; control «one account ↔ roster link; staff station follows the roster; inactive roster row ends access» proposed (AUT-306, PROPOSED, medium); measure «absence recorded → gap order sent» (AUT-307, medium). No agent added or removed |
| 2026-12-03 02:30 | `aia` | §12: block «HEIM-VIEWS station views and «Zu erledigen»»: label check (fixed view logic, no model, no `aia` gate); control «an agent never marks an item done or hides one» recorded; control «an exceptions list reads from today and names its window» proposed (AUT-308, PROPOSED, medium). No agent added or removed |
| 2026-12-03 08:20 | `aia` | §12: block «HEIM-VIEWS-F2 follow-ups»: label check (fixed view logic, no model, no `aia` gate); AUT-308 control met on #2141 (closes on merge); control «fail closed on an unknown rule code» recorded; control «count each open cause once» proposed (AUT-309, PROPOSED, medium). No agent added or removed |
| 2026-12-03 14:18 | `aia` | §12: block «HEIM-VIEWS-F3 and STG-DB-57014»: label check (fixed view logic and rules, no model, no `aia` gate); AUT-309 control adopted as F3 criterion 4; controls «one sign means one thing» and «proposer and check read the same rule function» recorded; control «show an open item to the role that can close it before a claim field» proposed (AUT-311, PROPOSED, medium). No agent added or removed |
| 2026-12-03 20:25 | `aia` | §12: block «HEIM-VIEWS-F3 built»: label check (fixed view logic and texts, no model, no `aia` gate); AUT-309 control met on #2167 (closes on merge); control «an unreadable input is open, never "nothing to do"» recorded (CGR-324 (a)); control «legend and screen-reader text from one constant» proposed (AUT-312, PROPOSED, low). No agent added or removed |
| 2026-12-04 08:17 | `aia` | §12: block «SIG-JOB-COST merged; SIG-RUN-HEALTH proposed»: label check (fixed rules, no `aia` gate); control «a monitor's health shows where health already shows, no per-report acknowledgement, a failed read shows unknown» proposed (AUT-314, PROPOSED, low, with AUT-188); PLAN4 brief date (2026-12-04) recorded as not met, for `po`. No agent added or removed |
| 2026-12-04 02:19 | `aia` | §12: block «SIG-JOB-COST and STG-SMK-SELECT»: label check (fixed rules and test code, no model, no `aia` gate); control «a time-triggered safety check keeps its full periodic pass» recorded; control «a safety monitor reports how late it is, not only whether it ran» proposed (AUT-313, PROPOSED, medium); AUT-309 and AUT-310 closed with #2167. No agent added or removed |
| 2026-12-04 14:19 | `aia` | §12: block «SIG-RUN-HEALTH drafted»: label check (fixed rules, no `aia` gate); control «lateness from the gap and the clock, never only from the late run» recorded (from `eng` #2197); controls «show a delay live» (AUT-316, PROPOSED, medium) and «the team sees its own pipeline health» (AUT-315, PROPOSED, medium) proposed. No agent added or removed |
| 2026-12-04 15:22 | `aia` | §12: block «SIG-RUN-HEALTH drafted», progress: `eng` answer to AUT-315 (booleans-only team reader `my_signal_run_state()`, no per-person fields; leaner variant: extend `my_push_state()`) and AUT-316 (agreed) recorded; AUT-317 closed as moot (founder staging secrets set, paths 19–21 green as reported). No agent or control added or removed |
| 2026-12-04 20:19 | `aia` | §12: block «SIG-RUN-HEALTH approved and in build»: AUT-313–AUT-316 recorded as taken into the approved brief (A1–A7) and in build on #2203 (as read, `09bfaadd`); label check unchanged (fixed rules, no `aia` gate). No agent or control added or removed |
| 2026-12-05 02:25 | `aia` | §12: block «TEAM, automatic team planning»: PLAN2 primary/deputy assignment recorded as an existing team-set rule (as read); controls «the team's standing choice is the mandate; exceptions per line» (AUT-318, PROPOSED) and «an absence triggers a fresh team proposal before COVER1» (AUT-319, PROPOSED) proposed; dependency QUAL1-20 named. No agent added or removed |
| 2026-12-05 08:19 | `aia` | §12: block «TEAM-2 approved; SIG-RUN-HEALTH accepted»: label check (fixed rules, no `aia` gate); SIG-RUN-HEALTH controls (AUT-188, AUT-313–AUT-316) recorded as accepted for the simulation; measure «sick-call round by AN hypothesis 1, team level» (AUT-321, PROPOSED) added. No agent or control added or removed |
| 2026-12-05 14:19 | `aia` | §12: block «TEAM-AUTOPLAN-0 ADR draft»: one-SQL-rule-source design rule recorded as supported; controls «keep still-valid undecided lines, count system closings apart» (AUT-322, PROPOSED) and «primary/deputy rule at release for later days, never silent for today» (AUT-323, PROPOSED) proposed; QUAL1-20 and PS-129 remedy named as conditions for the mandate slice (AUT-318). No agent added or removed |
| 2026-12-05 20:19 | `aia` | §12: block «Released visits and the audit trail»: control «a change of the responsible person is logged with before and after and read by the team measures» (AUT-324, PROPOSED) added; AUT-322, AUT-323 recorded as adopted into the TEAM-AUTOPLAN-0 draft. No agent added or removed |
| 2026-12-06 02:17 | `aia` | §12: block «Client kinds and the test agent»: control «recipient, payer, representation once per relationship; account choice only with more than one account» (AUT-325, PROPOSED), tooling boundary for UXT-0 release 3 (AUT-326, PROPOSED), measure «UXT taps per workflow step» (AUT-327, PROPOSED) added; AUT-324 recorded as executed red. No agent added or removed |
| 2026-12-06 08:18 | `aia` | §12: block «Team measures after an absence»: measure «release → cover over all releases, per team» (AUT-328, PROPOSED) added; AUT-321 corrected (hypothesis 1 measures late cover only). No agent added or removed |
| 2026-12-06 14:19 | `aia` | §12: block «Night proposal per team»: AUTOPLAN-1 controls recorded as PLANNED; kill-switch scope and PLAN2 isolation (AUT-330, PROPOSED), responsible person before/after on PLAN2 re-assignment in the R2 rewrite (AUT-329, PROPOSED). No agent added or removed |
| 2026-12-06 20:19 | `aia` | §12: block «Night proposal per team, R2 built»: confirmation must not fail for a lock reason (AUT-331, PROPOSED), strip honest after a partial night run (AUT-332, PROPOSED); AUT-330 (c) met by design with per-case commit. No agent added or removed |
| 2026-12-07 02:19 | `aia` | §12: block «Night proposal per team, R3–R5 built»: confirmed line never also closed (AUT-333, PROPOSED), one fail-closed rule for every trigger after a PLAN2 case fault (AUT-334, PROPOSED), team-level measures for the strip and night scale (AUT-335, AUT-336, PROPOSED); provenance of the 0212 refusal corrected. No agent added or removed |
| 2026-12-07 08:17 | `aia` | §12: block «Night proposal per team, R6 and R7 built»: strip reading rule met as built (AUT-335, closed), failed case visible after a member run (AUT-339, PROPOSED), one-tap writes never lost before the page is ready (AUT-337, PROPOSED). No agent added or removed |
| 2026-12-07 14:19 | `aia` | §12: block «Write taps before the page is ready, F3 read»: AUT-337 met as built on #2272 (closed), one package for the F3 follow-ups (AUT-340, PROPOSED), night-scale measures refined (AUT-336). No agent added or removed |
| 2026-12-07 20:17 | `aia` | §12: block «Night proposal: confirmation form, referral without Operations, first AI slot»: AIG1 form and honest rates (AUT-342), referral design order with model only at the edge (AUT-343), saved-but-stale on `/field` (AUT-341), AI1-F1 entry conditions (AUT-344); AUT-340 closed. No agent added or removed |
| 2026-12-08 00:43 | `aia` | §12: block «Night proposal per team, gate on the ready head»: controls met on #2261 `c6b44ec0` (version, actor, kill switch, no accept-all, label), review-146 «version bump» corrected, failed PLAN2 case visible after a member press (AUT-339, raised to medium), PLAN3-7 counts member requests only (AUT-345, PROPOSED). No agent added or removed |
| 2026-12-08 02:18 | `aia` | §12: block «Order list without silent loss; attention first»: ORDER-CAP supported, cap reached as an account-level signal (AUT-347), exception-first `/order` as a filter on the database cover state (AUT-348), AUT-339/AUT-345 open on `recovery/main`. No agent added or removed |
| 2026-12-08 08:18 | `aia` | §12: block «Absence → proposal at once, no silent deputy»: AUTOPLAN-3 contract input R2–R4 supported, person change auditable and hand assignment kept (AUT-349), correction rate per trigger (AUT-351). No agent added or removed |
| 2026-12-08 14:17 | `aia` | §12: block «Absence → proposal at once, gate on the ready head»: controls met on #2319 `5cd397fb` (no version bump, kill switch, night safety net, label), withdrawal closures not a team request (AUT-352, PROPOSED). No agent added or removed |
| 2026-12-08 20:18 | `aia` | §12: block «Travel orders equals, never decides suitability»: AUTOPLAN-2 contract input supported (continuity before distance, same team only, no figure, version bump), idle colleague not ranked last (AUT-354), AUT-345 + AUT-352 in the same slice (AUT-353). No agent added or removed |
| 2026-12-09 08:18 | `aia` | §12: block «Saved means shown as saved»: FIELD-57014a-F1 card guard supported (AUT-338/AUT-341 in build), `/team` guarantee by test (AUT-357), team-level count of stale lines (AUT-358). No agent added or removed |
| 2026-12-09 14:17 | `aia` | §12: block «Production with synthetic data; membership owned by the team»: PROD CI-only controls and F1-FOCUS supported, team-owned membership before a real team (AUT-359), night-job status and one seed generator (AUT-360, AUT-361). No agent added or removed |
| 2026-12-09 19:32 | `aia` | §12: block «One guard for every stored write; Design A visual only»: page-level committed-write guard proposed (AUT-362, absorbs AUT-357, AUT-358), YD-4 signal and per-line confirmation tests supported. No agent added or removed |
| 2026-12-09 20:17 | `aia` | §12: block «One act, one write, also while the page catches up»: F1-GUARD contract supported, no repeat control during waiting and stale phases (AUT-363). No agent added or removed |
| 2026-12-10 02:17 | `aia` | §12: block «One act, one write: built»: AUT-363 met in F1-GUARD (`cb18d23d`) and closed; UXR-426 per-object hold supported with the F1-GUARD-OBS count as deciding measure. No agent added or removed |
| 2026-12-10 08:17 | `aia` | §12: block «A quieter monitor is not a faster one»: F1/F1-CORR/F1-GUARD delivered, AUT-338/341/362 closed; fixed SIG-RUN-HEALTH limit under a cadence back-off proposed (AUT-364); guard-reload count for UXR-426. No agent added or removed |
| 2026-12-10 14:17 | `aia` | §12: block «Batch the small items, turn back to the big ones»: F1-FOCUS delivered, no control change; batching rule for remaining 57014 accessibility items proposed (AUT-365). No agent added or removed |
| 2026-12-10 20:17 | `aia` | §12: block «One component, not one package per screen»: F1-FOCUS-ROW delivered, no control change; shared committed-write component (AUT-366), cover overlap control question for `cra` (AUT-367), retirement condition for the R-SMK-CAP-A route (AUT-368). No agent added or removed |
| 2026-12-11 02:22 | `aia` | §12: block «One rule per class, a monitor that is red only when something broke»: F1-GUARD-UX, R-SMK-CAP, SIG-RUN-ISOLATE-FLAKE without control change; one clock guard for all protected routes (AUT-369), window-aware smoke verdict (AUT-370). No agent added or removed |
| 2026-12-11 08:17 | `aia` | §12: block «Signals on write, budgets per class»: TEAM-HOURS-HYDRATE and SMK-WINDOW delivered without control change, AUT-370 closed; signals on write with a clock only for time-caused kinds (AUT-371), scan budget per class for read functions (AUT-372). No agent added or removed |
| 2026-12-11 14:18 | `aia` | §12: block «Bounded residue before product change»: FIELD-57014b read without control change; bounded smoke residue per persona (AUT-373); stage tracking against W50 (AI1-F1 not placed). No agent added or removed |
| 2026-12-11 20:20 | `aia` | §12: block «One busy fact, a test that cannot be empty»: FIELD-57014b delivered without control change; empty test files fail CI (AUT-374); one shared busy fact for all overlap readers (AUT-375). No agent added or removed |
| 2026-12-12 02:17 | `aia` | §12: block «One predicate for «busy», the clash on the offer»: SMK-P23 delivered without control change; #2495 read (AUT-375 part 1 met in proposal, part 2 open); overlap line on the cover offer (AUT-376); named latency outcome in the smoke (AUT-377). No agent added or removed |
| 2026-12-12 08:17 | `aia` | §12: block «Absence after presence, the cover test through the product»: AUT-375 met in the #2495 proposal (open until built); absence checks after a positive anchor in smoke and e2e (AUT-378). No agent added or removed |
| 2026-12-12 14:17 | `aia` | §12: block «Absence after presence at the smoke sites»: #2498 read, AUT-378 met for the smoke in the proposal, e2e remainder narrowed (low). No agent added or removed |
| 2026-12-12 20:17 | `aia` | §12: block «Access check once per query, residue without deletion»: FIELD-57014c brief read without control change; `rls_` helpers confined to RLS policies covered by the restrictive LEAVE1 policy (AUT-379); residue without deletion (AUT-380). No agent added or removed |
| 2026-12-13 02:17 | `aia` | §12: block «Re-read is not creation, closing AUT-379»: A5 merged, AUT-379 closed; C3 option A read without control change; creation proof per commit (AUT-381); clock-border smoke cases (AUT-382). No agent added or removed |
| 2026-12-13 08:18 | `aia` | §12: block «One eligibility predicate for take candidates»: FIELD-57014d D1 read without control change; AUT-381, AUT-382 closed; twin «open offer» filter kept in step (AUT-383); `/team` load as the gain measure (AUT-384). No agent added or removed |
| 2026-12-13 14:18 | `aia` | §12: block «One eligibility source if D2 rewrites it»: D2 pre-measurement read without control change; one eligibility source and edge-state equality test if D2 rewrites `order_member_step` (AUT-385). No agent added or removed |
| 2026-12-13 20:18 | `aia` | §12: block «One rule body, and a read window from order facts»: D2 (b) draft read without control change; AUT-385, AUT-383 met on the branch; read window from order facts, no user filter (AUT-386). No agent added or removed |
| 2026-12-14 02:17 | `aia` | §12: block «Gate on one rule body»: `aia-gate: #2558 85191e3b clear` (AUT-385, AUT-383 met on the stable head, close at merge); C4 read without control change, `p_open` containment left with CGR-358. No agent added or removed |
| 2026-12-14 14:17 | `aia` | §12: block «One rule body merged»: D2 merged (`ccbc0386`), 234 green on the merge commit, 237 green at `67d517c4`; AUT-385, AUT-383 closed. No agent added or removed |
| 2026-12-14 20:17 | `aia` | §12: block «One reading of «busy» for proposal and confirmation»: #2604 read without control change; AUT-387 proposed; AI1-F1 placement noted. No agent added or removed |
| 2026-12-15 02:25 | `aia` | §12: block «Map v8 and act counts»: bottleneck map v8 without control change; AUT-388 proposed. No agent added or removed |
| 2026-12-15 08:21 | `aia` | §12: block «The hard rule and the contract end»: AUT-389 proposed as a precondition for evaluating Engine 2 ranking. No agent added or removed |
| 2026-12-15 14:20 | `aia` | §12: added the control «a tightened Engine 1 rule re-checks existing takes once at delivery» (AUT-390). No agent added or removed |
| 2026-12-15 20:20 | `aia` | §12: added the control «what adopts many lines at once must be reversible at once» and the take-back in the correction rate (AUT-391). No agent added or removed |
| 2026-12-16 02:25 | `aia` | §12: added the control «what an act releases must be named in its answer» (AUT-392). No agent added or removed |
| 2026-12-16 08:21 | `aia` | §12: added the control «a fact already recorded is not asked again» (AUT-393); contract end now in Engine 1 (AUT-389, AUT-390 closed). No agent added or removed |
| 2026-12-16 14:23 | `aia` | §12: added the control «the system, not the person, recognises a repeat» (AUT-395). No agent added or removed |
| 2026-12-16 20:22 | `aia` | §12: added the control «a failed read is never shown as a fact» (AUT-397, AUT-399). No agent added or removed |
| 2026-12-17 02:24 | `aia` | §12: the control «a failed read is never shown as a fact» also covers the way to a control, start page and menu (AUT-400). No agent added or removed |
| 2026-12-17 08:23 | `aia` | §12: added the control «an expected date is not a confirmed fact» (AUT-403). No agent added or removed |
| 2026-12-17 14:24 | `aia` | §12: added the control «a question hangs on the fact, not on a record that may be missing» (AUT-404). No agent added or removed |
| 2026-12-17 20:29 | `aia` | §12: added the control «what was not on her screen is not put away» (AUT-406). No agent added or removed |
| 2026-12-18 02:20 | `aia` | §12: added the control «a sign-out ends what the person meant to end» (AUT-408). No agent added or removed |
| 2026-12-18 08:19 | `aia` | §12: added the control «"not answered" is not "signed out", also at the first gate» (AUT-409). No agent added or removed |
| 2026-12-18 14:25 | `aia` | §12: added the control «a list a rule depends on lives as data, not in a report» (AUT-410). No agent added or removed |
| 2026-12-18 20:18 | `aia` | §12: added the control «one wording per state, one store per text» (AUT-411, AUT-412). No agent added or removed |
| 2026-12-19 02:19 | `aia` | §12: added the control «a refusal names what is missing, and whoever reopens can finish» (AUT-413, AUT-414). No agent added or removed |
| 2026-12-19 08:18 | `aia` | §12: added the control «a guard that carries an outage alone is kept by a test» (AUT-415). No agent added or removed |
| 2026-12-19 14:18 | `aia` | §12: added the control «a keep rule lives in one place, held by a test» (AUT-412 part 1 closed). No agent added or removed |
| 2026-12-19 20:18 | `aia` | §12: added the control «one fact, every screen that acts on it» (AUT-417). No agent added or removed |
| 2026-12-20 02:18 | `aia` | §12: added the control «information instead of an approval» (AUT-418). No agent added or removed |
| 2026-12-20 07:41 | `aia` | §12: added the control «a read that grows with history, not with its window» (AUT-419). No agent added or removed |
| 2026-12-20 08:18 | `aia` | §12: added the control «one rule, both teams: no hand-over through a central role» (AUT-420). No agent added or removed |
| 2026-12-20 11:42 | `aia` | §12: the AUT-419 control «a read that grows with history» extended to `field_look_back_seen` (LOOK-BACK-UNSEEN F4 gate). No agent added or removed |
| 2026-12-20 17:42 | `aia` | §12: added the control «a guard held by text is not held by order» (AUT-421, AUT-415 gate). No agent added or removed |
| 2026-12-20 20:19 | `aia` | §12: added the control «a lock where the order already holds» (AUT-422, ADR-285 draft). No agent added or removed |
| 2026-12-21 02:20 | `aia` | §12: added the control «correct one's own finding in the open» (AUT-422 correction, AUT-423). No agent added or removed |
| 2026-12-21 08:18 | `aia` | §12: added the control «prove absence by the cause, not by a wait» (AUT-424, ADR-285 amendment). No agent added or removed |
| 2026-12-21 14:20 | `aia` | §12: added the control «a rule that acts late must be seen when it acts» (AUT-425, READINESS-LOCK review). No agent added or removed |
| 2026-12-21 14:53 | `aia` | Review 209 (READINESS-LOCK ready head, question 4 answered in advance). No agent, stage or control changed |
| 2026-12-30 20:18 | `aia` | §12: added the control «distance breaks a tie only; show how often» (AUT-474, AUT-475, TEAM-AUTOPLAN-2 draft #3104). No agent added or removed |
| 2026-12-31 02:19 | `aia` | §12: added the control «a changed rule is a new switch-on» (AUT-477, TEAM-AUTOPLAN-2 contract §8 version bump). No agent added or removed |
| 2026-12-31 08:17 | `aia` | §12: added the control «a restart names a person who proved she acts» (AUT-479, AUT-480; #3104 version bump (B), AG-1 #3112). No agent added or removed |
| 2026-12-31 14:17 | `aia` | §12: added the control «a need is stated once, by the person who assesses it» (AUT-482, AUT-483; AG-2 #3115 D-AG2-1, AG-1 #3112). No agent added or removed |
| 2026-12-31 20:17 | `aia` | §12: added the control «a copied value follows its source, and says where it came from» (AUT-484, AUT-485; AG-2 #3115 D-AG2-1 (a), D-AG2-2). No agent added or removed |
| 2027-01-01 02:17 | `aia` | §12: added the control «a change is shown where the team already reads, not in a new place» (AUT-486, AUT-487; AG-2 #3115 0261, 0262). No agent added or removed |
| 2027-01-01 08:17 | `aia` | §12: added the control «a request is ended by its sender or refused by rule, not by a central verdict» (AUT-488, AUT-489; AG-2 #3115 0263, `labels.ts`). No agent added or removed |
| 2027-01-01 14:17 | `aia` | §12: added the control «a gate the search opened with stays true while the search is open» (AUT-490; AG-2 #3115 `48730fb1`; gate lines on #3104 and #3115). No agent added or removed |
