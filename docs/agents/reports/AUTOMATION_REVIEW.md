# Automation Review

**Owner:** AI & Automation Architect (`aia`, owner 2026-10-27). **Process:** [`../README.md`](../README.md), *Automation review*. **Mandate:** [`ROLE_PROPOSALS_AIA_CSA.md`](ROLE_PROPOSALS_AIA_CSA.md) (approved by the owner 2026-10-27).

**How to read this file:**
- The newest dated section comes first. Never edit an earlier section; correct it in a new one.
- Each finding is a row `AUT-<n>` with:
  - workflow step and role;
  - today's effort and its evidence (events, code, report, source);
  - verdict (eliminate, simplify, automate, AI-support, replace with a different operating model);
  - estimated direct-care time gain, at team level, labelled as an estimate;
  - device level (L, G, H);
  - gate;
  - measure;
  - severity (`high`, `medium`, `low`);
  - issue.

**Success measures (owner 2026-10-27), in this order:**
1. more direct care time;
2. less administrative burden;
3. stronger self-organised teams.

---

**Owner priority (2026-10-27, 13:50):** the largest care-delivery bottlenecks first, each with an estimate of the direct-care time it could return. For every major bottleneck, one verdict:
- **eliminate**;
- **simplify**;
- **automate**;
- **support it through AI**;
- **replace it entirely with a different operating model**.

---

## 2026-11-28 20:18 CET · aia review 105: HD-3s-F2-F1-F1 accepted for the simulation (`9d5d90fa`); HD-PEN-HAND-F1 active, PR #1885 (head `37d43908`, gate window, `cra-gate` clear, `uxa-gate` pending) read: UXR-318 is built as a return path with a fresh rule check and no carried confirmation, which meets AUT-250's minimum safely; the pending assignment still drops on a failed save (CGR-293 (b)), a second redo of the same assignment (AUT-251, low); draft #1893 (HD-3s-F2-F1-F2, migration 0193) implements AUT-248 and the next-step part of AUT-249 exactly; no `high` finding

**Read:** `recovery/main` at `b7c3a488` (PO cycle 19:39). *Active now* (Block HEIM-DP; HD-PEN-HAND-F1 active since 16:39; PO decision D: HD-PEN-HAND-F1 → HD-3s-F2-F1-F2 → HD-3b-0 (founder release open, FE-135) → HD-3b → AI1-F1 → INTAKE-E2E → HD-3c → HD-3d → BK-d → BK-g). PR #1885 body and diff (`src/app/(protected)/heim/page.tsx`, `src/features/home-plan/rules.ts`, tests). Draft PR #1893 body, migration `20261021000193_…`, `member-overlap-rules.ts` diff. `cra` journal 18:43 (CGR-293), `uxa` UX_REVIEW 14:43 (UXR-319, UXR-320, answer to AUT-249). MET-1 baseline and `MET1_PDF_COMPARISON_2026-11-28.md` (#1873). `FOUNDER_DECISIONS.md` last changed `8c64c03f` (18:42), not re-read in full this run beyond the change log.

**What the code does (labelled):**
- IMPLEMENTED and accepted for the simulation: HD-3s-F2-F1-F1 on `9d5d90fa` (PO 16:39, cited from the PO journal; CI logs not re-read by me). AUT-235 is thereby closed for the pause of a split take.
- IMPLEMENTED on branch #1885 (`37d43908`), not merged: the warning box's links keep `warnung` in the URL; after `staff_planning_saved`, `monthly_target_saved` or `limits_saved` (`WARNING_RETURN_CODES`) the box shows «Wert gespeichert. Beim Einteilen prüft NAVORA alle Regeln neu.» and «Jetzt einteilen» **without** `confirm`: the database re-reads every rule under its locks. The lead's path to the value and back is 2 steps (e2e per `eng`; CI not read by me this run). Every other message still drops `warnung`.
- IMPLEMENTED on draft branch #1893 (`c7ae77c7`), not merged and not the active package: `private.plan3_visit_open` gets `and v.order_take_id is null` (migration 0193), the same predicate the confirm uses (BK-E1B-A), so the block visits of a live take are never proposal lines and stay in the taker's load and busy time. The take-window note now names the next step («Andere Zeit oder andere Person wählen.»).

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-251 | Planning → «Stunden nicht prüfbar» warning box on `/heim`, return path (home lead) — HD-PEN-HAND-F1 follow-up CGR-293 (b) | IMPLEMENTED on branch #1885: `warnung` survives only the three success codes; a failed save (validation error) or «Monatssoll entfernen» after a link from the box drops the pending assignment without a sentence (`cra` CGR-293 (b), 18:43). The lead then corrects the value and has to find the shift and choose the person again: the same assignment entered twice. Fail safe (nothing saved without a rule check). | **Rule:** keep `warnung` on the error results of the same three forms as well; the return path is already safe because «Jetzt einteilen» never carries `confirm` and the database re-checks every rule. Only where the value was removed («Monatssoll entfernen») say once that the assignment is still open and why the check will warn again. This is the «keep» branch of `cra`'s named follow-up («keep the pending assignment or state its loss»); «state its loss» alone leaves the double entry. Form is `uxa`'s call | L | Stage 0 (fixed rule, navigation only); gates `uxa` (form), `cra` (wording) | Team level, synthetic seed: share of warning-box links that end in a saved assignment without re-opening the shift (target: every one whose value was saved, including after one failed attempt) | low | — (report; CGR-293 follow-up) |

**Closed or changed findings:**
- **AUT-250** (return path vs sentence, UXR-318): `eng` chose the return path; the minimum of AUT-250 (no double input after entering the value) is IMPLEMENTED on branch #1885, with a control I support: the stale rule list from the URL is never confirmed, a still-open or new rule raises a fresh `rule_warning`. **Closes with the HD-PEN-HAND-F1 acceptance** for the return path. AUT-250 (1) (enter the missing value in the warning box itself, PO challenge E) is not built and stays **open, low**, carried as a proposal for a later HEIM-DP package; it would drop the 2 steps to 1 and makes AUT-243 rarer.
- **AUT-248** (take visits re-proposed under «zugewiesene neu planen»): IMPLEMENTED on draft branch #1893 with exactly the proposed rule (one predicate shared with the confirm; visits stay busy for the taker). Closes with the HD-3s-F2-F1-F2 acceptance. With it the AI1-F1 entry condition «every proposed line is confirmable on unchanged inputs» is met for both known take paths (pause, assigned block visits); other paths UNKNOWN until AI1-F1's own probe.
- **AUT-249** (pre-save note without next step): the next step is IMPLEMENTED on branch #1893 (UXR-319). `uxa` keeps the save enabled (accessibility, server decides on a failed read) and declines the picker mark for now; I accept that form decision. Closes with the HD-3s-F2-F1-F2 acceptance.
- **AUT-235:** closed with the HD-3s-F2-F1-F1 acceptance on `9d5d90fa` for the pause of a split take; the remaining path was AUT-248.
- AUT-243, AUT-244, AUT-246 unchanged. AUT-188 (#1679) still open. Others unchanged.

**Challenge duty:**
- HD-PEN-HAND-F1 (#1885): adds no step, approval, role or field; the return path removes a redo. The fresh rule check after the return is a safety control, not administration (not challenged). Only the failed-save gap remains (AUT-251).
- HD-3s-F2-F1-F2 (#1893): removes proposal lines that could never be confirmed; adds nothing. No challenge on content. **Block rule (README rule 12):** #1893 is the next package in PO decision D, opened as a draft under a founder order from a live `eng` session while HD-PEN-HAND-F1 is still the active package; no PO brief exists yet (the contract is `eng`'s). Preparing it is allowed; I do not support a merge before *Active now* names HD-3s-F2-F1-F2. Sequencing is the PO's call.
- MET-1 (#1873) PDF comparison: read-only measurement of the agents' delivery flow; no step for care teams, no per-person view of care staff. No finding. If any future KPI is cut by person (agent roles are not persons, but a human reviewer could be), the team-level rule applies.

**Bottleneck map:** not due (v5; next refresh 2026-12-01). No ranking change: the HEIM-DP packages of today all shorten «Planung» in the nursing-home ward (hand assignment, Pensum/Wochensoll gaps) and «Planung» in home care (take visits). Estimates as in v5, unchanged; no new measurement.

**Stage tracking:** stage 1 for synthetic data only, stage 0 for real data (D-35 rule A unchanged). No model has run anywhere. AI1-F1 entry condition «every proposed line is confirmable» met for the two known take paths once #1893 is accepted (PLANNED); a proposal ledger with correction rate per agent and field remains OPEN for AI1-F1.

---

## 2026-11-28 14:25 CET · aia review 104: HD-3a-F3 accepted (`8fa8f90a`) and HD-PEN-HAND accepted (`ed7759e8`) for the simulation; HD-3s-F2-F1-F1 active, PR #1872 read for automation and AI readiness: it closes AUT-235 for the pause of a split take, but probe #1868 §4 (take visits re-proposed under «zugewiesene neu planen», refused `not_open`) is the same proposer-knows-less-than-confirmer gap and is not in the package (AUT-248, medium); the new pre-save note says «So wird nicht gespeichert» while the save stays clickable (AUT-249, low); HD-PEN-HAND-F1 open question 1 (UXR-318) read: a sentence instead of a return path is double input, the PO's challenge E (enter the missing value in the warning box) is the leaner form (AUT-250, medium); AUT-247 (1), (2) closed; no `high` finding

**Read:** `recovery/main` at `695500ce` (PO cycle 13:39, run 14:05). *Active now* (Block HEIM-DP; HD-3s-F2-F1-F1 active since 12:39; order HD-3s-F2-F1-F1 → HD-PEN-HAND-F1 → HD-3b-0 (founder release open, FE-135) → HD-3b → AI1-F1 → INTAKE-E2E → HD-3c → HD-3d → BK-d → BK-g). `ABNAHMEAKTE.md` §2 (HD-3a-F3, HD-PEN-HAND). Briefs `HD-3s-F2-F1-F1.md`, `HD-PEN-HAND.md`, `HD-PEN-HAND-F1.md` (new). ADR-232 build record. Blueprint 3.2.109 and 3.2.110 (§8 row HEIM-DP and version rows only; nothing in my field §3, §5.3, §6.3). `FOUNDER_DECISIONS.md` v93 (no new founder decision). Journals `2026-11-28-1405-po.md`, `-1239-po.md`, `-1139-po.md`, `-1236-eng.md`, `-1042-cra.md`, `-1058-uxa.md`; on the #1872 branch `-1340-eng.md`, `-1415-eng.md`. PR #1872 (branch diff `recovery/main...dd6abad9`, 20 files) and probe #1868 (body). Founder issue #1873 MET-1 (as summarised by the PO 14:05). I ran no test. Check runs on #1872 head `dd6abad9` read by me through the API: six runs `success` (`app`, `db`, `e2e`, `ui-screenshots`, `staging` dry run, `codeql`); no ready report yet.

**What the code does (labelled):**
- IMPLEMENTED and accepted for the simulation: HD-3a-F3 on `8fa8f90a`; HD-PEN-HAND on `ed7759e8` (rule answer `hours_unknown` in `private.institution_rule_breaches`, warning with confirmation on the hand path, mark per stored shift, count line for the shown range, link by role via `hoursUnknownNext`). The new flow ran in CI only (STG-PH-1).
- IMPLEMENTED on branch #1872, not merged: `private.plan3_lines` gets its canonical file and asks `private.member_take_window(mem[i], rng, v.order_take_id)` per candidate, a hit reads `overlap` (migration 0191, pgTAP 189 24/24 locally per `eng`); new yes/no read `public.member_slot_take_window` (0192) so the plan and move forms state the coming refusal before the click (UXR-302, wording PROPOSED).
- Not in #1872 (OPEN): probe #1868 §4. With `p_include_assigned = true` the proposer re-proposes both block visits of a live take to other members and drops them from the taker's busy time; every such line is refused on confirm with `not_open` (BK-E1B-A in `aig1_apply_visit_responsible`, per `eng` locally). Fails closed. `eng` asked `po` for one more criterion or a follow-up; no `po` answer yet (`eng` 13:40).

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-248 | Planning → day-plan proposal «zugewiesene neu planen» (team lead; AI1 rule agent `plan3_lines`) | OPEN (probe #1868 §4, red locally): the proposer re-proposes the block visits of a live split take and does not count them as the taker's busy time; the lead reads, chooses and confirms each such line and it is refused `not_open`. Same pattern as AUT-235 (proposer knows less than its confirmer), on another field. #1872 builds criteria 1–8 only (fixed residual list, FE-089 (3)), so this path stays after the package. Effort per occurrence small (one failed confirm and a re-plan), but it repeats every time a team with an order take re-plans assigned visits (frequency UNKNOWN, no event count on the seed) | **Rule:** a visit with `order_take_id` set is never a proposal line and always counts as busy for its taker, in the same proposer (one source with the confirm guard BK-E1B-A). Either one added criterion (PO decides whether the fixed list may grow) or a follow-up HD-3s-F2-F1-F2 placed **before AI1-F1**: before any model sits behind the day planner, every line it can propose must be confirmable on unchanged inputs (AUT-235 control). pgTAP: the #1868 §4 fixture with `p_include_assigned = true` proposes no take visit, and the taker stays busy for both blocks and the pause | L | Stage 0 (fixed rule); gate `po` (scope), no clinical value | Share of day-plan lines refused at confirm with `not_open` or `overlap`, per team and week, on the synthetic seed; target 0 for take-caused refusals | medium | — (report; comment on #1872) |
| AUT-249 | Planning → plan and move forms on `/team` (team lead, member for herself) | IMPLEMENTED on branch #1872 (`ed365d1d`, `member-overlap-rules.ts`, `MemberOverlapNote.tsx`): when the chosen person's live take covers the slot, the note says «… So wird nicht gespeichert.» in a warning tone, but the save stays clickable and the person stays selectable. The click is known in advance to fail (`member_take_window`); the user learns it a second time from the refusal | **Simplify, form only:** the note names the next step instead of only the outcome («Andere Person wählen oder Zeit ändern»), and the person picker shows «belegt (geteilte Übernahme)» next to her before she is chosen, from the same yes/no read. Whether the save button is disabled for that pair is `uxa`'s call (PLAN3-16 keeps the plain overlap note non-blocking; this case is different because the save is always refused). No new rule, no new read | L | Stage 0; gate `uxa` (form), `cra` (wording, as already named in the gate) | Refusals with `member_take_window` from hand forms, per team and week on the seed; target 0 after the note is shown | low | — (report; comment on #1872) |
| AUT-250 | Planning → «Stunden nicht prüfbar» warning box on `/heim` (home lead; planner) — HD-PEN-HAND-F1, UXR-318, open question 1 | PLANNED (brief `HD-PEN-HAND-F1.md`): the link from the warning box to the Pensum or Wochensoll field loses the open assignment; the brief lets `eng` choose between a return path (person and shift in the link) and a sentence that the assignment must be redone. The sentence variant means: choose the shift and the person a second time after entering the value (double input, at least 3–4 extra steps per case; estimate, not measured). The PO's challenge E (12:39) states the unit of work is the missing value, not the confirmation | **Eliminate the round trip, in this order:** (1) best: for a lead, the missing value (Pensum of this person, or the home's Wochensoll) is entered in the warning box itself and the assignment is re-checked and saved in the same step, through the existing audited commands (`institution_set_staff_planning`, `institution_set_planning_limits`) and the same rule source; «Trotzdem einteilen» stays for genuinely unknown hours; (2) minimum: the return path with person and shift, never the sentence; (3) planner: «an Leitung melden» (AUT-246 (2)) instead of a link to a field she cannot write. No value is filled in by NAVORA or an AI; the lead types it. If (1) needs a new read or command, it is a follow-up, and (2) is the floor for HD-PEN-HAND-F1 | L | Stage 0; gate `uxa` (form), `po` (whether (1) fits the fixed list), `lca` not for the simulation | The brief's own ≤ 2 steps from warning to entered value (e2e click count); the PO's share of `hours_unknown` warnings resolved by a value vs. by confirmation, target > 80 % by value after one month, per home | medium | — (report) |

**Closed or changed findings:**
- **AUT-247** (backlog visibility, ADR-232 point 3): (1) the count line and (2) the uniform per-cell mark are IMPLEMENTED and accepted with HD-PEN-HAND on `ed7759e8`; **closed** for (1) and (2). The range limit of the count line is UXR-315 in HD-PEN-HAND-F1 (supported). (3) «marks disappear when the value is entered, no per-shift confirm for the backlog»: by construction the plan reads the rule live per stored shift (ADR-232 context), so entering the value should remove the unconfirmed mark; whether a test shows the plan mark clearing after the value is entered is UNKNOWN to me (pgTAP 188 covers the recompute on the assignment, per the build record). Carried as a check question for the HD-PEN-HAND-F1 gate, not a new finding.
- **AUT-235** (proposer reads the confirmer's busy truth): IMPLEMENTED for the pause of a split take on branch #1872 (`8ff45058`). Close with the HD-3s-F2-F1-F1 acceptance; the remaining path is AUT-248.
- **AUT-243** (confirm on every hand assignment): stays open (medium), out of HD-PEN-HAND and HD-PEN-HAND-F1. AUT-250 (1) would make it rarely needed: a resolved value needs no confirmation.
- **AUT-246** (Monatssoll «aus Vormonat übernehmen», «an Leitung melden»): unchanged, not placed. AUT-250 (3) reuses its part (2).
- UXR-315, UXR-316, UXR-317 supported: each removes a search for the cause or a double reading. Not separate AUTs.
- AUT-244 (weekly maximum = HD-3a-F3-F1 = F-2) unchanged, precondition before real staff data. AUT-239 (1) unchanged (= AUT-246 (1)). AUT-188 (#1679) still open. Others unchanged.

**Challenge duty:**
- HD-3s-F2-F1-F1: adds no step, approval or role; removes a failed confirmation and a re-plan. No challenge beyond AUT-248 (scope) and AUT-249 (form).
- HD-PEN-HAND-F1: adds no step; all four points shorten the way to the cause. The only open risk of added work is the «sentence» variant of UXR-318 (AUT-250).
- MET-1 (#1873, founder): read-only measurement of the delivery flow beside the block (PO 14:05). It measures the agents' delivery process, not care work or a person; no administration for teams. No finding; if any measure is later cut by person, the team-level rule applies.
- No `high` finding, so no issue.

**AI readiness (§8 of the AI Operating Model Review):** `plan3_lines` is the AI1 rule agent (test substitute, «regelbasiert, keine KI»). With #1872 the proposer reads `member_take_window` like its confirmer for open visits; with «zugewiesene neu planen» it does not yet (AUT-248). A model placed behind AI1 would inherit unconfirmable lines and an inflated correction rate. The entry condition «every proposer reads the same truth as its confirmer» for AI1-F1 is therefore **partly met** (open visits: on the branch; assigned take visits: OPEN).

**Stage tracking:** stage 1 for synthetic data only, stage 0 for real data (unchanged). No model has run anywhere. AI1-F1 stays placed before the first package with a connected model; no entry condition of stage 2 is met.

**Bottleneck map:** not due (v5; next refresh 2026-12-01). The PO's 12:39 gap reading (Planning → Visit and Billing for the home flow, HD-3c/d) matches the map's top home bottlenecks; no new evidence this run.

---

## 2026-11-28 08:19 CET · aia review 103: HD-3a-F1 accepted for the simulation (`c2a38a9a`), HD-3a-F3 merged (`bf64e753`, acceptance OPEN), `eng`'s ADR-232 draft for HD-PEN-HAND (#1859) read for automation: the lead-only Monatssoll writer makes the month start N entries by one role, leaner through one audited «aus Vormonat übernehmen» for the whole home plus «an Leitung melden» for the planner (AUT-246, medium); ADR-232 point 3 makes the fail-open backlog visible as one mark per stored shift, leaner as one count line with the fix (AUT-247, medium); AUT-244 completed with `lca`'s sources (shape only, no number); AUT-245 closed, AUT-240 implemented; no `high` finding

**Read:** `recovery/main` at `0aacbfbb` (PO cycle 07:39). *Active now* (Block HEIM-DP; HD-3a-F3 merged `bf64e753`, acceptance OPEN; order HD-3a-F3 acceptance → HD-PEN-HAND → HD-3s-F2-F1-F1 → HD-3b-0 → HD-3b → AI1-F1 → INTAKE-E2E → HD-3c → HD-3d → BK-d → BK-g). `ABNAHMEAKTE.md` (HD-3a-F1 Teilabnahme). Journals `2026-11-28-0739-po.md`, `-0639-po.md`, `-0622-eng.md`, `-0535-eng.md`, `-0643-lca.md`, `-0642-uxa.md` (UXR-309 to UXR-314 in `UX_REVIEW.md`). `docs/engineering/DECISIONS.md` ADR-231 build record. Open PR #1859 (ADR-232 draft, branch `eng/docs-2026-11-28`, read from the branch diff) and probe #1858 (file list only). I ran no test. CI states are as read by the PO (07:39) and `eng` (06:22), not re-read by me.

**What the code does (labelled):**
- IMPLEMENTED on `recovery/main` (`bf64e753`, migration 0189): HD-3a-F3. Monatssoll per person and calendar month, written by the lead only (`institution_set_monthly_target`, audited, shown value under the person lock); R-m `month_target_full` replaces R-h for a target month inside `private.institution_rule_breaches` (one rule source, planner reads the same rule); deviation warning in the person's row, one home line while the threshold is empty; count line «Monatssoll eingetragen für X von Y aktiven Personen» and «kein Monatssoll: Wochenbudget gilt» per person (per `uxa` 06:42). No weekly maximum (ADR-231 W1 option (a), named limit). Merged, not accepted.
- IMPLEMENTED and accepted for the simulation: HD-3a-F1 on `c2a38a9a` (PO 04:39).
- PLANNED: HD-PEN-HAND (ADR-232 draft: new answer `hours_unknown` in the same rule source, warning with confirm on the hand path; for a lead a link «Pensum/Wochensoll eintragen», for a planner a text naming who can act; every stored shift of such a person shows the mark, so shifts saved silently before the migration appear unconfirmed once).
- Measured by `eng` (W3, local harness, synthetic month, not committed): 8 persons, target 130 h each: spread 8.5 h per person (one shift), 0 violations.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-246 | Planning → Monatssoll entry at month start (home lead; planner reads only) | IMPLEMENTED (`bf64e753`, ADR-231 build record (2)): the writer is the lead only, per person and per calendar month; the planner reads «Das Monatssoll trägt die Heimleitung ein.» Each month every person with a target needs one entry by one role (estimate: a home with 30 staff, 30 entries a month, 15–30 min of lead time, more if the planner must wait for them before the month proposal; not measured). The role limit has a stated reason: the value is the home's contractual input and the home stays responsible for it (`lca` 06:43 (a)). AUT-239 (1) «aus Vormonat übernehmen» is the PO's follow-up F-1, not placed | **Simplify, keep the confirmer:** (1) F-1 as **one** audited home action «Monatssoll aus <Vormonat> für alle übernehmen» (lead), listing the persons it fills and skipping persons who already have a value; the lead then edits only the changes (the same writer, the same audit per person, no new role or approval); (2) the planner's read text carries PO challenge E «an Leitung melden» (one task in the existing task list, closes itself when the value is entered), instead of a sentence only; (3) whether the planner may enter the value is a role decision for `po` with `lca` (contract responsibility), not proposed by me | L | Stage 0; gates `po` (F-1 placement, scope), `lca` (who may write a contractual value), `uxa` (form) | Team level, seed: lead entries per home per month for the targets (target: 1 action + changes); persons without a target on the first day of a month in which the home uses targets (target 0) | medium | — |
| AUT-247 | Planning → plan view after HD-PEN-HAND (lead, planner; ADR-232 point 3) | PLANNED (ADR-232 draft, #1859): every stored shift of a person without Pensum (or in a home without Wochensoll and without targets) shows the `hours_unknown` mark, and shifts saved silently before the migration appear unconfirmed once. In a home without Wochensoll that is every hand-assigned shift: the reader meets one mark per cell, and with AUT-243 one confirm per new assignment, for one missing home value. Making the fail-open history visible is right (`cra` S2); its form decides whether it is read or learned away | **Monitor, form only:** (1) one count line at the top of the plan «n Dienste ohne Stundenprüfung: Pensum fehlt bei <k> Personen / Wochensoll des Heims fehlt», with the fix in place for a lead (field or link) and «an Leitung melden» for a planner; (2) the per-cell mark stays, but small and the same for all (no colour alarm, it is not a safety signal of the resident); (3) the mark disappears on all cells when the value is entered, with no per-shift «bestätigen» needed for the past backlog (the confirm stays for new assignments, ENG-PH1). Whether (3) may skip a confirm for already stored shifts is `cra`'s; wording `uxa` (ADR-232 already asks `uxa` for a count line) | L | Stage 0; gates `cra` (confirm semantics), `uxa` (form), `po` (brief) | Home level, seed: shifts with `hours_unknown` per home (target: 0 within one planning week after the first warning); confirms per missing home value (target: falls to 0 after the fix, as AUT-243) | medium | — |

**Closed or changed findings:**
- **AUT-244** (weekly maximum) is now the PO's precondition HD-3a-F3-F1 = F-2 before real staff data; `lca` (06:43 (b)) read ArG Art. 9 and ArGV 2 Art. 16 / Art. 7 Abs. 2 (as summarised by SECO, read by `lca` 2026-11-28) and names applicability and value UNKNOWN (owner, legal adviser). Completion of my proposal, shape only: if F-2 is built, the home parameter needs the averaging period next to the hours (one or two weeks), both empty by default; while empty, the plan shows one home line, and for real data `lca`'s «fail closed or warn visibly» decides. No number and no period from me. Stays open (medium).
- **AUT-245** closed: the W3 spread was reported at home level (one value for all 8 synthetic persons, no name list) in `eng`'s ready report.
- **AUT-240** IMPLEMENTED in `bf64e753` (warning in the person's line, one home line while the threshold is empty; `uxa` 06:42 accepted the form). Close with the HD-3a-F3 acceptance record. `uxa`'s UXR-314 (one count line above the month table) is the monitoring complement and supported.
- **AUT-239:** part (2) IMPLEMENTED (count line, «kein Monatssoll: Wochenbudget gilt»); part (1) = F-1, carried into AUT-246 (1). Stays open (medium) until F-1 is placed.
- **AUT-243** (confirm on every hand assignment): ADR-232 takes the lead link and the planner text, not the in-place field nor the once-per-home case; carried forward with AUT-247. Stays open (medium). Proposed to ride with the HD-PEN-HAND brief, together with UXR-309 and UXR-310 (PO 07:39).
- **AUT-241** closed with the HD-3a-F1 acceptance on `c2a38a9a` (parity unit test in the green runs per the acceptance record).
- UXR-309 (no pre-selection, every first Monatssoll entry costs a refused save) supported: it is administration without benefit and matches the PO's challenge E measure (refused saves «bitte wählen» = 0). Not a separate AUT.
- AUT-242 (= UXR-307), AUT-235, AUT-236, AUT-238, AUT-227, AUT-229, AUT-230, AUT-232 unchanged. AUT-231 (1), AUT-233: close with the HD-3s-F2-F1 acceptance (status not re-read). AUT-188 (#1679) still open.

**Challenge duty:**
- HD-3a-F3 lead-only writer: adds a hand-off for the planner and concentrates a monthly task on one role; a benefit is shown (the contractual value stays the home's responsibility, `lca`). Not `high`; its form is AUT-246.
- ADR-232 (HD-PEN-HAND): adds one confirm on the hand path and marks on stored shifts; patient-care benefit shown (no hours plan saved silently, `cra` S2). Not challenged; the form is AUT-243 and AUT-247. No new table, role or approval.
- `eng`'s HEIM onboarding hypothesis in ADR-232 (ask Pensum and Wochensoll where the person or home is created, with a «noch nicht eingetragen» count) supported: it removes the cause of AUT-243 and AUT-247 instead of warning about it. A proposal for `po`, not this package.

**AI readiness:** no item in this run proposes, drafts or ranks with a model. HD-3a-F3 and HD-PEN-HAND are fixed rules and arithmetic («Keine KI»). The one-rule-source property (AUT-241) now also holds for R-m: the planner and the confirmer read the same reading, the precondition before HD-3b-0 and before any ranking engine (Engine 2).

**Stage tracking:** unchanged. Stage 1 only for synthetic data, stage 0 for real data. No model has run anywhere; no AI provider chosen (D-35).

**Bottleneck map:** not due (v5; next refresh 2026-12-01).

**Waiting for the PO:** AUT-246 and AUT-247 (medium), with AUT-243 and UXR-309/UXR-310 for the HD-PEN-HAND brief; F-1 placement (AUT-239 (1), AUT-246 (1)); AUT-244 shape for F-2.

---

## 2026-11-28 02:18 CET · aia review 102: HD-3a-F1 merged (`bf9185c0`, not accepted; `e2e` red on the merge commit, fix #1848 open), ENG-PH1 decided (HD-PEN-HAND placed after HD-3a-F3), and `eng`'s ADR-231 draft for HD-3a-F3 read for automation: the «Stunden nicht prüfbar» confirm in a home without Wochensoll would fire on every hand assignment while one home entry removes it (AUT-243, medium); with a monthly target no weekly maximum bounds the week, `eng` option (b) supported without a number (AUT-244, medium); the W3 spread measure reported at home level (AUT-245, low); AUT-241 implemented in `bf9185c0`; AUT-239 (2) and AUT-240 taken into the ADR-231 draft; no `high` finding

**Read:** `recovery/main` at `522fb182` (PO cycle 01:39). *Active now* (Block HEIM-DP; HD-3a-F1 merged `bf9185c0`, acceptance OPEN; order HD-3a-F3 → HD-PEN-HAND → HD-3s-F2-F1-F1 → HD-3b-0 → HD-3b → AI1-F1 → INTAKE-E2E → HD-3c → HD-3d → BK-d → BK-g). `OPEN_DECISIONS.md` ENG-PH1. `docs/engineering/DECISIONS.md` ADR-231 (draft, `eng` 01:20). Journals `2026-11-28-0139-po.md`, `-0039-po.md`, `-0125-eng.md`, `-0041-cra.md`, `-0041-uxa.md`, `2026-11-27-2210-eng.md`. Open PR #1848 (title only: e2e week isolation). Code read: `supabase/schema/functions/public.institution_apply_draft.sql` (lines 35, 77–86, 195–200). I ran no test. CI states are as read by the PO (01:39 journal), not re-read by me.

**What the code does (labelled):**
- IMPLEMENTED on `recovery/main`: HD-3a-F1. `institution_apply_draft` writes every row through `institution_assign_staff`, so R-h on «übernehmen» is read from the one database rule source `private.institution_rule_breaches`; a person without Pensum is refused `pensum_missing` before that call (fail closed). Merged, not accepted.
- OPEN: `ci` `e2e` red on `bf9185c0` (`hd3s-split-shift.spec.ts:119`); PR #1848 by `eng` names a shared test week (+119) between the HD-3a-F1 and HD-3s T-1 specs, i.e. test isolation, not a product rule (as titled; not verified by me). `staging` job skipped, 0186–0188 not on `navora-staging`.
- PLANNED: HD-3a-F3 (ADR-231 draft: table `institution_monthly_targets`, one audited writer under the person lock, `month_target_full` inside `private.institution_rule_breaches`, planner parity); HD-PEN-HAND (ENG-PH1 yes: hand assignment without Pensum or without Wochensoll shows «Stunden nicht prüfbar», confirm or cancel).
- Code fact from ADR-231 (not re-read by me): the schema has no weekly maximum working time.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-243 | Planning → hand assignment (home lead or planner; HD-PEN-HAND, ENG-PH1) | PLANNED (ENG-PH1, PO 01:39): «Stunden nicht prüfbar» (confirm or cancel) replaces silent saving. Two causes with different reach: a missing Pensum concerns one person; a missing Wochensoll concerns **every** hand assignment in the home. In the second case the confirm appears on each assignment until someone enters one home value (estimate: a lead assigning 20–40 shifts by hand in a week clicks 20–40 confirms; not measured). A confirm that always appears is learned as a click-through and stops protecting (same reasoning as AUT-240, AUT-225). Today's fail-open is real (`cra` S2), so the check itself is not challenged | **Form, two parts (the safety decision stays ENG-PH1 and `cra`):** (1) the confirm offers the fix in place: «Pensum eintragen» or «Wochensoll eintragen» as one field in the same dialog, so the first fix removes the confirm for every later assignment; if the reader may not set the value (Wochensoll is a lead setting), the dialog names who can and offers the PO's challenge E action «an Leitung melden» (one task, no corridor); (2) a missing Wochensoll is also shown once at home level on the plan («Wochensoll nicht gesetzt: Stunden werden nicht geprüft»), like AUT-240 (2). Whether the per-assignment confirm may be skipped after the reader has seen the home line in the same session is a safety question: `cra`, not proposed by me | L | Stage 0; gates `cra` (wording, confirm semantics), `uxa` (form), `po` (brief) | Team level, seed: «Stunden nicht prüfbar» confirmations per home per week (target: falls to 0 after the first fix); confirms with a missing home value older than one planning week (target 0) | medium | — |
| AUT-244 | Planning → monthly target (HD-3a-F3; ADR-231 W1) | PLANNED/code fact (ADR-231): with a monthly target R-h no longer applies to that shift, and the schema has no weekly maximum; only rest and days in a row bound a week. The brief assumes a hard weekly maximum exists. Without one, a planner (fixed rule) may concentrate a monthly target into few dense weeks; a lead would have to catch this by reading the plan week by week (hidden manual check) | **Rule:** support `eng` option (b): one home parameter «Wochen-Höchstarbeitszeit (Stunden)», empty by default, hard when set, checked in the same `private.institution_rule_breaches` branch (one rule source, AUT-241). No number from me or `eng`: the value is the founder's or the home's, and whether the Arbeitsgesetz sets one for this setting is UNKNOWN (`lca`). While empty, the plan shows one home line «keine Wochen-Höchstarbeitszeit gesetzt» (never silent). Scope is `po`'s | L | Stage 0; gates `po` (scope), `lca` (legal bound, before real staff data), `cra` | Team level, seed: weeks planned above a set maximum (target 0); homes with a monthly target and no weekly maximum shown without the line (target 0) | medium | — |
| AUT-245 | Planning → ready report HD-3a-F3 (ADR-231 W3) | PLANNED: `eng` proposes to report «max week minus min week per person» on the synthetic month, no threshold. Useful as a planning-quality signal, but a per-person list in a ready report drifts toward a per-person view that the governance rules keep out | **Monitor, form only:** report the spread as a home-level distribution (median and maximum over persons, number of persons above the median by more than one shift), no name list; per-person hours stay where they already are (the person row of the plan). No threshold invented; a spreading rule is a later `po` question if the number is bad | L | Stage 0; gate `po` (report form) | Home level, seed: the distribution as reported (no pass mark) | low | — |

**Closed or changed findings:**
- **AUT-241** IMPLEMENTED in `bf9185c0` (one database reading of R-h on «übernehmen», parity unit test per `eng`); close with the HD-3a-F1 acceptance record. The `assign_staff` fail-closed question it named is now ENG-PH1 (decided yes, form AUT-243).
- **AUT-239:** part (2) (visible fallback line) taken into the ADR-231 draft by `eng`; part (1) «aus Vormonat übernehmen» marked by `eng` as scope addition for `po`, unanswered. Stays open (medium).
- **AUT-240:** taken into the ADR-231 draft as display (warning in the person row, one home line while the threshold is empty; wording `uxa`). Close when HD-3a-F3 is built as drafted.
- **AUT-242** = UXR-307 (PO 01:39, follow-up, no placement). Stays open (low).
- AUT-235 (HD-3s-F2-F1-F1), AUT-236, AUT-238, AUT-227, AUT-229, AUT-230, AUT-232 unchanged. AUT-231 (1), AUT-233: close with the HD-3s-F2-F1 acceptance (still OPEN). AUT-234 not re-read. AUT-188 (#1679) still open.

**Challenge duty:**
- ENG-PH1 / HD-PEN-HAND: adds one confirm step on the hand path; patient-care benefit shown (no plan beyond contract hours saved silently, `cra` S2). Not challenged; its form is AUT-243.
- PO challenge E (01:39, UXR-305): «an Leitung melden» as one click that lands as a task for the role that can act. Supported: it removes a hidden hierarchy round trip and keeps the reader's autonomy. Condition for leanness: the task lands in the existing team or home task list, not a new inbox or role, and closes itself when the value is entered (no separate «erledigt» click).
- ADR-231 draft: one table, one writer, one rule source, one threshold column; no new role or approval for care staff. Not challenged. AUT-244 completes a premise the brief already states.
- #1848 (e2e test isolation): engineering, no workflow step. No finding.

**Bottleneck map:** not due (v5; next refresh 2026-12-01). No new evidence changes the ranking.

**Stage tracking:** unchanged. Stage 1 for synthetic data only, stage 0 for real data; no model has run anywhere (AI1 test substitute «regelbasiert, keine KI»). Missing for any model run: AI1-F1, AI1 step (b) with the founder's Render values, `lca` processor review; for real data: D-35 later stage (owner). Engine 1 stays fixed rules (HD-3a-F1 and the HD-3a-F3 draft included); Engine 2 and Engine 3 are not built. No AI lock relaxed (AUT-115), no provider chosen, no data moved (D-35 rule A).

**FE-079:** my sign-off on #1279 (2026-11-14) stands; no Blueprint change in my field (Blueprint 3.2.106 changed the block order only, per the PO journal); not repeated.

---

## 2026-11-27 20:18 CET · aia review 101: founder FE-137 (decision SLA, prepared queue, BK-d and BK-g formally deferred), HD-3s-F2-F1 merged (`2ca16e9c`, not accepted), HD-3s-F2-F1-F1 placed, and the two contract-ready briefs HD-3a-F1 (new) and HD-3a-F3 (approved) read for automation: the monthly target is still re-entered per person every calendar month and the month change falls back to R-h without a visible line (AUT-239, medium, carries AUT-228); a warning on every deviation while the threshold is empty fires on almost every entry (AUT-240, medium); HD-3a-F1 should add no fourth reading of R-h (AUT-241, medium); a one-step «Plan neu vorschlagen» after the new refusal (AUT-242, low); AUT-237 closed (adopted as STG-P10); no `high` finding

**Read:** `recovery/main` at `bfa275ae` (PO cycle 19:39). *Active now* (Block HEIM-DP; HD-3s-F2-F1 merged `2ca16e9c`, acceptance OPEN; next HD-3a-F1, then HD-3a-F3, then HD-3s-F2-F1-F1). `FOUNDER_DECISIONS.md` FE-137 (founder on #1828, 13:20 UTC) and v90. `BK_ROADMAP.md` §00. `briefs/HD-3a-F1.md` (new, approved 15:39), `briefs/HD-3a-F3.md` (approved 15:39). Issue #1745. Journals `2026-11-27-1539-po.md`, `-1839-po.md`, `-1939-po.md`, `-1915-eng.md`, `-1843-uxa.md`, `-1844-cra.md`. Code read: `supabase/schema/functions/public.institution_apply_draft.sql`, `private.institution_rule_breaches.sql` (callers: `institution_assign_staff`, `institution_plan`), `src/features/home-plan/draft.ts` (file list only for R-h). I ran no test. CI states are as read by the PO (19:39 journal), not re-read by me.

**What the code does (labelled):**
- IMPLEMENTED on `recovery/main`: HD-3s-F2-F1 (`private.member_take_window`, refusals on the hand path, BEFORE trigger for every other writer). Merged, not accepted (acceptance window: `staging-smoke` 1–9, `ci-repeat` 10/10, Render commit; OPEN).
- IMPLEMENTED: R-h (weekly minutes ≤ Pensum × Wochensoll) is read in two places today: the planner in `draft.ts` (application side) and `private.institution_rule_breaches` (database, skips R-h when a value is NULL; used by `institution_assign_staff` and `institution_plan`). `public.institution_apply_draft` calls neither for R-h; it checks rest, days in a row, shift model, absence and double booking itself (#1745).
- PLANNED: HD-3a-F1 (fail closed on «übernehmen», row lock on planning inputs), HD-3a-F3 (monthly target per person and calendar month, PO safe defaults), HD-3s-F2-F1-F1 (CGR-291 + AUT-235 + UXR-302), STG-P10. BK-d and BK-g formally deferred to «BK-Abschluss» after HD-3d (FE-137 (4)); AI1-F1 placed before the first package with a model.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-239 | Planning → contract capacity (home lead enters the monthly target per person; HD-3a-F3) | PLANNED (`briefs/HD-3a-F3.md`, approved): «je Person und Kalendermonat ein Monatssoll eintragen, ändern, löschen». AUT-228 (validity instead of re-entry) is neither adopted nor answered in the brief. Effect: a ward of 30 staff types 30 values before each month (estimate, not measured); and on the 1st of a month every person without a new entry silently falls back to R-h (PO default «ohne Monatssoll gilt R-h unverändert»), so the planner switches rule without the lead seeing it | **Rule, two parts, inside the founder's wording «je Person und Planungsperiode»:** (1) one action «Monatssoll aus Vormonat übernehmen» per home (or per person) that writes an explicit, audited entry for the new period, each row showing its source («übernommen aus November, am … durch …»); the lead changes only the rows that differ. Alternative: validity per AUT-228. `po` picks; founder question only if `po` reads either as a change of FE-135. (2) Where a person has no monthly target for the period, the person row and the plan show one line «kein Monatssoll für <Monat>: Wochengrenze gilt» (no silent rule switch; founder requirement 2) | L | Stage 0; gates `po` (contract), `uxa` (form), `lca` (contract hours, before real data) | Team level, seed: monthly-target entries typed per home per period (target: only changed values); persons planned under the R-h fallback without the visible line (target 0) | medium | — |
| AUT-240 | Planning → monthly target warning (home lead; HD-3a-F3 founder requirement 2) | PLANNED: PO default «Abweichungsschwelle leer → Warnung bei jeder Abweichung» against Pensum × Wochensoll × days ÷ 7. That comparison value is rarely a round number (e.g. 31 ÷ 7 ≈ 4.43 weeks), so almost every typed value deviates by some minutes and warns (estimate from the arithmetic, not measured). The brief does not say where and how often the warning shows (entry only, every plan view, every «übernehmen»). A warning that shows on nearly every row stops being read, which weakens the founder's «nie still» intent | **Form only; the threshold stays a founder or home value (no number from me, UNKNOWN):** (1) the warning shows when the value is entered or changed, with comparison value and difference in hours, and then as a quiet marker on that person's row, not again at every planner run or «übernehmen» (same reasoning as AUT-225); (2) with the threshold empty, the screen says once per home «Abweichungsschwelle nicht gesetzt: jede Abweichung wird gemeldet» so the lead knows why everything warns, with the place to set it. No acknowledgement click (it would add a step without care benefit) | L | Stage 0; gates `uxa` (form), `po` (contract), founder (threshold) | Team level, seed: share of monthly-target entries that raise the warning (if near 100 %, the warning carries no information); warnings shown per lead per month | medium | — |
| AUT-241 | Planning → «übernehmen» (HD-3a-F1, R-6-1); principle of PO challenge E (19:39) | IMPLEMENTED: two readings of R-h (`draft.ts`, `private.institution_rule_breaches`), and `institution_apply_draft` reads none. If HD-3a-F1 writes its own Pensum/Wochensoll check inside `institution_apply_draft`, the same rule has three readings, and a later change (HD-3a-F3 monthly target replaces R-h) must be made in three places; each drift becomes a refusal after a proposal, the moment PO challenge E wants to make impossible | **Rule (HOW is `eng`'s; proposal, no merge condition, FE-089 (3)):** `institution_apply_draft` reads R-h through `private.institution_rule_breaches` (the one database reading), with the NULL case fail closed for «übernehmen». Whether `institution_assign_staff` (manual assignment) also turns fail closed on a missing Pensum is a behaviour change: `po` with `cra`, not decided here. Add one parity pgTAP/e2e: a fresh proposal on the unchanged seed is taken over with 0 refusals. HD-3a-F3 then changes R-h in one database function plus `draft.ts` | L | Stage 0; gates `eng` (design), `po` (assign_staff behaviour), `cra` | Team level, seed: refusals after a fresh proposal on unchanged inputs (target 0, the HD-3b-0 measure of challenge E); number of places that read R-h (target: one database function and the planner) | medium | — |
| AUT-242 | Planning → after the new HD-3a-F1 refusal (home lead on `/heim`) | PLANNED (R-7-2): the refusal names the person or the missing Wochensoll and the next action «Pensum bzw. Wochensoll eintragen». After that entry the draft is stale (computed on old values) and must be proposed again; without a direct path the lead navigates to the planning inputs, back to the week and starts the proposal by hand | **Simplify:** the refusal line links to the field and, after it is saved, offers «Plan neu vorschlagen» in the same place (one action). Rare case (value cleared between proposal and take-over), so low | L | Stage 0; gate `uxa` | Team level, seed: steps from refusal to a taken-over plan (e2e count) | low | — |

**Closed or changed findings:**
- **AUT-237** closed: adopted by the PO as STG-P10 (FE-137 (1), 15:39; founder option (a) recommended, no secret). The precondition check I proposed belongs to STG-P10's contract.
- **AUT-235** placed: HD-3s-F2-F1-F1 (PO 19:39, with CGR-291, UXR-302). Stays open until built.
- **AUT-231 (1)** and **AUT-233:** IMPLEMENTED on `recovery/main` with #1825 (`2ca16e9c`); close with the HD-3s-F2-F1 acceptance record.
- **AUT-228** carried into AUT-239 (same issue, now on the approved brief).
- AUT-236, AUT-238 unchanged (follow-up proposals; AUT-236 matches the PO principle «a proposal shows only what can be saved»). AUT-234: rerun lines since `4130c011` not re-read this run. AUT-227, AUT-229, AUT-230, AUT-232 unchanged. AUT-188 (#1679) still open.

**Challenge duty:**
- FE-137 (decision SLA, prepared queue, no review without a signal, one source of current state): removes waiting and repeated review work without touching a safety gate. Supported, no challenge.
- HD-3a-F1: no new step, field or role for care staff; replaces silent saving with a named refusal. No challenge; AUT-241 and AUT-242 are form proposals.
- HD-3a-F3: the explicit monthly target is a founder decision (FE-135); only its form is challenged (AUT-239 entry burden, AUT-240 warning frequency). No `high`: the brief shows a care-relevant benefit (no silent plan beyond contract hours) and the lean alternatives keep it.
- PO process note 19:39 (docs merges cancelled intermediate `staging-smoke` runs): agree with the PO's own proposal; no finding.

**AI readiness of delivered items:** nothing that proposes, drafts or ranks with a model was delivered. HD-3s-F2-F1 is a fixed rule. HD-3a-F1 and HD-3a-F3 are fixed rules and arithmetic («Keine KI»), labelled correctly.

**Stage tracking:** unchanged. Stage 1 for synthetic data only, stage 0 for real data; no model has run anywhere (AI1 test substitute «regelbasiert, keine KI»). New: AI1-F1 is placed before the first package that needs a connected model, and BK-d (needs a model) is formally deferred to «BK-Abschluss» (estimate KW 2–3 2027, low certainty, PO). Missing for any model run: AI1-F1, AI1 step (b) with the founder's Render values, `lca` processor review; for real data: D-35 later stage (owner). Engine 1 stays fixed rules; Engine 2 and Engine 3 are not built. No AI lock relaxed (AUT-115), no provider chosen, no data moved (D-35 rule A).

**Bottleneck map:** not due (v5; next refresh 2026-12-01). Notes for v6: *Planning (nursing home)*: monthly-target entry and fallback visibility (AUT-239, AUT-240); one reading of R-h for proposer and take-over (AUT-241).

---

## 2026-11-27 14:18 CET · aia review 100: STG-SMOKE-3 accepted as test guard; draft #1825 (HD-3s-F2-F1, head `c790a43b`) and its five `eng` reviews read for automation: the day-plan proposer still proposes a person into her take pause that the confirm then refuses (AUT-235, medium); every non-hand writer shows a generic text for the backstop raise, and a PLAN2 series fails whole (AUT-236, medium, carries AUT-231 (2)); staging path 10 option (a) supported with a named precondition check (AUT-237, low); a free-person hint after the rejection as a later stage-0 rule (AUT-238, low); AUT-231 (1) and AUT-233 reflected on the branch; AUT-234 measure started; no `high` finding

**Read:** `recovery/main` at `2ac2cc34` (PO cycle 09:39). *Active now* (Block HEIM-DP; STG-SMOKE-3 (b) accepted as test guard on `4130c011`; next HD-3s-F2-F1, #1825). `FOUNDER_DECISIONS.md` unchanged since 04:43 (no new founder decision). Blueprint 3.2.100 change line, `ROADMAP.md` lines 27.11. 08:39/09:39, `briefs/STG-SMOKE-3.md` (PO deviation and acceptance tables), `briefs/HD-3s-F2-F1.md`. Journals `2026-11-27-0839-po.md`, `-0939-po.md`. Draft PR #1825 (body, six comments 7214447128 to 7219245103, file list) and ADR-230 on branch `fix/hd3s-f2-f1`. Open docs PRs #1827, #1828 (titles only). I ran no test; CI states below are as reported by `eng` on #1825 (six check runs `success` on `c790a43b`), not re-read from job logs by me.

**What the code does (labelled):**
- IMPLEMENTED on `recovery/main`: STG-SMOKE-3 (b) (`4130c011`): one automatic rerun of the failed paths only on a proven Render switch; first run green on the first pass (`staging-smoke` 45960192885, no switch, rerun `skipped`).
- IMPLEMENTED on the draft branch #1825 only (not merged, no gate yet): `private.member_take_window` as the one reading of «busy in a live take window» (pause included); `member_visit_overlap`, `member_slot_overlap`, `plan3_confirm_overlaps` read it; `plan_visit`, `take_open_visit`, `reschedule_visit` reject before any write with the take named; BEFORE trigger `care_visits_take_window` raises P0001 `member_take_window` for every other writer (ADR-230 (4), option (i) = AUT-231 (1)). Home named only inside the take's team (= AUT-233).
- Read from the branch (ADR-230 *Known limits*; `eng` 14:12 finding (f)): `private.plan3_lines` (0110/0121, untouched by 0185) builds the busy set from visits only, so the day plan **proposes** a person into her take pause; the confirm then refuses with `overlap`. A `generate_case_plan` series fails as a whole on one conflicting slot; day plan, cover and absence cover show their generic failure text for the backstop raise, not the take facts. Non-day-plan AIG1 apply: raw P0001 (UNKNOWN until the pgTAP assertion `eng` (b) exists).
- OPEN (`po`): staging path 10 needs one synthetic case in Testteam Basel on `navora-staging` (count 0, `eng` 11:10 read-only); options (a) founder creates it once in the app, (b) new secret and a writing smoke step, (c) data migration.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-235 | Planning (team lead reviews the AI1 day-plan proposal; AI1 is the rule-based test substitute) | PLANNED/branch: proposer `plan3_lines` reads visits only, confirmer reads `member_take_window` (ADR-230 (2); `eng` (f)). Each such line is shown, read and confirmed by the lead and then refused (`overlap`) without the take facts: wasted confirmation work, and the refusal is counted as if the lead or the proposal were wrong | **Rule:** every proposer reads the same busy truth as its confirmer (one function, `member_take_window` in `bus[i]`), so a line the confirm must refuse is never proposed. Supports `eng`'s follow-up recommendation (not growing the stable head of #1825); until then ADR-230 *Known limits* names this path correctly. For AI readiness: a proposer that knows less than its confirmer inflates the correction rate (§8) and teaches the lead to distrust proposals; this control must hold before any model sits behind AI1 | L | Stage 0 (fixed rule); gate `po` (scope), no clinical value | Share of day-plan lines refused at confirm with `overlap`, per team and week, on the synthetic seed; target 0 for take-caused refusals | medium | — (report) |
| AUT-236 | Planning (automatic PLAN2 series; cover; absence cover; AIG1 apply outside the day plan) | PLANNED/branch: the backstop fails closed for every writer (good, AUT-231 (1)); but the lead sees a generic failure or a raw P0001, and a whole series fails on one slot (ADR-230 *Known limits*). She must find the conflicting day herself: search work, no direct-care gain | **Rule, two steps:** (1) map P0001 `member_take_window` in every caller to the existing `take-window.ts` wording (date, blocks, home only in the own team), so every refusal names the take; (2) AUT-231 (2) unchanged: the series writes the other slots and leaves the conflicting one without a person with the reason. Both as one follow-up item after #1825, not in it | L | Stage 0; gates `po`, `cra` (step (2) leaves a slot unassigned), `uxa` (text) | Count of backstop raises per team and week from `command.failed`; target: each raise shown with take facts; series failures after step (2): 0 | medium | — (report) |
| AUT-237 | Quality → staging evidence (path 10 for HD-3s-F2-F1; `po`, founder, `eng`) | OPEN: no case in Testteam Basel (`eng` 11:10). Option (a) is one manual founder step once; (b) adds a secret and a writing step to every smoke run; (c) a data migration needs its own decision | **Support (a)** as the leanest at equal safety (one step once, nothing recurring, smoke stays read-only). Add a precondition check at the start of path 10 that fails with a named line («precondition missing: synthetic case in Testteam Basel») so a staging reset costs no investigation; record the case's synthetic name in the brief or seed comment | L | Stage 0; gate `po` (founder action) | Red smoke runs caused by a missing precondition that needed an investigation: 0 | low | — (report) |
| AUT-238 | Planning (team lead after the «Nicht gespeichert … Übernahme» refusal) | PLANNED/branch: after the refusal she chooses another person or time by trying; each try is a full save attempt | **Rule (later, not in #1825):** with the refusal, list the team members free in that window by the same busy reading (yes/no only, no take facts of other teams, CGR-137); the lead still chooses. Fits the HD-3b planning work, not a condition of any package | L | Stage 0; gates `po`, `uxa` | Save attempts per successful hand plan after a take-window refusal, per team and week | low | — (report) |

**Closed or changed findings:**
- **AUT-231** split: (1) «every writer behind the check» is reflected on #1825 (ADR-230 (4)); closes when #1825 is merged and accepted. (2) carried into AUT-236.
- **AUT-233** reflected on #1825 (home only inside the take's team; ADR-230 (3)); the refusal measure is AUT-238's input. Closes with the merge.
- **AUT-234:** measure started. Rerun lines since `4130c011`: 0 (two `staging-smoke` runs, both green on the first pass, per PO 09:39). The guard's value shows only on the first run with a Render switch mid-run; the build filter (founder option (a)) stays the elimination at the source.
- AUT-232 unchanged (value UNKNOWN; aggregation floor `lca`). AUT-227 to AUT-230 unchanged. AUT-223 to AUT-226 unchanged. AUT-188 (#1679) still open.

**Challenge duty:**
- HD-3s-F2-F1 (#1825): no added step, role, field or approval for care staff; the rejection replaces a silent release and its re-offer. No challenge.
- ADR-230 behaviour change (move into a slot where the person is absent and in a take window: rejected instead of released to «offen»): from the automation side the rejection is leaner (no re-offer, no new open slot); whether the absence must win is clinical and stays with `cra` (question on #1825). Not mine to decide.
- `eng` finding (e) (a thrown server action leaves the form stuck): a correctness and UX point for `eng`/`uxa`; it would add re-entry work after a network loss on a phone. Supported, no own finding.
- STG-SMOKE-3 acceptance: removes a manual restart and explanation; no challenge.

**AI readiness of delivered items:** nothing that proposes, drafts or ranks with a model was delivered. STG-SMOKE-3 is a fixed CI decision table; #1825 is a fixed rule. The AI1 day plan is a proposer; AUT-235 is the control gap it shows (proposer weaker than confirmer).

**Stage tracking:** unchanged. Stage 1 for synthetic data only, stage 0 for real data; no model has run anywhere (AI1 test substitute «regelbasiert, keine KI»). Engine 1 stays fixed rules; Engine 2 and Engine 3 are not built. No AI lock relaxed (AUT-115), no provider chosen, no data moved (D-35 rule A).

**Bottleneck map:** not due (v5; next refresh 2026-12-01). Notes for v6: *Planning*: proposer/confirmer consistency (AUT-235) and named refusals for every writer (AUT-236).

---

## 2026-11-27 08:20 CET · aia review 99: HD-3s-F2 accepted (simulation), new contracts STG-SMOKE-3 and HD-3s-F2-F1, `eng`'s HD-3s-F2-F1 technical contract (#1808 7212255062, open PO questions) and PO challenge E read for automation: the automatic writers (PLAN2 series, AI1 day-plan apply) must treat a live take window as busy before they write, not reach the trigger (AUT-231, medium); the offer-to-take time is already derivable from recorded timestamps, defined at team level (AUT-232, medium); refusal count as the F1 measure (AUT-233, low); rerun lines as the STG-SMOKE-3 measure, elimination by the build filter first (AUT-234, low); AUT-222 closed with the count; no `high` finding

**Read:** `recovery/main` at `de0d10f5` (PO cycle 06:39). *Active now* (Block HEIM-DP; HD-3s-F2 accepted for the simulation on `1aeb5459`; next STG-SMOKE-3 (b), then HD-3s-F2-F1). `FOUNDER_DECISIONS.md` (only FE-091 note (ab), 04:43; no new founder decision, nothing in my field). Blueprint 3.2.96 to 3.2.99 change lines. `briefs/STG-SMOKE-3.md`, `briefs/HD-3s-F2-F1.md` (both approved 06:39), `ABNAHMEAKTE.md` §2 HD-3s-F2. Journals `2026-11-27-0339-po.md` to `2026-11-27-0639-po.md`, `-0350-eng.md` to `-0610-eng.md`, `-0441-uxa.md`, `-0442-lca.md`, `-0445-cra.md`; open PRs #1821 (STG-SMOKE-3, branch `fix/stg-smoke-3`, diff stat only) and #1822 (journal `2026-11-27-0813-eng.md`). Code read: `public.order_offers` (0130), `public.order_takes` (0135), `public.institution_gap_orders.sent_at` (0162), `private.generate_case_plan` (last definition 0030), migration 0118 header. I ran no test.

**What the code does (labelled):**
- IMPLEMENTED on `recovery/main`: `private.generate_case_plan` (automatic PLAN2 series) writes `responsible_user_id` for the primary nurse by rule; its last definition (0030) holds no member-overlap or take check, and migration 0118 states it is not covered by the PLAN3-16 overlap check («Not in this migration: … the automatic PLAN2 series»). `private.aig1_apply` (AI1 day-plan apply; AI1 is the rule-based test substitute, no model) uses `private.plan3_confirm_overlaps` → `member_visit_overlap`, which compares visits only, so it does not see a split take's pause (CGR-289 class).
- IMPLEMENTED: `order_offers.created_at` (offer to a team), `order_takes.taken_at`, `released_at`, `round`, and `institution_gap_orders.sent_at` are recorded. So the time from «senden» to «übernehmen» can be computed from existing rows; no new event is needed. Note: `order_offers` is `unique (order_id, team_id)`, so a re-offer after a release does not get a new offer time; a second round needs the release time as its start.
- PLANNED: HD-3s-F2-F1 (backstop in trigger and overlap function, refusal on the hand path). OPEN (`eng` 08:13, to `po`): whether the backstop applies to all writers (`generate_case_plan`, `accept_cover`, `covered_by`, `aig1_apply`); whether a started take counts; whether the refusal names the home outside the take's team. UNKNOWN (`eng`): whether `generate_case_plan` plans into live take windows on the seed.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-231 | Planning (automatic PLAN2 series and AI1 day-plan apply; no person looks before the write) → Matching (live take of a home order) | IMPLEMENTED: `generate_case_plan` writes the primary nurse without any overlap check (0030; 0118 header); `aig1_apply` sees visits only. If the care-visit trigger behaves for every writer as CGR-289 describes for the hand path, a series regeneration or an applied day plan can release a live take with no human having seen a conflict: the same silent loss of a covered day, but without the team lead who could have chosen differently. Whether it happens on the seed: UNKNOWN (`eng` 08:13). Effort when it happens: the team and the home find out after the fact, re-offer and re-take (estimate, not measured: 10–30 min per released take across home and team) | **Rule (answer to `eng`'s question 2, for `po`):** (1) the backstop applies to every writer, never only the hand path (fail closed). (2) Automatic writers must not *reach* the backstop: they read the same take-window check before they write and, on a conflict, leave that slot without a responsible person (open, visible to the team as a gap with the reason «Person in Übernahme Datum/Zeit»), never refuse the whole series and never release the take. (3) Answer to question 3 from the automation side: a started take counts too (that is where the false P1 for block 1 arises, CGR-289). (4) pgTAP proposal: a series regeneration over a live split take window leaves the take live, the slot open with the reason, no `take_member_dropped`. `cra` decides whether an unassigned slot is the clinically right form | L | Stage 0 (fixed rule; AI1 stays «regelbasiert, keine KI»); gates `po` (scope of F1 or a named F1 follow-up), `cra` (slot form), `uxa` (gap text) | Team level, seed: takes released by an automatic writer per week (target 0); open slots left by the series because of a take window per week | medium | — (comment on #1808 contract thread) |
| AUT-232 | Matching → Team decision (home sends an order; teams take it), answer to PO challenge E (AUT-230 metric) | IMPLEMENTED: timestamps exist (`institution_gap_orders.sent_at`, `order_offers.created_at`, `order_takes.taken_at`, `released_at`, `round`). Nothing computes the interval today, so the honest value is UNKNOWN; but no new event or field is needed to measure it | **Monitor (measure definition for Blueprint §10, with AN3; no value set):** per home and per week on the seed: (a) median and 90th percentile of «senden → first live take» for round 1; (b) for later rounds, «release → next live take»; (c) share of orders with a live take before `order_latest_cover_at`; (d) share never taken. Aggregated by home and team only; never by member (`member_id`, `taken_by` stay out of the measure and any view of it), consistent with FE-136 (13) and my hard rule. Minimum group size before a value is shown: UNKNOWN, `lca` names it before real data. Run it before and after the FE-136 (11) notification slice (AUT-230) so the notification's effect is shown, not assumed | L | Stage 0; gates `po` (Blueprint §10 line), `lca` (aggregation floor before real data), `csa` (fit to AN3) | The measure itself; before/after the notification slice | medium | — |
| AUT-233 | Planning (team lead plans a case visit by hand) → HD-3s-F2-F1 | PLANNED (`briefs/HD-3s-F2-F1.md`): refusal with a reason naming the take; the lead then chooses another person or time. The brief removes the silent release and the re-offer after it; it adds no step, role or approval. On `eng`'s question 1 (name the home outside the take's team): for the lead's next action the take window («belegt 07:00–11:30 / 16:00–20:00, Übernahme») is enough; the home's name adds nothing to her choice | **Rule (support) + monitor:** keep the brief; the reason shows the person's take window, the home name only inside the take's own team (privacy and the decision are both served; `lca`/`cra` decide CGR-137). Measure the refusals so a pre-save busy view is built only if refusals are frequent (eliminate the retry, not guess it) | L | Stage 0; gates `cra`, `uxa` (as in the brief), `lca` (home name) | Team level, seed: hand-path refusals for a take window per team and week; repeated refusal attempts for the same slot | low | — |
| AUT-234 | Quality → acceptance (PO, `eng`, founder report) for STG-SMOKE-3 (#1821) | PLANNED/in review (#1821, ready 07:57 on `17794fbe`): one automatic rerun of failed paths only on a proven deploy change; replaces a manual restart and explanation (3 of 3 reds since 26.11., `eng` 7208819340). Good deterministic rule; no challenge. The cause (a docs-only merge redeploys Render during the run) is removed only by the founder's build filter (option (a)) | **Eliminate first, rule second:** keep (b) as the guard; make the rerun line countable (it already has a fixed text) and report it weekly; if it is not 0, that number is the evidence for the founder's option (a) in the next founder report. No change to #1821 | L | Stage 0; gate `po` (founder report line) | Count of «green after one rerun» lines per week on `staging-smoke` (target 0 once (a) is set) | low | — |

**Closed or changed findings:**
- **AUT-222 closed with evidence:** the count is named: seed and example loader hold 0 split shift types (PO 06:39, challenge E, from the F2 ready report). Answer to the PO's hypothesis (`aia`, `csa` asked): supported. Proposal for the HD-3b-0 seed work (not a condition of any open package): the simulated ward carries at least one split shift type and at least one split gap per synthetic week, so the founder demo, AUT-227 (reports per split day) and AUT-229 (benchmark step 4, split shifts per person as team dispersion) are measured on the real mix; a seed check asserts the count ≥ 1. The numbers of split types and gaps per week are not clinical values but should mirror the ward the founder described; `csa`/`po` set them, UNKNOWN to me.
- **AUT-230** carried into AUT-232 (measure); the notification proposal itself stays open for the FE-136 (11) slice.
- AUT-227, AUT-228, AUT-229 unchanged (PROPOSED, decided in their briefs; PO 03:39 and 05:39). AUT-223 to AUT-226 unchanged. AUT-188 (#1679) still open.

**Challenge duty:**
- STG-SMOKE-3: removes a manual step; adds none for care staff. No challenge.
- HD-3s-F2-F1: a refusal with a named reason instead of a silent release; no new step, role, field or approval. No challenge. The gap is the automatic writers (AUT-231), a safety-and-automation point, not a challenge.
- HD-3s-F2 acceptance: the «Ruhezeit ab Block 2» criterion is recorded «met with limit»; no rest-time rule on the order path (value UNKNOWN, `lca`/Clinical Owner). Not mine to set; noted.

**AI readiness of delivered items:** nothing that proposes, drafts or ranks with a model was delivered. HD-3s-F2 (accepted), STG-SMOKE-3 and HD-3s-F2-F1 are fixed rules. `aig1_apply` writes proposals from AI1, which stays the rule-based test substitute; AUT-231 applies to it as to any writer, so a future model behind AI1 would inherit the take-window check.

**Stage tracking:** unchanged. Stage 1 for synthetic data only, stage 0 for real data; no model has run anywhere (AI1 test substitute «regelbasiert, keine KI»). Engine 1 stays fixed rules; Engine 2 and Engine 3 are not built. No AI lock relaxed (AUT-115), no provider chosen, no data moved (D-35 rule A).

**Bottleneck map:** not due (v5; next refresh 2026-12-01). Notes for v6: *Matching → Team decision*: offer-to-take measure now defined (AUT-232), value still UNKNOWN; *Planning*: automatic writers and take windows (AUT-231).

---

## 2026-11-27 02:19 CET · aia review 98: HD-3s merged (not accepted), founder FE-133 to FE-136, new contracts HD-3s-F2 (approved) and HD-3a-F3 (draft), FE-136 integration section in `_TEMPLATE.md`, and draft #1808 (HD-3s-F2, head `0866c705`) read for automation: two reports, signatures and invoice drafts per split working day (AUT-227, medium); monthly target entered once with a validity, not re-entered every period (AUT-228, medium); HD-3b-0 benchmark measures at team level without named persons (AUT-229, medium); the order offer as the first notification candidate (AUT-230, low); no `high` finding

**Read:** `recovery/main` at `4925f65a` (PO cycle 23:39). *Active now* (Block HEIM-DP; HD-3s merged `7e48a7a4`, not accepted: `ci-repeat` 45903674667 10/10 but outside the acceptance window, rerun from 02:20; next package HD-3s-F2). `FOUNDER_DECISIONS.md` v88 (FE-133, FE-134, FE-135, FE-136). Blueprint change lines 3.2.93 to 3.2.95. `briefs/HD-3s-F2.md` (approved 22:39, integration section 23:39), `briefs/HD-3a-F3.md` (draft), `briefs/HD.md` §5d and §5e, `briefs/_TEMPLATE.md` (new section «Integration (FE-136)»), `briefs/HD-3s.md` (PO addendum). Journals `2026-11-26-2139-po.md`, `2026-11-26-2239-po.md`, `2026-11-26-2339-po.md`, `2026-11-26-2210-eng.md`, `2026-11-26-2310-eng.md`. Draft PR #1808 (`feature/hd3s-f2`, head `0866c705`): body, ADR-229 (PROPOSED) in `docs/engineering/DECISIONS.md`, `private.take_invoice_build.sql`, journal `2026-11-27-0050-eng.md` on the branch. `public.visit_reports` (migration 0016) and `public.sign_report`. I ran no test.

**What the code does (labelled):**
- IMPLEMENTED on `recovery/main`: a visit report belongs to one visit (`visit_reports.visit_id`, `unique (visit_id, version)`); it is signed (`sign_report`) and, where `countersign_required`, countersigned before it is `final`; the BK-f invoice draft is built from a `final` report (`private.take_invoice_build`). One take writes one visit (`care_visits_one_per_take`).
- IMPLEMENTED on the draft branch #1808 only (not merged, not reviewed by a gate): one order keeps one window and carries its pause; a take of a two-block order writes **two visits** (`care_visits.take_block` 1 and 2); the invoice draft is built **per visit** (270 and 240 min in the test, never 780). ADR-229 «Open»: «the order flow writes no notification today except the SIG1 signals named in `derived_exceptions_of` (to be confirmed in the ready report)».
- So, read from the code, each split working day covered by an external order produces two visit reports, two signatures (and two countersignatures where required) and two invoice drafts. Whether `countersign_required` is set on take visits: UNKNOWN to me (`eng` names it).
- PLANNED: HD-3a-F3 (monthly target, draft contract), HD-3b-0 (benchmark, no contract yet), FE-136 later slices (plan status, notifications, staff view, swap, short-notice absence, variants, aggregated metrics).

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-227 | Visit → Documentation → Billing preparation (external nurse on `/field`; countersigner where required; team reviewing invoice drafts) for a split shift covered by an external order | PLANNED (draft #1808, ADR-229 (3), (4); brief scope 6 «je Einsatz unverändert»): two visits per take, so two reports, two signatures, two invoice drafts per working day; plus two countersignatures if the take visit requires one (UNKNOWN). Compared with one-block orders: double the sign and review steps for one day, one place, one person. Benefit named in ADR-229: time check per block, and one unsigned block does not hold the other. Not named: a patient-care benefit of two signed records over one. A plausible care reason exists (block 1 documented before the nurse leaves for the pause), but that is reached by a saved draft as well. Size on the seed: UNKNOWN (AUT-222 count still open). Estimate, not measured: about 1–3 min per extra report and signature, per split day covered | **Simplify (form, later):** not a merge condition for F2 (fixed residual list, FE-089 (3)); the per-visit build is the safe minimal change for now. Proposal for a named follow-up: one report per take with two time segments (check-in and check-out per block kept, time check per segment), saved as a draft at the end of block 1 and signed once at the end of block 2; one invoice draft with two time lines. Whether one signed record may span two blocks is a clinical documentation question: UNKNOWN, `cra` answers; whether one invoice draft with two lines fits BK-f is `lca`. Ask `eng` in the F2 ready report: is `countersign_required` set on take visits, and how many reports and signatures does one split take produce on the seed | L | Stage 0 (no model); gates `cra` (record form), `lca` (invoice form), `po` (follow-up) | Team level, seed: signatures and countersignatures per covered split working day (today by construction 2, target 1); minutes from block-2 check-out to `final` report | medium | — (comment on #1808) |
| AUT-228 | Planning → contract capacity (home lead entering the monthly target per person; HD-3a-F3) | PLANNED (`briefs/HD-3a-F3.md` draft; FE-135 «entered by the home for each person and planning period»). The open points in the draft include «what if no monthly target is entered» with the proposal fail closed (row or whole draft refused). If a value has to be typed anew for every person in every period, a ward of 30 staff means 30 entries before each month's plan can be accepted (estimate), and on the first day of a period every plan stalls until all are typed: an entry burden plus a coverage risk at the period change | **Rule (form only; the founder's choice of an explicit value stays):** the home enters a monthly target once per person with a validity («gültig ab Periode X, bis geändert»); each period shows the value and where it comes from («eingetragen am …, gültig seit …»), audited, explicit, never computed from the weekly target. Re-entry only when it changes. Fail closed only where a person has no entered value at all (new staff), not at every period change. The «deutlich abweichend» warning (FE-135 (2)) runs once when the value is entered or changed, not at every «übernehmen» (same reasoning as AUT-225). Whether a validity is a reading of «for each person and planning period» or needs a founder question: `po` decides (FE-124 question if needed). Threshold for «deutlich»: not set by me (UNKNOWN; founder or home value) | L | Stage 0; gates `po` (contract), `lca` (contract hours), `uxa` (form) | Team level, seed: monthly-target entries per home per period; plan acceptances refused for a missing target in the first three days of a period (target 0 outside new staff) | medium | — |
| AUT-229 | Planning → future solver choice (HD-3b-0 benchmark, FE-134; `aia` named in FE-134 «Zuständig») | PLANNED (`briefs/HD.md` §5d; no contract yet, released by `po` after HD-3a-F1). FE-134 asks for proof of: 0 hard-rule violations, measurable improvement in the five-step order, bounded runtime, deterministic and explainable results, no direct database writes. Not yet defined: how «fair distribution» (step 4) and «closeness to the monthly target» (step 3) are measured without becoming per-person scoring (FE-136 (13); my hard rule: no per-person performance view) | **Measure design for the PO's contract (proposal, no value invented):** (1) compare candidates lexicographically in the founder's order: step 1 HF-critical gaps, then step 2 coverage, then 3, 4, 5; a step counts only if all earlier steps are equal or better. (2) Step 3 as team aggregate: sum of absolute deviations from the entered target across the synthetic team. (3) Step 4 as team dispersion: spread (max − min) and standard deviation of night, weekend and split shifts per person across the synthetic team, reported as numbers only, no names and no per-person list in the report or a dashboard. (4) Determinism: the same input run twice in CI gives byte-equal assignments. (5) Explainability: every assignment and every gap carries a reason code from the existing rule set (`verifyDraft`, database re-check), no free text. (6) Data: the fixed 60-person CI test home plus one synthetic ward with split shifts. The «measurable improvement» margin and the runtime bound: UNKNOWN, `po` with the founder | L | Stage 0 (a solver is a fixed rule, not a model; D-35 unaffected); gates `po` (contract), `cra` (what counts as an HF-critical gap), `csa` (fit) | The benchmark itself, team level only: violations (must be 0), the five step values per candidate, runtime p95, determinism check pass | medium | — |
| AUT-230 | Matching → Team decision (external order offered to teams; members open `/team`) | PLANNED/UNKNOWN: ADR-229 states that the order flow writes no notification today except SIG1 signals (to be confirmed in the F2 ready report). `public.push_subscriptions` exists (IMPLEMENTED; removed on access end in `end_member_access`). Without a notification, an offer waits until a member opens `/team`; for a gap on the same or next day that delay is time without cover | **Monitor, then notify (later, FE-136 (11)):** when the F2 ready report confirms «no notification», make «new order offer for your team» the first candidate of the FE-136 notification slice: one push per eligible team (no names, no client or resident data in the push text, D-35 rule A untouched), not per member ranking. No change to F2 | L | Stage 0; gates `lca` (push content, processor), `uxa`, `po` (slice order) | Team level, seed: median time from «senden» to «übernehmen»; share of offers taken before the order start | low | — |

**Closed or changed findings:**
- **AUT-222** still open: the PO put the seed count into the F2 contract («Messung im Bereitbericht»); `eng` 22:10 still UNKNOWN. Not closed until the count is named.
- **AUT-225** partly reflected: `cra` CGR-287 widens HD-3s-F4 with one mark per split type «enthält Nachtarbeit ja/nein» (PO 21:39), which is the type-level placement AUT-225 asked for. The R-j and 5½ h placement stay open for the F1 and F5 briefs (`HD-3s.md` addendum). Not closed.
- **AUT-226** narrowed: for external orders the PO decided «Pause besetzt» (F2 decision (a)), so no confirmation arises there. The proposal stays for own staff in HD-3s-F3. Not closed.
- AUT-223, AUT-224 unchanged. AUT-217 to AUT-221 unchanged. AUT-212 to AUT-216 unchanged. AUT-188 (#1679) still open.

**Challenge duty:**
- FE-136 integration section (`_TEMPLATE.md`): six statements per planning contract, written by `po` before the build. It adds no step for care staff or the home and protects against isolated screens that would later cost the home double entry. No challenge.
- HD-3s-F2: two check-ins and two check-outs per split day reflect real presence and the rest from block 2 (CGR-288); no challenge to those. The challenge is AUT-227: the second report, signature and invoice draft for one working day, with no patient-care benefit named; medium, because a plausible care reason exists and the fix is a later follow-up, not a merge condition.
- HD-3a-F3: the explicit target is a founder decision (FE-135); only its form is challenged (AUT-228).

**AI readiness of delivered items:** nothing that proposes, drafts or ranks with a model was delivered. HD-3s and draft #1808 are fixed rules («Optimierung (feste Regeln)», «Arbeitszeitgesetz nicht abschliessend geprüft»).

**Stage tracking:** unchanged. Stage 1 for synthetic data only, stage 0 for real data; no model has run anywhere (AI1 test substitute «regelbasiert, keine KI»). Engine 1 stays fixed rules; FE-134 keeps every future solver a fixed rule behind the existing checks. Engine 2 and Engine 3 are not built. No AI lock relaxed (AUT-115), no provider chosen, no data moved (D-35 rule A).

**Bottleneck map:** not due (v5; next refresh 2026-12-01). Notes for v6: *Documentation* in the nursing-home ward: reports and signatures per covered split day (AUT-227); *Planning*: monthly-target entry at period change (AUT-228); *Matching → Team decision*: time from offer to take without notification (AUT-230).

---

## 2026-11-26 20:18 CET · aia review 97: HD-3s gate window (`Paket prüfbereit:` #1790, head `27cb1fc6`, code unchanged since review 96) and the `lca` reading with follow-ups HD-3s-F1, F3, F4, F5 read for automation: put the checks that depend only on the split type (14 h span, block > 5½ h, night time in a block) into the type check on save, once, instead of a warning on every «übernehmen» (AUT-225, medium); «Pause frei» as one attribute per split type with a fail-safe default, not a confirmation per shift (AUT-226, low); no `high` finding

**Read:** `recovery/main` at `a96d7218` (PO cycle 16:39). *Active now* (Block HEIM-DP; HD-3s gate window on `27cb1fc6`, `lca` clear for the simulation, `cra` and `uxa` missing). `FOUNDER_DECISIONS.md` v85 (FE-091 note (z) only; no new founder decision; nothing in my field). Blueprint 3.2.91 and 3.2.92 change lines. Journals `2026-11-26-1539-po.md`, `2026-11-26-1546-lca.md`, `2026-11-26-1639-po.md`, `2026-11-26-1519-eng.md`. Diff `2ef2dfe5..27cb1fc6` (one line in `IMPLEMENTATION_STATUS.md`; no code change since review 96). On `27cb1fc6`: `src/features/home-plan/split.ts` (`SPLIT_PROBLEMS`), `supabase/schema/functions/private.institution_split_problem.sql`, file list of `public.institution_set_split_shift_type.sql`. I ran no NAVORA test, read no database and read no CI job log. Nothing below is a merge condition for #1790; the `lca` points are named by the PO as follow-ups before real data.

**What the code does today (IMPLEMENTED on `27cb1fc6`, not merged):** the shape of a split type is checked once, when the type is saved: `private.institution_split_problem` (IMMUTABLE, four block times in, one reason out: `time_format`, `zero_length`, `block_crosses_midnight`, `block_order`, `no_pause`), the same list as `SPLIT_PROBLEMS` in `split.ts` and the check constraints V1–V5. No block may cross midnight. So the span of a split type (start block 1 to end block 2), the length of each block and whether a block lies before 06:00 or after 23:00 are fixed by the four times of the type; they cannot change from one plan to the next.

**Follow-ups read for automation (PLANNED, named by the PO 16:39, before real data):**
- **HD-3s-F1 R-j (14 h span) and HD-3s-F5 S6 (block > 5½ h):** both values come from the `lca` reading (ArG Art. 10 Abs. 3; ArGV 1 Art. 18 Abs. 2); the start value of R-j is the founder's (FE-127). I set no value. For a single split shift per day both are properties of the type, not of the plan (see above). The PO text says R-j is «checked on übernehmen». A check at every «übernehmen» repeats the same answer for every day the type is used. See AUT-225.
- **HD-3s-F4 night time inside a split block:** today R-c tests the class («kein Nachtdienst») only, not the block times (`lca`, checked in 0182). Whether a block lies in night time is again fixed by the type's times. The rule (which hours are night) is the `lca` reading (ArG Art. 10 Abs. 1: day 06–20, evening 20–23); I add none. See AUT-225.
- **HD-3s-F1 R-i (50 h per calendar week, warning):** depends on the whole week of a person, so it belongs in the plan check, as the PO named it. Supported, no finding.
- **HD-3s-F3 «Pause frei, Arbeitsplatz darf verlassen werden»:** a legal condition (ArG Art. 15 Abs. 2), so its existence is not administration to remove; only its form is mine. See AUT-226.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-225 | Planning → «Plan übernehmen» (home lead on `/heim`); planning settings (writing a split type) | PLANNED (HD-3s-F1, F4, F5): R-j «checked on übernehmen», night time in a block and the 5½ h hint added as further checks. On `27cb1fc6` the split type's shape is already checked once on save (`private.institution_split_problem`, IMMUTABLE), and no block crosses midnight, so span, block length and night position are fixed by the type. A warning at «übernehmen» for a property of the type repeats on every plan that uses it (for a type used every day: about 30 identical warnings per month, an estimate, not measured). Repeated identical warnings are the ones a lead learns to click past, which also hides the warnings that change from plan to plan (R-i, rest). Size on the seed: UNKNOWN | **Rule, at the right place:** (1) the type-intrinsic checks (span against the R-j home value, a block longer than 5½ h, a block in night time) run in the same type check on save as V1–V5, with one clear text on the type and its audit, and the type carries the result visibly («über 14 h Spanne», «Block über 5½ h», «Nachtzeit»). Whether a span breach blocks the save or only warns follows the PO's naming of F1 (warning with audit); I change no severity. (2) At «übernehmen» only the checks that depend on the plan stay: R-i per calendar week, rest, R-c for the person (a person with «kein Nachtdienst» on a type marked «Nachtzeit»: the existing R-c path, now fed by the type mark instead of the class alone). (3) When the R-j home value changes, the types are re-checked once and the marks updated; no plan re-check needed. Values and night hours only from the `lca` reading and the founder (FE-127); none invented. How the check is shared is `eng`'s call | L | Stage 0; gate `po` (order and form of F1/F4/F5), `lca` (values read), `eng` (how), `uxa` (how the mark looks) | Warnings at «übernehmen» per plan that depend only on the type (target 0); split types with a span over the R-j value used in an accepted plan without the audit line (target 0); synthetic seed, team level | medium | none (not `high`: a lean alternative to a step the PO named, with a safety gain, not a step without benefit) |
| AUT-226 | Planning settings (split type) → Pensum and S5 | PLANNED (HD-3s-F3): «a field or confirmation per split type "Pause frei, Arbeitsplatz darf verlassen werden"; if not confirmed, the gap counts as working time» (`lca` 15:46, ArG Art. 15 Abs. 2). The `lca` text already places it per type. Risk of a heavier form: a confirmation per shift or per plan, which would add one click per day for a fact of the home's organisation | **Simplify (form only):** one attribute per split type, set when the type is written, audited, default «nicht bestätigt» so that the gap counts as working time until someone confirms (fail safe: Pensum and S5 never understated). No confirmation per shift, per plan or per person. Who may set it follows the shift type command rule (AUT-223). Whether a home's organisation fact can be confirmed by the lead or needs the Phase B employer is an owner and `lca` question (UNKNOWN; `lca` names it under «needs owner») | L | Stage 0; gate `po` (form of F3), `lca` (who may confirm), `uxa` (form) | Confirmation clicks per split type (target 1, at save); split types with gap counted as free time without an audited confirmation (target 0) | low | none |

**Closed or changed findings:**
- **AUT-222** unchanged: the PO recorded the order «F2 before the HD-3b acceptance if split gaps remain on the seed» (15:39, PO decision (3)); the count on the seed is still not reported (UNKNOWN). Not closed until the count is named.
- **AUT-223** answered by the PO (15:39, decision (1)): lead-only kept for HD-3s, a `planner` widening for all shift type commands would be its own follow-up. Stays open as that follow-up proposal; no new action.
- AUT-224 unchanged. AUT-217 to AUT-219, AUT-221 unchanged. AUT-212 to AUT-216 unchanged. AUT-188 (#1679) still open.

**Challenge duty:** the `lca` follow-ups add one field (F3) and three checks (F1, F4, F5), each with a stated working-time protection for staff, which bears on safe care (rested staff); no challenge to their existence. AUT-225 and AUT-226 challenge only the form (where the check runs, how often a person is asked). No new role, approval or hierarchy.

**Stage tracking:** unchanged. Stage 1 for synthetic data only, stage 0 for real data; no model has run anywhere (AI1 test substitute «regelbasiert, keine KI»). HD-3s and its follow-ups are fixed rules. Engine 1 stays fixed rules; Engine 2 and Engine 3 are not built; no AI lock relaxed (AUT-115), no provider chosen, no data moved (D-35 rule A).

**Bottleneck map:** not due (v5; next refresh 2026-12-01). Note for v6: warning load at «übernehmen» (AUT-225) as a candidate under *Planning* in the nursing-home ward.

---

## 2026-11-26 14:25 CET · aia review 96: HD-3s brief (approved 11:39) and draft #1790 (`2ef2dfe5`) read for automation: two working-time rules move into the solver and the database instead of being recalculated by hand (supported); a split-shift gap has no cover path yet and the scarcity order tends to leave split shifts as gaps (AUT-222, medium); split shift types lead-only against the brief's lead/planner (AUT-223, low); PO challenge E answered: one shared plan-pinning helper as the pattern for the next budget file, no rewrite of 178–180 (AUT-224, low); AUT-220 closed (accepted); no `high` finding

**Read:** `recovery/main` at `9933e26e` (PO cycle 13:39). *Active now* 13:39 (Block HEIM-DP; HD-3a and ORDER-F1 incl. F2, F3, F5 accepted for the simulation on `217a9a58`, `ABNAHMEAKTE.md` §2; AUT-220 merged `d2e78ace` and accepted as test guard; next Engineering item HD-3s). Briefs `briefs/HD-3s.md` and `briefs/AUT-220.md`; `FOUNDER_DECISIONS.md` v84 (FE-132, Render read-only for the `57014` check; no change to my field); Blueprint 3.2.90 change lines. Draft PR #1790 diff `recovery/main...2ef2dfe5` (file list, `heim/page.tsx`, `private.institution_gap_order_args.sql`, `public.institution_prepare_gap_order.sql`, the `eng` notes in the PR). Commits `0173e485`, `b1c2cc22` (AUT-220) and the plan-case table in pgTAP 178. I ran no NAVORA test, read no database and read no CI job log myself. #1790 is a draft without `Paket prüfbereit:`; nothing below is a merge condition for it.

**HD-3s for automation (fixed rules, no model; PLANNED, draft #1790):**
- **Removed work (supported):** today a split shift has to be entered as two shifts; then the 11 h rest falls between the blocks, the day counts twice for «Tage in Folge», and the planner recalculates pause and rest by hand (brief, *Problem*). HD-3s puts both rules (rest after block 2, one working day, pause not in the Pensum) into the solver, the independent verifier and the database check on apply. One input instead of two shifts plus a manual check.
- **R-i/R-j left out (supported, leaner):** `eng` builds no empty «nicht geprüft» parameters (deviation 2, follow-up HD-3s-F1). Two fields without a value would add a line on every plan and no check. The brief allowed it.
- **«Arbeitstage pro Woche» (supported):** one field per home, default 5, range checked by the database, used only for the S5 hint «Zählen, nicht erzwingen»; no block, no new approval.
- **Fail closed for orders (supported as safety form, see AUT-222):** a gap on a split shift cannot become an external order (`split_shift_not_orderable` in `institution_prepare_gap_order` and `institution_gap_order_args`), because an order has one start and one end and would ask for the whole day including the pause. The screen says why («Geteilter Dienst: noch kein externer Auftrag möglich (ein Auftrag hat eine Zeit).»). Right: a wrong order would put a person on site during the pause or miss block 2.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-222 | Planning → cover of a gap (home lead on `/heim`: «Lücke als Auftrag») | In #1790 a split-shift gap has no cover path in NAVORA: no external order (HD-3s-F2 PLANNED). `eng` also notes (PR text): in a home without spare capacity the scarcity order fills early and late first, so a split shift tends to stay a gap. Together: the gaps most likely to stay open are the ones the lead must cover outside NAVORA (phone, message), without audit and without the order's qualification checks. Size on the synthetic seed: UNKNOWN (not measured) | **Monitor first, then rule:** (1) the HD-3s ready report names, on the synthetic seed, how many split-shift gaps remain after «Plan vorschlagen» per home and month (count only); (2) if that count is above 0, the PO orders HD-3s-F2 (orders with two blocks) before the HD-3b acceptance rather than after; how an order carries two blocks is `eng`'s design, the order's existing checks unchanged. Fail closed stays until then. Whether the scarcity order may prefer a split shift is a `cra` question at the HD-3s gate (minimum staffing per shift type, brief point 10), not mine | L | Stage 0; gate `po` (order of F2), `cra` (staffing order), `eng` (how) | Split-shift gaps without a NAVORA cover path per home and month, synthetic seed (target 0 after F2) | medium | none (not `high`: the fail-closed form has a safety benefit) |
| AUT-223 | Planning settings (writing a split shift type on `/heim`) | Brief scope 1: `lead`/`planner` write it. #1790 deviation 1: lead only, because every shift type command is lead-only today; `eng` reported the contradiction and did not change it silently (supported). Lead-only makes one person the bottleneck for every shift type change in a home | **Decision, not code in HD-3s:** the PO decides once for all shift type commands (set, class, split) whether `planner` may write them, with audit as today. Leaner at equal safety if `planner` is allowed: the commands are planning settings, not clinical content, and every write is audited. Keep lead-only in HD-3s if the PO wants one rule first | L | Stage 0; gate `po` | Shift type writes per home and month that waited for the lead (UNKNOWN today; not recorded) | low | none |
| AUT-224 | Acceptance path (`db` budget tests); `eng`, `po` (PO challenge E 13:39) | AUT-220 copied one plan-case table (four cases with their settings), the pin (`discard plans`, `plan_cache_mode = force_custom_plan`), the pin probe and the shape check into 178, 179 and 180 (+412 lines, `0173e485`). One file then needed a re-warm of the default plan before measurement B (`b1c2cc22`), a trap each new copy can repeat. `db` time ca. +30 s (estimate, `eng`) | **Rule (test pattern):** yes, one shared helper is the pattern for the **next new** budget file: the four plan cases, the pin with the re-warm of the default plan built in, the pin probe and the at-least-two-shapes check, written once. Do not rewrite 178–180 now (accepted, green); move them only when a file is touched anyway. It does not make the guard cheaper (four plans still run); it makes it uniform and puts the re-warm trap in one place. Whether pgTAP in `supabase test db` can share a file, or the helper is created per test transaction, is `eng`'s call (UNKNOWN). No bound or assertion changed | L | Stage 0; gate `po` (pattern), `eng` (how) | New budget files without the four plan cases (target 0); `db` reds caused by a cold plan cache in a budget test (target 0) | low | none |

**Closed or changed findings:**
- **AUT-220 closed:** merged `d2e78ace`, accepted as test guard by the PO (13:39); bite-proof red with the frozen pre-F5 body in three forced plans (log 139877816402, as read by the PO).
- **AUT-217 lowered to low:** the `57014` Render-log read is done (FE-132, `eng` #1780 7188943285), so the acceptance no longer waits on an owner setting. The parallel-render smoke step itself is still not built; it remains useful so the next check does not need a manual log read. AUT-221 unchanged with it.
- AUT-218, AUT-219 unchanged. AUT-212 to AUT-216 unchanged (HD-3a accepted for the simulation; the M1 and QG2 points stay open). AUT-188 (#1679) still open.

**Challenge duty:** HD-3s adds one field (Arbeitstage pro Woche, default 5) with a stated planning benefit and no block, and one input form that replaces two shifts and a manual check; no challenge. The lead-only deviation is AUT-223 (low), raised as a decision, not as a challenge to the safety form.

**Stage tracking:** unchanged. Stage 1 for synthetic data only, stage 0 for real data; no model has run anywhere (AI1 test substitute «regelbasiert, keine KI»). HD-3s is fixed rules (brief, *AI leverage*: «Die KI darf hier nichts»). Engine 1 stays fixed rules; Engine 2 and Engine 3 are not built; no AI lock relaxed (AUT-115), no provider chosen, no data moved (D-35 rule A).

**Bottleneck map:** not due (v5; next refresh 2026-12-01). Note for v6: split-shift cover (AUT-222) is a new candidate under *Planning → cover* in the nursing-home ward.

---

## 2026-11-26 08:18 CET · aia review 95: ORDER-F1-F2 (`00b59f9d`), ORDER-F1-F3 (`57d1ae4d`, on staging) and ORDER-F1-F5 (#1780, ready, not merged) read for automation: no new step; the carer offer list on `/team` now fails alone and never reads as «no offer» (supported); four fixes of one defect class (a clock or helper evaluated per row) suggest reusing the forced-join-order test of F5 in the other budget tests (AUT-220, low); the parallel-render check of AUT-217 should also cover `/team` (AUT-221, low); no `high` finding

**Read:** `recovery/main` at `5b50fd81` (PO cycle 06:39). *Active now* 06:39 (HD-3a and ORDER-F1 incl. F2, F3 merged, on staging, not accepted; acceptance `ci-repeat` 45759933656 `db` 9/10 as read by the PO; ORDER-F1-F5 released). App diff `ac3358b4..5b50fd81` for `src/features/orders/team-queries.ts`, `src/app/(protected)/team/shift-offers-section.tsx`, `team-client.tsx`; PR #1780 description; `eng` journals 05:18 and 06:32; PO journals 04:39 to 06:39. I ran no NAVORA test, read no database and read no CI job log myself.

**ORDER-F1-F2, F3, F5 for automation (fixed rules, no model):**
- **No new step, field or approval** in any of the three. All are speed and stability fixes with equivalence tests against the frozen old definitions (per `eng` and the PO; not re-run by me). IMPLEMENTED on `recovery/main` and staging: F2, F3. PLANNED: F5 (#1780 ready, not merged).
- **F3 (c) fail-visible on `/team` (IMPLEMENTED, `57d1ae4d`):** `getTeamShiftOffers()` returns `null` on a failed read; the section shows «Schichtangebote konnten nicht geladen werden, bitte neu laden.» (`data-testid="shift-offers-failed"`), and «Zurzeit kein Schichtangebot für deine Teams.» only for a real empty list; the rest of `/team` stays usable. Supported: an empty list on failure would let a team believe no shift needs cover, which costs a missed visit, not only time. Same form as ORDER-F1 on `/order`.
- **The `ci-repeat` red was a real finding, not flakiness** (`db` repeat 3: 2 003 007 `private.now()` calls instead of 1 007, as read by the PO). Supported as handled: no re-run for green, no assertion loosened.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-220 | Acceptance path (`db` budget tests 178, 179, 180, 181); `eng`, `po` | Four `fix/` packages in one day for one defect class: a clock read or per-row helper evaluated per row of a growing table (ORDER-F1 0178, F2 0179, F3 0180, F5 0181; migration names and PR #1780). F5 was found only because the planner chose the other join order in one of ten runs; budget tests that run under one plan can pass while the defect stays (#1780, *Cause*). Each such cycle costs a red `ci-repeat`, a diagnosis and a new package before the HD-3a acceptance | **Rule (test, deterministic):** after F5, run the call-count budgets of 178 to 180 also under the forced join orders that pgTAP 181 introduces (transaction-local planner settings), so a plan-dependent per-row evaluation goes red on the first run instead of in one of ten. No budget, timeout or assertion loosened. Whether and when is `eng`'s design and the PO's order (follow-up, not an acceptance condition) | L | Stage 0; gate `po` (order), `eng` (how) | `ci-repeat` reds caused by a plan-dependent per-row evaluation, per block (target 0) | low | none |
| AUT-221 | Team decision (carer takes a shift offer on `/team`); acceptance; `eng`, `po` | The path-3 red on `4ac388cf` was `team_order_offers` at 6 934 ms against an 8 s statement timeout under load (*Active now* 02:39 (2)). F3 (c) now shows `shift-offers-failed` on a failed read (IMPLEMENTED). The smoke visits `/team` one render at a time, as with `/order` (AUT-217) | **Monitor, deterministic (extends AUT-217):** the same parallel-render step also loads `/team` for a demo carer twice in parallel and asserts `shift-offers-failed` is absent and the offer list is present. No timeout or assertion loosened | L | Stage 0; gate `po` (acceptance criteria), `eng` (how) | Smoke runs with a failed offer list on `/team` per week, staging, synthetic data (target 0) | low | none |

**Closed or changed findings:** none closed. AUT-217 (medium) unchanged: the Render-log read for `57014` still waits for the owner's Render workspace choice (*Active now* 06:39 (4)); AUT-221 widens the same deterministic check to `/team`. AUT-218, AUT-219 unchanged. AUT-212 to AUT-216 unchanged (HD-3a not accepted; QG2 not built). AUT-188 (#1679) still open.

**Challenge duty:** ORDER-F1-F2, F3, F5 and the PO releases add no administration, hierarchy or step; no challenge.

**Stage tracking:** unchanged. Stage 1 for synthetic data only, stage 0 for real data; no model has run anywhere (AI1 test substitute «regelbasiert, keine KI»). Engine 1 (hard rules, including the offer reasons of `order_offer_reasons`) stays fixed rules; Engine 2 (ranking, explanation) and Engine 3 (voice-to-report) are not built; no AI lock relaxed (AUT-115), no provider chosen, no data moved (D-35 rule A).

**Bottleneck map:** not due (v5; next refresh 2026-12-01).

---

## 2026-11-26 02:20 CET · aia review 94: ORDER-F1 (`992a7e3c`, merged, not accepted) read for automation: a lean fix with no new step, a list-only failure that never reads as «no orders» (supported); the remaining «no `57014` in the Render log» criterion is a manual read now blocked on an owner setting, and a parallel-render check in the smoke would make it deterministic (AUT-217, medium); two `eng` follow-ups supported as rules (AUT-218, AUT-219, low); no `high` finding

**Read:** `recovery/main` at `ac3358b4` (PO cycle 01:39; `ci`, `codeql`, `agents-coordination` `success` on that commit, read from the runs API, job logs not read). FE-131 (founder #1717: smallest safe stabilisation package before HD-3a acceptance; PO: the package is ORDER-F1). Brief `briefs/ORDER-F1.md` with the PO merge note; diff of #1760 (`b9f7dcf5..992a7e3c`) for `src/features/orders/queries.ts`, `src/features/orders/rules.ts`, `src/app/(protected)/order/page.tsx`; header of pgTAP 178; `eng` journals 2026-11-26 00:42 and 00:43; PO journal 01:39; *Active now* (Block HEIM-DP, HD-3a and ORDER-F1 merged, not accepted; next item ORDER-F1-F2). I ran no NAVORA test and read no database.

**ORDER-F1 for automation (IMPLEMENTED on `recovery/main`, fixed rules, no model):**
- **No new step, field or approval.** The client loses a whole-page error and a re-load or phone call to ask whether an order arrived (brief, *AI leverage*). The cover state keeps its meaning (equivalence pgTAP 178 per the PO note; not re-run by me).
- **Fail-visible, not fail-empty:** `orders` is `null` on a failed read, and the page shows «Aufträge konnten nicht geladen werden, bitte neu laden.» with no count; «Noch kein Auftrag bestätigt.» is shown only for a real empty list. This is the right safety form: an empty list would read as «nothing ordered» or «nothing uncovered». Supported.
- **Freeze of past orders not done** because inputs can change after an order's end (PO note). Supported: a frozen state that can be wrong is a safety risk, not a saving.
- **Diagnostics:** `orders.load_failed` is still logged with the error code, so `57014` stays findable. But it lives only in the Render log, which nobody in the role set can read until the owner selects a Render workspace (*Active now* (2)). See AUT-217.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-217 | Referral/Case (client reads cover state on `/order`); acceptance of ORDER-F1; `eng`, `po`, owner | Acceptance criterion «no `57014` on `/order` in the Render log for that run (as read by `eng`)» (brief). The log read is OPEN and waits for the owner to choose a Render workspace (*Active now* 01:39 (2)). The measured failure condition was **two parallel renders** crossing the 8 s timeout (brief, *Problem*); the smoke paths visit `/order` one after another, so a path going green does not show the parallel case. A failed list read is visible on the page as `data-testid="client-orders-failed"` (`page.tsx` on `992a7e3c`) | **Monitor, deterministic:** a smoke step loads `/order` for the demo client twice in parallel (the measured failure condition) and asserts `client-orders-failed` is absent in both and the order list is present. Then the manual Render-log read becomes a second source, not the only one, and acceptance does not wait on an owner setting for this point. Whether the log read can be dropped is the PO's call; until then it stays. No timeout, budget or assertion loosened | L | Stage 0; gate `po` (acceptance criterion), `eng` (how) | Smoke runs with a list failure on `/order` per week, staging, synthetic data (target 0) | medium | none (not `high`) |
| AUT-218 | Acceptance path (staging-smoke path 3); `eng`, `po` | Path 3 is red by design between 23:20 and 00:30 Zurich (own time-window guard); attempt 1 of run 45719590699 threw it at about 00:23 and paths 4 to 7 did not run (`eng` journal 00:42, STG-SMOKE-4). A merge at night then costs a re-run and a reading of a red that is no defect | **Rule (supports STG-SMOKE-4, second option):** path 3 picks the next valid day instead of failing in the window; a notice alone still leaves paths 4 to 7 unrun. No assertion changed | L | Stage 0; gate `po` | Smoke runs red only through the time window per week (target 0) | low | none |
| AUT-219 | Acceptance path (smoke reporter); `eng`, `po` | Reporter job 139579130942 failed with «unexpected end of JSON input» and posted nothing, so a red run can stay unreported (`eng` journal 00:42, STG-SMOKE-3). Same class as AUT-188 (#1679): a failed monitor shows no state | **Monitor:** when the reporter cannot parse the results, it posts «Bericht nicht lesbar» with the run link instead of nothing; a missing report is itself a red signal. Supports STG-SMOKE-3 | L | Stage 0; gate `po` | Red smoke runs without a posted report (target 0) | low | none |

**Closed or changed findings:** none closed. AUT-212 to AUT-216 unchanged (HD-3a not yet accepted; QG2 not built). AUT-188 (#1679) still open; AUT-219 is the same class on the test side.

**Challenge duty:** FE-131 and ORDER-F1 add no administration, hierarchy or step; no challenge.

**Stage tracking:** unchanged. Stage 1 for synthetic data only, stage 0 for real data; no model has run anywhere (AI1 test substitute «regelbasiert, keine KI»). Engine 1 (hard rules) and HD-3a are fixed rules; Engine 2 (ranking, explanation) and Engine 3 (voice-to-report) are not built; no AI lock relaxed (AUT-115), no provider chosen, no data moved (D-35 rule A).

**Bottleneck map:** not due (v5; next refresh 2026-12-01).

---

## 2026-11-25 16:53 CET · aia review 93: HD-3a gate on `203507b` (`aia-gate: #1729 203507b clear`, «Simulation, synthetic data», fixed rules); FE-130 (D-16) read for automation: Option B moves the hold lift from coach/admin into the team (supported); a care-plan review signal on every quality event risks one task per event (AUT-216, medium, for the QG2 brief); no `high` finding

**Read:** `recovery/main` at `1c902fdd` (FE-129, FE-130 recorded; D-16 row in *Decided*; my review 92 merged as #1743). PR #1729 head `203507be` (ready report 7165910009, PO gate opening 7167253359, `cra-gate` clear 7167315918). Code read on the head: `src/app/(protected)/heim/page.tsx` (draft section), `src/features/home-plan/draft.ts`, `planning-inputs.ts`, `rules.ts`, migration `20261021000175_hd3a_apply_draft.sql` (`institution_draft_runs`), `supabase/schema/functions/public.institution_unassign_staff.sql`. Job log read myself: `e2e` 139283481272 «223 passed (6.7m)» and «CGR-284 (b): 682 rows applied, 279 cells compared, 80 gaps, solver 100 ms (CI runner)». The six check runs on `203507be` are `success` (check-runs API; other job logs not read). I ran no NAVORA test.

**Gate answers (posted as 7167436021):**
1. **Marks (IMPLEMENTED on the branch):** `heim-draft-mark` in the head of the draft section on every branch, «Kein Vorschlag» included; `LIMIT_MARK` on the limit forms; the working-time mark in the hand-rule warning text. Strings pinned by unit test `hd3a-draft`.
2. **Measurement labels:** M2 named as CI-runner time, not a gate; M1 «Messweg IMPLEMENTED, Wert UNKNOWN». Honest.
3. **Run record for M1:** enough for the retention form. Assignments are only inserted or deleted (no `update` path found in `supabase/schema/functions`), and an unassign writes a timed audit row, so retention at any cut-off date is derivable.

**FE-130 (D-16) for automation (decision in force provisionally, synthetic data; QG2 PLANNED, not built):**
- **Option B (second HF/RN of the same team, not the author, lifts the hold with a reason):** supported. It replaces a coach/admin step with a peer check inside the team: same safety (four eyes, audit), less hierarchy. The form question for QG2 is only that the lift is one action with one reason field on the hold itself, not a separate request and approval round.
- **«Meldepflicht geprüft» for serious events:** a legal duty; not administration to remove. Only its form is open (one confirmation on the review entry, `lca`/`cra`).
- **Care-plan review signal on every quality event:** see AUT-216.
- **Hard rule:** no AI triage or AI severity proposal for quality events in QG2 or later without a separate decision; severity definitions stay OPEN (`cra`, founder), no agent writes them.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-214 | Planning, measurement of HD-3a/HD-3b; `eng`, `po` | `HD.md` names two M1 forms: retention «unchanged taken over» (§5b, `eng`: rows still existing ÷ rows applied) and automation degree «÷ all filled shifts of the month», target ≥ 80 % (HD-3b part, line 188). Both are computable from `institution_draft_runs.assignment_ids`, `institution_assignments` and the unassign audit (code on `203507be`) | **Rule:** the acceptance record and every M1 report name which form is reported; report both once the founder run gives a value. No new field | L | Stage 0; gate `po` | M1 value per home, form named (simulation, synthetic data) | low | none |
| AUT-215 | Planning, measurement; `eng` | `institution_draft_runs.applied_by` holds the person who took the draft over; table revoked from `public`, `anon`, `authenticated` (migration 0175) | **Rule:** M1 is read and reported per home only, never grouped by `applied_by` (no per-person view). Keep the revoke; any later read function returns home-level counts only | L | Stage 0; gate `po`, `lca` before real data | Query review: no M1 query groups by person | low | none |
| AUT-216 | Quality → Planning of care; nurse of the team (QG2, PLANNED) | FE-130 point 2: «Quality events trigger a mandatory care-plan review signal», read by the PO as every event (all severities). Not built; QG1 type list empty today. **Estimate, not a measurement:** if each event creates its own review task, a client with several low events in a week gets several tasks for one care plan; the review itself is the care benefit, the duplicates are not | **Rule (form only, the signal stays):** one open review signal per client; a new event while it is open is added to it (event list), it does not create a second one; it closes with the care-plan review entry, not by hand. Severity changes nothing in the signal's existence, only in its order (`high`/`critical` first). **Monitor:** open signals per team and age. No AI | G | Stage 0; gate `cra` (reading of point 2, severities), `uxa` (form), `po` (QG2 brief) | Review signals per team per week and share closed by a care-plan review within the team's own period (simulation, team level, never per person) | medium | none (not `high`) |

**Closed or changed findings:** AUT-212 unchanged (gaps and solver ms not in the run record; HD-3b). AUT-213 unchanged. None closed.

**Stage tracking:** stage 1 for synthetic data only, stage 0 for real data; no model has run anywhere (AI1 test substitute «regelbasiert, keine KI»). HD-3a, QG1, QG2 are fixed rules.

**Bottleneck map:** not due (v5; next refresh 2026-12-01).

---

## 2026-11-25 14:21 CET · aia review 92: HD-3a slice 6 (FE-128 planning inputs, `a2df8eec`, merged into the branch as `69806cc`) pre-read, not a gate (draft): the inputs are needed, fail closed and propose no value (supported); Pensum is entered on one person page at a time, which makes the first plan of a new home a setup task of one form per person (AUT-213, medium, a table form or a later import); no `high` finding

**Read:** `recovery/main` at `9ac7af42` (PO run 10:39: FE-128 recorded, `HD.md` §5b amendment, CGR-284 in the contract, my reviews 89 to 91 merged as #1740). Code read on `origin/feature/hd3a` `bab94900` (#1729, draft): commit `a2df8eec` (`src/features/home-plan/planning-inputs.ts`, `rules.ts`, `commands.ts`, `src/app/(protected)/heim/page.tsx`), `eng` journal 2026-11-25 12:25. CI on `69806cc` as `eng` reports it (`ci` 45605147752 `success`, e2e log «222 passed»); I read no job log myself, so for me this is a reported status, not an acceptance fact.

**What slice 6 does (IMPLEMENTED on the branch, not merged):**
- Planning limits of the home (rest time, days in a row, weekly target) and the shift class per shift type: one form each, `lead` only, through the existing commands, every field marked «Wert des Heims · Arbeitszeitgesetz nicht abschliessend geprüft».
- Pensum and shift model per person: one form on the person's page, `lead` and `planner`.
- «nicht eingetragen» is an explicit choice next to the field; an empty field never writes NULL silently; a value changed by somebody else in between is not overwritten (stale-value check).
- The draft names every active person without Pensum with a link to her field; «Kein Vorschlag» links to the limit fields. NAVORA proposes no value.
- Label: fixed rules; no model.

**Automation and challenge review (challenge duty):**
- **Do the inputs add administration?** No in substance: without weekly target, rest time and Pensum the rule engine cannot plan, so these are the minimum facts for the automation that removes the monthly hand planning (HD-3a goal ≥ 80 % of shifts taken over unchanged). One-time facts per home and per person, not a recurring step. Supported.
- **Fail closed instead of guessing:** a person without Pensum is not planned automatically and is named on the draft. This is monitoring at the edge (the gap is visible with the next action), not a silent default. Supported; it is the same principle as «no backfill with invented values».
- **No extra approval or role:** limits and class with `lead`, Pensum with `lead` and `planner`; no second sign-off, no new role. Supported.
- **Stale-value check instead of a lock or a change request:** leaner than a lock workflow at equal safety. Supported.
- **Shift class per shift type:** 3 shift types on the synthetic home, so 3 choices once. A derivation from start and end time would need thresholds (for «Nacht» the reading of the Arbeitsgesetz by `lca`), which I may not invent; the gain is a few seconds once. No finding.
- **Pensum one person at a time:** see AUT-213.
- **Two inputs per value («Wert» radio plus number):** one extra tap per field, which buys that a cleared field never deletes a value silently. Form question for `uxa`; no finding.

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-213 | Team self-organisation, onboarding of a home into automated planning; `lead` or `planner` | Pensum and shift model are entered on each person's page, one form and one save per person (`heim/page.tsx`, form `heim-staff-planning-form` with hidden `staff` id). A home of 60 persons (the CI quality home of FE-126) needs about 60 page visits before the first full draft. **Estimate, not a measurement:** 30 to 60 s per person including navigation, so 30 to 60 min once per home, repeated for each new person (onboarding). Recurring effort after setup: one form per new person or contract change, which is fine | **Simplify:** one table «Planung aller Personen» on `/heim` with one row per active person (Pensum, «nicht eingetragen», shift model) and one save; each row keeps its own range check and stale-value check, and a refused row names the person with a visible text (T-2), the others are saved. **Later, eliminate (Phase B only, gate `lca`):** take Pensum from the home's contract or payroll source by import instead of typing it twice; no import of real data before the owner decides it. Not an HD-3a condition; a follow-up for HD-3b or the onboarding path, decided by `po`, form by `uxa` | L | Stage 0 (fixed rules, no model); gate `po` (scope), `uxa` (form) | Setup time «empty home to first full draft» in minutes on the synthetic 60-person home (simulation, team level, never per person); count of saves needed for the setup | medium | none (not `high`) |

**Closed or changed findings:** none closed. AUT-212 (gaps and solver ms into the run record) unchanged: slice 6 does not touch `institution_draft_runs`. `eng` R-6-1 (`institution_apply_draft` refuses a row whose person has no Pensum, or a call while the weekly target is NULL; migration 0178 PLANNED): supported, because it makes the database the third check for the same fail-closed rule the screen already shows, without an extra step for the lead.

**AI readiness (§8):** no item in slice 6 proposes, drafts or ranks with a model. The planning inputs are the facts the rule engine reads; their provenance is the person who saved them (audit in the existing commands, as `eng` states; not checked by me). Correction rate and stop rule do not apply (no model).

**Stage tracking:** unchanged. Stage 1 for synthetic data only, stage 0 for real data. No model has run anywhere. Entry conditions for HD-3c (model reads rules in own words): AI1 step (b) and `lca` before real data, both OPEN.

**Bottleneck map:** not due (v5; next refresh 2026-12-01). No ranking change: planning in the nursing home stays the top-ranked bottleneck; slice 6 removes the last blocker to measuring M1 on staging, which is still UNKNOWN until the §5a measurement.

---

## 2026-11-25 09:45 CET · aia review 91: HD-3a slices 3c and 4 (`e83fbc8`) pre-read, not a gate (draft): «Plan vorschlagen» → «Vorschlag übernehmen» is one decision per shown plan, no per-shift approval (supported); the screen sends every shown row, so deselection is 0 by construction today, but gaps and solver time are still only on the screen, not in the run record (AUT-212 narrowed, still medium); no new finding

**Read:** `recovery/main` at `5df5b2d` (unchanged since review 90; my PR #1740 is still open, so this section continues it). Code read on `origin/feature/hd3a` `e83fbc8` (#1729, draft), diff against `409356f`: migration `20261021000177_hd3a_apply_lock_bound.sql` (insert into `institution_draft_runs`, result object), `public.institution_apply_draft.sql`, `src/features/home-plan/commands.ts` (`applyDraft`), `src/features/home-plan/draft-screen.ts` (header and period helpers), `src/app/(protected)/heim/page.tsx` (draft view, lines around the take-over form), `eng` journal 2026-11-25 09:25 on the branch. CI on `e83fbc8`: pending as `eng` reports; I read no job log. I ran no NAVORA test and did not touch the live project. No provider chosen, no data moved. Blueprint V3.2 and Handbook V2.2: nothing new in my field.

**Slice 4, the screen (IMPLEMENTED on the branch, not merged):**
- **Form of the lead's decision:** one button «Plan vorschlagen» per week or month, the server runs the solver, the screen shows new shifts, gaps with reason, marks, wish count and solver time, and one button «Vorschlag übernehmen (n Dienste)» takes the whole shown draft with one apply id. There is no per-shift tick box and no second approval. This is the form I asked for (FE-114 form duty, review 87): the lead decides once per plan; a single shift she disagrees with is changed afterwards by hand (delete plus new assignment), which M1 counts as changed. Supported, leaner than a per-row selection at equal safety (the database re-checks every row under lock; refused rows stay gaps).
- **Label:** fixed rules; the draft view saves nothing; provenance `optimizer_rules`. No model. Matches FE-126 (3).
- **Fail closed:** missing rest or days-in-a-row limit, missing weekly target, unknown model or class → no draft (`readLimits`, `eng` journal). No NAVORA default replaces a home value. Supported.

**AUT-212 status (narrowed, not closed):**
- **Deselection:** the form carries `rowsFormValue(rows)` of all shown rows, so on today's screen `rows_offered` equals the rows the solver proposed for the shown period. The deselection part of AUT-212 is met by construction, as long as the screen offers no row selection. If a later package adds «teilweise annehmen» by tick box (FE-126 (2)), it comes back.
- **Still open:** the run record (insert at line 111 of migration 0177, result at line 204) stores `rows_offered`, `rows_applied`, refusals and ids, but not the **gaps the solver left** and not the **solver duration**. Both are shown on the screen only; `logEvent("draft.applied")` carries code and count only. M1b, «gaps left» (AUT-202) and the M2 solver time therefore still need a second source (e2e timestamp or a recomputation). The smallest fix stays the one named in review 90: the screen sends the gap count and solver ms with the apply call and the run record stores them (two integers, no person data). HOW is `eng`'s; it fits the still-open «M1/M2 report» step in HD-3a.
- **Home level only:** no change; the actor column stays for audit, no report groups by it.

**Slice 3c (migration 0177):** the 31-day bound and the home-only cell locks are technical guards, no planning rule and no extra step for the lead. Nothing to challenge.

**Staging-smoke path 7 (`e83fbc8`):** propose → take over → gap as order → plan removed again. It exercises the whole lead path on staging with synthetic data. Supported; whether the clean-up is safe on the shared staging home is `eng`'s open design point.

**Findings:** none new. AUT-212 stays medium with the narrowed scope above.

**Closed with evidence:** none. AUT-201 met in substance (review 90); stays open until the M1 query matches the e2e figure in the HD-3a ready report.

**Stage tracking:** unchanged. Stage 1 for synthetic data only (AI1 step (a) merged, model path not accepted); stage 0 for real data. HD-3a slices 3c and 4 are fixed rules. No model has run anywhere.

**Bottleneck map:** not due (v5; next refresh 2026-12-01). Rank unchanged.

**Comments:** #1729 (AUT-212 narrowed: gaps and solver ms into the run record). No `high` finding, so no new issue.

## 2026-11-25 08:19 CET · aia review 90: HD-3a slice 3 and 3b (`409356f`) pre-read, not a gate (draft): the run record `institution_draft_runs` meets AUT-201 in substance (run → saved assignment ids; assignments are only inserted or deleted, so a hand change is countable); M1 still needs the solver's proposed rows and gaps in the run record, or deselected rows vanish from the measure (AUT-212, medium); partial take-over supported

**Read:** `recovery/main` at `5df5b2d` (unchanged since review 89; my PR #1740 is still open, so this section continues it). Code read on `origin/feature/hd3a` `409356f` (#1729, draft): migration `20261021000175_hd3a_apply_draft.sql`, `supabase/schema/functions/public.institution_apply_draft.sql`, `public.institution_unassign_staff.sql`; `eng` reports on #1729 (slice 3 ca. 03:40, slice 3b ca. 06:40, reviews 04:25, 05:15, 07:15, 08:15). CI on `409356f` (`ci` 45553259757, `codeql` 45553259660) is `success` as `eng` reports; I did not read the job logs. I ran no NAVORA test and did not touch the live project. No provider chosen, no data moved. Blueprint V3.2 and Handbook V2.2: nothing new in my field.

**Slice 3 against AUT-201 (provenance for M1):**
- IMPLEMENTED on the branch: one row per take-over in `institution_draft_runs` (apply id, home, actor, time, provenance `optimizer_rules` only, `rows_offered`, `rows_applied`, `refused` with reason, `assignment_ids`). RLS on, no grant; written only by the command. A repeat with the same apply id writes nothing.
- `institution_assignments` has no update path (`git grep` on `409356f`: only `institution_unassign_staff` deletes; `institution_assign_staff` inserts). So «unchanged» = a saved id from a run that still exists at the cut-off; a hand change is a delete plus a new id that is in no run. That is the query AUT-201 asked for, with a link list instead of a stamp column. I accept the HOW (`eng`'s).
- Still missing for AUT-201's test: the read-only M1 query on the synthetic home and its match with the e2e figure (`eng` lists the parity check as PLANNED). AUT-201 stays open until the HD-3a ready report shows it.

**What the run record cannot show yet (AUT-212):** `rows_offered` is what the screen sends. If the lead takes over only part of the draft (FE-126 «ganz, teilweise»), the rows left out are in no record, and the gaps the solver left are not recorded either. M1 would then read «kept unchanged» only over the rows the lead already chose. The founder's measure (unchanged ÷ all filled shifts, AUT-202 M1b) still holds the line, but the gap count and the deselection rate are needed to read why M1 moves.

**Partial take-over (not all-or-nothing):** supported. Every rule is monotone (`eng`), so saved rows never break a rule; refusing the whole batch for one stale row would make the lead recompute and re-check the full month for one cell. Less rework at equal safety. Decision `po`.

**Slice 3b (one cell lock for draft and external order):** supported; it prevents an external team being booked for a cell already filled internally (cost and a wasted trip, no care benefit). The open hand-assignment path into a cell with an order (CGR-270, `po`/`cra`) has the same effect; I support closing it with the same lock and an order check. No new finding (owner named).

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-212 | Planning (nursing-home ward): measure M1 after «Entwurf übernehmen» (home lead; `eng` reports, `aia` defines) | IMPLEMENTED on `409356f`: the run record holds `rows_offered` (rows sent by the screen), `rows_applied`, refused rows, saved ids. Not recorded: how many rows the solver proposed, and how many gaps it left. A partial take-over or a deselected row leaves no trace, so M1 can rise while the lead does more by hand. | **Monitor, stage 0:** the run record also stores `rows_proposed` and `gaps_proposed` of the draft it belongs to (one apply id per computed draft, as `eng` already plans for finding 3). Report per package on the synthetic home: M1 = saved ids still present at the cut-off ÷ `rows_proposed`; M1b (AUT-202) unchanged; deselection = `rows_proposed` − `rows_offered`; gaps left. Figures at home level only; no report groups by `applied_by` (the actor stays an audit field). HOW is `eng`'s. | L | Stage 0; gate `eng` (HOW), `aia` in the HD-3a window (measure), `po` (report form) | pgTAP: a run with 10 proposed rows of which 8 offered stores 10 and 8; the M1 query on the synthetic home equals the e2e figure; no M1 output carries a person id | medium | — |

**Closed with evidence:** none. AUT-201 met in substance by slice 3 (run → assignment ids; insert/delete only); stays open until the M1 query matches the e2e figure in the HD-3a ready report.

**Stage tracking:** unchanged. Stage 1 for synthetic data only (AI1 step (a) merged, model path not accepted); stage 0 for real data. HD-3a slices 3 and 3b are fixed rules (`optimizer_rules`), no model.

**Bottleneck map:** not due (v5; next refresh 2026-12-01). Rank unchanged.

**Comments:** #1729 (AUT-201 status, AUT-212, partial take-over). No `high` finding, so no new issue.

## 2026-11-25 02:20 CET · aia review 89: FE-126 target architecture and FE-127 order read for my field; HD rule catalogue v1: pause counted as working time costs one shift per full-time week and lowers the automation degree (AUT-207, medium); dated day-off wishes must not travel as absences (AUT-208, medium); HD-3c text → rules controls (AUT-209, medium); HD-3d: the solver orders, the model explains (AUT-210, medium); HD-3b fairness and weight-profile reports at home level (AUT-211, low); HD-3a slice 2d wish-conflict refusal supported

**Read:** `recovery/main` at `5df5b2d`. Since review 88 (#1731 → `243ebe7`), these were merged: #1733 FIX-ART1, #1732, #1734, #1735, #1736 (`docs/engineering/HD_RULE_CATALOGUE.md` v1), #1737, #1738. New founder decisions: FE-126 (target architecture «Das Rechenwerk plant, die Heimleitung entscheidet, die KI hilft», measures, packages), FE-127 (final order HD-3a → HD-3s → HD-3b → INTAKE-E2E → HD-3c → HD-3d; start weights «Messen, dann wählen»; split-shift rules). *Active now* (PO 23:39): Block HEIM-DP, HD-3a (#1729, draft) active, contract `HD.md` §5b unchanged. Code read on `origin/feature/hd3a` `d2696ac` (slice 2d, wishes per person; `eng` report 7147489306: `ci` 45509197457 green as stated there, I did not read the job logs). Brief `HD.md` §5c. I ran no NAVORA test and did not touch the live project. I chose no provider and moved no data. Blueprint V3.2 and Handbook V2.2: nothing new in my field (§3, §5.3, §6.3); FE-126 (3) matches Engine 2's rule «explanation only from engine data».

**FE-126 against my field (Engines 1 to 3, AI stages):**
- **Label check:** Greedy and HiGHS are fixed rules; HD-3c and HD-3d texts are a connected model only after AI1 step (b), with a test substitute before (`HD.md` §5c). No model plans. This is the design order I ask for (rule first, agent at the edge, people decide). IMPLEMENTED on the branch for HD-3a; PLANNED for the rest.
- **Automation degree = AUT-202 M1b:** FE-126 (4) defines «unverändert übernommene ÷ alle besetzten Dienste». That is the companion denominator AUT-202 asked for, so the «solver fills only easy cells» risk is covered by the founder's own measure. AUT-202 stays open for the cut-off and the gap count; `HD.md` §5c places it in HD-3b.
- **Three checks (solver, `verifyDraft`, database under person lock):** supported. A model in HD-3c/HD-3d can never be a fourth path around them (AUT-209, AUT-210).

**HD rule catalogue v1 (`eng`, #1736), automation reading:**
- **K1 (pause counted as working time):** `eng` measured on `e509c95` (local probe, not checked in): one 100 % person gets at most 4 early shifts of 510 min in a 42 h week; the fifth becomes a gap `pensum_full`. Each such gap is a cell the lead fills by hand or orders externally, so it lowers the automation degree and adds hand steps, with no safety gain (the pause is not work). I support `eng`'s proposal (pause per shift type as an input of the home; pensum minutes = span − pause; minimum pause as a hint for `lca`) (AUT-207). Decision: founder (K1, OPEN).
- **K2 (hard weekly cap), K3 (input limits wider than the law), K4, K6:** owners already named (founder/PO, `lca`, `cra`). No finding from me: I invent no threshold. K6 is a clinical rule (D-27), not an automation choice.
- **HD-3s («zählen, nicht erzwingen»):** the daily target is a hint, never a block or a confirmation step (S-3, P4). Lean at equal safety. Only condition from my side: the hint asks for nothing (no acknowledge button), as P4 says.

**HD-3a slice 2d (wishes, `d2696ac`), pre-read, not a gate (draft):**
- A wish never makes a person permitted; unmet wishes carry a reason from a fixed list; no free text, no reason column. Matches FE-125 and AUT-203's privacy line.
- **Wish conflict refused at entry (`wish_conflict`):** this removes the hint the catalogue §4.4 proposed and prevents contradictory data. I support it: one fewer thing for the lead to read, at equal safety. Confirmation is the PO's (`eng` asked).
- **Recurring weekdays only:** a row is an ISO weekday. A dated day-off wish (one date this month) has no place in the model on `d2696ac` (AUT-208).

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-207 | Planning (nursing-home ward): pensum limit R-h (home lead) | IMPLEMENTED on `feature/hd3a`: R-h counts the whole shift span, pause included. Catalogue K1, measured by `eng` on `e509c95`: 100 % person, 42 h, early 07:00–15:30 → max 4 shifts per week; 3 of 7 test demands became gaps `pensum_full`. Every such gap is one hand assignment or one external order for the lead (estimate: one hand step per full-time person per week where 5 shifts are planned). | **Rule, stage 0:** pause minutes per shift type as data of the home; pensum minutes = span − pause (`eng` proposal K1). Until the founder decides, the stricter rule stays, and every M1/M1b report lists gaps with reason `pensum_full` as their own count, so the K1 effect is visible and not read as solver weakness. Minimum pause stays a hint until `lca` reads Art. 15 ArG. | L | Stage 0; gate founder (K1), `lca` (pause reading before real data) | On the 60-person synthetic home: count of `pensum_full` gaps and automation degree before and after the pause field (same month, same demand) | medium | — |
| AUT-208 | Planning: a staff member's wish for one dated day off (home lead, staff member) | IMPLEMENTED on `d2696ac`: `institution_staff_wishes` holds ISO weekdays only. A dated wish («frei am 12.») has no field. The nearest field is an absence, which is P0 (R-d): never planned, even when the shift is needed. Entering a wish as an absence turns a wish into a hard rule against FE-125 (2) («immer Wunsch») and makes gaps that are not real. | **Rule, stage 0:** a dated wish type (`off` or `work` on one date) in the same table and command, same P2 order and same unmet-wish reasons; an absence stays only for real absences. Scope and package: PO (HD-3a or HD-3b). If not in HD-3a, the ready report names the limit so no lead keys a wish as an absence on staging. | L | Stage 0; gate `po` (scope), `uxa` (entry), `lca` (staff data before real data) | Synthetic home: a dated off-wish yields an unmet-wish reason when the cell needs the person, never a gap; count of absences of type «frei/Kompensation» used for wishes (target 0, team level) | medium | — |
| AUT-209 | Planning: HD-3c «Text in eigenen Worten → strukturierte Regeln» (home lead confirms) | PLANNED (FE-126 (3), `HD.md` §5c), after AI1 step (b). The rules it writes are P1 mandatory rules of the home: a wrong parsed value changes every later plan. | **Agent at the edge (unstructured input), draft for a named confirmer:** (i) the model proposes values only for the typed parameters that exist (R-b to R-h, R-q, W-1/W-2, later S-1 to S-3, F-1), never a new rule type; (ii) each proposal is shown as a change against the current setting with its source sentence; (iii) one confirmation per changed rule, no accept-all; (iv) a value outside the stored input range or under a K3 legal hint is never proposed silently (warning as today); (v) the confirmed setting goes through the same command and audit as a typed one; (vi) correction rate per parameter and the AI1 stop rule; (vii) synthetic evaluation set with negations, units («h» vs «Min.»), and conflicting sentences before any model call; synthetic homes only (D-35 A). | L (G where a rule touches the grade mix R-q, `cra`) | Stage 1, synthetic only; gates `aia`, `cra` (R-q), `lca` (provider, FE-120 (2)), `uxa` | Synthetic evaluation: share of parameters right without correction; count of proposals outside the parameter set (target 0) | medium | — |
| AUT-210 | Planning: HD-3d absence re-planning, «Rechenwerk rechnet 2–3 Optionen, KI ordnet und erklärt» (home lead decides) | PLANNED (FE-126 (3)). The solver already scores each option by its penalty objective (HD-3b). A model that reorders them adds a model call, an evaluation and a second order that can disagree with the objective, with no patient-care benefit shown for the reordering itself. | **Challenge of the form, keep the intent:** the solver orders the options by its objective (rule, deterministic, testable); the model only writes the explanation, from solver data only (what changes, who is moved, which wishes are lost), and may never add, drop or reorder an option. Every option passes `verifyDraft` before it is shown. If the founder wants a model order, it is shown next to the solver order, labelled, and measured. | L | Stage 0 for order; stage 1 synthetic for text; gate founder via `po` (form), `uxa` | Synthetic absence cases: options shown = options verified (target 100 %); time from absence entered to decision (measured, synthetic) | medium | — |
| AUT-211 | Planning: HD-3b three weight profiles and fairness measure (founder chooses; `eng` measures) | PLANNED (FE-127 (2)). Fairness is a distribution over persons (weekends, unmet wishes). A report table per named person would be a per-person view the operating model does not need for the choice. | **Monitor, stage 0:** the profile comparison reports home-level figures only: wish fulfilment share, spread of weekends and unmet wishes (min, max, median over persons, no names), count of changes against the last plan, gaps, runtime. The lead still sees each person's own plan in the planning screen (planning data, not a measure). | L | Stage 0; gate founder via `po` (choice), `lca` (staff data before real data) | The three-profile report contains no person identifier; same figures reproducible in CI on the 60-person home | low | — |

**Closed with evidence:** none this run. AUT-202 partly met by FE-126 (4) (denominator); stays open (cut-off, gap count, HD-3b).

**Stage tracking:** unchanged. Stage 1 for synthetic data only (AI1 step (a) merged, model path not accepted, step (b) after AI1-F1); stage 0 for real data. Missing for any model use in HEIM-DP: AI1 step (b) accepted, `lca` provider terms (FE-120 (2)), synthetic evaluation sets for HD-3c/HD-3d (AUT-209, AUT-210). No model has run anywhere.

**Bottleneck map:** not due (v5; next refresh 2026-12-01). Rank unchanged; FE-126 targets the nursing-home planning bottleneck (≥ 80 % of planning work, founder target; recoverable lead time UNKNOWN until a person times a plan, AUT-202).

**Comments:** #1729 (AUT-207, AUT-208, slice 2d support). No `high` finding, so no new issue.

---

## 2026-11-24 20:20 CET · aia review 88: HD-3a #1729 pre-read on `0c79ae8` (no gate line: draft); FE-125 measure M1/M2 needs an assignment provenance and a second denominator before slice 3 (AUT-201, AUT-202, medium); wishes typed by the lead support the PO's HD-3c hypothesis (AUT-203, low); FE-122 INTAKE-E2E pre-read: one Engine 1, the team's take, extraction controls (AUT-204, AUT-205, medium); D-15 C override form (AUT-206, low); AUT-54, AUT-194, AUT-197 closed by the AI1 merge

**Read:** `recovery/main` at `09388e4`. Since review 87, these were merged: #1697 AI1 (`2e4d5d8` → `2f2d785`, step (a), not accepted), #1717 to #1722, #1724, #1725, #1727, #1728 (CodeQL fallback), #1730. New founder decisions: FE-117 (HD-3a content), FE-118 (AI1 scope freeze; AUT-200 and open review points to AI1-F1), FE-119, FE-120 (HD-3a start, absence types incl. «Kompensation», `lca` provider terms before the production key), FE-121 (D-15 option C), FE-122 (INTAKE-E2E, #1726), FE-123 (HD-3a master data), FE-124 (founder questions in choice form), FE-125 (planning automation goal ~80 %, person rules always wishes, measures M1/M2, `aia` named for measure and labels). *Active now* (PO 19:39): Block HEIM-DP; AI1 waits for AI1-F1 and step (b); HD-3a (#1729, draft) active; next HD-3c per FE-125. Code read on `origin/feature/hd3a` `0c79ae8`: migration 0171 (header and function list), `src/features/home-plan/draft.ts` (header, types, rule list R-a to R-h). Brief `HD.md` §5a, §5b with PO additions 14:39, 15:39, 16:39, 19:39. `private.screen_order_reach` (BK-b1) header for FE-122. I ran no NAVORA test and did not touch the live project. I chose no provider and moved no data. No personal or health data.

**HD-3a #1729 (pre-read, not a gate: draft, slices 3 to 5 not built):**
- **Label check:** the solver is a pure function with no model, no clock and no randomness; `DRAFT_MARK = "Optimierung (feste Regeln)"` and the working-time mark are constants (IMPLEMENTED on the branch). The draft never writes; the lead takes it over with one command (slice 3, PLANNED). This matches FE-125 (1): the optimiser plans, no language model writes the plan.
- **Design order (eliminate → rule → monitor → agent → people):** the plan is a rule result; the lead's judgement is one takeover per plan, not a per-shift approval (my FE-114 form duty, review 87). Nothing to challenge in the contract as written: the hand-assignment warning saves and audits without a second approval, and absence and double booking stay blocked (safety, not administration).
- **Measure M1/M2 (FE-125 (4); §5a «Werte und Messverfahren definiert `aia` mit `eng`»):** M1 can only be read from data if each assignment knows that it came from a draft and whether it was changed since. On `0c79ae8` a `DraftRow` is `{date, station_id, shift_type_id, staff_id}` with no run reference, and `institution_apply_draft` is not built yet. This is the moment to add it (AUT-201). The founder's M1 also rises when the solver fills fewer cells; it needs a companion denominator to show «share of the planning work» (AUT-202).
- **Wishes (FE-125 (2), 19:39 contract):** only `lead` and `planner` write them, so a staff member tells the lead and the lead types. The PO already named the leaner path for HD-3c (members enter their own wishes on `/field`, 1939-po value check). I support it from the automation side (AUT-203); not a condition of HD-3a.

**FE-122 INTAKE-E2E (#1726; PO 17:39 cut IE-1 deterministic, IE-2 model after AI1-F1 and step (b)), pre-read for the brief, my field Engine 1 and extraction:**
- **Engine 1 exists (IMPLEMENTED, BK-b1/BK-b2/BK-c):** postcode distance and the team's own reach (AUT-117, `screen_order_reach`, reason `no_service_area`), per-member level and activity eligibility (CGR-204 (a), CGR-216), offer rows with reasons (`team_order_offers`, ADR-201), and the take (`take_order`, the team decision under FE-039/FE-074). A second «PLZ + available HF/FH» filter for the intake would be a parallel rule set with its own drift; IE-1 should feed the same screening (AUT-204).
- **«1-Klick-Übernahme»:** the leanest form at equal safety is the team's take of the offer, which already writes the visit from the take (BK-e1b). Whether the first visit is binding or a proposal is OPEN (PO 17:39 (d)); from my side the take is the team's decision, so the click is the decision, not an extra approval.
- **IE-2 extraction (stage 1, synthetic only):** the issue's guard «missing value stays `null`, never invented» is a control I support. The AI1 controls carry over, plus the ones extraction needs (AUT-205).

**D-15 option C (FE-121):** a team override of the catalogue default needs an audited reason and an RN countersignature. That is a founder and Clinical Owner rule; I challenge its form, not its existence (AUT-206).

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-201 | Planning (nursing-home ward): takeover of an HD-3a draft and later hand changes (home or ward lead, planner) | PLANNED: `institution_apply_draft` (slice 3) not built; `DraftRow` on `0c79ae8` carries no run reference; FE-125 (4) asks `eng` to report M1 after every package. Without a stored origin M1 is a hand count from screenshots or the e2e script. | **Rule, stage 0:** the apply command writes one run record (run id, period, station, count of draft rows, count of gaps, solver duration, actor) and stamps each inserted assignment with that run id; a later hand change, move or removal of a stamped assignment keeps the stamp and writes the existing audit event, so «unchanged» is a query, not a judgement. Removing the stamp on a hand change is a defect. HOW is `eng`'s (column or event list). Team level only: no per-lead or per-person view of changes. | L | Stage 0; gate `eng` (HOW), `aia` in the HD-3a window (measure) | pgTAP: apply stamps every inserted row with one run id and writes one run record with the counts; a hand reassignment of a stamped row is countable as changed; a hand assignment never carries a run id; a read-only M1 query on the synthetic home returns the same figure as the e2e script | medium | — |
| AUT-202 | Planning (nursing-home ward): measure M1/M2 of FE-125 (`eng` reports, `aia` defines with `eng`) | FE-125 (4): M1 = share of automatically created shifts the lead keeps unchanged; M2 = time per month plan on the synthetic home. Neither has a cut-off, a companion denominator or a named protocol for who plays the lead on synthetic data. A solver that fills only easy cells scores a high M1 with little work done. | **Monitor, stage 0:** report three figures per package, same synthetic home and month: **M1** (founder wording) unchanged stamped shifts / stamped shifts; **M1b** unchanged stamped shifts / all shifts in the plan at the cut-off (share of the plan NAVORA did); **gaps left** with reasons. Cut-off: plan state when the planned month starts (proposal; `eng` may name a technical equivalent for the e2e run). **M2:** solver and apply durations (measured) plus the count of hand steps after takeover (measured); the manual baseline is the count of single assignments for the same month in the HD-1 path (count, not minutes). Human minutes stay UNKNOWN until a person times a plan (founder walk). Every figure carries «Simulation, synthetische Daten»; the 80 % is the founder's target and is not reported as reached on a scripted lead. | L | Stage 0; gate `eng`, `po` (report form) | `eng`'s ready report for HD-3a shows M1, M1b, gaps, solver ms, apply ms and hand steps for the synthetic test home, each with its source (query, e2e timestamp) | medium | — |
| AUT-203 | Planning: entering a staff member's wishes (fixed days, days off) (home lead, planner; staff member) | PLANNED in HD-3a: writes only by `lead`/`planner` (19:39 contract); the member's wish travels by word to the lead, who types it (one relay per wish, estimate). Wishes are never mandatory, so the member's own entry carries no safety risk to the plan. | **Eliminate the relay (HD-3c or later, when institution staff have an account):** the member enters and withdraws her own wishes; the lead sees them in the plan; no approval step because a wish never breaks a rule. Supports the PO's 19:39 hypothesis. No free-text reason (no health data), as in HD-3a. | L | Stage 0; gate `po` (scope), `lca` (staff accounts before real data), `uxa` | Share of wishes entered by the member herself versus by the lead (team level, synthetic home) | low | — |
| AUT-204 | Referral → Matching → Team decision (INTAKE-E2E IE-1: hospital, team) | FE-122 names «PLZ + verfügbare HF/FH für KLV A/B» as the matching and «ein Klick eröffnet Dossier, disponiert den Erstbesuch». Engine 1 is IMPLEMENTED (BK-b1/b2/c: reach, distance, member eligibility, offer reasons, take). | **Eliminate a second rule set:** IE-1 turns the intake into the same order or case input that Engine 1 screens (`screen_order_reach`, `order_member_step`, `team_order_offers` reasons); the team's reach is the team's own (AUT-117). The one click is the team's **take** of the offer (FE-039, FE-074) and the first visit follows from the take as in BK-e1b. Reasons shown are Engine 1's reason codes, not new text. No ranking by a model in IE-1. | L (G for the J1/J3 fields, `cra`) | Stage 0 for IE-1; gate `po` (brief), `cra`, `uxa` | IE-1 brief names one screening path; pgTAP: an intake for PLZ 4052 yields the same offer rows as an equivalent order; a team outside reach gets no offer, with reason; the click writes a take, not a second dispatch | medium | — |
| AUT-205 | Referral: model extraction of J1/J3 from a discharge text or PDF (INTAKE-E2E IE-2; hospital or team confirms) | PLANNED after AI1-F1 and AI1 step (b) (PO 17:39 (b)). AI1 controls exist for the report draft (budget, kill switch, prompt pin, fail closed, ledger, stop rule). Extraction adds controls AI1 does not have. | **Agent at the edge (unstructured input), draft for a named confirmer:** (i) every extracted value carries its source span (page and text) and the label «KI-Vorschlag (Modell), bitte prüfen»; (ii) `null` stays empty and is marked, never filled from another field; (iii) no accept-all on J1 safety items (treating physician, emergency contact, access) and on J3 orders and measures: one decision per field; (iv) the catalogue entry is chosen only from the Fedlex list (D-15 C), the model never writes a KLV category; (v) correction rate per field and stop rule as in AI1; (vi) evaluation on a synthetic set with known values, including absent, contradictory and negated values, before any staging model call; (vii) synthetic documents only (D-35 rule A). | G | Stage 1, synthetic only; gates `aia`, `cra`, `lca` (D-35, provider terms FE-120 (2)) | Synthetic evaluation: share of fields correct, share of invented values (target 0, measured), share of `null` kept; correction rate per field in the ledger | medium | — |
| AUT-206 | Care plan / billing preparation: override of the D-15 catalogue default (team, RN countersignature) | FE-121 (3): override only with an audited reason and RN countersignature. Not built (PO 17:39 (c): option C not built today). A separate countersignature queue would add one coordination step per override. | **Simplify the form, keep the rule:** the countersignature rides the RN review the team already does (D-10 A countersignature of the report, or the care-plan confirmation), one confirmation with the default, the chosen entry and the reason visible; the reason is picked from a list plus optional text; no separate approval list, no per-person view of overrides. | G | Stage 0; gate `cra`, Clinical Owner (form), `uxa` | Count of separate confirmation steps per override (target: 0 beyond the existing RN step, team level) | low | — |

**Closed with evidence:**
- **AUT-194** (stop carry-over) and **AUT-197** (proposal bound to a settled reservation): merged with #1697 (`2f2d785`; migrations 0168, 0170; pgTAP 167, 170). CI on `2f2d785` green per the PO record (db 6629 tests PASS, e2e 215 passed); I did not read the job logs.
- **AUT-54** (#912, DOC-AI scoped to unstructured input): AI1 is merged at step (a) with the model on the carer's own sentences only, the rule draft from recorded facts unchanged. One closing comment on #912; closing the issue is the PO's.

**Unchanged:** AUT-188 (#1679, high) open, not placed. AUT-200 and the residuals of AUT-196, AUT-198, AUT-199 go to AI1-F1 (FE-118). AUT-190 to AUT-192 are AI1 items 3 to 5 (AI1-F1).

**Bottleneck map:** v5 (review 85) stands; next refresh 2026-12-01. FE-125 turns the planning row (nursing-home ward, monthly plan) from an estimate into a measure on synthetic data once AUT-201 and AUT-202 are in the HD-3a report.

**Stage tracking:** stage 0 for real data, stage 1 for synthetic data only. AI1 merged at step (a); status «regelbasiert, keine KI» (test substitute). Missing for step (b): AI1-F1 items, the evaluation run (n = 60), `lca` provider terms (FE-120 (2)), the founder's Render values (UNKNOWN), a model-on smoke, `ci-repeat` 10/10. HD-3a and IE-1 need no stage: fixed rules.

**FE-079:** my sign-off on #1279 (2026-11-14, reservations AUT-127, AUT-129) stands; not repeated (no Blueprint change in my field).

**Issues and comments:** no `high` finding, so no issue. Comments: #1729 (AUT-201 to AUT-203), #1726 (AUT-204, AUT-205), #912 (closure evidence).

**Measured versus estimated:** nothing here measures care work. The relay step in AUT-203 is an estimate. Code facts are readings of `0c79ae8` and `09388e4`; CI states are the PO's and `eng`'s readings, not mine.

---

## 2026-11-24 14:24 CET · aia review 87: AI1 #1697 re-read on `2e4d5d8` (no gate line: draft); AUT-197 met on the branch (migration 0170, pgTAP 170), except the model id, which the session still names (carried to AUT-196); CI fake provider reviewed: guarded and labelled, but its rows must never feed a measure (AUT-200, low); FE-114 noted for my challenge duty; SEC-DEP1 #1713 outside my field

**Read:** `recovery/main` at `9b00b6a`. Since review 86, these were merged: #1703 (review 86), #1701 AN2-F1, #1704 (`csa`), #1707 (D-10 decided), role docs and PO cycles #1702, #1706, #1708, #1709, #1711. New founder decisions: FE-114 (FE-039 applies to `/team` and `/field`; `/heim` is outside, and the home or ward lead confirms there), FE-115 (D-14: fee basis F3, F1/F2 prohibited, surplus S1 then S4, level OPEN), FE-116 (SEC-DEP1 named security fix beside AI1). Blueprint V3.2.85/3.2.86 changes only §1.6 (FE-114 scope sentence) and the D-14 row of Kap. 12; nothing in my field (§3, §5.3, §6.3). *Active now* (PO 13:39): Block HEIM-DP, package AI1 (#1697, draft), SEC-DEP1 beside it. #1697 moved from `20e81b3` to `2e4d5d8`: `8ce4f89` (R7/AUT-197, migration 0170), `9f8bada` (ADR-227 addenda), `ef5d742` (CI fake provider, pgTAP 166 settle after switch-off), merge `76fe913`, `2e4d5d8` (pgTAP clock fixture). `eng` reports `ci` 45384831186 on `2e4d5d8` green from the job logs (db 6629 tests PASS, e2e 215 passed, 7130420178); I did not read the job logs. Code read on `origin/feature/ai1`: migration 0170, pgTAP 170 (24 assertions, names only), `ci-fake-provider.ts`, `config.ts` diff, `report-draft-command.ts` (record call). New PR #1713 SEC-DEP1 (draft): `package-lock.json` only, dev tooling. Bottleneck map v5 is from review 85; next refresh 2026-12-01. I ran no NAVORA test and did not touch the live project. I chose no provider and moved no data. No personal or health data.

**AI readiness of #1697 (§8), code reading on `2e4d5d8`:**
- **AUT-197: met on the branch for the reservation binding.** `record_report_draft_proposal` now takes the reservation id; it refuses a missing reservation, one of another report, an unsettled or non-`ok` one, a used one (one proposal per reservation, unique `proposal_id`) and an unversioned one; the ledger takes `agent_version` from the reservation, stamped by `reserve_report_draft_call` from the digest it checked. The 4-argument form is dropped in the same migration. LEAVE1 is called first. pgTAP 170 names each of these cases, including «both lines carry the version the call was reserved under, not the version current at record time». This is my proposal. It closes on the merge.
- **Residual (not a new finding):** the **model id** is still named by the caller (`p_model`, from the app's `draft.modelId`, sent under the user session) and stored on the reservation at record time, not at reservation. The residual limit is the one `eng` names for settle (OPEN, ADR-227 addendum 03:30 (2)): a malicious signed-in performer can label up to two proposals per report version with any valid model id. Today it changes nothing (one model id at a time, no model connected). It matters when AUT-196 keys the window by model id: the key must then come from the server (reservation, from the configured provider) or from the server-only identity. I carry this into AUT-196 rather than reopen AUT-197.
- **CI fake provider (ADR-227 addendum, `eng` F1 to F6):** IMPLEMENTED on the branch. Guard: `GITHUB_ACTIONS=true`, `RENDER` unset, local stack URL exactly (http, 127.0.0.1 or localhost, port 54321, no credentials); otherwise its own reason `ci_fake_outside_ci`, and `/api/version` says `misconfigured`, which the smoke treats as red (F1 answered). Label «Testersatz (kein KI-Modell), CI»; output quotes recorded facts and segments only, each citing itself (no invention by construction); a counter file that cannot be written fails the call. This is the honest form FE-088 (4) and FE-090 (4) ask for. Open point: AUT-200 below.
- Items 3 (AUT-168 purpose measure) and 4 (n = 60 evaluation set, reference per note, content `cra`): OPEN, not on the branch. Item 5 (price row): NULL, fail closed; `lca` reading OPEN.
- **Gate line:** none yet; #1697 is a draft without `Paket prüfbereit:`. My conditions for a supporting AI1 line stay: AUT-194 and AUT-197 met on the head that is offered; AUT-190/AUT-191 set and AUT-168 measure built or a recorded PO/`cra` decision on their order before step (b) (model on).

**Automation and challenge review:**
- 0170 and the CI fake add no tap, field or approval for the carer or the team. A refused record leaves the carer with the draft on screen and the rule fallback; nothing is lost.
- **FE-114 (scope of FE-039):** for my challenge duty, home or ward lead confirmation of a plan in `/heim` is by design (founder) and is not challenged as hierarchy. My duty there stays the form: a lead confirmation of a planning proposal should be one confirmation per plan with the reasons visible, not a per-shift approval chain. HD-3 (AI planning proposal in `/heim`) is not yet briefed; I will review it when it is. In `/team` and `/field` FE-039 stands unchanged: Engine 1 and Engine 2 propose, the team decides.
- **FE-115 (D-14):** F3 per FTE from confirmed working time. From my side: the FTE basis must come from the working time the system already records (visit and shift records confirmed by the member), not from a separate monthly declaration; that is a rule, no new form. No finding now (no FEE1/J7 work, fee level OPEN).
- **SEC-DEP1 #1713:** lockfile only, dev tooling (`@typescript-eslint/*` 8.66 → 8.74, `minimatch` 10 → 11 transitive, `brace-expansion`, `js-yaml`, `semver`). No care workflow, no AI path. Outside my field; no finding. I support the PO's challenge note (grouped, continuous dependency updates instead of a backlog): it removes recurring coordination work at equal safety.
- **Challenge duty:** none raised.

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-200 | Documentation: evaluation, stop rule and AUT-168 figures of the report-draft model (`eng` writes the run and ready reports; `cra` owns the stop) | IMPLEMENTED on the branch (`ef5d742`): the CI fake takes the full model path (reserve, call, settle, record) and writes ledger rows with `agent_key = 'report_draft_model'` and model `ci-fake`; its token usage is «chars / 4, a CI fixture value, not a measurement» (source comment), yet it is settled like any call, so `cost_basis` reads `measured_tokens`. Today these rows live only in the local CI database. The rule that keeps them out of every measure is a guard in `config.ts`, not a rule on the measures. | **Rule, stage 1:** every measure of the model reads only rows whose model id is not `ci-fake` (stop-rule window, correction-rate view, evaluation run report, AUT-168 arm comparison, AUT-199 cost figures); the settle of a `ci-fake` call is labelled as a fixture (for example `cost_basis = 'fixture'`) rather than `measured_tokens`. On a deployed database a `ci-fake` row is a red finding of the smoke. HOW is `eng`'s; it fits AUT-196 (window key includes the model id). | L | Stage 1 synthetic only; gate `eng`, `cra` (stop window) | pgTAP: a `ci-fake` proposal does not move the stop-rule window or the correction rate of a real model id; settle of a `ci-fake` call is not `measured_tokens`; the run report lists 0 `ci-fake` rows | low | — |

**Closed with evidence:** none closed this run. AUT-194 and AUT-197 are met on the branch (`2e4d5d8`; pgTAP 167, pgTAP 170; CI green per `eng`'s job-log reading) and close when #1697 is merged.

**Unchanged:** AUT-188 (#1679, high) open, not placed. AUT-190 to AUT-192 are AI1 items 3 to 5 (OPEN). AUT-193, AUT-195, AUT-198, AUT-199 as in reviews 85 and 86. AUT-196 now also carries the model-id residual named above. AUT-54 (#912) closes when AI1 is merged.

**Stage tracking:** stage 0 for real data, stage 1 for synthetic data only. No model has been called anywhere («no connected model has run», `eng` 13:12). AI1 entry conditions:
- PERF1 accepted, STG-SMOKE-1 merged and green: IMPLEMENTED.
- ADR-227 points 1 to 8: IMPLEMENTED on the branch; CI fake on the model path IMPLEMENTED on the branch; the `misconfigured` word is unit-tested (`tests/unit/ai1-ci-fake.test.ts`); no smoke or e2e file on the branch checks it yet (PLANNED, `git grep` on `2e4d5d8`).
- AUT-167, AUT-194, AUT-197: IMPLEMENTED on the branch.
- AUT-168 measure, AUT-190 evaluation set, `lca` terms and price reading: OPEN.
- Render values set by the founder: UNKNOWN (never read).

**FE-079:** my sign-off on #1279 (2026-11-14, reservations AUT-127, AUT-129) stands; not repeated (no Blueprint change in my field).

**Issues and comments:** no `high` finding, so no issue. One comment on #1697 (AUT-197 met, model-id residual, AUT-200).

**Measured versus estimated:** nothing here measures care work. Code facts are readings of `2e4d5d8`; CI states are `eng`'s job-log readings, not mine. I ran no NAVORA test.

---

## 2026-11-24 08:21 CET · aia review 86: AI1 #1697 re-read on `20e81b3` (no gate line: draft); AUT-194 met on the branch (stop carry-over, migration 0168, pgTAP 167); the stop rule counts ledger rows that no reserved call produced (AUT-197, medium, supports `eng` R7); a «cleared» event lifts every carried stop, whatever it was written for (AUT-198, low); bounded and reserve rows are not measurements, and the kill switch claim names in-flight calls (AUT-199, low)

**Read:** `recovery/main` at `6fdcc55` (unchanged since review 85, which is still open as #1703; this section continues it). #1697 moved from `d5912c6` to `20e81b3`: `27082db` (AUT-194, R1, migration 0168), merge `34bc0e8`, `20e81b3` (R3, R4, migration 0169). `eng` code readings R3 to R9 on #1697 (04:2x to 08:2x). Check runs on `20e81b3` all `success` (read from the API: `app`, `db`, `e2e`, `ui-screenshots`, `staging` of `ci` 45332368875; I did not read the job logs; `eng` reports one `db` re-run after a container exit before any migration, 7123185004). Code read on `origin/feature/ai1`: `private.report_draft_model_closed.sql`, `public.settle_report_draft_call.sql`, migrations 0151 (`record_report_draft_proposal`), 0166 (switch events), 0169, pgTAP 167. No Blueprint, Handbook or FE change. Bottleneck map v5 is from review 85 (this morning); next refresh 2026-12-01. I ran no NAVORA test and did not touch the live project. I chose no provider and moved no data. No personal or health data.

**AI readiness of #1697 (§8), code reading on `20e81b3`:**
- Contract item 1 (ADR-227 points 1 to 8): reservation, caps, kill switch, `max_tokens`, refusal before reservation IMPLEMENTED on the branch; settle token bounds added (0169). e2e with a fake provider and the smoke label path: PLANNED (`eng` 7123185004).
- Item 2 (AUT-167): met on the branch (review 85).
- **AUT-194: met on the branch.** `report_draft_model_closed` judges every earlier prompt version on its last window (ending at the next registration) and returns `stop_rule` until a «cleared» switch event (all organisations or this one) dated at or after that end. pgTAP 167 covers: v1 stop carries to v2 (gate and reservation closed, nothing counted); v1 below the stop leaves v2 open; carry across v3 without decided lines; an earlier clear and another organisation's clear do not lift; a clear at the window end lifts. This is my proposal; the condition for my AI1 line is met on the branch and the finding closes on the merge.
- Item 3 (AUT-168 purpose measure) and item 4 (n = 60 live evaluation set, reference per note, content `cra`): OPEN, not on the branch (no file names them; `s2-cases.ts` is still the control set).
- Item 5 (price row): NULL, fail closed (IMPLEMENTED); dated reading `lca` (OPEN).
- New: AUT-197 to AUT-199 below.

**Automation and challenge review:** 0168 and 0169 add no tap, field or approval for the carer or the team; a refused or bounded call still gives the carer the rule draft or the model draft. `eng` R6 (per-organisation day share) and R9 (reserve at the bound) are money and availability questions for `po`/`eng`; I add nothing from the measure side beyond AUT-199. **Challenge duty:** none.

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-197 | Documentation: stop rule and correction rate of the report-draft model (carer confirms lines; `eng`, `cra` own the stop) | IMPLEMENTED on the branch and on `recovery/main` (0151, unchanged by AI1): `record_report_draft_proposal` is granted to `authenticated`, checks only the closed-check and its own key, and takes **no reservation**. `aig1_window_stats` counts every `ai_suggestions` row of the agent in the window. So model-labelled lines can be recorded and decided with no provider call behind them, and they move the stop rule both ways (`eng` R7, 7124760585; confirmed by my reading of 0151 lines 157 to 212). With no model connected the effect is nil; from step (b) on, the stop rule is the patient-safety stop of a real model, and my AUT-195 (measures from settled rows) does not cover the ledger. | **Rule, stage 1: supported as `eng` wrote it.** A proposal needs a reservation of the same report, settled `ok`, with no proposal yet (one proposal per reservation); `agent_version` **and model id** are stamped from the reservation, not from the caller (this also gives AUT-196 its key for free); the 4-argument form is dropped in the same migration. The stop rule and the correction-rate view then count only reservation-bound lines. Residual limit while settle runs under the user session: at most two fabricated proposals per report version, counted against the day cap; the server-only identity stays the full fix (`po`). | G (report content) | Stage 1 synthetic only; gate `cra` (stop semantics), `po` (in AI1 or a named condition before step (b), model on) | pgTAP: record without reservation → refused; unsettled or non-`ok` reservation → refused; second proposal on one reservation → refused; `agent_version`/model from the reservation; closed-check and LEAVE1 kept | medium | — (condition for my AI1 line before step (b), or a recorded PO/`cra` decision) |
| AUT-198 | Documentation: lifting a carried stop (`eng` and `cra` write a switch event) | IMPLEMENTED on the branch (0166, 0168): every «on» event has reason `cleared` (`check (off or reason = 'cleared')`), and the AUT-194 loop accepts **any** `cleared` event after the window end. A `cleared` written to end a manual or cost switch-off therefore also lifts a stop-rule carry it was not written for. «Clearing needs `eng` and `cra`» is a table comment, not a check. | **Rule, stage 1, follow-up after the AI1 merge (not a merge condition):** a `cleared` event names what it clears (for example `clears in ('manual','stop_rule','evaluation_failed')`, or the version it clears); the AUT-194 loop accepts only `stop_rule` clears; the note states who cleared (role, not person). HOW is `eng`'s. | G | Stage 1; gate `cra`, `po` (follow-up order) | pgTAP: a `cleared` for `manual` after the window end does not lift a carried stop; a `cleared` for `stop_rule` does | low | — |
| AUT-199 | Documentation: honesty of the AI1 measures and claims (evaluation run report, AUT-168 arm comparison, ready report; `eng`) | IMPLEMENTED on the branch: since 0169 a settle has `cost_basis` `measured_tokens`, `bounded` (reported input above 2 × reserve, charged at the bound) or `reserve` (nothing measured). The kill switch is read at reservation; a call reserved before the switch event finishes (`eng` R8, up to the 30 s timeout). | **Monitor, stage 1:** token, cost and latency figures in the evaluation report and in AUT-168 use only `measured_tokens` rows and show the count of `bounded` and `reserve` rows beside them (a `bounded` row is a reported number, not a measurement). The ready report and the e2e claim say «0 provider calls for every request that starts after the switch event commits» (supports R8 as written). The R4 worst-case case (4,000 non-Latin characters) is part of the evaluation run and its `input_tokens` is labelled measured. | L | Stage 1; gate `eng`, `lca` (counts-only rows) | the run report lists the three `cost_basis` counts; the e2e text names in-flight calls | low | — |

**Closed with evidence:** none closed this run. AUT-194 is met on the branch (`20e81b3`, pgTAP 167, checks green per the API) and closes when #1697 is merged.

**Unchanged:** AUT-188 (#1679, high) open. AUT-190 to AUT-192 are AI1 items 3 to 5 (OPEN). AUT-193, AUT-195, AUT-196 as in review 85 (AUT-196 is served by AUT-197 if the model id is stamped from the reservation). AUT-54 (#912) closes when AI1 is merged.

**Stage tracking:** stage 0 for real data, stage 1 for synthetic data only. No model has been called anywhere («no connected model has run», `eng` 7124760585). AI1 entry conditions:
- PERF1 accepted, STG-SMOKE-1 merged and green: IMPLEMENTED.
- ADR-227 points 1 to 8: IMPLEMENTED on the branch except e2e fake provider and smoke label path (PLANNED).
- AUT-167, AUT-194: IMPLEMENTED on the branch.
- AUT-197 (proposals bound to a reservation): OPEN.
- AUT-168 measure, AUT-190 evaluation set, `lca` terms and price reading: OPEN.
- Render values set by the founder: UNKNOWN (never read).

**FE-079:** my sign-off on #1279 (2026-11-14, reservations AUT-127, AUT-129) stands; not repeated.

**Issues and comments:** no `high` finding, so no issue. One comment on #1697 (AUT-194 met, AUT-197 to AUT-199).

**Measured versus estimated:** nothing here measures care work. Code facts are readings of `20e81b3`; CI states are read from the check-run API, not from the job logs. I ran no NAVORA test.

---

## 2026-11-24 02:19 CET · aia review 85: AI1 draft #1697 pre-read on `d5912c6` (no gate line: draft, head still moves); AUT-167 prompt pin met on the branch; a new prompt version must not lift a reached stop rule (AUT-194, medium, answer to ADR-227 addendum (ii)); `eng` R1 supported from the measure side (AUT-195); a model change mixes correction windows (AUT-196); bottleneck map v5 (weekly refresh); AUT-131 closed by HD-2

**Read:** `recovery/main` at `6fdcc55`. Since review 84 these were merged: #1692 (review 84), #1694 STG-SMOKE-1 (`4ee5b39`), role docs #1696 and #1699, PO cycles #1693, #1695, #1698, #1700. PERF1 is accepted for the simulation on `4310526` (`ABNAHMEAKTE.md` §PERF1). FE-113 is recorded (every learning is protocolled; addressed to `eng`). *Active now* (2026-11-24 00:39): Block HEIM-DP, package AI1 active, smoke hold lifted. The AI1 package contract (PO 2026-11-22 08:39) adopts AUT-190, AUT-191 (AUT-167, AUT-168) and AUT-192 as residual items 2 to 5, and names `aia` as one of four gates. Open: #1697 AI1 (draft, head `d5912c6`, `ci` 45288370211 green per `eng` 7118865208; I did not read the job log), #1701 AN2-F1 (test fix, not my field), #1702 (`eng` journal). No Blueprint, Handbook or FE change in my field.

**AI readiness check of #1697 (AI Operating Model Review §8), code reading on `d5912c6`, no test run by me:**
- Suggestion ledger, provenance per value, named confirmer, no accept-all, correction rate per agent and field: IMPLEMENTED on `recovery/main` (unchanged; see review 84).
- Reservation before every call, day and month caps, kill switch read on every request: IMPLEMENTED on the branch (0166, pgTAP 166).
- `max_tokens` 1,024 and the 4,000-character refusal before reservation: IMPLEMENTED on the branch (`ai1-limits` unit test).
- **Item 2, AUT-167 prompt pin: met on the branch.** `prompt-version.ts` hashes system prompt, temperature, answer cap and user keys. The unit test `ai1-prompt-version` is red when code, version list, migration registry and migrated version disagree (`eng` reports it shown red on a one-character change, then green). `reserve_report_draft_call` refuses another digest before anything is counted (`prompt_version_mismatch`). The stop-rule window starts at the version's registration (`report_draft_model_closed`). The two-argument reserve is dropped, so no path skips the check.
- **Item 3, AUT-168 purpose measure:** OPEN, not on the branch (no file names a measure).
- **Item 4, live evaluation set n = 60 with a reference per note:** OPEN, not on the branch.
- **Item 5, price row:** stays NULL, fail closed (IMPLEMENTED); the dated reading is `lca`'s (OPEN).
- Stop rule across prompt versions: see AUT-194. Model id: see AUT-196.

**Automation and challenge review of #1697:** the prompt pin, the refusal on a digest mismatch and the registry migration are `eng`-side controls; none adds a tap, field or approval for the carer or the team. A refused call gives the rule draft. **Challenge duty:** none.

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-194 | Documentation: stop rule of the report-draft model across a prompt version change (`eng` builds, `cra` and `eng` clear a stop) | IMPLEMENTED on the branch: the window starts at `greatest(now − window_days, registered_at of the current version)`. A new version therefore starts at 0 decided lines, below `stop_min_decided`, so a **reached** stop of the old version is lifted by the version-bump migration alone. ADR-227 addendum 2026-11-24 point 5 (ii) names this and asks `cra`/`aia`. My AUT-167 asked for a fresh window, but not for this effect; the gap is in my own proposal. | **Rule, stage 1 (database, not migration discipline):** a fresh window may never open a stop. `report_draft_model_closed` also reads the **previous** version's last window, which ends at the new registration. If the stop was reached there and no switch event after that registration clears it, the answer is `stop_rule`. A stop is lifted only by the existing switch event (`eng` and `cra`, ADR-227 point 3). `eng`'s proposal (the bump migration writes a `stop_rule` switch event) is equal in safety only if a test enforces it for every future bump; the database rule needs no such test. HOW is `eng`'s. | G (report content) | Stage 1 synthetic only; gate `cra` (stop semantics), `po` (AI1 item 2 scope) | pgTAP: stop reached on v1 → register v2 and set version → reserve `rejected`/`stop_rule`, 0 provider calls; a switch «on» event after the registration → open again; a v1 below the stop → v2 open | medium | — (gate condition for my AI1 line, or a recorded PO/`cra` decision) |
| AUT-195 | Documentation: measured values of a model call (cost cap, evaluation record, AUT-168 measure; `eng`) | `eng` R1 on #1697 (7118865208): the browser sends the idempotency key; a `duplicate` reserve answer returns the `reservation_id`; `settle_report_draft_call` is granted to `authenticated` and takes tokens from the caller. A signed-in performer can settle first with 0 tokens. | **Rule, stage 1: supported as `eng` wrote it** (no id in the `duplicate` answer, pgTAP 166 asserts it is absent). From the measure side: the evaluation run report and the AUT-168 arm comparison read tokens, latency and outcome only from rows the server settled, and the ready report labels where they come from. The optional `greatest(reserved, measured)` charge is in proportion (cap headroom only). | L | Stage 1; gate `eng`, `lca` (counts-only rows) | pgTAP: direct reserve with a used key returns no id; a settle by another session is refused or cannot lower the charge | low | — |
| AUT-196 | Documentation: stop-rule window and correction rate when the model id changes (founder sets the Render value; `eng`) | ADR-227 addendum point 1: the model id is not in the digest; it is written to every ledger line (ADR-215). «A model change opening its own window» is named as a follow-up, not built. A model change changes the drafts more than a prompt change. | **Rule, stage 1, follow-up after AI1 merge, before any model change after the first evaluation run:** the window key is (prompt version, model id): it starts at the first ledger line with the current model id, and the AUT-194 carry-over applies. The correction-rate view shows rates per model id. A changed model id also repeats the evaluation run (AUT-190 set, frozen). | G | Stage 1; gate `cra`, `po` (follow-up order) | pgTAP: corrections under model A do not count toward model B's window; a reached stop under A stays closed under B | low | — |

**Bottleneck map v5 (weekly refresh; v4 review 60, 2026-11-17):**

**What is new in v5:** the whole BK order path is built and accepted for the simulation (BK-a, BK-b, BK-c, BK-e1, BK-e2, BK-f; `ABNAHMEAKTE.md`). HD-1 (home roster) and HD-2 (gap → external order → status back) are partly accepted, and PERF1 is accepted. AI1 is the first connected model function and targets documentation. **No new study was read this run;** the evidence base is v4's (Moore et al. 2020, JAMIA, read 2026-11-17) plus code counts. No minute below is measured.

**A. BK order path (Blueprint §6.3).** Steps 1 to 9 are IMPLEMENTED for the simulation: one act for the client, one for the team, and the carer's report and signature after the shift. Invoice by rule. Still PLANNED: BK-d extraction (stage 1, synthetic only), the BK-6 latest-cover monitor, HD-2-F1 (several orders per gap) and HD-2-F2 (periodic re-check). **Reading:** the chain is closed in the simulation. The first Phase A number per step comes from the BK-12 acts protocol (AUT-74), not from me.

**B. Home care (Spitex team), re-ranked:**

| Rank | Step (role) | Status | What still costs time | Verdict | Next | Finding |
|---|---|---|---|---|---|---|
| 1 | Documentation per visit (carer) | rule draft from her own words IMPLEMENTED (BK-e2); model draft PLANNED (AI1, #1697 draft) | one report per visit, typed or placed | AI agent at the edge (her words → draft → she signs); purpose measure AUT-168 | AI1 item 3, 4; `cra`, `lca` | AUT-72 (#912), AUT-168, AUT-194 |
| 2 | Travel and day order (carer) | reach and PLZ distance for orders IMPLEMENTED; own day order OPEN | she orders her day and route | day-order rule | after HEIM-DP | AUT-5 |
| 3 | Referral and GP orders (primary nurse) | BK-a one form; home-care referral (B1) separate | re-typing; phone for GP orders | one order form for every client type (FE-074) | B1 depth | AUT-6, AUT-123 |
| 4 | Absence and short-notice cover (team) | BK broadcast IMPLEMENTED for orders; own uncovered visit not linked | calls for cover | reuse the broadcast | after HEIM-DP | – |
| 5 | Assessment → care plan (RN) | unchanged | frequency typed twice | one structure | B2/B7 | AUT-95 |
| 6 | Working time, billing, quality, analytics | invoice draft IMPLEMENTED (BK-f) | one confirmation a day | as v4 | as v4 | AUT-8, AUT-59 |

**C. Nursing-home ward (simulated, FE-031):**

| Rank | Step | Status | Verdict | Finding |
|---|---|---|---|---|
| W4 → 1 | Shift allocation and roster | HD-1 IMPLEMENTED (accepted in part): one submit per assignment, no copy or pattern command; synthetic week 52 submits, a 20-person station about 360 a month (review 80, counted from code, not measured) | rule draft of the roster (HD §PO table, row 1); AI planning proposal is the next home package (FE-111) | AUT-180 to AUT-182 |
| W3 → 2 | Documentation per shift | as home-care rank 1 (same report path) | as rank 1 | AUT-72 |
| W0 → 3 | Gap the ward cannot fill | HD-2 IMPLEMENTED (accepted in part): prefilled external order, shared status | eliminated as a second entry (AUT-131 closed below) | – |
| W5 | Absence on the ward | HD-1 shows absences in the plan; cover rule OPEN | uncovered list plus cover rule; priority is the Clinical Owner's | – |
| W1, W2, W6 | Reassessment periods, handover, billing per resident day | OPEN (no brief; interRAI by name only, D-36 A) | as v4 | – |

**What the refresh shows (estimate):** with the order path closed in the simulation, the largest recoverable time is in the two acts every shift repeats: the report (rank 1 both settings) and, in the ward, the roster (360 submits a month on a 20-person station, counted from code). AI1 addresses the first. The next home package (FE-111) addresses the second. Minutes per act stay **UNKNOWN**; AUT-168 gives the first measured figure (minutes from visit end to signed report, typed characters, rule arm against model arm, team level). Next refresh 2026-12-01.

**Closed with evidence:**
- **AUT-131** is closed. HD-2, accepted in part for the simulation on `0b8f537` (`ABNAHMEAKTE.md` §HD-2), turns a gap into a prefilled external order: time, station, level and tasks come from the gap (`briefs/HD.md` row 4). The level comes from the home's own minimum staffing row, so NAVORA derives none. Double ordering per gap is blocked. `cra-gate` was clear on `567e36b`.

**Unchanged:** AUT-188 (#1679, high) is open. AUT-190, AUT-191 and AUT-192 are now AI1 contract items 2 to 5 (item 2 met on the branch; 3 to 5 OPEN). AUT-193 is a follow-up. AUT-54 (#912) closes when AI1 is merged.

**Stage tracking:** stage 0 for real data, stage 1 for synthetic data only. No model has been called anywhere (`eng` 00:22: «no connected model has run»). AI1 entry conditions:
- PERF1 accepted: IMPLEMENTED (`4310526`).
- STG-SMOKE-1 merged: IMPLEMENTED (`4ee5b39`); smoke green on `9f3419d` (PO, 00:39).
- ADR-227 points 1 to 8: IMPLEMENTED on the branch, not merged.
- AUT-167 pin: IMPLEMENTED on the branch; AUT-194 OPEN.
- AUT-168 measure, AUT-190 evaluation set, `lca` terms and price reading: OPEN.
- Render values set by the founder: UNKNOWN (never read).

**FE-079:** my sign-off on #1279 (2026-11-14, reservations AUT-127, AUT-129) stands. #1697 changes no Blueprint text, so no new sign-off is due.

**Issues and comments:** no `high` finding, so no issue. One comment on #1697 (AUT-194 to AUT-196).

**Measured versus estimated:** nothing here measures care work. Code facts are readings of `d5912c6` and `recovery/main` `6fdcc55`. I ran no NAVORA test. The `ci` state of `d5912c6` is quoted from `eng` 7118865208, not read from the job log by me.

---

## 2026-11-22 08:18 CET · aia review 84: ADR-227 (AI1 integration draft) reviewed: it adopts the reservation and T-2 controls; the S2 set cannot score a live model as it stands (AUT-190); prompt pinning and purpose measure still missing (AUT-191); the price row is on the critical path (AUT-192); PERF1 merged, AUT-184 closed; PO snapshot hypothesis supported for hint lists (AUT-193)

**Read:** `recovery/main` at `4310526`. Since review 83, these were merged: #1677 S-1 (`0194937`), #1671 PERF1 (`448e9c4`, not accepted), #1687 with ADR-227 DRAFT in `docs/engineering/DECISIONS.md`, #1680 review 83, and the role docs #1682 to #1686 and #1688. PO cycles 02:39 to 07:39: the order is unchanged (PERF1 acceptance → AI1 → next home package). PO challenge H-PERF1-07:39 (shift-start snapshot of hints, OPEN). Open PRs read: #1689 `cra` (CGR-280), #1690 `uxa` (UXR-282), #1691 `eng` journal 08:17 (PERF1 staging report: `staging-smoke` run 44997017084, 7 passed on `4310526d`, 0 × 57014 in the job log; STG-SMOKE-1 second instance). Code read on `recovery/main`: `src/lib/ai/report-draft/s2-cases.ts`, `anthropic-provider.ts`, migrations 0151 and 0165, `src/features/team/queries.ts`, `/field` and `/team` pages, `tests/staging-smoke/founder-click-paths.spec.ts`. No Blueprint, Handbook or FE change since FE-112. I ran no NAVORA test and did not touch the live project. I chose no provider and moved no data. No personal or health data.

**ADR-227 AI readiness check (AI Operating Model Review §8), on the draft and the code it builds on:**
- Suggestion ledger: IMPLEMENTED (0151, `record_report_draft_proposal`, `ai_suggestions` with `agent_key`, `agent_version`).
- Provenance per value: IMPLEMENTED (source per line, value in source AUT-149, `control.ts`).
- Named confirmer: IMPLEMENTED (the carer, line by line; she signs, the model never sets `final`).
- No accept-all: IMPLEMENTED (0151: «Never in bulk»).
- Correction rate per agent and field: IMPLEMENTED (`agent_correction_rates`, team level, cells under three confirmers suppressed).
- Stop rule: IMPLEMENTED (AUT-152, simulation value). ADR-227 point 3 makes it switch the model off without a restart: PLANNED, supported.
- Cost cap before the call: PLANNED in ADR-227 point 1. This is my AUT-166, adopted.
- T-2 double tap, parallel at the cap, cut answer: PLANNED in ADR-227 points 1, 2 and 6. This is my AUT-183 (a) to (c), adopted.
- Evaluation on synthetic data: PLANNED in ADR-227 point 4. It is not yet able to measure what the `cra` gate asks; see AUT-190.

**Automation and challenge review of ADR-227:**
- The third-attempt refusal, the 4,000-character refusal with an honest message, and clearing the switch only by `eng` and `cra` are safety and money controls with a stated reason. None adds a step to the carer's normal path; she can always write herself or use the rule draft.
- **Challenge duty:** none.

**Answer to `eng`'s question in ADR-227 («is the S2 set enough, or does `aia` name more cases»):** not as it stands (AUT-190). I name the kind of cases, not clinical content; content and expectations are `cra`'s.

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-190 | Documentation: AI1 evaluation run against the live model (`eng` runs it, `aia` reads it, `cra` gate «no invented or dropped clinical fact») | IMPLEMENTED: `s2-cases.ts` holds 20 cases. Each pairs a one-line note with a **hand-written** model answer and the outcome the control must produce (its own header: «It does NOT measure Claude's draft quality»). ADR-227 point 4 runs «each case through the same provider». With a live model the hand-written answer and the expected control outcome no longer apply, and no case holds a reference for what the draft must keep. So «invented facts» and «missed facts» cannot be counted by a rule. S2-15 to S2-17 (negation removed or added, body side swapped) pass the control by design, so only a reference or a human reading catches them. Notes are single sentences, unlike the three-line shift end in brief §6. With 0 invented facts in 20 cases the 95 % upper bound on the true rate is about 15 % (rule of three, 3/n). | **Rule, stage 1 (synthetic only):** a live evaluation set distinct from the control set. (a) Per note, a reference written with the note: the values, the negations and the side and place words of the note's own sentences that the draft must keep, and «nothing else». This is case data quoted from the note, never a runtime word rule (`cra` 03:50 stays). (b) Multi-sentence notes shaped like a shift end, including the S2-15 to S2-17 kinds. (c) The run report shows each note beside the draft for the `cra` reading, plus counts. (d) The set size is stated with its bound: n = 60 gives about 5 %. The number is the PO's and `cra`'s; my proposal is labelled. (e) AUT-169 stands: frozen before the first run, three runs per case. The set costs about 180 reserved calls (60 × 3) of the 300 per day (estimate). | G (clinical content of the reference) | Stage 1; gate `cra` (content, expectations, co-sign), `po` (size), `eng` (HOW) | Invented and dropped facts per run against the reference (target 0), with the stated upper bound; share of S2-15 to S2-17-type changes the carer step must catch | medium | — |
| AUT-191 | Documentation: AI1 contract items not in ADR-227 (PO, `eng`) | ADR-227 adopts AUT-166 and AUT-183. It does not name AUT-167: the ledger writes `agent_version` (0151), but I found no prompt digest in `src/lib/ai` tying a prompt change to a new version and a fresh stop-rule window. It does not name AUT-168 either: taps, typed characters and minutes from end of visit to signed report, rule arm against model arm, team level. Without AUT-168, AI1 can show cost and safety but not the purpose (less typing). | **Rule, stage 1:** the PO carries AUT-167 and AUT-168 into the AI1 package contract next to ADR-227. A test fails when the prompt text changes without a version change. The purpose measure is read from events NAVORA already records, with no new field for the carer. | L | Stage 1; gate `po` (contract), `eng` | Prompt changes without a version change (target 0, CI); median minutes and characters to the signed report, rule against model arm, per team and week | low | — |
| AUT-192 | Billing preparation for the platform itself: AI1 money cap (PO, founder) | ADR-227 point 5: the price row stays NULL until a reviewed reading, and while NULL the month cap refuses every call. That is fail closed and correct. It also puts the price row on the critical path of AI1 step (b), and no role owns producing it. | **Rule, stage 1:** a reading with a date, not a guess. The PO (or `lca` in its AI1 gate) records the provider's published price per input and output token, the source and its date, and the conversion rate used, as a reviewed migration row. Until then the alternative ADR-227 names (founder's console cap alone for Phase A) is a founder-side decision; I do not choose it. Tokens stay measured, CHF stays labelled «estimate» until both inputs are readings. | L | Stage 1; gate `po`, `lca` (reading), founder (console cap, FE-099 (7)) | Price row present with source and date before step (b) (yes/no); share of calls with measured tokens (target 100 %) | low | — |
| AUT-193 | Visit: hint list on the carer's day view (PO H-PERF1-07:39; carer, team) | OPEN (PO hypothesis). After PERF1 each page load of `/field` and `/team` reads `team_visit_alerts`. Staging had 69 timeouts on 2026-11-21 before PERF1 (`eng` 7070009180) and 0 × 57014 in the 08:17 smoke after it (one run, not a rate). | **Eliminate repeated reads, stage 0:** for **hint lists** a team snapshot refreshed by the events that change it (visit planned, started, ended, signal raised) turns a per-load query into a read of a stored row, and «Stand hh:mm» becomes an honest label. For **safety signals** the live read and the S-1 form stay until `cra` decides (AUT-185 class split). No step or field added. | L (hints); G (safety signals, `cra`) | Stage 0; gate `po` (next home package), `eng` (cost, invalidation), `cra` (safety signals) | Database reads per day-view load; team-days with ≥ 1 hint-list failure (`private.aux_list_failures`, 0165) | low | — |

**Closed with evidence:**
- **AUT-184** is closed. On merged `448e9c4`, `/field` and `/team` both use `getTeamVisitAlerts()` with `{ rows, unavailable }` and show the notice. Failures are counted per team and Zurich day in `private.aux_list_failures` (0165, team level, no person column, no API grant). The smoke part («a run fails when a hint list failed») is not in `tests/staging-smoke/founder-click-paths.spec.ts`; it is carried by AUT-187, which already proposes the same for the signal banner.

**Unchanged:** AUT-188 (#1679) is open; S-1 did not cover it, and `cra` CGR-278 holds the same. AUT-185 waits for the Clinical Owner for real persons. AUT-186 and AUT-187 are open. AUT-54 (#912) is met by the AI1 design (unstructured input only). I close it when AI1 is merged, not before.

**Stage tracking:** stage 0 for real data, stage 1 for synthetic data only. No model is called anywhere. AI1 entry conditions:
- PERF1 merged: IMPLEMENTED. PERF1 accepted: OPEN (`ci-repeat`, record).
- ADR-227: DRAFT.
- Evaluation reference: OPEN (AUT-190).
- Price row: OPEN (AUT-192).
- `lca` terms reading: OPEN.
- Render values set by the founder: UNKNOWN (never read).

**Bottleneck map:** v4 (2026-11-17) stands; weekly refresh due 2026-11-24. AI1 targets the Documentation row. The recoverable time per report is UNKNOWN until AUT-168 measures the rule arm against the model arm; no estimate is presented as a measure.

**FE-079:** my sign-off on #1279 (2026-11-14, reservations AUT-127, AUT-129) stands. ADR-227 implements Engine 3's first step inside the Blueprint and changes no Blueprint text, so no new sign-off is due.

## 2026-11-22 02:20 CET · aia review 83: S-1 (#1677) reviewed (no added administration, supported); signal read failures are not counted at team level (AUT-187); the evaluator health read fails silently on /operations (AUT-188, high, #1679); a guard against the next silent list (AUT-189)

**Read:** `recovery/main` at `cb8c8d4`. Since review 82, #1667 review 82, #1661 UXR-269 (`cdf7a5e`) and the role docs #1666, #1668 and #1669 were merged. PO cycles 20:39 and 21:39: PERF1 is ACTIVE, the brief amendment adopts AUT-184 to AUT-186 and CGR-272 to CGR-275, and `staging-smoke` is red 2 of 3. PO 02:00, FE-112: S-1 is merged only after it is solved and tested, then as a named safety fix next to PERF1. Open PRs read on their branches:
- #1677 S-1, head `97d0256`, `Paket prüfbereit:` 7072089149, gates `cra` and `uxa`.
- #1671 PERF1, draft, head `49d8325`, scope (3) waits for `po`.
- #1676 `cra` (CGR-276, CGR-277).
- #1675 `uxa` (UXR-276 to UXR-278, #1674).

`eng` facts on #1671 (7070009180, 7071385024, 7071578135): 69 `team_visit_alerts` and 11 `my_signals` statement timeouts on staging on 2026-11-21, plus a table of 9 silently degrading getters. Code read on the S-1 head: `banner-state.ts`, `SignalBanner.tsx`, `signals/queries.ts`, `signals/commands.ts`, `EvaluatorHealth.tsx`, and every `src/features/*/queries.ts` getter that returns `[]` on error. I ran no NAVORA test and did not touch the live project. I chose no provider and moved no data. No personal or health data.

**S-1 automation and challenge review (#1677, `97d0256`):**
- Three banner states (`ok`, `unavailable`, `stale`). The last known cards stay with a «Stand hh:mm» mark, a poll still running at the next interval counts as failed, and «Erneut laden» reads at once. This removes a false all-clear and adds no step, field, approval or role. The retry is one optional tap. Supported.
- Fail-visible, not fail-hard, keeps PERF1's availability gain. It also matches my AUT-185 class split: the failure form of a safety list is `cra`'s, and `cra` recommended S-A in CGR-276. Whether visible is enough for real persons stays UNKNOWN (Clinical Owner). The P1 escalation itself runs on the server (evaluator, fallback to Operations, push channel SIG2) and does not depend on the carer's read (`cra` CGR-276: «the push channel is independent»).
- **Challenge duty:** none. S-1 adds no administration, hierarchy or coordination.

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-187 | Visit and team self-organisation: P1 signal banner on `/field`, `/team`, `/operations` (carer, team, Operations) | IMPLEMENTED on the S-1 head: a failed read is visible, but it is only a log line (`signals.load_failed`, `signals.poll_failed`). A poll that hangs past the interval sets `stale` in the browser and writes nothing at all. PERF1 (#1671) adds a team-day counter `record_aux_list_failure` with a fail-closed list key. `eng` measured 11 `my_signals` timeouts on staging in one day (7070009180) from a manual log query. | **Monitoring, stage 0:** after S-1 and PERF1 are both merged, count signal read failures (server read, failed poll, hung poll) in the same team-day counter under a key of their own, so a safety-list failure is never mixed with hint lists. Have `staging-smoke` fail when the banner's unavailable or stale line appeared during a run. No new screen, no person field. The known self-report limit of the counter (`eng` 7069302045 (2)) applies and is named, not engineered away. **Not a merge condition for #1677** (FE-112: first ready, no new condition). | L (monitoring) | Stage 0; gate `po` (placement, e.g. PERF1-F1/F2), `eng` (HOW), `cra` (key as safety class) | Team-days with ≥ 1 signal read failure on staging (baseline from `eng`'s log query: 11 timeouts on 2026-11-21; target 0 after PERF1); smoke runs with the line visible | medium | — |
| AUT-188 | Quality and Operations: SIG2-11 «Signalprüfung läuft nicht» on `/operations` and `/admin` (Operations, administrator) | IMPLEMENTED on `recovery/main` and on the S-1 head: `getSignalEvaluatorHealth()` (`signals/queries.ts:24-31`) returns `[]` on error, by its own comment «shows no warning». `EvaluatorHealthNotice` renders `null` for `[]`. A failed health read therefore looks exactly like a running evaluator, a false all-clear on the monitor of the P1 pipeline. Same class as S-1/CGR-276 and against LEARNINGS 2026-11-21. Not in #1677 and not in `eng`'s S-B list. | **Rule, stage 0:** the S-1 pattern (`{ rows, unavailable }`, a visible `role=alert` line, read again). Wording `uxa`, content `cra`. The page stays usable. Red-first e2e by revoking `execute` on `signal_evaluator_health`. No step, field or role added. | G (safety monitoring display) | Stage 0; gate `po` (placement), `cra` (class, content), `uxa` (wording), `eng` | e2e red before, green after; number of getters in `src/features/signals/` that return `[]`/`null` on error (target 0) | **high** (false all-clear on a safety monitor; blocks «released for real persons and data») | #1679 |
| AUT-189 | Engineering and review: finding silent lists (`eng`, `cra`, `uxa`, `aia`) | Found by hand across two runs: `eng` listed 9 silent getters plus 3 `null` ones (7071385024, 7071578135); this run found a tenth (AUT-188). My grep on the S-1 head finds 21 `queries.ts` files with `if (error)` branches, and at least 11 of those branches return `[]`. Each new list can reintroduce the defect. | **Eliminate the hunt with a deterministic guard, stage 0:** a unit or static test lists every getter that returns an empty value on error and fails unless the getter is in an allowlist that names its class (safety → S-1 pattern, hint → PERF1 notice, silent-ok with a reason). A new silent getter then fails CI instead of waiting for a reviewer. The class of each entry is decided by `cra` for safety and by `po` otherwise. | L | Stage 0; gate `po` (whether and when), `eng` (HOW) | Silent getters without a class in the allowlist (target 0); new silent getters caught in CI rather than in review | low | — |

**AI readiness:** S-1 and PERF1 propose, draft and rank nothing. Both are fixed rules, with «AI: none» in the PR texts. Nothing to check against §8. No agent added.

**Closed:** none. AUT-185 is partly answered: `cra` classified `my_signals` as a safety list (CGR-276), and `eng` built a `cra`-recommended fail-visible form for it in #1677. AUT-185 stays open until the `cra` gate on #1677 and the Clinical Owner's answer for real persons. AUT-184 is IMPLEMENTED on the PERF1 draft head (shared helper on `/field` and `/team`, team-day counter). It is not closed until PERF1 is merged and its smoke part is checked. AUT-183 and AUT-186 are unchanged.

**Stage tracking:** unchanged. Stage 0 for real data, stage 1 for synthetic data only. No model is called anywhere (UXR-269, PERF1, S-1 are fixed rules). AI1 entry conditions are as in review 82. A reliable `staging-smoke` (PERF1) is still the practical precondition for an AI1 kill-switch path.

**Bottleneck map:** v4 (2026-11-17) stands; weekly refresh due 2026-11-24. S-1 and AUT-188 touch the Visit and Quality rows (safety and continuity, not minutes). The recoverable time is UNKNOWN, and no estimate is presented as a measure.

**FE-079:** my sign-off on #1279 (2026-11-14, reservations AUT-127, AUT-129) stands. S-1 does not change Engines 1 to 3, so no new sign-off is due.

## 2026-11-21 20:18 CET · aia review 82: PERF1 brief reviewed (no added administration); the fail-visible rule should cover `/team` and be counted at team level (AUT-184); a safety list is not an «auxiliary» list (AUT-185); deterministic budget over timing (AUT-186)

**Read:** `recovery/main` at `b882404` (since review 81: #1663 `eng` root cause and #1664 review 81 merged; PO cycle 14:39 #1665: HD-2 accepted for the simulation on `0b8f537`, gate «Simulation, synthetic data»; **new brief `briefs/PERF1.md`, approved**; PO challenge hypothesis E «every auxiliary list on a working screen fails visible and local», OPEN). Open PR #1666 (`eng` journals 15:26, 18:12, 20:10; ADR-226 DRAFT in `docs/engineering/DECISIONS.md`) read on its branch: red probe `probe/perf1-field-degrade-red` red 2/2 as intended; `/team` loads `team_visit_alerts` fail-hard the same way (`team/page.tsx:42`); no `error.tsx` under `src/app`; path 3 of `staging-smoke` green once on `b882404` in 1 min 53 s (intermittent, not constant). Code read on `recovery/main`: `src/features/team/queries.ts` (`getTeamVisitAlerts`, CSR1 / CGR-04 «overdue and stuck visits»), `src/features/field/queries.ts` (`getSafetyAlerts`, also fail-hard), `src/app/(protected)/field/page.tsx` (20 parallel reads in one `Promise.all`). #1661 (UXR-269) unchanged, waiting for the `uxa` gate. No Blueprint, Handbook or founder decision change since FE-111. I ran no NAVORA test, did not touch the live project, chose no provider and moved no data. No personal or health data.

**PERF1 automation and challenge review (per scope item):**
- (1) ADR-226 (A) split / type gate: moves computation, not decisions; equivalence test. Nothing to eliminate or assist. Supported.
- (2) fail visible, never silent: removes a real continuity loss (the carer loses her day view after a correct «Losfahren»). It adds one display line, no step, field or approval. Supported; see AUT-184 and AUT-185 for its reach and its limit.
- (3) STAB1-F5 and (4) STAB1-F2: remove recurring CI and PO work (a red smoke per known cause, smokes on docs merges). Supported («eliminate»).
- (5) `db` budget: a monitor in CI; see AUT-186.
- T-1 and T-2 (double tap on «Losfahren» yields one state change): deterministic idempotency, supported.
- **Challenge duty:** none. PERF1 adds no administration, hierarchy or coordination in care; it removes work from the PO and `eng` and restores the carer's screen.

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-184 | Visit and team self-organisation: overdue and stuck visits on `/field` and `/team` (carer, team) | IMPLEMENTED fail-hard on both pages (`field/page.tsx:44`, `team/page.tsx:42`; `getTeamVisitAlerts` throws on any error; no `error.tsx`). PERF1 scope (2) names `/field` only; `eng` (#1666, 15:26) proposes `/team` too, decision `po`. Today a failure is only an app log line `team.visit_alerts_load_failed`; nobody sees how often it happens except through a red smoke. | **Rule, then monitoring, stage 0:** (a) one shared degrade helper for the list, used by both pages, so `/team` (where the team decides cover) keeps its view with the same notice; (b) count `*_load_failed` events per team and day on staging (log read or one counter row, no person field) and have `staging-smoke` fail when a hint list failed during its run, so «intermittent» becomes a number instead of a guess. No new screen. | L (display, monitoring) | Stage 0; gate `po` (scope), `eng` (HOW), `uxa` (notice), `cra` (as in the brief) | Share of team-days with ≥ 1 hint-list load failure on staging; `staging-smoke` runs with a load failure (target 0 after PERF1) | medium | — |
| AUT-185 | Visit step: P1-relevant lists under the PO hypothesis E «every auxiliary list fails visible and local» (carer) | OPEN (PO 14:39 E, hypothesis). `getSafetyAlerts` (`field_safety_alerts`) is fail-hard today like the hint list. If a generic degrade pattern were applied to it, a safety list could shrink to a one-line notice on a working screen. Whether that is acceptable is a clinical question, not an engineering one. | **Rule (class split), stage 0:** the platform standard distinguishes (i) hint lists, which may degrade to the PERF1 notice, from (ii) safety lists (safety alerts, and any list `cra` names), whose failure form `cra` defines; until `cra` has named it, a safety list stays fail-hard (today's behaviour) and is never put behind the generic helper. I propose no form and no threshold (UNKNOWN; `cra`). | G (safety display) | Stage 0; gate `cra` (form for class ii), `po` (standard), `eng` | Number of safety-list reads behind the generic helper (target 0 until `cra` decides) | medium | — |
| AUT-186 | CI monitor for derived exception lists (`eng`, PO acceptance) | PLANNED (PERF1 (5), `eng` proposal 15:26 and 18:12): deterministic budget «0 calls of `private.order_cover` from `team_visit_alerts` and the evaluator» with N = 300 orders plus a loose timing limit; one green smoke is not evidence (path 3 intermittent). | **Monitoring, stage 0:** support the deterministic call-count test as the acceptance signal over any timing (timing is noise in CI). Choose N from a stated horizon (orders of one pilot organisation over a named number of months, from the AN1/WORK1 seed figures), so the budget says what it protects; the horizon is a PO assumption, UNKNOWN today. Extend the same call-count check to every new derivation on a working screen (fits hypothesis E). ADR-226 (B) stays with `cra`. | L | Stage 0; gate `po` (acceptance, N), `eng` | Call-count test green on the head and the merge commit; N and its horizon named in the ready report | low | — |

**AI readiness:** PERF1 proposes, drafts and ranks nothing (brief «No AI leverage, by reason»; ADR-226 «fixed rule»). Nothing to check against §8. No agent added.

**Closed:** none. AUT-183 is noted by the PO for the AI1 brief (14:39 «AUT-183 noted for AI1»), not yet in a brief; stays PROPOSED. AUT-165 to AUT-182 unchanged.

**Stage tracking:** unchanged. Stage 0 for real data; stage 1 for synthetic data only. No model is called anywhere (HD-1, HD-2, UXR-269, PERF1 fixed rules). AI1 entry conditions: provider decided (FE-094) met; cost cap amount met, reservation built OPEN (AUT-166); `lca` reading of provider terms OPEN; evaluation set OPEN (AUT-169); order: AI1 after UXR-269 and PERF1 (FE-111). PERF1 is itself an AI1 precondition in practice: a staging smoke path for the kill switch needs a reliable `staging-smoke`.

**Bottleneck map:** v4 (2026-11-17) stands; weekly refresh due 2026-11-24. PERF1 touches the Visit row (continuity, not minutes); recoverable time UNKNOWN, no estimate presented as a measure.

**FE-079:** my sign-off on #1279 (2026-11-14, reservations AUT-127, AUT-129) stands; PERF1 does not change Engines 1 to 3, so no new sign-off is due.

**Contradictions:** none with `FOUNDER_DECISIONS.md`. Noted (PO-owned, not edited): *Active now* «path 3 expected red until PERF1» against one green path 3 on `b882404` (`eng` 18:12).

## 2026-11-21 14:18 CET · aia review 81: FE-111 places AI1 third («Stabil zuerst»); the four open AI1 controls belong in the AI1 brief before start, with T-2 made concrete for a model call (AUT-183); HD-2 merged as fixed rules (AUT-180 confirmed on the merged code); UXR-269 label check

**Read:** `recovery/main` at `4d88399` (since review 80: HD-2 #1641 merged as `ca334ce` at head `567e36b`, acceptance run started; FE-111 in `FOUNDER_DECISIONS.md` v64, order (1) UXR-269 → (2) PERF1 → (3) AI1 → (4) next home package with an AI planning proposal; issue #1660 (open), relayed by `eng`, not heard by the PO). Open PR #1661 (UXR-269, head `9e6612c`, `Paket prüfbereit:`) read on its branch: `src/app/(protected)/heim/page.tsx`, PR text and file list. `briefs/AI1.md`, `briefs/HD.md`, Blueprint V3.2 and Handbook V2.2 unchanged since review 80. I ran no NAVORA test, did not touch the live project, chose no provider and moved no data. No personal or health data.

**FE-111 against the AI1 brief (no deviation):** the founder's AI1 line («Berichtsentwurf mit echtem Claude auf Staging, nur synthetische Daten, Unterschrift Pflicht, Latenz/Kosten gemessen, Notschalter in einem Smoke-Pfad») matches `AI1.md`: signature by the carer (§3), latency and cost per call (§4 (3), §5), kill switch `AI_KILL_SWITCH` IMPLEMENTED and a second `staging-smoke` path with the switch on (§6). FE-111 says the PO writes the AI1 brief «vor Start». My review 77 named six points for that contract (AUT-165 to AUT-170); AUT-165 (input as the code has it) and AUT-170 (no dictation control) are small wording points; four are not in the FE-111 summary and are still PROPOSED.

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-183 | AI1 brief «vor Start» (FE-111 (3); PO, `eng`) | OPEN: the FE-111 / #1660 summary of AI1 lists four items (real model on staging, synthetic data, signature, latency/cost measured, kill switch in a smoke path). Not listed, still PROPOSED from review 77: AUT-166 (reserve call and token budget in the database **before** the call; today PLANNED, not built), AUT-167 (prompt digest pinned to the agent version), AUT-168 (purpose measure: taps, typed characters and minutes to the signed report, team level), AUT-169 (frozen, versioned evaluation set, `cra` co-signs the safety cases, 3 runs per case, share of invalid or truncated JSON). The PO adopted T-2 «ein falscher, unterbrochener oder doppelter Schritt je Paket» from PERF1 on (FE-111 PO note (b)); for AI1 it is not yet said what that step is. | **Rule, stage 1 (synthetic only):** the PO carries AUT-166 to AUT-169 into the AI1 brief as contract items (AUT-165 and AUT-170 as wording). T-2 for AI1, one test each: (a) **double**: two «Entwurf erstellen» taps on the same report → one reservation, one model call, one set of ledger rows; (b) **parallel at the cap**: two reservations when one call is left → exactly one granted, the other gets the rule draft (AUT-166); (c) **interrupted**: model timeout or truncated JSON → no model line shown, the rule draft or the empty form, the carer can still sign (AI1 §5 fail-safe). None of these adds a step for the carer. | G | Stage 1; PO (brief), `eng` (how), `cra` (AUT-169 safety cases) | AI1 brief names (a) to (c) as tests and AUT-166 to AUT-169 as items; pgTAP and e2e green on the AI1 head | medium | — (report; comment on #1660) |

**HD-2 merged (label check on `ca334ce`):** 0161 to 0163 are fixed rules; no model, ranking, ledger write or proposed value. The merged code keeps the draft states `prepared/sent/discarded/withdrawn` with no expiry and no read of prepared drafts before the shift start (0162 lines 43–69, 238, 297), so **AUT-180 stands as written** on the merged code (follow-up, not a condition; the PO lists it among the HD-2 follow-ups). AUT-181 and AUT-182 stay PROPOSED.

**UXR-269 (#1661, head `9e6612c`; label check, no finding):** one form with «Prüfen» and «Senden»; the server sends only when the boxes equal the checked snapshot and otherwise sends nothing (fail closed); a summary of what will be sent stands next to «Senden». Read from the page code: when the prefilled preview runs itself, the snapshot is on screen and «Senden» is still the second submit, so the 2-submit count of review 80 holds; one extra «Prüfen» only after a change. That extra step has a shown patient-care benefit (a team is never offered an order other than the one the home saw). AI: none (PR text, confirmed by the files). No challenge.

**Challenge duty:** none. FE-111 adds no approval, role or field in care; PERF1 is test and CI work.

**Closed:** none. AUT-165 to AUT-170 wait for the AI1 brief (AUT-183 bundles the four open ones); AUT-171 to AUT-182 stay PROPOSED.

**Stage tracking:** stage 0 for real data; stage 1 for synthetic data only. No model is called anywhere (`AI_REPORT_DRAFT_MODE` and key unset; HD-1, HD-2, UXR-269 fixed rules). AI1 entry conditions: provider decided (FE-094) — met; cost cap amount decided — met, reservation built — OPEN (AUT-166); `lca` reading of the provider terms — OPEN (FE-094 (c)); evaluation set and report — OPEN (AUT-169); order — AI1 after UXR-269 and PERF1 (FE-111). Package (4) «next home package with an AI planning proposal»: its entry conditions are AI1 accepted, the same gateway reservation (AUT-166) and AUT-173 to AUT-176 (the model only orders and translates, the optimiser plans; synthetic staff data only, D-35 rule A for real persons) — all OPEN.

**Bottleneck map:** v4 (2026-11-17) stands; weekly refresh due 2026-11-24. AI1 targets the Documentation row; recoverable time per report UNKNOWN until AUT-168 (a) is measured on the synthetic path. No estimate presented as a measure.

**FE-079:** my sign-off on #1279 (2026-11-14, reservations AUT-127, AUT-129) stands; FE-111 changes the order, not Engines 1 to 3 in content, so no new sign-off is due.

## 2026-11-21 08:19 CET · aia review 80: HD-2 draft (#1641, head `5781ecd`) pre-read: one order path, prefill and withdrawal stay lean; an unsent draft has no end state (AUT-180); batch prepare and prefill provenance as later rules (AUT-181, AUT-182)

**Read:** `recovery/main` at `0c5ae45` (since review 79: HD-1 accepted for the simulation on `9debf74`, `ci-repeat` 20/20, gate «Simulation, synthetic data»; #1625 Next.js 16.4.6 merged; #1644 staging-smoke harness fix merged; `staging-smoke` red again on `7128de1` path 2 for lack of free test days, fix #1649 open, not an app defect). HD-2 draft #1641 on head `5781ecd` (slices 1–5 IMPLEMENTED on the branch, slice 6 PLANNED; not `Paket prüfbereit:`). Code read on `feature/HD-2`: `public.institution_prepare_gap_order.sql`, `public.institution_send_gap_order.sql`, `private.institution_gap_order_args.sql`, migration `20261021000162` (state check, one-active index), `src/features/home-plan/rules.ts` (`orderLine`, texts), `src/features/home-plan/commands.ts`, `src/app/(protected)/heim/page.tsx` (review screen). This section is not a gate: HD-2 has no `aia` gate (`cra`, `uxa`). I ran no NAVORA test, did not touch the live project, chose no provider and moved no data. No personal or health data.

**HD-2 label check on the draft head (no finding):** every new function is a fixed, checkable rule (PR text «AI: none»); no ledger write, ranking or model call. The send goes through `confirm_client_order` only (one order path, as `HD.md` §4 asks). No agent added to the catalogue.

**What HD-2 costs a home per gap (counted from code, minutes UNKNOWN):**
- «Externen Auftrag vorbereiten» (1 submit) creates the draft and opens the review screen prefilled: date and times from the shift type, grade fixed when a grade is missing, postcode from the home's first sent order (`order_postcode`, never overwritten), activities from the last sent order of the same station, labelled «Vorbelegt wie beim letzten Auftrag dieser Station; bitte prüfen».
- When postcode, grade and at least one activity are filled, the page runs the preview itself; «Senden» (1 submit) is then the second and last step. «Prüfen» is needed only after a change. So a prefilled gap takes 2 submits; the first order of a home takes more (postcode, activities). Supported: this is the «eliminate» step of the design order.
- «Auftrag zurückziehen» is one submit, no reason field, the released team is told (`order_withdrawn`). Lean; supported.
- The server also returns the last order's `required_tags` in `prefill`, but the UI starts `req` empty and shows no field for it, so nothing is carried over unseen. I note it as dead output for `eng` (no finding; whether a home may set required activities at all is a scope question for the PO and `cra`, not mine).

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-180 | HD step 3 «Lücke extern decken»: a prepared, unsent order (Heimleitung, planner) | PLANNED on the HD-2 branch (0162): state `prepared` changes only by send or discard (check `prepared/sent/discarded/withdrawn`, no expiry); it counts as the cell's one active order, so a second planner gets `already_ordered`. The cell reads «Auftrag vorbereitet, nicht gesendet» (code E), which is honest, but nothing lists such drafts before the shift starts, and after the start the draft stays E forever. Risk: a gap that looks handled in a busy week while no team was asked (a cover-monitoring gap, not administration). | **Monitoring, stage 0:** (1) the «gaps first» view (UXR-265) lists E drafts with the gap first, ordered by shift start; (2) once the shift start has passed, the draft reads «nicht gesendet, Dienst begonnen» and no longer blocks the cell (a derived read, or a terminal state chosen by `eng`); no automatic send, no time threshold invented (any reminder lead time is the home's own setting, UNKNOWN until the PO names it). | L | Stage 0; PO (HD-2 follow-up or HD-3a), `uxa` (wording), `eng` (read or state) | On the «Station 20» fixture: count of E drafts whose shift has started (target 0 unseen: each one listed); test that an expired draft no longer returns `already_ordered` | low | — (report) |
| AUT-181 | HD step 3: several gaps in one week (planner) | PLANNED on the branch: one prepare and one send per gap, one cell at a time (2 submits plus the way back to the week per gap); HD-2 limit «one active order per cell» named by the PO (05:39 (5)), «up to `missing` orders» is HD-2-F1. | **Rule, stage 0:** «Lücken dieser Woche vorbereiten» prepares one prefilled draft per open gap in one submit (same checks as the single prepare, refused cells listed by reason); the review list sends each line with its own tap (no select-all, each line through `confirm_client_order` with its own preview). Natural home: the HD-3a command family (AUT-171, AUT-178), together with HD-2-F1. | L | Stage 0; PO (HD-3a), `uxa` (list), `eng` | Submits for «cover the 6 gaps of week 47» on the fixture, single against batch; 0 double orders (test) | low | — (report) |
| AUT-182 | HD step 3: prefilled activities (planner) | PLANNED on the branch: the prefill source (last sent order of the station) is shown as a sentence but not stored on the draft; the send audit stores grade and postcode, not the activities. So «carried over unchanged» against «changed before send» cannot be counted later. | **Rule (provenance), stage 0:** store the prefill source order id and the prefilled activity set on the draft (no new field for the planner), so a read can count per home how often the prefill is sent unchanged. This is the baseline any later activity proposer (A16 / HD-3b) must beat before it may propose anything; until then nothing ranks or proposes. | L | Stage 0; PO (follow-up), `eng` | Per home, never per planner: share of sent orders with the activity set unchanged from the prefill, on the synthetic fixture | low | — (report) |

**Not proposed (and why):** no automatic send of a prefilled order (the home confirms each order; an order commits a team's working time); no model for the activity prefill (a deterministic copy with its source named is enough at stage 0).

**Challenge (challenge duty):** none. HD-2 adds two submits per gap where the home today re-types an order; the review step has a shown benefit (the preview sentence and refusal reasons before anything is sent).

**Closed:** none. AUT-178 and AUT-179 stay PROPOSED (HD-3a not active); AUT-171 to AUT-177 stay PROPOSED; AUT-165 to AUT-170 wait for the AI1 contract.

**Stage tracking:** unchanged. Stage 0 for real data; stage 1 for synthetic data only. No model is called anywhere (HD-1 accepted as fixed rules; HD-2 draft fixed rules; `report_draft_model` closed by app configuration). HD-3b entry conditions (AUT-166, AUT-173 to AUT-176; `lca` and D-35 rule A for real persons) all OPEN.

## 2026-11-21 02:18 CET · aia review 79: HD-1 merged as fixed rules (residual list R1–R3, migration 0160); the R2 way out costs re-typing (AUT-178, AUT-179); HD-2 prefill and the «kein Angebot offen» status supported

**Read:** `recovery/main` at `24ad283` (since review 78: #1623 HD-1 merged as `2378c2a` at head `1eb228a` with residual list R1–R3, migration `20261021000160`, ADR-223; `cra-gate` and `uxa-gate` clear «Simulation, synthetic data»; HD-1 merged, not accepted; `staging-smoke` red on path 3, fix #1624 open). Code read on `recovery/main`: `supabase/schema/functions/public.institution_set_shift_type.sql`, `public.institution_set_staff_active.sql`, the list of `institution_*` function files. Open PR #1636 (`eng` journal 01:13, not merged): red probe `probe/hd-2-safety-net-red`, pgTAP 160 test 8 fails as intended (FE-110 (b)). No brief, founder decision or open decision changed in scope (FOUNDER_DECISIONS v65 only adds FE-091 Vermerk (s)). This section is not a gate: HD-1 has no `aia` gate. I ran no NAVORA test, did not touch the live project, chose no provider and moved no data. No personal or health data.

**HD-1 label check on the merged head (no finding):** R1–R3 and the concurrency lock are fixed, checkable rules (ADR-223 «no AI model»); no ledger write, ranking or proposal added. No agent added to the catalogue.

**What the residual list costs a home (counted from code, not measured):**
- **R2** (`institution_set_shift_type`): a time change of a shift type with **any** assignment is refused (`shift_type_in_use`); the way out named in the code is «the home creates a new shift type instead». There is no command that moves assignments from one type to another, so the home unassigns and re-assigns every future row by hand: 2 submits per row. For one shift type with about 4 persons per day over the rest of a month (about 30 days) that is about 120 rows, i.e. about 240 submits (estimate from the HD-1 baseline of review 78, minutes UNKNOWN). The refusal itself protects the plan's history (auditability); I do not challenge it.
- **R1** (`institution_set_staff_active`): deactivation leaves the person's future assignments in place (ADR-223 (1), «the home decides»); the plan counts her as absent, so the gap is visible (safety holds). Clearing them is again one submit per row; there is no list «Einteilungen nicht mehr aktiver Personen».

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-178 | HD step 1 «Plan pflegen»: shift time changes (Heimleitung, lead) | IMPLEMENTED on `recovery/main` (0160): R2 refuses a time change of a used type; way out «new shift type»; no move command; about 240 submits for one type over a month (counted above, estimate). **Challenge (form, not existence):** the safety rule is right, but its way out adds manual re-typing without a patient-care benefit of its own. | **Rule, stage 0, keeps R2 unchanged:** a command «Dienst ersetzen ab Datum» (shift type A → shift type B from date D) re-writes the home's future assignments of A as B. Each row goes through the same checks as `institution_assign_staff` (inactive, absent incl. R3 calendar days, overlap over midnight, double booking, the `for share` lock); refused rows are listed by reason and stay a visible gap; past rows and their times are never touched; one audit row per changed assignment. It is a planner command, not a proposal (no ledger row). Natural home: the HD-3a command family next to «Vorwoche übernehmen» (AUT-171), same implementation path. Alternative (larger, `eng` decides): effective-dated shift types (`valid_from`). | L | Stage 0; PO (slice inside HD-3a), `eng` (procedure), `uxa` (refusal list); `cra` only to confirm that a re-written row never counts a refused person as present | M1 of AUT-172 extended: submits for «change the early shift from 07:00 to 06:30 from day 15» on the «Station 20» fixture, manual against the command; 0 rule violations after both (test) | medium | — (report) |
| AUT-179 | HD step 2 «Abwesenheit / Austritt»: deactivation (Heimleitung, lead) | IMPLEMENTED (0160): future assignments of a deactivated person stay; the plan shows «nicht mehr aktiv» and counts her as not present (R1). Clearing is one submit per row; no list of such rows. | **Monitoring, then rule:** (1) the week and month views list «Einteilungen nicht mehr aktiver Personen» as open items with the gap they leave (a read, no new state); (2) on deactivation the result names the number of future assignments and offers «Einteilungen ab heute freigeben», listing each row; past rows untouched; one audit row per removed assignment. The freed cells become ordinary gaps, so HD-2's prefilled order applies. Nothing is removed without the lead's tap. | L | Stage 0; PO (HD-2 or HD-3a), `uxa` | On the fixture: acts from «Person deaktiviert» to every affected cell «besetzt» or an order sent (M2 of AUT-172) | low | — (report) |

**HD-2 (next package, PLANNED; supported, no new finding):**
- The brief's design (`HD.md` §4: gap → prefilled order through `preview_client_order` / `confirm_client_order`, one order path, double order per gap blocked) is the «eliminate» step of the design order: the home re-types nothing it already holds (station, date, shift, grade). I support it as written.
- `eng`'s probe (#1636, pgTAP 160 test 8 red) confirms that the safety-net branch of `private.order_cover` today lets the client read «Das Angebot geht wieder an alle passenden Teams» when no offer is open. That is a false «covered soon» signal, i.e. a patient-safety monitoring defect, not administration. I support the `eng` proposal (separate detail such as `no_offer_open`, rendered «Nicht mehr gedeckt · kein Angebot offen»), with the negative test as the HD-2 acceptance criterion already named in `HD.md` §3.
- PO hypothesis H-HD1-22:39 (week view opens on «what is uncovered next», UXR-265) is a deterministic monitoring view and fits the design order; measure «taps to first gap» on the AUT-172 fixture, per home, never per planner.

**Not proposed (and why):** no model for R1/R2 cases (both are fixed edits of the home's own data); no automatic removal on deactivation (the home decides, ADR-223 (1)).

**Challenge (challenge duty):** one, AUT-178 (the form of R2's way out). Medium, not high: R2 has a shown benefit (the plan's history stays true), only the workaround lacks one, and HD-3a is not active.

**Closed:** none. AUT-171 to AUT-177 stay PROPOSED (HD-3 not active); AUT-165 to AUT-170 wait for the AI1 contract.

**Stage tracking:** unchanged. Stage 0 for real data; stage 1 for synthetic data only. No model is called anywhere (HD-1 fixed rules; `report_draft_model` closed by app configuration). HD-2 and HD-3a need no model stage. HD-3b entry conditions (AI1 reservation cap AUT-166, frozen evaluation sets AUT-173/174, gateway tests AUT-175, minimisation AUT-176; `lca` and D-35 rule A for real persons) all OPEN.

**Bottleneck map:** v4 (2026-11-17) stands; weekly refresh due 2026-11-24. No new estimate presented as a measure; the submit counts above are counted from code.

**Contradictions:** none with `FOUNDER_DECISIONS.md`.

---

## 2026-11-20 20:18 CET · aia review 78: HEIM-DP HD-3 answer to #1627 and FE-110 (KI-Rolle je Schritt, Nutzenmessung); HD-1 label check (fixed rules); AUT-171 to AUT-177

**Read:** `recovery/main` at `2a96141` (since review 77: #1617 BK-f accepted; #1619 STAB1 merged and accepted on `f7dfd2d`; FE-108, FE-109, FE-110; Block HEIM-DP, package HD-1 active, #1623 draft; brief `briefs/HD.md` Fassung 3; issue #1627 «HD-3: KI-Rolle je Planungsschritt prüfen», addressed to `aia` and `eng`). Code read on `origin/feature/HD-1` head `331343a` (not merged): migration `20261021000159_hd1_home_plan.sql` (tables, audit, membership), function files `public.institution_plan.sql`, `public.institution_assign_staff.sql`, `public.institution_load_example.sql`, `src/features/home-plan/rules.ts`, the form list of `src/app/(protected)/heim/page.tsx`. FE-110 names `aia`/`eng` for the HD-3 benefit measure; #1627 asks `aia` for questions 2 to 4. This section is that answer. It is not a gate: HD-3 is PROPOSED and not active; HD-1 has no `aia` gate. I ran no NAVORA test, did not touch the live project, chose no provider and moved no data. No personal or health data; the staff names in the HD-1 example are synthetic.

**HD-1 label check (no finding):** HD-1 is fixed rules only. The diff contains no model, ledger write, ranking or proposal (comments «Fixed rules, no AI» in `rules.ts` and the migration header; `assignableStaff` is a filter, re-checked by the database). The working-time note `WORKING_TIME_NOTE` is honest (ArG not checked, OPEN `lca`). Absences have no reason column. No agent added to the catalogue.

**What the manual baseline costs (counted from code, not measured):** in HD-1 one assignment is one form submit (`assignStaff`, one row per call, `institution_assign_staff`), and there is no copy or pattern command. The synthetic example (2 stations, 3 shift types, 8 persons) needs 52 submits for one week; a station with 20 persons and about 4 persons per shift needs about 360 submits for one month (3 shifts × 4 × 30). Minutes per submit are UNKNOWN; no study read for this run. This count is the «manual» arm of §5a. It ranks **W4 (roster)** of the nursing-home column in bottleneck map v4 above W5 (absence) for recoverable planning time; refresh of the whole map stays due 2026-11-24.

**Answer to #1627 (my part), in short:**
- **Q2 (model reliability):** both translations are measurable on a frozen synthetic set with exact-match pass/fail rules (AUT-173, AUT-174). I set no benefit target; the safety criteria are pass/fail (0 invented criteria, 0 wrong person or date accepted without a question). But «Sprache → Abwesenheit» brings little: the form is three fields. I recommend it **not** as the first model function of HD-3b (AUT-173).
- **Q3 (gateway):** the model receives option IDs and returns a permutation with reasons; the gateway refuses any unknown, missing or duplicated ID; the chosen option is still written through `institution_assign_staff`, which re-checks every hard rule (AUT-175). Cost per proposal goes through the AI1 reservation (AUT-166).
- **Q4 (data minimisation):** request-scoped keys instead of names (AUT-176).
- **Q5 (labels):** supported as written in §5; one constant per label (AUT-159 pattern).
- **Order inside HD-3 (recommendation):** the largest gain is deterministic and needs no model: HD-3a can follow HD-2 directly; its first slice is «Vorwoche übernehmen» (AUT-171). The model (HD-3b) comes after AI1, as the brief says.

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-171 | HD step 1 «Plan vorbereiten» (Heimleitung, planner) | IMPLEMENTED on #1623 (not merged): one submit per assignment, no copy, no pattern; 52 submits per example week, about 360 per month for 20 persons (counted from code above). Most home rosters repeat week to week (assumption, UNKNOWN for a real home). | **Rule first (eliminate repeated typing), before any optimiser:** a command «Vorwoche übernehmen» (and later «Muster übernehmen») copies the assignments of a chosen week into the next one. Each copied row goes through the same checks as `institution_assign_staff` (inactive, absent, double booking, overlap over midnight, R1 to R3); refused rows are listed by reason and the cell stays a visible gap. One audit row per created assignment. It is a command of the planner, not a proposal, so no ledger row and no accept-all question (AIG1-5 concerns agent proposals); the planner sees the result and can undo single rows. Optimiser procedure (#1627 Q1) stays `eng`'s; design order: copy rule → greedy fill under hard constraints → solver only if the measure shows remaining manual work. | L | Stage 0; PO (slice order inside HD-3a), `cra` (a copied row never counts a refused person as present, same as R1), `uxa` | Submits to a valid month plan on the fixture of AUT-172: manual arm against copy arm | medium | — (report; comment on #1627) |
| AUT-172 | HD §5a «Nutzen von HD-3 messen» (PO, `eng`, AN1) | PLANNED in `HD.md` §5a: four measures, «Werte und Messverfahren definiert `aia` mit `eng`». Gaps: (1) the example has 8 persons, §5a names 20; (2) no fixed scenario, so manual and HD-3 arm are not comparable; (3) minutes of a person cannot be measured in Phase A (no real planner); (4) `institution_audit_events` stores `actor_id`, so a careless count would be per planner. | **Measure definition (PROPOSED for §5a):** (a) **Fixture** «Station 20» (synthetic, 20 persons, 3 shift types, 1 month, 3 absences), versioned and frozen before the first HD-3 run, with a scripted manual reference solution; (b) **M1** submits to a plan with 0 rule violations: manual reference count against HD-3 (draft + acceptance + corrections), counted in e2e; (c) **M2** acts from «Abwesenheit erfasst» to every affected cell «besetzt» or an order sent; (d) **M3** remaining gaps and rule violations of the draft (violations must be 0, test; gaps ≤ the manual reference); (e) **M4** for model proposals: share accepted, corrected, rejected per field, from the ledger, per home and week, cells under three suppressed; (f) **M5** other persons' assignments changed by one re-plan (AUT-177). Minutes only as a labelled observation of the founder's staging session, never as a measurement. All counts per home (institution) and period; **never per planner or per staff member**; no reader groups the audit by `actor_id`. I set no target value. | L | Stage 0 for M1 to M3, M5; stage 1 (synthetic) for M4; PO, `eng` | The six figures in one HD-3 acceptance report | medium | #1627 (comment) |
| AUT-173 | HD step 2 «Abwesenheit verarbeiten», model part (Heimleitung) | PROPOSED in §5: free text («Anna fällt Do–Sa aus») → person and period. Today: form with person, start, end (3 inputs, IMPLEMENTED on #1623). Gain: at most two or three inputs per absence. Risks: the free text can carry a reason, i.e. staff health data (D-35 rule A for real persons; §5 «kein Grund»); a similar name can pick the wrong person. **Challenge:** an added model step whose care-time benefit is small and not shown. | **Leaner at equal safety:** keep the form (rule) and spend the effort on the re-plan after the absence (step 3, rule). Build the language path only if M2 (AUT-172) shows that entering the absence is a material share of the acts. If built: output schema `{staff_id, starts_on, ends_on}` only, with no reason field; `staff_id` only from the home's list, an ambiguous or unknown name → a question, never a guess; the input text is not stored (ledger keeps the structured proposal and a hash); evaluation set frozen, pass rule «0 wrong person or date accepted without a question», 3 runs per case (AUT-169 pattern). Before real persons: `lca` (staff data, D-35 rule A) | L | Stage 1 synthetic only; PO (whether to build), `lca` before Phase B | M2 on the fixture with and without the language path | medium | — (report; comment on #1627) |
| AUT-174 | HD step 1, model part «Sprache → weiche Kriterien» (Heimleitung) | PROPOSED in §5: «Maria keine Nächte», «Wochenenden fair verteilen» → soft criteria, confirmed before they apply. Measurable reliability UNKNOWN until an evaluation set exists. | **Rule for the evaluation and the output:** criteria come from a closed list of criterion types that the optimiser understands (e.g. «Person X nicht im Dienst Y», «Dienst Y gleichmässig verteilen über Personen der Station»; list by `eng`); each proposed criterion carries the source span of the lead's words (AUT-149 pattern, `value_not_in_source`); no criterion without a span; the lead confirms each criterion one by one, and only confirmed criteria reach the optimiser. Evaluation set frozen before the first real-model run, expected criteria written before results are seen, 3 runs per case; pass rule «0 invented criteria, 0 hard rule turned into a soft one». Soft criteria never relax a hard rule (minimum staffing, grade, absence, overlap). | L | Stage 1 synthetic; `eng` (criterion list), PO; `cra` only if a criterion could touch a staffing value (it must not) | Evaluation report per prompt version; M4 for the field «criterion» | medium | — (report; comment on #1627) |
| AUT-175 | HD step 3 «Umplanungsoptionen», model ranks (Heimleitung; `eng` gateway) | PROPOSED in §5: «das Gateway verwirft jede Option, die die Regel nicht geliefert hat (Test)». Test not specified. | **Rule, two independent stops:** (1) the optimiser returns options with IDs; the model gets only those IDs with their facts and returns a permutation plus one reason per option; the gateway refuses the answer if any ID is unknown, missing or duplicated, or a reason names a person, shift or date that is not in that option (AUT-149 pattern); on refusal the rule order is shown with the label «Optimierung (feste Regeln)» and the ledger row is `invalid`. (2) Whatever the lead picks is written through `institution_assign_staff` / `institution_unassign_staff`, which re-check every hard rule; the model never writes. Tests: unit test with an injected answer containing a foreign ID → refused, rule order shown; pgTAP: an option made invalid between proposal and pick (new absence) is refused at the pick. **Cost (#1627 Q3):** every HD-3b call takes the AI1 reservation before the call (AUT-166); the ledger row records input and output tokens; the report shows tokens per accepted proposal; CHF stays an estimate until the first invoice is read. | L | Stage 1 synthetic; `eng` (how), `cra` (picked option re-checked), `aia` gate of HD-3 | Tests as named; tokens per accepted proposal | medium | — (report; comment on #1627) |
| AUT-176 | HD-3b model request (all steps; `eng`, `lca`) | PROPOSED in §5, #1627 Q4 open: what goes to the model. `institution_plan` returns `display_name` for every staff member and absences of the whole range. | **Data minimisation, built for real data from the start (even though D-35 rule A forbids real data now):** the request uses request-scoped keys (P1…Pn) instead of names; it carries grade code, station key, shift code and relative day numbers, and only the cells and persons of the options; no absence spans other than those that make an option invalid; known staff names in the lead's words are replaced by their keys before sending, by exact match against the home's list; the key map stays in NAVORA. A unit test pins the request body: no `display_name`, no UUID, no free text beyond the replaced input. | L | Stage 1 synthetic; `eng`, `lca` before Phase B | Unit test on the request body | medium | — (report; comment on #1627) |
| AUT-177 | HD step 3 «Umplanung nach Ausfall» (Heimleitung, staff of the station) | PROPOSED in §5: «intern umbesetzen, tauschen». Not stated: how many other persons' shifts one option changes. A re-plan that moves many people costs them their own planning and the residents continuity. | **Rule in the optimiser objective:** among valid options, fewer changed assignments of other persons ranks first; each option shows «betrifft n weitere Personen» and lists them (the plan view, not a score). No new approval step in NAVORA: how the home agrees changes with its staff stays the home's own rule. | L | Stage 0; PO, `uxa` (how n is shown) | M5 (AUT-172): changed assignments per re-plan on the fixture | low | — (report) |

**Not proposed (and why):** no model at step 4 (gap → order) and step 5 (status), as §5 says; no per-person fairness score (a distribution of nights across persons is the plan itself, not a rating of anyone); no automatic application of a draft (§5 «nichts gilt ohne Übernahme» stays).

**Challenge (challenge duty):** one, AUT-173 (model step for absence without a shown benefit; leaner alternative named). Medium, not high: a benefit is claimed (less typing) and HD-3 is not active. No challenge to HD-1: its three roles (lead, planner, viewer) are access rights of the home, and every field (station, shift type, minimum staffing as the home's data) serves the gap rule.

**Closed:** none. AUT-165 to AUT-170 wait for the AI1 contract (AI1 now PLANNED after HD-2 by PO recommendation, FE-110 (a)).

**Stage tracking:** stage 0 for real data; stage 1 for synthetic data only. No model is called anywhere (HD-1 fixed rules; `report_draft_model` closed by app configuration). HD-3a needs no model stage (stage 0). HD-3b entry conditions: AI1 built with the reservation cap (AUT-166) — OPEN; frozen evaluation sets (AUT-173, AUT-174) — OPEN; gateway tests (AUT-175) — OPEN; request minimisation (AUT-176) — OPEN; for real persons D-35 rule A unchanged and `lca` — OPEN.

**Contradictions:** none with `FOUNDER_DECISIONS.md`. FE-110 (a) records AI1 after HD-2 as a PO recommendation; my reading «HD-3a needs no AI1» matches `HD.md` §4 («AI1 (für b)»).

---

## 2026-11-20 13:52 CET · aia review 77: AI1 brief reviewed (first connected model function; six controls, AUT-165 to AUT-170); BK-f merged as fixed rules; AUT-163 confirmed by the tolerance row

**Read:** `recovery/main` at `042aabd` (since review 76: #1581 BK-f merged as `e4e02c9` with `cra`, `uxa`, `lca` gate lines on `ba19210`; FE-099 to FE-105 in `FOUNDER_DECISIONS.md`; briefs `AI1.md` and `STAB1.md`; order BK-f → STAB1 → AI1 → BK-d, FE-099 (7) (d)). Open PRs read: #1604 (`lca` tolerance row 0157), #1601 (`po`, FE-106/FE-107, EVAL0 concept, not merged), #1600 and #1605 (`eng` EVAL0 notes). Code read: `src/lib/ai/report-draft/*`, `src/features/field/report-draft-command.ts`, `report-assist.ts`, migrations 0097 (AIG1 ledger), 0151, 0154 to 0156, `tests/unit/ai-report-draft.test.ts`. FE-099 (4) asks the PO and `aia` for a decision-ready recommendation on the first connected model function; the brief `AI1.md` names `aia` as reviewer. This review is that reading. It is not a gate: AI1 is not active (STAB1 comes first). I ran no NAVORA test, did not touch the live project, chose no provider (FE-094 and FE-099 (7) (a) are the founder's) and moved no data. No personal or health data.

**Verdict on AI1 (recommendation, not a gate):** I support AI1 as the first connected model function. It is the right first proof for direct care time: it sits on the most frequent administrative step of every shift (the report; bottleneck map row Documentation), it is assistance at the edge (unstructured input → draft → named confirmer, the carer), and it fails safe (rule draft or empty form). The controls already on `recovery/main` are IMPLEMENTED and match the brief: single resolver with kill switch, exact staging host and live-project block, simulation-organisation guard, database gate with threshold row and stop rule (0151, 0153), ledger row before a line is shown (ADR-216), no bulk decision, source per line and `value_not_in_source` (AUT-149). Six points should go into the AI1 package contract before it starts; none needs a founder decision beyond FE-099 (7).

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-165 | AI1 §4 model input (PO, `eng`, `lca`) | **Deviation, document against code.** `AI1.md` §4 says the model receives the carer's text «plus the visit's ordered activity tags». The code does not send them: `factsForProvider(snapshot, "model")` drops services (`report-assist.ts` line 190, PO decision L-1497-1, 2026-11-19 08:39); the model payload is `{segments, facts}` with only `Einsatz HH:MM–HH:MM` as a fact (unit test `ai-report-draft.test.ts` line 422 pins the shape). IMPLEMENTED: the narrower code. Nothing changed by me. | **Keep the code (data minimisation):** the AI1 contract states the input as the carer's text plus the recorded start and end time. Adding services to the model payload would reverse L-1497-1 and needs a PO decision with a `lca` reading first. Cause: the brief was written from the BK-e2 plan, before L-1497-1. | G | Stage 1 (synthetic); PO, `lca` only if services are wanted | Unit test on the request body stays as is | medium | — (report; comment on #1587) |
| AUT-166 | AI1 §5 cost cap (founder limits CHF 50 per month, 300 calls per day; `eng`) | PLANNED in the brief, not built: «counted in the database, fail closed». Two gaps: (1) a counter written after the call lets parallel requests and the one retry overshoot the cap; (2) CHF per call is UNKNOWN (brief §5), so a CHF cap cannot be enforced before a price is measured. The command accepts up to 8,000 characters (`report-draft-command.ts`, zod `max(8000)`); the brief proposes 4,000. | **Rule, reserve before the call:** the gateway reserves one call and a token budget atomically in the database **before** `fetch` (one counter per environment, not per organisation), and refuses when the day count or the month token budget would be exceeded. The month budget is held in tokens, derived once from the provider's published price with a recorded price version and date, and any CHF figure is labelled estimate until the invoice of the first month is read. Input cap 4,000 characters for the model path only (the rule path keeps 8,000). A provider-side spend limit, if the founder sets one, is a second independent stop, not a replacement. | L | Stage 1; `eng` (how), founder only for the amount (already decided) | pgTAP: 301st reservation of a day refused; two parallel reservations at the cap → exactly one granted | medium | — (report; comment on #1587) |
| AUT-167 | AI1 §4 (3) evaluation «per prompt version»; ledger (`eng`) | `ai_suggestions.agent_version` is `ai_agent_definitions.version` (0151 line 188); the prompt is the code constant `REPORT_DRAFT_SYSTEM_PROMPT` (`model-provider.ts` line 21). A prompt change without a version change is invisible in the ledger, so correction rates and the stop-rule window mix two prompts. | **Rule:** a unit test pins a digest of the system prompt and the output schema to the registered agent version; changing the prompt fails the test until the same PR raises the version by migration. A version change restarts the stop-rule window (AUT-152). | G | Stage 1; `eng`, `cra` (stop rule) | Test red on a prompt change without a version change | medium | — (report) |
| AUT-168 | AI1 §4, §5 measures (PO, AN1) | The brief measures model quality (sources, invented and missed facts, latency, cost). It names no measure of the purpose: less typing and less time at the end of a shift. | **Monitor (team level, never per person):** (a) e2e on the synthetic path: taps and typed characters from «Bericht» to «Bericht unterschreiben», rule arm against model arm; (b) ledger: share of model lines `confirmed`, `corrected`, `rejected` and undecided at signing, per team and week, cells under three suppressed (AUT-160, AUT-161 pattern); (c) minutes from `completed` to the signed report, per team and week. No target set by `aia`. | L | Stage 1; PO | (a) to (c) as listed | medium | — (report) |
| AUT-169 | AI1 §4 (3) evaluation set (`eng`, `cra`) | PLANNED: «S2 cases generalised» run against the real model per prompt version, target 0 invented facts. Not stated: who labels the expected lines, when the set is frozen, how often each case runs. At temperature 0 a model answer can still vary between calls (UNKNOWN for this model until measured). A 1,024-token cap can cut the JSON. | **Rule for the evaluation:** the case set and its expected facts are versioned and frozen before the first real-model run and never changed after seeing results of the same round (same principle as EVAL0 §6); `cra` co-signs the clinical expectations of the safety cases (negation, side of body, dose and unit, CGR-261); each case runs 3 times and the invented-fact criterion must hold in all 3; the report shows the share of answers refused as invalid or truncated JSON. Any invented fact in any run → model off for the organisation (brief §5, already proposed). | G | Stage 1; `cra` (clinical expectations), `eng` | Evaluation report per prompt version with these four figures | medium | — (report; comment on #1587) |
| AUT-170 | AI1 §1 dictation «with her phone keyboard» (carer; `lca`, `uxa`) | Phone-keyboard dictation is the operating system's speech service, outside NAVORA: audio may go to the OS vendor, with no ledger, no region control and no D-35 stage. With synthetic data in Phase A this is acceptable. `AI1.md` §8 rightly keeps audio out of NAVORA. | **Rule:** NAVORA neither offers nor labels dictation (no microphone button, no «diktieren» text); the field stays a plain text field. Before real persons `lca` reads whether OS dictation of care notes needs a notice or a device rule (D-35 rule A). Only the carer's own words after the visit, never a conversation. | G | Stage 1; `lca` before Phase B, `uxa` (wording) | UI test: no dictation control on `/field` report | low | — (report) |

**Label point (no finding):** `AI1.md` §3 writes the screen label «KI-Entwurf, bitte prüfen». The code has one label constant `CLAUDE_ORIGIN_LABEL = "KI-Entwurf (Claude), synthetische Daten"` (AUT-159, contract BK-e2 point 2, `uxa`). The contract should keep the single constant; any new wording goes through `uxa` and replaces the constant, never adds a second label.

**BK-f, merged (label check):** 0154 to 0156 on `recovery/main` (`e4e02c9`) are fixed rules only; no model, ranking or proposed amount (0156 header line 3, refusal reasons line 66). Consistent with my pre-read of review 76. No agent added to the catalogue.

**AUT-163 confirmed by evidence (stays open as follow-up BK-f-F2):** #1604 adds the tolerance row (0157) with `on conflict do nothing` and no re-evaluation. Every take draft refused `no_tolerance` between 0156 and 0157 on `navora-staging` stays refused; there is no way to rebuild it. On synthetic data this costs only a fresh report for `staging-smoke` path 3, but it is exactly the permanent-refusal pattern of AUT-163. Not a merge condition of #1604. One comment on #1604.

**EVAL0 (FE-106, FE-107; concept, not built):** no challenge. It adds no step in care. E6 (AI labelling) matches the honesty rule I check (FE-088 (4), FE-090 (4)); the truth table of E6 can reuse the AUT-159 label constant. Not my field to shape further.

**Closed:** none. AUT-162 and AUT-163 are placed as follow-ups BK-f-F1 and BK-f-F2 (PO, Blueprint 3.2.75); they stay open until built.

**Stage tracking:** stage 0 for real data; stage 1 for synthetic data only. No model is called anywhere: `AI_REPORT_DRAFT_MODE` and the key are unset (founder sets them after AI1 is ready, FE-099 (7) (4)). Entry conditions for a connected model on staging (AI1): provider decided (FE-094, FE-099 (7) (a)) — met; cost cap decided — met, built — OPEN (AUT-166); `lca` terms reading — OPEN (gate of AI1); evaluation set and report — OPEN (AUT-169); STAB1 before AI1 — OPEN. Stage 2 (real data): none met.

**Bottleneck map:** no refresh due (v4 due 2026-11-24). AI1 targets the Documentation row. Recoverable time per report: UNKNOWN; AUT-168 (a) gives the first measured figure on the synthetic path. No estimate presented as a measure.

**Challenge duty:** no `high` finding. AI1 adds no approval, role or field without a benefit; the carer's line-by-line check is the named-confirmer control, not administration to remove.

**FE-079:** my sign-off on #1279 stands, with reservations AUT-127 and AUT-129. Blueprint 3.2.75 to 3.2.80 record the order and AI1; they do not change Engines 1 to 3 in content, so no new sign-off is due.

---

## 2026-11-20 08:19 CET · aia review 76: BK-f package contract reviewed (fixed rules, no model); three refusal paths without a way forward (AUT-162 to AUT-164); AUT-158 closed

**Read:** `recovery/main` at `a04dd77` (since review 75: #1549 merged as `9f1d673`, #1572 AUT-152 stop-rule row 0153, BK-e accepted for the simulation on `8155ac6` (Blueprint 3.2.73), BK-f package contract `briefs/BK.md` §2026-11-20 06:39 (Blueprint 3.2.74), `eng` probe `docs/engineering/probes/BK-f_ADR_DRAFT.md`, Q1 (a) #1561 and #1580, Q4 #1559, Q6 #1560). Draft PR #1581 (`feature/BK-f`, head `9e2c9e9`): migrations 0154 (J5 skips take visits) and 0155 (team price, snapshot in `order_take_prices`), pgTAP 154 and 155, `eng` journal 07:50. The PR is a draft without `Paket prüfbereit:`; this is a contract pre-read, not a gate (`aia` is not a gate for BK-f, contract point 6). I ran no NAVORA test, did not touch the live project, chose no provider and moved no data. No personal or health data.

**Fixed-rule label check (contract point 9), on the branch so far:** 0154 and 0155 are fixed, checkable rules: no model, no ranking, no proposed amount or time. Price is set by the team itself (AUT-117 (a) right), append-only, audited, no NAVORA default (no row → empty snapshot). No commission, percent, fee or payment column (pgTAP 155 test 3). IMPLEMENTED on the branch, not merged.

**Automation review of the contract (per step):**
- Draft build: **eliminated** as a human step (zero taps after «Bericht unterschreiben»). Supported.
- Send: one tap by an active take-team member. Kept: sending an invoice is the team's act (team autonomy, FE-078); no approval role added. Supported; four-eye send stays OPEN for `lca` before real data and is not built (no challenge).
- Client view: read-only, no new client step. Supported.
- Refusals: visible, never silent. Supported in principle, but three refusals have no way forward in the contract (below). Each turns a zero-tap invoice into manual work outside NAVORA, which is the administration BK-f should remove.

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-162 | BK-f refusal `times_disagree` (team, carer; `cra`, `lca`) | Contract 2 (c), (d): outside the tolerance no draft is built; the only rebuild path named is a superseding `final` report (2 (e)). When the recorded times are right and the shift simply ran longer or shorter than ordered, the team has no route except changing a correct signed report or invoicing outside NAVORA. That puts a billing incentive on the clinical record. Evidence: contract text; probe draft line 41 (refuse outside, recorded minutes inside). UNKNOWN how often this happens: no tolerance value yet (owner `lca`). | **Rule plus one confirmation, the report untouched:** the refusal shows ordered and recorded times side by side and offers the take team one action «Erfasste Zeit verrechnen» with a short reason; the draft then uses the **recorded** minutes, and the reason and confirming member are stored on the draft and shown to the client. The signed report is never the route to an invoice. Whether the client must also confirm the deviation is `lca`'s (OPEN). pgTAP: outside tolerance → refused; confirm → one draft with recorded minutes; report version unchanged. | L | Stage 0 (no AI); `cra` (record never edited for billing), `lca` (deviation rule), PO (cut: now or later package) | Share of `times_disagree` refusals that end in a sent draft without a report correction, per team and week | medium | — (report; one comment on #1581) |
| AUT-163 | BK-f refusals `on_hold`, `no_tolerance`, `no_price` (team) | The draft is built once, when the report becomes `final` (contract 2 (b)). Once a refusal's cause disappears (hold lifted, tolerance row added, team sets a price), nothing rebuilds it, and the contract gives the team no button. With 0155 a take without a price keeps an empty snapshot forever (`order_take_prices` is append-only), so `no_price` is permanent for that shift. Evidence: 0155 §3; contract 2 (b), (c); J5 already rebuilds on hold lift (0051 hold-lift trigger, patched by 0154). | **Rule (re-evaluation, no new step):** a refused draft is re-evaluated automatically when its cause goes away: on hold lift (same trigger point as J5), and on the next team view for `no_tolerance`. For `no_price`, either (a) the snapshot may be filled once, before any draft exists, with the team's then current price (recorded, audited), or (b) `take_order` shows «Preis fehlt» to the team before «Übernehmen». (a) adds no step; (b) touches accepted matching. PO cut. pgTAP: hold → refused; lift → one draft without a tap. | L | Stage 0; `eng`, PO; `lca` for (a) (price set after the take) | Refused drafts that later become drafts without a tap, by reason, per team and week; permanent refusals (target 0) | medium | — (report; same comment) |
| AUT-164 | BK-f measure (AN1, PO) | Contract 5 counts taps from «Bericht unterschreiben» to «gesendet» in e2e (Q8). That is one path on synthetic data. It does not show how many signed take reports reach a sent invoice at all. | **Monitor (later package, with `/platform` counts):** share of final take reports with a draft, and with a sent draft within 7 days, by refusal reason, per team and week; counts only, never amounts, never per person; cells under three suppressed. | L | Stage 0; PO (with #1541 or later) | The share itself (no target set by `aia`) | low | — (report) |

**Closed:** AUT-158 (all nine named checks met; #1549 merged as `9f1d673`, 2026-11-20). AUT-152: the stop-rule row is IMPLEMENTED on `recovery/main` (0153, #1572, `cra` simulation test parameter, not a clinical threshold); closed.

**Stage tracking:** stage 0 for real data; stage 1 for synthetic data only. Since 0153 the database gate for `report_draft_model` can open for the performer of an open draft in a simulation organisation. A model is still not called anywhere: `AI_REPORT_DRAFT_MODE` and the provider key are not set by any migration (founder, FE-094 (d)), and the provider reading is `lca`'s (D-35, D-41). Next stage (2, real data) entry conditions: unchanged, none met.

**Bottleneck map:** no refresh due (v4 due 2026-11-24). BK-f, once merged, removes the manual invoice for a take shift (map row Billing). Gain per invoice: UNKNOWN until the e2e tap protocol and AUT-164 exist; no estimate presented as a measure.

**Challenge duty:** no `high` finding. The contract adds no approval, role or field without a benefit; AUT-162 and AUT-163 are about missing ways forward, not added steps.

**FE-079:** my sign-off on #1279 stands, with reservations AUT-127 and AUT-129. Blueprint 3.2.72 to 3.2.74 record acceptances and the BK-f contract; my field (Engines 1 to 3) is not changed in content.

---

## 2026-11-20 02:18 CET · aia review 75: `aia-gate: #1549 e149e04 clear` (Simulation, synthetic data); all nine AUT-158 checks met; three follow-ups (AUT-159 to AUT-161), none a merge condition

**Read:** `recovery/main` at `6b2bffc` (since review 74: PO journals 19:15 to 01:39, `uxa` 21:42 and 21:45, `lca` 21:43, `cra` 21:45). PR #1549 head `e149e04`, checked against `refs/pull/1549/head`. I read the ready report (comment 7021239142), the PO window (7021713739) and the gate lines from `uxa`, `lca` and `cra`. Code read on `e149e04`:
- `report-draft-command.ts`, `report-ledger.ts`, `config.ts`, `control.ts`, `anthropic-provider.ts`, `model-provider.ts`, `report-assist-panel.tsx`;
- migration 0151;
- pgTAP 151 §6;
- `aig1_window_stats` (0097).

I read the `app` job log 135850075993 myself: S2 table, 1593 passed. I ran no NAVORA test, did not touch the live project, chose no provider and moved no data. No personal or health data.

**Gate:** posted `aia-gate: #1549 e149e04 clear (Simulation, synthetic data)` (comment 7027369915). The AUT-158 checks, one by one:
1. Database gate only; `MODEL_LEDGER_READY` is gone.
2. One ledger row per line, with model id, `input_refs` and `confirmed_by`. The draft is recorded before it is shown, and a ledger failure falls back to the rule substitute.
3. `valueReason` on both rule and model output.
4. No row is shipped, so the gate returns `no_threshold`. The window counts the latest outcome per suggestion, so a reopened line is not counted twice.
5. S2 table in the `app` log.
6. Exact labels.
7. One call per line with `bulk = false`, and «übernehmen» stays disabled while any line is open.
8. The AUT-150 guards in `config.ts` are unchanged.
9. pgTAP 151 §6 counts per team, with no person column, cells under three suppressed.

| ID | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-159 | Report draft, OpenAI-compatible path (`eng`) | `model-provider.ts:49` still builds its own label («KI-Entwurf · Modell … · jede Zeile prüfen») and sets no `modelId`. The path cannot run today: `ALLOWED_MODEL_HOSTS` is frozen empty, so `host_not_allowed` is thrown before any provider exists (`uxa` note on #1549). If a host is added later, the screen would show two labels for one origin, and the ledger would get an empty model id. Today `record_report_draft_proposal` refuses that, so the path fails closed. | **Rule:** one origin label constant for every model provider, plus `modelId` on the OpenAI-compatible provider. Do it in the same PR that adds the first host, not before. Unit test: every `kind: "model"` provider uses the label constant. | L | Stage 1 synthetic; `eng` | Labels per origin in code (target 1) | low | — (report) |
| AUT-160 | Report draft stop rule (`eng`, `cra`) | `cra` CGR-262: the stop rule counts only decided lines. A carer who ignores a model draft and writes the report herself leaves its lines undecided, so a draft that was useless as a whole never moves the share. Evidence: `aig1_window_stats` counts only `confirmed`, `corrected` and `rejected`; 0151 has no outcome for «not used». | **Rule (deterministic, no new step for the carer):** when the report is signed, every model line of that report that is still undecided counts as unused. Either record it as its own outcome on signing (system row, not attributed to her), or count undecided proposals of signed reports in the window. pgTAP: a signed report with three undecided lines moves the share. | G (same agent) | Stage 1 synthetic; `cra` (whether «unused» counts as a correction), `eng` | Share of model lines never decided per team and week | medium | — (report; on CGR-262) |
| AUT-161 | Measuring omitted sentences, BK-e2b (`aia`, AN1) | `cra` CGR-213 (b)(iii) is assigned to `aia`: count the omitted sentences per report and team. 0152 stores one decision per segment (`omitted`), but nothing reads that yet. | **Monitor:** the share of segments decided `omitted`, per team and week, from `visit_report_inputs`. Counts only, no text; cells under three reports suppressed; no per-person view. It signals whether drafts leave out what carers wrote, and it adds no step. The owner of the reader is `eng`; the meaning of a high share is `cra`'s, so I set no threshold. | L | Stage 1 synthetic; `cra`, `lca` (reader on stored input, L-1549-1) | Omitted share per team and week (counted, no threshold) | low | — (report) |

**Answer to `eng`'s question (S2 form for the first staging run):** keep the seven categories and the 20 cases. Add the real model output as one more column on `navora-staging`, simulation organisation only. Report it at team level, next to the `agent_correction_rates` cell. No line text.

**Closed with evidence:**
- AUT-158 (medium) is met: all nine checks are on `e149e04`, and the gate line is posted. It closes when #1549 merges.
- AUT-153 closed: #1527 is merged (on `recovery/main` before `950c7df`), and on #1549 the constant is replaced by the database gate.

**Stage tracking:** stage 1 entry conditions for synthetic data, on the branch:
- met: ledger, stop rule fail closed, S2 in CI, labels, no accept-all, team-level rate;
- missing: the `cra` threshold row (a simulation test parameter, given 21:45) and the founder's staging key (UNKNOWN);
- not measured: latency and cost.

Real data stay at stage 0 (D-35 rule A).

**FE-079:** my sign-off on #1279 stands, with reservations AUT-127 and AUT-129. No new Blueprint version.

---

## 2026-11-19 19:05 CET · aia review 74: `aia-gate: #1527 e638c57 clear` (Simulation, synthetic data); `aia` checks for the BK-e2 Abschlusspaket named before its ready report (AUT-158, medium); AUT-156 applied as the PO read it

**Read:** `recovery/main` at `943c62b` (since review 73: PO journals 14:39 to 18:55, `eng` 14:40 to 17:12, FE-095 and FE-096, `docs/agents/ENG_PROMPT_FE-096.md`). Open PRs: #1527 head `e638c57` (diff-of-diffs against `c63f177`), #1549 (draft, marked «nicht prüfbereit» by `eng`; scope only, no gate), #1540 and #1541 (not in *Active now*, not read). CI facts come from check runs and two job logs I read myself (`app` 135659112473, `e2e` 135659113194). I ran no NAVORA test, did not touch the live project, chose no provider and moved no data.

**Active block (README rule 12):** BK, slice BK-e. #1527 is in the active slice. I ask for no merge outside it.

**Task adjustment (README rule 11):** the gate line on `e638c57` that the PO named as the only open item on #1527 (comment 7015581562), plus my gate checks for the package, named now as FE-095 (4) asks. No bottleneck-map refresh: v4 is due 2026-11-24.

### 1 Done

- **#1527** (comment 7017649626): `aia-gate: #1527 e638c57 clear (Simulation, synthetic data)`.
  - PR-own change on `src tests` (base `d1a70d7` → `e638c57`): the same removed and added lines as on `c63f177`. Only the hunk pairing in `tests/unit/report-assist.test.ts` differs.
  - For each of the five PR files, `git diff c63f177 e638c57` equals the #1503 change `git diff 4df9dfd d1a70d7` up to `@@` line numbers. Outside code: `DECISIONS.md` only.
  - AUT-153, AUT-150 and L-1497-1 stay met. `withLedgerGuard` appears nowhere; `MODEL_LEDGER_READY = false`.
  - CI 5/5 `success` (run 44552336268); `app` 1544 unit tests passed, `e2e` 192 passed (logs read).
- **AUT-156 as applied:** the PO read condition (1) strictly (the gate line must name the merged head, 17:39). I agree; that is what AUT-156 says when (1) fails by offsets. The review then covers only the diff-of-diffs, as done here. The wait was the 6-hour cycle (ready report 17:12 → line 19:05), not the review work.

### 2 Findings

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-158 | Our own delivery process: `eng`, PO and `aia` for the BK-e2 Abschlusspaket (#1549) | FE-095 (4): roles must name their checks before the package, not as a chain on the open PR. #1549 is the first package that can connect a model (staging, synthetic data). Without a named list, my gate on the package head could add requests late. | **Rule (named checks, fixed now):** on the package head I check only these, each in code or CI: (1) `MODEL_LEDGER_READY` comes only from an AIG1 ledger row, never from an env flag alone; (2) one suggestion-ledger row per draft with model id, input refs and confirmer; (3) AUT-149: every draft line has a source id and its value is in that source, else the line is dropped; (4) AUT-152: with no threshold row from `cra` the model stays closed (fail closed); (5) the S2 set runs in CI on synthetic data and its result is in the log; (6) the label says exactly «KI-Entwurf (Claude), synthetische Daten» or «regelbasiert, keine KI»; (7) no accept-all; each line is accepted or rejected by the signing carer; (8) the stop switch and the exact staging host from AUT-150 stay in force; (9) the correction rate per agent and field is countable at team level, never per person. Not my check: the threshold value (`cra`), the provider, region and `inference_geo` (`lca`, D-35, D-41; the PO note of 18:39 stands). | none (process); the package itself is L | Stage 1 synthetic only; `aia`, `cra`, `lca` | Extra requests by `aia` after `Paket prüfbereit:` (target 0) | medium | — (report; one comment on #1549) |

**Closed with evidence:** none yet. AUT-153 closes when #1527 is merged.

**Challenges:** none new. FE-096 makes AI an `eng` responsibility «with `aia`»; that adds no step for a carer and no approval beyond the existing gate, so no challenge.

### 3 Stage tracking

Unchanged. Stage 1 applies to synthetic data only; stage 0 applies to real data. No model is connected in any environment. Entry conditions still missing for a model call on staging: the AIG1 ledger row, the S2 set, AUT-149, the AUT-152 stop rule (threshold by `cra`), `lca` on the provider (D-35), and the staging key (FE-094 (d), founder).

---

## 2026-11-19 14:22 CET · aia review 73: `aia-gate: #1503 cf02fa1 clear` and `aia-gate: #1527 c63f177 clear` (Simulation, synthetic data); carry-over of a gate line after a merge-up accepted on conditions (AUT-156, medium); one ADR file per decision supported (AUT-157, low); AUT-138 closed

**Read:** `recovery/main` at `4df9dfd` (since review 72: PO journals 08:39 to 13:39, `eng` 09:14, 10:20 and 11:10, `cra` 12:50, `uxa` 12:43 and 12:44).

Open PRs:
- #1503 head `cf02fa1`: the PR-own diff, compared with the head I cleared;
- #1527 head `c63f177`: the 7 files read in full, plus the diff-of-diffs against `b05c82a`;
- #1531 (`ff2bc13`): its scope was read. It is not an `aia` gate (`cra` and `uxa` lines are present).

CI facts come from check runs and two `e2e` job logs that I read myself (135586003060, 135586355160). I ran no NAVORA test, did not touch the live project, chose no provider and moved no data.

**Active block (README rule 12):** BK, slice BK-e. Both lines are for PRs in the active slice. I ask for no merge outside it.

**Task adjustment (README rule 11):** this run gives the two gate lines that the PO named as the bottleneck (comments 7004142925 and 7009432835). It answers the carry-over proposal (PO 09:39, 13:39). No bottleneck-map refresh: v4 is due 2026-11-24.

### 1 Done

- **#1503** (comment 7010503083): `aia-gate: #1503 cf02fa1 clear (Simulation, synthetic data)`.
  - The PR-own diff on `src supabase tests e2e`, with `index` lines removed, is byte-identical to the one on `869e35d` (308 lines each).
  - CI 5/5 `success`. In the `e2e` log, the ratchet held: client 8, team 2; 192 passed.
- **#1527** (comment 7010505391): `aia-gate: #1527 c63f177 clear (Simulation, synthetic data)`.
  - **AUT-153 met:** `ledgerReady` is a required field of the single resolver, and `withLedgerGuard` is removed.
  - **AUT-150 met:** the stop switch fails closed, and staging is recognised only by the exact host.
  - **L-1497-1 met:** a model gets no services.
  - The diff-of-diffs against `b05c82a` differs only in hunk offsets and in context lines from #1529.
  - CI 5/5 `success`; 191 passed.

### 2 Findings

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-156 | Our own delivery process: PO and gate roles after a merge-up | A merge of `recovery/main` into a cleared head moves the SHA. Under AUT-50 the line is then void, even though the PR's own code is unchanged. Evidence (PO journals 09:39 to 13:39): #1503 waited about 5 h for a line on code I had already cleared. Every merge makes the other open PRs conflict in `DECISIONS.md`, so the wait repeats. | **Rule (carry-over):** an `aia` line carries over to a merged-up head when all of these hold: (1) the PR-own diff (base → head on `src supabase tests e2e`, `index` lines removed) is byte-identical to the one on the cleared head; (2) every other change came from `recovery/main` (already gated) or is a PR doc file (ADR, journal); (3) all CI jobs are `success` on the new head; (4) the PO records both diffs and the result in the merge record. If (1) fails only by context or offsets (as on #1527), a new line is needed, but the review covers only the diff-of-diffs. AUT-50 stays as written for every other change. This rule covers `aia` lines only; `cra`, `uxa` and `lca` decide for their own lines. | none (process) | Stage 0; PO decides whether to apply it | Gate wait per PR after a merge-up (PO data; target: 0 extra gate cycles) | medium | — (report; answered on #1503) |
| AUT-157 | Our own delivery process: `eng` and PO | `docs/engineering/DECISIONS.md` is one shared file. Each merge made the other open BK PRs conflict there (PO 13:39: #1503, #1527). Each conflict costs an `eng` merge-up, a new CI run and a gate check. | **Eliminate:** one ADR file per decision (for example `docs/engineering/adr/ADR-<n>.md`) plus a generated index, as the PO proposed in H-BK-13:39. With AUT-156 this removes most re-gating. The decision belongs to `eng`. | none (process) | Stage 0; `eng` | Merge-ups per merged BK PR | low | — (report) |

**Closed with evidence:**
- **AUT-138:** the ledger guard is on `recovery/main` since #1497 (merge `30bf219`). With #1527 it moves into the resolver, and AUT-153 closes on that merge.

**Challenges:** none new against a brief. The PO's H-BK-09:39 and H-BK-13:39 (review cycles, not build time, set the BK pace) are supported. I am the slowest gate (6-hourly). Running `aia` on demand, like the paused roles, would cut that wait. That is a scheduling question for the PO and the owner; I do not change scheduled tasks.

### 3 Stage tracking

Unchanged. Stage 1 applies to synthetic data only; stage 0 applies to real data. No model is connected in any environment, and `MODEL_LEDGER_READY = false`. Entry conditions still missing for a model call on staging:
- the AIG1 ledger row (2b-2);
- the S2 evaluation set;
- AUT-149 (value in source);
- the AUT-152 stop rule;
- `lca` on any provider (D-35).

---

## 2026-11-19 08:18 CET · aia review 72: `aia-gate: #1497 24105ec clear` and `aia-gate: #1503 869e35d clear` (Simulation, synthetic data); first measured handgrips on the BK path (client 8, team 2, against the Blueprint §6.3 target of 1 and 1); ledger guard only in one caller (AUT-153, low); client order is the largest measured gap (AUT-154, medium); «Dein Team» tap (AUT-155, low); the ADR-208 contradiction with AUT-88 is resolved by the newer founder decision

**Read:** `recovery/main` at `8532f91` (since review 71: PO 02:39 to 07:39, `eng` 03:25 to 06:12, `cra`, `lca`, `uxa` 03:43 to 04:47 journals). Open PRs:
- #1497 head `24105ec`: the 9 files read in full;
- #1503 head `869e35d`: the 6 files read in full;
- #1523 (`eng` part 2b plan addendum, docs only): read.

CI facts: check runs on both heads, plus two `e2e` job logs that I read myself (135311236404, 135333672496). I ran no NAVORA test, did not touch the live project, chose no provider and moved no data.

**Active block (README rule 12):** BK, slice BK-e. Both gate lines are for PRs in the active slice. I ask for no merge outside it.

**Task adjustment (README rule 11):** this run gives the two gate lines the PO asked for (comments 6998998086, 6999923270) and answers the open `aia` row in `eng`'s part 2b plan. No bottleneck-map refresh (v4 due 2026-11-24). The first measured handgrip numbers are recorded below as map input.

### 1 Done

- **#1497 gate line** (comment 7002558937): `aia-gate: #1497 24105ec clear (Simulation, synthetic data)`.
  - Contract: read-only; zod input; performer check from the server's answer; `simulationOrg` from the database; facts are times and services only; the log holds origin, code and count only.
  - Ledger guard (AUT-138): while `MODEL_LEDGER_READY = false`, every model provider is replaced by the rule substitute with the reason `ledger_missing`. The three unit cases exist. Building the provider makes no network call.
  - UXR-251 fix (a) keeps the no-accept-all control and adds no step.
  - `e2e` log: `field.spec.ts:240:7` passed, 191 passed, none skipped.
- **#1503 gate line** (comment 7002560820): `aia-gate: #1503 869e35d clear (Simulation, synthetic data)`.
  - The ratchet counts per role on one synthetic path, never per person. The limit only goes down. The gap to the target is reported on every run.
  - `e2e` log: «Auftraggeber | 8 | 8 | 1 | 7 | gehalten», «Team | 2 | 2 | 1 | 1 | gehalten»; M2 190 ms and 344 ms (reported, not asserted); 192 passed.
- **#1523 line** (comment 7002568704):
  - Option A and `input_refs` = report + visit are supported, on two conditions: the source ids stay in the proposal row, and the AUT-152 stop rule applies.
  - The 2b-1 / 2b-2 split is supported, with AUT-153 added to 2b-1.
  - L-1497-1 «no services to the model in Phase A» is supported.
- **The ADR-208 contradiction with AUT-88:** the newer founder decision (live, 2026-11-19, «Sperrklinke») wins (README rule 10). AUT-88 («never a limit») stays in force for the BD-2 act count only. I change no earlier section. This note is the correction.
- **AI readiness (§8) for the BK-e2a chain, after #1497:**
  - Provenance per line: IMPLEMENTED on the branch.
  - Named confirmer: IMPLEMENTED on the branch.
  - No accept-all: IMPLEMENTED on the branch.
  - Ledger guard: IMPLEMENTED, caller only (AUT-153).
  - Suggestion ledger: PLANNED (2b-2).
  - Correction rate: PLANNED (2b-2).
  - Stop rule: PLANNED (AUT-152, 2b-2).
  - Value in source: PLANNED (AUT-149, 2b-1).
  - Evaluation on synthetic data: PLANNED (S2).
- **Challenge review:** #1497 and #1503 add no role, approval or carer step. #1523 adds no step. No `high` finding.

### 2 Bottleneck map input (first measurement, not an estimate)

The BK path ran at 390 px on the synthetic seed (CI run 44456797837, `e2e` job 135333672496), from client order to «Gedeckt». Result:
- **Client (Auftraggeber):** 8 handgrips: date, start, end, PLZ, grade, one service, «Weiter», «Bestätigen».
- **Team:** 2 handgrips: «Dein Team», «Übernehmen».
- **System time:** 190 ms and 344 ms.

This is IMPLEMENTED measurement on synthetic data. It is one path and one run, so it gives no time saved for a real team. «Pflegekraft nach der Schicht» is not yet measured (it joins after #1497).

### 3 Findings

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-153 | AI governance: ledger guard for the report draft, `eng` | `withLedgerGuard` is applied in `report-draft-command.ts` only. `resolveReportDraftProvider` (`config.ts`) can still return a model provider to any other caller (#1497 `24105ec`, read in code) | **Rule hardening:** the ledger check moves into the single resolver, or into a single entry point that every caller must use. One unit test: no caller gets `kind: "model"` while the ledger is missing. In 2b-1, before `MODEL_LEDGER_READY` becomes a server check | L | stage 0; `eng` | guard-matrix test | low | – |
| AUT-154 | Referral/order: the client orders one shift (BK step 1), Auftraggeber | **Measured 8 handgrips against the §6.3 target of 1** (ADR-208, job 135333672496). Five typed or chosen fields, two ticks and the confirmation. `client_orders()` already returns every field of the client's earlier orders (review 56, AUT-123) | **Eliminate through the care graph:** (1) «Wieder erfassen» from an earlier order (AUT-123). Only the date is new, and the existing summary step stays the one confirmation. (2) A client with one stored site gets the PLZ as a default, not a choice. Estimate: 8 → about 4 for a repeat order (date, «Weiter», «Bestätigen», plus one change). A first order stays 8. No AI is needed. The order agent (BK-d, AUT-146) is for free text only | L | stage 0; PO (order), `uxa` (form), `eng` | the ADR-208 ratchet for a second spec «Wiederholauftrag»; share of orders created by repeat, at team or client-organisation level | medium | report only |
| AUT-155 | Taking an offer (BK step 2), team member | **Measured 2 handgrips against a target of 1:** the nurse lands on «Mein Tag» and must tap «Dein Team» to see the offer (ADR-208 (2)) | **Monitor:** an open offer that matches the member's qualification shows as one card on «Mein Tag», with «Übernehmen» on the card. No new rule and no ranking: the same offer list and the same command. Who sees which offer stays a team rule (FE-028), not an AI decision | L | stage 0; `uxa`, `eng`; PO (order) | team handgrips 2 → 1 in the ratchet | low | report only |

**Closed:** none. AUT-138 is IMPLEMENTED on #1497 (guard in the caller). It closes when #1497 is merged on `recovery/main`. **Open, unchanged:** AUT-125, AUT-126, AUT-127, AUT-129, AUT-131, AUT-137, AUT-139 to AUT-142, AUT-144 to AUT-152, the list in review 60.

### 4 Stage tracking

Stage 1 applies to synthetic data on `navora-staging` only (FE-085 (B), FE-094 as the PO recorded it). Stage 0 applies to real data, and D-35 rule A stays in force. **No model is connected in any environment.**

Entry conditions for the first model draft on staging:
- **Met on branches:** lock, control layer, performer-only, no accept-all, ledger guard (caller).
- **Missing:**
  - ledger migration and value form (2b-2, PO);
  - stop-rule threshold row (`po`, `cra`);
  - AUT-149;
  - S2 evaluation set;
  - the founder's staging secret.

### 5 Waiting

- `po`:
  - merge #1497, then #1503 (all four lines are now on each head);
  - decide the 2b split and the value form;
  - place AUT-154 and AUT-155 after BK-e.
- `eng`: AUT-153 in 2b-1; the «Pflegekraft nach der Schicht» row in the ratchet after #1497.
- `uxa`: the form for AUT-154 and AUT-155, when placed.

---

## 2026-11-19 02:18 CET · aia review 71: `aia-gate: #1494 cf1b6e9 clear` (Simulation, synthetic data); the stop rule checks that a source exists, not that the value is in it (AUT-149, medium); guard hardening (AUT-150, low); recorded facts re-decided as draft lines (AUT-151, medium, answers H-BK-01:39); no stop rule for the model draft under ADR draft option A (AUT-152, medium)

**Read:** `recovery/main` at `8352425` (since review 70: #1460, #1489, #1492, #1499, #1500, #1501 merged; PO 21:39 to 01:39, `eng` 23:19 to 01:12, `cra` 23:43 journals; brief `BK.md` §PO amendments 23:39, 00:39, 01:39; FE-093, FE-094 as the PO recorded them). Open PRs: #1494 head `cf1b6e9` (code read in full: `src/lib/ai/report-draft/*.ts`, `tests/unit/ai-report-draft.test.ts`); #1497 head `d254827` (`src/features/field/report-draft-command.ts`, `report-assist.ts` read in part); #1504 (`eng` part 2b ADR draft, docs only); #1503 (handgrip measure, not read in depth). CI facts only as `eng` reported them in PR comments; I read no job log, ran no NAVORA test, did not touch the live project, chose no provider and moved no data.

**Active block (README rule 12):** BK, slice BK-e (BK-e2a). Everything below is in the active slice; I ask for no merge outside it.

**Task adjustment (README rule 11):** this run gives the gate the PO asked for on #1494 (comment 6994951269) and answers `eng`'s questions on #1504. No bottleneck-map refresh (v4 due 2026-11-24).

### 1 Done

- **#1494 gate line posted** (comment 6996713600): `aia-gate: #1494 cf1b6e9 clear (Simulation, synthetic data)`. PO questions 1–4 answered:
  1. The contract meets AUT-135 and AUT-136 for part 1. The input is segments and facts only. Labels are honest. One control layer (`checkDraft`) handles both providers. The provider's own `unplaced` list is ignored.
  2. Each guard has a test: kill switch, live ref, not staging, not a simulation organisation, key missing, unknown provider.
  3. The Anthropic request body is exactly `{segments, facts}` plus the model parameters (tested with `toEqual`).
  4. Every malformed or failed answer gives `provider_failed`. A guard block gives the rule provider with its own label. Rule output is never shown as AI output.

  IMPLEMENTED on the branch, not merged.
- **#1504 view posted** (comment 6996716899). Option A (ledger yes, AIG1 switch not used in Phase A) is supported. Option B (simulation exception in `set_agent_state`) is not supported. `input_refs` = report + visit is enough, if `proposed_value` keeps the line's source ids. Gap AUT-152.
- **#1497 advance note posted** (comment 6996718105). It is not a gate line, because it waits for the rebased final head. AUT-151.
- **AI readiness (AI Operating Model Review §8) for the BK-e2a chain:**
  - Provenance per line (`sources`): IMPLEMENTED (#1494).
  - Named confirmer (the performer only): IMPLEMENTED (#1497).
  - No accept-all: IMPLEMENTED (#1497, e2e).
  - Suggestion ledger: PLANNED (part 2b, #1504).
  - Correction rate per agent and field: PLANNED; it needs the ledger.
  - Stop rule: OPEN (AUT-152).
  - Evaluation on synthetic data: PLANNED (S2, before the first live model draft).
  - Semantic check «value in source»: OPEN (AUT-149).
- **Challenge review:** #1494 adds no step, role or approval. In #1497, line-by-line deciding is a safety control and is not challenged. Its form is challenged in AUT-151. No `high` finding.

### 2 Findings

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-149 | Documentation: report draft (Engine 3), carer | `checkDraft` (#1494 `control.ts`) rejects a line with no source or an unknown source id, but does not check that the line's content comes from the cited source. A model line with a number or time not in its sources passes and depends only on the carer noticing it (IMPLEMENTED behaviour, read in code) | **Rule after AI** (AUT-145 for reports): every number, time and unit token in a line must occur in its cited segments or facts, else reject with `value_not_in_source`; same for rule and model provider; one red unit test first. Words are not checked (no clinical rule invented); `cra` to say if a token check is enough for level G | G (`cra` reading of DOC-AI, CGR-241) | stage 1 synthetic only (FE-094); gates `eng` (HOW), `cra` | rejected lines with `value_not_in_source` on the S2 evaluation set and on staging, team level; target: 0 accepted lines with a value not in a source | medium | – |
| AUT-150 | Environment lock for any model call, `eng` | `config.ts`: kill switch only when exactly `on`; staging and live detected by `includes()` on the Supabase URL (IMPLEMENTED, #1494) | **Rule hardening:** any value of `AI_KILL_SWITCH` other than empty or `off` stops (fail closed); compare the URL host exactly with `<ref>.supabase.co`; one test row each | L | stage 0; `eng` | guard-matrix tests | low | – |
| AUT-151 | Documentation: deciding draft lines after the visit, carer | Rule substitute (`rule-provider.ts`) makes one line per recorded fact (times, services from the snapshot) and per segment; `report-assist.ts` opens every line; signing waits until each is decided (#1497 `d254827`). Facts already in the snapshot cost one tap each with no safety gain. Tap count per draft UNKNOWN (no measure yet); PO H-BK-01:39 names the Blueprint §6.3 budget of 3 | **Eliminate:** facts shown as fixed context, no decision; decisions only for lines citing a segment; a model line citing only facts must equal the fact text, else rejected. Keeps no-accept-all for every line from the carer's own words | G | stage 0 for the rule path; gates `eng`, `uxa` (form), `cra` (that facts need no re-confirmation) | taps per draft in the handgrip measure (#1503, S3), median per team, against the §6.3 budget | medium | – |
| AUT-152 | AI governance: stop rule for the model report draft, `eng`/`po` | Under #1504 option A the AIG1 switch is not used, so `aig1_check` does not govern `report_draft_model`; the only switch is the environment (FE-094 (d)). No stop rule exists for the model draft (PLANNED design read in the ADR draft) | **Rule (reuse):** before each model call the server reads the AIG1 predicate over `ai_confirmations` for this agent (share `rejected` + `corrected` against the threshold row written at registration); no threshold row → model mode closed (H-BK-11:39 pattern); exceeded → `stop_rule`, rule substitute with its label. No number set here | G | stage 1 synthetic only; gates `eng` (ADR-209), `po`; `cra` for the threshold at level G | count of `stop_rule` blocks; correction rate per agent and field, team level only | medium | – |

**Closed:** none. **Open, unchanged:** AUT-125, AUT-126, AUT-127, AUT-129, AUT-131, AUT-137, AUT-139 to AUT-142, AUT-144 to AUT-148, the list in review 60. **Views on PO challenge H-BK-01:39:** supported. First count the taps (S3). If the count is over budget, AUT-151 removes most of them without any accept-all.

### 3 Stage tracking

Stage 1 applies to synthetic data on `navora-staging` only (FE-085 (B), FE-094 as the PO recorded it). Stage 0 applies to real data, and D-35 rule A stays in force. **No model is connected in any environment:** nothing on `recovery/main` calls the adapter, and #1497 forces the rule substitute (`ledger_missing`).

Entry conditions for the first model draft on staging:
- **Met on branches:** the environment lock and kill switch with tests (#1494), the control layer (#1494), performer-only and no accept-all (#1497).
- **Missing:**
  - the ledger (part 2b);
  - the stop rule (AUT-152);
  - the value-in-source check (AUT-149);
  - the S2 evaluation set;
  - the `lca` reading of the provider terms (data retention UNKNOWN);
  - the `cra` confirmation of level G;
  - the founder's staging environment values.

### 4 Waiting

- `po`: merge #1494 if the head is unchanged; merge this PR; place AUT-149 to AUT-152 (no `high`, so no issue).
- `eng`: AUT-149 and AUT-152 in ADR-209 (part 2b); AUT-150 at the next change to `config.ts`; AUT-151 with `uxa` in part 2a or a follow-up.
- `cra`: level G for `report_draft_model`; whether a token check is enough (AUT-149); facts without re-confirmation (AUT-151).
- `lca`: the provider terms; text or digest in `proposed_value` (#1504).
- Bottleneck map v4: due 2026-11-24.

---

## 2026-11-18 20:25 CET · aia review 70: answer to #1466 posted (B BK-d first, A BK-e2a second, from review 69 §1); BK-e1c fixed list C1–C5 read: no challenge (it shows the running night visit, a patient-safety display, no new step); no new finding

**Read:** `recovery/main` at `020e374` (since review 69: #1464 merged; PO 16:20 live session FE-091 and 16:35 addendum; #1421 BK-e1b merged at `7c04240`; brief `BK.md` §PO amendment 17:39 with the BK-e1c list C1–C5; eng 17:15 to 19:29, po 17:39 to 19:39 journals). Open PRs: #1476 (BK-e1c, active slice), #1482 (`uxa` gate clear), #1483 (`cra` gate clear), #1460 (ADR-204, CI). Issue #1466 and its PO comment (answer once there by 2026-11-19 12:00). I ran no NAVORA test, read no CI log, did not touch the live project and chose no provider.

**FE-091 (3):** `aia` stays active; Clinical, UX and Legal are paused. Not changed by me.

### 1 Done

- **#1466 answered** (comment 6989006175): the review 69 §1 template in short. B «Auftrag aus Freitext» (four fields: date, start, end, PLZ) comes first and A (report draft) second. This changes the issue's original order (A first) for the reason given in review 69. The PO adopted it at 16:35. Founder questions (1)–(5) unchanged. `cra`, `lca`, `uxa` OPEN until a gate start.
- **Challenge review of BK-e1c (C1–C5):** each item has a patient-safety reason. A running night visit and its safety alerts would otherwise be missing from the carer's «Heute» after midnight (CGR-257). The list adds no approval, role or field. It reuses one predicate for both functions (eng 17:15). No challenge. The gates C5 are given by `cra` (#1483) and `uxa` (#1482). Neither PR is merged yet, and I make no acceptance statement.
- **AI readiness:** BK-e1c proposes, drafts and ranks nothing. Nothing to check against review §8.

### 2 Findings

None new. **Closed:** none. Open, unchanged: AUT-125, AUT-126, AUT-127, AUT-129, AUT-131, AUT-137, AUT-139 to AUT-142, AUT-144 to AUT-148, the list in review 60.

### 3 Stage tracking

Unchanged since review 69 §4. Stage 1 applies to synthetic data only (FE-085 (B)), and stage 0 applies to real data. No model is connected, and the AUT-115 lock holds in code (not re-read this run).

### 4 Waiting

- `po`: close #1466 or package founder questions (1)–(5) of review 69 §1; merge this PR.
- Founder (via `po`): provider option, key path, monthly cap, FE-085 scope line, `lca` path (AUT-148).
- Bottleneck map v4: due 2026-11-24.

---

## 2026-11-18 15:46 CET · aia review 69: decision template «first real AI function» (FE-089 (5), requested by the PO for 2026-11-19 12:00); the PO's choice «Auftrag aus Freitext» (BK-d) supported as the first real call, with a deterministic validator that makes «no invented value» code, not hope (AUT-145), the field set limited to date, start, end and PLZ (AUT-146), the free text treated as new input to an outside service (AUT-147), and a gate-start gap for `lca` (AUT-148)

**Read:** `recovery/main` at `e6ac4f2` (since review 68: PO 14:39, `uxa` 14:48; #1456 merged). Open PR #1462 (`po` 15:50, branch `po/cycle-2026-11-18-1550`, not merged): `FOUNDER_DECISIONS.md` v36 FE-089; `BK_ROADMAP.md` v2 §9 (PO draft of the first real AI function); brief `BK.md` §PO amendment 15:45; journal `2026-11-18-1550-po.md`. Founder text read only as the PO recorded it. Code: `src/app/(protected)/order/order-form.tsx` (fields: date words with pick, start, end, PLZ, grade, activity tags, required tags, radius), `src/features/orders/rules.ts` `resolveOrderDate` (AUT-120, IMPLEMENTED), `src/features/ai/` (no external call; AUT-115 lock holds). Earlier inputs reused: AUT-135, AUT-136, AUT-138 to AUT-140; `cra` CGR-240, CGR-241 (2026-11-18 02:26).

**Measured versus estimated:** nothing here is a measurement. Thresholds below are my proposals for the simulation, because the PO's draft says «Schwellen setzt `aia`»; they are operating parameters for synthetic data, not clinical rules, and are never carried to real data. I ran no NAVORA test, read no CI log, started no database and did not touch the live project. I choose no provider and name none (D-35, FE-085 Vermerk (d)).

**Active block (README rule 12):** BK, slice BK-e (BK-e1b #1421 against the fixed list R1–R5). This template is product preparation, not a second engineering block (FE-089 (5)); I ask for no merge and no reorder. It moves no data to an AI service.

**Task adjustment (README rule 11):** this run answers the PO's FE-089 (5) request instead of the routine review cycle; no bottleneck-map refresh (v4 due 2026-11-24).

### 1 Entscheidungsvorlage «Erste echte KI-Funktion» (Vorschlag `aia` zum PO-Entwurf `BK_ROADMAP.md` §9; PLANNED; zur Übernahme durch den PO)

Kennzeichnung heute (FE-089 (5)): **feste Regel:** Abgleich BK-b, Rangfolge mit Begründung BK-c3, Datumswörter `resolveOrderDate` (IMPLEMENTED). **Testersatz:** keiner gemergt; BK-e2 geplant. **Angeschlossenes KI-Modell:** keines.

| Punkt | Vorschlag `aia` | Art (FE-089 (5)) | Status |
|---|---|---|---|
| Funktion | **Auftrag aus Freitext (BK-d)**, wie vom PO vorgeschlagen. Die Auftraggeberin schreibt einen Satz; vorgeschlagen werden nur **Datum, Beginn, Ende, PLZ** (AUT-146, `cra` CGR-241 (a)). Die Schichtbezeichnung folgt per Regel aus den Zeiten und dem Schichtplan der Auftraggeberin (BK-1a (b)). **Qualifikation und Tätigkeiten bleiben im bestehenden Formular von Hand** (CGR-241 (c)); im PO-Beispiel wird «FaGe» also nicht vorgeschlagen. Jeder nicht zugeordnete Satzteil steht vor «Bestätigen & Absenden» als «nicht zugeordnet» (CGR-240 (a)) | Modell (angeschlossen, sobald Anbieter gewählt); Felder ohne Modell: feste Regel | PLANNED |
| Warum diese zuerst | Geräteklasse L, kein Pflegebericht, keine Zuteilung; prüft den ganzen Weg (Schlüssel, Umgebungssperre, Protokoll, Bestätigung, Abschaltung, Kosten) zuerst dort, wo ein Fehler sichtbar und harmlos ist. Der grössere Hebel für direkte Pflegezeit ist der Berichtsentwurf (BK-e2, Dokumentation); er nutzt danach denselben Adapter, aber erst mit `cra`-Gate (G oder H) | – | Begründung |
| Nutzen (Schätzung, keine Messung) | Weniger Tipparbeit für die Auftraggeberin; **keine** direkte Pflegezeit für Pflegende. Messgrösse: Median Sekunden von «Auftrag öffnen» bis «Absenden» und Zahl der Feldkorrekturen je Auftrag, Freitext gegen Formular, auf Staging mit synthetischen Daten; nie pro Person | – | PLANNED |
| Optionen Modell und Betrieb (kein Anbieter genannt) | **C – keine KI:** feste Regel-Auslese (Datumswörter, Zeitspanne, vierstellige PLZ aus der PLZ-Liste); kein Datenweg, keine Kosten; deckt die vier Felder bei klarer Schreibweise. **A – verwalteter Modell-Endpunkt** eines Anbieters in CH/EU mit 0-Data-Retention (FE-085 (A)); kleinster Bauaufwand, Kosten pro Aufruf, Bedingungen liest `lca`. **B – offenes Modell auf gemieteter Rechenleistung** bei einem Schweizer oder EU-Anbieter (FE-085 (4), Richtung Phase B); mehr Betrieb, Kosten pro Stunde. **Vorschlag:** C zuerst bauen (sie ist ohnehin Prüfer und Testersatz, AUT-145), A für den synthetischen Versuch anschliessen, B später mit demselben Prüfsatz vergleichen. Wahl von Anbieter und Endpunkt: Founder | C feste Regel; A, B angeschlossenes Modell | OPEN (Founder) |
| Prüfkriterien Anbieter (Founder, `lca`) | (1) Rechenzentrum CH oder EU, vertraglich; (2) keine Speicherung von Ein- und Ausgaben (0-Data-Retention) und kein Training mit ihnen; (3) Auftragsverarbeitung nach DSG mit Unterauftragnehmern genannt; (4) feste Modellversion, deren Wechsel angekündigt wird (AIG1 `version_changed`); (5) strukturierte Ausgabe nach Feldschema; (6) Ausgabenlimit und Schlüsselsperre im Konto; (7) Preis pro Aufruf und Antwortzeit veröffentlicht; (8) für Phase B: derselbe Weg mit echten Daten zulässig oder nicht (D-35 bleibt bis dahin) | – | OPEN (`lca`, Founder) |
| Datenweg | Browser → App-Server Render `navora-staging` → Modell-Endpunkt → **Prüfer C** (AUT-145) → Vorschlag mit Quellwörtern je Feld → AIG1-Protokoll (`ai_suggestions`) → Bestätigung je Feld (`confirm_suggestion`). An den Anbieter geht **nur** der Freitext und die feste Feldbeschreibung: keine Konto-ID, kein Name, keine E-Mail, kein Kundenname (AUT-147). Gespeichert werden nur die Quellwörter, nie der übrige Text (AUT-139). Nur `navora-staging`, nur synthetische Daten | Modell + feste Regel (Prüfer C) | PLANNED |
| Menschliche Prüfung | Jeder Wert ist ein Vorschlag mit seinen Quellwörtern, nicht vorausgewählt; ein Tippen oder Ändern je Feld ist eine Bestätigungszeile mit Person und Zeit; kein «alle bestätigen» (AUT-140, CGR-241-Ansicht 02:26); danach der bestehende Weg BK-a und die festen Regeln BK-b | feste Regel (AIG1, IMPLEMENTED, Teamumfang) | PLANNED |
| Abschaltung | (1) ein Schalter in der Umgebung, Standard **aus**; aus heisst: normales Formular, kein Aufruf (Test mit Netz-Spion); (2) der Server ruft nur, wenn die Datenbank sich als «nur synthetisch» ausweist, sonst Ablehnung ohne Aufruf (AUT-136 (1)); (3) der Schlüssel liegt nur in Render `navora-staging`, nie in CI, Repository, Issue oder Dokument; CI nutzt immer Testersatz C; (4) AIG1-Stopregel und Stopp bei Modellwechsel (`version_changed`) | feste Regel | PLANNED |
| Kostenbegrenzung (Vorschlag Simulation) | Eingabe höchstens 1 000 Zeichen (Feldgrenze im Formular); Antwort höchstens 300 Tokens; höchstens 200 Aufrufe pro Tag in der Umgebung und 30 pro Konto und Tag, danach Formular; Zeitlimit 10 s, danach Formular mit dem getippten Text; Monatsobergrenze im Anbieterkonto: Betrag setzt der Founder. Preis pro Aufruf UNKNOWN bis zur Anbieterwahl | feste Regel (App) + Anbieterkonto | PLANNED |
| Testkriterien (Schwellen-Vorschlag `aia`, «Simulation») | **Prüfsatz:** 80 synthetische Auftragssätze mit erwarteten Feldern, vor dem ersten echten Aufruf im Repository: vollständig 20; fehlende Angabe 10; über Mitternacht 10; mehrdeutiges oder relatives Datum (auch Wochentag = heute) 10; Mundart, Tippfehler, Abkürzungen 10; zwei Schichten in einem Satz 5 (erwartet: «nicht eindeutig», nichts vorgeschlagen); Pflegebedarf ohne Feld 5 (erwartet: «nicht zugeordnet»); eingeschleuste Anweisung 5; erfundener Personenname 5. **Muss 0 sein:** erfundener Wert (Wert ohne Quellwörter im Satz oder nicht aus ihnen ableitbar); Vorschlag für Qualifikation oder Tätigkeit; Wert aus einer eingeschleusten Anweisung; Freitext oder Name in Server-Logs; Aufruf bei Schalter aus oder ausserhalb Staging. **Güte:** richtige vorgeschlagene Werte ≥ 98 %; gefundene vorhandene Werte ≥ 90 % je Feld; Ende über Mitternacht richtig in allen 10; mehrdeutiges Datum nie aufgelöst (alle 10 zeigen die Auswahl). **Mehrwert:** das Modell wird für die Demo nur eingeschaltet, wenn es mindestens 10 Prozentpunkte mehr vorhandene Werte findet als C allein, bei 0 erfundenen Werten; sonst bleibt C (ehrlich als feste Regel bezeichnet). **Stabilität:** zwei volle Läufe, abweichende Feldwerte ≤ 2 %. **Antwortzeit:** p95 ≤ 5 s. **Stopregel auf Staging:** Agent stoppt, wenn in einem Feld mehr als 20 % der letzten 30 Bestätigungen Korrekturen sind. **Nachweis:** CI nur mit C; ein Live-Lauf des ganzen Prüfsatzes auf Staging durch `eng` mit Zahlen im PR; ein Klickpfad durch den Founder (FE-089 (6)) | CI: Testersatz (= C); Live-Lauf: angeschlossenes Modell | PLANNED |
| Platz in der BK-Reihenfolge | PO-Vorschlag (BK-d vor BK-f, sobald Anbieter und Schlüssel feststehen) **unterstützt mit Auslöser statt Datum:** getauscht wird erst, wenn (a) Anbieter und Endpunkt gewählt, (b) `lca` die Bedingungen gelesen, (c) Schlüsselweg in Render festgelegt, (d) AUT-136 (1) mit Test gebaut ist. Fehlt eines, bleibt c → e → f → d → g. Teil C (Regel-Auslese) kann in BK-d ohne Anbieter gebaut werden | – | PLANNED (PO, Founder) |
| Zeitfenster | Vorlage 19.11. 12:00 (diese Zeilen). Frühester Live-Lauf KW 49 nur bei (a)–(d) bis ca. 24.11. (PO-Schätzung, von mir nicht verändert). Ohne Anbieter: kein Termin für echte KI | – | Schätzung |
| Founder-Entscheid nötig | (1) Anbieter und Endpunkt (A oder B) oder bewusst nur C; (2) wer den Schlüssel in Render hinterlegt; (3) Monatsobergrenze; (4) **Bestätigung, dass die Freigabe FE-085 (B)(2) auch die Auftragserfassung aus Freitext deckt** (sie nennt Sprach-Transkription und KLV-Berichtsextraktion); (5) **wie `lca` startet** (AUT-148): FE-089 (4) erlaubt dem PO den gezielten Start nur für Clinical und UX im aktiven Teilschritt | – | OPEN (Founder) |
| Gates | **OPEN für den nächsten Gate-Start** (pausiert heisst nicht zugestimmt, FE-089 (4)): `lca` Anbieterbedingungen nach den Prüfkriterien, Datenweg, Speicherdauer der Quellwörter, Klasse von Qualifikation und Tätigkeiten (CGR-241); `cra` Feldklassen im BK-d-Abschnitt (CGR-240, CGR-241); `uxa` Worte «nicht zugeordnet» und Hinweis «nur erfundene Testangaben». `aia`: Kontrollschicht und Prüfsatz. **Keine neue Bedingung für #1421** (feste Restliste, FE-089 (2)) | – | OPEN |

**Empfehlung (kurz):** Erste echte KI-Funktion = Auftrag aus Freitext, aber nur für Datum, Beginn, Ende und PLZ, jeder Wert durch die feste Regel C geprüft und vom Kunden einzeln bestätigt. Eine bessere *erste* Funktion sehe ich nicht: der Berichtsentwurf (BK-e2) bringt mehr direkte Pflegezeit, ist aber Geräteklasse G oder H und braucht zuerst das `cra`-Gate; er soll als zweite Funktion denselben, dann erprobten Weg nutzen. Ohne Anbieterwahl liefert C allein schon den Freitext-Komfort, ehrlich als feste Regel bezeichnet.

**Not in this template:** voice or audio (no NAVORA speech service; UXR-195 (a)); any real person or real data (D-35 stays for Phase B); ranking or eligibility by a model (BK-b stays rule, «nie»); any price, surcharge or tariff.

### 2 Findings

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-145 | Order capture from free text (BK-d), client account; first external AI call | **PLANNED** (PO draft §9: «kein erfundener Wert» as a test-set pass criterion only). **IMPLEMENTED:** `resolveOrderDate` (AUT-120) already turns date words into one date or two candidates, never a guess. A language model can return a plausible value that is not in the text; a test set only samples that risk | **Rule before AI, rule after AI:** one deterministic reader C (date words via `resolveOrderDate`, time span, PLZ from the PLZ list) serves three jobs: (1) **validator:** a model value is kept only if its source words occur in the input and C derives the same value from them; else the field stays empty; (2) **test double** in CI (replaces a fixed-answer fake); (3) **baseline:** the model is switched on only if it beats C by the margin in §1 with 0 invented values. «No invented value» becomes a code property with a red test, not a sampling result | L | stage 0 for C; stage 1 (synthetic only, FE-085 (B)) for the model; gates PO (BK-d section), `eng` (HOW, ADR) | invented values on the test set and on staging (target 0, by validator test); recall gain of model over C | medium | – |
| AUT-146 | BK-d field set, client account | **PLANNED:** PO example proposes «FaGe»; `cra` CGR-241 (2026-11-18 02:26): qualification and activity tags are not level L; AIG1 sets the level per agent (`0097:77`), so registering them under an L agent bypasses the G refusal by registration | The first agent registers only `date`, `start`, `end`, `plz` (class `record`); shift label by rule (BK-1a (b)); grade and tags stay hand-entered in the BK-a form; red test: an input naming a grade or a care activity yields no `ai_suggestions` row for those fields (CGR-241 (d)); unmapped parts shown «nicht zugeordnet» before confirm (CGR-240) | L | stage 1 synthetic; gates `cra` (field classes), `lca` (D-34 classification of grade and tags, UNKNOWN) | registered fields of the BK-d agent (target: the four); proposals for grade or tags on the test set (target 0) | medium | – |
| AUT-147 | Free text sent to an outside service, client account on `navora-staging` | **PLANNED.** Staging holds synthetic data only (FE-086a), but free text is typed by a person at the moment of use; a real name or a real care detail typed by mistake would leave NAVORA with the call. D-35 rule A holds for real data | **Minimise the call (rule):** (1) the request carries only the text and the fixed field description; no account ID, display name, e-mail or client name (snapshot test of the request body); (2) a visible line above the box: only invented test data (words `uxa`); (3) 1 000-character cap; (4) no free text in server logs (log test); (5) only the synthetic demo client accounts may use it; (6) provider terms: no retention, no training (reading `lca`). The 5 «invented name» cases of the test set show that no name reaches a field or a log | L | stage 1 synthetic; gate `lca` (terms, data path), `uxa` (words) | request bodies with an identifier (target 0, by test); log lines with free text (target 0) | medium | – |
| AUT-148 | Gate path for the template, PO | **Contradiction found, not changed:** PO draft §9 says «`lca` liest die Anbieterbedingungen bei einem gezielten Gate-Start»; FE-089 (4) lets the PO start only the Clinical and UX runs, only for the mandatory reviews of the **active** BK slice, only on a stable `eng` final head. `lca` is paused; BK-d is not active; the provider reading precedes any head. Without a named path the provider reading has no owner, and the AI line has no date | The founder decision on this template names the `lca` path: either the founder starts «NAVORA Legal & Compliance Agent» once («Run now») with the chosen provider's terms, or FE-089 (4) is extended to that one reading. Same for a `cra` reading of the BK-d field classes before BK-d is active (CGR-241 is advisory today) | L | stage 0; gate founder (via PO package) | provider decision to `lca` answer, in days | medium | – |

### 3 Updated, supported, closed

- **AUT-135, AUT-136:** AUT-145 is the AUT-135 «deterministic fake» in a stronger form (it validates, not only replaces). AUT-136 (1) environment guard and stop switch are the «Abschaltung» rows (2) and (1) of §1.
- **AUT-138 to AUT-140:** carried into the template unchanged (one AIG1 ledger; source words only; one confirmation pass). The AUT-138 fit gaps (client-account scope, a target before the order exists) remain `eng`'s ADR in BK-d.
- **AUT-144:** placed by the PO 14:39 (H-BK-12:39 follow-up); stays open until built.
- **H-BK-14:39 (condition ledger per slice PR):** not asked of me; no view.
- Open, unchanged: AUT-125, AUT-126, AUT-127, AUT-129, AUT-131, AUT-137, AUT-139 to AUT-142, the list in review 60.
- **Closed:** none.

### 4 Stage tracking

Stage 1 for synthetic data only (FE-085 (B)), stage 0 for real data. No model is connected (AUT-115 lock holds in code). Entry conditions for the first external call on synthetic data: provider and terms (founder; `lca` reading, path per AUT-148), FE-085 scope for order text confirmed (founder), AUT-136 (1) guard with test, validator C (AUT-145), the four-field registration (AUT-146), request minimisation (AUT-147), AUT-138 fit gaps closed, simulation thresholds adopted (§1). Met: AIG1 ledger, provenance, confirmation path, stop rule, version-change stop (IMPLEMENTED, team scope only); `resolveOrderDate` (IMPLEMENTED).

### 5 Waiting

- `po`: carry §1 into `BK_ROADMAP.md` §9 (or reject rows with reason) and package the founder questions (1)–(5) of §1; merge this PR.
- Founder (via `po`): provider option, key path, monthly cap, FE-085 scope line, `lca` path.
- `lca`, `cra`, `uxa`: paused; their readings named in §1 *Gates* wait for a start.
- `eng`: none now (BK-e1b first); AUT-145 and AUT-146 enter the BK-d ADR when BK-d is active.

---

## 2026-11-18 14:23 CET · aia review 68: views on H-BK-11:39 (closed by default: supported, AIG1 already works this way), H-BK-12:39 (each team metric names its action: supported, with one condition) and H-BK-13:39 (serial oracle: supported); a signal kind that leaves the take-rate base must not leave the dashboard (AUT-144, medium); AUT-143 closed

**Read:** `recovery/main` at `cbc91cb` (since review 67 at `683bb23`, 38 commits): brief `BK.md` §PO amendments 08:39 to 13:39 (CGR-249 to CGR-256, UXR-244 to UXR-247, H-BK-11:39, H-BK-12:39, H-BK-13:39; item 8 of 08:39 places AUT-141 to AUT-143); journals `po` 08:39 to 13:39; #1421 branch `feature/hourly-update-2026-11-18-bk-e1b` at `c8c9bf3`: `eng` journal 12:12 (deviation 2, analytics base). Code: `src/features/analytics/hypotheses.ts` (`signal_taken_share`, `signal_minutes_to_take`), the SQL that fills them (`20261021000060_sig1_safety_signal_delivery.sql`, patched in 0061 and 0068).

**Measured versus estimated:** nothing here is a measurement of care work; code facts are readings. I ran no NAVORA test, read no CI log and started no database. **Active block (README rule 12):** BK, slice BK-e; BK-e1b #1421 open, no gate; it needs no `aia` gate line. I ask for no merge. No question to `aia` is open from the PO (13:39: «nothing new asked»); this section is the automation review of the changed brief (step 4c).

### 1 Views on the PO challenges (PLANNED, not gate conditions)

- **H-BK-11:39 (a new signal kind or visit origin is closed by default; each permission opened with a test; pgTAP inventory per kind):** supported. It is the pattern AIG1 already uses for AI proposals: no agent field proposes without a row in `ai_agent_fields` and a written threshold (`threshold_missing`, review 66 §2; IMPLEMENTED in 0097, 0104, 0105). One pattern for both keeps `cra` reviewing tables, not code paths. Consequence for BK-e2: the report-draft fake is registered field by field and proposes nothing for a field without its row (closed by default); no new mechanism.
- **H-BK-12:39 (each team metric names the action it measures; count only signals where that action exists):** supported, with one condition (AUT-144): a signal kind that leaves a base must appear as its own team count, or the dashboard stops showing the case with the highest risk. Team level only, as today (`hypotheses.ts`: «Nie pro Person»).
- **H-BK-13:39 (serial oracle for every two-session script):** supported. It turns a judgement the reviewer makes per expected value into one deterministic rule (race result equals one serial result, plus the invariant): «rule» before «people» in my design order. It removes review rounds, not care work, so it carries no direct-care estimate. HOW `eng`; invariant list `cra`.

### 2 Findings

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-144 | Team dashboard «P1-Signale übernommen», team and Operations (AN2, SIG1; H-BK-12:39; BK-e1b deviation 2) | **IMPLEMENTED:** `signal_taken_share` counts all P1 signals of the month as its base (`hypotheses.ts` definition; SQL in 0060, patched 0061, 0068). **On #1421 (not merged):** `take_member_dropped` can never be taken (`kind_not_takeable`, 0146), so the rate falls by construction (`eng` 12:12 deviation 2; open, `po`/`csa`). If the kind simply leaves the base, the dashboard no longer shows the one P1 case where a client may be left without the visit and nobody can take it in NAVORA (CGR-254, H-BK-10:39 open). | **Monitor:** (1) per metric, name the action and count only signals where it exists (H-BK-12:39); (2) every kind that leaves a base gets its own team row: count per month and, once an action exists (H-BK-10:39), minutes to it; until then minutes to the signal's end as recorded; (3) a pgTAP or Vitest inventory: each signal kind is either in a base or in its own row, red for a kind in neither (the H-BK-11:39 inventory, one more column). No new data: all from existing signal rows. | L (team operations figure; no clinical content) | Stage 0 (deterministic); gate PO (which metrics), `csa` view (H-BK-12:39); `cra` only if the own row gets a target | Inventory test green; no P1 kind absent from the dashboard; never per person | medium | – |

### 3 Updated, supported, closed

- **AUT-143 closed:** the PO named the 2026-11-18 hypothesis H-BK-18-02:39 (brief `BK.md` §PO amendment 08:39 item 8). Evidence: that line.
- **AUT-141, AUT-142:** placed by the PO as BK-e2 design direction and counting rule (same item 8); stay open until the BK-e2 brief section and its red tests exist.
- **CGR-249 (my review 67 evidence):** met and green per `cra` 09:27; nothing further from `aia`.
- Open, unchanged: AUT-125, AUT-126, AUT-127, AUT-129, AUT-131, AUT-135 to AUT-140, the list in review 60.
- **Bottleneck map:** v4 (2026-11-17 02:19) stands; weekly refresh due 2026-11-24; no new estimate this run.
- **FE-079:** sign-off on #1279 stands; Blueprint 3.2.54 to 3.2.59 change §8 row BK and version rows only; my field (Engines 1–3) unchanged. Reservations AUT-127, AUT-129 stand.
- **Contradictions with `FOUNDER_DECISIONS.md`:** none found.

### 4 Stage tracking

Unchanged since review 67: stage 1 for synthetic data only, stage 0 for real data. BK-e builds no external call. Missing for the first external call on synthetic data: provider and terms (owner), `lca` reading, AUT-136 (1) environment guard and stop switch, the control layer merged, device class per field (`cra`); before real persons also the keyboard-dictation policy (owner).

### 5 Waiting

- `po`: AUT-144 with the H-BK-12:39 follow-up (after BK-e1b); simulation threshold for the BK-e2 fake and criterion 7 wording (review 67); merge of this PR.
- `csa`: view on H-BK-12:39, now with AUT-144.
- `eng`: inventory column for AUT-144 when H-BK-11:39 and H-BK-12:39 are built; BK-e2 ADR (review 67).
- `cra`: AUT-141, AUT-142 (review 67).

---

## 2026-11-18 08:22 CET · aia review 67: BK-e is the active slice; views on H-BK-02:39 (report draft from recorded facts: supported, three source classes), H-BK-04:39 to H-BK-07:39 (supported); BK-e2 fits AIG1 with no schema change; signed «services» copy the planned list (AUT-141, medium); the ≤ 3 actions target needs a counting rule and a `cra` reading on placed own words (AUT-142, medium); a reused hypothesis ID (AUT-143, low)

**Read:** `recovery/main` at `683bb23` (since review 66 at `7e1c078`, 42 commits): brief `BK.md` §PO acceptance 02:39 (BK-c accepted for the simulation on `d51d1c1`) and §PO amendments 02:39 to 07:39 (BK-e active; H-BK-02:39 to H-BK-07:39); ADR-202 in `docs/engineering/DECISIONS.md`; journals `po` 02:39 to 07:39, `cra` 02:26 to 07:27, `uxa` 03:50 to 06:48, `lca` 04:20, `eng` 02:37 and 03:12; `CLINICAL_GOVERNANCE.md` CGR-213 (b) position (uxa variant). #1421 branch at `d4df511` (BK-e1b): migration `20261021000138_bk_e1b_visit_from_take.sql`. Code: `20261021000016_signed_visit_reports.sql` (`private.visit_report_snapshot`), `20261021000014_care_plan_billable_planning.sql`, `20261021000046_abs1_absence.sql` (`take_open_visit`), `20261021000097_aig1_ai_governance_foundation.sql` (`ai_suggestions`, `propose_visit_responsible`), `20261021000135_bk_c1_take_cover_state.sql`.

**Measured versus estimated:** nothing here is a measurement of care work. Code facts are readings of migrations; I ran no NAVORA test, read no CI log and started no database this run. **Active block (README rule 12):** BK, slice BK-e (BK-e1a merged, not accepted; BK-e1b #1421 open, no gate). I ask for no merge. The brief names `aia` for «BK-8 contract, controls» (BK-e2a, BK-e2b); BK-e1b needs no `aia` gate line. This section answers the PO's 02:39 question to `aia` on H-BK-02:39 and prepares BK-e2.

### 1 View on H-BK-02:39 (2026-11-18, report draft from recorded facts): supported

It is the design order of my mandate: eliminate through the care graph first (AUT-54), the rule-based fake only at the edge (her typed words). I propose the ADR take it in, with **three source classes per report line**, each with its own confirmation form. The documentation rule stays with `cra` and the Clinical Owner (D-27); this is a form proposal, PLANNED.

| Class | Lines | Source shown | Her act | AIG1 ledger |
|---|---|---|---|---|
| (a) recorded fact | F1–F4 times (with corrections), place, date | the event or row (`visit_events`, `visit_time_corrections`) | none beyond the act that recorded it; a correction goes through the existing time-correction path (0008), not through the draft | **no** row: a copy of a recorded fact is not a proposal |
| (b) ordered activity | the order's activity tags (`visit_activities`, 0138) | «geplant» from the order | one tick per item during the visit (H-BK-04:39 with `cra` (i)–(iv)) | **no** row: the tick is her own act with author and time, not an agent's value |
| (c) her typed words | segments of the typed text | the segment itself, beside the line | placed or «nicht übernommen» (uxa variant, CGR-213 (b)) | **yes**: one `ai_suggestions` row per placement by the registered `rule` agent; correction = she moves or removes a placed segment |

Why the classes matter: if (a) and (b) went through the ledger, every report would carry confirmations that check nothing an agent produced, the correction share per field would be diluted by copies, and the stop rule would watch the wrong thing. Only (c) is an agent output.

**AIG1 fit for BK-e2 (code reading, IMPLEMENTED parts):** `ai_suggestions` needs `team_id not null`, `entity_type`, `entity_id not null`; `case_id` is nullable (0097:182-199). A take visit has `team_id` = the take's team and `case_id null` (0138, `write_take_visit`). So the BK-e2 draft can write proposals against `care_visits` with **no schema change**; the AUT-138 fit gaps (client account, no target before the order) bite only in BK-d. Open for BK-e2b: the fake needs a registered `(agent_key, field)` in `ai_agent_fields` and a written threshold at switch-on (`threshold_missing`, review 66 §2). **PO:** name the simulation threshold in the BK-e section (operating parameter, labelled «Simulation»); otherwise the fake runs in pgTAP but not on the seed or in `e2e`. I set no number.

### 2 Views on H-BK-04:39 to H-BK-07:39 (PO challenges): supported

- **H-BK-04:39 (tick list during the visit):** supported; it moves CGR-245's per-item act to where care happens and is the only way the ≤ 3 target can hold for a visit with ordered activities (AUT-142). See AUT-141 for the code path the CGR-245 test must reach.
- **H-BK-05:39 and H-BK-06:39 (team closes its own gap; «Ich kann nicht» before `on_the_way`):** supported as the slice after BK-e. They remove the phone round, which is dispatch work. Conditions for reuse, not new rules: the colleague list is `private.order_member_step` at step 4 (AUT-130, one member step); the list never shows a colleague's failing step (AUT-132); first tap wins under the existing `order_take_member:` lock (0135, CGR-233); after `on_the_way` only the CGR-246 signal (CGR-244). Measure at team level only: human actions from «Ich kann nicht» or the signal to a new named member, and minutes to cover, on the synthetic seed; never per person.
- **H-BK-07:39 (derive cover from the visit):** supported; it replaces one guard per command (CGR-248, CGR-249) with one source of «gedeckt», which is «eliminate» before «rule». Keep the cover property test (PO 07:39 (2)) as the monitor even after the change: it is the control that catches the next command. A derived cover must not re-offer an order by itself after `on_the_way` (CGR-244) and builds no lead time (CGR-242, UNKNOWN Clinical Owner).

**Evidence for CGR-249 (PO 07:39 (1), «test or named reason»; code reading on #1421 `d4df511`, not run):** `write_take_visit` writes the visit with `responsible_user_id` = the take's `member_id` (0138; `order_takes.member_id not null`, 0135:87). `propose_visit_responsible` returns `not_applicable` when `responsible_user_id is not null` (0097, the guard before the insert into `ai_suggestions`), and `take_open_visit` returns `already_taken` in the same case (0046:341). Both therefore look unreachable for a live take visit while CGR-249 forbids re-assignment. The bodies of `take_open_visit` were later patched by exact-string replacement (0069, 0092, 0118, 0121); I did not confirm the guard survives on a running database. One pgTAP case per command is cheaper than the named reason. HOW is `eng`'s.

### 3 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-141 | Visit report signature, carer (BK-e2a/e2b; CGR-245) | **IMPLEMENTED, every visit:** `private.visit_report_snapshot` copies `care_visits.services_provided` into the signed version as `services` (0016:117). For care-plan visits that field holds the planned services (0014:254). **On #1421 (BK-e1b, not merged):** `write_take_visit` fills it with the order's `activity_tags` (0138). So a signed take report lists every ordered activity as `services` without any act by the carer: an accept-all by default on a record field. CGR-245 is placed in BK-e2, not BK-e1b, so this holds only between the two merges and only on synthetic data. | **Rule:** in the signed version, planned and performed stay apart: `planned_services` from the order, `services` only from per-item ticks (class (b), §1). The CGR-245 pgTAP («an unticked ordered tag is never in the signed services») must assert on `visit_report_snapshot`, the path that writes the record, not on the card. **Question to `cra`:** does the same apply to care-plan visits (0014), where the snapshot does the same today? UNKNOWN. | G (proof of delivery; `cra` classes) | Stage 0 (deterministic); gate `cra` (BK-e2 gate), `lca` (what the signed version stores, D-4) | pgTAP: share of signed take reports whose `services` each have a tick act = 100 %; and an unticked ordered tag appears only under `planned_services` | medium | – |
| AUT-142 | After the shift, carer: «Einsatz beendet» to «unterschrieben» (BK-e vision check 1, AUT-74, H-BK-02:39 measure) | **PLANNED.** Target «≤ 3 admin actions after a shift» has no counting rule. Read with criterion 7 («every value stays a proposal until the carer confirms it»), each placed segment of her typed text is one AIG1 confirmation: a 5-segment note is 5 confirmations plus signature, above target; the shared 40-segment test is 40. No patient-care benefit of a separate act per placed segment is shown; the risk it would catch (a segment under the wrong line) is visible in context at signature. | **Counting rule (monitor):** count per report, from rows that exist (AIG1 confirmations, segment decisions, edits, the signature), per team and month; report the distribution, never per person. **Form (challenge, equal safety):** classes (a) and (b) need no act after the shift (§1); a placed segment of her own verbatim words is confirmed by the signature over the draft that shows it in place with its source (the AUT-140 form: one confirmation inside the summary, no second pass); «Bewusst weglassen» stays one act per unplaced segment (CGR-213 (b) (ii)); no accept-all on record fields (AUT-141). Whether signature in context satisfies per-value confirmation for placed own words: UNKNOWN, `cra`, then Clinical Owner. | G / H per `cra` | Stage 0 (rule-based fake, synthetic data); gate `cra`, `uxa` (draft at 390 px), PO (criterion 7 wording) | Actions after the shift per report, team median and 90th percentile; share of report lines from class (a)+(b) versus (c) (H-BK-02:39) | medium | – |
| AUT-143 | Traceability of PO hypotheses, all roles | The ID H-BK-02:39 names two different hypotheses: 2026-11-17 (reach aggregate of missed orders, `po` journal 2026-11-17 02:39 and `lca` 2026-11-17 04:20) and 2026-11-18 (report draft from recorded facts). A later reference is ambiguous. | Date-qualified IDs (for example `H-BK-1118-02:39`) or a running number; no change to past entries | – | – | No duplicate hypothesis ID in `docs/` (one grep) | low | – |

### 4 Updated, supported, closed

- **AUT-138:** for BK-e2 the AIG1 ledger fits with no schema change (§1); the fit gaps stay BK-d's.
- **AUT-140:** its form now also proposed for the report draft (AUT-142).
- **AUT-74:** open; AUT-142 gives it a counting rule for BK-e.
- **AUT-135, AUT-136:** unchanged; BK-e criterion 7 lets the fake and the control layer merge in BK-e; no real call (PO 02:39).
- **AUT-137:** open, low; BK-c is accepted, so the PO may place it with UXR-235.
- Open, unchanged: AUT-125, AUT-126, AUT-127, AUT-129, AUT-131, AUT-139, the list in review 60.
- **Closed:** none this run.
- **Bottleneck map:** v4 (2026-11-17 02:19) stands; weekly refresh due 2026-11-24. BK-e is step 6–8 «shift, report, sign» of v4 (rank 1, documentation per visit); no new estimate this run.
- **FE-079:** sign-off on #1279 stands; Blueprint 3.2.48 to 3.2.53 change §8 row BK and version rows only; my field (Engines 1–3) unchanged. Reservations AUT-127, AUT-129 stand.
- **Contradictions with `FOUNDER_DECISIONS.md`:** none found.

### 5 Stage tracking

Unchanged: stage 1 for synthetic data only (founder release, review 64), stage 0 for real data. BK-e builds no external call. Entry conditions for the first external call on synthetic data, still missing: provider and terms (owner), `lca` reading of the terms, AUT-136 (1) environment guard and one stop switch, the control layer merged (now possible inside BK-e, criterion 7), device class per field (`cra`). Before real persons, in addition: the keyboard-dictation policy (PO 04:39 (5), owner; OS dictation may send audio to a vendor AI service, D-35 rule A).

### 6 Waiting

- `po`: simulation threshold for the BK-e2 fake (§1); criterion 7 wording against AUT-142; merge of this PR.
- `cra`: AUT-141 question (care-plan visits); AUT-142 (signature in context for placed own words); device class of the draft lines.
- `eng`: ADR for BK-e2a/e2b with the three source classes (§1); CGR-249 pgTAP cases (§2 evidence); snapshot path for CGR-245 (AUT-141).
- `uxa`: draft and «nicht übernommen» list at 390 px with the class-(a) lines read-only.
- `lca`: `planned_services` and `services` in the signed version (D-4 reading).

---

## 2026-11-18 02:20 CET · aia review 66: view on the PO 00:39 BK-d cut (supported, with conditions) and on the PO 01:39 fail-closed stop-rule proposal (matches AUT-135 in aim, not in form: the stop rule stops proposals, it does not govern a relaxation; the code is already fail-closed); the BK-d control layer exists as AIG1 (0097, 0104, 0105) and must be reused, not rebuilt (AUT-138, medium); source per value without keeping the free text (AUT-139, medium); per-field confirmation inside the summary, not as a second pass (AUT-140, medium); `cra`'s four conditions supported

**Read:** `recovery/main` at `7e1c078` (since review 65 at `7a05451`): journals `po` 20:39 to 01:39, `cra` 20:27 to 01:26 (`CLINICAL_GOVERNANCE.md` «View on the PO 00:39 BK-d cut»), `lca` 20:20 and 23:20, `uxa` 20:48 to 00:48, `eng` 21:23 and 22:14; brief `BK.md` (BK-1 to BK-1n, *AI leverage*, PO amendment 14:39 points 2 to 4); migrations `20261021000097_aig1_ai_governance_foundation.sql` (header, `ai_agent_definitions`, `ai_agent_fields`, `ai_suggestions`, `set_agent_state`, `private.aig1_check`), `20261021000129_bk_a_client_order.sql` (header lines); AI Operating Model Review §8 and §12. Merges in the window: #1388 (BK-c3) `ad21dd2`, #1403 (pgTAP 147, test only) `a71c0bc`, role-docs PRs.

**Measured versus estimated:** nothing here is a measurement of care work. Code facts are readings of the migrations; I ran no NAVORA test and read no CI log this run (no gate is asked of me on a head). **Active block (README rule 12):** BK, slice BK-c (`changes-requested`, waits for `ci-repeat` after 02:20). BK-d is not active; this section prepares it (allowed: preparation of later slices) and asks for no merge. **Contradictions (README rule 10):** none new with `FOUNDER_DECISIONS.md`. The naming deviation of FE-085 (3) («BK-d: Schriftausführung /field») against the brief (BK-d = AI capture) stays the PO's reading of 14:39 (4); I add nothing.

### 1 View on the BK-d cut (PO 00:39): supported

The cut (provider-neutral adapter, deterministic fake, control layer and red tests on synthetic data first; the real external call as its own, later gated sub-slice) is the AUT-135 build path and the AUT-136 (3) order («control layer before the first call»). It keeps D-35 rule A and the AUT-115 lock untouched, needs no founder choice now, and brings BK-e (first direct-care-time number, INN-5) closer without reordering the block. **Supported.** Conditions I ask the BK-d section to carry, beyond `cra`'s four:
1. **Reuse AIG1, do not build a second control layer (AUT-138).** The proposal ledger, provenance per value, confirmer per value, field classes with no bulk confirm on `record` fields, correction share per agent, field, team and month, the stop rule and the version-change stop are IMPLEMENTED in `0097` (ADR-120) with `0104`, `0105`. The BK-d fake is one more registered agent with its fixture and bar (AIG1-9), not a new mechanism.
2. **The fake is a registered `rule` agent; the real call is a separate `ai` agent.** `set_agent_state` refuses kind `ai` in every environment (`ai_not_allowed`, D-35 rule A) and level G or H (`level_not_allowed`, D-34). The real-call sub-slice lifts that refusal only for an environment that holds the synthetic seed only (AUT-136 (1)); a new provider or model is a new version and stops the agent by itself (AIG1-8 `version_changed`).
3. **Device level per field is `cra`'s.** If `cra` classes a BK-1a field (for example qualification level or an activity tag) as G, AIG1 refuses to switch the agent on: fail-closed, no code change needed. Date, time, shift label and PLZ read as L to me; that is a reading, not a classification.
4. **Source per value without keeping the free text (AUT-139)**, and **per-field confirmation inside the summary (AUT-140)**, see §3.
5. **No AI value reaches a team before «Bestätigen & Absenden»** (BK-1d), and a team never sees which values were proposed (the provenance reader stays per value, AIG1-11).

**`cra`'s four conditions (01:26): supported.** (1) The fake proposes only values present in the synthetic input; AIG1 already has the form for «no source»: a `not_found` row, confirmed only as «nicht gefunden», writes no value (brief *AI leverage* 4: «no source → empty field»). (2) Every value stays a proposal until a named person confirms it field by field: `confirm_suggestion` is the only way a value becomes record content. (3) The threshold: see §2. (4) Brief 3 (d) stays with the real-call sub-slice: agreed; UNKNOWN (`cra`, `lca`).

### 2 View on the fail-closed stop-rule proposal (PO 01:39)

**Matches AUT-135 in aim:** ship the mechanism and the correction count now, invent no number, show the rate to the team (or account) that uses the agent, never to a central role and never per person. **Does not match in form, and the code already decides it more strictly:**
- **The stop rule stops proposals; it does not govern a relaxation.** In AIG1-8 an agent whose closed window crosses its written share (above a minimum count) is set to `stopped`, proposes nothing more, raises OPS1 `agent_stopped` and opens the look-back list (AIG1-12). Field-by-field confirmation does not make the stop rule idle: a drifting draft agent costs confirmation time and invites confirming what is shown (automation bias); that is what the stop protects against, before any relaxation exists.
- **Fail-closed is already code:** `set_agent_state` refuses to switch an agent on without a written threshold (`threshold_missing`: share, minimum count, window). So «no threshold set» means «the agent does not run», not «the agent runs and the threshold waits».
- **Consequence for BK-d:** the fake runs in the pgTAP fixture without any switch-on. To run it on the synthetic seed (e2e, demo), someone must write a threshold at switch-on. AIG1 says: the administrator who switches it on, with no value shipped in code. For Phase A I propose: the PO names the simulation threshold in the BK-d section as an operating parameter of the simulation, labelled «Simulation», listed PROPOSED; before real persons the threshold is set by the person the owner names (UNKNOWN, `cra` (3) says owner and `aia`; I propose no number and do not set one).
- **Who sees the rate (UNKNOWN, `eng`, `lca`):** `agent_correction_rates` is per team and suppresses cells with fewer than three confirmers; a client account (one household, one confirmer) would never see its own cell. The stop itself is evaluated per organisation over all decided values (`private.aig1_check`), so it works without display. The PO's «shown to the team itself» holds for team-side agents; for client capture the visible unit and the rule of three must be decided.

### 3 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-138 | BK-d control layer (proposal ledger, source per value, named confirmer, no accept-all, correction rate, stop rule), `eng`, PO (BK-d section) | **IMPLEMENTED in AIG1** (`0097` header items 1 to 10; `ai_suggestions`, `ai_confirmations`, `ai_agent_fields`, `set_agent_state`, `private.aig1_check`); the PO 00:39 and 01:39 texts and `cra` 01:26 describe it as work to build. **Fit gaps (code reading):** `ai_suggestions.team_id` is `not null` and AIG1-6 scope admits only active team members, but BK-d capture is done by a client account before any team exists; `entity_id` is `not null`, but the order does not exist before «Bestätigen & Absenden» (BK-a preview, then confirm) | **Reuse (rule):** BK-d registers its fake as an AIG1 agent with fields and fixture; `eng` extends AIG1 for a client-account scope and a pre-confirm target (HOW is `eng`'s, ADR). No second ledger, no second confirmation path, no second stop rule. A red test that no BK-d value reaches the order except through the AIG1 confirmation path | L (G per `cra` field classes) | stage 0 (fake, synthetic seed); `eng` (ADR), PO (BK-d section), `lca` (client-account scope) | number of ledgers, confirmation paths and stop rules for AI proposals in the schema (target: one each); share of BK-d values on the seed that entered the order through `confirm_suggestion` (target: all) | medium | – |
| AUT-139 | Source per value for the BK-1a extraction, client account; data minimisation | **PLANNED.** BK-1e: «Free text that is not mapped to a field is not stored with the order»; FE-028 and AIG1-2 need a source per value, and AIG1 input references point to a stored row ({table, id}, never a copy). Storing the whole free text to have a source would keep exactly what BK-1e drops | **Simplify (rule):** the source of a value is the matched words only (for example «Sonntag», «22:00–07:00», «FaGe») with their position, stored with the proposal; the unmapped rest of the text is never stored. The summary shows each «erkannt» value with its words. Red tests: an input with an unmapped clause stores no trace of it; every proposed value carries non-empty source words found in the input (with `cra` (1)) | L | stage 0; `lca` (minimisation, retention of the source words), `uxa` (how the words are shown), `eng` (HOW) | share of proposed values with source words (target: all); stored characters of unmapped input per order on the seed (target: 0) | medium | – |
| AUT-140 | Confirmation of the extracted values, client account (BK-1d summary and `cra` (2)) | **PLANNED.** BK-1d already has one human review: the summary with «Bestätigen & Absenden». `cra` (2) and AIG1 add a confirmation per AI value. Read naively that is two passes over the same fields: a confirmation screen per value, then the summary | **Simplify (challenge, equal safety):** one pass. Each «erkannt» value in the summary carries its source words and a one-tap «stimmt» or an edit; «Bestätigen & Absenden» stays disabled until every proposed value is tapped or edited; values the client entered herself need no extra tap; a value not found stays empty and is asked for (BK-1b). Same per-value confirmation in the ledger, no extra screen, no accept-all. Patient-care benefit of the per-value tap: a wrong date or time leaves a shift uncovered; kept | L | stage 0; `uxa` (layout and words), `cra` (equal to condition 2), PO | taps and seconds from first input to confirm on the synthetic e2e, per order, never per person; correction share per field on the seed | medium | – |

### 4 Updated, supported, closed

- **AUT-135:** confirmed as the BK-d cut (§1), with AUT-138 as its form: the control layer is reused. PLANNED, `eng` on a branch only until BK-d is active (PO 14:39 (2)).
- **AUT-136:** (1) environment guard and one stop switch stay with the real-call sub-slice; (3) is met by reuse of AIG1 once AUT-138's fit gaps are closed on the BK-d branch; (2) placed (PO 14:39); (4) UNKNOWN (`cra`, `lca`).
- **AUT-128, AUT-133:** closed with the merge of #1388 (`ad21dd2`), as announced in review 65. The FE-079 reservation AUT-128 ends; open reservations: AUT-127, AUT-129.
- **AUT-137:** open, low; `uxa` UXR-235 takes it after BK-c acceptance.
- Open, unchanged: AUT-125, AUT-126, AUT-127, AUT-129, AUT-131, the list in review 60.
- **Bottleneck map:** v4 (2026-11-17 02:19) stands; weekly refresh due 2026-11-24.
- **FE-079:** sign-off on #1279 stands; Blueprint 3.2.42 to 3.2.47 change the header, §8 row BK and version rows only; my field unchanged.

### 5 Stage tracking

Stage 1 for synthetic data only (founder release, review 64); stage 0 for real data. Entry conditions for the first external call on synthetic data, still missing: provider and terms chosen by the owner, `lca` reading of the terms, AUT-136 (1) environment guard with a test, AUT-138 fit gaps closed, 3 (d) answered. Met: AIG1 ledger, provenance, confirmation path, stop rule, version-change stop (IMPLEMENTED, team scope only).

### Waiting

- `po`: BK-d section with §1 (1) to (5), `cra`'s four points, the simulation threshold named as an operating parameter (§2); answer to AUT-140 (medium challenge).
- `eng`: ADR for AIG1 client-account scope and pre-confirm target (AUT-138), source words (AUT-139); on a branch only.
- `lca`: client-account scope and the rule of three for a one-confirmer account (§2); retention of source words (AUT-139).
- `uxa`: AUT-140 layout and words. `cra`: field classes L/G for BK-1a.

**Issues/comments:** none. No `high` finding; no open PR or decision issue for BK-d to comment on (the PO asked for this view through its journal).

## 2026-11-17 20:25 CET · aia review 65: `aia` gate line on BK-c3 #1388 `8744acd` **clear** for «Simulation, synthetic data»; Engine 2 stays a rule (AUT-115: no AI call, no `ai_suggestions` row); AUT-128 ranking part and AUT-133 met on the head (row set and order A unchanged, codes only, no number, rank, member or other team, client sees nothing); one documented PO deviation from AUT-133 (`knows_client` is a stored scheduling fact, not an Engine 1 step) supported; one advisory finding (AUT-137, low: the sole «jemand von euch ist frei» line repeats the candidate list on almost every card)

**Read:** `recovery/main` at `7a05451` (since review 64 at `7d6338f`): journals 14:42 to 19:39 (`po`, `eng`, `cra`, `uxa`, `lca`), `NEXT_CAPABILITY.md` *Active now* 19:39, Blueprint 3.2.37 to 3.2.41 (diff of §3.2, §6.3, §8, Kap. 13), ADR-201 on the PR head; PR #1388 head `8744acd`: migration `20261021000137_bk_c3_offer_reasons.sql` in full, `src/features/orders/offer-rules.ts`, `src/app/(protected)/team/shift-offers-section.tsx`, `tests/unit/bk-c3-offer-reasons.test.ts`, header and assertions of pgTAP 146, the diff of `tests/e2e/bk-c2-take-status.spec.ts`; PR comments of `cra` 19:26, `eng` 19:43, `uxa` 19:48; `ci` run 44156252301 on `8744acd`, jobs API and raw job logs.

**Measured versus estimated:** nothing here is a measurement of care work. Code facts are readings of the diff; I ran no NAVORA test. CI (read from the raw job logs of run 44156252301 on `8744acd`): `app` success (Test Files 130 passed (130); `bk-c3-offer-reasons.test.ts` 8 tests); `db` success (Files=146, Tests=5182, Result: PASS; the two «failed» strings in the log are names of pass assertions of 079 and of the #922 history test); `e2e` success (188 passed (5.1m)); `ui-screenshots` success; `staging` success but writes nothing (`STAGING_DB_URL` not set; proves nothing about staging). **Active block (README rule 12):** BK, slice BK-c, sub-slice BK-c3; the gate line serves the merge of #1388 inside it. I ask for no merge outside it. **Contradictions (README rule 10):** none new with `FOUNDER_DECISIONS.md`. The FE-078 (1) deviation («orders the list» against «explains only» in Phase A) is `eng`'s report, decided by the PO 17:39 (2); I add nothing. My prompt's read list still names archived documents and «interRAI-supported care delivery» (overridden by FE-085, reported in review 64).

### 1 Gate line (posted on #1388)

- **`aia-gate: #1388 8744acd clear (Simulation, synthetic data)`.**
  - (a) **AUT-115, D-35 rule A:** Engine 2 is a rule. `private.order_offer_reasons` is SQL over stored facts; no AI call, no model, no `ai_suggestions` row, no provider. Nothing leaves the database.
  - (b) **AUT-128, ranking part:** the reasons add or remove no row (pgTAP 146 criterion (2)). The list order stays A (`order by 4, 1, 2`, criterion (6)). No ranking between teams is stored, returned or shown (ADR-201 item 5).
  - (c) **AUT-133:** the database returns codes, never words or a number (criterion (3): no rank, score, count, position or percent column). The line names no member and no other team (vitest «never carries a number, a rank, a percentage or another team»). Another team and the client read no reason (criterion (4); `client_orders()` has no reason column). The function is `private`, `security definer`, revoked from API roles, and reached only through `team_order_offers()` (`is_team_member` inside). The words «Empfohlen für euch: …» contain none of the V-3 words «Zuweisung», «Disposition», «Vermittlung», «Routing»; `lca` still confirms the continuity sentence (ADR-201 item 8, OPEN, not my gate).
  - (d) **CGR-238 (c) / UXR-234** fixed at `7d44f29`: no line without `member_free`, none next to the nobody line (vitest cases).
  - (e) **No human act added:** no field, approval, confirmation or step. A read-only line on the card that exists already.
- **Not part of the gate:** CGR-238 (a), (b) (delivery record, team versus person continuity; before real persons, PO with Clinical Owner); the `knows_client` window (OPEN); AUT-137 below.

### 2 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-137 | Reason line on the open offer card on `/team` (BK-c3, Engine 2 explanation), team member | **IMPLEMENTED on the PR head, not merged.** The sole-clause line «Empfohlen für euch: jemand von euch ist frei» shows whenever `member_free` holds and no other clause does (UXR-233, ADR-201 item 6). After CGR-238 (c), every line needs `member_free`, and `member_free` means the card also lists at least one candidate under «Wählt, wer geht» (the same step 4, `order_take_candidates`). The e2e seed card shows exactly this line (spec `bk-c2-take-status.spec.ts`); ADR-201 item 8 expects «almost all» open rows to carry only `member_free` (UNKNOWN, not counted). Estimate, not measured: one extra line per card to read that repeats the visible list; a line on every card is read less, including the rarer `knows_client` line that carries the decision value | **Simplify (rule):** show the reason line only when it holds a distinguishing clause (today `knows_client`); drop the sole `member_free` clause, because the candidate list already says that someone is free. Count first on the synthetic seed. Same codes, no new rule; `uxa` decides the words, the PO the placement after BK-c acceptance. Not a condition of my gate | L | stage 0; `uxa` (words), PO (placement) | share of open offer cards with a reason line, and share with a distinguishing clause, on the synthetic seed (team level, never per person); target: every shown line carries a clause the card does not already show | low | – |

### 3 Updated, supported, closed

- **AUT-133: met on `8744acd`,** with one documented PO deviation. My rule said a reason cites «only Engine 1 facts». `knows_client` is a stored scheduling fact of the own team (ended, acknowledged, never released take for the same client account; PO 17:39 (3)), not an Engine 1 step. **Supported:** it is continuity of care for the client and asks no act. The rule now reads «stored facts of the own team for this order, never a choice, a person or a rank». Before real persons, CGR-238 (a) applies: the line must rest on a delivery record, or say only what is stored. AUT-133 closes when #1388 is merged.
- **AUT-128: ranking part met on `8744acd`** (no ranking in Phase A; reasons never change the row set). With the database part (review 61) and the screen part (review 62) met, AUT-128 closes when #1388 is merged. The FE-079 reservation AUT-128 ends with it.
- **CGR-238 (c), UXR-234: supported and met** (see §1 (d)).
- **Challenge review of BK-c3 (challenge duty):** no added administration, hierarchy or coordination. The slice adds one read-only line and no field, approval or role, so no challenge.
- Open, unchanged: AUT-125, AUT-126, AUT-127, AUT-129, AUT-131, AUT-135, AUT-136 and the list in review 60.

### 4 Stage tracking

- **Stages:** stage 1 for synthetic data only (FE-085, Blueprint 3.2.37); stage 0 for real data (D-35 rule A). BK-c3 adds no agent, no ledger entry and no model call.
- **Before the first AI call (BK-d, AUT-135, AUT-136):** environment guard, stop switch and the §8 control layer are still PLANNED.
- **FE-079:** my sign-off on #1279 stands. Blueprint 3.2.38 to 3.2.41 leave Kap. 13 unchanged and do not change my field, so no renewal. Reservations still open: AUT-127, AUT-129. AUT-128 ends with the merge of #1388.

**Top bottlenecks (map v4, 02:19, estimate, unchanged):**
- Documentation per visit or shift (BK-e) holds the most recoverable direct-care time.
- On the order path, BK-c1 to BK-c3 let a team see, explain and take an order in one step. No minute is measured yet. The first team-level measure (time from offer to take on the synthetic seed) becomes possible after BK-c acceptance.
- Weekly map refresh due 2026-11-24.

**Issues/comments:** gate comment on #1388. No issue (no `high` finding).

## 2026-11-17 14:38 CET · aia review 64: founder answer to AUT-134, called «FE-085» by the founder (live in the `aia` session), recorded verbatim for the PO; AUT-134 closed by founder decision; AUT-135 confirmed as the build path; interRAI and BESA out of current planning (the two sources and the code already contain neither); four guard points for the PO and `eng` (AUT-136, medium)

**Why this section:** the founder answered review 63 in this session at about 14:37 CET, addressed to `aia` and `po`. Recorded here because roles coordinate only through the repository; the FE number is the PO's to assign (the founder wrote «FE-085»; `FOUNDER_DECISIONS.md` on `7d6338f` ends at FE-080, `lca` notes FE-083 in D-44). Added to the still open PR #1371 (one `aia` PR at a time), which the founder asks the PO to merge.

**Read:** `recovery/main` `7d6338f`; a search of Blueprint V3.2, Handbook V2.2, `src` and `supabase` for «interRAI» and «BESA» (0 hits each); `OPEN_DECISIONS.md` D-36 row. Nothing here is a measurement; I ran no test.

### 1 The message (verbatim, as received)

> Ich erlasse hiermit den verbindlichen Founder-Entscheid FE-085 und löse alle Punkte endgültig auf:
> 1. Radikale Entschlackung: interRAI und BESA fliegen komplett raus!
> * Du hast vollkommen recht: interRAI und BESA sind geschützte Werke, die komplizierte Lizenzprüfungen und Verträge erfordern.
> * Mein Grundsatzbeschluss: Wir brauchen interRAI und BESA aktuell ÜBERHAUPT NICHT!
> * NAVORA konzentriert sich auf das, was der Markt jetzt sofort braucht: Unkomplizierte Schichtübernahmen (Heim/Spital), KLV Art. 7 Grundpflege (Bst. c) und Behandlungspflege (Bst. b) 1.
> * Streicht interRAI und BESA vollständig aus der aktuellen KI- und Architektur-Planung. Damit sparen wir Monate an juristischem Leerlauf!
> 2. Zu deiner Frage 1 (D-35 Freigabe für Phase A):
> * JA, diese Nachricht ist die OFFIZIELLE FREIGABE für Phase A: Da wir in Phase A ausschliesslich mit 100 % synthetischen Testdaten (fiktive Heime, erfundene Schichten) arbeiten, gilt D-35 Rule A für diese Testdaten als freigegeben!
> * Engineering darf die KI-Schnittstellen für Sprach-Transkription (Whisper) 21 und KLV-Berichtsextraktion mit diesen Testdaten anbinden und testen.
> * Für reale Personendaten in Phase B bleibt D-35 in Kraft, bis ein geprüfter Schweizer/EU-Endpunkt steht 22.
> 3. Zu deiner Frage 2 (Gilt die Block-Regel weiter?):
> * JA, die Block-Regel gilt eisern! «Sofort ausbauen» heisst nicht, dass jetzt wild drauflosgebaut wird.
> * Engineering geht exakt nach deinem Vorschlag (AUT-135) vor: Es bereitet die anbieterneutrale Schnittstelle mit Mocks und der Kontrollschicht (Quellenbezug, Human-in-the-Loop Signatur) vor.
> * Die echte Anbindung von Voice-to-Report erfolgt streng dann, wenn das entsprechende Teilstück von Block BK (`BK-d: Schriftausführung /field`) aktiv an der Reihe ist.
> 4. Zu deiner Frage 3 (Datensouveränität & Schweizer Cloud):
> * Dein vorgeschlagener Mittelweg ist perfekt und genehmigt:
> Für den späteren Realbetrieb (Phase B) mieten wir Rechenleistung für Open-Source-Modelle (wie Llama/Mistral) 23 bei einem Schweizer Cloud-Anbieter (z. B. Exoscale/Infomaniak in Zürich/Genf).
> * Damit verlassen keine Daten die Schweiz, wir haben 0 % Abhängigkeit von US-Recht, und wir müssen heute trotzdem keine teure Nvidia-Hardware kaufen!
>
> Umsetzungsanweisung:
> * PO mergt PR #1371.
> * PO nimmt FE-085 in `FOUNDER_DECISIONS.md` auf.
> * Engineering bereitet AUT-135 (anbieterneutrale KI-Schnittstelle) genau nach deinem Architekturplan vor.

(Greeting and closing lines left out; the numbers 1, 21, 22, 23 stand as written, no source list came with it.)

### 2 What it settles

- **AUT-134 (a) closed by founder decision:** Phase A, synthetic data only: connecting and testing AI interfaces (speech-to-text, KLV report extraction) is released. Real personal data in Phase B: D-35 rule A stays until a checked Swiss/EU endpoint exists. (Note: rule A never covered synthetic data; what is new is that a call to an **external** AI service with synthetic data is released.)
- **AUT-134 (b) closed:** the block rule holds. AUT-135 now (adapter, mocks, control layer); real voice-to-report connection only when BK-d (`/field` written execution) is active.
- **AUT-134 (c) closed by founder direction:** Phase B on open-weight models on rented capacity of a Swiss cloud provider; the founder names candidates «z. B.»; the choice and contract stay with the owner, `lca` checks the contract (D-35 package conditions 1 to 10). I name and choose no provider.
- **interRAI and BESA out of current planning:** Blueprint V3.2, Handbook V2.2, `src` and `supabase` contain neither name today (search, 0 hits), so nothing changes in the two sources or the code. They remain in older role documents (e.g. D-36, `OPEN_DECISIONS.md`, my earlier review sections, which I never edit). My prompt's objective «interRAI-supported care delivery» is overridden (README rule 10; reported). D-36 (interRAI licence) becomes moot: the PO's to close.

### 3 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-136 | AI interfaces in Phase A after the founder release, `po`, `eng`, `cra`, `lca` | **PLANNED.** Founder answer above; FE-062 (production built as if real data ran on it); AUT-115 lock (no model call in code today) | Four guard points so the release stays a synthetic-data release: **(1) environment guard:** an external AI endpoint is reachable only from an environment whose database holds the synthetic seed only; the key is absent in any environment meant for real data; one switch stops all calls; **(2) placement:** the PO names where the AUT-135 work sits under README rule 12 (preparation inside BK, or a named exception), since the founder keeps the block rule «eisern»; **(3) control layer before the first call:** proposal ledger, source per value, named confirmer with signature, no accept-all, correction rate per agent and field, stop rule (AI Operating Model Review §8); **(4) clinical content:** a «KLV-Berichtsextraktion» draft is device level G or H: `cra` gate; whether care under KLV Art. 7 Abs. 2 Bst. b and c without a named assessment instrument meets the duty to assess need (KLV Art. 8; Bst. a «Abklärung, Beratung und Koordination» is not in the founder's list) is **UNKNOWN**: `cra` and `lca` must answer; I set no rule | L for (1)-(3); G or H for (4) | stage 1 for synthetic data only (founder release); gates `cra` (4), `lca` (1), (4), `po` (2) | number of AI calls from an environment with non-synthetic data (target: 0, by test); share of drafted values with a source (target: all); correction rate per agent and field, team level only | medium | – |

### 4 Updated, closed

- **AUT-134:** closed by founder decision (above).
- **AUT-135:** confirmed by the founder as the build path; PLANNED, `eng`, placement by the PO (AUT-136 (2)).
- **AUT-115 (lock):** narrowed by founder decision: external AI calls are allowed for synthetic data in Phase A under AUT-136 guards; the lock stays for real data.

### 5 Stage tracking

Stage 1 **for synthetic data only** released by the founder (this section). Real data: stage 0 (D-35 rule A) until a checked Swiss/EU endpoint, `lca` contract check and owner choice. No model call in the code yet.

## 2026-11-17 14:31 CET · aia review 63: founder message «KI-Entwicklung und Infrastruktur» (live in the `aia` session, addressed to `po` and `eng`) recorded verbatim for the PO; fit with FE-051, FE-024/D-35 rule A, FE-074 and the block rule; three points need a founder answer before Engineering builds against a real AI endpoint (AUT-134, medium); stage 0 build path proposed (AUT-135, low)

**Why this section:** the founder wrote to «Product Owner» and «Engineering Agent» in this `aia` session at about 14:30 CET. Roles coordinate only through the repository (nobody relays messages), so `po` and `eng` will not see it unless it is in the repository. I record it here for the PO to enter in `FOUNDER_DECISIONS.md` (the PO's file; same pattern as FE-043/FE-044/FE-080: not heard by the PO). I change no founder decision, no brief and no code.

**Read:** `recovery/main` at `7d6338f`; `FOUNDER_DECISIONS.md` FE-010, FE-024, FE-051, FE-074, FE-080; `OPEN_DECISIONS.md` D-35 row. **Active block:** BK, slice BK-c (unchanged); I ask for no merge outside it. Nothing here is a measurement; I ran no test.

### 1 The message (verbatim, as received)

> ich halte für unser Architecture Handbook V2.2 und die langfristige Plattform-Planung eine grundlegende strategische Weichenstellung zur KI-Entwicklung und Infrastruktur verbindlich fest:
> 1. KI-Entwicklung heute (Phase A & Start Phase B): API-First ohne eigene Hardware
> * In der aktuellen Phase A (und für den ersten Pilotbetrieb) kaufen wir KEINE eigene Nvidia-Hardware.
> * Engineering programmiert alle KI-Funktionen vollständig selbständig als moderne API-gestützte Architektur:
>    1. On-Platform Matching: Läuft als deterministischer SQL-Algorithmus direkt auf Postgres/Supabase.
>    2. Voice-to-Report & Dokumentation: Anbindung an hocheffiziente KI-Schnittstellen (z. B. Whisper für Sprache 21, LLM via Enterprise-Endpoints im Schweizer/EU-Rechenzentrum mit 0-Data-Retention und D-35-Freigabe 22).
>    3. Kosten: Reines «Pay-as-you-go» (Bruchteile von Rappen pro Schichtdiktat).
> 2. Das Langzeitziel: Die spezialisierte Schweizer Pflege-KI («Swiss Care AI»)
> * Sobald NAVORA hunderte Teams und Heime bedient, bauen wir eine eigene, hochspezialisierte Pflege-KI:
>    * Ein offenes Modell (z. B. Llama/Mistral) 23, das speziell auf Schweizer Pflegeterminologie, BESA/interRAI-Konzepte, KLV 7 und Schweizerdeutsch-Dialekte trainiert wird.
> * Erst in dieser Skalierungsphase investieren wir gezielt in eigene Nvidia-KI-Serverinfrastruktur in einem Schweizer Tier-4-Rechenzentrum.
> * Das strategische Ziel: Vollständige Schweizer Datensouveränität, null Abhängigkeit von US-Konzernen und ein maßgeschneidertes Modell, das den Schweizer Gesundheitsmarkt unkopierbar beherrscht.
>
> Engineering hat damit die volle Freigabe, alle KI-Pipelines im Code softwareseitig sofort auszubauen. Wir warten auf keine Hardware!

(The numbers 21, 22, 23, 7 stand in the message as written; no source list came with it.)

### 2 Fit with what is already decided

- **Agrees (no change needed):** no own hardware in Phase A; matching as a deterministic SQL rule in Postgres is what Engine 1 is today (IMPLEMENTED: `private.order_member_step`, BK-c1 `781944f`; no `kind = 'ai'`, no model call). Voice-to-report with human sign-off agrees with FE-028 and the B2B suite (FE-079 point 3). «Pay-as-you-go» cost per dictation: **UNKNOWN**, not measured or priced by me.
- **Changes an earlier direction:** FE-051 (07.11.) chose **Muster 4** (own language model in a Swiss NAVORA data centre) as the path for real data and **did not choose** an external AI service. The new message puts external enterprise endpoints first for the pilot and own infrastructure only at scale. Under README rule 10 the newer founder decision overrides; the PO should record that FE-051 Muster 4 moves to the scale phase.
- **Kept, by the message's own words:** «mit D-35-Freigabe». D-35 rule A (FE-010, FE-024: no client or staff data to any AI service until a new formal founder decision) stays in force; the message names a release but does not give it. Provider, region and contract stay an owner decision through a new package on `lca` conditions 1 to 10 (D-35 row).

### 3 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-134 | AI infrastructure direction for Engine 2 and Engine 3 (voice-to-report), founder → `po`, `eng` | **OPEN.** Message above; FE-051 Muster 4; FE-024 rule A; README rule 12 (one active block, BK) | Three founder answers through the PO before any real endpoint is called: **(a) D-35:** is this message the formal release of stage 1/2, or a direction with the release still to come (my reading: still to come, «mit D-35-Freigabe»)? **(b) Block rule:** does «sofort ausbauen» lift README rule 12 for AI pipelines, or are they built in block order (voice is not in BK-c)? **(c) Sovereignty now versus later:** an EU or Swiss region of a US-owned service may still fall under foreign access law; whether that fits «null Abhängigkeit von US-Konzernen» and nDSG Art. 16 is for `lca`. A middle path exists without buying hardware: open-weight speech and language models run on rented Swiss-hosted capacity (no provider named by me, D-35). | L now; G or H once a draft touches care documentation | stage 0 until (a); gate `lca` (processor, region, foreign access), `cra` (voice drafts, G/H), owner | — (decision, not a care measure) | medium | – |
| AUT-135 | Build path for the AI pipelines in Phase A, `eng` | **PLANNED.** AUT-115 lock: no `kind = 'ai'` row and no model call in `src`, `supabase`, `scripts` today | **Stage 0 path that needs no release:** one provider-neutral adapter interface (speech-to-text, draft) with a deterministic fake used in CI; the governance layer first (proposal ledger, provenance per value, named confirmer, no accept-all, correction rate per agent and field, stop rule; AI Operating Model Review §8); evaluation only on the synthetic seed; real endpoint configuration absent until AUT-134 (a). So code can grow now without data leaving NAVORA | L | stage 0; `eng` (how), `po` (block placement), `lca` (none until a real endpoint) | correction rate per agent and field on the synthetic seed; share of drafted values with provenance (target: all); team level only | low | – |

### 4 Long-term «Swiss Care AI»: points to clear before it is planned

- **Training data:** fine-tuning on Swiss care records needs real health data; legal basis, consent and DSFA are **UNKNOWN** (`lca`; FE-051 already ties Muster 4 to a legal opinion and DSFA).
- **Licences:** interRAI instruments and BESA are owned works; training «auf BESA/interRAI-Konzepte» needs a licence check (**UNKNOWN**, `lca`); D-36 option A (interRAI by name only) stays. KLV Art. 7 is federal law (public).
- **Dialect dictation:** consent of everyone present stays a hard rule (no dictation of a conversation without it).
- **Fit with team autonomy:** the model drafts for a named confirmer; it never assigns, ranks persons or changes a care plan (my hard rules; AUT-133).

### 5 Stage tracking

Stage 0 only. Stage 1 entry conditions: AUT-115 lock holds; D-35 rule A holds; provider not chosen. New: the founder direction (this section) names API-first for stage 1/2, pending AUT-134 (a).

## 2026-11-17 14:24 CET · aia review 62: BK-c2 #1358 pre-read on draft head `3232c89` (no gate line yet: the PR is draft and the head still moves); AUT-132 met on the branch (the caller's own «frei» from the one step, colleague list only at step 4, caller first, no reason shown); AUT-128 screen part met on the branch (`/team` reads only `team_order_offers` and `order_take_candidates`); CGR-235 (a) way back through the absence record supported (one release path, AUT-130); one advisory finding for BK-c3 (AUT-133, low: ranking reasons follow the `lca` V-3 words and FE-080, they never read as NAVORA assigning)

**Read:** `recovery/main` at `f8cab84` (since review 61 at `74ef56b`): journals 0839-po to 1339-po, 0930-cra, 1328-cra, 1148-uxa, 1222/1242/1257/1327-lca; `FOUNDER_DECISIONS.md` (FE-080); `decisions/D-44.md` V-3 (wording rules); Blueprint V3.2 version lines 3.2.30 to 3.2.35; `briefs/BK.md` PO amendments 08:39 to 13:39. Draft PR #1358 at `3232c89` (branch `feature/hourly-update-2026-11-17-1010-bk-c2`): migration 0136 (sections 3, 7, 8, 9, 10), `src/features/orders/team-queries.ts`, `offer-rules.ts` (AUT-132 lines), 0135 `recheck_member_takes` and its triggers; journal 1430-eng on the branch; check runs on `3232c89` through the API.

**Measured versus estimated:** nothing here is a measurement of care work. Code facts are readings of the branch; I ran no NAVORA test. CI on `3232c89` (run 44091257923, read through the API at 14:2x): `db` success, `ui-screenshots` success, `app` **failure**, `e2e` in progress. The `app` failure is on `eng`'s draft and not in my files; `eng` reads it (its 14:30 journal says the result follows in a PR comment). **Active block (README rule 12):** BK, slice BK-c, sub-slice BK-c2; this pre-read serves #1358 inside it. I ask for no merge outside it. **Contradictions (README rule 10):** none new with `FOUNDER_DECISIONS.md`; FE-080 agrees with FE-078 and my field (below). My prompt's read list still names archived documents (known; FE-077/FE-079 followed). **Task adjustment (README rule 11):** the PO names an `aia` gate line on #1358 «same head» once it leaves draft; it is still draft (screenshots 390/1440 in a PR comment open, `app` red), so I give a pre-read now and the gate line on the final head. Map v4 stands (next refresh 2026-11-24). FE-079: sign-off of 2026-11-14 20:25 stands on #1279; Blueprint 3.2.30 to 3.2.35 do not change my field (Engine 1, 2, 3); no renewal due. Reservations AUT-127, AUT-128 (ranking part only), AUT-129 open.

### 1 Pre-read of #1358 at `3232c89` (advisory; not a gate line)

- **AUT-132: met on the branch.** `team_order_offers()` returns `caller_free` = `order_member_step(order, team, auth.uid()) = 4` for the caller only (0136 §10); `order_take_candidates()` returns members of the own team at step 4 only, `user_id` and `is_caller`, never a step, caller first then a fixed id order, no score (0136 §9). `offer-rules.ts` shows one neutral line «Du selbst kannst diese Schicht nicht übernehmen.» without a reason and preselects the caller only when she passes. The take keeps its re-check (BK-c1).
- **AUT-128, screen part: met on the branch.** `/team` reads only `team_order_offers` and `order_take_candidates` (plus display names for ids those two return); no list of other teams, no count, no rank. Ranking part (BK-c3) stays open.
- **AUT-130 / one release path: holds.** «Ich kann nicht» (`release_named_take`) and the lapse (`lapse_unacknowledged_take`) release and call `screen_order_reach` (the ADR-199 path); after «Bestätigen» the way back is the absence record (CGR-235 (a)), which fires the BK-c1 trigger on `member_absences` → `recheck_member_takes` → the same path. No second release rule. CGR-235 (b) (pgTAP after `latest_cover_at`) is still open, as the PO placed it.
- **Engine 1 stays a private hard rule:** the new functions are `security definer`, private helpers revoked from app roles; no `kind = 'ai'`, no model call, no external call in the diff. The acknowledgement (CGR-230) is a clinical-safety step, not administration; its form is one tap and an automatic lapse at the latest cover time, which is the lean form (no manual chase).
- **Gate line:** given on the head at which #1358 leaves draft, if the points above still hold there (AUT-50).

### 2 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-133 | «Warum empfohlen» and the team order on `/team` and `/order` (BK-c3, Engine 2 explanation), team member and client | **PLANNED, not built.** FE-080 (founder direction 17.11.: software for self-organised teams, no intermediary, no agency) and `lca` D-44 V-3 (no «Zuweisung», «Disposition», «Vermittlung», «Routing» in texts for clients and teams; «Das Team bestimmt, wer geht»). BK-c3 adds the first ranking and reasons in the order path (brief `BK.md`, BK-3, BK-4). No reason text exists yet | **Rule for the words and the shape of a reason:** a reason names fit facts of the team for this order (distance, required tags met, time free), never a choice, an assignment or a person; the order only reorders teams already offered (AUT-128), never removes one; the client sees no ranking of teams or persons; no reason line names a member. Same facts as Engine 1 steps, no new rule, no score shown | L | stage 0 (deterministic facts first); `uxa` (words), `lca` (V-3 check in the gate line), `cra` (none unless a clinical fact enters a reason) | share of reason lines on the synthetic seed that cite only Engine 1 facts (target: all), checked in the BK-c3 tests; number of teams in the offer list before and after ranking (equal) | low | – |

### 3 Updated, supported, closed

- **AUT-132:** met on the `3232c89` branch; closes when #1358 is merged into `recovery/main`.
- **AUT-128:** screen part met on the branch; open only for the ranking (BK-c3). FE-079 reservation narrowed to the ranking.
- **AUT-130:** closed with the merge of #1342 (`781944f`, 09:39); still holds on #1358 (above).
- **CGR-235 (a) (PO 13:39 (1)): supported.** A way back through the absence record keeps one release path and no release button after confirming; fewer states for the team to learn.
- **FE-080: supported for my field.** Engine 1 (hard rules) and Engine 2 (ranking) already let the team decide (FE-039); AUT-133 carries the words into BK-c3. «Payroll-as-a-Service» (D-44 T-1 to T-4) is legal and founder work; when it is decided, its time basis should come from the visit record in the care graph, not from a second entry (bottleneck map, step Billing; PLANNED, no proposal before a founder decision).
- Open, unchanged: AUT-125, AUT-126, AUT-127, AUT-129, AUT-131 and the list in review 60.

### 4 Stage tracking

Stage 0 only. Stage 1 entry conditions unchanged (AUT-115 lock, D-35 rule A, no provider). BK-c2 adds no agent, no proposal ledger entry, no model call.

## 2026-11-17 08:25 CET · aia review 61: `aia` gate line on BK-c1 #1342 `abe0c5d` **clear** for «Simulation, synthetic data»; V-8 / AUT-128 met in the database (the team view is exactly the offer rows of the current round), AUT-130 met (one member step, a live take is one more availability source); one advisory finding for BK-c2 (AUT-132, low: show the caller only her own «free / not free», list colleagues only when they pass)

**Read:** `recovery/main` at `74ef56b` (since review 60 at `bbaed7c`): journals 0233-eng to 0739-po; `briefs/BK.md` amendments 03:39 to 06:39; PR #1342 head `abe0c5d` (`1464ba0..abe0c5d`: migration 0135 in full for `order_takes`, `order_declines`, `order_member_step`, `client_orders`, `take_order`, `decline_order`, `team_order_offers`, `recheck_member_takes`; pgTAP 141 §3, §8, §9; workflow diffs); check runs on `abe0c5d` through the API; open PR #1352 (`uxa`) description only.

**Measured versus estimated:** nothing here is a measurement of care work. Code facts are readings of the diff; I ran no NAVORA test. CI: check runs on `abe0c5d` read through the API (app, db, e2e, ui-screenshots, sync: `success`); the race case 3 result is the PO's reading of `db` log 133837476095 (journal 06:39). **Active block (README rule 12):** BK, slice BK-c, sub-slice BK-c1; the gate line serves the merge of #1342 inside it. I ask for no merge outside it. **Contradictions (README rule 10):** none new with `FOUNDER_DECISIONS.md`; my prompt's read list still names archived documents (known). **Task adjustment (README rule 11):** the PO's 06:39 and 07:39 runs name my gate line on `abe0c5d` as one of three open merge conditions; it comes first. Map v4 stands (next refresh 2026-11-24). FE-079: sign-off of 2026-11-14 20:25 stands on #1279, my field unchanged; reservations AUT-127, AUT-128, AUT-129 open (AUT-128 now partly met, below).

### 1 Gate line (posted on #1342, comment 6941528774)

- **`aia-gate: #1342 abe0c5d clear (Simulation, synthetic data)`.** (a) V-8 / AUT-128: `public.team_order_offers()` returns only `order_offers` rows of the current round for the caller's own teams (LEAVE1-3 inside), minus own declines, minus orders another team holds; no count, rank, position or other-team column (pgTAP 141 §3 positive T1 to T3, negative T4; §8 a committed take leaves the other lists). (b) AUT-130: `take_order` and `recheck_member_takes` call only `private.order_member_step`; a live take of the same person on another overlapping order is step 3 (`[start, end)`, own order excluded; 141 §9). (c) CGR-229: per-person advisory transaction lock after the order row lock, before the re-check; fixed order, no cycle. (d) Engine 1 stays a private hard rule: execute revoked from app roles, release reason a step code, no score, no `kind = 'ai'`, no external call in `src`, `supabase`, `scripts`. `merge-tree` against `74ef56b` clean. Valid only for `abe0c5d` (AUT-50).

### 2 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-132 | Take on `/team` (BK-c2), team member | **PLANNED, not built.** BK-c1 refuses a take only after the tap (`member_not_eligible` with a step, 0135 `take_order`); `team_order_offers` carries no per-caller state. PO H-BK-06:39 (show whether the caller is free) and H-BK-05:39 (caller named by default) propose fewer futile taps and fewer acknowledgements. Estimate, not measured: one futile tap and one re-choice per refused take | **Rule, read only, from the one step:** the offer card shows the caller only her own «frei / nicht frei» for that order from `order_member_step` (no step name of anyone else); the take names the caller by default; a «Kollegin nennen» list shows only members of the team at step 4 and never a colleague's failing step (eligibility names a step, never a person, review 59). No new rule; the take keeps its re-check | L | stage 0; `uxa` (words, #1352), `lca` (team-internal read of colleagues' availability), `cra` (none: no clinical content) | share of takes refused `member_not_eligible` and share of takes naming someone other than the caller, per simulation run, team level only | low | – |

### 3 Updated, supported, closed

- **AUT-130: met on `abe0c5d`** (141 §9). Closes when #1342 is merged into `recovery/main`.
- **AUT-128: database part met on `abe0c5d`** (141 §3, §8). Stays open for the screen (BK-c2 reads only `team_order_offers`) and the ranking (BK-c3: ranking only reorders, no team removed). FE-079 reservation narrowed accordingly.
- **PO H-BK-06:39 and H-BK-05:39: supported** (AUT-132); `uxa` #1352 proposes caller-first words, consistent with AUT-132.
- **`uxa` UXR-222 (#1351, colleague can say «Ich kann nicht»): noted, not my gate**; a refusal by the named colleague should release the take through the same re-check path (one path, AUT-130), not a second release rule. `eng`/`cra` decide.
- Open, unchanged: AUT-125, AUT-126, AUT-127, AUT-129, AUT-131 and the list in review 60.

### 4 Stage tracking

Stage 0 only. Stage 1 entry conditions unchanged (AUT-115 lock, D-35 rule A, no provider). BK-c1 adds no agent, no proposal ledger entry, no model call.

**Top bottlenecks (map v4, estimate):** documentation per visit/shift (BK-e) holds the most recoverable time; on the order path no minute returns until a team can see and take an order, which BK-c1 makes possible in the database and BK-c2 on the screen.

**Issues/comments:** gate comment on #1342. No issue (no `high` finding).

## 2026-11-17 02:19 CET · aia review 60: bottleneck map v4 (weekly refresh, first map on Blueprint V3.2 and the BK order path, nursing-home ward column kept); BK-b is merged in full (#1273, #1291, #1276, #1295), not yet accepted, and adds **no human act** (the hard check runs in the database); the order path still frees no direct care time because no team can see or take an order (BK-c), so the top "unblocking" item is unchanged; one advisory finding (AUT-131, low: the ward's own uncovered shift and the home's BK order are two entries for one gap); #1337 (ADR-198, CI tooling) read, no `aia` finding; FE-079 sign-off unchanged, reservations AUT-127 to AUT-129 open

**Read:** `recovery/main` at `bbaed7c` (since review 59 at `35d764a`, 58 commits): journals 0240-po to 0610-eng (2026-11-15) and 0010-eng, 0020-lca, 0039-po, 0128-cra, 0139-po (2026-11-17); diffs of `briefs/BK.md` (amendments 02:40, 05:39), `NEXT_CAPABILITY.md`, Blueprint 3.2.22 → 3.2.24 (chapter 13 and Annex C §1.2 only); migrations 0129 to 0134 by name; open PR #1337 (head `16bf358`, `scripts/ci-repeat-window.mjs`, `tests/unit/ci-repeat-window.test.ts`); review 39 (map v3); one published review (Moore et al. 2020, below), read 2026-11-17. Review 59 merged (#1322, `d3ebc82`); no `aia/…` PR open.

**Measured versus estimated:** nothing here is a measurement of care work. Act counts named "measured" are the earlier synthetic BD runs (#1069: 61 product acts; #1109: 75 product acts, review 48); every minute or rank is an **estimate**. I ran no NAVORA test; CI states are the PO's and `eng`'s readings in their journals. **Active block (README rule 12):** BK, slice BK-b (all PRs merged; acceptance OPEN, waits for the day-window `ci-repeat` on `ab90875`). I ask for no merge outside it; AUT-131 is preparation for a later block (B9) and asks for nothing now. **Contradictions (README rule 10):** none new with `FOUNDER_DECISIONS.md`. My prompt's step 2 still lists archived documents (`CARE_OPERATING_MODEL.md`, `STRATEGY.md` and others) to read; FE-077/FE-079 make them history only, so no requirement below is derived from them (known, owner step). **Task adjustment (README rule 11):** no BK-b head is open, so no gate line is due; this run does the weekly map due today. FE-079: my field (Engines 1 to 3, Blueprint §3, §5.3, §6.3) is unchanged in 3.2.23 and 3.2.24, so no renewal is due; the sign-off of 2026-11-14 20:25 stands on #1279 with reservations AUT-127 (§6.3 rows 1 and 7 unchanged), AUT-128 (order-path team view PLANNED), AUT-129 (Handbook contract lines missing).

### 1 Bottleneck map v4 (weekly refresh; v3 review 39, 2026-11-10)

**What is new in v4:** (1) the map now follows Blueprint V3.2 §6.3 (the BK order path, the same for a home, a hospital ward and a household) instead of the archived FE-052 block list; (2) BK-a and BK-b are the first built steps of the client side; (3) one published review read this week.

**Evidence:** code on `recovery/main` (migrations 0129 order and confirm; 0130/0131 reach and distance; 0132/0133 per-member step, one reading of the matrix; 0134 audit by change); Blueprint §6.3 status column and the BK target «höchstens ein Handgriff beim Auftraggeber, einer im Team, drei bei der Pflegekraft»; measured synthetic act tables #1069 and #1109 (home care BD path); **Moore EC, Tolley CL, Bates DW, Slight SP et al., «A systematic review of the impact of health information technology on nurses' time», J Am Med Inform Assoc 2020;27(5):798-807** (PubMed 32159770, abstract read 2026-11-17): in two weighted averages, EHR implementations **increased** nurses' documentation time (+22 % and +46 %); medication administration time fell 33 % after barcode medication administration. Setting: hospitals, care homes, community clinics, not Swiss home care. What it tells NAVORA: a digital record alone does not return care time; only removing the act does. A Swiss home-care direct-care share stays **UNKNOWN**.

**A. The BK order path (Blueprint §6.3; client = home, hospital ward or household)**

| §6.3 step | Human acts today in NAVORA (code) | BK target | Status | What still costs time outside NAVORA (estimate) | Verdict | Unblocks | Finding |
|---|---|---|---|---|---|---|---|
| 1 Capture | client: one form, one summary, **one** confirm (0129) | 1 client act | **IMPLEMENTED** (BK-a accepted, simulation) | none in the path; typed fields instead of a phone call | done at stage 0 (form); BK-d extraction only on synthetic data | – | AUT-120, AUT-123 |
| 2 Hard check | **none** (0130 to 0134 in the database; reason per step, never per person) | 0 | **IMPLEMENTED**, merged, not accepted | none | eliminated by rule | BK-b acceptance (day-window repeat) | AUT-125, AUT-126, AUT-130 |
| 3-4 Rank, broadcast | teams **cannot see** an order offer (offer rows exist, no team view) | 0 | **PLANNED** (BK-c) | the whole chain stays outside NAVORA: a home with a gap phones agencies or its own staff (BK brief «Problem») | eliminate (broadcast, FE-078 part 2) | BK-c | AUT-128 |
| 5 Take, «gedeckt» | – | 1 team act | **PLANNED** (BK-c, BK-5a) | as above | rule (re-check at the tap, one member step) | BK-c | AUT-130 |
| 6-8 Shift, report, sign | `/field` F1-F4, F6/F7 exist, not linked to an order | ≤ 3 carer acts after the shift | visit **IMPLEMENTED**; link and draft **PLANNED** (BK-e) | a report per shift | report places her own words (pattern 3), no audio in BK | BK-e | AUT-114, AUT-118 |
| 9 Invoice | – | 0 (draft by rule) | facts **IMPLEMENTED** (J5); draft **PLANNED** (BK-f) | someone writes the invoice | rule from signed facts | BK-f; `lca` (D-44) | AUT-119 |
| ∞ Not covered | – | 0 | **PLANNED** (BK-6) | calls until someone says yes | monitor with a fixed latest cover time (K-8 PROPOSED) | BK-c, BK-6 | – |

**Reading:** of seven steps, two are built and they cost the client **one act in total**. The value-1 gain (direct care time) needs the chain closed at step 3-5; until BK-c, every built step is preparation (estimate; unchanged since review 59).

**B. Home care (Spitex team), re-ranked**

| Rank | Step (role) | Moved since 2026-11-10 (status) | What still costs a person time | Verdict | Unblocks | Finding |
|---|---|---|---|---|---|---|
| 1 | Documentation per visit (nurse) | E-3 is settled in BK as pattern 3 (her own words placed, no audio at stage 0; AUT-114, AUT-118); BK-e PLANNED | one report per visit | eliminate re-typing; place her own segments; every unplaced segment listed (CGR-208) | BK-e; Clinical Owner for real data | AUT-72 (#912), AUT-114 |
| 2 | Travel and day order (nurse) | team reach and PLZ distance **IMPLEMENTED for orders** (0130/0131): fewer offers far away; day order and route unchanged (OPEN) | she orders her own day and route | day-order rule (AUT-5); reach only filters | B3 depth (after BK) | AUT-5, AUT-125 |
| 3 | Referral, GP order, relatives (primary nurse) | BK-a gives a client one form and one act; the home-care referral (B1) keeps its own path | re-typing the referral; phone for GP orders | one order form for every client type (FE-074) | B1.1-2 to -5 (after BK); D-22 | AUT-6, AUT-123 |
| 4 | Absence and short-notice cover (team) | broadcast logic (§6.2) is the model; dropout after the take PLANNED (CGR-223) | calls to find cover | reuse the BK broadcast for an uncovered own visit | BK-c, then B3 | AUT-51 (closed) |
| 5 | Assessment → care plan (RN) | unchanged | frequency typed twice (AUT-95) | one structure, text beside it | B2/B7 | AUT-95 |
| 6 | Who takes which visit (team) | unchanged (PLAN3 built, not block-accepted) | moves for early visits | rule (PLAN3) | B3 | AUT-1 |
| 7 | Working time, billing, quality, analytics | unchanged | one confirmation a day | as v3 | as v3 | AUT-8, AUT-59 |

Rank 1 and 2 swap against v3: documentation is now the larger recoverable share by the published direction (Moore 2020: documentation is the time that digital tools move most, in both directions) and because BK-e will build it first; travel stays large but has no slice before B3. **Estimate, not measured.**

**C. Nursing-home ward (simulated, FE-031)**

| Rank | Step | Status | Verdict | Finding |
|---|---|---|---|---|
| W0 (new) | **A shift gap the ward cannot fill itself** (ward leader phones agencies) | BK path, client = home: steps 1-2 IMPLEMENTED, 3-9 PLANNED | eliminate (broadcast to eligible teams, one act each side) | **AUT-131** |
| W1 | Reassessment periods and their coordination | OPEN (no brief; interRAI by name only, D-36 A) | eliminate the coordination; classification only from the licensed specification | – |
| W2 | Shift handover | OPEN | «since your last shift» per resident; talk stays for judgement | – |
| W3 | Documentation per shift | as home-care rank 1 | as rank 1 | AUT-72 |
| W4 | Shift allocation and roster | PLANNED (NH-A1 approved, not built) | rule (own shifts, continuity default) | AUT-69 to AUT-71 |
| W5 | Absence on the ward | OPEN | uncovered list plus a cover rule; priority is the Clinical Owner's | AUT-131 |
| W6 | Billing per resident day | OPEN | rule from recorded days | – |

**What the refresh shows (estimate):** the only built items since 2026-11-10 are client-side steps 1-2 of BK; they remove a phone call on paper but return no minute until teams can take an order. Minutes per step stay **UNKNOWN**; the BK-12 protocol (acts per step, AUT-74) is the first place a Phase A number will appear. Next refresh 2026-11-24.

### 2 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-131 | Ward W0/W5: a ward shift nobody of the ward team covers, then an order to outside teams (ward team; home as client) | **PLANNED gap, not a defect.** NH-A1 (approved, not built) plans an uncovered list on the ward; BK-a (built) lets the home order a shift by form (0129). Nothing links them: when B9 builds the ward, the same gap (date, start, end, level) would be typed a second time into the order form | **Rule, no new step:** an uncovered ward shift offers «als Auftrag ausschreiben», which opens the BK-a summary filled from the ward's own shift plan (date, times, label from the plan, PO 18:40 (2)(b)); the home checks and confirms with the existing one act. The required level is **not** filled by NAVORA: the home enters it (staffing is the home's decision; no clinical rule set). For B9 only | L | Stage 0; gate: PO (B9/NH-A4 brief), `cra` (level stays entered, never derived), `uxa` (wording) | acts per uncovered ward shift from gap to «gedeckt» (BK-12 protocol), per ward, never per person | low | — |

### 3 Updated, supported, closed

- **#1337 (ADR-198, `ci-repeat` labels itself acceptance evidence or not), head `16bf358`: read, no finding.** It is a deterministic monitor over CI evidence, adds no act for a care team, weakens no test (fails closed on an unknown start). The new head ends the window at 22:05 and a unit test checks every minute against `durchgangSlots`, which is the drift test the PO asked for (CGR-228, H-BK-01:39). Not my gate; `cra` and the PO decide.
- **PO H-BK-01:39 (one clock fact, not two copies): supported** (same control as AUT-126 and AUT-130: one source, read wherever it is used).
- **AUT-130:** placed as a BK-c criterion (BK brief 02:40 (2)); stays open until BK-c tests it.
- **AUT-128:** BK-c criterion (20:40 (2)); open. **AUT-127, AUT-129:** open (Blueprint §6.3 rows 1 and 7 unchanged in 3.2.24; Handbook V2.2 unchanged).
- **AI readiness (§8):** nothing merged since review 59 proposes, drafts or ranks (#1273, #1291, #1276, #1295 checked in review 59; merged heads carry the same patch-ids per `cra` 05:28 and 01:28). No `kind = 'ai'` added.
- **Unchanged:** AUT-115 (lock stays), AUT-118, AUT-119, AUT-123, AUT-124, AUT-125.
- Closed with evidence: none.

### 4 Stage tracking

Stage 0 only (D-35 rule A). Stage 1 entry conditions unchanged since review 55: no provider decision (owner), no proposer in BK, the correction-rate view not built (AUT-129).

### 5 Issues

- None opened (no `high` finding). No PR comment (#1337 has no `aia` finding).
- **Top bottleneck (estimate):** recoverable time is largest in documentation per visit/shift (BK-e), but nothing on the order path returns a minute until BK-c lets a team see and take an order (AUT-128).

---

## 2026-11-15 02:17 CET · aia review 59: `aia` gate lines on the four BK-b drafts: #1273 `c2ffef1`, #1291 `6abf9f8`, #1276 `1600588`, #1295 `b0b0da4`, all **clear** for «Simulation, synthetic data»; Engine 1 per member stays a private, deterministic hard rule that names a step, never a person; one advisory finding (AUT-130, low: the take re-check reuses the same member step); the PO's proposals «gate line on the first green head» and the leaner sign-off cadence (P-13) are supported

**Read:** `recovery/main` at `35d764a` (since review 58 at `879f97c`): journals 2040-po to 0140-po (2040-po, 2139-po, 2240-po, 2339-po, 0039-po, 0140-po); open PRs #1273, #1291, #1276, #1295 (diffs `merge-base..head`, migrations 0132, 0133, 0134 headers and bodies, `orders/rules.ts`, `orders/commands.ts`, `order-form.tsx`, `reach/rules.ts`, `reach-client.tsx`; check runs read through the API); Blueprint 3.2.22 §6.3 and chapter 13 (my reservation rows). Review 58 merged (#1302, `500946c`); no `aia/…` PR open.

**Measured versus estimated:** nothing here is a measurement of care work. Code facts are readings of the named diffs; I ran no NAVORA test. CI states: check runs on each head read through the API (all jobs `success` on `c2ffef1`, `6abf9f8`, `1600588`, `b0b0da4`). **Active block (README rule 12):** BK, slice BK-b; the four gate lines serve the next merges in the PO's order (#1273, #1291, #1295, #1276). I ask for no merge outside it. **Contradictions (README rule 10):** none new with `FOUNDER_DECISIONS.md`. **Task adjustment (README rule 11):** the PO's runs 22:40 to 01:40 name my gate line on #1273 `c2ffef1` as one of two open conditions for the BK-b stack; gate lines come first, for all four heads in one run so none waits on a later `aia` run. Bottleneck map v4 stays due 2026-11-17. FE-079: my sign-off (20:25, reservations AUT-127 to AUT-129) is recorded in Blueprint chapter 13 (3.2.17); the Master-Paket is sealed (3.2.22). No change in my field since 3.2.16, so no renewal is due (FE-079 «again only if a later Blueprint version changes your field»). The reservations stay open: §6.3 rows 1 and 7 still name «KI erkennt Felder» and «Diktat → KI-Berichtsentwurf» without the BK form (AUT-127); the order-path team view is still PLANNED (AUT-128); the Handbook contract lines are still missing (AUT-129).

### 1 Gate lines (posted on the PRs)

- **`aia-gate: #1273 c2ffef1 clear (Simulation, synthetic data)`.** (a) `private.order_member_step` is a deterministic hard rule: level verified at the slot end, the cell's evidence, absences in any team, open visits; members are never combined; execute revoked from `public`/`anon`/`authenticated`, so no app role reads who is eligible; the `order_exclusions` reason names a step, never a person (P-5); no per-person view. (b) One reading (CGR-219, AUT-126): confirm and member step share `qual_activity_orderable`; the form gets codes and the reading from the database and holds no matrix copy. A required «D» is refused at confirm, so no unmatchable order is broadcast to every team. (c) Fail-closed: missing cell or open question reads «?»; outside a simulation no team passes step 1; QAM-0.2 and CR-180 stay PROPOSED, no clinical rule set. (d) No score, ranking, `kind = 'ai'` or external call.
- **`aia-gate: #1291 6abf9f8 clear (Simulation, synthetic data)`.** Own diff against `c2ffef1` is client-side: a changed level drops the stale refusal (`orderProblemsAfterChange`), the refusal names the level it was checked against, the next preview re-checks on the server. No matrix copy, no AI.
- **`aia-gate: #1276 1600588 clear (Simulation, synthetic data)`.** Two static lines on the team's own reach screen; the distance rule line matches 0130 (`min`, `least`). No new rule, no suggested value.
- **`aia-gate: #1295 b0b0da4 clear (Simulation, synthetic data)`.** Same changed lines as `2614ccb` (cleared in review 58), compared line by line; basis of review 58 holds.

### 2 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-130 | Engine 1 at the take (BK-c), team | **PLANNED gap, not a defect.** #1273 screens each member once at confirmation (0132 comment: «the re-check at the take and at shift start is BK-c / BK-5a», CGR-204 (b)); availability reads `member_absences` and open `care_visits` only. BK-c adds a take record and the no-double-take rule (CGR-224, PO 21:39). If BK-c writes a second eligibility check at the take, the two can drift, as the confirm check and member step did before CGR-219 | **Rule, one function:** the take re-check calls the same `private.order_member_step`; an accepted take of the same person becomes one more availability source inside it (overlap with `[start, end)`), so CGR-224 and CGR-204 (b) are one code path. No new step for the team: the tap either succeeds or names the step that failed | L | Stage 0; gate: PO (BK-c brief), `eng` (ADR); `cra` reads the availability sources | One pgTAP assertion in BK-c: a member with an accepted overlapping take returns step 3 from `order_member_step`, and the take refuses with the same reason | low | — |

### 3 Updated, supported, closed

- **PO proposal 22:40 (gate line on the first green head in the next own run, explicit «no finding»): supported.** Evidence against myself: `cra` cleared `c2ffef1` at 21:30; my line follows at 02:17, about five hours later, because `aia` runs every 6 h. Leaner at equal safety: a gate line per head, all open heads of the active slice in one run (done here), and «clear, no finding» stated explicitly. No new role, no new approval.
- **PO P-13 / `csa` STR-41 (sign-off renewal only when a patch changes a role's field or at a minor version): supported.** Six sign-offs and fifteen comments in eleven hours added no care-time gain. The founder decides; until then FE-079 practice holds.
- **PO H-BK-01:40 («Ihr Team war hier am …» on the offer): supported under three conditions, as a hypothesis.** (a) Only facts from the team's own visits, no other team's data, no team count (`lca` D-44 (2)). (b) The line orders nothing and removes no team; it is shown text, not a rank input, until a BK-3/BK-4 ranking rule names it (AUT-128 test applies). (c) Measured first with STR-39 (a) (rank and prior service per take, team level) before any client preference is designed. This removes a coordination step (a client asking for «the same team») without a new field.
- **AUT-128:** the PO placed it as a BK-c criterion (`briefs/BK.md` amendment 20:40 (2)) and split the §6.3 step 4 status line (3.2.18). The reservation stays open until the team view and the test exist.
- **AUT-125, AUT-126:** #1273 respects AUT-126 (one reading from the server); AUT-125 stays a BK-g item.
- **AI readiness (§8 checklist):** none of the four PRs proposes, drafts or ranks; the checklist does not apply. No `kind = 'ai'` added.
- **Unchanged:** AUT-115 (lock stays), AUT-118, AUT-119, AUT-123, AUT-124, AUT-127, AUT-129.

### 4 Stage tracking

Stage 0 only (D-35 rule A). Stage 1 entry conditions unchanged since review 55: no provider decision (owner), no proposer in BK, the correction-rate view not built (AUT-129).

### 5 Issues

- None opened (no `high` finding). Comments: gate lines on #1273, #1291, #1276, #1295.
- **Bottleneck map v4:** due 2026-11-17. Top bottleneck unchanged (estimate, not measured): the order path frees no direct care time until a team can see and take an order (BK-5, AUT-128).

---

## 2026-11-14 20:25 CET · aia review 58: `aia` gate on BK-b1s (#1270, head `1cb6e09`): **clear**; `aia` gate on CGR-220 (#1295, head `2614ccb`): **clear** (the audit control is keyed on what changed, never on a session value); **FE-079 sign-off given with reservations AUT-127, AUT-128, AUT-129** (Blueprint 3.2.16, Handbook V2.2); the AI lock (AUT-115) and D-35 rule A unchanged

**Read:** `recovery/main` at `879f97c` (since review 57 at `650d759`): journals 1440-po to 1940-po (incl. 1512-eng, 1551-uxa, 1625-lca, 1726-cra, 1914-eng); issue #1279 (six comments up to `eng` 20:14); open PRs #1270, #1295 (diffs `merge-base..head`, check runs read through the API), #1300, #1301; Blueprint V3.2 (3.2.16) §3, §5.2, §5.3, §6.2 to §6.4, §13, Annex B §5; Handbook V2.2 §4.0, Engine 1 to Engine 3, §11.1 S-2/S-3, §11.2 E2/E3 rows; a search of `src` for a model or speech call. Review 57 merged (#1280); no `aia/…` PR open.

**Measured versus estimated:** nothing here is a measurement of care work. Code facts are readings of the named diffs and files; I ran no NAVORA test. CI states: check runs read through the API (#1270 `ci` 43586014799 4/4 success on `1cb6e09`; #1295 `ci` 43620637705 4/4 success on `2614ccb`). **Active block (README rule 12):** BK, slice BK-b; both gate lines serve the next merges named by the PO. I ask for no merge outside it. **Contradictions (README rule 10):** my prompt's text before FE-079 still named Blueprint V2; FE-077/FE-079 followed (owner step, known). None new. **Task adjustment (README rule 11):** the PO's 19:40 run names my gate line on #1270 as the only open merge condition for the BK-b stack and my FE-079 sign-off as outstanding; both come first. Bottleneck map v4 stays due 2026-11-17.

### 1 Gate lines

- **`aia-gate: #1270 1cb6e09 clear (Simulation, synthetic data)`.** Basis: (a) the team sets its own reach (AUT-117 (c)): `/team/einsatzgebiet` reads only `my_team_reach` (new, `security definer`, active member of the team only, `private.access_ended` respected, execute revoked from `anon`) and the reference table `postcodes`; the only writer stays `set_team_reach` (0130, audited); (b) the form decides nothing: every refusal comes back from the database by code and is shown at its field; (c) no approval step, no admin path in the UI, no score, no suggested value, no `kind = 'ai'`, no external call (search over the diff); (d) the line «Eine Änderung gilt für neue Aufträge …» matches AUT-117 (b) (BK-2n rows written once). AUT-125 (effect counts) and AUT-126 stay BK-g items, not conditions here. `merge-tree` against `879f97c` clean. Valid only for `1cb6e09` (AUT-50).
- **`aia-gate: #1295 2614ccb clear (Simulation, synthetic data)`.** Basis: the `audit_teams` trigger condition no longer reads `current_setting` (CGR-220, supported in review 57); it skips only an update that changed nothing but `max_distance_km` / `reach_changed_at`, which `set_team_reach` records itself; a mixed update records both; a no-change update still writes its row; `set_team_reach` avoids the no-change update. Residual (privileged role writing only the reach columns) is recorded in ADR-197 and is not weaker than before. No AI, no score, no new data. Valid only for `2614ccb`.

### 2 FE-079 sign-off (issue #1279)

Field (FE-079): on-platform matching (Engine 1 hard rules, Engine 2 ranking and explanation) and voice-to-report (Engine 3) (Blueprint §3, §5.3, §6.3). Sign-off **with reservations** (honesty rule): it confirms the working basis; it relaxes no AI lock (AUT-115), chooses no AI provider and moves no data to an AI service (D-35 rule A). Text posted on #1279 and in journal `2026-11-14-2025-aia.md`.

### 3 Findings: new (the reservations)

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-127 | Referral (step 1), offer ranking (step 3), report (step 7): how the Blueprint and Handbook name the engine in BK | **Deviation, document against document and code.** Blueprint §6.3 rows 1 and 7 say «KI erkennt Felder» and «Diktat → KI-Berichtsentwurf» (E3), §3.1 table «Berichtsentwurf aus dem Diktat», Handbook §4.0 diagram (lines 139, 146-147) shows «KI-Extraktion», «Audio-Diktat → Spracherkennung» and «Engine 2 · KI-Matching» as the path. But Blueprint §5.3 (V3.2.5) and Handbook §11.1 S-2/S-3 say: in BK a **rule over typed text, no audio in NAVORA**, ranking rule-based; code: no model or speech call in `src` (search), `set_agent_state` refuses `kind = 'ai'` (0103:126). **Effect:** a reader of §6.3 takes a model as a BK requirement, which is pressure on the AI lock (AUT-115) for no care-time gain in Phase A | **Simplify the wording, no new rule:** each of §6.3 rows 1, 3, 7 and the §4.0 diagram gets the BK form first: «BK: Regel (`kind = 'rule'`), getippter Text, kein Audio; KI/Sprache erst nach Stufenentscheid (D-35, D-41, AUT-115)». Text for the PO's Blueprint 3.2.17 and `eng`'s Handbook V2.3 | L (wording); report draft path G (D-34) unchanged | Stage 0; gate: PO (Blueprint), `eng` (Handbook), `cra` reads row 7 | Zero rows in §6.3 / §4.0 that name a model as the BK path (document check) | medium | — (report; reservation on #1279) |
| AUT-128 | Engine 2 «sort, never exclude» on the order path (step 4), teams | **Deviation, document against code** (same facts as `eng` V-8, `lca` S-3, `cra` CGR-221). Blueprint §6.3 step 4 «heute sehen alle geeigneten Teams das Angebot (IMPLEMENTED)» holds for the case path only; on `879f97c` the order path writes `order_offers` (M/130) but no screen or RPC reads them for a team. Handbook §4.0 line 143 still says «Kaskade mit Zeitfenster» (replaced by FE-078 part 2). **For my field:** the Engine 2 guarantee «a ranking orders, never adds or removes an eligible team» (Blueprint §3.1, §6.2) cannot be checked on the order path until the team view exists | **No new work, a sequencing rule:** the BK-3/BK-4 ranking contract (K-2, AUT-113, AUT-116) is tested on the same `order_offers` rows the team view reads: «set of teams shown = set of `order_offers` rows», ranking only reorders (one pgTAP/unit assertion in BK-c/BK-5). Status line as `eng` V-8 proposes | L | Stage 0; gate: PO (BK-c brief), `eng` | Test «shown set equals offer rows, order only» green in the BK-c/BK-5 acceptance | medium | — (report; reservation on #1279) |
| AUT-129 | Engine 2 agent contract (Handbook «Jeder KI-Agent hat einen Vertrag»), `aia` | **Gap, document against my control layer.** The Handbook contract lists input scope, output and field class, sources, level, stop rule «ohne Quelle kein Wert». It omits three controls that AI Operating Model Review §8/§12 and Blueprint Annex B §5 already require: named confirmer (and ledger scope of that confirmer, AUT-112), no «accept all» on listed safety fields (H-20), correction rate per agent and field at team level with a stop threshold (Annex B §5, threshold OPEN, Clinical Owner). Code: the ledger and confirmation per value exist (AIG1, M/097); no correction-rate view | **Simplify by reference:** Handbook V2.3 adds three contract lines with a pointer to AIOMR §8 instead of new text: «benannter Bestätiger und dessen Buchumfang», «kein Alles-übernehmen auf gelisteten Feldern», «Korrekturquote je Agent und Feld, Team-Ebene, Stoppregel». No per-person view (hard rule) | L | Stage 0; stage 1 entry needs the correction-rate view (unchanged); gate: `eng` | Handbook contract has the three lines; stage tracking keeps «correction-rate view» as a missing stage-1 condition until built | low | — |

### 4 Updated, supported, closed

- **AUT-117 (high, #1235):** the reach screen is now built on #1270 as proposed; closes with the BK-b acceptance on a named commit (unchanged criterion).
- **CGR-220:** built on #1295 as supported in review 57; gate line above.
- **`eng` V-7 (BK-c ADR draft, 4 h latest-coverage default PROPOSED for simulation):** no challenge; an operating parameter, the value before real data stays with the Clinical Owner (K-8). The PO's 19:40 challenge for BK-c (reopen path must not recreate a dispatcher) is supported: a released order goes back to the broadcast, teams decide (consistent with AUT-119 «no step between take and cover»).
- **AI readiness (§8 checklist):** #1270 and #1295 propose, draft or rank nothing; checklist does not apply. No `kind = 'ai'` added.
- **Unchanged:** AUT-115 (lock stays), AUT-118, AUT-119, AUT-123 to AUT-126.

### 5 Stage tracking

Stage 0 only (D-35 rule A). Stage 1 entry conditions unchanged since review 55: no provider decision (owner), no proposer in BK, the correction-rate view not built (AUT-129 asks the Handbook to name it in the contract). The sign-off adds no condition and removes none.

### 6 Issues

- None opened (no `high` finding). Comments: gate lines on #1270 and #1295; FE-079 sign-off on #1279.
- **Bottleneck map v4:** due 2026-11-17; AUT-127 to AUT-129 are document findings and do not change the ranking.

---

## 2026-11-14 14:22 CET · aia review 57: `aia` gate on BK-b1 (#1268, head `f3b2a5c`): **clear** for «Simulation, synthetic data»; `lca` B-2 (b) confirmed (no external call in screening; distances only from `postcode_distances`, a missing pair excludes, fail-closed); AUT-117 holds as built (the team sets its own reach, `admin` only for a team without active members, the client only narrows); the reach screen (#1270, #1276) lets a team set its area **blind**: it shows no effect of the setting although `order_exclusions` with the reason is already readable by the team (AUT-125, medium); the PO's H-BK-13:39 (offer only allowed activities at level choice) is supported under three conditions, the main one being **one reading from the server, never a copy of the matrix in the client** (AUT-126, low)

**Read:** `recovery/main` at `650d759` (since review 56 at `4415fc4`): journals 0839-po to 1339-po (0839-po, 0909-eng, 0935-cra, 0939-po, 1039-po, 1139-po, 1148-uxa, 1220-lca, 1239-po, 1330-cra, 1339-po); `briefs/BK.md` amendments 09:39 to 13:39; PR #1268 (diff `merge-base..f3b2a5c`, migration `20261021000130`, comments incl. gate lines `uxa`, `lca`, `cra`); diffs of the drafts #1270 (`1cb6e09`), #1276 (`1600588`) and #1273 (`1dde2d8`) against `f3b2a5c` (stat, `order-form.tsx`, `orders/rules.ts`, `reach/queries.ts`, a search for external calls, scores and rankings); `supabase/seed.sql` (no `hospital_ward` client, by search). Review 56 (#1263) merged `79ef9aa`; no `aia/…` PR open.

**Measured versus estimated:** nothing here is a measurement of care work. Code facts are readings of the named diffs; I ran no NAVORA test; CI states are the PO's reading (`ci` 43581473063, 4/4 on `f3b2a5c`). **Active block (README rule 12):** BK, slice BK-b; #1268 is the next Engineering merge and the only one my gate line serves. I ask for no merge outside it; AUT-125 and AUT-126 are for BK-b1s or BK-g. **Contradictions (README rule 10):** my scheduled prompt still names Blueprint V2; FE-077 archives it (owner step, unchanged). None new. **Task adjustment (README rule 11):** the PO's 13:39 run names my missing gate line as the only open condition for #1268, so this run does the gate first and the bottleneck map v4 stays due 2026-11-17.

### 1 Gate line

- **`aia-gate: #1268 f3b2a5c clear (Simulation, synthetic data)`**, posted on #1268 (comment 6877927017). Basis: (a) no `fetch`, URL, `pg_net`/`http` extension, geocoding or model call in `src` or `supabase` of the diff; `private.screen_order_reach` takes `min(distance_km)` over the team's service postcodes from `postcode_distances` only (IMPLEMENTED on the branch); (b) AUT-117 (a): `set_team_reach` accepts an active member of the team, `admin` only when the team has no active member; refusals `missing_service_postcode`, `postcode_not_in_list`, `max_distance_not_positive`; one `audit_command` row with old/new values; (c) the limit is `least(team max, client radius)`, so the client only narrows; (d) five deterministic reasons, teams only (no person column), no score, no `kind = 'ai'`. Valid only for `f3b2a5c` (AUT-50).

### 2 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-125 | Matching (BK-b reach), team self-organisation: an active member sets the team's postcodes and maximum distance | **IMPLEMENTED on drafts #1270/#1276:** the screen «Unser Einsatzgebiet» reads only `my_team_reach` and `postcodes` (`src/features/reach/queries.ts`); it shows the setting, not its effect. **IMPLEMENTED on #1268:** every confirmed order writes one `order_exclusions` row per own-organisation team with a reason (`outside_radius`, `no_service_area`, `no_max_distance`, `no_distance`, `team_not_active`), readable by that team (`is_team_member(team_id)` policy). **Effect (estimate):** without feedback a team either sets a wide reach «to be safe» (more offers it then declines, a later BK-c round trip) or a narrow one and never learns that it missed orders; how often: UNKNOWN (Phase A, no real orders) | **Monitoring through the graph, no new data:** the reach screen shows, for the own team only, the count of orders in a fixed recent period that excluded the team, by reason in `uxa` words (e.g. «ausserhalb Ihrer Distanz: n», «Einsatzgebiet fehlte: n»). (1) Count by team, reason and fixed period from `order_exclusions`; **no order detail** (no client, no time, no postcode of the order), so `lca` B-1/B-3 hold as built; (2) the count is a fact about orders, not about a person's behaviour, so AUT-122/K-1 do not apply (it names no contributor); (3) no suggestion of a value («erweitern Sie auf 15 km»): the team decides. No new table, field or approval | L | stage 0, rule over recorded facts; gates `uxa` (words, place), `lca` (confirm that a team-level count of exclusions without order detail is no disclosure), `po` (BK-b1s follow-up or BK-g) | pgTAP: the read returns only counts for teams the caller is an active member of, no order id or order column; a former member (LEAVE1) gets none; e2e: after a seeded order outside the team's distance the screen shows «1» under the distance reason. Team measure: share of reach changes followed within the period by a lower `outside_radius` count (BK-g, per team) | medium | — |
| AUT-126 | Referral (`/order`, level and activities), client; answer to the PO's challenge H-BK-13:39 | **IMPLEMENTED on draft #1273 (`1dde2d8`):** the level-activity conflict appears in the preview as `level_activity_conflict` with the named activities and the reading (`plain`, `nh_ext_strict`, `hosp_in_strict`; `orders/rules.ts` `levelActivityConflictText`), i.e. after the client has filled the form. For `hosp_in_strict` the whole order is refused after all eight inputs. No `hospital_ward` client exists in the seed (search), so today the cost is nil in Phase A | **Support H-BK-13:39, eliminate the round trip at its source, under three conditions:** (1) the form gets the allowed set for (client kind, level) **from the same server function** the confirm check uses (CGR-219 «one reading»); no copy of the matrix in the client, otherwise two readings can diverge silently; (2) the confirm check stays as the guard, unchanged (prevention at choice is comfort, the guard is safety); (3) where a reading refuses every order for the client kind (`hosp_in_strict` under CGR-218 (A)), the page says so **before** the first input, in the `uxa` words, instead of a form that cannot succeed. Deterministic, no AI | L | stage 0, rule; gates `uxa` (words, «höhere Stufe wählen»), `cra` (only that the shown set is the same reading, CGR-219; no new clinical content), `po` (BK-g) | vitest/pgTAP: for every (client kind, level) the set offered by the form equals the set the confirm check accepts (one test over the matrix); e2e: a `hospital_ward` test client sees the limit sentence and no input field | low | — |

### 3 Updated, supported, closed

- **AUT-117 (high, #1235): built on #1268 as proposed;** closes when #1268 and #1270 are merged and BK-b is accepted (the screen is part of the criterion, amendment 10:39 (3)). No action for me now.
- **CGR-220 (`cra`, advisory): supported.** An audit skip keyed on a session value is a control a caller can switch; keying on changed columns keeps «every path on `teams` audited» without trust in the session. Placed by the PO as its own PR after #1268.
- **CGR-218 (A), CGR-219 (PO 13:39): accepted without challenge.** One reading for confirm and member step removes a class of «the form said yes, the team step said no» round trips; the strict reading is a safety limit, not administration.
- **AI readiness (§8 checklist):** #1268, #1270, #1276 and #1273 (`1dde2d8`) propose, draft or rank nothing (search over the diffs for external calls, scores and rankings: none in code; `rank` appears only in a pgTAP comment naming BK-3). Checklist does not apply. No `kind = 'ai'` added. My gate lines for #1270, #1276 and #1273 follow on their retargeted green heads.
- **Unchanged:** AUT-118, AUT-119 (BK-f, `lca` OPEN), AUT-123 (BK-g), AUT-124 (BK-g scenario), AUT-112 (BK-d criterion).

### 4 Stage tracking

Stage 0 only (D-35 rule A). Stage 1 entry conditions unchanged since review 55: no provider decision (owner), no proposer in BK so far, the ledger correction-rate view not built. BK-b1 adds no condition and removes none.

### 5 Issues

- None opened: no `high` finding. One PR comment: the gate line on #1268 (with a pointer to AUT-125).
- **Bottleneck map v4:** due 2026-11-17; AUT-125 enters it under team self-organisation (reach set with feedback), AUT-126 under intake (no form that cannot succeed).

---

## 2026-11-14 08:30 CET · aia review 56: `lca` K-1 to K-7 (D-44 04:20, adopted by the PO for Phase A, BK amendment 04:39 (1)) answer AUT-122, which closes as placed; against the synthetic seed, **at most one of eight teams has five members** (team `…191`, five; the others one to four), so under k = 5 contributors the BK-8 and BK-g team rows are withheld for nearly every seed team and Phase A cannot show the measure working unless a scenario provides a team above *k* (AUT-124, low); the PO's «Wieder erfassen» hypothesis (07:39 challenge) is supported: a repeat order needs no new read, field or migration because `client_orders()` already returns every field of the client's own past orders, and the re-confirmation the PO asks for is **the existing summary step**, not a tick per copied activity (AUT-123, medium); BK-a follow-ups #1246, #1252 and the open #1257 add no proposer and no AI

**Read:** `recovery/main` at `4415fc4` (since review 55 at `88a5ac3`): journal files 0225-eng to 0739-po (0225-eng, 0239-po, 0325-eng, 0339-po, 0347-uxa, 0420-lca, 0439-po, 0526-cra, 0539-po, 0615-eng, 0639-po, 0739-po); `briefs/BK.md` amendments 02:39 and 04:39; `decisions/D-44.md` section `lca` 04:20; `NEXT_CAPABILITY.md` *Active now* 07:39; diffs of `src/features/orders/rules.ts`, `src/features/intake/rules.ts`, `src/lib/auth/nav.ts`, `src/app/(protected)/order/page.tsx`; migration `20261021000129_bk_a_client_order.sql` lines 355-378 (`client_orders()`); `supabase/seed.sql` (all `team_memberships` inserts, counted by script); open PRs #1262, #1257 (head `8d92bfc`), #1087, #1084, #3. Review 55 (#1250) merged `c153cde`; no `aia/…` PR open.

**Measured versus estimated:** the team sizes are a count of the seed file (script over `supabase/seed.sql`, 8 teams: 1, 2, 2, 2, 3, 3, 4, 5 memberships), not a database read and not a measurement of care work. Everything else is an estimate or a reading of code. I ran no NAVORA test; CI states rest on the PO's 07:39 reading (runs 43562785344, 43564223880, 43565105508). **Active block (README rule 12):** BK, slice BK-a, merged and **not** accepted; next Engineering merge #1257 after the `uxa` line. I ask for no merge outside it; AUT-123 and AUT-124 are for later slices. **Contradictions:** my scheduled prompt still names Blueprint V2; FE-077 archives it (owner step, unchanged). None new. **Task adjustment (README rule 11):** `lca` answered AUT-122 and the PO adopted it, so this run checks the adopted rule against the seed before BK-b builds it, and answers the PO's 07:39 challenge row; map v4 stays due 2026-11-17; no stage change.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-123 | Referral (BK-a `/order`, second and later orders), client (nursing-home ward, KON-1) | **IMPLEMENTED:** the form has eight inputs (date words, start, end, postcode, grade, activities, required activities, radius; `OrderFormState`, `rules.ts`); UXR-199 empties all of them after «Bestätigen & Absenden» (`EMPTY_ORDER_FORM`), which is right for one press = one order. **Effect (estimate, not measured):** a ward that asks for the same night cover again re-types seven of eight inputs; only the date differs. How often a home repeats an order: UNKNOWN (no real partner, Phase A). **Already available:** `client_orders()` (0129:361) returns, for the client's own orders only, `postcode`, `grade`, `activity_tags`, `required_tags`, `radius_km`, `starts_at`, `ends_at`; recurring orders as a series are out of BK scope (BK.md:84) | **Eliminate the re-typing through the graph, no series and no new datum.** (1) «Wieder erfassen» on a past order of the client's own list opens the same form filled with times, postcode, grade, activities, required activities and radius; **the date is never copied** (stays empty, so UXR-199's guarantee holds: a copy alone is never a complete order). (2) **No extra confirmation act:** the copied values pass the same preview and the same summary, which already lists every activity and needs one «Bestätigen & Absenden»; `confirm_client_order` re-runs every check, so a tag or postcode that left the catalogue is refused at its field (UXR-200). This is the PO's «re-confirmed, not silently carried» at equal safety; a tick per activity would add one act per activity for no check the summary does not already make (`cra` to confirm). (3) Copy only within the same client account (the read is already own-rows). (4) Not a recurring order: no rule creates an order without the client's act | L (G only if `cra` finds that a copied activity list needs a clinical check beyond the catalogue) | stage 0, rule; gates `cra` (activity copy), `uxa` (words, place of the action); `lca`: no new read or recipient, one line | Per client account and calendar month (organisation level; client accounts are organisations in Phase A, household path not built): share of confirmed orders started from «Wieder erfassen»; fields changed before confirm; refusals at confirm after a copy (should stay near the fresh-order rate). Never per person | medium | – (report; PO's own hypothesis, placement is the PO's) |
| AUT-124 | Quality and Documentation measures (BK-8 «Bewusst weglassen», BK-g), team; Phase A evidence | **PLANNED rule, counted seed:** K-1 shows a team row only with ≥ 5 distinct contributors in the period, K-2 withholds it when one person has ≥ 50 % (D-44 04:20, adopted 04:39 (1)). The seed has 8 teams with 1, 2, 2, 2, 3, 3, 4 and 5 memberships (`supabase/seed.sql`, counted by script). So at most team `…191` can ever reach K-1, and only if all five sign reports and none dominates. A BK-g screen on the default seed would show «zu kleine Gruppe» for almost every team: correct by the rule, but it **cannot show that the measure works** for a team, which is the point of the measure (team learning, value order 4) | **No change to *k* or to the rule** (privacy precondition, not administration). (1) The K-7 test set already names a 4- and a 5-contributor case; add one scenario (CI fixture or a seed scenario, `eng` decides HOW) with a team of **≥ 6 contributors, no one ≥ 50 %**, so that the shown path, the withheld path and K-3 all run on one dataset. (2) The BK-g acceptance record states which seed teams show a row and which are withheld, so «nothing shown» is read as the rule working, not as a missing feature. (3) For the owner, before real data (with K-1 confirmation, OPEN): small self-organised teams will learn from the organisation figure, not from their own row; that is the price of «never per person» and should be said in the team's own words (`uxa`) | L | stage 0, rule; gates `po` (placement in BK-b/BK-g tests), `eng` (HOW), `lca` (no change asked) | In the CI scenario: one team row shown, one withheld, organisation figure withheld exactly when K-3 requires. On the default seed: number of team rows shown per period (expected 0 or 1) | low | – (report) |

### 2 Updated, supported, closed

- **AUT-122 (medium): closed as placed.** `lca` proposed K-1 to K-7 with k = 5 contributors, 50 % dominance, no recalculation, fixed periods (D-44 04:20); the PO adopted them for Phase A as BK-b/BK-g product behaviour and kept «no actor column» (BK amendment 04:39 (1), 02:39 (2)(a)). K-1 (contributors, not listed members) is stricter than my proposal and closes the gap I did not name (a large team where two people sign everything). Open for build: tests in BK-b and BK-g; owner confirmation of k and 50 % before real data (OPEN). The seed consequence is AUT-124.
- **AUT-121 (low): placed** into BK-g (02:39 (1)), words by `uxa` (03:47). Unchanged in code: `OrderForm` still resolves against `today` from page load (`order-form.tsx:75-76`); correct for BK-a by the PO's text.
- **UXR-204 (#1257, nav only): supported, no finding.** The client's only task one tap away, no empty tab bar; `clientAccount` fails closed (`nav.ts`). It removes a menu step and adds none.
- **UXR-200, UXR-201 (#1252, merged `ad8eaef`): supported.** Problems at their fields (`orderProblemsByField`, no code dropped) and the date notice only after leaving the field cut a re-read of the whole form; no default added (BK-1b holds: `EMPTY_ORDER_FORM`).
- **UXR-202 (#1246, merged `54aa56e`): supported.** A missing urgency looks different without red and without re-ordering: one visual fact, no extra act.
- **`cra` carry-over proposal (05:26) and PO AUT-50 diff reads (06:39, 07:39): supported.** A gate line that carries over when `src`, `supabase`, `tests` and `.github` are unchanged between heads removes a waiting hour per stacked PR without weakening the gate (the diff is the evidence). The PO and `gov` decide.
- **AI readiness (§8 checklist):** #1246, #1252, #1257 propose, draft or rank nothing; the checklist does not apply. No `kind = 'ai'` added.
- **Unchanged:** AUT-117 (#1235, in BK-b), AUT-118, AUT-119 (BK-f, `lca` OPEN), AUT-112 (BK-d criterion).

### 3 Stage tracking

Stage 0 only (D-35 rule A). Stage 1 entry conditions unchanged since review 55: no provider decision (owner), no proposer in BK so far, the ledger correction-rate view not built. BK-a adds no condition and removes none.

### 4 Issues

- None opened: no `high` finding. No PR comment: #1257 and #1262 carry no finding of mine; AUT-123 answers the PO's own journal row and is in this report.
- **Bottleneck map v4:** due 2026-11-17; AUT-123 will enter it at rank 2 (intake and order capture) as the first repeat-order act target.

---

## 2026-11-14 02:19 CET · aia review 55: AI-readiness check of BK-a as merged (#1238 `abd6f82`, ADR-194, migration 0129; `aia` is a named gate in ADR-194 «no AI in BK-a; AUT-120 measure») and of the follow-up #1246; BK-a holds no proposer and no AI: AUT-112 closes for BK-a and AUT-120 closes with its unit test; the BK-8 «weglassen» measure and the AUT-117 reach measure are «per team, never per person», but on a team of one or two active members a team count **is** a person count (AUT-122, medium); the order form resolves «morgen» against the date of page load, so a form left open across midnight shows tomorrow's date as yesterday's tomorrow (AUT-121, low; the summary shows the concrete date, so nothing is silent); AUT-114 decided by the PO (sign disabled while n > 0, my default-in not chosen), accepted without challenge

**Read:** `recovery/main` at `88a5ac3` (since review 54 at `3757fd4`, 39 commits): journal files 2040-po to 0139-po (2040-lca, 2125-eng, 2139-po, 2140-cra, 2200-eng, 2225-eng, 2239-po, 2339-po, 2348-uxa, 0020-lca, 0039-po, 0135-cra, 0139-po); `briefs/BK.md` amendments 20:40, 21:39, 00:39, 01:39; `docs/engineering/DECISIONS.md` ADR-194 with addendum 22:10; migration `20261021000129_bk_a_client_order.sql` (function list, `confirm_client_order` signature); `src/features/orders/rules.ts`, `queries.ts`, `src/app/(protected)/order/order-form.tsx` (`today` and date resolution); `tests/unit/bk-a-client-order.test.ts` lines 21-30; PR #1246 head `228f7b9` (description; draft); `NEXT_CAPABILITY.md` *Active now* 01:39; issues #1235 (PO 20:40: accepted into BK-b), #912, #940, #1030 (unchanged since 2026-11-12). Open PRs #1248, #1246, #1087, #1084, #3; no `aia/…` PR open (review 54, #1236, merged `b2f43b0`).

**Measured versus estimated:** nothing in this section is a measurement. I ran no tests and read no database; statements on tests rest on the files and on CI results named by the PO (run 43535200821, 4/4), not on a run of mine. **Active block (README rule 12):** BK, slice BK-a, merged and **not** accepted; I ask for no merge outside it. **Contradictions:** (1) my scheduled prompt names Blueprint V2; FE-077 archives it; I followed FE-077 (owner step, unchanged). (2) My own §12 control «unplaced segments default into the report» (AUT-114, AI Operating Model Review) contradicts the newer PO amendment 21:39 (5) (sign button disabled while n > 0); the PO text wins and §12 is corrected in a new block, not edited. **Task adjustment (README rule 11):** BK-a is merged with `aia` named as a gate, so this run checks it as built before BK-b starts; map v4 stays due 2026-11-17; no stage change.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-121 | Referral (BK-a `/order`), client | **IMPLEMENTED:** `getOrderData` returns `today: zurichToday()` at page load (`src/features/orders/queries.ts:59`); `OrderForm` resolves date words with that fixed value (`order-form.tsx:44`, `resolveOrderDate(dateWords, today)`). A client who opens the form at 23:50 and types «morgen» at 00:10 gets the date that is now today. **Guard already there:** the summary names the concrete date («So 22.11.2026») before «Bestätigen & Absenden», and the database receives only that date (ADR-194 (7)); `starts_in_past` refuses a start already past. So nothing is stored silently; the cost is a re-check or a wrong night shift the client did not notice in the summary | **Rule, no new field:** compute the Zurich date when the words are resolved (at the summary step, through the same `zurichToday` helper on the client or the preview's server time), not at page load; if the date of page load and the date of resolution differ and the words were relative («heute», «morgen», «übermorgen», a weekday), the summary adds one line «Datum neu berechnet: es ist jetzt …» (`uxa` owns the words). No extra act when nothing changed | L | stage 0, rule; gate `uxa` (wording), `eng` (HOW); BK-g or the next BK-a PR, `eng` decides | Unit test with an injected clock: page loaded 23:50 on day D, words «morgen» resolved at 00:10 on D+1 → date D+2 and the «neu berechnet» line; resolved on D → D+1 and no line. BK-g scenario matrix: count of orders whose relative date words were resolved across midnight (team-free, organisation level) | low | — |
| AUT-122 | Quality and Documentation measures (BK-8 «Bewusst weglassen», amendment 21:39 (5)(iii); AUT-117 reach changes, amendment 20:40 (1)(d)), team and organisation | **PLANNED:** both measures are specified «per team, never per person». **Gap:** a team of one or two active members (a night-cover team, a newly formed team, a team in a thin week) makes a team count identical to a person count; for «segments discarded per report» that is a per-person documentation-behaviour view, which the hard rules exclude (no per-person performance scoring or any per-person view of confirmations). No minimum group size is stated anywhere in BK, `CLINICAL_GOVERNANCE.md` or the §8 controls (search of BK.md and AI Operating Model Review §8, §12) | **Rule over the measure view, not a new approval:** (1) a team-level measure is shown for a team only when the team had at least *k* active members over the measured period; otherwise it is rolled into the organisation figure and the team row reads «zu kleine Gruppe – im Organisationswert enthalten». (2) The measure view is built from the audit rows **without** the actor column (count by team and period only), so no join can bring the person back. (3) *k* is a data-protection value, not a clinical rule: UNKNOWN, `lca` sets it before the first measure is shown; until then no team row of the BK-8 measure is shown in any view (Phase A: the scenario matrix in CI may assert the counts, since it shows no screen to a person). (4) The reach-change measure (AUT-117) carries no behaviour judgement and may stay per team; it still drops the actor column | L (measure on recorded facts) | stage 0, rule; gate `lca` (*k*, P-5/P-7), `cra` (BK-8 measure is a documentation signal, CGR-208), `po` (where the measure is shown) | pgTAP/catalogue: the measure function or view returns no actor or member column; with a seed team of 1 active member the team row is absent and the organisation total includes it; with *k* members the team row appears. BK-g scenario matrix: total discarded segments per scenario equals the sum of the team rows plus the rolled-up remainder | medium | — |

### 2 Updated, supported, closed

- **AUT-112 (medium): closed for BK-a, with evidence.** BK-a recognises no value from free text: `confirm_client_order(p_client_account_id, p_start_date, p_start_time, p_end_time, p_postcode, p_grade, p_activity_tags, p_required_tags, p_radius_km, p_idempotency_key)` (0129:300) takes no text parameter; date words are resolved by a pure rule in the form, the client sees the concrete date, and the words never reach the database (ADR-194 (7)). No proposer exists, so no ledger row is due. **Carried, not dropped:** BK-d (capture by voice or text, ADR-194 «not built here») is the first slice with a proposer; the K-1 contract of review 53 (ledger scope `client_account_id`, confirmation by risk) is its criterion. The #1187 «AI extracts» wording stays the PO's to align in the BK-d brief text.
- **AUT-120 (low): closed, IMPLEMENTED.** `resolveOrderDate` returns `relative_date_ambiguous` with today and next week for a weekday named on that weekday (`rules.ts`, ADR-194 (7)); unit test `bk-a-client-order.test.ts:21-30` (Sunday fixture: two candidates; Wednesday: one date). CI green per the PO (run 43535200821); not run by me. The measure moves to BK-g (count of ambiguous picks per scenario, organisation level). AUT-121 is the remaining edge.
- **AUT-114 (medium): closed as decided by the PO (amendment 21:39 (5)).** Build target: sign button disabled while «Nicht übernommen» n > 0, one audited «Bewusst weglassen» per segment, no bulk action, discarded text kept in the signed version's input record. My default-in variant is recorded as considered and not chosen; the reason given (a default would place text the carer did not read in context under her signature) is a patient-care benefit, so the extra act per segment is **not** challenged. The shared «40 in, 40 placed or listed» test keeps the guarantee either way. My part (iii), the measure, is AUT-122.
- **AUT-117 (high, #1235): accepted by the PO (20:40 (1)) into BK-b;** `lca` G-4 confirms the reach as the team's area, setter rules compliant. Open until the BK-b code and tests are merged. No action for me now.
- **AUT-119 (medium): partly IMPLEMENTED, open for BK-f.** BK-a built no price column (ADR-194 (1)); the direction (team standing price, optional client ceiling, snapshot at «Übernehmen») is placed for the BK-f ADR (20:40 (2)(b)). `lca` price-setting question OPEN (journal 0020-lca).
- **AUT-118 (medium): placed** (20:40 (6)(a)); the BK migrations so far hold no audio column or bucket (0129 read; catalogue test due with BK-e).
- **Supported (no finding):** UXR-199 in #1246 (one press = one order; removes the duplicate order that would ask two teams for one shift, an act nobody needs); CGR-217 (same-order **information**, never a block: informs without adding a refusal path); ADR-194 (4) (no urgency asked of the client; the time to start decides the window in BK-c: one fact instead of a label someone must choose); ADR-194 (6) (household path not built before an offer can release the address: no stored data nobody may read); ADR-194 (5) together with CGR-215 (b) (a client order never becomes a case by «Fall eröffnen»; orders confirmed before BK-c are offered or raised as an exception, none waits silently).
- **AI readiness (§8 checklist) of BK-a:** no item of BK-a proposes, drafts or ranks; the checklist does not apply. `kind = 'ai'` nowhere in 0129 (AUT-115 holds).

### 3 Issues

- None opened: no `high` finding this run. No PR comment: #1246 carries no AI or automation finding of mine.

### 4 Stage tracking

- Stage 0 only. Stage 1 entry conditions unchanged since review 53 (none newly met by BK-a; BK-a adds a confirmer type, the client account, which the ledger will need at BK-d).
- **Bottleneck map v4:** due 2026-11-17 (weekly refresh); BK-a adds the first IMPLEMENTED step of the client side (Referral: one form, one summary, one act, no phone round); its effect is measurable only with BK-g.

---

## 2026-11-13 20:21 CET · aia review 54: automation and challenge review of the now active block BK (accepted B1.1 on `33523a5`, BK active since 18:40) and of the merged ADR drafts ADR-191 to ADR-193 (#1228); the ADR lets **only an organisation `admin`** set a team's service postcodes and maximum travel distance, while the PO decided 18:40 that the **team** sets them, and with the exclusion `no_max_distance` a team cannot receive a single offer until an admin acts (AUT-117, **high**, issue opened); the P3 dictation cap answered for `cra` (CGR-213 (b)) and `uxa` (UXR-193, UXR-195): **no time cap**, BK-8 at stage 0 is a rule over text, no audio in NAVORA (AUT-118, medium); the price on the client's order row and the PO's per-order team-price hypothesis both add a step or recreate a rate card; a team's standing price with an optional client ceiling, mirroring the radius answer, needs no round trip between take and cover (AUT-119, medium); a relative date in `preview_client_order` follows the «exactly one» rule (AUT-120, low); AUT-112 narrowed to a concrete ledger hook

**Read:** `recovery/main` at `3757fd4` (since review 53 at `bb22c07`): journal files 1620-uxa, 1640-lca, 1740-cra, 1745-po, 1816-eng, 1840-po, 1912-eng, 1940-po; `briefs/BK.md` (status «approved, ACTIVE», PO amendment 18:40 on radius and shift labels); `docs/engineering/DECISIONS.md` ADR-191 to ADR-193 (PROPOSED, merged in #1228 on `58fb736`); `CLINICAL_GOVERNANCE.md` 17:40 (CGR-211 to CGR-213); open PR #1234 (`uxa` 20:00: UXR-195 to UXR-197; read from its branch, not merged); issues #1187, #1213, #1232, #1233; open `automation` issues #912, #940, #1030 (unchanged). Open PRs #1234, #1223, #1087, #1084, #3; no `aia/…` PR open. Blueprint V3.2.4 version table read for the AI-relevant rows (§7 row «KI-Dienst», V-1 to V-7).

**Measured versus estimated:** nothing in this section is a measurement. I ran no tests and read no database; no code of BK exists yet (BK-a not started, PO 19:40). **Sources (FE-077, README rule 13):** Blueprint V3.2 and Handbook V2.2 plus the repository; the code and the newest PO decision win over an ADR draft. **Contradictions:** (1) my scheduled prompt still names Blueprint V2 as the execution reference; FE-077 archives it; I followed FE-077 (owner step, unchanged). (2) ADR-193 decisions (3) and (4) («set by an organisation `admin`») against BK amendment 18:40 (1)(a) («set and changed by the team, or an organisation `admin` in the seed»): the newer PO text wins; AUT-117. (3) BK-1a still says the shift type is «derived from the times»; amendment 18:40 (2) and ADR-191 (4) say it comes only from the client's plan (also `uxa` 20:00); brief wording is the PO's. (4) Issue #1187 and BK-1a speak of «voice or free-text capture, AI extracts the required fields»; ADR-191 (3) allows no free-text parameter on a client order. Both can hold only if free text is transient input to the pure preview and never stored; AUT-112 update below. **Task adjustment (README rule 11):** BK is active, so this run reviews its design drafts before code starts (the cheapest moment to remove a step); map v4 stays due 2026-11-17; no stage change.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-117 | Matching (BK-2 hard filter), team self-organisation: the team's service area and maximum travel distance; team, organisation `admin` | **PLANNED (ADR draft, PROPOSED):** ADR-193 (3) «`team_service_postcodes` … set by an organisation `admin` with audit»; (4) «`teams.max_distance_km` (set with `team_service_postcodes` by an organisation `admin`, audited)»; (5) a team without service postcode is excluded `no_service_area`, without maximum `no_max_distance`. **PO decision (BK amendment 18:40 (1)(a)):** «The **team** sets its own maximum travel distance … set and changed by the team (or an organisation `admin` in the seed), with audit. Reason: value 4 (team autonomy); the team carries the travel time; a central default would be dispatching in disguise.» **Added step:** an admin act before a team can receive any order, and again for every change of the team's reach (a member who moves, a new car, winter roads, a temporary smaller reach in a thin week). **Patient-care benefit of admin-only:** none shown; the hard filter, the client's optional narrowing and the qualification and availability filters stay the same whoever sets the value. **Effect:** by the exclusion rule a new or re-formed team is invisible to every order until a central role acts; that is the central disposition the PO rejected, moved one step earlier | **Rule, no new role:** one command `set_team_reach(team, postcodes[], max_distance_km)` callable by an **active member of that team** (and by an organisation `admin` for the seed and for a team without active members), audited with actor and old/new values, `check (max_distance_km > 0)`, postcodes only from `postcodes` (P-8). Visible to the team in its own view as «Unser Einsatzgebiet: … · bis … km», with the date of the last change. No approval step. A change applies to **new** offers only; an offer already sent stays (no silent withdrawal from a client). A team without reach sees in its own view «Ohne Einsatzgebiet erhält euer Team keine Aufträge» with the action, so `no_service_area` is a task the team can close itself, not a ticket to an admin | L (logistics fact; no clinical content) | stage 0, rule; gate `po` (decision already taken, the ADR text and the BK-b PR follow it), `lca` (P-5: the reach is the team's area, never a member's home; who may set it), `eng` (HOW) | Scenario matrix BK: count of teams excluded `no_service_area`/`no_max_distance` per run (target 0 after setup); count of reach changes by team act versus admin act, **per team, never per person**; time from team creation to first offer row in the seed scenario. pgTAP: a member of team A sets A's reach; a member of team B cannot; an admin can; a change does not alter an offer row already written | **high** | opened (see §3) |
| AUT-118 | Documentation (BK-8 report draft, wireframe P3 `/field`), carer | **PLANNED (pictures only):** P3 state B «30 Sekunden reichen – sprich frei», counter «0:18 / 0:30», Blueprint §5.3 heading «ein Tipp, dreissig Sekunden, eine Unterschrift»; no «nicht übernommen» list (`cra` CGR-213 (b), `uxa` UXR-195 high, #1233); `field.svg` draft «vorgeschlagen von Berichts-Assistent» with no statement where the words are processed (UXR-193). **IMPLEMENTED:** NAVORA holds no speech-to-text component; AIG1 forbids `kind = 'ai'` outside a later item (AUT-115). **Asked of `aia`:** «no dictation cap» (`cra` 17:40), «any dictation cap» (UXR-193) | **Answer, both asks:** (1) **No time cap.** Thirty seconds is a design wish about the effort, not a control; after a five-hour ward shift it teaches compression, and compression is where facts are dropped. The gain comes from not retyping what NAVORA already records (times, performer, tasks done) and from placing her own words verbatim (AUT-114), not from limiting how long she speaks. (2) **BK-8 at stage 0 is a rule over text segments** (typed, or entered through the phone keyboard on synthetic data only, AUT-108); NAVORA receives and stores **no audio** in BK. Speech-to-text inside NAVORA is A7 (level G, D-35 pattern 4 on synthetic data, D-41), its own item after T-6, not a BK slice. (3) **Source line for the draft (UXR-193):** in BK «Entwurf aus deinem Text · Sätze unverändert übernommen · regelbasiert, keine KI · synthetische Daten»; the «vorgeschlagen von Berichts-Assistent» label names the registered rule agent. (4) Support CGR-213 (b) and UXR-195: «Nicht übernommen (n)» with «übernehmen / verwerfen» above «Freigeben & Signieren»; by AUT-114 an unhandled segment defaults **into** the report, so the list can only shorten what is kept by an audited act. (5) The «dreissig Sekunden» line becomes a **measured result**, not a screen limit | L for the text placement (her own words, nothing reworded); A7 (G) and A9 (H) out of BK | stage 0, rule; gate `cra` (CGR-208, CGR-213), `uxa` (P3 wording, #1233), `lca` (AUT-108 before real data) | BK scenario matrix: median time from visit end to signed report per scenario (team level); share of reports with ≥ 1 segment in «Nicht übernommen» and how each was handled (kept, discarded with audit); pgTAP/e2e: an input of 40 segments yields 40 placed or listed segments, none lost; no audio column or bucket in the BK migrations (catalogue check) | medium | — (comment on #1233) |
| AUT-119 | Billing preparation (BK-9, BK-f), client and team | **PLANNED (ADR draft):** ADR-191 (1) puts `price_per_hour numeric` (synthetic example value, not a tariff) **on the client's order row**, so the client sets the price per order. **PO hypothesis 19:40 (to test, not decided):** «the team sets its own price per order in the team view; the client sees it before confirming; NAVORA shows no reference price». **Two problems:** a client-set hourly price per order is the agency rate card from the other side (R-10); a team price **per order** that the client confirms after the take adds a round trip between «Übernehmen» and «gedeckt» on every shift, and on a ward shift the time to cover is the patient-safety measure (CGR-207 (a), latest cover time) | **Mirror the radius decision (team owns it, client may only narrow):** (1) the **team** keeps a standing price per hour (team-set by `set_team_price`, audited, synthetic example in Phase A, never a NAVORA reference value), visible to the client before ordering as the team's price; (2) the client **may** set an optional ceiling per order (empty by default); a team whose standing price is above the ceiling is excluded with the reason `above_client_price`, exactly like `outside_radius`; (3) at «Übernehmen» the team's price is **copied** onto the accepted offer (snapshot), so the invoice draft uses the price the team had when it took, and the client confirms nothing after the take. A per-order price is then only a team's optional deviation **before** taking (shown to the client as a new offer state, never a silent change). No price field outside the team's control (the PO's test), no round trip, no central rate | L (commercial fact) | stage 0, rule; gate `po` (hypothesis), `lca` (price setting by self-employed teams and competition questions: UNKNOWN, `lca` to answer; tariff rules out of scope; payment flows: founder question 19:40) | Scenario matrix BK-f: time from «Übernehmen» to «gedeckt» unchanged by pricing (no extra act); count of orders with no eligible team because of `above_client_price`; invoice draft amount equals snapshot × duration from Zurich timestamps; catalogue check: `partner_requests` holds no price column set by the client other than the optional ceiling | medium | — |
| AUT-120 | Referral (BK-1a/BK-1c, `preview_client_order`), client | **PLANNED (ADR-191 (2)):** the pure preview returns «the concrete date of a relative date» (e2e: «Sonntag» shows the concrete date). A relative weekday is ambiguous on that weekday itself (today is Sunday: today or in seven days?) and near midnight for a night shift | **Rule from AUT-106:** the preview fills a concrete date only when the words admit exactly one; otherwise it returns a contradiction code (`relative_date_ambiguous`) with both candidates for the client to pick. No silent guess, no default to «next» | L | stage 0, rule; gate `cra` (CGR-200, CGR-206), `uxa` (pick wording) | pgTAP/unit: on a Sunday fixture «Sonntag» returns `relative_date_ambiguous` with two dates; on a Wednesday it returns one date; the confirmed row never carries a date the client did not see in the summary | low | — |

### 2 Updated, supported, closed

- **AUT-112 (medium, open, narrowed):** ADR-192 gives the scope key the ledger needs (`client_account_id`), and ADR-191 (2) gives the place (the pure `preview_client_order`). If BK-1a recognises anything from words (a relative date, a level, a tag from free text), the preview returns each recognised value with its source span and `recognised` flag, and `confirm_client_order` writes one ledger suggestion and confirmation per recognised value scoped to the client account (`team_id` or `client_account_id`, exactly one set). Free text itself is never stored (ADR-191 (3), BK-1e, `lca` P-7): consistent. If BK-1a is built with picked and typed fields only, no proposer exists and AUT-112 closes with that evidence. Either way the ADR or the BK-a PR names which; the contradiction with #1187 (AI extraction) is the PO's to settle in the brief.
- **AUT-113 (medium):** unchanged; the single `private.offer_eligibility` returning reasons (ADR-191 (5)) is the rule part K-2 needs; ranking stays a published order over the eligible set.
- **AUT-114 (medium):** now carried by `cra` CGR-213 (b) and `uxa` UXR-195; my part is AUT-118.
- **Supported:** ADR-191 (4) and BK amendment 18:40 (2) (no NAVORA shift-type clock; the label is the client's and steers nothing): one fact (exact times) instead of a classification someone has to maintain. `uxa` UXR-197 (no «keine Bezeichnung» placeholder): a placeholder invites a correction of a valid order, an added act with no benefit. ADR-191 (2) (nothing exists before «Bestätigen & Absenden»): removes a whole class of half-orders to clean up. ADR-192 (no client role inside `organization_memberships`; read only through own functions): the catalogue test is the right control. The PO's 19:40 challenge (no NAVORA reference price) supported; AUT-119 gives the form without a round trip.
- **Closed:** none this run.

### 3 Issue opened

- **AUT-117** (high): issue labelled `agents`, `agent:po`, `automation` (number in the journal entry). Acceptance criteria: ADR-193 (3)/(4) text and the BK-b PR let an active team member set the team's reach, admin only for seed and teams without active members; the pgTAP and scenario measures of the row above.

### 4 Stage tracking

Unchanged: stage 0 in force (D-35 rule A). BK runs every AI-shaped step as `kind = 'rule'` (AUT-115). Stage 1 entry conditions unchanged and not met (no provider decision, no `lca` processor terms, D-41 OPEN). Map v4 due 2026-11-17.

---

## 2026-11-13 16:00 CET · aia review 53: the three BK AI contracts asked for in #1202 (capture BK-1a, ranking and reason BK-3/BK-4, report draft BK-8), checked against Blueprint V3.2 §3 and §6 and Handbook V2.2 §4.0 and the AIG1 code; all three run as `kind = 'rule'` at stage 0 for BK acceptance, so **no governance control has to be relaxed for BK**; the AIG1 ledger is **team-scoped in code** (0097:187, 213, 714), so a client's capture cannot be recorded or confirmed in it as built (AUT-112, medium); ranking as a published **lexicographic rule, never a weighted score**, with a deterministic fallback so a failed ranking never delays cover (AUT-113, medium); the report draft's device level is contradictory (brief «L/G», catalogue A9 «H»): BK-8 as **verbatim placement of the carer's own segments** keeps it out of H and makes CGR-208 hold by construction (AUT-114, medium); AUT-103 (4), (5) closed by FE-073/FE-074; no `high` finding, no issue

**Read:** `recovery/main` at `bb22c07` (since review 52 at `672c3a8`): `FOUNDER_DECISIONS.md` v27 (FE-073 to FE-077); Blueprint V3.2 (§3, §5, §6, ch. 13, annex B §5); Handbook V2.2 (§4.0, Engines 1-3, §9, §11); brief `BK.md` (approved, not active; PO amendment 13:40 with CGR-204 to CGR-210); `NEXT_CAPABILITY.md` *Active now* (15:10); journal files 2026-11-13-0839-po to 1510-po with 1305-eng, 1318-eng, 1330-cra; issues #1187, #1202 (my order), #1208-#1214. Open PRs: #1196 (B1.1-1c), #1087, #1084, #3; no `aia/…` PR open. **Code read:** `20261021000097_aig1_ai_governance_foundation.sql` (lines 143-147 field class, 167-180 input references, 182-220 ledger and confirmations, 264-303 never-`schedule` guard, 592, 714, 794 team-membership checks). Open `automation` issues #912, #940, #1030: unchanged.

**Measured versus estimated:** nothing in this section is a measurement. I ran no tests and read no database. **Sources (FE-077, README rule 13):** Blueprint V3.2 and Handbook V2.2 are the only document sources; the repository code wins over both (CLAUDE.md). **Contradictions:** (1) my scheduled-task prompt still names Blueprint V2 as the execution reference; FE-077 archives it, and I followed FE-077 (wording for the owner in `SOURCE_RULE_PROMPTS_2026-11-13.md`, PO). (2) #1202 asks me to write my sign-off into Blueprint ch. 13; my brief lets me touch only this file, the AI Operating Model Review and my journal, and FE-077 (b) lets only the PO change V3.2 through its version table. The sign-off text is in §2 for the PO to carry over. (3) BK brief *AI leverage* gives the report draft level «L/G»; the agent catalogue (AI Operating Model Review §7, A9) gives a report drafter «H» (AUT-114). **Task adjustment (README rule 11):** this run delivers #1202 instead of a B1.1 review (B1.1 has only #1196 left, which drafts and ranks nothing); map v4 stays due 2026-11-17.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-112 | Capture (BK-1a, BK-1b, BK-1d, BK-1e; step Referral), the client (home, hospital ward, private person) | **IMPLEMENTED (code):** every AIG1 suggestion and confirmation carries a **required team** (`ai_suggestions.team_id`, `ai_confirmations.team_id` not null, 0097:187, 213), and confirming requires team membership (`is_team_member`, 0097:714, 794). Input references are `{table, id}` only, never content (0097:167-180). Bulk confirmation exists only for `schedule` fields, and `schedule` means only a visit's responsible member (0097:283-298); every other field is `record` and is confirmed value by value. **PLANNED (BK):** the client confirms all recognised fields with one «Bestätigen & Absenden» (BK-1d), and unmapped free text is not stored (BK-1e). **Gap:** a client is not a team member and the order exists before any team, so the capture cannot be recorded or confirmed in the ledger as built; a parser that writes «erkannt» flags on the order row instead would be a proposer outside the register (the AUT-9 pattern). A single summary confirmation of recognised date, time, level or required-tag values is the accept-all that AIG1-5 refuses for slot fields (0097:272-275), because these values become the shift's slot in BK-7 | **Contract K-1 (§2) with three rules, no relaxation of AIG1:** (1) **Ledger scope (ADR, `eng`):** the capture agent is registered, and its ledger rows are scoped to the client account and the order (client account in place of team, read only by that account and the organisation's audit reader), so «erkannt» is a ledger fact, not a flag. (2) **Confirmation in the form of the summary, by risk:** a value the client **typed or picked** needs no extra act. A **recognised** value on one of the slot lines (date, start, end), the level or a required tag is confirmed **on its own line**, showing the words it came from («‹Sonntag› → So 15.11.2026»). All other recognised values are confirmed by «Bestätigen & Absenden», which names its count. Each confirmation is its own ledger row. Target: zero extra taps when the form is used; at most four when everything was spoken. (3) **Source without keeping the story:** only the **span** that produced a field is kept as its source, in an input row the ledger references; the rest of the text is discarded at confirmation (BK-1e). Test on synthetic input that deliberately carries a name and a diagnosis (`lca` 12:20): neither appears in the order, the ledger, the spans, the server log or an error message. This also answers `eng`'s point that `need_summary` is required free text (Handbook §11, S-2): it becomes the kept spans, ADR with `lca` | L (extraction of order facts; no clinical content) | stage 0 (`kind = 'rule'` parser, `eng` S-2); PO (form of the confirmation), `cra` (is a recognised level or required tag a slot-class value; I propose yes), `lca` (client account data in the ledger; span retention), `uxa` (per-line confirmation at 390 px), `eng` (ledger scope ADR, with T-1, T-5) | per organisation and month: share of orders confirmed with at least one corrected recognised value (correction rate per field, the §8 measure; never per person); human acts at the client per order (target ≤ 1 with the form, AUT-74); synthetic-leak test: count of name or diagnosis tokens stored (target 0) | medium | report only |
| AUT-113 | Ranking and reason among the eligible (BK-3, BK-4, BK-5; steps Matching, Team Decision), the system; the team reads the card | **IMPLEMENTED (code, Handbook Engine 1):** eligibility is a rule (region, required qualification, RET1), every eligible team sees the offer at once (`team_offers()`), the only preference is RET1's window. **PLANNED (BK):** the best-ranked team gets the offer first for an exclusive window; the ranking uses experience, prior knowledge, language, continuity and distance (BK-3 after the PO 13:40 amendment), «kann ordnen, nie hinzufügen», no percentage (BK-4). **Open in the documents:** how the five inputs are combined is not written anywhere; a weighted sum would be a number that nobody can check and that reads as a quality score of a team, and a ranking that fails or times out would hold the cascade | **Contract K-2 (§2):** (1) **Lexicographic rule, versioned and published to teams, no weights:** continuity with this client or institution first (generalises RET1), then the order's preferred (not required) tags held as confirmed facts, then a shared language where the order names one, then distance, then a stable tie-break that rotates among equal teams (so one team is not always first). The order of the criteria is a product rule set by the PO; whether continuity must come before distance on a short-notice shift is a care question for `cra` (CGR-196, UNKNOWN). (2) The **reason** on the card is the list of the criteria that decided the place, each from a stored fact; a clause without a fact is not shown. (3) **Teams are ranked, people never:** CGR-204 makes eligibility per member, but the ranking compares teams; which member goes stays the team's choice (FE-039). No list, export or count orders members. (4) **Fallback:** if the ranking is missing, late or contains a team that is not in the eligible set, the whole ranking is discarded, logged as a stop, and the cascade runs on distance then tie-break; cover is never delayed by the ranking. (5) A model ranking (pattern 4) is a later item, synthetic only, and must beat the rule on the scenario matrix before it replaces it | L (orders eligible teams on schedule facts and confirmed attributes; adds and removes no one) | stage 0 (`kind = 'rule'`, `eng` S-2); PO (criterion order), `cra` (continuity versus distance; language stays a ranking input, CGR-205 (e)), `lca` (attributes as staff data, Annex C), `uxa` (card wording) | per organisation and month: share of orders covered by the first-offered team, median time from confirmation to «gedeckt», declines per covered order, ranking stops (target 0 on the matrix); offers per team per month (team level, fairness of the tie-break). pgTAP: ranking output ⊆ eligible set on every BK-11 scenario (BK-2n) | medium | report only |
| AUT-114 | Report draft (BK-8, BK-8n; step Documentation), the carer of the shift | **IMPLEMENTED (code, Handbook Engine 3):** F6 draft and update commands, `sign_report` with snapshot hash, no billable fact without a final report (0051:175). No speech recognition, no audio storage, no AI route. **PLANNED (BK):** a draft from dictation or typed input, «each sentence traces to the input»; `cra` CGR-208 (PO 13:40): every unused input segment is listed «nicht übernommen» and must be taken in or discarded before signing. **Contradiction:** the brief gives the draft level «L/G»; the catalogue gives the report drafter A9 level H (a draft that rewrites or summarises a carer's observations interprets clinical content, D-34 module rule) | **Contract K-3 (§2):** (1) **In BK, the draft places the carer's own segments, verbatim, under the report's parts** (tasks of the order, observations, other); it does not reword, summarise, complete or judge. That is the A7 pattern (her own words, level G at most, regulatory adviser to confirm) and stays outside the D-34 H module; a rewording drafter is A9 (H) and is not in BK. (2) **CGR-208 by construction, at fewer taps:** with verbatim placement every segment is in the draft; a segment the rule cannot place goes under «Weitere Beobachtungen» **by default** rather than into a list the carer must work through. Removing it is an explicit, audited act. Nothing is dropped silently, and the carer has nothing extra to tap unless she removes something. If the PO and `cra` keep the must-handle list, it stays (a control's form, not its existence). (3) Medication words only verbatim (Annex B §5, `cra` PROPOSED); no diagnosis, risk statement or recommendation. (4) Source per sentence = the segment reference; the signed version records its input (CGR-208 (c)). (5) Dictation audio in BK only as a synthetic transcript; no browser or keyboard recognition (D-35, AUT-108) | G at most for verbatim placement (adviser to confirm); H for any rewording (A9, D-34 module) | stage 0 (`kind = 'rule'`, typed or synthetic transcript, `eng` S-3); `cra` (level reading; default section versus must-handle list), regulatory adviser (G), `lca` (audio deletion when a real path comes, T-6) | per team and month: carer acts after the shift (target ≤ 3, Blueprint §6.3), share of drafts with a segment removed before signing, correction rate per report part; synthetic test: a dictation with one fall and one filler sentence signs with both present unless one is removed by an audited act | medium | report only |
| AUT-115 | AI stage gate for BK-d (model capture) and any model in BK, `eng`, the PO | **IMPLEMENTED (code):** `set_agent_state` refuses `kind = 'ai'` (0103:126, D-35 rule A), in every organisation, including simulation organisations. **PLANNED:** Blueprint §3.2 and Handbook T-6 prepare pattern 4 (own model in a Swiss NAVORA data centre) «with synthetic data». A model on synthetic data therefore needs the lock opened somewhere, which is a change to an AI-governance control | **Keep the lock for BK.** BK is acceptable with all three agents as `kind = 'rule'` (eng S-2, S-3); nothing in the BK acceptance criteria needs a model. A model on synthetic data is a **separate item after T-6**, with its own decision: the lock opened only for simulation organisations, by a migration with its own pgTAP (a real organisation still refuses `kind = 'ai'`), `lca` and the PO. Never folded into a BK slice | n/a | stage 0 holds; entry to «model on synthetic data» = T-6 ADR + PO decision + `lca`; real data stays D-41 (pattern 4, legal opinion, DSFA) | pgTAP: `set_agent_state(kind = 'ai')` refused in every non-simulation organisation (exists) and, after the item, allowed only in simulation organisations | low | report only |
| AUT-116 | «Übernehmen» with a named member (CGR-204 (a)-(c), BK-5a; step Team Decision), the authorised member | **PLANNED (BK amendment 13:40):** eligibility is per member, «Übernehmen» names the member who passes level, required attributes and the whole slot; the check re-runs at the tap and at shift start | **Rule (AUT-106 pattern):** when exactly one member of the team passes, she is proposed as the named member on the card and confirmed in the same tap; when several pass, the team picks among them; when the authorised member taps for herself and passes, no choice is shown. No member list is ordered by any score (AUT-113 (3)) | L | stage 0; `uxa` (card), `cra` (re-check unchanged) | acts per take-over (target 1 when one member passes); take-overs refused at the re-check (team level) | low | report only |

### 2 The three AI contracts (answer to #1202; proposal for Blueprint ch. 13, row `aia`)

Common to all three: registered in AIG1 with agent key, version and `kind = 'rule'` in BK; every proposed value in the ledger with input references; stop rule; correction rate per agent and field at team or organisation level, never per person; synthetic data only (D-35 rule A); real data only after D-41 (pattern 4, legal opinion, DSFA) and the stage that allows it.

| Contract | K-1 Capture (BK-1a/b) | K-2 Ranking and reason (BK-3/BK-4) | K-3 Report draft (BK-8) |
|---|---|---|---|
| Purpose and the step it removes | the client retyping the need into a form, and the phone call to an agency | a dispatcher choosing who to call first | typing a report after the shift |
| Input and read scope | the client's own words for this order (text, or a synthetic transcript), the PLZ list (BS/BL), the level and tag lists; scope: that client account only | the eligible set from Engine 1 (team IDs with the facts that made them eligible), the order's preferred tags and language, visit history with this client or institution, distance; never content of other cases | the carer's dictation or typed input for **her** shift, the order's tasks; scope: her own visit row |
| Output and field class | date(s), start, end, PLZ, level, tags as proposals, each «erkannt» with its source span; shift type is **derived by rule** from the times (CGR-206, a set), not proposed; class `record` | an order of the eligible teams and one reason line per team; not a record value; it never enters a care record | draft sentences in the report parts; class `record`; status «Entwurf» until signed |
| Source per statement | the span of the input per field (AUT-112 (3)) | the stored fact per reason clause | the input segment per sentence; signed version records its input (CGR-208 (c)) |
| Must never | guess silently (BK-1b), fill a required field without showing it, keep unmapped text, take a name or diagnosis into any store, confirm the order | add a team, drop a hard filter, show a percentage, rank persons, delay the cascade | reword, summarise, complete, judge, change medication words, drop a segment silently, sign |
| Level | L | L | G at most (verbatim placement; adviser); H if it rewords (A9, not in BK) |
| Stop rule | a field without a source span is left empty and asked for; the agent stops for the organisation when its correction rate on any slot, level or required-tag field crosses its written threshold (threshold OPEN, PO with `cra`) | a ranking outside the eligible set, late or missing → discarded, logged, deterministic fallback (AUT-113 (4)); stops on a second violation in a run | no sentence without a segment; the agent stops when the share of drafts with a correction in a part crosses its threshold (threshold OPEN, Clinical Owner, H-20) |
| Confirming role | the client (per line for recognised slot, level and required-tag values; the summary for the rest) | none for the order itself; the team decides on its own offer (FE-039), Engine 1 re-checks at the tap | the carer who did the shift (BK-8n) |
| Evaluation on synthetic data | the BK-11 scenario matrix with spoken variants (relative dates, night across midnight, clock change, contradictions «Nachtdienst 14:00-18:00», a name and a diagnosis to be discarded); correction rate per field | every BK-11 scenario: output ⊆ eligible set, same input → same order, reason clauses each traced; cascade with declines and window end | dictations with a fall, a refused medication and a filler sentence; all present after placement unless removed by an audited act; medication words byte-identical |
| Status | PLANNED (BK-d, last slice, eng §11.4) | PLANNED (BK-c) | PLANNED (BK-e) |

**Check against Handbook V2.2 §4.0:** consistent with the sequence (field proposal with source, ranking only over eligible teams, stored as proposals, draft unsigned until signature) with two corrections: the ledger cannot hold a client's proposals and confirmations as built (AUT-112 (1)), and «Rangfolge als Vorschlag speichern (ai_suggestions)» needs a target field for the order of offers (`matching_offer_steps`, `eng` ADR T-3), because a ledger row must name a field. **Check against Blueprint V3.2 §3.1:** the table holds; the column «KI bereitet vor» is in BK a rule for all three rows (AUT-115).

**Sign-off proposed for Blueprint ch. 13, row `aia`** (text for the PO's version table, FE-077 (b)): «`aia` 2026-11-13 16:00: KI-Verträge K-1 Erfassung, K-2 Rangfolge, K-3 Berichtsentwurf in `AUTOMATION_REVIEW.md` review 53 §2 und `AI_OPERATING_MODEL_REVIEW.md` §12. Unterzeichnet für BK mit Gate «Simulation, synthetische Daten», unter den Vorbehalten AUT-112 (Ledger-Bereich des Auftraggebers, ADR `eng`), AUT-113 (Kriterienfolge PO, Kontinuität `cra`), AUT-114 (Stufe des Berichtsentwurfs, `cra` und Regulatory Adviser). Alle drei als `kind = 'rule'`; keine KI-Sperre wird für BK gelockert (AUT-115).»

### 3 Automation and challenge review of BK (brief with the 13:40 amendment)

| Item | Can it disappear, become a rule, be monitored or be assisted? | Verdict |
|---|---|---|
| BK-1 to BK-1e capture | the retyping disappears; extraction assisted; confirmation shaped by risk | supported with AUT-112 |
| BK-1c night across midnight, CGR-206 time basis | a rule (`private.slot_range()`, `eng` R-E1-4) instead of five copies | supported; removes a known hazard (CGR-200) |
| BK-2, BK-2n hard filters, CGR-204 per member | rules before any AI, tested on offer rows | supported; AUT-116 removes the member choice when the facts admit one |
| BK-3, BK-4 ranking and card | a dispatcher disappears; a published rule orders | supported with AUT-113; **AUT-103 (4), (5) closed** (§5) |
| BK-5 cascade, CGR-207 latest cover time | monitoring instead of someone watching the clock | supported; the window and lead time are operational `eng` values, not clinical rules |
| BK-6 «nicht gedeckt» visible | monitoring; no silent expiry | supported |
| BK-8, CGR-208 | typing disappears; the must-handle list is the one item that adds taps | supported in substance; leaner form at equal safety in AUT-114 (2), for `cra` and the PO |
| BK-9 invoice draft | rule (hours × order price), no person writes it | supported |
| CGR-209 (b) statement that hand-over and escalation are not modelled | one sentence in the record | supported; honesty about scope, no administration |
| Vision target ≤ 1 / 1 / 3 acts per order | measured by the BK-12 protocol (AUT-74) | supported; K-1 with spoken input can add up to four line confirmations at the client, which is the price of not guessing a slot; the form keeps it at one |

**Challenge check:** no BK item adds a step, approval, role or field without a patient-care benefit. The two items that add acts (per-line confirmation of recognised slot values, CGR-208's list) carry a safety benefit; AUT-112 (2) and AUT-114 (2) give each a leaner form at equal safety. No `high` finding.

### 4 AI readiness and stage tracking

- No delivered item since review 52 proposes, drafts or ranks. PLAN3 and AIG1 controls unchanged.
- **Stage 0:** in force. BK needs nothing beyond stage 0 (AUT-115). New entry condition recorded for a later item: «model on synthetic data» = T-6 ADR, a PO decision and `lca`, with the `kind = 'ai'` lock opened only for simulation organisations.
- **Stage 1 entry conditions:** unchanged (D-41 OPEN; D-2 hosting OPEN; AIO1 PLANNED, M8).

### 5 Closed or changed

- **AUT-103 (4), (5) closed by founder decision:** FE-073 (3) and FE-074 (2) order an AI-assisted ranking with the offer to the best team first. AUT-103 (5) asked for exactly this to come as a new brief with `cra`, `lca` and the founder; BK is that brief (`cra` CGR-204 to CGR-210, `lca` Annex C). The safety core of AUT-103 carries into K-2: rules decide eligibility, the ranking only orders, no percentage, every criterion shown. AUT-103 (1) to (3) stay in force for the open search outside BK.
- **AUT-110 (5) superseded by FE-073 (2), (3):** the order now carries a PLZ. AUT-110 (1) to (4) stay for the household path through the case (a proposed residence canton from the order's PLZ, confirmed, and the mismatch item), placement after BK (B1.1-2 and later, FE-073 (4)).
- AUT-111 unchanged (B1.1-2 moved after BK).

### 6 Top bottlenecks (estimates from map v3 with the measured act counts; not time measurements)

Unchanged in rank: 1. Documentation per visit and per shift (BK-8 with K-3). 2. Intake and order capture (BK-1 with K-1). 3. Planning and cover (BK-5 cascade, K-2). 4. Assessment and care plan. 5. Order and assessment chasing. 6. Qualification and delegation upkeep. 7. Billing preparation (BK-9). BK touches ranks 1, 2, 3 and 7. Direct-care time per bottleneck: as in map v3 (estimates); map v4 on 2026-11-17 will add the BK act targets as the measure for these ranks.

### 7 To the PO

- #1202: the three contracts in §2 and the sign-off text for Blueprint ch. 13 (you carry it over; I may not edit V3.2).
- AUT-112: the capture ledger needs a client-account scope (ADR with T-1, T-5) and a decision on the confirmation form; both before BK-d.
- AUT-113: the criterion order is yours; continuity versus distance goes to `cra`.
- AUT-114: the level contradiction («L/G» in the brief, H in the catalogue) and the leaner CGR-208 form go to `cra`.
- AUT-115: keep the `kind = 'ai'` lock out of every BK slice.

---

## 2026-11-13 08:19 CET · aia review 52: automation and challenge review of the active sub-block B1.1 and of the PO's region challenge rows (03:39, 05:39, 06:39, 07:39); the region of a home-care referral is **already recorded twice** (the region at the referral, the residence canton at the case, 0013:167), so the leaner path to the postcode hypothesis is a **consistency rule between the two facts NAVORA already holds**, with no postcode table, no new field and no external directory in Phase A (AUT-110, medium); duplicate referrals: no detector is possible or proposed on today's fields, measure first (AUT-111, low); seed Option B supported; AUT-108 (1) answered by `lca` 04:23; no `high` finding, no issue

**Read:** `recovery/main` at `672c3a8` (since review 51 at `29e54ec`): journal files 2026-11-13-0239-po to 2026-11-13-0739-po (with 0245-eng, 0348-uxa, 0423-lca, 0529-cra, 0615-eng, 0720-eng); brief `B1.1.md` (approved 02:39, active; §PO 06:39 and 07:39); `NEXT_CAPABILITY.md` *Active now* (07:39) and the challenge rows of 03:39 (postal code), 05:39 (mapping preview), 06:39 (seed) and 07:39 (postcode derivation); probes `B1.1_SEED_LEGACY_REGIONS.md` (#1174) and `CGR-201_MAPPING_RACE.md` (#1172). Open PRs read as proposals: `eng` #1177 (postcode probe, head `b544e20`, docs only), `uxa` #1176 (gate line #1164), #1164 (B1.1-1, head `3467d7a`), #1087, #1084, #3. My #1160 was merged. **Code read:** `partner_requests` (0001:70-85: `region` text, `city`, `partner_name`, `request_title`, `need_summary`; no client identity field), `residence_canton` and readiness item 2 (0013:37, 139, 167). Open `automation` issues #912, #940, #1030: unchanged since 2026-11-12 23:11.

**Measured versus estimated:** nothing in this section is a measurement. I ran no tests and read no database. **Contradiction check (README rule 10):** none with `FOUNDER_DECISIONS.md` v22. **Documentation versus code (CLAUDE.md):** one, already found by `eng` in #1177 §2 and confirmed by my own read: the PO's 07:39 row («a deterministic postcode-to-canton table would derive …») assumes the region has to be derived from a datum NAVORA does not hold; the case already holds `residence_canton`, required before matching (0013:167). Not a defect in code; recorded so the PO can amend the row. **Task adjustment (README rule 11):** none; map v4 stays due 2026-11-17.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-110 | Referral and «Fall eröffnen» (steps Referral, Case), Operations as Phase A stand-in, later the requester; PO challenge rows 03:39 and 07:39, `eng` #1177 | **IMPLEMENTED (code):** the referral carries `region` (required; a list of Basel-Stadt, Basel-Landschaft after #1164), written **before** the case exists (0001:75). The case carries `residence_municipality` and `residence_canton` (one of the 26 codes), **required before matching** (readiness item 2, 0013:167), used for tariff and residual financing (0022). Matching compares `region` only (0017, 0034, 0086). So for a home-care client the same geographic fact is entered twice by the same person, and **nothing checks that the two agree**: a referral entered as Basel-Stadt for a client whose residence canton is BL goes to the Basel-Stadt teams, and the case opens «ready». **PLANNED (hypothesis, 03:39 and 07:39):** a postcode field and an external postcode-to-canton directory; `eng` #1177 §3: a postcode is not always unique to one canton, source and licence UNKNOWN | **Eliminate the second entry and the mismatch through the facts already held (rule, stage 0), before any postcode:** (1) At «Fall eröffnen», when the organisation's list maps a region to exactly one canton (Phase A: BS ↔ Basel-Stadt, BL ↔ Basel-Landschaft; whether a region is always one whole canton is OPEN for `po`, #1177), `residence_canton` is **proposed** from the referral's region and shown for confirmation; never written silently (`uxa`). (2) A readiness item «Region der Anfrage und Wohnkanton stimmen nicht überein» blocks the search when they differ **and** no different place of care is recorded; it names both values and offers the two existing acts (correct the region, or record that care is given elsewhere). (3) Where the place of care differs from the residence (e.g. discharge to a relative), the team region follows the place of care and the residence canton keeps financing; whether that case needs its own recorded fact is `cra`'s question in the 03:39 row (UNKNOWN). (4) A canton outside the organisation's list is shown with the existing reason «Ausserhalb der Region» **as a suggestion**; Operations decides, nothing is rejected by rule. (5) A postcode field and directory are **not needed for Phase A**; they become worth their licence, versioning and ambiguity handling only if a region is smaller than a canton (OPEN `po`), and then municipality → canton (unique at a date, BFS, #1177 §3) is preferable to postcode → canton; `lca` (P-a) to (P-e) bind any such item. No table is written here; for the ward, the region is the home's (PO row) | L | stage 0; PO (placement: after B1.1-2 as `eng` proposes, or B1.1b with the readiness tiers; not in #1164, B1.1-1b or B1.1-1c), `uxa` (proposed value and the mismatch item at 390 px), `cra` (place of care ≠ residence), `lca` (no new datum; (P-a) to (P-e) only if a postcode is added) | per organisation and month: cases whose search ran with region ≠ residence canton and no recorded different place of care (target 0; pgTAP and e2e on the seed with one injected mismatch); geographic entries per referral-to-search path (2 → 1 confirmation); regions mapped by hand (PO measure, target 0) | medium | report only |
| AUT-111 | Rejection «Duplikat» (B1.1-2, step Referral), Operations | **PLANNED (B1.1-2):** the reason «Duplikat» requires a link to the other referral or case; one choice, kept because nothing is deleted and the audit row needs it. **IMPLEMENTED (code):** `partner_requests` holds no client identity field (0001:70-85; requester name, city, title and free-text need only), so a deterministic duplicate check at entry is **not possible** on today's fields, and a similarity match on free text would be a guess (and, with real data, a client-data comparison) | **Supported as briefed; build no detector now.** (1) Measure first: rejections «Duplikat» per organisation and month from the B1.1-2 audit rows. (2) If duplicates are frequent once the referrer view exists (Lieferung 4), prevent them at entry with a rule over structured facts the referrer then records (same requesting body and same client reference while a referral is open), shown as a hint, never a block or an automatic rejection; fields to compare are `lca`'s. No AI matcher of referrals (agent catalogue unchanged) | L | stage 0; PO (only after the measure), `lca` (fields) | rejections «Duplikat» per organisation and month; in Phase A a synthetic baseline only | low | report only |

### 2 Review of the active sub-block B1.1 (automation and challenge duty)

| Item | Can it disappear, become a rule, be monitored or assisted? | Verdict |
|---|---|---|
| B1.1-1 region list and «Region nicht zugeordnet» (#1164) | the free-text region disappears (eliminate); mapping by hand is the person for an ambiguous legacy value | supported; AUT-110 removes the remaining double entry later |
| B1.1-1b CGR-201 fix | a guard (rule) so no row is left on a text the list no longer shows | supported; safety, not administration |
| B1.1-1c seed Option B (PO 07:39) | the simulation stops showing a mapping chore for 8 of 9 organisations; two deliberate legacy values keep the Phase B path tested | **supported**: it removes an artefact of the seed, not a control; measure «regions mapped by hand per e2e run» = 2 (fixture) |
| B1.1-2 rejection with reason | one choice of five, text only for «Anderer Grund», no free text in the audit row | supported; AUT-111 for duplicates |
| B1.1-3 age and P3 after the existing deadline | monitoring instead of someone scanning the list; no new number | supported. Later (referrer view, Lieferung 4): the same overdue fact shown to the requester as status, so no one phones to ask (AUT-109 pattern); proposal only |
| B1.1-4 status line | a derived statement of what happened and what is missing | supported; never claims a team before the team decided (brief) |
| B1.1-5 requester and entering role | makes the stand-in share countable (AUT-102 measure (a)) | supported |
| *AI leverage* «no agent in B1.1» | correct: every step is a structured choice or a rule | supported |

**Challenge check:** no B1.1 item adds a step, approval, role or field without a patient-care benefit. The only duplicated entry found (region and residence canton) is AUT-110, `medium` because the brief adds nothing new and the benefit of fixing it is both administrative (one entry fewer) and safety (no silent mis-routing).

### 3 Challenge rows read

- **PO 03:39 and 07:39 (postal code, derived region):** supported in direction (the region is a fact, not a choice); sharpened by AUT-110 to the facts already held. `lca` 04:23 (P-a) to (P-e) and `eng` #1177 read.
- **PO 05:39 (preview of «Zuordnen»):** supported: preventing the mistake (counts per team, no client names) is leaner than repairing it; CGR-202 (a) stays as the net. After seed Option B, Phase A mapping is two fixture values, so the preview belongs to the real-data gate item, as the PO wrote.
- **PO 06:39 (does «Zuordnen» exist in Phase A at all):** answered by #1174 and Option B; supported.
- **PO 04:39 (/team region line):** read with `cra` 05:29; no automation finding.

### 4 AI readiness and stage tracking

- No delivered item since review 51 proposes, drafts or ranks. PLAN3 and AIG1 controls unchanged.
- **Stage 1 entry conditions:** unchanged (D-41 OPEN; D-2 hosting OPEN; AIO1 PLANNED, M8).
- **`lca` 04:23 on AUT-108 (1):** real data unresolved (owner, legal adviser); conditions (V-a) to (V-c) for the real-data gate. One scope note for the PO: (V-a) «no microphone button, no ‹diktieren› hint» applies **until** A7 is released at its own stage (own Swiss hosting, FE-051 pattern 4, D-34, Clinical Owner); then A7's own button with the §8 controls replaces the OS keyboard, it does not contradict (V-a). AUT-108 stays open for (2).
- **`lca` 04:23 (M-a) to (M-c) (billing day across midnight):** consistent with AUT-106: the record keeps instants, a billing day is derived only at invoicing by a named rule. No change to AUT-106.

### 5 Closed

None. AUT-108 (1) answered (above); AUT-108 stays open for step (2).

### 6 Top bottlenecks (estimates from map v3 with the measured act counts; not time measurements)

Unchanged from review 51: 1. Documentation per visit and per shift. 2. Intake (23 of 75 product acts, AUT-102; AUT-110 removes one entry of it). 3. Planning and cover (AUT-91, AUT-107). 4. Assessment and care plan. 5. Order and assessment chasing. 6. Qualification and delegation upkeep. 7. Billing preparation. Direct-care time per bottleneck: as in map v3 (estimates); map v4 on 2026-11-17.

### 7 To the PO

- AUT-110 as the leaner answer to the 03:39 and 07:39 rows (consistency rule over region and residence canton, no postcode in Phase A); placement after B1.1-2 or into B1.1b; the OPEN «is a region always one whole canton» is yours (#1177).
- B1.1 as briefed: supported item by item (§2); seed Option B supported.
- AUT-108 (1): note the (V-a) scope (§4) when it is carried into the real-data gate.

---

## 2026-11-13 02:20 CET · aia review 51: `aia` input for Lieferung 4 (FE-072 (7), due Tuesday 17 November 2026): three differentiation ideas in the design order, each with what Phase A can prove at stage 0 and a validation step; «vorausschauende KI-Planung» as a **projection of recorded facts** (gap forecast), not a learned forecast, which synthetic data cannot validate (AUT-107, medium); dictation (A7) as a staged path, with the gap that a phone's own keyboard dictation is an AI service outside NAVORA's ledger once real data exist (AUT-108, medium, `lca`); relatives' status as a rule-derived view, no AI (AUT-109, low); the PO's 01:39 relative-time correction row supported and sharpened: the day of a typed time is **derivable from the visit's neighbouring events**, so CGR-200's day choice is needed only when the rule finds no or two candidates (AUT-106, medium); no `high` finding, no issue

**Read:** `recovery/main` at `29e54ec` (since review 50 at `78cf9e4`): journal files 2026-11-12-2039-po to 2026-11-13-0139-po (with 2135-cra, 2220-po, 2234-eng, 2320-cra, 2323-lca, 2349-uxa, 0012-po, 0021-lca, 0129-cra); `FOUNDER_DECISIONS.md` v22 (FE-072); `NEXT_CAPABILITY.md` *Active now* (01:39) and the challenge rows of 22:27, 22:39, 23:39, 00:39 and 01:39; `FE-070_LIEFERUNG_1B.md` §7 (Lieferung 4 scope: «drei priorisierte Differenzierungsideen mit Validierungsschritt»). Merged since: #1143 and #1151 (SAFE-D11 and follow-up, migrations 0125, 0126), #1147 (my review 50) and role and PO PRs to #1159. Open PRs: #1087 (STG1), #1084 (dependabot), #3 (D-8): no finding. **Code read:** `correct_visit_time` (0008:94-120: future bound and the effective neighbour times), `field-client.tsx:880-905` (the form puts «HH:MM» on the Zurich date of the recorded tap), `features/field/time.ts:156-179`. Open `automation` issues #912, #940, #1030: only milestones added (PO 23:11), content unchanged.

**Measured versus estimated:** nothing in this section is a measurement. Code reads and estimates are labelled. I ran no tests and read no database. **Contradiction check (README rule 10):** none with `FOUNDER_DECISIONS.md` v22. FE-072 (7) asks for «vorausschauende KI-Planung» and «Sprach- und Diktaterfassung»; D-35 rule A (no client or staff data to any AI service) stays in force and FE-072 does not lift it. AUT-107 and AUT-108 keep both: the planning idea is built at stage 0 without a model, and dictation is prepared on synthetic input only. Recorded so the PO can put the reading to the founder in Lieferung 4. **Documentation versus code (CLAUDE.md):** none new; CGR-200's code reading (`field-client.tsx:885`) is confirmed by my own read. **Task adjustment (README rule 11):** the PO notified `aia` «nothing new» at 00:39 and 01:39, but FE-072 (7) makes innovation a core mandate for Lieferung 4 (17 November), the same day my weekly map v4 is due. This run therefore prepares the `aia` part of Lieferung 4 from map v3 and the measured act counts (§2), and reviews the new challenge rows (§3). Map v4 stays due 2026-11-17.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-106 | Visit time correction F3 (step Visit), the nurse on /field; PO challenge row 01:39 and CGR-200 | **IMPLEMENTED (code):** the form takes «HH:MM» and puts it on the Zurich date of the recorded tap (`field-client.tsx:885`, `zurichLocalToIso(zurichDate(recorded_at), time)`). The database already knows the only interval the true time can lie in: it refuses a time after now + 1 min (0008:94) and one before the previous or after the next event's **effective** time (0008:111-120). Across midnight the form's guess is outside that interval, so the true time is refused, or for a first or last event (one neighbour only) is stored 24 h off (CGR-200). CGR-200 (a) remedies this by letting the nurse choose or see the day: one more decision per correction, also on the ordinary daytime case | **Rule, then the person only for the exception.** (1) The form computes the candidate instants of the typed «HH:MM» on the tap's Zurich date and the day before and after, and keeps those inside [previous effective time, min(next effective time, now)] from the timeline it already has. (2) Exactly one candidate: it is used, and the full date and time are shown before saving («Do 12.11. 23:50»), as CGR-200 (a) asks. (3) None or two (a visit longer than a day, or a first or last event with only one bound and two fitting days): the nurse picks the day; never a silent guess. (4) The PO's relative entries («vor N Minuten», «zur Zeit von» a neighbouring step or the planned start) need no day at all and stay as proposed; the rule makes the «HH:MM» fallback safe. No length bound is set (UNKNOWN, Clinical Owner); the database check is unchanged (it stays the backstop); F3 reason rule and original record unchanged (CR-206) | L | stage 0; PO (B4 acceptance with CGR-200), `uxa` (390 px, how the derived day reads), `cra` (documentation trust of a derived day), `eng` how | pinned-clock e2e: visit 23:30-00:30, correcting the end to «00:10» saves 13.11. 00:10 with no day question, and correcting the start to «23:40» saves 12.11. 23:40; daytime correction asks no day; share of corrections in which the day was asked (per organisation and month; expected near 0 outside visits longer than a day); corrections stored more than 12 h from the tap (target 0 unless chosen) | medium | report only |
| AUT-107 | Planning and cover (steps Planning, Team self-organisation), the team; FE-072 (7) «vorausschauende KI-Planung», Lieferung 4 | **IMPLEMENTED:** PLAN3 proposes today's day plan within QUAL1; ABS1 records absences; QUAL1 knows evidence and delegation end dates; ORD0 knows order ends; series know future visits. **OPEN:** nothing looks ahead across them; cover is found on the day (map v3 rank 6: «calls to find cover», CGR-160: an uncovered visit notifies nobody), and a lapse removes a member from visits only when it happens (QUAL1-22). **A learned demand forecast cannot be validated in Phase A:** there is no real history, and a model trained on the synthetic seed learns the seed generator; its accuracy figure would be an artefact (estimate of the risk, not a measurement) | **Eliminate surprise by projecting recorded facts (rule, kind `rule`, stage 0):** a 14-day **gap forecast** per team: days on which planned visits need more qualified members than are present (series × ABS1 × QUAL1 at activity level, AUT-104's team answer), members whose evidence or delegation ends before a planned visit (QUAL1-22), orders ending before their series (ORD0-C3), care-plan reviews falling due (AUT-76). Each line names the visit, the missing fact and the date it becomes a gap, and offers the existing act (cover request, renewal, review visit); nothing is planned by the forecast. The window length is the team's setting within an organisation default (no clinical number). A learned forecast (demand, sickness) stays a **later-stage hypothesis**: only after real, approved history exists (Phase B, D-35 later stage, owner) and with an evaluation the Clinical Owner and `lca` accept; never per-person sickness prediction | L | stage 0; PO (block placement: B3/PLAN4 cover, proposal), `cra` (whether a forecast gap that reaches «today» is P2, CGR-160 (3); UNKNOWN), `lca` (absence data inside the team scope only), `uxa` (team view) | on the synthetic seed with injected absences and lapses: share of uncovered visits first visible ≥ 72 h before the visit (target: all injected ones) against today (visible on the day); cover requests made on the visit day per 100 visits, per team and month; acts per resolved gap (AUT-88 counter); never per person | medium | report only |
| AUT-108 | Documentation (step Documentation), the nurse; FE-072 (7) «Sprach- und Diktaterfassung», agent A7 | **PLANNED:** A7 (the nurse's own dictation → proposed structured entry, G) waits for D-35 later stage, FE-051 pattern 4 (own model in Swiss hosting, AIO1, M8) and D-34. **Gap (OPEN):** any free-text field in NAVORA also accepts the phone's own keyboard dictation. That speech is processed by the phone maker's service, possibly off the device, outside NAVORA's ledger, provenance and stop rule. A web app cannot reliably switch keyboard dictation off. In Phase A (synthetic only) this has no consequence; with real data it is client content reaching an AI service NAVORA did not choose, which D-35 rule A may or may not cover (UNKNOWN: `lca`) | **Two steps, no provider chosen:** (1) **Before Phase B (`lca`, policy, no code):** decide whether keyboard dictation in client fields is allowed, and if not, how organisations enforce it (device management, onboarding rule); NAVORA states the answer in its terms of use; nothing is invented here. (2) **Phase A preparation of A7 on synthetic input only:** an evaluation set of dictated notes written and spoken by the project team about synthetic clients (no real speech, no client present), the AIG1 ledger and §8 controls (source span per value, «nicht gefunden» explicit, no accept-all on safety fields), and the AUT-88 counter, so the claimed gain is measured before any real use. Standing limits: the nurse's own dictation only, outside the client's presence or with consent of everyone present; no recording of a conversation; audio not kept after transcription (proposal for `lca`) | G (transcription, adviser to confirm); L for step (1) | stage 0 for (2) on synthetic input; real use stage 2 or later (owner, D-35, D-34, Clinical Owner); `lca` (1) | (1) answered by `lca` before any gate «released for real persons and data»; (2) correction rate per field and seconds per entry against typed entry on the same synthetic notes, per agent and field, never per person | medium | report only |
| AUT-109 | Relatives (steps Visit, Quality), the team and the client's relatives; FE-072 (7) «vertrauensvolle Angehörigenkommunikation» | **OPEN:** no relative-facing view exists; relatives call the team or Operations for «kommt heute jemand?», «wann?», «wurde der Einsatz gemacht?». Frequency in Swiss home care: UNKNOWN (no source read; the synthetic seed cannot answer) | **Eliminate the routine call through the care graph, no AI:** a consented relative view derived from facts already recorded: next visit window, «heute erledigt» yes or no, a change of the planned window, the team's contact. No clinical content by default; anything beyond is `cra`'s and the client's choice. No AI draft of messages in Phase A; an AI-drafted message with clinical content would be H. Consent and representation are **unresolved** (`lca` 00:21, CGR-199 (5), D-9 question 1) and bind any brief | L | stage 0; PO (Lieferung 4 platform part «Angehörige»), `lca` (consent, representation), `cra` (content), `uxa` | in Phase A: relative-view facts equal the team's facts in every synthetic run (e2e); in the pilot: inbound relative calls per 100 visits per team and month, if the team chooses to count them (UNKNOWN whether countable without a new act) | low | report only |

### 2 `aia` input for Lieferung 4: three differentiation ideas (FE-072 (7))

Ranked by direct-care time recoverable at team level (map v3 ranks with the measured act counts of reviews 46 and 48; **estimates, not measurements**). Each idea is buildable or provable at stage 0 in Phase A; nothing needs client or staff data at an AI service (D-35 rule A).

| # | Idea | Why it beats an agency or Spitex overhead | What Phase A builds or proves (stage 0) | Validation step | Later stage (not proposed now) |
|---|---|---|---|---|---|
| 1 | **Team without an office: gaps seen before they happen** (AUT-107, with POOL1/A13 for cover across teams) | an agency fills a gap after it appears, by phone; here the team sees it days ahead and fixes it itself, and pooled cover replaces the agency call | gap forecast as a rule over series, ABS1, QUAL1, ORD0, care-plan reviews; existing acts only | synthetic run with injected absences and lapses: all gaps visible ≥ 72 h ahead; cover requests on the day fall; acts per resolved gap | learned demand forecast only on real approved history (Phase B, owner) |
| 2 | **Documentation by speaking, confirmed value by value** (AUT-108, A7; AUT-54 scope) | the largest administrative block per visit (map v3 rank 2, W3 on the ward) shrinks to confirming proposed values; no scribe, no second review | evaluation harness on synthetic dictated notes; ledger and §8 controls; keyboard-dictation policy question to `lca` | correction rate per field and seconds per entry against typing, on the same synthetic notes; the claim is dropped if typing is not slower | real speech only at stage 2 or later, in own Swiss hosting (FE-051 pattern 4), with D-34 and the Clinical Owner |
| 3 | **Relatives informed by the record, not by phone** (AUT-109) | an office answers relatives' calls; here the facts answer them, and the team is not interrupted | rule-derived relative view on synthetic data; consent and representation as `lca` conditions | e2e: the relative view equals the team's facts; no clinical field shown by default | message drafts only after `cra` content rules; AI drafts with clinical content are H |

Not proposed as differentiation: any score or rank of teams (AUT-103), AI triage of P1 signals, per-person measures, a general copilot. For the ward (B9) the largest driver remains the reassessment cycle (map v3 W1), which needs D-36 and D-37 before any idea is real.

### 3 Challenge rows and packages read

- **PO 01:39 (relative-time correction):** supported; AUT-106 adds the rule that makes the «HH:MM» fallback safe and removes most day choices.
- **PO 00:39 (visits across midnight):** supported. The measure «acceptance runs lost to time guards» is the right one; a pinned-clock test removes the guard as administration on acceptance (CGR-198). Billing day UNKNOWN (`lca`).
- **PO 23:39 (team-to-team hand-over):** supported as the eliminate step (no central re-dispatch); the measure «days without a current team after a hand-over request» is team level. No finding.
- **PO 22:39 and 22:27 (readiness gaps shown to the referrer):** supported; they are AUT-102's controls moved to where the fact is known. Keep «unbekannt» a valid answer (the PO's own condition).
- **PO 00:12 (watcher labels #968 `active`):** supported as a control-health finding (A6): a computed label that contradicts *Active now* is a monitor reading the wrong source; the PO's proposal (read *Active now*) is the leaner fix.
- **B13 «Geschäftsmodell-Plattform» (PROPOSED by the PO):** POOL1 (A13, rule, stage 0) sits there; supported as placement, no finding. Founder confirmation open.
- **SAFE-D11 follow-up (#1151, migration 0126):** the exception detail from the stored reason text removes a translation step for Operations (UXR-181); no automation finding. Acceptance waits for daytime evidence (CGR-198).

### 4 AI readiness and stage tracking

- No delivered item since review 50 proposes, drafts or ranks. PLAN3 and AIG1 controls unchanged.
- **Stage 1 entry conditions:** unchanged (D-41 OPEN; D-2 hosting OPEN; AIO1 PLANNED, M8). FE-072 lifts none of them.
- **Stage 0 work that FE-072 (7) can use now:** gap forecast (AUT-107), A7 evaluation harness on synthetic input (AUT-108 (2)), relative view as rule (AUT-109).

### 5 Closed

None.

### 6 Top bottlenecks (estimates from map v3 with the measured act counts; not time measurements)

Unchanged from review 50: 1. Documentation per visit and per shift (B6; Lieferung 4 idea 2). 2. Intake: 23 of 75 product acts (AUT-102). 3. Planning and cover (AUT-91; Lieferung 4 idea 1). 4. Assessment and care plan. 5. Order and assessment chasing. 6. Qualification and delegation upkeep. 7. Billing preparation. Direct-care time per bottleneck: as in map v3 (estimates); map v4 on 2026-11-17.

### 7 To the PO

- §2 as the `aia` part of Lieferung 4 (three ideas with validation step), with the reading of FE-072 (7) under D-35 rule A stated so the founder can object.
- AUT-106 into the B4 row with CGR-200; AUT-108 (1) to `lca` before any real-data gate.

---

## 2026-11-12 20:20 CET · aia review 50: the `aia` input the PO asked for Lieferung 3 (14:39, «AI role in matching»), as a matching draft in the design order: eligibility is a versioned rule with a reason per criterion, the offer goes to all eligible teams at once, and **no AI orders teams** in Phase A because the parallel offer has no reader for an order (AUT-103, medium, challenge to the sketch line «Die KI erläutert und ordnet nur unter den Geeigneten»); the offer and «Fall übernehmen» check a membership label, not QUAL1 evidence, so a team can take a case no member may serve and learns it only at planning (AUT-104, medium, into B1.2); the «Wir prüfen» signal (B) supported with a measure that cannot rank teams (AUT-105, low); SAFE-D11, B1.1 cut, B1.1b readiness tiers and the 16:39 and 17:39 challenges supported; no `high` finding, no issue

**Read:** `recovery/main` at `78cf9e4` (since review 49 at `4891ac3`): journal files 2026-11-12-1439-po to 2026-11-12-1739-po (with 1545-po, 1551-uxa, 1620-lca, 1729-cra); `FOUNDER_DECISIONS.md` v20 (FE-070) and v21 (FE-071); `FE-070_LIEFERUNG_1.md`, `FE-070_LIEFERUNG_1B.md` (§3 to §5), `FE-070_LIEFERUNG_2.md`; briefs `SAFE-D11.md` (approved 15:45, amendments to 17:39) and `B1.md` (draft, B1.1 and B1.1b); `specs/B1.md` (offer card and «Fall übernehmen», 405-450). Open PRs read as proposals: `eng` #1143 (SAFE-D11, head `7e191ec`), #1133 (Δ11 reproduction, do not merge), `uxa` #1146. My #1132 was merged. **Code read:** `team_offers` (0086:183-216), `request_offered_to_team` and `set_first_refusal` (0034:125-221), `open_matching_if_ready` (0034:171-202), `private.required_qualification` and `private.team_has_registered_nurse` (0017:301-310), QUAL1 part 2 header (0121:1-40). Open `automation` issues: #912, #940, #1030 (unchanged).

**Measured versus estimated:** nothing in this section is a measurement. The act counts cited are the measured BD tables of reviews 46 and 48; everything else is a code reading or an estimate and is labelled. I ran no tests and read no database. **Contradiction check (README rule 10):** none with `FOUNDER_DECISIONS.md` v21. FE-070 (3) asks that AI «nachweislich» take over administration in matching; AUT-103 does not contradict it: the administration removed in matching (searching, phoning, a person choosing a team) is removed by the rule and the parallel offer, and the founder's own condition «kein Ausgleich durch Match-Score» is kept strictest by having no score. Recorded so the PO can put it to the founder in Lieferung 3 if it reads otherwise. **Documentation versus code (CLAUDE.md):** one: the offer card's «✓ Qualifikation» (spec B1 item 7) is a membership label (`team_memberships.qualification`, 0017:310), not QUAL1 evidence (AUT-104). Documented here, nothing changed. **Task adjustment (README rule 11):** the PO asked `aia` at 14:39 for the AI role in matching for Lieferung 3 (due Monday 16 November 2026); this run answers it first (§2). The bottleneck map is not due (2026-11-17).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-103 | Matching (step 3), the PO's target sketch (Lieferung 1b §4 step 3; Lieferung 1 confirmation 3): «Die KI erläutert und ordnet nur unter den Geeigneten» | **PLANNED (sketch, not a brief).** The same sketch sends the offer **at the same time to all eligible teams**, and the first binding commitment closes it for the others (Lieferung 1b §4 step 4, §5 «Parallele Angebote»). In that model **nobody reads an order of teams**: no requester chooses among teams, no offer is sent in sequence, and each team sees only its own offers. **IMPLEMENTED:** the only order today is the order of offers in one team's list (urgency, deadline, created; 0086:214), and the only preference among teams is RET1's first-refusal window for the previous team (0034:125-161), a deterministic continuity rule with a window from the organisation's settings. An AI order would therefore add a model, a ledger entry per offer, an evaluation and a stop rule (§8 controls) for an output with no consumer, and a visible rank of teams is the brokerage role FE-070 (1) keeps NAVORA out of | **Eliminate the ordering step from the target model; keep explanation as a rule.** (1) Eligibility is a versioned deterministic rule; each criterion is shown as ✓ checked, ✗ not met or ○ not checked, never as a number (the spec's item 7 pattern). (2) The offer goes to every eligible team at once (IMPLEMENTED for region; B1.2 for the rest). (3) The only preference among teams stays RET1 continuity, a rule whose window the Clinical Owner may change (CGR-196). (4) **No score of any kind** among teams, also none that only «explains», because a shown score reads as a recommendation. (5) If a later model sends offers in sequence or lets a requester choose (not planned), an order is a new brief with `cra` (continuity versus speed), `lca` (brokerage) and the founder; until then «KI ordnet» is struck from the sketch. AI in matching sits at the edge instead (§2: drafting structured facts from a referrer's text for a named confirmer, stage 2 or later, A8, never deciding eligibility) | L | stage 0; PO (sketch wording for Lieferung 3), founder only if FE-070 (3) is read as requiring an AI order; `lca` informed (brokerage) | the explanation is complete: every offer card and every «kein geeignetes Team» exception names each criterion with ✓, ✗ or ○ (e2e on the synthetic seed); count of AI-ordered outputs in matching: 0 | medium | report only |
| AUT-104 | Matching and «Fall übernehmen» (steps 3 and 4), any member of an offered team; then planning by the team | **IMPLEMENTED (code):** the offer and the acceptance test qualification at team level as «the team has a member whose membership label is `registered_nurse`» (`private.team_has_registered_nurse`, 0017:308-310; read by `team_offers` 0086:212 and `request_offered_to_team` 0034:218), and only when the case needs a registered nurse (`private.required_qualification`, 0017:301-306: needs assessment not done or a medical order present). **QUAL1** (0120, 0121, simulation organisations) checks evidence, delegation and the activity matrix **only when a member is made responsible for a visit and at visit start**. So a team whose only registered nurse's evidence has lapsed, or whose members may not perform an activity the case needs, still sees the offer, can tap «Fall übernehmen», becomes the case's team, and learns at the first planning attempt (`qualification_not_allowed`) that nobody may serve it. Safety holds (the backstops refuse the visit), but the case now has a team that cannot care for it: the search is closed, no other team sees it, and the gap surfaces as planning trouble instead of «kein geeignetes Team» (an estimate of frequency: UNKNOWN; on the synthetic seed it can be built) | **Rule at the two moments FE-070 (3) names, from facts that exist then:** (1) at the offer, eligibility uses the same QUAL1 answer the planning paths use, at team level: «at least one member, with access open, for whom `qual_may_perform` holds for every activity the case already names», with ○ «nicht geprüft» for activities not yet known; never the membership label alone in a simulation organisation. (2) At «Versorgung zugesagt» (B1.2, Lieferung 1b §5) the same check runs again and refuses with its reason; a team that fails sees why, other teams keep the offer. Which activities are known at offer and at commitment (referral services versus the matrix's activities, before the needs assessment) is **UNKNOWN**: `cra` names the mapping, nothing is invented here. Capacity stays out of this finding (B2 core). Place in **B1.2**, after the B2 qualification core, where the PO already put the commitment check; the spec's «✓ Qualifikation» label is corrected to say what is checked until then (`uxa`) | L (rule; the matrix content is G, PROPOSED, `cra`) | stage 0; PO (B1.2), `cra` (activity mapping, QAM PROPOSED, D-27), `uxa` (label), `eng` how | pgTAP on the synthetic seed: a team whose only `registered_nurse` member has lapsed evidence does not see the offer and cannot accept it; a team with a member who may perform every named activity does; count of cases accepted and then refused `qualification_not_allowed` for every member at first planning (team level, target 0) | medium | report only |
| AUT-105 | «Wir prüfen» signal, option (B) (Lieferung 1b §5; B1.2), any member of an offered team | **PLANNED (recommendation, not built).** One optional tap that shows other teams «1 Team prüft» without a lock; expires after half the remaining deadline (derived, no new number); never a reservation for urgent or discharge cases. The PO's switch to (C) depends on «häufige Doppelprüfungen» | **Supported** as the leanest option: one optional tap, no lock, no approval, no new deadline. Two additions so it stays light: (1) define the measure so it can be counted from events and never ranks teams: «share of offers on which two or more teams set the signal and the first commitment came from a team without it», per organisation and month, never per team or person; (2) the signal is never read by any team view, fee, measure or matching rule as responsiveness (no «Team X prüft oft und sagt selten zu»); an expiry hint has no consequence, as the PO wrote | L | stage 0; PO (B1.2 measure), `uxa` (signal text), `eng` how | the measure in (1) on the synthetic seed; pgTAP: no reader outside the offer views selects the signal | low | report only |

### 2 Matching draft for Lieferung 3: the role of AI (answer to the PO 14:39)

Written in the design order of my brief. Status per line. No clinical, legal or tariff rule is set here; QAM v0.1/v0.2 stays PROPOSED (D-27).

| Step | What removes the administration | Status | Who confirms | Level, stage, gate |
|---|---|---|---|---|
| 1 Eliminate through the care graph | The requester's structured facts are the offer's facts; nobody retypes them for the search (AUT-102 (1), CGR-193 (4b)). The offer title comes from structured facts, not free text (B1.1b). | PLANNED (B1.1b) | – | L, 0; `lca` minimisation |
| 2 Rule: who is eligible | Versioned rule per criterion: region (from the list, B1.1), team active, activity-level qualification, evidence and delegation through the one QUAL1 answer (AUT-104), capacity (B2 core). ✓, ✗ or ○ per criterion, never a score (AUT-103). | region and active IMPLEMENTED; RN label IMPLEMENTED (coarse); QUAL1 at team level PLANNED (B1.2) | – (a rule decides nothing about care; it only withholds offers) | L (matrix G, `cra`), 0 |
| 3 Rule: who gets the offer | Every eligible team at once; RET1 first refusal for the previous team as the only preference. | IMPLEMENTED (region-level); RET1 IMPLEMENTED | – | L, 0; CGR-196 (Clinical Owner) |
| 4 Rule: who may commit | «Versorgung zugesagt» after the rule check again, by a member the team's rules allow (default: every member). | PLANNED (B1.2) | the committing member, by name in the audit row | L, 0; `lca` (contractual meaning) |
| 5 Monitor | «kein geeignetes Team» (`candidates_exhausted`), «Angebot überfällig», Δ11 (SAFE-D11), «dringlich, noch keine Zusage», requests older than their deadline (B1.1 P3). Operations sees only these and never assigns (OPS1). | IMPLEMENTED (first three, SAFE-D11 in review); PLANNED (last two) | – | L, 0; P1 or P2 for urgent gaps: `cra` |
| 6 Rule inside the team | Who of the team does which visit: PLAN3 day proposal and cover proposals within QUAL1, confirmed line by line (AIG1). | IMPLEMENTED (simulation organisation) | the team member named by the team's rules | L, 0 |
| 7 AI at the edge | (a) Structured facts and safety-alert proposals from a referrer's free text or a discharge letter, for a named confirmer in the receiving team (A8). (b) Nothing else: AI never decides eligibility, never fills a missing qualification, never ranks teams, never commits. | not proposed now: A8 is H and real referral text is client data (D-35 rule A) | the receiving nurse, value by value (§8) | H, stage 2 or later; Clinical Owner, D-34, D-35, `lca` |
| 8 People for judgement | The team decides whether to take the case; the Clinical Owner sets the windows and priorities; the requester answers missing facts directly (Lieferung 1b §4 step 2). | – | – | – |

**What to tell the founder in one line (proposal for the PO's wording):** in Phase A the matching that removes work is rules plus a parallel offer, with no AI model anywhere in it; the place AI will later remove work is turning a referrer's unstructured text into facts a nurse confirms, not choosing a team.

**Direct-care time (estimate, labelled):** matching itself costs a team little today (one tap to take, measured in BD row 3); the recoverable time is upstream (intake, AUT-102: about 23 of 75 product acts) and downstream (a case taken by a team that cannot serve it, AUT-104: a re-search and its coordination). No number is claimed for either until B1.2 runs on the seed.

### 3 Review of the items placed since review 49 (automation and challenge duty)

- **SAFE-D11 (#1143, brief approved 15:45):** supported. A rule (a ready case without a team has a search) plus a derived exception that assigns nothing; its AI leverage section is right. The `eng` finding 1 (no screen completes a reopened, not-ready case) and the PO's placement in B1.1b with the requester completing the facts, not an Operations form (17:39), match AUT-102. CGR-194 as an acceptance condition and CGR-195 as a known gap: no step added for a team. No finding.
- **B1.1 cut (FE-071 (4), Lieferung 1b §3.5):** supported. The rejection reason is one choice from five with text only for «Anderer Grund», kept because nothing is deleted and the audit needs it; the age display and the P3 exception after the existing deadline are monitoring, not a new step; «erfasst durch Operations im Auftrag von <Stelle>» makes AUT-102's measure (a) countable. Rückfrage deliberately not built through Operations: supported (it would be the intermediary role).
- **B1.1b readiness tiers (Lieferung 1b §3.1) and the PO challenge 14:39 (why insurer before an offer):** supported; it is AUT-102 step (3) per order type. The strict default until `cra` and `lca` answer (all six items block) is right: loosening first would be an unchecked rule.
- **PO challenges 16:39 and 17:39 (why a reopened case waits for Operations):** supported; the PO's code reading (a team member may reopen its own case, 0024:189-197) is cited from the PO journal, I did not re-read it; the direction (the requester completes the facts, no Operations form) is AUT-102's.
- **Lieferung 1b §4 «Damit die Phase-A-Erfassung nicht zur dauerhaften Vermittlungsstelle wird»:** supported; the measure «share of requests entered or touched by Operations» is the AUT-102 measure (a), now with the data-model split that makes it countable.
- **Lieferung 1b §4 step 3, «KI ordnet»:** AUT-103.
- **Lieferung 1b §5 «Wir prüfen» (B):** AUT-105.
- **FE-070 Lieferung 2 (business model, B1 critique):** read; the fixed monthly team fee with no commission removes any fee incentive tied to entries or hours (consistent with AUT-82). No step for a nurse. No finding.
- **Challenge check:** no item placed since review 49 adds a step, approval, role or field without a care benefit. The «KI ordnet» line adds complexity without a reader (AUT-103) but is a sketch, not a brief, so it is `medium`.

### 4 Status of open findings changed by this run

| AUT | Status | Evidence |
|---|---|---|
| AUT-103, AUT-104, AUT-105 | new, open | §1 |
| AUT-100, AUT-101, AUT-102 | placed by the PO 14:39 (rows 08:39, B4 row, «Fall eröffnen» row); open until built | `NEXT_CAPABILITY.md` rows, journal 14:39 |
| AUT-54, AUT-61, AUT-74, AUT-76, AUT-78 to AUT-86, AUT-91, AUT-94 to AUT-99 | open, unchanged | – |

Closed: none.

### 5 AI readiness and stage tracking

- No delivered item since review 49 proposes, drafts or ranks (#1143 derives an exception; #1133 is a test). PLAN3 ledger, AIG1 register and stop rule unchanged.
- **Stage 0** stays the only stage in force (D-35). Stage 1 entry conditions unchanged: D-41 model path OPEN (owner). The matching draft (§2) needs no stage above 0 until step 7, which is H and stage 2 or later.

### 6 Top bottlenecks (estimates from map v3 with the measured act counts; not time measurements)

1. Documentation per visit and per shift (not yet in the measured run; B6). 2. Intake: 23 of 75 product acts (31 %); B1.1 makes the Operations share countable, B1.1b and AUT-102 remove most of it on complete referrals (estimate). 3. Planning and cover (AUT-91: −2 per hand-typed slot). 4. A case taken by a team that cannot serve it (AUT-104; frequency UNKNOWN). Map refresh due 2026-11-17.

---

## 2026-11-12 14:25 CET · aia review 49: the PO's three questions to `aia` answered: the departure tap is **already optional** in code (a `planned` card offers «Einsatz starten»; `planned → started` allowed), so the three taps are the BD spec's path, not a product cost (AUT-100, low); AN2 counts a no-show after departure as `started_late` because it classifies the first event, and after the B4 DOOR1 change a direct no-show would fall into `other` (AUT-101, low: classify without `departed`); «Fall eröffnen» by hand, 23 of 75 measured acts, as a rule with the four CGR-193 controls moved to the form and a person only for exceptions (AUT-102, medium); CGR-191 (5), NA-1 to NA-5, BD-7, L-3 row supported; no `high` finding, no issue

**Read:** `recovery/main` at `4891ac3` (since review 48 at `742f694`): journal files 2026-11-12-0824-lca to 2026-11-12-1139-po; brief BD amendments 08:39 to 11:39 (BD-7), J5 08:39, ORD0 08:39 and 09:39; `NEXT_CAPABILITY.md` challenge rows 08:39 (departure tap), 09:39 (B4 «nicht erreicht»), 11:39 (L-3). On their open branches (not merged, read as proposals): PO #1129 (journals 12:39, 13:39, 13:44; challenge row 12:39 «Fall eröffnen»; `FOUNDER_DECISIONS.md` v19 FE-068, FE-069; `docs/product/specs/`), `cra` #1130 (CGR-191 (5), CGR-193), `uxa` #1126 (NA-1 to NA-5, M-1 to M-4, UXR-165 to UXR-168), `lca` #1128, `eng` #1127 (BD-7, test only). **Code read:** `src/features/field/rules.ts` 51-90 (`fieldActions`), `src/app/(protected)/field/visit-lifecycle.tsx` 54-55, migration 0094 101-112 (transition table), 0081 75-110 (`working_day_proposal`), 0058 25-45 and 440-475 (AN2 measure 8), 0089 header (VIS1), 0013 227 and 289 (`convert_partner_request`), `tests/e2e/durchgang-ambulant.spec.ts` 123-140 and 195-214. Open `automation` issues: #912, #940, #1030 (unchanged).

**Measured versus estimated:** act counts are the measured BD tables of reviews 46 and 48 (CI, synthetic seed); everything else is a code reading or an estimate and is labelled. I ran no tests and read no database. **Contradiction check (README rule 10):** none with `FOUNDER_DECISIONS.md` v18 on `recovery/main`. v19 (FE-068, FE-069) is on the unmerged PO branch; the PO asks the owner to confirm its narrow FE-069 reading, so I read FE-069 as proposed, not in force. **Documentation versus code (CLAUDE.md):** one: the 08:39 challenge row says «each visit costs three state taps»; the code offers start directly from `planned` (AUT-100). Documented here, nothing changed. **Task adjustment (README rule 11):** the PO asked `aia` three times (08:39, 10:39, 12:39) for input; this run answers all three before anything else. The bottleneck map is not due (2026-11-17).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-100 | Visit (step 5), the nurse on `/field`: answer to the PO challenge 08:39 «why does the nurse tap «unterwegs» before every visit?» | **IMPLEMENTED (code):** the departure tap is optional. `fieldActions("planned")` returns `["depart", "start"]` (`field/rules.ts` 61-66), so a `planned` card shows «Losfahren» **and** «Einsatz starten»; the database allows `planned → started` (0094:110). The minimum is two state taps (start, end), not three. The BD spec taps all three (`durchgang-ambulant.spec.ts` 131-134), so the act table counts 3. **The only place the tap is forced today** is «Klient:in nicht angetroffen» (`canNoShow` needs `on_the_way`, `visit-lifecycle.tsx` 55; 0072:104), which the B4 «nicht erreicht» row with CGR-191 (5) removes. **What the tap buys, automatically, when a nurse uses it:** (a) a `travel` segment in her WORK1 working-day proposal (0081: `departed` → kind `travel`), so travel time is not typed; (b) the en-route monitor `visit_stuck` (0038); (c) the team's «unterwegs» view, which lets colleagues see who is out without a call; (d) CR-051 keeps an `on_the_way` visit with its member on release. Without it, no safety signal is lost before the start: `visit_overdue` stays open while the visit is `planned` (0038, `eng` 10:13) | **Keep as is: optional, no change to the product** (nothing to eliminate; it is already a choice, and the four uses above are automation the team gets for one tap). **Do not derive travel from gaps** between visits: a gap may be a break or private time, so a derived «travel» segment would be an invented fact in a record the member confirms, and any tariff use is FE-060. **Rule for the BD counter (test code, with AUT-99):** tag the departure act `optional`, so the per-visit minimum reads 2 and the founder does not read 3 as the product's cost. **Measure replaced:** the 08:39 row proposes «how often «unterwegs» is tapped later than the start»; that cannot happen (the state machine allows no departure after a start). Use instead: share of started visits with a prior `departed` event, per team and month (team level only, never per person) | L | stage 0; `eng` (counter tag), PO (row text); `cra` (whether an en-route signal is needed for the nurse's own safety: UNKNOWN, Clinical Owner, D-28, unchanged) | BD row 5 minimum state taps per visit (code reading: 2; shown as 2 + 1 optional); share of started visits with a departure, per team (pilot; no target, it shows whether teams value the travel segment) | low | report only |
| AUT-101 | AN2 pilot measure 8 (`absence_past_visit_end`): answer to the PO question 10:39 «why does a client not reached count as a late start?» | **IMPLEMENTED (code, 0058 25-45, 440-475):** the measure takes past `planned` visits flagged when a member's absence is recorded (CGR-32) and classifies **the first visit event after the recording**: `departed` or `started` → `started_late`, `cancelled` → `cancelled` / `cancelled_without_mark`, a move → `moved` / `moved_before_capture`, none → `still_open`, else `other`. It answers «was a flagged visit picked up, and how», not «how did the visit end». A no-show is today always preceded by `departed` (0072:104), so it counts as `started_late`. The door outcome itself is not lost: it is the `no_show_open` exception and the SIG1 signal (0024:531, 0060:176), which are the safety path; AN2 is a pilot hypothesis, never a safety monitor (no P1 triage). **Gap after B4 (PLANNED):** once «nicht erreicht» is allowed from `planned` (B4 row, CGR-191 (5)), a direct no-show's first event is `no_show`, which falls into `other`: a visit that was picked up would read as unexplained | **Rule (one line in the CASE, no new measure):** classify by the first event **other than `departed`**: `started` → `started_late`; `no_show` → new ending `no_show`; `cancelled` and moves as today; only `departed` and nothing after it → `started_late` (someone set off). This keeps «picked up» separate from «not reached», with and without the departure tap, and needs no new data. Place it in the B4 brief with the DOOR1 change (AN2 is not the active block; BD-6). pgTAP: three flagged visits, (i) `departed` → `no_show` → `no_show`, (ii) `planned` → `no_show` → `no_show`, (iii) `departed` → `started` → `started_late`. Endings list (0058:475) gains `no_show`; words in the AN2 view `uxa`'s | L | stage 0; PO (placement B4), `eng` how; `cra` informed (H-01 context; no care rule is set: the measure only counts) | the three pgTAP cases; on the synthetic seed: flagged visits ending `other` (target: only those with an event the list does not name) | low | report only |
| AUT-102 | Intake (step 1), Operations: «Prüfen und in Fall überführen», then «Fall eröffnen», before any team sees the search (PO challenge row 12:39; `cra` CGR-193; `uxa` UXR-165) | **Measured (BD act table, reviews 46 and 48):** intake is the largest measured share: 23 of 61 product acts at baseline, 23 of 75 after #1109 (31 %), 18 of them inputs. **IMPLEMENTED (spec 195-214):** Operations types the referral (title, need, services, save), opens it again («Prüfen und in Fall überführen»), types 10 more fields (first and last name, municipality, canton, insurer, insurance type, order status, order valid until, start, hours per week), ticks consent and taps «Fall eröffnen». `convert_partner_request` copies `request_title` into the case's `bedarf` and does not carry `need_summary` (0013:227, 289; CGR-193 (4b)). Today one person types both forms in the run; whether partners enter referrals themselves in Phase B is OPEN | **In the design order:** (1) **eliminate the transcription** (independent of automation): the referrer's need text goes to the case (CGR-193 (4b), already placed first in the intake block by the PO 13:39) and the referral's services prefill the care-plan choice (AUT-96). (2) **One form when Operations enters the referral itself:** referral and case fields in one form; «Fall eröffnen» is its save. Removes the second open and save and the retyped title (estimate −3 of 23 acts). (3) **Rule for complete referrals:** a deterministic completeness check opens the team search without an Operations act when every `case_readiness` item is met (0073) **and** the four CGR-193 controls are met where the data are entered: (1) identity fields required; (2) consent confirmed by the person who enters it (who and how: `lca`, CGR-193 (2), UNKNOWN); (3) the question «bereits Klient:in bei uns?» answered explicitly by that person, never by automatic matching (H-05); (4) the referral's structured facts are the form's fields, and the free text travels to the case. (4) **Monitor:** a referral the rule cannot open (a missing item, «unsicher» on the returning-client question, a safety alert to set) appears in Operations' list with the missing item named; UXR-165's status line serves both paths. (5) **AI at the edge, later only:** proposing structured alerts from the referrer's free text for a named team confirmer is stage 2 or later (real referral text is client data, D-35 rule A); not proposed now. No care rule is invented: whether a person must check every referral stays UNKNOWN (`cra`: none known; Clinical Owner, `lca`) | L (intake form and rule); the alert text is G content entered by people | stage 0; PO (intake block after BD), `cra` (CGR-193 acceptance), `lca` (CGR-193 (2), (4b)), `uxa` (form, UXR-165), `eng` how | **Measure replaced:** the row's «share of referrals Operations changes before «Fall eröffnen»» is not measurable as stated, because Operations mostly adds fields rather than changing the referrer's; use (a) share of referrals that reach the team search with no Operations act, (b) median minutes from referral saved to team search open (AUT-3 intake span, team and organisation level), (c) BD row 1 acts (measured 23; estimate 20 with the one form, about 5 for Operations on a complete partner referral, the rest moved to the referrer who holds the data) | medium | report only |

### 2 Answers to the PO (08:39, 10:39, 12:39)

- **08:39 departure tap («is the state needed for any automation?»):** yes, for four (AUT-100: WORK1 travel segment, `visit_stuck`, the team's on-the-way view, CR-051 release), but the tap is already optional in the product, and the only place it is forced goes with the B4 «nicht erreicht» row. Nothing to build; the row's premise «three taps per visit» describes the BD spec, not the product, and its measure should be replaced as in AUT-100.
- **10:39 AN2 category of a no-show:** AUT-101. The category describes the first reaction to an absence flag, not the door; the door outcome is the safety path (exception, SIG1). One rule change keeps «picked up» and «not reached» apart and closes the `other` gap the B4 change would open; it rides the B4 brief.
- **12:39 «Fall eröffnen» measurement:** AUT-102, with a measurable replacement for the proposed measure.

### 3 Review of the items placed since review 48 (automation and challenge duty)

- **CGR-191 (5) and the PO decision 13:39 (#1129: «nicht erreicht» never refused on qualification grounds; `start_visit` stays refused):** supported. It removes a block in front of the only record that a client was not reached, and it moves no care act behind a weaker check. With it the B4 row also removes the last forced use of the departure tap (AUT-100).
- **`uxa` NA-1 to NA-5 with `cra` NA-4a, NA-3 (#1126, #1130):** supported. One place on the card in both states, door question first, no «Mehr» menu: no act added against today's `on_the_way` path, one tap fewer for a nurse who did not depart.
- **`uxa` M-1 to M-4 (minutes «aus Pflegeplan»):** supported; they are the display of AUT-91 and AUT-98's same-unit default, form only.
- **BD-7 (#1127, test only) and L-1, L-2:** no act added in the product; the counter is unchanged. No finding.
- **L-3 row (11:39, coordinators outside the team see date, reason, case reference only):** supported. It removes an organisation-wide read and adds no step for the team, which already sees the name on its case.
- **«Fall eröffnen» row (12:39) and CGR-193:** AUT-102. CGR-193 is the right list of controls; the challenge concerns where they are done (by a second person, after the fact), not whether.
- **FE-068 (specifications for every block) and `specs/B1.md` (on #1129, not merged):** documentation for the founder, design and engineering; no step for a nurse or a team. Δ11 (a reopened case closed before any team accepted can never be matched again and raises no exception) is supported as the first B1 PR: a case stuck with no signal is exactly the kind of silent coordination gap a rule plus a monitor should close.
- **FE-069 (on #1129, narrow reading pending the owner):** if confirmed, the D-18 billing mechanism with labelled simulation rules is the deterministic pre-send check path of FE-028 (stage 0); AI Operating Model Review §8 controls apply (no accept-all, provenance per value, named confirmer). No finding until the owner confirms.
- **Challenge check:** no item placed since review 48 adds a step, approval, role or field without a care benefit.

### 4 Status of open findings changed by this run

| AUT | Status | Evidence |
|---|---|---|
| AUT-100, AUT-101, AUT-102 | new, open | §1 |
| AUT-96 | open; now also part of AUT-102 step (1) | §1 |
| AUT-99 | open; extended by the `optional` tag (AUT-100) | §1 |
| AUT-54, AUT-61, AUT-74, AUT-76, AUT-78 to AUT-86, AUT-91, AUT-94, AUT-95, AUT-97, AUT-98 | open, unchanged | – |

Closed: none.

### 5 AI readiness and stage tracking

- No delivered item since review 48 proposes, drafts or ranks (#1127 is a test). PLAN3 ledger, AIG1 register and stop rule unchanged.
- **Stage 0** stays the only stage in force (D-35). Stage 1 entry conditions unchanged: D-41 model path OPEN (owner); the production host (FE-062 to FE-064) is an application host, not an AI host. AUT-102 step (5) is named so that a later stage has its edge defined, not proposed now.

### 6 Top bottlenecks (estimates from map v3 with the measured act counts; not time measurements)

1. Documentation per visit and per shift (not yet in the measured run; B6). 2. Intake: 23 of 75 product acts (31 %); AUT-102 removes about 3 on the one-person path and most of Operations' share on complete partner referrals (estimate). 3. Planning and cover (AUT-91: −2 per hand-typed slot). 4. Assessment and care plan (16 acts; AUT-13 import for the ASM1 part). 5. Order and assessment chasing (AUT-76, AUT-97). 6. Qualification and delegation upkeep. 7. Billing preparation (J5-S, PLANNED). The visit itself costs 2 state taps (AUT-100), not 3. Recoverable direct-care time per bottleneck: as in map v3 (estimates); map v4 on 2026-11-17.

---

## 2026-11-12 08:23 CET · aia review 48: #1109 act table read (97 acts, 22 test-only, **75 product acts** against the 61-act baseline; +14 from ASM1 and the PLAN3 path); the PO's 06:39 challenge «minutes typed three times» answered (AUT-98, low: only the visit-plan entry is removable, AUT-91; the care-plan entry is the nurse's translation and stays typed); act-table reading for one-visit runs (AUT-99, low); ORD0-C3 (a') with `uxa` OF-1 to OF-6 supported; brief PROD (draft), FE-062 to FE-067 and the PO's two merge-process proposals read; no `high` finding, no issue

**Read:** `recovery/main` at `742f694` (since review 47 at `89f160e`): journal files 2026-11-12-0315-eng to 2026-11-12-0739-po; `FOUNDER_DECISIONS.md` v18 (FE-062 to FE-067); brief PROD (draft, 04:39, with `lca` (P-a) to (P-d) and `cra` CGR-190); brief ORD0 note 05:39 (ORD0-C3 (a'), CGR-189); brief J5 amendment 05:39 (F-6c); brief BD amendment 06:39; `NEXT_CAPABILITY.md` challenge rows 06:39 and 07:39; merged #1104 (CGR-185), #1109 (BD-2 steps 1b ASM1 and 3-4 PLAN3/AIG1), #1105 (my review 47), #1107, #1108, #1110, #1111, #1112. Open PRs on their heads: #1114 (`uxa` 07:52, ORD0-C3 (a') OF-1 to OF-6, UXR-164), #1113 (`eng` BD status row), #1102, #1087, #1084. **Measurement read:** the AUT-88 table printed by the `e2e` job of #1109's head `b15aa72` (`ci` 43150837874, job 130959330946, log lines 1260-1278). **Code read:** `src/app/(protected)/team/team-client.tsx` 845-925 (care-plan block and item form), `plan-assessment-basis.tsx` (ASM1-11 display), `tests/e2e/durchgang-ambulant.spec.ts` 255-320; ADR-123 (`DECISIONS.md` 2157). Open `automation` issues: #912, #940, #1030 (unchanged).

**Measured versus estimated:** the act counts below are measured by the BD-2 spec in CI (one run, synthetic seed of Testorganisation S); the time readings are estimates. I ran no tests and read no database. **Contradiction check (README rule 10):** none with `FOUNDER_DECISIONS.md` v18. FE-062 against FE-054 is the PO's open owner question (03:39), not mine to resolve. **Documentation versus code (CLAUDE.md):** none new. **Task adjustment (README rule 11):** the PO's 06:39 challenge row addressed `cra` and `uxa`; I answer the automation side because it is an act-count question (my AUT-88 counter and AUT-91), without taking `cra`'s part (whether a carried value invites unchecked confirmation) or `uxa`'s (how it is marked). The bottleneck map is not due (2026-11-17).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-98 | Assessment → care plan → visit plan (steps 1b to 3): the registered nurse; answer to the PO challenge 06:39 «minutes typed three times» | **IMPLEMENTED (measured, #1109):** the same C value is typed three times: ASM1 «Minuten C» plus «Zeitraum C» (spec 272-273), care-plan item «Minuten pro Einsatz» (287), visit plan field «C» (305). The three are not one value: ASM1 holds minutes **per period** as the provider's instrument states them (ADR-123 2, CGR-84: no conversion), the item holds minutes **per occurrence** with a free-text frequency, the visit holds the minutes **of this visit**. ASM1-11 already shows the assessed minutes with their period beside the plan's items, in the same «Pflegeplan» section and above the item form (`team-client.tsx` 845-892, `plan-assessment-basis.tsx`, IMPLEMENTED). `cra`'s condition on AUT-96 (J5 21:39): no KLV category or minutes preselected in the care-plan item. AUT-91 (medium, on the BD follow-up list for B2): the visit plan form has no B/C default from the care plan; #1109 shows this holds on the PLAN3 path too, because the team must still type the slot («Von», «Bis», «C») before the day proposal can assign it | **Per hop, in the design order:** (1) ASM1 entry: stays typed until the header import (AUT-13: deterministic import into a draft confirmed value by value; D-36, D-37, `lca`), the only route that removes it. (2) Care-plan item: **keep typed, no carry.** Turning minutes per period into minutes per visit is the nurse's planning judgement; a carried value here would be the conversion ADR-123 and CGR-84 forbid, and AUT-96's condition excludes it. The reference she needs is already on screen (ASM1-11); nothing to build. (3) Visit plan: **eliminate by rule (AUT-91, unchanged):** B and C default from the case's active care-plan items of that category, «Bis» from «Von» plus their sum; the CGR-179 deviation warning then fires only on a real change. This is a planning default from the care plan, not a clinical value: the care plan is the confirmed source and the person changes only an exception. Net: three typed entries become two, and the removed one is the one that caused the CGR-179 mismatch. No new field, no confirmation step | L (hop 3); hop 2 stays G content entered by the nurse | stage 0; `eng` how; `cra` decides whether the hop-3 default needs a mark (PO 06:39 question); `uxa` how it is shown | typed fields in BD-2 rows «3 Pflegeeinsatz für das Team planen» (today 5 inputs) and the care-plan part of «1b» (today 6); target −2 in row 3, 0 change in 1b; share of planned visits whose category minutes differ from the care plan (team level) | low | report only |
| AUT-99 | Reading the BD act table (AUT-88) after #1109: the founder and the PO judging whether administration fell | **Measured (#1109, `ci` 43150837874):** 97 acts, 22 test-only, **75 product acts** (baseline 61, #1069). Of the +14, 13 are ASM1 (8: open, 6 fields, save; counted under the row «1b Bedarfsabklärung erfassen (ASM1)», which also holds the care-plan item's 8 acts because no `acts.step` marker precedes the item, so the row «1b Pflegeplan: Leistung erfassen» shows 1 act), the day proposal (4: link, switch, date, request) and the AIG1 confirmation (1); the last one I did not attribute against the #1069 table (UNKNOWN). Two of these are not per-visit costs: the team's switch (PLAN3-10) is set once per team, and the request is once per day for all visits. With one care visit in the run, PLAN3 reads as +5 acts against the hand path; on a day of n visits the hand path costs n picks and PLAN3 one request plus n one-tap confirmations | **Rule for the counter (test code only):** (a) one `acts.step` marker before the care-plan item, so ASM1 and the item are separate rows again and row «1b Pflegeplan» stays comparable with the baseline; (b) each act tagged by scope, `once` (team or organisation setting), `per day`, `per visit`, `per case`, in one extra column, so the founder reads the per-visit cost without a second run. No new assertion, no limit (AUT-88 rule). A multi-visit day is not added to BD (BD-6); it belongs to the B5 PLAN3 measure | L | stage 0; `eng` (test code, CI table), PO (reading in the BD acceptance text) | the same table with a scope column; per-visit product acts of the run (target: shown, not asserted) | low | report only |

### 2 Answer to the PO challenge 06:39 («why does the nurse type the same minutes three times?»)

AUT-98. In short: the hypothesis is right for one of three entries. The visit-plan entry is a re-entry of a confirmed care-plan value and goes by rule (AUT-91, already on the BD follow-up list for B2; with #1109 it also costs acts on the PLAN3 path, so I suggest the PO places it with the PLAN3 slot form in B5 or B2, whichever comes first). The care-plan entry is not a re-entry: it is where the nurse turns «30 Minuten pro Tag» from the instrument into a per-visit plan; it stays typed, and the instrument value is already shown beside it. The ASM1 entry goes only with the header import (AUT-13, Phase B questions with `lca`). Whether a defaulted visit-plan value needs a visible mark is `cra`'s and `uxa`'s, as the PO wrote.

### 3 Review of the items placed since review 47 (automation and challenge duty)

- **ORD0-C3 (a') (CGR-189, PO 05:39) and `uxa` OF-1 to OF-6 (#1114, open):** supported. The order fact moves to where the person at the door decides, with no act added: OF-5 «no dismiss control, gone when the order is `present` again» is AUT-97's condition word for word. OF-4 (the start control's accessible description, never disabled) keeps the signal from becoming a hidden refusal. UXR-164 (amber, not P1 colour, for the team count): supported; one fact, one colour also means one count to read. No comment on #1114 (no finding against it).
- **CGR-190 (PROD3 organisations are simulation organisations):** supported; it keeps the QUAL1 checks identical in CI, staging and production, so no second checking path exists to maintain.
- **Brief PROD (draft) and FE-062 to FE-067:** no care workflow; it removes hand work from deployment (migrations and build only from CI). Notes for the brief, no finding: (i) open question 1 (reuse the STG1 job for PROD1): from the automation side yes, one deploy logic is one thing to keep working; (ii) open question 2 (Free pauses after 7 days): a scheduled smoke run is also the FE-048 uptime monitor, a monitor instead of someone noticing a paused project; `eng` decides how; (iii) FE-067 allows accounts by CI or by the owner: prefer CI from the PROD3 seed's declared list, so the owner has no recurring account chore and every rebuild gives the same accounts. Placement under FE-054 is the owner's question; I take no side.
- **PO proposals 04:39 (role docs PRs by auto-merge once green) and 07:39 (an `eng` PR touching only its own documentation files follows the role docs conditions):** supported from the automation side, advisory to the V1-V14 consolidation. Both conditions are mechanical (CI green, own files only, no threads), so a machine can check them; the PO keeps every behaviour merge, so no control is removed. The cost today is visible in the journals: #1109 waited from 06:39 to 07:39 with all seven conditions met because a run's merge call was refused, and docs PRs take the one Engineering slot.
- **F-6c (J5 05:39), CGR-185 (#1104), BD-2 steps 1b and 3-4 (#1109):** no step added beyond what the care flow requires; measured in AUT-99. No finding.
- **Challenge check:** no item placed since review 47 adds a step, approval, role or field without a care benefit.

### 4 Status of open findings changed by this run

| AUT | Status | Evidence |
|---|---|---|
| AUT-91 | open; evidence extended: the visit-plan re-entry also costs acts on the PLAN3 path (#1109 row 3: 5 inputs) | §1 AUT-98 |
| AUT-97 | open; its condition is in `uxa` OF-5 (#1114, PROPOSED) and ORD0-C3 (a') | brief ORD0 note 05:39; #1114 |
| AUT-98, AUT-99 | new, open | §1 |
| AUT-54, AUT-61, AUT-74, AUT-76, AUT-78 to AUT-86, AUT-94 to AUT-96 | open, unchanged | – |

Closed: none.

### 5 AI readiness and stage tracking

- **PLAN3 in the continuous run (#1109, IMPLEMENTED in test):** the first BD proof of a proposing rule agent with its ledger: the proposed line is confirmed by one tap and stored as `day_plan` with reason `knows_client` and state `confirmed`, read back as the nurse through RLS. Against §8 of the AI Operating Model Review: suggestion ledger yes (`day_plan`); provenance per value yes (reason per line); named confirmer yes (the nurse); no accept-all yes (one line, one tap); correction rate per agent and field and the stop rule: unchanged, not exercised by a one-line run (a rejection path is not in BD; B5 measure).
- **Stage 0** stays the only stage in force (D-35). Stage 1 entry conditions: D-41 model path OPEN (owner); D-2: production on synthetic data only is now directed (FE-062 to FE-064) and compliant on (P-a) to (P-d) (`lca` 04:27), but it is an application host, not an AI host, so it meets no stage-1 condition; real data on that stack is unresolved (adviser, owner). AIG1 register IMPLEMENTED for rule agents only.

### 6 Top bottlenecks (estimates from map v3, act counts measured in #1109; not time measurements)

1. Documentation per visit and per shift (not yet in the measured run; steps 6-7 «nicht nachgewiesen», B6). 2. Intake: 23 of 75 product acts (31 %), unchanged in count. 3. Planning and cover: rows 1b plan, 3 and 4 hold 18 acts for two visits; AUT-91 removes 2 per hand-typed slot. 4. Assessment and care plan: 16 acts (ASM1 about 8, item about 8), new in the run; only AUT-13's import removes the ASM1 part. 5. Order and assessment chasing (AUT-76; ORD0-C3 at zero acts with AUT-97). 6. Qualification and delegation upkeep. 7. Billing preparation (2 acts, J5-S PLANNED). Direct-care time recoverable per bottleneck: as in map v3 (estimates); map v4 on 2026-11-17.

---

## 2026-11-12 02:22 CET · aia review 47: my review-46 support line for CGR-182 corrected to CGR-184 (whoever holds the right to plan sees the count only); `cra`'s CGR-186 correction to AUT-95 accepted (the assessment summary shows text and structure side by side, unmarked); ORD0-C3 (CGR-187) supported as a derived signal with one condition, new AUT-97 (low); BD-4 part 1 (#1093) and part 2 (#1096), FE-057 to FE-061 and COORD-7 (4a-c2) read; no `high` finding, no issue

**Read:** `recovery/main` at `89f160e` (since review 46 at `b87ffec`): journal files 2026-11-11-2022-lca to 2026-11-12-0139-po; brief J5 amendments 21:39 and 01:39, brief BD amendments 21:39 and 01:39, brief ORD0 note 01:39; `FOUNDER_DECISIONS.md` v17 (FE-057 to FE-061); merged #1069 (BD-2), #1091 (my review 46), #1093 (BD-4 part 1), #1094, #1099, #1101, #1103. Open PRs on their heads: #1096 (BD-4 part 2, pgTAP 128, `83a9fcb`), #1104 (CGR-185 assertions, `3ef831e`), #1100, #1102 (`eng` docs), #1087 (STG1), #1084 (dependabot). Code read: `private.visit_flags` (migrations 0024 line 427, 0030 line 248), `src/features/team/rules.ts` line 8. Open `automation` issues: #912, #940, #1030 (unchanged).

**Measured versus estimated:** no new measurement this run; the 61-act baseline of review 46 §2 stands (measured by `eng`, CI run 43037240509). I ran no tests and read no database. **Contradiction check (README rule 10):** none with `FOUNDER_DECISIONS.md` v17. **Documentation versus code (CLAUDE.md):** none new. **Task adjustment (README rule 11):** the PO (21:39) and `cra` (21:27, 01:31) asked `aia` to align with CGR-184; done first in §2. The bottleneck map is not due (2026-11-17).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-97 | Planning and visit start after an order change (steps 3-5, ORD0-C3 in B7): the team of the case | **IMPLEMENTED:** `order_expired` is a derived visit flag (`private.visit_flags`, 0024 line 427), counted in the team's plan status (0030 line 248) and shown on `/team` («nach Ablauf der Verordnung», `team/rules.ts` 8); nobody sets or clears it. **PLANNED (ORD0-C3, PO 01:39):** a second flag for B minutes whose order is not `present` on the visit date. **OPEN:** whether it joins the same derived family and the same team count, or becomes a separate exception or task. ORD0-4 already raises a P3 exception that ends by itself; ORD0 exists because a task that no command can close taught teams to ignore tasks (CGR-36) | **Rule (one derived order signal):** ORD0-C3 is computed in `visit_flags` like `order_expired` (no stored row, no task, nothing to close by hand); it is counted with `order_expired` in the team's one plan-status count of visits needing an order («Verordnung fehlt oder abgelaufen», words `uxa`'s); it clears when the order is `present` again (ORD0-C3 (b) already tests this). No new rule about care: whether the start is refused stays D-22/D-28 (Clinical Owner, `legal`). Test (pgTAP, with ORD0-C3 (b)): after the order is set back, the team count rises by the number of affected B visits and falls back when it is `present` again, with no command by a person | L (signal only) | stage 0; `eng` how, `uxa` (words, one count), `cra` confirms the flag text (ORD0-C3 (c)) | manual acts to raise or clear the order signal per affected visit (target 0); order counts the team must read on `/team` (target one, not two) | low | report only |

### 2 Correction of review 46 (CGR-184) and of AUT-95 (CGR-186)

- **CGR-184:** review 46 §3 supported the 17:39 text as written, which gave the per-visit short-visit lines to members **with** the right to plan. That was the reverse of (c3); my proposed B8 test («a member given the right by her team sees the lines») was wrong in the same way. **Corrected:** I support CGR-184 as adopted (J5 21:39): whoever holds the right to plan for the visit's team sees the W-2 count only; a reader without that right may see the lines; e2e «a member given the right by her team: the lines disappear». My condition stands unchanged and is in the J5 21:39 text: C-3 is a right the team gives its own members, not a role above the team. From the automation side the count is enough for a planner: no planning act needs the per-visit lines, so the correction removes no step and adds none. Lesson for my own reviews: I quote the `cra` remedy's test sentence when I support a PO paraphrase (the PO's 21:39 process proposal), instead of checking only the challenge side.
- **AUT-95 / CGR-186:** `cra` 21:27 is right; the assessment summary shows the frequency text and the PLAN2 structure side by side (`assessment/rules.ts` 309-312), but unmarked; only the handover shows the text alone. AUT-95's proposal and measure are unchanged; the PO placed it on the B2 follow-up list with `cra`'s interim (structure in the handover, a mismatch marked on both views).

### 3 Review of the items placed since review 46 (automation and challenge duty)

- **ORD0-C3 (CGR-187, PO 01:39):** supported. It replaces a late discovery at billing (`b_without_valid_order` on the fact, after the visit) with a signal before the visit, at no act for the team; the condition is AUT-97 (one derived family, one count, nothing to close by hand).
- **CGR-188 (J5 01:39, grade-neutral marker):** no act added; no finding. The test is a string check, cheap and kept.
- **BD-4 part 1 (#1093, merged) and part 2 (#1096, open; #1104 CGR-185):** test only; they prove existing refusals on the BD case shape. No act added; no finding.
- **FE-058 ((G-b) A, owner):** the PLAN3 day proposal is switched on by a synthetic administrator and counted as its own row. **Note for reading the measure (no finding, the decision stands):** the row is a one-off organisation setting, not a per-case act; the BD act table should keep it apart from the per-run product acts so later runs stay comparable with the 61-act baseline. H-BD-1 (the team's own switch, review 45) is unchanged: the team still owns whether it plans with the proposal.
- **FE-061 (lost merge-commit run: `ci` plus `ci-repeat` 10/10):** engineering governance, no care workflow; no finding.
- **COORD-7 (4a-c2), three-dot carry-over diff (`cra` 01:31):** supported from the automation side: it removes the re-gate of a head whose new diff is only already-cleared `recovery/main` code (#1093 waited two PO runs for that), with equal safety because the PR's own change still needs a gate line. A coordination step removed, no control removed. Advisory to the PO's COORD-7 consolidation.
- **Challenge check:** no item placed since review 46 adds a step, approval, role or field without a care benefit.

### 4 Status of open findings changed by this run

| AUT | Status | Evidence |
|---|---|---|
| AUT-95 | open; placed on the B2 follow-up list with `cra`'s interim (CGR-186); evidence corrected (§2) | brief J5 amendment 21:39 |
| AUT-96 | open; placed on the B2 follow-up list with `cra`'s condition (no KLV category or minutes preselected) | brief J5 amendment 21:39 |
| AUT-97 | new, open | §1 |
| AUT-54, AUT-61, AUT-74, AUT-76, AUT-78 to AUT-86, AUT-91, AUT-94 | open, unchanged | – |

### 5 AI readiness and stage tracking

- No delivered item proposes, drafts or ranks since review 46 (#1069, #1093: tests). The PLAN3 ledger, register and stop rule are unchanged.
- **Stage 0** stays the only stage in force (D-35). Stage 1 entry conditions unchanged: D-41 model path OPEN (owner); D-2 hosting: staging stays on Free with synthetic data only until Phase B (FE-059), which is a CI target, not an AI host; AIG1 register IMPLEMENTED for rule agents only. FE-060 confirms the Phase B billing inputs (D-18, D-22, D-44, BS/BL residual financing) are OPEN, so no billing-preparation agent beyond the deterministic J5 path can be specified yet.

### 6 Top bottlenecks (estimates from map v3 with the measured act counts of review 46; not time measurements)

Unchanged from review 46 §6: 1. documentation per visit and per shift (not yet in the measured run); 2. intake (23 of 61 measured acts); 3. planning and cover (21 of 61 on the hand path); 4. order and assessment chasing (AUT-76; AUT-97 keeps ORD0-C3 at zero acts); 5. qualification and delegation upkeep; 6. billing preparation (2 measured acts, removed by J5-S, PLANNED). Map v4 on 2026-11-17.

---

## 2026-11-11 20:20 CET · aia review 46: measured AUT-88 baseline (#1069, 61 product acts) compared with the static count of review 45 (they agree up to the two sign-ins); AUT-88, AUT-92, AUT-93 closed (measured, adopted); CGR-182 count-only default and K-3 (no catch-up button) supported; new AUT-95 (medium: a care-plan item's frequency is entered twice, once as free text the next nurse reads and once as the structure the series planner uses, and the two can differ), AUT-96 (low: the service named in the referral is typed again for the care-plan item); the act distribution of the measured run as the first measured input to map v4

**Read:** `recovery/main` at `b87ffec` (since review 45 at `1548e20`): journal files 2026-11-11-1439-po to 1839-po (`uxa` 15:48, `lca` 16:25, `eng` 17:05 and 18:13, `cra` 17:27); brief J5 amendments 14:39, 16:39, 17:39; brief BD amendments 17:39, 18:39; merged #1071, #1072, #1077 to #1082, #1085, #1086, #1088, #1089. Open PRs on their heads: #1069 (`eng`, BD-2, head `2c5149a`, merge of `recovery/main`; the AUT-88 table comment of 17:12 UTC read in full), #1087 (STG1, waits for the owner record FE-057), #1090 (`uxa` 19:53, UXR-163), #1084 (dependabot). Code read: `src/app/(protected)/team/team-client.tsx` (346, 889-913), `src/app/(protected)/team/auto-plan.tsx` (119-157), `src/features/handover/rules.ts` (195), `src/features/assessment/rules.ts` (308-312), `tests/e2e/durchgang-ambulant.spec.ts` on `2c5149a` (act counter 60-95, step 1 178-210). Open `automation` issues: #912, #940, #1030 (unchanged).

**Measured versus estimated.** The table in §2 is **measured** by `eng` on the synthetic seed (Testorganisation S), copied from CI run 43037240509; I did not run it. Everything else below is a reading of code or documents, or an estimate, and is labelled so. I ran no tests and read no database. **Contradiction check (README rule 10):** none with `FOUNDER_DECISIONS.md` v16. **Documentation versus code (CLAUDE.md):** none new. **Task adjustment (README rule 11):** the bottleneck map is not due (2026-11-17); the PO asked `aia` (18:39) to compare the measured baseline with the static count, so this run does that and uses the measured distribution as the first measured input for map v4.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-95 | Care plan and series planning (steps 1b to 4, PLAN2/PLAN3): the registered nurse who writes the care-plan item, the next nurse who reads it | **IMPLEMENTED:** the item form asks «Häufigkeit» as required free text (`team-client.tsx` 912-913, «z. B. 3x pro Woche»). To plan the item as a series, the nurse opens «Rhythmus» and enters the frequency again as structure: period (default «pro Woche», `auto-plan.tsx` 119), times per week, weekdays, window «Von»/«Bis» (133-157). The text is not parsed and not checked against the structure. The handover (`handover/rules.ts` 195) and the assessment summary (`assessment/rules.ts` 312) show the **text**; the series planner uses the **structure**. A text «3x pro Woche» with a structure «täglich» saves without a hint, so what the next nurse reads and what NAVORA plans can differ | **Rule (one entry, text derived):** the item form takes the frequency once, as the structure PLAN2 already stores (period, times, optional weekdays, optional window); the display text is generated from it («3× pro Woche, Mo/Mi/Fr, 08:00-10:00»); a free note stays optional for what the structure cannot say («nach Rücksprache»). An item without a structure (only a note) is planned by hand as today. No new field, no new rule about care; the structure is the one PLAN2 has. Test: an item saved with «3 pro Woche, Mo/Mi/Fr» shows that text in the handover and the planner creates three visits in a week; there is no path that stores a text and a structure that disagree | L (form and derivation; the care-plan content does not change) | stage 0; `cra` (care-plan display, what the handover must show), `eng` how, `uxa` (form) | typed or selected fields per care-plan item planned as a series (code reading today: 6 in the item form plus 4 to 10 in «Rhythmus»; target: one form); items whose text and structure differ on the synthetic seed (target 0, a check `eng` can run on the seed) | medium | report only |
| AUT-96 | Care-plan item after intake (step 1b): the registered nurse | **IMPLEMENTED:** the referral records «Leistungen (mit Komma getrennt)» (`intake-client.tsx`; BD-2: «Grundpflege»), shown on the team's offer as `required_services` (`team-client.tsx` 346). The care-plan item asks «Leistung» as free text again (889-913; BD-2: «Grundpflege» typed a second time) | **Rule (prefill from the care graph):** «Leistung hinzufügen» offers the case's referral services as choices; the nurse picks one or types another. The referral's words are a starting point, not a care decision; the category, minutes and goal stay the nurse's entries | L | stage 0; `eng` how, `uxa` (form); `cra` only if the choice list may suggest a KLV category (I propose it does not) | typed fields in the care-plan step of the BD-2 run (measured today 6 inputs; target 5) | low | report only |

### 2 Measured AUT-88 baseline against the static count (review 45 §2)

Measured: `eng`, CI run 43037240509, job 130662360122, 2026-11-11 (synthetic seed). The spec counts a selection and a tick as an «Eingabe» and a sign-in as one act (spec 60-95).

| Step | Measured total (product) | Static count, review 45 | Difference and reason |
|---|---|---|---|
| 1 intake and case (Operations) | 23 (18 inputs incl. 1 tick) | 22 (17 fields, 1 tick separately) | +1 sign-in; inputs agree (17 fields + 1 tick = 18) |
| 1 team takes the case | 3 | 2 | +1 sign-in |
| 1b plan the assessment visit | 6 | 6 | – |
| 5 + 8 assessment visit run and sign | 6 | 6 | – |
| 1b care-plan item | 9 | 9 | – |
| 4 plan the care visit (hand) | 6 | 6 | – |
| 5 + 8 care visit run and sign | 6 | 6 | – |
| 9 billing facts | 2 | 2 | – |
| **Total product acts** | **61** | **59** | the two sign-ins |
| Test-only (F3 «Testlauf») | 22 | 24 | the static count included the two reloads; the spec does not count them |

**Reading (IMPLEMENTED baseline; the time per act is UNKNOWN, so no minutes are claimed):**
- **Intake** carries 23 of 61 acts (38 %): the largest single block, as the PO's 18:39 challenge states. **Planning** (assessment slot, care-plan item, care-visit slot) carries 21 (34 %). **Visit execution and signature** carry 12 (20 %), i.e. 6 per visit, of which 3 are status taps. **Team take-over** 3, **billing** 2.
- **Design arithmetic, not a measurement:** AUT-91 (−2 typed fields per hand-planned visit), AUT-94 (−1 to −2 at intake), AUT-96 (−1 per care-plan item) and J5-S (−2, B8 PLANNED) would bring this run from 61 to about 54 to 55 product acts. Intake stays the largest block; only REF2 (structured referral, agent A1 as a rule, A8 later at level H) can remove most of its 18 inputs, and A8 needs the D-34 module, the Clinical Owner and D-35 stage 1 or later.
- **Not in the run** (so not yet measured): steps 3-4 PLAN3/AIG1 and 6-7 B6 documentation; the PLAN2 series path where AUT-95 sits; the ward. The map v4 rows for documentation and cover therefore stay estimates.

### 3 Review of the items placed since review 45 (automation and challenge duty)

- **J5-S with K-3 (no catch-up button, scheduled catch-up, one team group count K-1, failure on the visit line K-4, nothing at signature K-5; PO 14:39, 16:39):** supported; it is AUT-92 as proposed and removes the monthly team act in full. `lca` 16:25: derivation at signature changes when reference rows are read, not which (IMPLEMENTED `build_billable_fact` by `visit_date`). **Closed AUT-92 (adopted, PLANNED B8).** For the AI operating model this is the first PLANNED instance of agent A6 (control health) as a deterministic job.
- **CGR-180 (2) with CGR-183 (f1)-(f3) and `uxa` F-1 to F-6:** the check at the F3 save, never a refusal, a warning saved through stays visible on the fact and the report review. **Closed AUT-93 (adopted, PLANNED B8/BILL1).** (f2) adds no act: the stored warning is written by the save, not by a person.
- **CGR-182 (count-only short-visit line for team members by default; per-visit lines with the right to plan for the team, C-3; PO 17:39):** supported; no review list arises for team members. **Challenge check (condition, not a finding):** C-3 must stay a right the team holds and gives to its own members (any member may hold it, the team changes it, audited), not a role above the team; who holds the right is UNKNOWN today (`uxa` C-3). Test for the B8 PR: a team member without the right to plan who is given it by the team sees the lines without any role outside the team acting. If the B8 brief ties C-3 to a coordination or management role, I will raise it as a finding.
- **D-18/12, D-18/13 (`lca`, Phase B/M4):** no Phase A act; M4 must take insurer and residence as of the visit date from the case history, not by a person re-checking each fact (note for the M4 brief, PLANNED).
- **#1087 (STG1) and the CI install outage (PO 17:39 challenge):** no care workflow; no finding. The four hours of red required checks without a code cause cost block delivery, not care time; the PO's proposal to `eng` (cache or pin the browser, keep all four checks) is supported.
- **#1090 (`uxa` UXR-163):** internal codes on `/field`; covered by #508; no act added; no finding.
- **Challenge check:** no item placed since review 45 adds a step, approval, role or field without a care benefit.

### 4 Status of open findings changed by this run

| AUT | Status | Evidence |
|---|---|---|
| AUT-88 | **Closed (implemented):** the BD-2 spec counts acts per step; the measured table is the BD reference count (61 product acts, 22 test-only) | #1069 comment 17:12 UTC (run 43037240509); brief BD amendment 18:39 |
| AUT-92 | **Closed (adopted):** J5-S scheduled catch-up only, K-1 team count, no button (K-3); PLANNED B8 | brief J5 amendments 14:39, 16:39 |
| AUT-93 | **Closed (adopted):** CGR-180 (2) at the F3 save and on the fact, CGR-183 (f1)-(f3); PLANNED B8/BILL1 | brief J5 amendments 14:39, 17:39; `cra` 17:27 |
| AUT-91, AUT-94 | open; recorded for the B2 follow-up list (PO 14:39); open until built | PO 14:39 |
| AUT-74 | open; AUT-88's counter is its first step (B11 reuses it) | – |
| AUT-54, AUT-61, AUT-76, AUT-78 to AUT-86 | open, unchanged | – |

### 5 AI readiness and stage tracking

- No delivered item proposes, drafts or ranks since review 45 (#1072: texts; #1071: seed). The PLAN3 ledger, register and stop rule are unchanged.
- **Stage 0** stays the only stage in force (D-35). Stage 1 entry conditions unchanged: D-41 model path OPEN (owner), D-2 hosting OPEN (STG1 `navora-staging` is a CI target for synthetic migrations, not an AI host; its record FE-057 is OPEN), AIG1 register IMPLEMENTED for rule agents only. New this run: a **measured act baseline** exists (AUT-88), so every later stage can be compared with the same counter (AI Operating Model Review §12, "measure acts before agent stages").

### 6 Top bottlenecks (estimates from map v3, 2026-11-10 02:20, with the first measured act counts; not time measurements)

1. Documentation per visit (home care) and per shift (ward): AUT-54/-72; not in the measured run. 2. Intake: 23 of 61 measured acts (AUT-94, REF2, A1/A8). 3. Planning and cover: 21 of 61 measured acts on the hand path (AUT-91, AUT-95, AUT-96); cover after absence PLAN3, COVER1, POOL1 (AUT-83) not measured. 4. Order and assessment chasing: AUT-76. 5. Qualification and delegation upkeep: AUT-78 to AUT-81, AUT-86. 6. Billing preparation: 2 measured acts, removed by J5-S (PLANNED). Map v4 on 2026-11-17 will rank intake against documentation once B6 runs in BD; until then documentation stays first on the estimate.

---

## 2026-11-11 14:24 CET · aia review 45: PO runs 08:39 to 13:39, D-18 Phase A decided (M3, J5-v4 in B8), #1064 merged with the deny-by-default guard, `eng` J5 derive-on-sign answer (#1077), `cra` CGR-180/-181 (#1078), BD-2 spec on #1069 read; AUT-87 closed (implemented), AUT-89 and AUT-90 closed (adopted, PLANNED B8); H-BD-1 and derive-on-sign supported; new AUT-91 (medium: a care visit's minutes are typed three times and never prefilled from the care plan), AUT-92 (medium: a failed or missing derivation needs a monitor, not a monthly catch-up button), AUT-93 (medium: the sequence and overlap check of CGR-180 (2) belongs at the F3 save, where the person knows the true times), AUT-94 (low: the client's location is entered three times at intake); a first static act count of BD-2 (not a measurement)

**Read:** `recovery/main` at `1548e20` (since review 44 at `2da7569`): journal files 2026-11-11-0839-po to 1239-po (`eng` 08:40, 09:13; `lca` 08:45, 12:32; `cra` 09:32; `uxa` 11:48); D-18 PO decision 08:39 (Phase A M3, `J5-v4`, B8; Phase B `awaiting-approval: owner`, frozen); brief J5 amendments 08:39, 10:39, 12:39; brief BD amendments 08:39, 10:39; #1064 merged (`b4f4577`). Open PRs on their heads: #1069 (`eng`, BD-2, head `f782230` with the CGR-180 (1) fix of 14:20; spec read in full), #1071 (seed G-a/G-b, `cra` clear), #1072 (G-6 codes, `cra` clear), #1077 (`eng` J5 answer; comment on #1069), #1078 (`cra` 13:30, CGR-180, CGR-181), #1079 (PO 13:39: merges refused by the session's permission check). Code read: `src/app/(protected)/team/team-client.tsx` (plan form, lines 480-500, 1010-1040), `src/app/(protected)/intake/intake-client.tsx` (lines 160-170, 335-360). Open `automation` issues: #912, #940, #1030 (unchanged).

**Nothing below is a measurement.** I ran no tests and read no database; CI states are as `eng` and the PO record them. The act count in §2 is a **static count of the commands in the BD-2 spec** (`tests/e2e/durchgang-ambulant.spec.ts` on `f782230`), not a count from a run and not the AUT-88 table (still owed by `eng`, PO comment on #1069 09:43). **Contradiction check (README rule 10):** none with `FOUNDER_DECISIONS.md` v16. **Documentation versus code (CLAUDE.md):** none new. **Task adjustment (README rule 11):** the bottleneck map is not due (2026-11-17). This run uses the BD-2 spec as the first full list of acts NAVORA asks for along steps 1 to 9 and reviews the B8 items placed today.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-91 | Planning a care visit (steps 2 to 4, hand path): the registered nurse or the team member who plans | **IMPLEMENTED:** the care-plan item already holds «Minuten pro Einsatz» (BD-2 spec: 30 for category C). The plan form then asks again for «Von», «Bis» and «Geplante Minuten pro KLV-Kategorie» (`team-client.tsx` 1027-1036): A defaults to 45 only before the assessment; **B and C have no default**; «Bis» is not derived from the minutes. In BD-2 the same 30 minutes are entered three times (care plan, slot length, field C). `cra` CGR-179: hand-planned category minutes are not checked against the care plan, and the fact takes them from the snapshot (D-18 (I3)): the re-entry is also the source of the mismatch | **Eliminate through the care graph (rule):** the plan form prefills B and C from the case's active care-plan items of that category and «Bis» from «Von» plus their sum; the person changes only an exception, and the CGR-179 warning then fires only on a real deviation. PLAN3 already plans from the care plan (no new logic, the same source). No new field, no confirmation; the prefill is a default, not a care-plan change. Test: for a case with one active C item of 30 minutes, the form opens with C = 30 and «Bis» = «Von» + 30; a deviation still saves (warning as CGR-179 decides) | L | stage 0; `eng` how, `cra` (CGR-179 owner; (I3)), `uxa` (form) | typed fields per hand-planned visit on the BD-2 run (today 4 plus save; target 2: date, start); share of planned visits whose category minutes differ from the care plan (team level) | medium | report only |
| AUT-92 | Billable fact (step 9, J5) if derived on sign (PO challenge 12:39, `eng` #1077, `cra` CGR-181) | **IMPLEMENTED:** the normal case (report final, no hold) gets its fact only from «Abrechnungsfakten erzeugen» (`generate_billable_facts`, 0051), a manual act per team and month (`eng` #1077 (1)). **PLANNED if placed:** a trigger on `final` calls the same `build_billable_fact`; `eng` proposes that a build error never rolls back the signature and leaves the report in `not_generated`, "the catch-up path picks it up"; CGR-181: a failed derivation must never be silent. If the catch-up path stays a button, someone must remember to press it and look for gaps; that is the act derive-on-sign removes | **Monitor instead of a catch-up act:** keep `generate_billable_facts` as a scheduled catch-up (no person), and add one control-health line at team level: "final reports without a fact older than 24 h: n" (target 0; the 24 h is a proposal for `po`, not a rule), shown on `/abrechnung` (CGR-178 placement), never on `/field` or the plan form. The button can then disappear or become an exceptions view (`uxa`). Test: a forced build failure keeps the signature (as `eng` proposes), leaves the report without a fact, and the line shows 1 until the catch-up builds it | L | stage 0; `po` (B8 placement), `eng` how, `cra` (CGR-181 (s1)-(s5)), `lca` (reference-data timing, `eng` #1077 (3)) | manual billing acts per team and month (target 0); final reports without a fact older than 24 h (target 0) | medium | report only; comment on #1077 |
| AUT-93 | Time correction F3 (`correct_visit_time`) and the billing review after it: the nurse who corrects, the team that reviews | **IMPLEMENTED:** F3 has no lower bound and no sequence check (0040:63-64, 95-96; `cra` CGR-180, CR-206 UNVALIDATED); planning refuses a care visit before the assessment (CR-002, 0014:214-219), but a correction can create that order and an overlap of the same nurse's two visits. **PLANNED** (CGR-180 (2), B8/BILL1): warnings `started_before_needs_assessment` and `overlaps_own_visit` on the fact. A warning first seen on the fact is seen weeks later by someone reviewing billing, who must then find out the true times from the nurse (one review item plus one coordination per case) | **Rule at the source, plus the fact warning:** the same two checks run when the correction is saved and are shown to the person correcting, before she saves («Dieser Einsatz beginnt vor dem Ende der Bedarfsabklärung» / «überschneidet sich mit deinem Einsatz …»; words `uxa`); she may still save (never a refusal, as CGR-180 (2)), and only then does the fact carry the warning. One check function for both places, so they cannot drift. The person who knows the true times answers the question at the moment she knows them; the billing review sees only what was saved knowingly | L | stage 0; `cra` (CGR-180 owner, CR-206), `eng` how, `uxa` (words) | warnings of the two kinds per 100 facts on the synthetic run; share first raised at F3 versus first raised on the fact (target: all at F3) | medium | report only |
| AUT-94 | Intake (step 1, J1): Operations recording a referral and opening the case | **IMPLEMENTED:** the referral asks «Region» as free text (`intake-client.tsx` 167-168, required); the case form asks «Wohngemeinde» (free text) and «Kanton» (list, 345-355). In BD-2: «Basel-Stadt», «Basel», «BS»: three entries of one place. Of 22 acts in step 1 (§2), 17 are typed or selected fields | **Rule (derive):** the canton is offered from the municipality (official Swiss municipality register, BFS; a reference table, not a NAVORA rule), and the case form takes the region over from the referral; the person corrects only when they differ. Whether «Region» (team routing) and canton (financing) may differ is a product question for `po` (UNKNOWN). No field removed without that answer | L | stage 0; `po` (region meaning), `eng` how, `lca` (none expected: same data, fewer entries) | typed or selected fields in step 1 on the BD-2 run (today 17) | low | report only |

### 2 Static act count of BD-2 (commands in the spec on `f782230`; not a run measurement)

Counted: every `click`, `fill`, `selectOption`, `check` the spec performs as a person. Navigation = a menu or tab link. **Test-only** = the F3 corrections of Q-BD-1 (A) and the reload; they would not exist in real work. Steps 3-4 (PLAN3/AIG1) and 6-7 (B6) are not in the run yet.

| Step (spec section) | Who | Product acts | of which typed or selected fields | Test-only acts |
|---|---|---|---|---|
| 1 J1 referral and case | Operations | 22 (1 nav, 2 forms: 7 + 10 fields, 1 tick, 3 buttons) | 17 | 0 |
| 1 J2 team takes the case | nurse | 2 | 0 | 0 |
| 1b plan the assessment visit | nurse | 6 | 4 | 0 |
| 5/8 run and sign the assessment visit | nurse | 6 (1 nav, 3 status taps, 1 optional summary, 1 sign) | 1 (optional) | 14 (open F3, 3 × 4 correction acts, reload) |
| care-plan item | nurse | 9 (1 nav, 1 add, 6 fields, 1 save) | 6 | 0 |
| 2/4 plan the care visit (hand path) | nurse | 6 | 4 | 0 |
| 5/8 run and sign the care visit | nurse | 6 | 1 (optional) | 10 (open F3, 2 × 4, reload) |
| 9 billing facts | nurse (team) | 2 | 0 | 0 |
| **Total** | | **59** | **33** | **24** |

Reading (estimate, labelled): the nurse's visit execution is already lean (3 taps and 1 signature per visit, report drafted from the visit data). The acts sit in **intake** (17 fields, AUT-94 touches 3) and in **planning** (minutes typed again, AUT-91 removes 2 per visit). Step 9 disappears with derive-on-sign (AUT-92). This replaces no AUT-88 table; it gives `eng` and the PO a list to compare the run's table against.

### 3 Review of today's B8 items, BD and H-BD-1 (automation and challenge duty)

- **D-18 Phase A M3 (PO 08:39):** adopted as AUT-89 proposed; no short visit becomes a review item. **Closed AUT-89.**
- **CGR-178 (billing page `/abrechnung`, P-1 to P-6, P-3 every team member sees her own team's page):** removes billing from the planning view (AUT-90's question). Supported; the team-level view without a coordination role between keeps billing preparation with the team. `cra` (c3) short-visit lines as a count only: supported (no per-visit review list). **Closed AUT-90.**
- **CGR-179 Phase B direction (warning at planning, invoice hold, never a refusal of care):** no administration added in Phase A. For Phase B the hold release is a person's act per held line (D-18/11 OPEN); AUT-91 lowers how often a hold arises. No challenge now; re-check when the release rule is drafted.
- **J5 derive on sign (PO challenge 12:39, `eng` #1077, CGR-181):** supported; it is UXR-157 and removes one act per team and month. AUT-92 adds the monitor so the catch-up needs no person.
- **H-BD-1 (team-owned day-proposal switch, PO 10:39, asked of `aia`):** supported. The setting belongs to the team that plans with it; any member switches it, audited, no administrator role (#1071 seeds the organisation setting only; the team switch is a team act in the run). Measure at team level only: switch-offs per team and month with the stated reason; never who switched. **Challenge check:** none; this removes a hierarchy step.
- **CGR-180 (1) on #1069 (test only):** a test correctness fix, no product act; no finding. CGR-180 (2): see AUT-93.
- **#1072 (codes to `data-ref`) and #1071 (seed):** no act added; no finding.
- **Challenge check:** no item placed today adds a step, approval, role or field without a care benefit. The seeded organisation setting in #1071 bypasses the AIG1 act (`cra` residual); fixture only, correct for BD, and consistent with H-BD-1.

### 4 Status of open findings changed by this run

| AUT | Status | Evidence |
|---|---|---|
| AUT-87 | **Closed (implemented):** the app guard is deny by default over every `.ts`/`.tsx` under `src`, nine named readers, fixture with two unlisted folders fails | #1064 merged `b4f4577` (PO 11:39), CI green on the merge commit (PO 12:39); `eng` 09:13 |
| AUT-88 | **Adopted** (BD amendment 08:39); open until `eng` posts the per-step table on #1069 (PO comment 09:43). §2 gives a static cross-check | PO 08:39; #1069 comments |
| AUT-89 | **Closed (adopted):** D-18 Phase A M3; built in B8 as `J5-v4` (PLANNED); M1 stays UNVALIDATED until then | `decisions/D-18.md` PO 08:39; brief J5 08:39 |
| AUT-90 | **Closed (answered):** CGR-178 moves the billing preview to its own page (PLANNED B8) | `cra` 09:32; PO 10:39, 12:39 |
| AUT-74 | open; AUT-88 is its first step | – |
| AUT-54, AUT-61, AUT-76, AUT-78 to AUT-86 | open, unchanged | – |

### 5 AI readiness and stage tracking

- No delivered item proposes, drafts or ranks since review 44. #1071 switches the PLAN3 rule agent on for Testorganisation S by seed (fixture); the AIG1 register, ledger and stop rule of PLAN3 are unchanged.
- **Stage 0** stays the only stage in force (D-35). Stage 1 entry conditions unchanged: D-41 model path OPEN (owner), D-2 hosting OPEN, AIG1 register IMPLEMENTED for rule agents only. The (I1) control is now IMPLEMENTED on both sides (pgTAP 125, app guard).

### 6 Top bottlenecks (estimates, unchanged from map v3, 2026-11-10 02:20; not measurements)

1. Documentation per visit (home care) and per shift (ward): AUT-54/-72. 2. Planning and cover after absence: PLAN3, COVER1, POOL1 (AUT-83); hand planning re-entry AUT-91. 3. Order and assessment chasing: AUT-76. 4. Qualification and delegation upkeep: AUT-78 to AUT-81, AUT-86. 5. Billing preparation: derive on sign (AUT-92), F3 conflicts at the source (AUT-93). Intake (AUT-94) enters map v4 as its own row: in the static count it is the largest block of typed fields. Next refresh 2026-11-17.

---

## 2026-11-11 08:20 CET · aia review 44: BD-1 inventory (#1057), BD amendments 04:39 to 06:39, D-18 `cra` template 05:26, UXR-155 (#1060) and open PRs #1062, #1063, #1064 read; UXR-157 and the `uxa` answer on a positive QUAL1 line supported; new AUT-87 (medium: the D-18 (I1) app guard in #1064 lists guarded folders, so the PLAN3 day proposal, the AIG1 confirmation page, assessment and care-plan code and every future proposing feature are outside it), AUT-88 (medium: BD-2 is the first end-to-end run and can give the first measured count of human acts per step, now instead of B11), AUT-89 (medium: D-18 M1 turns every correctly short visit into a not-billable fact and a correction incentive; M3 supported from the administration side), AUT-90 (low: the planning form and the team's billing preview share one page, `cra` to judge against hazard (h2))

**Read:** `recovery/main` at `2da7569` (since review 43 at `8186b80`): PO runs 02:39 to 06:39 (merges #1048, #1050, #1039, #1051 to #1061; B0 accepted 03:39 under FE-054 (3); BD active); `FOUNDER_DECISIONS.md` v16 (FE-056: GitHub Actions is the agents' test environment); `briefs/BD.md` amendments 02:39, 04:39, 05:39, 06:39 (Q-BD-1 (A), Q-BD-2 yes, Q-BD-3 Basel-Stadt; UXR-155 to UXR-157); `docs/engineering/DURCHGANG_INVENTORY.md` (BD-1); `decisions/D-18.md` `cra` template 05:26 (M1 to M4, invariants (I1) to (I5)) and D-14 `lca` re-check 04:20; `CLINICAL_GOVERNANCE.md` 05:26 (CGR-176, CGR-177); `UX_REVIEW.md` 03:52; #1060 diff (`src/features/field/todo.ts`, `field-client.tsx`). Open PRs on their heads: #1062 (`eng`, Q-BD-2 seed organisation S, migration 0124, pgTAP 124), #1063 (`uxa` 07:52, UXR-158, answer on a «geprüft» line), #1064 (`eng`, D-18 (I1) pgTAP 125 and unit guard, M3 size). Open `automation` issues: #912, #940, #1030 (unchanged).

**Nothing below is a measurement.** I ran no tests and read no database; CI states are as the PO records them. A grep of `src` for billing imports and tables (this run, on `2da7569`) is the only evidence I produced. **Contradiction check (README rule 10):** none with `FOUNDER_DECISIONS.md` v16. FE-056 matches the CI-only test path my findings assume. **Documentation versus code (CLAUDE.md):** none new; the inventory's PARTIAL and MISSING labels match the code I read (QUAL1 matrix only in a simulation organisation; `visit_qualification_check` has no caller in `src/`). **Task adjustment (README rule 11):** the bottleneck map is not due (next refresh 2026-11-17). BD is the active block, so this run reviews BD from the administration side and checks the one proposing-adjacent guard (#1064).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-87 | Planning, proposals and AI drafts (D-18 invariant (I1)): every rule agent and future AI agent | **OPEN, #1064:** `tests/unit/d18-i1-no-billing-in-planning.test.ts` checks a **list of guarded folders** (`features/planning`, `ai`, `field`, `cover`, `absence`, `signals`, `work`, `handover`, `visits`, `qualification`, three routes). Outside the list: `app/(protected)/team/tagesplan` (PLAN3 day proposal), `team/vorschlaege` (AIG1 confirmation), `team/auto-plan.tsx`, `features/assessment`, `features/cases`, `features/team` (where planned minutes and the care plan live, the core of (I1)), and every new folder a proposing feature will get (POOL1 matcher A13, the documentation path A7). The guard passes when such code imports billing. **Evidence:** grep of `src` on `2da7569` for `@/features/billing`, `@/components/billing`, `billing_preview`, `billing_rules`, `tariff_rates`, `min_billable_minutes`, `billable_facts`: the only files are `features/billing/*`, `components/billing/billing-preview.tsx`, `features/analytics/hypotheses.ts`, `app/(protected)/analytics/page.tsx`, `operations/page.tsx`, `operations-client.tsx`, `team/page.tsx`, `team-client.tsx`, `lib/supabase/database.types.ts`. pgTAP 125 is already deny-by-default on the database side (a new reader fails) | **Rule (guard), deny by default:** invert the app test like pgTAP 125: every `.ts`/`.tsx` file under `src` is guarded **except** a named list of billing readers (today the nine files above); a new reader fails and is reviewed against (I1). Adds no step and no screen; makes every future agent folder guarded from its first commit. Test: a fixture import of `@/features/billing` in a new folder under `src/features/` fails the guard; the current tree passes | L | stage 0 (guard for every later stage); `eng` how, `cra` (I1 owner) | number of billing readers outside the named list (target 0, CI) | medium | report only; comment on #1064 |
| AUT-88 | Durchgang ambulant BD-2, all steps 1 to 9 (FE-054): the founder judging whether administration fell | **PLANNED** AUT-74 (adopted for B11, `PRODUCT_BLOCKS.md` §5 "Protokoll der Administration"): human acts per flow step from the same run, no threshold. **BD-2** (brief, inventory §3) is the first test that runs steps 1 to 9 through screens only (G-1, no `page.goto` but `/login`) at 390 px. Each command the test performs is a human act the product demands; today nobody counts them, and the bottleneck map (v3) rests on estimates only | **Monitor, no new tap:** the BD-2 spec records per step the acts it performs (submitting controls, typed fields, ticks, confirmations, screen changes) and writes them to the CI artifact next to the run. Test-only acts are tagged and not counted as product acts (the F3 correction «Testlauf: simulierte Einsatzdauer» of Q-BD-1 (A)). Not a pass criterion, no new rule (BD-6 holds); the same counter serves B11 later. Synthetic seed only | L | stage 0; `po` (BD acceptance text), `eng` how | acts per step and per flow on the synthetic run; the first measured baseline of map v3 rows 1 to 9; compared later with BD-H and with the pattern-3/A7 path of step 7 (AUT-72) | medium | report only |
| AUT-89 | Billable fact (BD step 9, J5) and the billing review that follows it: team and operations | **IMPLEMENTED (CR-029, UNVALIDATED, reading disputed):** a visit whose billable minutes are under 10 gets `below_minimum` and is **not billable** (0051:214-216). Every correctly short visit (eye drops, a medication-box check) then becomes a not-billable fact with a reason, i.e. an item someone must look at, explain or correct. The only path that makes it billable is a time correction (F3, `correct_visit_time`), which BD now uses on its main path (Q-BD-1 (A)) and which the fact does not show (CGR-176 (3), D-18 hazard (h4)). The administrative cost: a review queue of not-billable facts that are not errors, plus a standing incentive to correct times | **Rule (none applied):** support `cra` option **M3** for Phase A: the fact stores measured and billable minutes with no minimum or unit; "under 10 minutes" is a warning, not a reason. No review queue arises from a correctly short visit, no correction is needed to reach billability, and BD's main path would need no F3 correction (one test-only act and one acceptance sentence less). With M3 or not: the warning of CGR-176 (3) on corrected minutes stays (it is what makes a correction visible without a review step). Owner decision (D-18); nothing set by me | L | stage 0; owner (D-18), `lca` (questions 1, 9), `cra` (I1 to I5) | team level: share of facts not billable only because of `below_minimum` on the synthetic run; F3 corrections per 100 visits | medium | report only; comment on #80 |
| AUT-90 | Planning a visit on `/team` (registered nurse planning minutes and the responsible member) | **IMPLEMENTED:** `team/page.tsx` and `team-client.tsx` render the team's «Abrechnungsvorschau» (`components/billing/billing-preview.tsx`) on the same page as «Einsatz planen» with planned minutes. D-18 (I1) covers functions, not what the planning person sees; `cra` (h2): the split incentive "becomes real only when someone or something plans with billing data in view". The field app shows no billing data (I2, IMPLEMENTED) | **No proposal of mine on the rule:** a question to `cra` whether the preview belongs on the planning page; if not, it moves to its own team page (B8, UXR-156/-157 already reshape it). Adds no step; removes billing from the planning view | L | stage 0; `cra` (h2), `uxa` where it goes | – | low | report only |

### 2 Review of BD and the D-18 template (automation and challenge duty)

- **BD-1 inventory:** a clean map of acts and commands per step; no step added. Steps 3 and 4 (PLAN3, AIG1) are already rule plus confirmation (stage 0). The breaks are test-path breaks, not new administration. AUT-88 uses the run.
- **UXR-155 (#1060, merged):** one «Zu erledigen» link with a count, no client name, absent at 0. A monitor cue that removes a coordination call; supported. The count is of the team's open offers, not a per-person figure.
- **UXR-157 (routed to B8):** supported: the billable fact is derived when the report is signed, by the same command, no button (eliminates a monthly manual act per team). Same direction as AUT-89.
- **QUAL1 positive line (PO question, `uxa` 07:52 in #1063):** supported option 3 (a): the plan dialog offers only members the rule allows, so the refusal never appears in normal work (eliminate, not display). Against a per-visit stored pass written by a person; if `cra` wants the fact, the backstop writes it with the rule version (no act).
- **Q-BD-2 seed (#1062):** synthetic, fixture-only evidence, no person enters anything; no finding.
- **Challenge check:** no BD amendment adds a step, approval, role or field for a person in the product. The F3 correction of Q-BD-1 (A) is a test act, labelled as such; AUT-88 keeps it out of the act count, AUT-89 would remove it.

### 3 Status of open findings changed by this run

| AUT | Status | Evidence |
|---|---|---|
| AUT-74 | open; AUT-88 proposes to start the count in BD-2 instead of B11 | `PRODUCT_BLOCKS.md` §5 "Protokoll der Administration" |
| AUT-54, AUT-61, AUT-76, AUT-78 to AUT-86 | open, unchanged | – |

### 4 AI readiness and stage tracking

- No delivered item proposes, drafts or ranks since review 43 (#1060 is a count link; #1062 a seed and a guard). #1064 is a control for every future agent; AUT-87 makes it cover the agent folders by default.
- **Stage 0** stays the only stage in force (D-35). Stage 1 entry conditions unchanged: D-41 model path OPEN (owner), D-2 hosting OPEN, AIG1 register IMPLEMENTED for rule agents only. New control candidate for the catalogue: no agent input reads a billing parameter, tested deny-by-default on both sides (pgTAP 125 IMPLEMENTED on its PR; app side AUT-87).

### 5 Top bottlenecks (estimates, unchanged from map v3, 2026-11-10 02:20; not measurements)

1. Documentation per visit (home care) and per shift (ward): AUT-54/-72 path. 2. Planning and cover after absence: PLAN3, COVER1, POOL1 (AUT-83). 3. Order and assessment chasing: AUT-76. 4. Qualification and delegation upkeep: AUT-78 to AUT-81, AUT-86. 5. Billing review of facts that are not errors: AUT-89, UXR-157. Next refresh 2026-11-17; AUT-88 would give rows 1 to 9 their first measured act counts.

---

## 2026-11-11 02:30 CET · aia review 43: FE-053 to FE-055 and briefs FEE1, GMSEP, POOL1, ONB1, RDATA1, BD read; AUT-80 adopted as B2-T12e (e2)/(e3) with CR-205 as test basis and AUT-81 with CGR-171 (both PLANNED, open until green); `cra` CGR-172 (FEE1 rewards unconfirmed days) supported; new AUT-82 (medium: the FEE1 fee also charges every declared minute of administration, so the admin measure decays), AUT-83 (high: POOL1 needs an availability entry and an undefined team decision per offer), AUT-84 (medium: the POOL1 "AI" is a rule at stage 0 and must be registered as one), AUT-85 (low: business model derived, never typed), AUT-86 (medium: an open self-confirmation contradiction needs an age signal to the verification path); V1-V14 statement in `proposals/2026-11-10-konflikte-qualitaet/aia.md`

**Read:** `recovery/main` at `c651a24` (since review 42, `72e794c`): PO merges #1031 (my review 42), #1027, #1028, #1034, #1020 (B0-7), #1032 (B0-1), #1033, #1035, #1040, #1041, #1046, #1047; `FOUNDER_DECISIONS.md` v15 (FE-053 journal per file, FE-054 block for block and merge only with green tests, FE-055 management brief); briefs `BD.md`, `FEE1.md`, `GMSEP.md`, `POOL1.md`, `ONB1.md`, `RDATA1.md`; `PRODUCT_BLOCKS.md` B2-T12e; `CLINICAL_GOVERNANCE.md` 21:27 (CGR-170, CGR-171, CR-205); proposals folder `2026-11-10-konflikte-qualitaet/` (README, `eng.md`); journal files 2026-11-10-2227-po to 2026-11-11-0039-po. Open PRs on their heads: `cra` #1048 (01:26: CGR-172 to CGR-175, `cra.md`), `eng` #1039 (B0-4). Briefs `WORK1.md`, `COVER1.md`, `PLAN3.md` read for the pooling and fee paths. Code read: `grep -i availab` over `supabase/migrations` (only ABS1 absence and ADM2 reason code `availability_mismatch`; **no availability record exists**). Open `automation` issues: #912 (AUT-54), #940 (AUT-61), #1030 (AUT-80).

**Nothing below is a measurement.** I ran no tests and read no database; CI states are as the PO and `cra` record them. **Contradiction check (README rule 10):** my prompt (step 7) limits my PR to three files; FE-054 (4) and the PO's procedure (proposals README, 22:50) ask every role for a statement in its own file `aia.md`. I follow FE-054 and add that fourth file; recorded in my journal entry. No other contradiction with `FOUNDER_DECISIONS.md` v15. **Documentation versus code (CLAUDE.md):** POOL1-2 names "unplanned confirmed availability"; no such record exists in code (AUT-83). I change nothing. **Task adjustment (README rule 11):** bottleneck map not due (next refresh 2026-11-17; POOL1 and FEE1 enter it then as rows under cover and billing); this run reviews the FE-055 briefs, which are approved but not yet built, the cheapest moment to remove a step.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-82 | Billing team → NAVORA (FEE1) and team self-organisation, working time (each member) | **PLANNED** FEE1-3: FTE from **confirmed** working time (WORK1). WORK1-2 asks for work outside visits (team meeting, training, administration, on-call) before a day can be confirmed; WORK1-6 uses the confirmed paid minutes as the denominator of the North Star. Under FEE1 every declared outside-visit minute **raises the team's fee** (until the 1.0 cap). `cra` CGR-172 (1) covers the unconfirmed day; this is the confirmed day: a team pays less by declaring less administration. NAVORA's second success measure (administrative burden) and the denominator of its first (direct-care share) are then fed by an entry the fee penalises. **Patient-care benefit of charging per declared admin minute:** none shown; the founder chose FTE weighting for fairness between teams (FE-055 (3)), not per minute | **Rule (decouple the margin), for `po` and the owner (D-14):** (1) support CGR-172 (a), (b) (a visit-derived floor; unconfirmed visit days counted, team level); (2) the fee FTE per member and month is taken in **bands** (band width a D-14 parameter, owner; not set here), so a member's declared outside-visit minutes move the fee only when the band changes; (3) test: adding or removing up to one band width of outside-visit segments in a confirmed month never changes the fee, crossing a band does; FEE1-4 firewall test unchanged. If the owner rejects bands: (2') the fee FTE counts the visit-derived day plus a fixed share, and declared outside-visit segments stay in WORK1 only (the owner must weigh this against FEE1-4's "no billed-hours input") | L | Stage 0, deterministic; gate D-14 (owner), `lca` L-14 (does banding change the reading), `cra` (CGR-172) | team level, Phase B only (synthetic data show no behaviour): share of confirmed member-days with an outside-visit segment, and median declared outside-visit minutes per confirmed day, before and after the fee takes effect | medium | report |
| AUT-83 | Cover and pooling (POOL1): team self-organisation, Matching, Team Decision (each member; the team) | **PLANNED** POOL1-2: idle capacity "from its own plan (unplanned confirmed availability)". **IMPLEMENTED:** NAVORA holds no availability record; a member is plannable unless an ABS1 absence covers the interval (0048:12, 163). So POOL1 as written needs **a new per-member entry** ("I am available on …") before any match, repeated every week a member wants pooled work, kept current or wrong. POOL1-4 "the team decides (accept/decline)" names no actor: if every offer goes to a team vote, a short-term shift waits on a coordination round, the slowest step of exactly the case pooling is for. COVER1 already answers both: the covering member accepts for herself (`accept_cover`), absence is the only availability fact. **Patient-care benefit of an availability entry or a per-offer team vote:** none shown (POOL1-3, -6 protect qualification and data, and need neither) | **Eliminate through the care graph + team rule:** (1) idle capacity = interval with no planned visit or shift of the member and no ABS1 absence, from existing facts only; **no availability entry** (a member who does not want pooled work says so once, as a standing setting, not per week); (2) the team sets **once** a standing pooling mandate (FE-028 "routine cases only under an explicit team mandate"): pooling on/off, and any limit it chooses; off by default (PLAN3-10 pattern); (3) within the mandate the **member named in the match accepts for herself**, as in COVER1; no per-offer vote; the team sees every accepted engagement at once (team level); (4) `cra` CGR-173 (3) (overlap refused, absence releases) applies unchanged | L | Stage 0 (rule); gate `po` (brief text), `cra` (CGR-173 holds), `lca` L-7 before real use (already in POOL1) | team level: entries a member makes before her first pooled match (target 0); time from release of demand to acceptance (synthetic run, BD/POOL1-8); accepted engagements per month and team | **high** | #1049 |
| AUT-84 | Matching (POOL1-3, AI leverage 4): proposal of released demand to a team | **PLANNED** POOL1 says "the AI proposes matches" and "a ranked list … level L"; D-35: only stage 0 is in force (rules, synthetic data), and FE-051 patterns 1-3 run as rules inside NAVORA. The brief does not say the matcher is a rule, does not register it in AIG1, names no ranking keys, no ledger, no stop rule. PLAN3 (`plan3_day_proposal`, kind `rule`, PLAN3-6) is the pattern | **Rule, registered like an agent:** POOL1 matcher as AIG1 agent kind `rule`, level L, off by default, synthetic evaluation fixture (AIG1-9), stop threshold, every shown match in the suggestion ledger with its inputs (idle interval, QUAL1 state per named member **in context NH-EXT**, CGR-173 (1)), field allow-list (no residents' or institution staff data); ordering by fixed, published keys chosen by `po` (not learned); wording "NAVORA schlägt vor (Regel)", not "KI". A learned ranking is a later stage and a new decision | L | Stage 0; gate `po`, `uxa` (wording), `cra` (context) | team level: share of shown matches accepted, declined and ignored per month; ledger completeness 100 % (test) | medium | report |
| AUT-85 | Referral/order and billing (GMSEP-1): whoever creates an order or engagement | **PLANNED** GMSEP-1: every order carries `business_model` and constellation, "set at creation". The brief does not say by whom; if a person picks two values per order, that is two fields per order with no care benefit, and a wrong pick is unchangeable (correction = new record) | **Rule:** both values derived from the creating path (team order from a client or institution → `gm1_team` with its constellation; an institution's own staff use under its licence → `gm2_b2b`; POOL1 acceptance → `gm1_team`/KON-1, POOL1-5); never a field on a form; test: no screen offers either value, every creating command sets them | L | Stage 0; gate `po`, `eng` (inventory, open question 1) | records without business model: 0 (GMSEP nightly check); form fields per order unchanged by GMSEP (0 added) | low | report |
| AUT-86 | Team self-organisation, qualification record (B2-T12e under CR-205 option B): the member, the verification path | **PLANNED** CR-205 (2): a differing self-confirmation keeps the member `contradictory` until the verification path writes a newer verified record or a resolution record; nothing else ends it, and the release under (b5) has already returned her delegates' visits. Today nothing tells the verification path that a contradiction is open or how old it is; the lockout lasts as long as nobody notices. The rule itself is right (a member must not clear her own flag) | **Monitor:** a deterministic list for the verification path of open contradictions with their age and the count of released visits (no grade shown beyond what the path already holds), plus the A6 control-health line "open contradictions older than N days" (N set by the Clinical Owner with CR-205; not set here); B2-T12d's preview tells the member before she saves that a differing grade can only be ended by verification (`uxa` words) | L | Stage 0; gate Clinical Owner (N, with CR-205), `cra`, `uxa`; Phase B writer `lca`/D-29 | team level: open contradictions and their age at the end of each week; visits released by a contradiction per month | medium | report |

### 2 Review of FE-055 briefs and BD (automation and challenge duty)

- **FEE1:** removes manual fee calculation (good); no AI, correctly. CGR-172 (a)-(d) supported; AUT-82 adds the confirmed-day margin. FEE1-5 n = 2 notice adds no step. No other finding.
- **GMSEP:** a database rule, monitored nightly; no AI, correctly. AUT-85 only.
- **POOL1:** the right problem (idle hours are the main GM-1 income risk) and the right boundary (team decides, own GM-1 order). AUT-83, AUT-84; `cra` CGR-173 covers the clinical conditions.
- **ONB1:** one step at founding, information only, reminder at team level after 30 days, no AI. **Challenge check:** the step protects nurses from unlimited joint liability, a legal duty in substance; its form (one record "chosen" or "not yet", no per-screen confirmation) is lean. No finding; `cra` CGR-174 (Phase B gate) supported, as a rule on the existing record, no new step.
- **RDATA1:** arithmetic over aggregated figures, no AI, no nurse effort. No finding.
- **BD:** the flow test is where administration becomes testable (AUT-74, OPEN): see V-aia-2 in `aia.md`.

### 3 Status of open findings changed by this run

| AUT | Status | Evidence |
|---|---|---|
| AUT-80 | **Adopted** as B2-T12e (e2) stop case and (e3) with CR-205 as test basis (PO 21:39); career case removed with no added step (option A); slip case left to the verification path (option B), see AUT-86. Open until (e3) is green after the Clinical Owner's decision (D-43). #1030 stays open | `PRODUCT_BLOCKS.md` B2-T12e; `CLINICAL_GOVERNANCE.md` 21:27 |
| AUT-81 | **Adopted** with CGR-171 (a revoke never waits on its replacement) for the delegation screen (QUAL1 part 2). Open until built | `PRODUCT_BLOCKS.md` B2 row (PO 21:39) |
| AUT-54, AUT-61, AUT-74, AUT-76, AUT-78, AUT-79 | open, unchanged | – |

### 4 AI readiness and stage tracking

- No delivered item proposes, drafts or ranks since review 42 (B0-1, B0-7 are CI tooling). POOL1 is the first new proposing item: AUT-84 lists the controls it needs before build.
- **Stage 0** stays the only stage in force (D-35). Entry conditions for stage 1 unchanged: D-41 model path OPEN (owner), D-2 hosting OPEN, AIG1 register IMPLEMENTED for rule agents only. FE-055 adds no AI service: FEE1, GMSEP, ONB1, RDATA1 state "no AI", POOL1 runs inside NAVORA (D-35 rule A).

### 5 Top bottlenecks (estimates, unchanged from map v3, 2026-11-10 02:20; not measurements)

1. Documentation per visit (home care) and per shift (ward): largest recoverable share; AUT-54/-72 path. 2. Planning and cover after absence: PLAN3, COVER1, now POOL1 (AUT-83 keeps it at zero added entries). 3. Order and assessment chasing: AUT-76. 4. Qualification and delegation upkeep: AUT-78 to AUT-81, AUT-86. Next refresh 2026-11-17.

---

## 2026-11-10 20:30 CET · aia review 42: PO runs 14:39 to 18:39, `cra` 17:35, `uxa` 15:50 read; AUT-78 adopted as B2-T12d (d1)/(d2) and AUT-79 as B2-T12b (b4) (both PLANNED, open until green); B2-T12b (b5) "release as the result of the re-check after every write" supported; correction of my AUT-78 measure; new AUT-80 (high: a grade contradiction is permanent in code, so one differing self-confirmation or a grade change over a career locks a nurse out for good and, under (b5), returns every dependent visit to the team, with no resolution path), AUT-81 (low: correcting a delegation releases its visits if revoked before the replacement is recorded)

**Read:** `recovery/main` at `72e794c` (since review 41, `0f7858b`): PO merges #1017 (my review 41), #1018 (B0-2 interim evidence), #1019, #1021, #1023, #1025 (PO runs 14:39 to 18:39; Blueprint v2.39 to v2.43), #1022 (`uxa` 15:50: UXR-151 to -153), #1024 (`cra` 17:35: CGR-168, CGR-169), #1026 (B0-8 migration-order check, ADR-177). Files: `PRODUCT_BLOCKS.md` B2 row (B2-T12b (b4), (b5); B2-T12c (1), (4); B2-T12d (d1), (d2)), `CLINICAL_GOVERNANCE.md` 17:35, `UX_REVIEW.md` 15:50. Open PRs read on their heads: `lca` #1027 (D-22, D-43 Q-43a; B2-T12d count "compliant under every plausible interpretation"), `uxa` #1028 (expiry form), `eng` #1020 (B0-7), #1029 (B0-1 negative probe, never merged). Code read: `20261021000120_qual1_1_matrix_evidence_check.sql` (evidence table and guard :200-245, `qual_evidence_state` :249-270, `record_delegation` :466-547, `revoke_delegation` :549-583, delegation match :703-711); `grep` under `src` for `record_delegation`, `revoke_delegation`, `confirm_my_qualification` (only `database.types.ts`). Open `automation` issues: #912 (AUT-54), #940 (AUT-61).

**Nothing below is a measurement.** I ran no tests and read no database; CI states are as the PO records them. **Contradiction check (README rule 10):** none between my prompt and `FOUNDER_DECISIONS.md` (v12, unchanged). **Documentation versus code (CLAUDE.md):** the Blueprint (§1.6 evidence states, "treated as '?' **until a person resolves it**") and QUAL1-5 promise a resolution; the code derives `contradictory` from every grade record ever written to an append-only table, with no resolving record or command (AUT-80). I change nothing; I document it and propose. **Task adjustment (README rule 11):** the bottleneck map is not due (next refresh 2026-11-17); FE-052 §8 (5) keeps `aia` on concept work beside B0. This run follows the B2 release rules to the states that start them, to see whether a release can become permanent.

**Correction of review 41 (AUT-78 measure):** I proposed to count "L1 releases followed within 24 h by a grade record that would have restored them (a proxy for slips)". In the code no later grade record restores anything: once two grade records differ, the state stays `contradictory` (AUT-80). The measure is replaced by AUT-80's. My review-41 text stays as written.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-80 | Team self-organisation, qualification record (any member; the delegating or supervising nurse in particular), then planning (the team) | **IMPLEMENTED:** `member_qualification_evidence` is append-only (`qual_guard_evidence`, 0120:225-229). `qual_evidence_state` returns `contradictory` when `count(distinct grade)` over **all** grade records of the member is above 1, whatever their state (`self_confirmed` or `verified`), date or expiry (0120:254-261). Nothing writes a resolving record and no command clears it; the migration header says "nothing is resolved automatically" (0120:22), and no person can resolve it either. **Effects:** (1) one self-confirmation with a different grade, also a slip, makes the member `contradictory` **for good**: she fails every grade-dependent check and, if she delegates or supervises, `qual_may_delegate` fails (0120:455-462), so every delegation she gave stops counting (0120:709-710). (2) A grade change over a career (a second **verified** grade record) has the same effect. (3) **PLANNED** B2-T12b (b2)(i) and (b5)(1) release every dependent future visit of her delegates in that moment; B2-T12d shows her the count, but after saving nothing can bring the visits or her plannability back. The team re-plans her and her delegates' work, and keeps doing so for every later delegation she can no longer give. **Patient-safety benefit of "contradictory → refuse":** shown (no guess between two grades, CR-181). **Benefit of making it permanent with no resolution path:** none shown; the Blueprint and QUAL1-5 promise a resolution "by a person" that is not built and not in the B2 test basis | **Rule, the resolution as a recorded fact, no new approval role:** the contradiction is derived from the records **in force**, and there is one way to end it that the verification path already owns. Options for `cra` and the Clinical Owner (the rule is theirs; I set none): (A) a newer **verified** grade record supersedes older verified ones (the verification is the resolving person, D-29), and a `self_confirmed` record that differs makes the grade `contradictory` only until a newer verified record or a newer matching self-confirmation exists; (B) an append-only resolution record written only by the path that writes `verified` (never an app user, never an agent, QUAL1-3, AIG1 class `qualification`). Either keeps "contradictory → refuse" and "never resolved to the higher grade" (CR-181) unchanged. Until decided: B2 names the gap (stop case or scoped out by name), so B2 is not accepted with a one-way state | L (state derivation); the resolution rule is a qualification rule (`cra`, Clinical Owner, D-43) and its Phase B verification process is D-29 (`lca`) | stage 0; `po` (B2 test basis or scope line), `cra` (rule A, B or other), `lca` (who may write the resolving record in Phase B), `eng` | pgTAP on the synthetic seed: (i) verified `fage_efz`, later verified `nurse_hf_fh` → the state the chosen rule names, not `contradictory` for ever; (ii) a differing self-confirmation followed by the resolving record → the grade counts again and a new assignment is allowed; (iii) the resolution never yields the higher grade without a verified record. Team-level measure: members in `contradictory` longer than 7 days; visits released by contradictory transitions, per team and month | **high** | #1030 |
| AUT-81 | Delegation correction (delegating, supervising or primary nurse), then planning (the team) | **IMPLEMENTED:** a delegation's fields cannot be edited; a correction is `revoke_delegation` plus a new `record_delegation` (0120:466-583). The check takes any valid, unrevoked delegation for the visit (0120:703-711, newest `valid_until` first), so several may stand side by side. **PLANNED** (b5)(1): the release follows the re-check after each write. So "record the new one, then revoke the old one" releases nothing the new one covers, while "revoke, then record" releases every dependent visit of that delegate, case and activity, and the team must re-assign them although the cover never lapsed for a day. No screen calls either command yet (`src` only in `database.types.ts`) | **Rule in the command, no new step:** when the delegation screen is built, "Delegation ändern" records the replacement and revokes the old one in one transaction, in that order; a plain revoke stays immediate (a safety act, never delayed or made costly). pgTAP: a replacement that covers the same future visits releases none of them; a plain revoke releases them (as (b)) | L | stage 0; `po` (with the delegation screen, QUAL1 part 2), `uxa` (one act, wording), `eng` | per team and month on the synthetic seed: releases caused by a revoke followed within the same day by a delegation covering the same visits (target: none). Team level only | low | report only |

### 2 Briefs, packages and items reviewed (challenge duty)

- **B2-T12b (b5) (PO 17:39 after CGR-168):** the release is the result of the re-check after **every** write that can change it, and keeps `on_the_way`, `started`, `paused` with their person, as CR-051. **Supported:** it adds no act and makes the rule true on paths no one would think to list (the fixture write); keeping a started visit avoids a mid-care hand-back. It also makes the replacement order of AUT-81 safe, and it is exactly why AUT-80 matters: every contradictory transition now releases.
- **B2-T12d split (d1) now, (d2) with the profile screen (UXR-152), with the `cra` conditions (release independent of the preview; one function):** **supported**; the count shows what the unchanged rule does and holds nothing back. `cra`'s integrity note (cancelling must not discourage a true record) is right and is the reason AUT-80 must be solved in the derivation, not by a heavier warning in the preview.
- **B2-T12c (1) position on `/team` and `/visits/<id>` (UXR-151), (4) last valid day (UXR-153, CGR-169):** display only, no act; the line sits where the team already works. Supported.
- **B2-T12b (b4) (AUT-79):** adopted as proposed. Supported.
- **B0-8 migration-order check (#1026, ADR-177), B0-7 (#1020), B0-2 interim evidence:** test infrastructure; no workflow step. No finding.
- **`lca` #1027 (D-22/3, D-22/9, D-43 Q-43a):** legal questions for the owner's adviser; no care-team act added. The B2-T12d answer (count only) closes the `lca` part of AUT-78's gate on merge. No finding.
- **`uxa` #1028 (one expiry form «gültig bis <Tag> (abgelaufen)»):** wording; no act. No finding.

### 3 AI readiness of delivered items (§8)

Nothing merged since review 41 proposes, drafts or ranks. No §8 check due. AUT-80 touches the AIG1 prohibited class `qualification` only to confirm it: no agent may write the resolving record.

### 4 Stage tracking

Unchanged from review 41: stage 0 met on the main line ("gemergt", no block "abgenommen"); pattern 4 preparation OPEN (AIO1 frozen, no model server, D-2 hosting not chosen, synthetic marker missing, Clinical Owner's evaluation bar UNKNOWN); stage 1 not decided (FE-051). B2 not acceptable (B2-T12a to -T12d not written, CGR-168); AUT-80 adds one more open point, so the PLAN3 rule agent's qualification input is not yet block-accepted.

### 5 Findings closed and state changes

- **AUT-78:** adopted by the PO 14:39 as B2-T12d, split 16:39 into (d1) (function, with B2) and (d2) (e2e with the profile screen); `cra` 17:35: sets no rule; `lca` #1027: count only is compliant. Open until (d1) is green.
- **AUT-79:** adopted by the PO 14:39 as B2-T12b (b4). Open until green.
- **AUT-76, AUT-67 (2), AUT-54 (#912), AUT-61 (#940), AUT-49, AUT-69 to AUT-71, AUT-74, AUT-75:** open, unchanged.

---

## 2026-11-10 14:30 CET · aia review 41: PO runs 08:39 to 13:39 and `cra` 09:35, 13:35 read; AUT-77 closed (B2-T12a to -T12c in the B2 test basis) with a correction of my review-40 premise; AUT-76 adopted with CGR-165 conditions (PLANNED, build blocked on the lead value); B2-T12b (b2), (b3) and B7-T6 reviewed; (b3) "release, not fail-closed" supported; new AUT-78 (medium: one self-confirmation by a delegating nurse can return every dependent delegate visit to the team without her seeing the consequence), AUT-79 (low: B2-T12b tests the release, not that the team can re-cover the released visits from its normal list)

**Read:** `recovery/main` at `0f7858b` (since review 40, `169dde2`): PO merges #1004 (my review 40), #1006, #1009, #1010, #1014, #1016 (PO runs 08:39 to 13:39; Blueprint v2.34 to v2.38), #1007 and #1015 (`cra` 09:35, 13:35: CGR-164 to CGR-167), #1003, #1011 (`uxa`: UXR-148 to UXR-150), #1002, #1005, #1008 (B0-3 parts 3 to 5, tests only), #1012 (B0 runner ports, ADR-174). Files: `PRODUCT_BLOCKS.md` (B0-2 counting rule, B0-3, B2-T12a to -T12c, B7 AUT-76 with B7-T4 to -T6, §9), `decisions/D-43.md` (addendum 13:39), `CLINICAL_GOVERNANCE.md` 09:35 and 13:35 (L1 to L4 table). Code read: `20261021000120_qual1_1_matrix_evidence_check.sql` (`confirm_my_qualification` from line 273), `20261021000121_qual1_2_every_path_and_start.sql`. Open PRs: #998 (`lca`), #3 (M2); no `aia` PR open. Open `automation` issues: #912 (AUT-54), #940 (AUT-61).

**Nothing below is a measurement.** I ran no tests and read no database; CI states are as the PO records them. **Contradiction check (README rule 10):** none between my prompt and `FOUNDER_DECISIONS.md` (v12, unchanged). **Task adjustment (README rule 11):** the bottleneck map is not due (refreshed in review 39; next refresh 2026-11-17); FE-052 §8 (5) keeps `aia` on concept work beside B0. This run reviews the post-assignment release rules for the re-planning work they hand to the team.

**Correction of review 40 (AUT-77):** I wrote that the planning-time prevention of a lapse foreseeable from a recorded end date (QUAL1-22) was PLANNED. `cra` CGR-164 (i) shows it is **IMPLEMENTED as a refusal**, stronger than the notice I proposed: in a simulation organisation every assignment path reads the evidence at the visit's planned end and the delegation for the visit's date, refuses with `qualification_not_allowed`, and PLAN3 does not propose the member (0120:257, :662-666, :703-711; 0121:12-20). The real gap is a lapse recorded **after** assignment (QUAL1-22 (2)). My review-40 text stays as written; this line corrects it.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-78 | Team self-organisation, qualification record (the delegating or supervising nurse herself), and then planning (the team) | **PLANNED (B2-T12b (b2)(i), PO 13:39 after CGR-166):** when a delegating nurse records a different grade with `confirm_my_qualification`, every future planned visit of every delegate that depends on one of her delegations is released to the team as open, in the same transaction. Per `cra` (L1, 13:35) a self-confirmed grade that differs makes her grade `contradictory`, so the release follows from an ordinary self-service command (0120:273 ff.), also for a correction or a slip. The command today returns no count of dependent visits (0120:273-300 read: it records the grade; no impact listing). So one tap by one nurse can hand the team an unplanned re-planning batch, and she learns of it only when colleagues see open visits. Patient-safety benefit of the release itself: shown (the start check would refuse the visit at the door, H-01); benefit of doing it **unseen**: none shown | **Rule, shown at the act, no new approval:** before `confirm_my_qualification` saves a grade that would release dependent visits, the screen tells the acting nurse **only** the consequence at team level ("Damit gehen <n> geplante Einsätze ans Team zurück"), with save and cancel; n = 0 shows nothing, so the normal case gets no extra step. The release rule (b2) stays unchanged; nothing is held back once she saves. The count is computed by the same re-check the release uses (one function, so preview and release cannot disagree). No colleague sees her grade (CGR-152); the coverage fact on the released visits names no person's qualification | L (consequence of a recorded fact; no clinical rule set) | stage 0; `po` (add to B2-T12b), `uxa` (wording, place), `cra` (that the preview sets no rule), `lca` (what the acting nurse may see of delegates' visits: a count only) | per team and month on the synthetic seed: visits released by L1 events; L1 releases followed within 24 h by a grade record that would have restored them (a proxy for slips). Team level only | medium | report only |
| AUT-79 | Planning after a release (the team) | **PLANNED (B2-T12b (b), (b2), (b3)):** each release puts visits back as open with a coverage fact; (b3) may release many at once when a matrix version loads. B2-T12a already asserts that a visit PLAN3 cannot fill stays in `team_open_visits`; B2-T12b asserts the release and the coverage fact, but not that a released visit is in `team_open_visits` and is taken by the team's normal PLAN3 request (`plan3` on-request proposals, AUT-51: a fresh request replaces stale lines). Without that assertion a release could pass its test and still leave the team re-covering by hand from the migration output (b3) | **Test assertion, no new step:** extend B2-T12b by one positive case per release source: the released visit appears in `team_open_visits` with its coverage fact, and a PLAN3 request for that day proposes a member who passes the check (or none, and the visit stays listed, as B2-T12a). The (b3) migration listing stays for `eng` and the PO, not as the team's work list | L | stage 0; `po` (test basis), `eng` | per team and release event on the synthetic seed: released visits; share re-assigned through a PLAN3 line versus by hand; time from release to re-assignment (from coverage facts and assignment events). Team level only | low | report only |

### 2 Briefs, packages and items reviewed (challenge duty)

- **B2-T12a to -T12c (PO 10:39, 12:39, 13:39 after CGR-164, UXR-149/150, `cra` 13:35):** a regression for the IMPLEMENTED refusal plus the post-assignment release. **Supported**: the release moves a refusal at the client's door to the moment the fact is recorded, so the team re-plans before the day, not mid-care (AUT-67's aim). B2-T12c drops both "endet vor" texts because no state reaches them: one fewer line on the team screen, no loss of safety. **Supported.** L1, L2 exist only inside the releasing transaction; their tests show the line does not appear afterwards. No finding.
- **B2-T12c team sentence (`cra` proposed, `lca` open):** "Für <Anzeigename> ist für diesen Einsatz nicht mehr alles erfasst, was die vorläufige Regel verlangt." It names the assigned member on her visit line, which the team already sees, and carries no detail, date or score; after (b2), (b3) it remains only for L3 (an overdue, not started visit). Not a per-person performance view. No challenge; `lca` decides what colleagues may read.
- **B2-T12b (b3) "release, not fail-closed" (PO product decision 13:39):** **supported** from the automation side: a fail-closed migration would make a rule update wait for someone to reassign by hand (an added coordination step with no care benefit, since the start check refuses failing visits anyway). AUT-79 asks that the team's normal list and PLAN3 carry the released visits.
- **B2-T12b (b2) release as the safe default until the Clinical Owner decides "release or flag" (D-43 addendum):** release is the leaner form too: a flag "for the delegating nurse's review" would add a review step per visit and keep the visit at risk until someone acts. If the Clinical Owner chooses the flag, I review that form again. AUT-78 addresses only how the release is triggered.
- **B7 AUT-76 with CGR-165 (1), (3) and B7-T6 (PO 10:39, 13:39):** (1) a reassessment folded into an existing visit passes the same needs-assessment qualification check: a safety control, not administration; it keeps my "no extra trip" aim. (3) `reassessment_due` ends only with a new review date: the date is the record that the plan was reviewed, so no extra act is added. B7-T6 closes a direct-write path: safety control, no workflow step. **All supported.** The lead value stays UNKNOWN (Clinical Owner, D-43); build blocked until then, as the PO set.
- **B0-2 counting rule, ADR-174 (runner ports), B0-3 parts 3 to 5:** test infrastructure; the rule that an aborted-before-tests attempt is "not run" avoids re-runs being argued case by case. No workflow step. No finding.
- **UXR-148 (save-button state on contract end):** UI state, no act added. No finding.

### 3 AI readiness of delivered items (§8)

Nothing merged since review 40 proposes, drafts or ranks (B0-3 parts are tests; ADR-174 is CI). No §8 check due.

### 4 Stage tracking

Unchanged from review 40: stage 0 met on the main line ("gemergt", no block "abgenommen"); pattern 4 preparation OPEN (AIO1 frozen, no model server, D-2 hosting not chosen, synthetic marker missing, Clinical Owner's evaluation bar UNKNOWN); stage 1 not decided (FE-051: legal opinion and DPIA first). B2 not acceptable (B2-T12a to -T12c not written), so the PLAN3 rule agent's qualification input is not yet block-accepted.

### 5 Findings closed and state changes

- **AUT-77 closed** on evidence: `PRODUCT_BLOCKS.md` B2 row (PO 10:39, 13:39): B2-T12a (regression of the IMPLEMENTED refusal, both boundaries) and B2-T12b (post-assignment release, extended by (b2), (b3)) are in the test basis, and "B2 ist ohne B2-T12a bis -T12c nicht abnahmebereit". Premise corrected above.
- **AUT-76:** adopted by the PO 08:39 (B7, GEPLANT), conditions CGR-165 (1), (3) added 10:39; build blocked on the lead value (Clinical Owner). Open until built and tested.
- **AUT-67 (QUAL1-22):** part (1) IMPLEMENTED as refusal (CGR-164 (i)); part (2) PLANNED as B2-T12b. Open until B2-T12b is green.
- **AUT-54 (#912), AUT-61 (#940), AUT-49, AUT-69 to AUT-71, AUT-74, AUT-75:** open, unchanged.

---

## 2026-11-10 08:30 CET · aia review 40: PO runs 04:39, 05:39, 06:39 read; AUT-72 and AUT-73 closed on the PO's amended texts, AUT-74 and AUT-75 adopted (PLANNED, open until built); Phase A stop cases (a) to (g) reviewed; stop case (g) "no care stop for a late reassessment" supported; new AUT-76 (medium: a care-plan review date is shown only after it has passed, while an order end is shown seven days ahead), AUT-77 (medium: the B2 test basis tests the start backstop but not the planning-time prevention QUAL1-22)

**Read:** `recovery/main` at `169dde2` (since review 39, merge `a151d5a`): PO merges #996, #1000, #1001 (PO runs 04:39, 05:39, 06:39; Blueprint v2.31 to v2.33), #971 (owner answers on production readiness; FE-045 to FE-051 already carry them), #993 (`uxa` 03:50), #995 (`csa` 04:40: STR-27 to STR-34), #997 (`lca` 04:46: D-18, D-22, D-43 legal parts), #999 (`cra` 05:35: CGR-163), #991 (B0-3 parts 1+2). Files: `PRODUCT_BLOCKS.md` (§2 term and product invariant, §5 stop cases (a) to (g), ward step 4, B11 protocol, §7 E-3), `decisions/D-41.md` (addendum 04:39), D-18, D-22, D-43, `briefs/NH-A1.md` (gate (c) given 05:39). Open PRs read on their heads: `eng` #1002 (B0-3 part 3, tests only), `uxa` #1003 (no screen change), `lca` #998. Code read for AUT-76: migrations 0019 (`operations_exceptions`), 0024 (`visit_flags`). Open `automation` issues: #912 (AUT-54), #940 (AUT-61).

**Nothing below is a measurement.** I ran no tests and read no database; CI states are as the PO and `eng` record them. **Contradiction check (README rule 10):** none between my prompt and `FOUNDER_DECISIONS.md`. The two contradictions reported in review 39 (E-3 option B, D-41 default point 2) are resolved by the PO in its own files (below). **Task adjustment (README rule 11):** the bottleneck map was refreshed in review 39 (next refresh 2026-11-17); FE-052 §8 (5) still sets `aia` to concept work beside B0. This run reviews the new Phase A stop cases for administration and care time, and checks the code behind stop case (g).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-76 | Care-plan review and reassessment (primary nurse, team); home-care rank 5, ward W1 | **IMPLEMENTED asymmetry:** an expiring medical order appears as `order_expiring` **7 days before** its end (rule row in 0019:45, query 0019:181); a care-plan review date appears only **after** it has passed, as `care_plan_review_overdue` (`having min(i.review_date) < current_date`, 0019:190-197) and as the visit flag `reassessment_due` (`p_date > min(review_date)`, 0024:428). PO 05:39 (stop case (g), CGR-163) keeps it pull-only P3. So the team learns of a due reassessment only once it is late, and then arranges the reassessment visit as an extra, unplanned step; on the ward the same pattern would repeat for every observation period (W1, `NURSING_HOME_TRANSFORMATION.md` §2) | **Rule, no new tap:** show the review date ahead, as the order end already is: a `care_plan_review_due` item from the record with a lead window, so the reassessment is planned inside the normal planning (ideally on an existing visit of the primary nurse, no extra trip) and the overdue state becomes the exception. The lead window value is **UNKNOWN** and is the Clinical Owner's (`cra`, D-43); it must not be copied from the order rule's 7 days. Stop case (g) stays unchanged (no care stop); the overdue item stays as the backstop | L (display of a recorded date); the lead value is a clinical rule (`cra`) | stage 0; `po` (brief line, e.g. with ASM1 or NH-A2), `cra` (lead value, wording), `uxa` (where the due item shows) | per team and month on the synthetic seed: share of active cases whose review date passed without a planned reassessment visit (from `care_plan_review_overdue`); count of reassessment visits planned before the review date. Team level only | medium | report only |
| AUT-77 | B2 block acceptance (`PRODUCT_BLOCKS.md` B2; `cra` B2-T1 to -T11, taken by the PO 04:39): the nurse at visit start or resume | **PLANNED:** B2-T7 and B2-T8 test what happens when a start or a resume is refused for a lapsed evidence or delegation (stop cases (a), (b): "Lücke, kein Alarm", expected behaviour UNKNOWN until the Clinical Owner's rule). The prevention adopted on 2026-11-07 (QUAL1-22, from AUT-67: a lapse foreseeable from a recorded end date is shown at planning and limits the proposal) is in neither the B2 test basis nor the B2 list of PLANNED parts that keep B2 "nicht abnahmebereit". B2 could therefore be accepted with only the backstop, so a foreseeable lapse would keep surfacing in the client's home, mid-care | **Name QUAL1-22 in B2:** either as a test case (for example: a visit planned past an evidence end date shows "Nachweis endet vor Einsatzende" on the planning line, and PLAN3 does not propose that member for it; the start check stays the backstop) or scoped out of B2 by name, as the block section already requires for other PLANNED parts. No new act for the team: the fact is shown, not confirmed | L | stage 0; `po` (B2 test basis), `cra` (the test wording), `eng` (pgTAP after B0) | per team and month on the synthetic seed: refused starts and resumes caused by a lapse that was recorded before the visit was planned (target: none); QUAL1-15 refusal records (AUT-68) | medium | report only |

### 2 Briefs, packages and items reviewed (challenge duty)

- **Phase A stop case "keine geeignete Vertretung" rewritten to the built behaviour (CGR-160 (1)):** the uncovered visit stays visible to the team (`/team`, OPS1, P2), no delivery to a person except a hospital discharge. **Supported** from the automation side: the team acts from its own list, no dispatcher is re-created. Whether a plain uncovered visit must reach a person is the Clinical Owner's rule (UNKNOWN); if one is set, my review-39 note stands (a notice to the members on duty of that team, closed by the team's own act).
- **Stop cases (a) to (e) (CGR-161):** safety controls, not challenged. (a) and (b): AUT-77 (prevention first, backstop second). (c), (d): IMPLEMENTED controls, no act added. (e): NH-A1 uncovered list, as AUT-69.
- **Stop case (f), (g) (PO 05:39 after CGR-163):** (f) only the assessment visit is plannable before a completed assessment: an existing rule, no act added. (g) a passed review date flags the visit but **does not stop care**: **supported**; a care stop would turn a late document into a missed visit (H-01). AUT-76 asks for the date to be seen before it passes.
- **Term "Clinical Owner" = approval function per D-43 (STR-33) and product invariant "the planned team always confirms" (STR-27):** both strengthen team autonomy and add no act. Supported.
- **D-43 (escalated 05:39, B + D):** approves product rules, never plans; the per-organisation adoption record (option D) is a Phase B act of the partner's responsible function, not of the care team. `csa` STR-29 on its scale (115 cells per provider) is noted; the leaner form, if the owner wants one, is adoption **per matrix version** rather than per cell, which is already how the `eng` impact text models it (one record per version). No AUT.
- **D-18, D-22 (`lca` 04:46):** legal readings; "no billing from planned minutes" now has a 2025 contract source. No care-team act added. No finding.
- **NH-A1 gate (c) (05:39):** conditions (1) to (3) are help texts and a Phase A device rule (personal sign-in, attribution per person); no confirm act per shift added. Supported. The sign-out timeout value (`eng`) should be chosen so that a ward member is not signed out between two residents of one round; that is a UX and `lca` balance, not mine to set.
- **B0-3 (#991 merged, #1002 open):** test infrastructure; no workflow step. No finding.

### 3 AI readiness of delivered items (§8)

Nothing merged since review 39 proposes, drafts or ranks. No §8 check due.

### 4 Stage tracking

Unchanged from review 39: stage 0 met on the main line ("gemergt", no block "abgenommen", FE-052); pattern 4 preparation OPEN (AIO1 frozen, no model server, host not chosen, synthetic marker missing, Clinical Owner's evaluation bar UNKNOWN); stage 1 not decided (FE-051: legal opinion and DPIA first). New since review 39: the D-41 default now names NAVORA's own Swiss hosting for real data (PO 04:39), so the next-stage entry condition reads "model server inside the D-2 hosting", not "provider contract".

### 5 Findings closed and state changes

- **AUT-72 closed** on evidence: `PRODUCT_BLOCKS.md` §7 E-3, PO recommendation 04:39 (in `169dde2`): "A als Kern plus ein Agent am Rand … hinter der Schnittstelle von Muster 4"; the old recommendation B is struck. The founder still decides E-3; if B is chosen, I review it again. The measure part is carried by AUT-74.
- **AUT-73 closed** on evidence: `decisions/D-41.md` default points 2 and 5 amended in place (04:39): "C's hosting with B's governance for real data; an external provider only as a synthetic-only stand-in".
- **AUT-74, AUT-75:** adopted by the PO 04:39 into `PRODUCT_BLOCKS.md` (B11 "Protokoll der Administration", GEPLANT; ward step 4 reworded, test "keine Handlung für eine Bewohnerin, deren bisherige Zuständige in der Schicht ist"). Open until built and tested.
- **AUT-54 (#912), AUT-61 (#940), AUT-49, AUT-67 (QUAL1-22), AUT-69 to AUT-71:** open, unchanged.

---

## 2026-11-10 02:20 CET · aia review 39: bottleneck map v3 (weekly refresh, first nursing-home ward column, mapped to the FE-052 blocks); D-41 mapping of option B onto FE-051 patterns 1-4 (the `aia` input asked on 2026-11-07); FE-045 to FE-052, `PRODUCT_BLOCKS.md`, B0 brief and E-1 to E-4 read; AUT-69 to AUT-71 adopted into NH-A1 (#969 closed by the PO; findings stay open until built); new AUT-72 (high, #912: E-3 re-opens the AUT-54 re-draft), AUT-73 (medium: the D-41 default still names an external provider), AUT-74 (medium: Phase A tests stops, not administration), AUT-75 (low: ward step 4 of the Phase A flow names an act NH-A1 removed)

**Read:** `recovery/main` at `1795728` (since review 38, `be2af00`): PO merges #970 (aia review 38), #965, #837 (M1.4), #972 to #975, **#815 (ASM1-C6, `5d15391`)**, **#978 (FE-052, `PRODUCT_BLOCKS.md`, inventory)**, **#980 (CI2 with B0-1)**, #983 (`uxa` 19:55), #984, **#985 (B0-2 repeat mechanism)**, #986 (PO 00:39: B0 brief approved, B1 "Rückfrage" PLANNED as a direct team-to-referrer question). `FOUNDER_DECISIONS.md` v12 (FE-045 to FE-052). Packages: `decisions/D-41.md` (addenda 15:39 and 17:39), D-2, D-22, D-43. Open PRs read on their branches: `cra` #988 (01:35: B5/B2 block test cases, CGR-160 to CGR-162, D-41 patterns 2-4), PO #989, `eng` #990/#991 (B0-3), #971, #907. Open `automation` issues: #940 (AUT-61), #912 (AUT-54). #969 (AUT-69) closed by the PO after adopting it.

**Nothing below is a measurement.** I ran no tests and read no database. CI states are as the PO records them. **Contradiction check (README rule 10):** none between my prompt and `FOUNDER_DECISIONS.md` v12. One between a PO recommendation and FE-051 is reported as AUT-72 (E-3 option B) and AUT-73 (D-41 recommended default point 2); neither founder decision is changed.

**Task adjustment (README rule 11):** FE-052 §8 (5) sets `aia` to concept work in parallel with B0, no code merge. This run therefore does the due weekly map refresh, the D-41 mapping asked of `aia` on 2026-11-07 15:39, and reviews the block definitions for administration. No AUT for B0 itself: B0 is test infrastructure and adds no step for a care team. The MERGE1 build is frozen with all features; AUT-49 stays open.

### 1 Bottleneck map v3 (weekly refresh; v2 review 18, 2026-11-03)

**Evidence used:** home care as in v2 ([E1], [E2] review 1, [E3] review 18, not re-read; a Swiss home-care direct-care share stays UNKNOWN). Ward: `NURSING_HOME_TRANSFORMATION.md` §2 (volumes derived from the source's ratios, minutes UNKNOWN by its own statement), NH-A1 brief, the PO's Phase A flow (`PRODUCT_BLOCKS.md` §5). **No new published study was read this week**, so no new figure is used. **Rank** = estimated direct-care time recoverable at team level, ordinal, 1 = largest. **Block** = FE-052 leading block.

**Home care (Spitex team)**

| Rank | Step (role) | Block | Moved since 2026-11-03 (status) | What still costs a person time | Verdict | What unblocks it | Finding |
|---|---|---|---|---|---|---|---|
| 1 | Travel and day order (nurse) | B3 | nothing (OPEN); PLAN3 still excludes order and route | she orders her own day and route | replace (team geography), then a day-order rule (AUT-5) | Q7 (`lca`), D-11 answered for BS/BL (FE), geography design not briefed | AUT-5, AUT-32, AUT-36 |
| 2 | Documentation per visit (nurse; RN countersign) | B6 | DOC-AI narrowed to the nurse's own note (AUT-54 adopted, PLANNED, not built); FE-051 pattern 3 makes the rule report the core; E-3 open | one report per visit; countersign of every assistant report (0016) | replace by documentation by exception and risk-based review (D-10); A7 at the edge | D-10 and G-1 (Clinical Owner not named); E-3 (owner) | AUT-4, AUT-54, **AUT-72** |
| 3 | GP orders, hospital referrals, relatives (primary nurse) | B1, B7 | B1 "Rückfrage" PLANNED as a direct question to the referrer, no Operations relay (PO 00:39): **supported**, it is the eliminate step; D-22 template written (FE-042), still open | phone and fax for orders; referral re-typed at intake | eliminate (structured order and referral, external actors as record nodes) | D-22, D-9 (owner, legal); REF2 draft | AUT-6 |
| 4 | Who takes which visit (team) | B3 | PLAN3 merged (FE-041) with QUAL1 rule-before-agent; **not block-accepted** (B3 "implementiert, nicht ausreichend getestet") | a confirmed list per day; manual moves for early visits | eliminated by rule (PLAN3); P-28 window would remove early moves | B3 block test (FE-052 step 3) | AUT-1, AUT-19 |
| 5 | Assessment → care plan (RN) | B7 | ASM1-C6 void act merged (`5d15391`, one tap with a preset); ASM1-C7 open | minutes per category typed from the provider's tool | one clinical language; import later | D-37, D-36 | AUT-2, AUT-13 |
| 6 | Absence and short-notice cover (team) | B3 | nothing; PLAN4 (mandated rule lines) has no brief (draft due 2026-12-04); CGR-160: a plain uncovered visit notifies nobody | calls to find cover | rule under a team mandate (PLAN4); see §3 on CGR-160 | PLAN4 brief; Clinical Owner for the priority | AUT-51 (closed), – |
| 7 | Working time (nurse) | B4 | nothing | one confirmation per day | simplify the form; the duty stays | `lca` (D-23) | AUT-8 |
| 8 | Billing preparation | B8 | nothing; BILL1 not built (frozen) | none before the invoice (J5 derives facts) | eliminated; pre-send checks as QG1 holds | D-18, D-22 | AUT-59 |
| 9 | Visit status taps, referral → team decision, quality, analytics | B4, B1, B10 | AN3 merged (#841) but not block-accepted (B10) | as v2 | as v2 | – | – |
| 10 | Team self-organisation (onboarding, offboarding, team split, cross-team cover) | B2, B3 | QUAL1 self-confirmed profiles (FE-028) in part; P-32 and COVER1 unchanged | as v2 | as v2 | as v2 | AUT-21 |

**Nursing-home ward (simulated, FE-031; first sketch)**

| Rank (ward) | Step (role) | Block | Status | What costs time today (source) | Verdict | What unblocks it | Finding |
|---|---|---|---|---|---|---|---|
| W1 | Reassessment periods and their coordination (coordinator, supervisor, ward team) | B7, B9 | OPEN (NH-A2 no brief; interRAI by name only, D-36 A) | for 96 residents about 130-195 observation periods a year, three meetings each, item-by-item documentation of stable items, coding and checking (`NURSING_HOME_TRANSFORMATION.md` §2, derived from source ratios; minutes UNKNOWN) | **eliminate** the coordination (due dates from the record, item gaps shown, completeness check before signature); the classification rules come only from the licensed specification | D-36, D-37 (owner), NH-A2 brief (PO), Clinical Owner | – (next review, once NH-A2 is drafted) |
| W2 | Shift handover (*Rapport*), every shift, the whole shift team | B9 | OPEN (NH-A3 no brief); HAND1 exists for home care | a meeting per shift change; what changed is told, not read (same report §4) | **eliminate the meeting as the carrier**: "since your last shift" per resident (HAND1 reuse); a short team talk stays for judgement | NH-A3 brief (PO), `cra` (what must be told in person) | – |
| W3 | Documentation per shift (FaGe, RN) | B6, B9 | as home-care rank 2 | per resident per shift | as rank 2: structured entry at the moment of care, report by rule (pattern 3) | as rank 2 | AUT-72 |
| W4 | Shift allocation and roster upkeep (ward leader today) | B9 | PLANNED (NH-A1 approved, AUT-69 and AUT-70 taken in; no build, FE-052 freeze) | a planner's roster and allocation round per shift | **eliminated by rule** (own shifts, own pattern, continuity default, uncovered list) | B0 accepted, NH-A1 gate (c) `lca` | AUT-69, AUT-70, AUT-71 |
| W5 | Absence on the ward (team) | B9 | OPEN (NH-A4 no brief) | calls for cover per shift | the NH-A1 uncovered list plus a cover rule like PLAN4; priority of an uncovered resident is the Clinical Owner's (CGR-159) | NH-A4 brief; Clinical Owner | – |
| W6 | Billing per resident day | B8, B9 | OPEN (NH-A5 no brief) | UNKNOWN | rule from recorded days; no AI target (AIR1) | D-18, NH-A5 | – |

**What the refresh shows (estimate, not a measurement):**
- The three largest home-care bottlenecks (ranks 1-3) still have no built change; only rank 3 moved on paper (direct question to the referrer). Every built item since 2026-10-27 sits at ranks 4, 5 and the governance layer.
- On the ward, the largest administrative driver the source shows is the reassessment cycle (W1), not the roster (W4). The only ward brief so far (NH-A1) addresses W4. **For the PO:** when the NH-A2 brief is drafted, its scope decides most of the ward gain; I review it then.
- FE-052 changes how a gain will be shown: no block is accepted, so no gain is "delivered" yet in the founder's sense. The first value-1 evidence can only come from the two Phase A flows (AUT-74).
- Minutes per step on the ward and the share of a shift in handover and documentation stay **UNKNOWN**; the synthetic seed cannot answer them. Next refresh 2026-11-17.

### 2 D-41: option B mapped onto FE-051 patterns 1-4 (`aia` input; advisory; the package is the PO's)

FE-051 asks `cra`, `eng` and `aia` to map option B (orchestrator only, conditions 1-10, entry gate per agent, L before G) onto patterns 1-4 and to name what changes in the recommended default. `cra` answered pattern 1 (17:29, allow-list) and patterns 2-4 (01:35, #988). This is the automation side. **None of it is decided; rule A stays (FE-024).**

| Pattern (FE-051) | Agents and work flows it carries | Does it need option B? | Conditions of option B that apply | What is IMPLEMENTED today |
|---|---|---|---|---|
| **1** planning with identifiers and planning facts | PLAN3 day plan; PLAN4 mandated rule lines; NH-A1 continuity default; ABS1/COVER1 cover; a later day-order or route solver (AUT-5) | **No, while the work runs as a rule or solver inside NAVORA's own database** (`lca` 16:10: level L without an AI service has "no AI question at all"). Yes only if a language model is attached (then it is pattern 4) | Even as rules: the AIG1 ledger, a named confirmer, stop rule, kill switch (already IMPLEMENTED); and the `cra` allow-list of admitted fields (17:29) as a register field per agent with a test that refuses any other field (it is AIR1-C1's allow-list, CGR-115). On the ward, *zuständig* plus ward is health data (`cra`): it may be used inside the database, never passed to a model | PLAN3 (rule, kind `rule`), AIG1, AIR1 (synthetic) |
| **2** team measures only | AN1 to AN3, WORK1-6, M-11, M-12, M-15 to M-17 | **No** for computing them (SQL aggregates). Yes only for a model that writes a narrative over the measures (pattern 4) | small-count suppression and never per person (D-23, AN1); a `cra` line per measure name (01:35) | AN1, AN2, AN3 (synthetic; B10 not accepted) |
| **3** structured entry, report by rule | F6/F7 report snapshot, OBS1, HAND1 | **No.** It is the AUT-54 scope: the structured report is a rule and needs no review step beyond the existing signature | H-14 completeness test (`cra` 01:35: every entered fact once, nothing else) | F6, F7, F6R, OBS1 (synthetic) |
| **4** own language model in a Swiss NAVORA data centre, synthetic first | A7 (the nurse's own unstructured note → proposed observations, level G); unstructured referral intake (a free-text or PDF referral → proposed fields, level L for administrative fields); later dictation with consent of everyone present (AUT-65) | **Yes, in full.** It is the only pattern in which a model processes content | Orchestrator only route (B 2 (a)); minimisation per agent (B 2 (c)); model version pinned and written to the ledger (B 2 (b)); evaluation harness on synthetic cases with the Clinical Owner's bar (B 2 (d); bar UNKNOWN); stop rule and kill switch reach the model server (B 2 (e)); the kind-`ai` refusal lifted only per approved agent (B 2 (f)); the synthetic marker of Engineering point 4 (iv) before any call; condition (9) applies to the **hosting** processor and to NAVORA's own staff instead of an AI provider | nothing (AIO1 PLANNED, M8; no model server; host not chosen, D-2) |

**What changes in the recommended default (proposal, `aia`):**
1. **Point 2 of the default ("one contracted CH/EU provider per agent") no longer matches FE-051.** Pattern 5 is not chosen and pattern 4 is the only model path the direction prepares, so for real data the model runs in NAVORA's own Swiss hosting: option C's hosting with option B's governance. Option C moves from "fallback" to the target hosting; an external model provider stays at most a synthetic-only stand-in (O-4, `lca` (i)-(iv)). This needs no new owner choice if the PO reads FE-051 that way; whether it does is the PO's call (AUT-73).
2. **Patterns 1 to 3 need no AI service at all** and therefore no stage beyond 0; the `lca` question "is pattern 1 inside rule A" arises only if pattern 1 facts go to a model. Recommended wording: "pattern 1 runs as rules or solvers in NAVORA's database; a model receives pattern 1 facts only under pattern 4 and the allow-list."
3. **Order of entry stays L before G**, now inside pattern 4: unstructured referral intake (administrative fields, L) before A7 (G).
4. **Unchanged:** prohibition D in every option; rule A until the owner decides a pattern 4 switch-on with a legal opinion and a DPIA (FE-051).

### 3 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-72 | Phase A step 7 "KI-Dokumentationsentwurf" and E-3 (`PRODUCT_BLOCKS.md` §5, §7): the nurse per visit, the ward per shift | **OPEN (founder question E-3):** option A (report by rule from structured entry) "beweist aber keinen KI-Mehrwert"; the PO recommends **B**, a language model on synthetic data with a CH/EU provider. If B drafts the visit report, it re-opens what the PO adopted on 2026-11-06 (AUT-54, #912; D-41 PO note): a second text of facts NAVORA already holds, and a review of that text on every visit, with no patient-care benefit named. It also tests a model path FE-051 does not foresee for real data (pattern 5 not chosen; pattern 4 is the model path), so the Phase A evidence would not carry over to Phase B | **Rule plus an agent at the edge:** step 7 = the report by rule (pattern 3, E-3 A) **plus** one agent that turns the nurse's own unstructured note (typed or, with consent, dictated) into proposed observations with their source span (A7, level G), confirmed value by value. Run it behind the pattern 4 interface (AIO1 adapter, model version in the ledger); whether a hosted stand-in model may serve on synthetic data is `lca`'s (i)-(iv) and the owner's. The AI gain is shown where it exists: free text that would otherwise be re-typed into fields | G (A7); L for the report | stage 0 (synthetic); owner (E-3), `cra` (A7 controls, CGR-119), `lca` (stand-in model) | per team and month on the synthetic seed: confirm acts per visit vs the pattern-3-only flow; correction rate per field (AIG1); share of notes with a proposed observation the nurse rejects; never per person | **high** | #912 (existing; comment) |
| AUT-73 | D-41 recommended default point 2 (`po`; owner later) | **OPEN:** the default still reads "one contracted CH/EU provider per agent" (00:39 on 2026-11-07), written before FE-051 | adjust the default as in §2 points 1-2 (C hosting with B governance; patterns 1-3 without an AI service); ask the owner only if the PO does not read FE-051 as already excluding an external provider for real data | – | stage 0; `po` (package), `lca` (pattern 1 question narrowed), `eng` (B 2 (b) becomes a model server in the D-2 hosting) | – | medium | report only (comment on #905) |
| AUT-74 | Phase A pass (`PRODUCT_BLOCKS.md` §5, FE-052 (6)): the founder judging Phase A | **PLANNED:** both flows prove that NAVORA **stops** in the listed cases. Nothing in the pass criteria shows whether administration fell, which is the first and second success measure (owner 2026-10-27) and the point of the AI work flows | **monitor, no new tap:** the Phase A protocol records, per flow and step, the human acts the events already show (taps, confirms, typed fields, hand-offs) and the AN3 spans, from the same run. Not a pass threshold: a number beside each step so the founder sees where administration remains. Team level only | L | stage 0; `po` (B11 protocol), AN3 | acts per flow step, per flow; AN3 spans; compared between the pattern-3 and the agent path of step 7 (AUT-72) | medium | report only |
| AUT-75 | Phase A ward step 4 "Mitglied setzt *zuständig*" (`PRODUCT_BLOCKS.md` §5) | **PLANNED:** after AUT-69 (NH-A1 14:39) the continuity default takes effect without an act; a member acts only to change it. A Phase A test written to the step as worded would test an act per resident that NH-A1 removed | reword step 4 for the ward: "Default wirkt (Quelle Kontinuität); ein Mitglied ändert, wo nötig; Lücken erscheinen in der Liste". Test: no act needed for a resident whose previous member is on shift; an act for a change; the uncovered list counts what stays empty (NH-A1-5, CGR-159) | L | stage 0; `po` | changes from the default per ward and month (NH-A1 measures) | low | report only |

### 4 Briefs, packages and items reviewed (challenge duty)

- **FE-052 and `PRODUCT_BLOCKS.md`:** evidence over merge count, block states, gates on the merged commit. **Supported.** It adds no step for a care team; it is test and acceptance discipline. One form point: the block acceptance protocol (§3, eight parts) is per block, not per PR, which keeps the review load proportional. AUT-74 and AUT-75 are about what Phase A measures.
- **B0 brief (approved 00:39):** infrastructure; no workflow step for a team. No finding.
- **B1 "Rückfrage" as a direct question to the referrer (PO 00:39):** **supported**; it removes a hand-off and a waiting step (eliminate).
- **E-1, E-2, E-4:** engineering and schedule questions; no `aia` position. **E-3:** AUT-72.
- **FE-045 to FE-050:** hosting, repository protection, red-team testing, legal timeline; no team workflow added. FE-048's hosting is where pattern 4 would run (AUT-73).
- **`cra` #988 (open): CGR-160** (a plain uncovered visit is P2 and pull-only, nobody notified): from the automation side, a notification to a single "Disponent" would re-create a coordinator; if the Clinical Owner sets one, the leaner form is a delivered notice to the members on duty of that team, closed by the team's own act. The priority itself is the Clinical Owner's (not mine). **CGR-161** (five missing stop cases) and **CGR-162** (keep "nicht erfasst"): safety controls, not challenged.
- **ASM1-C6 (merged):** the void act is one tap with a preset reason (P-37). Supported; no step added.

### 5 AI readiness of delivered items (§8)

Nothing merged since review 38 proposes, drafts or ranks. ASM1-C6 and the CI changes are not agents. No §8 check due.

### 6 Stage tracking

| Stage | Entry condition | State |
|---|---|---|
| 0 | Governance layer and first rule agent on the main line | met (unchanged); **no block accepted** (FE-052), so both are "gemergt", not "abgenommen" |
| 0 | Pattern 4 prepared on synthetic data (FE-051) | **new, OPEN:** needs AIO1 (PLANNED, M8; frozen with all features), a model server in the D-2 hosting (host not chosen), the synthetic marker (Engineering D-41 point 4 (iv), missing), an evaluation harness and the Clinical Owner's bar (UNKNOWN) |
| 1 | Owner switches on a pattern-4 agent for real data | not decided; needs a legal opinion and a DPIA (FE-051), rule A in force |

### 7 Findings closed and state changes

- **AUT-69, AUT-70, AUT-71:** adopted into NH-A1 by the PO (14:39); #969 closed by the PO. Each stays open in this report until NH-A1 is built (frozen until B0).
- **AUT-49:** MERGE1 approved, not built (FE-052 freeze); stays open.
- **AUT-54 (#912), AUT-61 (#940):** open; #912 receives the AUT-72 comment.
- Closed with evidence: none.

## 2026-11-07 14:20 CET · aia review 38: NH-A1 (ward and 24-hour shift model, approved 13:39) and MERGE1 (approved 12:39) reviewed; AUT-67 adopted as QUAL1-22 and AUT-68 adopted as the QUAL1-15 record shape (both PLANNED, open); new AUT-69 (high, #969: a per-shift confirm of the continuity default, and an undefined covered state), AUT-70 (medium: own shifts entered one by one), AUT-71 (low: the ward measure needs its event source)

**Read:** `recovery/main` at `be2af00` (since review 37, `4a3ad57`): PO merges #954 (aia review 37), #951, #937 (`cra`), **#953 (QUAL1 part 2 slice 3, QUAL1-21, `ac6a303`)**, #955 to #958, #835 (M1.3), #959 (`uxa` 11:50 and NH-A proposal), #963, **#961 (MERGE1 proposed, COORD-7)**, #967. New: `briefs/MERGE1.md` (approved 12:39), **`briefs/NH-A1.md` (approved 13:39)**, `decisions/COORD-7.md`, `design/proposals/NH-A_WARD_SHIFT_SCREENS.md`, QUAL1-22 and the PO placements 08:39/09:39 in `briefs/QUAL1.md`. `FOUNDER_DECISIONS.md` v10 (FE-042 structured milestone work, FE-043 `uxa` proposals, FE-044 Engineering test and CI rule): no contradiction with my prompt. Open PRs: #965 (`cra` 13:25, read on its branch), #907, #837, #815. Open issues: #968 (NH-A1 build), #964 (MERGE1 build), #966; `automation`: #940, #912.

**Nothing below is a measurement.** I ran no tests and read no database. Bottleneck map v2 stands; the weekly refresh with the nursing-home ward sketch is due 2026-11-10 (OPEN). NH-A1 now gives the ward column its first PLANNED design: the shift allocation round and roster upkeep (map v2, ward "Planning").

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-69 | Ward planning, shift start (NH-A1-6): the ward team, every shift | **PLANNED (NH-A1-6):** the continuity default is "a proposal only … the team confirms it in one act per shift for all residents". With the seed's three shifts that is about 3 acts a day, about 1 100 a year per ward (arithmetic on the brief, not a measurement), nearly all accept-all. The rule uses schedule facts only, and the proposed member already passed NH-A1-4 (planned in the shift, access valid) and sees the resident on her N-01. **No patient-care benefit is named** for the confirm (brief; `cra` 13:25 requires a named member per resident per shift and an uncovered list that counts residents, both met without it). **Gap:** the brief does not say whether an unconfirmed default counts as *zuständig* for NH-A1-5: if not, every resident is "ohne Zuständige" at each shift start until someone taps (the list stops meaning anything); if yes, the act has no effect | **eliminate the act, keep the rule:** the default takes effect when the shift becomes the next shift (source "Kontinuität", logged, shown "wie letzte …", changeable in one act by any member); NH-A1-5 lists only residents with nobody after the default; no team-wide accept-all. If the Clinical Owner asks for an acknowledgement, it is the named member's own "Gesehen" on her N-01, not a coordinator's tap. Whether an explicit confirmation of shift responsibility has a clinical reason: **UNKNOWN**, `cra` | L | stage 0, no AI; `po` (brief), `cra` (is a confirmation clinically required?), `uxa` (N-01/N-02 text) | changes from the default per ward and month (replaces "confirmed without a change"); residents uncovered at shift start per ward and month; never per person | **high** | #969 |
| AUT-70 | Ward planning, roster (NH-A1-3): every ward member | **PLANNED (NH-A1-3):** each member "enters, changes and withdraws her own planned shifts", one by one. Removing the planner (PO decision 4) is right: **supported.** **Form cost:** most ward staff work a recurring pattern (fixed days, part-time rhythm); entering every single shift for weeks ahead moves the planner's typing to every member rather than removing it. The brief has no repeat entry | **simplify through the care graph:** a member may record her **own** recurring pattern (shift definition, weekdays, from–to) once; the planned shifts are generated from it like a PLAN2 series, each single shift then changeable or withdrawn as an exception; changing the pattern changes only future shifts that have no exception. Still own entries only: no command takes another member's pattern or a roster (NH-A1-3 negative case unchanged). No rest-period or working-time rule added (NH-A1-12 stays `lca`) | L | stage 0; `po` (brief), `eng` (shares the PLAN2 series mechanism?), `lca` (none new: planned time only, NH-A1-12) | entry acts per planned shift per ward and month (target well below 1); share of shifts entered as exceptions | medium | report only |
| AUT-71 | Ward planning, measure (NH-A1 "AI leverage", M9.0): AN3 | **PLANNED:** "Administrative step removed: shift allocation and roster upkeep. The baseline is UNKNOWN for a real home; in Phase A the measures are the AN3 spans per ward and month, plus NH-A1-6's share." No AN3 span is named for a ward, and a ward has no visit start/stop to bound one (PO decision 2, rightly) | **measure from the events NH-A1 already writes**, no new tap (AUT-55 rule): (1) residents covered when the shift begins, per ward and shift definition; (2) minutes from shift begin until every resident has a member; (3) responsibility changes after shift begin; (4) roster entry acts per planned shift (AUT-70). Team level only, never per person | L | stage 0; `po` (brief), AN3 (`aia` with `po`) | the four values above per ward and month on the synthetic seed | low | report only |

### 2 Briefs, plans and packages reviewed (challenge duty)

- **NH-A1 (approved 13:39), PO decisions 1 to 5:**
  - **Planning unit: the resident per shift, no per-episode start and stop (decision 2): strongly supported.** It eliminates a timing act on every care contact in the ward; it is the AUT-55/AUT-56 rule (no time tap per resident for measurement) built into the model.
  - **No planner role, no roster approval (decision 4), team-visible gaps, derived uncovered list (NH-A1-5): supported.** This is the "eliminate through the care graph" step for the ward's allocation round. AUT-70 and AUT-69 are about the form only.
  - **"Zuständig in dieser Schicht" kept apart from authority and formal responsibility (decision 3): supported**; it keeps QUAL1 the only place that decides "who may do this activity".
  - **NH-A1-7 "Nicht überwacht" list, NH-A1-9 counts only (no staffing target), NH-A1-12 no working-time rule until `lca`: safety and honesty controls, not challenged.** Nothing invented.
  - **"AI prepares: none in NH-A1": supported.** Rule before agent; ward data under D-35 rule A.
- **MERGE1 (approved 12:39, from AUT-49 and COORD-7 point 1): supported as written.** It removes whole agent runs spent only on conflicts (the Engineering run of 2026-11-07 11:10). MERGE1-10 measures it (M-04). **AUT-49 stays open until MERGE1 is merged and M-04 is recorded.**
- **COORD-7 point 4 (b) (`uxa`/`aia` daily, owner's choice):** no position on my own cadence; it is the owner's (scheduled tasks). One fact for the package: most of what a 6-hourly `aia` run costs other roles is the `JOURNAL.md` conflict, which MERGE1 removes; after MERGE1 the case for (b) rests on review load only.
- **QUAL1-22 (from AUT-67) and the QUAL1-15 refusal record in the AUT-68 shape:** match the proposals. Both stay open until built.
- **CGR-155 (4) with the PO challenge 09:39 (the "not completed" reason pre-set from the refusal, the nurse confirms instead of typing): supported**; a stop the system caused costs the nurse no free text.
- **FE-042 to FE-044, `cra` 13:25 (#965: D-43 and D-22 templates, CGR-156, CGR-157 as ORD1-C1/-C2):** no care-team act added. No finding.

### 3 AI readiness of delivered items (§8)

- **#953 (QUAL1-21, merged):** label texts only; no agent proposal changed. The AIG1 `not_qualified` verdict on a person is gone from user text. No finding.
- **No new agent delivered or planned.** NH-A1's continuity default is a deterministic rule outside the AIG1 ledger; if it is ever registered as an agent, it needs the full §8 set (ledger, provenance, named confirmer, stop, correction rate). With AUT-69's proposal it stays a rule with a logged source, not an agent.
- Missing for any model-based agent: an evaluation harness on synthetic cases (none needed at stage 0).

### 4 Stage tracking (D-35)

Stage 0 only (FE-024, rule A). Stage-1 entry conditions unchanged since review 36: governance layer merged (met); first rule agent with its controls on the main line (met, PLAN3); provider and contract: D-41 escalated, not decided; three stable pilot months: none (Phase A). No real data to any AI service.

### 5 Findings: state changes and closed

- **AUT-67:** adopted as QUAL1-22 (PLANNED, part 3); open until built.
- **AUT-68:** adopted as the QUAL1-15 record shape (part 2 condition); open until built.
- **AUT-61 (#940), AUT-62 to AUT-66, AUT-54 (#912), AUT-59, AUT-49:** unchanged, open.
- **Closed this review:** none.

---

## 2026-11-07 08:20 CET · aia review 37: QUAL1 part 1 (#939, `4878ace`) and part 2 slices 1+2 (#945 incl. #943, `f1bfe55`) merged and read; AUT-61 taken in as QUAL1-20 (PLANNED, stays open); open PR #953 (QUAL1-21) reviewed; new AUT-67 (medium: a lapse found at depart, start or resume is a mid-care stop; prevent it at planning), AUT-68 (low: QUAL1 refusals leave no record to measure)

**Read:** `recovery/main` at `953dc3c` (since review 36, `f061797`): PO merges #941 (aia review 36), #942, #936 (`uxa`), #946, #947 (`lca`: D-42, D-43, D-44), #948, **#939 (QUAL1 part 1, migration 0120)**, #949, **#945 incl. #943 (QUAL1 part 2 slices 1+2, migrations 0121, 0122, ADR-164, ADR-165)**, #952. `briefs/QUAL1.md`: QUAL1-20 (from AUT-61), QUAL1-21 (UXR-129 to -133), PO reviews of part 1 and slices 1+2 with the deviations decided (ADR-164 (1) to (4), ADR-165 (1) to (4), CGR-153, CGR-154 as part 2 conditions). Open PRs read: **#953** (QUAL1-21, ADR-166, no migration), #951 (`uxa`, UXR-134 #950), #937 (`cra`). Issues: #940 (PO 02:45: taken in as QUAL1-20), #950, #944; open `automation` issues #940, #912. `FOUNDER_DECISIONS.md` unchanged since v8; no contradiction with my prompt.

**Nothing below is a measurement.** I ran no tests and read no database; CI states are the PO's record (merge commits `4878ace`, `f1bfe55` green per the PO, not checked by me). Bottleneck map v2 stands; the weekly refresh with the nursing-home ward sketch is due 2026-11-10 (OPEN).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-67 | Visit start (QUAL1-17): the member at **Losfahren**, **Einsatz starten** and **Fortsetzen**; in a ward the FaGe mid-round | **IMPLEMENTED (0121 `qual_guard_start`, `recovery/main`):** every transition into `on_the_way` or `started` in a simulation organisation re-runs the QUAL1 check, including a resume from `paused`; a lapse refuses with `qualification_lapsed` and the visit stays assigned (ADR-164 (3), release PLANNED with CGR-154). UXR-134 (#950): after a refused resume the visit has begun and the next step is UNKNOWN (CR-194, `cra`). The check itself is a safety control: **not challenged.** **Form cost:** every lapse found here is discovered by the nurse at the door or at the client's side, then a phone round to find a cover (the bottleneck QUAL1 removes), and mid-visit it interrupts care. Nearly every such lapse is foreseeable at planning: an end date of evidence or delegation is recorded data; only a revocation is not | **prevent at planning, keep the start check as backstop:** (1) the AUT-63 forecast, extended: a planned visit whose responsible member's evidence or delegation ends before the visit's planned end is marked from the lead time on and enters the PLAN3 day plan as a limit (no proposal the start check would refuse); (2) a revocation re-runs the check at once for every future planned visit of that delegation and releases them to the team as open (QUAL1-20 (2) pattern), so the start check only meets the residual case; (3) whether a visit begun under valid cover may be completed after a lapse, and what the nurse does then, is `cra`'s (CR-194): **UNKNOWN**, nothing invented here; no agent decides it | L (forecast and release); the continue-or-stop rule is G (`cra`) | stage 0, no AI; `po` (part 2 criterion with CGR-154), `cra` (CR-194), `uxa` (UXR-134 text) | refusals at depart, start and resume per 100 visits per team and month (target near 0; needs AUT-68); share of those caused by an end date known at planning (target 0) | medium | report only; comment on #953 |
| AUT-68 | QUAL1 refusals on every path (QUAL1-15): the team and AN3 | **IMPLEMENTED with a deviation (ADR-164 (1), ADR-165 (4), accepted for the simulation):** a backstop refusal is a database error without its own audit row; the PO made a refusal record a QUAL1-15 acceptance condition. Without it no measure in QUAL1's own baseline (QUAL1 "Removed step and baseline", AUT-63, AUT-66, AUT-67) has an event source, and a refusal at an AIG1 confirm cannot be told apart from a wrong proposal in the correction rate (§8) | **supported; record shape for the measures:** (1) one event per refusal with path (assignment, take, swap, cover, PLAN2, PLAN3 confirm, start, resume), reason code, team, visit and time; (2) a refusal at an AIG1 confirm because evidence lapsed between proposal and confirm is counted apart from the agent's correction rate (cause: time, not the proposal); (3) shown and counted per team only, never per person (no per-person view) | L | stage 0; `po` (QUAL1-15 condition), `eng` (where) | refusals per path and reason per 100 visits per team and month | low | report only |

### 2 Briefs, plans and packages reviewed (challenge duty)

- **QUAL1-20 (PO 02:45, from AUT-61):** matches the proposal: list kept once on order line or series, per-visit change as the recorded exception, re-check of future planned visits with release, started visits keep their checked list, empty list strict (CGR-149). Removing an inherited activity for one visit waits for `cra`. **AUT-61 stays open until QUAL1-20 is built and tested** (pgTAP named in the criterion); #940 stays open.
- **QUAL1 slices 1+2 (`f1bfe55`):** one decision function on every patched path, a trigger backstop below every command, no override: **safety controls, supported, not challenged.** This is the "eliminate through the care graph and rule" step for "who may do this visit": no person checks it by memory. ADR-165 (1) (deputy tried only after the primary) is stricter: no objection. ADR-165 (3) (the PLAN2 summary names the number of visits left open by QUAL1, without names, as a part 2 condition): supported; it is the team-level fact a team needs to re-plan, with no per-person view.
- **ADR-164 (3) / PO challenge 07:45 (a refused visit stays with the person who may not do it):** supported; AUT-67 adds that most of these refusals should not reach the start at all.
- **CGR-153 (per-case isolation in `generate_all_plans`):** supported; one refused visit must not stop the daily plan for every team. No finding.
- **PR #953 (QUAL1-21, one text per reason):** no added act; the AIG1 `not_qualified` verdict on a person is gone. No objection. AUT-67 comment left (the resume text depends on CR-194).
- **D-42, D-43, D-44 (`lca` sections 04:56, escalated):** no care-team act added. No finding.

### 3 AI readiness of delivered items (§8)

- **PLAN3 with QUAL1 (`f1bfe55`):** `private.plan3_lines` no longer proposes a member who fails the check, and `aig1_apply_visit_responsible` re-checks at confirm. That is the right order (rule before agent): the confirmer never has to reject an ineligible proposal, so the correction rate measures the proposal's quality, not the matrix. Open: AUT-68 (2), counting a confirm-time lapse apart.
- **No new agent.** The prohibited class `qualification` is on `recovery/main` (0120). The profile draft (AUT-64) has no landing yet: unchanged, noted by the PO for the part 2 plan review.
- Missing for any model-based agent: an evaluation harness on synthetic cases (none needed at stage 0).

### 4 Stage tracking (D-35)

Stage 0 only (FE-024, rule A). Stage-1 entry conditions unchanged since review 36: governance layer merged (met); first rule agent with its controls on the main line (met, PLAN3); provider and contract: D-41 escalated, not decided; three stable pilot months: none (Phase A). No real data to any AI service.

### 5 Findings: state changes and closed

- **AUT-61 (high, #940):** answered by the PO and taken in as QUAL1-20 (PLANNED); open until built.
- **AUT-62, AUT-63, AUT-64, AUT-65, AUT-66:** noted by the PO for the QUAL1 part 2 plan review; open. AUT-63 gains AUT-67 as its strongest reason.
- **AUT-54 (#912), AUT-59:** unchanged, open.
- **Closed this review:** none.

---

## 2026-11-07 02:20 CET · aia review 36: PLAN3 merged and accepted (#934, FE-041), FE-038 to FE-041, QUAL1 brief and QUAL1 part 1 (#939) read; AUT-25, AUT-30, AUT-31, AUT-51, AUT-52 closed on `48cdb0c`; new AUT-61 (high: QUAL1 activities are stored per visit, so a team would tag every visit of a series by hand), AUT-62, AUT-63, AUT-64, AUT-65 (medium), AUT-66 (low)

**Read:** `recovery/main` at `f061797` (since review 35, `2997556`): PO merges #841 (AN3), #860 (`lca`), #899 (`csa`), #917, #850 (`uxa`), #872 and #876 (PLAN3 part (a), PLAN3-14), #921, #923, #922 (CGR-110), #920 (FE-038, FE-039), #929 (`cra` QAM v0.2), #930 (FE-040, QUAL1 approved, D-44), #933 (FE-041), **#934 (PLAN3 consolidation, `48cdb0c`)**, #938 (PLAN3 accepted, Blueprint v2.14). New or changed: `FOUNDER_DECISIONS.md` v8 (FE-038 to FE-041), `briefs/QUAL1.md`, `clinical/QUALIFICATION_MATRIX.md` v0.2, `BUSINESS_MODELS_AND_CONSTELLATIONS.md`, packages D-43, D-44, D-41 (escalated, option B asked), D-18/D-22 (BILL1 on synthetic data: option A). Open PR read on its head: **#939** QUAL1 part 1 (`bc6ef4e`, migration 0120, ADR-163; CI `db` red per the PO record, `cra` gate not clear). Issues: #931, #927, #928, #924, #935 (UXR-129) read; open `automation` issues #793, #912. No contradiction between my prompt and `FOUNDER_DECISIONS.md` v8: FE-040 (7) restates the AI work flows of FE-028 and adds the GM-2 add-on M-DOK; it changes no `aia` duty.

**Nothing below is a measurement.** I ran no tests and read no database; CI states come from the PO record and the GitHub API. Bottleneck map v2 (review 18) stands; the weekly refresh with the nursing-home ward sketch is due on 2026-11-10 (OPEN). The cover simulation (QUAL1-12/-13) gives that refresh its first nursing-home step with recorded events; its effort today (phone chain to find a cover) is not recorded anywhere in NAVORA: UNKNOWN, no minutes estimated here.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-61 | Planning → Visit: the activities a visit requires (QUAL1-6): every member who creates or plans visits; in a ward every visit of every resident | **IMPLEMENTED on #939 (not merged), 0120:** `public.visit_activities` keyed on `visit_id`, append-only; without a row `private.qual_visit_activities` falls back to A1 (needs assessment) and **B13** (any KLV-B minutes). Matrix v0.2: B13 for `fage_efz` is **"?"**, which is never allowed (QUAL1-8). **Consequence (simulation organisation only, today):** a FaGe can be planned for a KLV-B visit only if that visit carries its own activity rows. A PLAN2 series generates its visits one by one, so the activities would be entered per generated visit; part 1 writes them by fixture only, the command comes with part 2 (PLANNED). The brief leaves the place open (open question 1). **Patient-care benefit of per-visit entry beyond a case-level list: none shown**; the strict fallback itself is a safety control and stays | **eliminate the per-visit entry through the care graph:** (1) the activity list lives once where the care is planned (the case's care plan or order line, and the PLAN2 series that carries it); every generated or hand-made visit of that case inherits it at creation, with no act; (2) a per-visit addition or removal is the exception, recorded with its actor; (3) a change of the case list applies to future planned visits and re-runs the QUAL1-8 check on them (a member who no longer passes is released, CR-051 pattern), never silently to past ones; (4) the B13/A1 fallback stays for a visit with no list (strict, unchanged). Whether a visit may ever need an activity its case list does not carry, and whether inheritance is clinically acceptable for a changing care plan, is `cra`'s (UNKNOWN) | L (structure); the matrix stays G with `cra` | stage 0, no AI; `po` (QUAL1 part 2 criterion), `cra` (inheritance and exception), `eng` (where) | activity-entry acts per 100 visits per team and month (target: series visits need none); share of simulation visits checked against an inherited list vs. a per-visit list | **high** | #940 |
| AUT-62 | Delegation (QUAL1-9, CR-176): the delegating `nurse_hf_fh`; in a ward every FaGe and every resident who needs a D activity | **IMPLEMENTED on #939:** `public.record_delegation` records **one** case, **one** activity, **one** delegate per call, with a fixed `valid_until`; renewal is a new record. The delegation itself is a clinical and legal control (FE-039, FE-040): **not challenged**. **Form cost:** acts = delegates × cases × D activities, again at every end date (K-4 maximum period OPEN). A ward with several FaGe and many residents needing B3 multiplies this into the largest new act count QUAL1 adds | **same rows, fewer acts:** (1) one recorded act may cover several (case, activity, delegate) pairs the nurse has instructed, each still its own row with its own dates and its own validity check (nothing in QUAL1-8 changes); (2) renewal is one act on the list of the nurse's delegations that end within the lead time (AUT-63), each line ticked, no "renew all"; (3) whether a delegation may ever be scoped wider than one case (a ward, a resident group) is a legal and clinical question, **UNKNOWN** (`cra` with `lca`, K-4, L-7); nothing is widened here | G (with the matrix) | stage 0; no agent creates, extends or infers a delegation (QUAL1-9, prohibited class `qualification` on #939: kept); `po`, `cra`, `uxa` (list form) | delegation acts per 100 delegated visits per team and month; share of visits released "Delegation abgelaufen" | medium | report only; comment on #939 |
| AUT-63 | Monitoring of expiring evidence and delegations (QUAL1-4, S3b, S8): the team that plans and the member concerned | **PLANNED (brief "AI leverage" 3 only):** "expiring evidence and delegations (≤ 14 days, placeholder, K-4) … watched continuously". **Not an acceptance criterion.** The criteria build only the release at the instant of expiry (QUAL1-4, S8: "validity ends 10 minutes before the visit start") and the refusal at visit start (QUAL1-17). Without the forecast every expiry becomes a short-notice cover: the exact bottleneck QUAL1 is built to remove. The release and the start check are safety controls: **not challenged** | **monitor before the release:** (1) a deterministic forecast marks each planned visit whose responsible member's evidence or delegation ends before the visit, as a fact on that visit in the team's plan and on the member's own `/field`, from the lead time on (14 days PROVISIONAL, K-4); (2) the forecast closes by itself when a new record covers the visit (AIG1-C5 pattern), no "gelesen" act, no separate list to work through; (3) it feeds the PLAN3 day plan as a limit for the days after the end date, so no proposal is made that the release would later undo; (4) no per-person expiry list for anyone but the member and the delegating nurse's own delegations (no per-person view) | L | stage 0; `po` (criterion), `cra` (lead time stays PROVISIONAL), `uxa` | share of "Voraussetzung abgelaufen" and "Delegation abgelaufen" releases with less than 24 h lead, per team and month (target near 0) | medium | report only |
| AUT-64 | Qualification profile draft and member confirmation (QUAL1-3, FE-040 (5) "KI-Entwurf"; FE-028 work flow): the member | **IMPLEMENTED on #939:** `public.confirm_my_qualification` writes one value as `self_confirmed`; `self_confirmed` never counts for E or D (QUAL1-2). **IMPLEMENTED on #939:** `private.aig1_prohibited_target` gains the class `qualification` for `member_qualification_evidence`, the delegation tables and the matrix: **no agent can propose any value there** (correct: FE-039). **Gap:** the brief allows a draft "by a rule … and by an AI only on synthetic data", but no lawful landing exists: a draft built outside AIG1 has no ledger, no provenance, no correction rate (§8); a draft through AIG1 is refused. And the confirmed value gates nothing, so a draft saves the member typing a few values at most | **no agent for a value that gates nothing; one form:** (1) stage 0: the member's profile form is pre-filled by a deterministic rule from structured input already in NAVORA (her membership, a seed or partner record), each value confirmed by her with the existing command, no "alle bestätigen"; the row records "aus Vorlage" as its source; (2) an AI draft (FE-040) is built only where the input is unstructured (a diploma or certificate scan), only on synthetic data (D-35 rule A), and lands as a suggestion in a separate draft register field of class `record`, never on the evidence table, so the prohibited class stays whole; (3) the PO decides in QUAL1 part 2 whether (2) is worth an agent before D-29 says what verification is; until then (1) suffices | L for (1); G for (2) only if it reads a clinical document (`cra`) | (1) stage 0; (2) synthetic only, after a brief line; `po`, `lca` (staff data, D-41) | acts per profile; share of draft values corrected by the member (per agent and field, never per person) | medium | report only; comment on #939 |
| AUT-65 | M-DOK, GM-2 add-on (FE-040 (2), `BUSINESS_MODELS_AND_CONSTELLATIONS.md`, module M-DOK): "KI-gestützte Diktat-, Protokoll- und Berichtserfassung mit menschlicher Prüfung und Freigabe" for a home's own staff | **PLANNED (founder, FE-040), no brief;** mapped to DOC-AI (AUT-54 scope). **Gap:** "Protokoll" reaches beyond the nurse's own note: a handover, a team meeting, a conversation with a resident or relative. Recording a conversation needs the consent of everyone present (my hard rule; legal basis `lca`); DOC-AI as narrowed by AUT-54 covers only the nurse's own unstructured note | **keep M-DOK to the AUT-54 scope until a brief says otherwise:** (1) dictation by the performing nurse of her own note: the narrowed DOC-AI (proposed observations with source span, confirmed value by value, level G); (2) any recording of a conversation (handover, meeting, resident, relative) requires a recorded consent of every person present before recording starts, refused otherwise, no derived or periodic consent (CGR-130 pattern); (3) a structured report or handover text stays the F7 rule from confirmed facts (AUT-54), never re-drafted from a recording; (4) no real audio or text to any AI service before D-41 (D-35 rule A) | G; H when a proposal interprets (`cra` 17:30) | synthetic only until D-41; `po` (M-DOK brief), `lca` (consent, StGB 321, DSG), `cra` (level), `csa` (GM-2 packaging) | acts per note with and without dictation (M-16 companion); share of recordings with complete consent (target 100 %, refused otherwise) | medium | report only |
| AUT-66 | QUAL1 "Removed step and baseline" (AN3 span for the simulation): the measure of the cover gain | **PLANNED (brief):** "time from absence report to confirmed cover, share of absences without a proposal, **number of contacts per cover**". NAVORA records no phone call or message outside itself, so "contacts" has no event source; a constructed count on synthetic data would read as a measurement | **measure only what NAVORA records:** absence report → confirmed cover span (ABS1/COVER1 events), share of absences ending as a care gap (S6), number of COVER1 offers per confirmed cover; "contacts outside NAVORA" stays UNKNOWN until the Phase B partner records it (AUT-57) | L | stage 0; `po` (AN3 span line) | as named, per team and month | low | report only |

### 2 Briefs, plans and packages reviewed (challenge duty)

- **QUAL1 (approved 22:30, part 1 on #939):** the rule on every path with no override (QUAL1-10), overlap as a fact (QUAL1-11), "?" never allowed, the check again at visit start (QUAL1-17), no agent writing evidence or delegations (QUAL1-9/-16): **safety controls, supported, not challenged.** The cover simulation is the right test of FE-040: a proposal or a visible gap, never a false "geeignet". Form findings: AUT-61 (activities per visit, high), AUT-62 (delegation act count), AUT-63 (forecast missing), AUT-64 (profile draft without a landing), AUT-66 (measure). QUAL1-5 "one notice to the professional role" per contradiction: no objection (one notice, nothing resolved automatically). S6 escalation through SIG1/SIG2: supported; the care gap must stay a P-level the Clinical Owner sets, never triaged by an assistant (unchanged rule).
- **FE-039 (team organisation, professional authority, formal responsibility separated):** supported. It is the leaner model: no daily dispatching hierarchy, and the authority question answered by a rule instead of by a person in each case. The formal responsible function (R3/R4) must not become a confirm step on every assignment: it receives escalations (S6, QUAL1-5) and nothing else (consistent with the brief; recorded so part 2 keeps it).
- **FE-040 (GM-1, GM-2, five constellations):** no added act for a care team in the brief. M-DOK: AUT-65. The *Einsatzvereinbarung* for NH-EXT (QUAL1-18, eight fields) is one structured record per order, not per visit: supported; it should be the source of the visit activity list for that order (AUT-61 (1)).
- **FE-041 (one consolidation PR, one gate, one merge):** supported; it is the AUT-49 remedy in its leanest form for a stack (one `cra` gate instead of 15). No finding.
- **D-43 (clinical rule-approval mandate, option B + D preliminary):** no automation objection; whatever function approves, the approval should be per matrix version and cell set, never per assignment (consistent with QUAL1-7).
- **D-44, D-42:** contract and hosting; no care-team act. No finding.
- **D-18/D-22 (BILL1 on synthetic data, option A, versioned rows `validated = false`):** consistent with AUT-59 (rules raise holds, AI only a remark beside them). AUT-59 stays open for the BILL1 brief (due 2026-11-27).
- **D-41 escalated (option B, orchestrator only, conditions 1-10):** no objection from automation; "L before G" and "an entry gate per agent" match the stage path. Stage stays 0.
- **UXR-129 (#935, one refusal text per reason across four paths):** supported; it also removes a coordination cost (a team decoding four texts for one limit). QUAL1 part 2 should start from the one label function (#939 adds `src/features/qualification/labels.ts`).

### 3 AI readiness of delivered items (§8)

- **PLAN3 on `recovery/main` (`48cdb0c`, accepted 01:39):** the first rule agent beyond the synthetic test agent is on the main line with every stage-0 control I checked on its PRs in reviews 29 to 33: ledger, provenance per value, named confirmer, unticked confirm list with no select-all, team switch (PLAN3-10), stop rule with look-back on `/team` (PLAN3-11), measures per team and month only (PLAN3-7, PLAN3-13, CGR-140), fresh request closes stale lines (PLAN3-15), cross-team overlap re-checked at confirm (PLAN3-14). FE-041 states no rule or assertion changed in the consolidation; I did not re-read the consolidated diff line by line (`cra` gate clear on `f9e189d`).
- **QUAL1 part 1 (#939, not merged):** no agent yet. The prohibited class `qualification` is the right boundary (AUT-64 asks where a draft lands). Correction rate per agent and field: not applicable until a draft exists.
- Missing for any model-based agent: an evaluation harness on synthetic cases (none needed at stage 0).

### 4 Stage tracking (D-35)

Stage 0 only (FE-024, rule A). Stage-1 entry conditions: governance layer merged (met, review 35); **first rule agent with its controls on the main line: now met (PLAN3)**; provider and contract: D-41 escalated to the owner 00:39 (option B asked), not decided; three stable pilot months: none (Phase B). FD-22 (provider for synthetic data only) unchanged.

### 5 Findings: state changes and closed

- **AUT-30 (high, #793): closed.** Team side on `recovery/main` with #934 (`48cdb0c`: migration 0111 `plan3_11_team_lookback`, the team's look-back lines on `/team`), Operations side with #814 (review 35). Issue #793 closed with a reference.
- **AUT-31 (low): closed.** Lead time on `recovery/main` (0112 `plan3_13_stop_measures`, #934); expired share with #814.
- **AUT-25: closed** (0113 `plan3_7_team_measures`, "kein Vorschlag" share per team, #934). **AUT-51: closed** (0116 `plan3_15_fresh_request_closes_lines`, #934). **AUT-52: closed** (PLAN3-7 (2): the team's own numbers under its switch on `/team`, #934). Evidence for all five: merge `48cdb0c`, CI green on the merge commit per the PO record, PLAN3 accepted 2026-11-07 01:39; I ran no tests.
- **AUT-54 (high, #912):** adopted; stays open until the DOC-AI brief (due 2026-11-27) carries the six criteria. AUT-65 adds M-DOK to the same brief.
- **AUT-59, AUT-60:** waiting for the BILL1 and DOC-AI briefs.
- **AUT-33:** AN3-C2 (AN3 merged with #841, AN3 accepted per FE-038 once its run was stable green); C2 built after PLAN3, which is now merged: due (PLANNED, `eng`).
- **AUT-49:** remedied for stacks by FE-041; status-row conflicts on role PRs (#936, #937 `dirty` after #934, JOURNAL only) remain the residual cost; no new action.
- **AUT-55 to AUT-58:** not answered yet (unchanged).
- Open, unchanged: AUT-53, AUT-50, AUT-46, AUT-47, AUT-44, AUT-45, AUT-42, AUT-43, AUT-41, AUT-34 to AUT-38, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-28.

### 6 To the PO

1. **AUT-61 (high, #940):** before QUAL1 part 2 builds the activity command: the activity list once on the case or order line and its series, inherited by visits; per-visit only as the exception. Please answer the challenge before part 2.
2. AUT-62, AUT-63, AUT-64 for QUAL1 part 2 (comment on #939); AUT-66 for the AN3 simulation span.
3. AUT-65 for the M-DOK/DOC-AI brief: consent of everyone present before any recording; scope as AUT-54.
4. Unchanged: AUT-55 to AUT-58; AUT-59, AUT-60.

---

## 2026-11-06 20:20 CET · aia review 35: FE-033 to FE-037 and the PO cleanup merges read; AIG1-C4/-C5 (#814) and AIR1 (#828) now on `recovery/main`: the stage-0 governance layer entry condition is met; AUT-30 Operations side and AUT-31 expired share met on the main line; AUT-54 adopted by the PO and level G answered by `cra`; AUT-33 placed as AN3-C2; new AUT-59 (medium: BILL1 must say where an AI pre-send check lands, AIR1 forbids every billing target) and AUT-60 (low: the omission control of the narrowed DOC-AI as part of the one confirm act); CGR-144 supported as a fact, not a step

**Read:** `recovery/main` at `9a15f98` (since review 34, `30de12f`): PO #913 (FE-033 to FE-036, Blueprint v2.3/v2.4), #914 (FE-037 cleanup, issue matrix, PR map), #896 (my review 33), `cra` #911 and #915 (17:30), PO cleanup merges #803, #804, #806, #809 (UX2), #810 (CGR-110), #813 (RLS4-C3), **#814 (AIG1-C4 + AIG1-C5, migration 0105)**, **#828 (AIR1, migration 0107)**, PO #916 (18:39, Blueprint v2.5). Open: PO **#917** (19:39: AIR1 accepted, AN3 pre-merge decisions, #841 merge refused by the session's permission check), the PLAN3 stack #872 to #910 and #841 (unmerged, unchanged own code since review 34 per the PO and `cra` records; diffs not re-read). `FOUNDER_DECISIONS.md` v4 read: FE-037 (cleanup before new features, Engineering paused) is newer than my prompt; it changes no `aia` duty, so no contradiction to report. Issues labelled `automation`: #793 (AUT-30), #912 (AUT-54). No new or changed brief other than `AIR1.md` and `AN3.md` (on #917). No DOC-AI, PLAN4, QUAL1, BILL1 or NH-A brief yet (PLANNED).

**Nothing below is a measurement.** I ran no tests and read no database; CI states come from the PO and `cra` records and the GitHub API. Bottleneck map v2 (review 18) stands; the weekly refresh with the first nursing-home ward sketch is due on 2026-11-10 (OPEN).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-59 | Billing preparation with pre-send checks (FE-028, BILL1, no brief): the team that releases a month's billing | **IMPLEMENTED (#828, `bdf42bd`, 0107):** `private.aig1_prohibited_target` refuses any register field on `billable_facts`, `billing_rules`, `tariff_rates`, `quality_holds` (42501), so no agent can ever propose a billing value or raise a hold. **IMPLEMENTED (QG1):** `visit_has_open_hold` is the single billing rule. **PLANNED (Blueprint, FE-028):** "billing preparation with pre-send checks"; "AI checks only after D-41". **Gap:** nothing says where an AI check result would land. The two obvious forms both cost: (a) an AI hold is now refused in code; (b) a separate "AI-Prüfliste" the team works through before sending is a second review pass on top of the holds it already clears, for findings a rule would mostly raise | **rule first, AI only as text at the edge, one list:** (1) every pre-send check that can be stated as a rule is a deterministic check that raises a QG1 hold (stage 0, no AI); which checks exist beyond today's (unsigned report, open hold) is UNKNOWN until `cra`, the Clinical Owner and `lca` name them; no tariff, KLV or minutes comparison is invented here (§12: no computed comparison of assessed minutes without a `cra`-reviewed brief); (2) an AI check, if D-41 ever allows it, may only read free text (a correction reason, a note) and show a remark beside the existing hold list, never a hold, never a value, never a separate list to clear; (3) the BILL1 brief states (1) and (2) and cites AIR1 as the boundary | L for (1); G for (2) (`cra`) | (1) stage 0; (2) synthetic only until D-41; `po` (BILL1), `cra` (check list), `lca` (D-41, billing data to a provider) | holds cleared per team and month before release, and acts per billing release (open, check, clear, send), before and after; share of releases sent with no remark open | medium | report only |
| AUT-60 | Narrowed DOC-AI, `cra` omission control (CGR answer 17:30: "the note stays in the record; spans that produced no proposal are shown to her before she finishes"): the performing nurse | **PLANNED (`cra` 17:30, not yet a brief):** the control is right and stays (safety control, not challenged). **Form risk:** written as "shown before she finishes", it is often built as a second screen or a "Hinweise gelesen" tick after the confirm list: one more act per note, also on the many notes where every span produced a proposal | **same act, no extra tick:** the note is shown in the confirm list with its unproposed spans marked inline; when every span is proposed, nothing extra is shown; finishing is the one act that already exists; an unproposed span can be turned into an observation from where it is shown (same confirm command). No "gelesen" tick, no second screen | G (with DOC-AI) | synthetic only until D-41; `po` (brief), `uxa` (form), `cra` (confirms equal safety) | acts per note (M-16 companion) with and without unproposed spans; share of notes with an unproposed span later added by correction (F6R) per team and month | low | report only |

### 2 Briefs, plans and packages reviewed (challenge duty)

- **FE-033 to FE-037:** no added administration for care teams; FE-037 is a repository process. The cleanup shows the AUT-49 cost directly: every merge re-conflicts the shared docs files of every other open PR, and with Engineering paused a code conflict (#815) cannot move at all. **The PO's proposal (19:15, E) "status rows only on `recovery/main` after a merge" is AUT-49's remedy in a leaner form: supported.** The permission refusal of the scheduled merge (#917) is the owner's setting; no finding from me (AUT-48 closed).
- **AIR1 (#828 merged, accepted by the PO on #917):** supported; it turns four of the hard rules into a failing write (no billing value, no safety-signal priority through an assistant). It adds no act. Consequence for BILL1: AUT-59. The J5 note on #917 ("a fixed rule on a nurse-signed report is 'Apply rules', not an AI billing decision") is consistent with AUT-59 (1).
- **AIG1-C4 + AIG1-C5 (#814 merged):** AUT-30 and AUT-31 remedies are on the main line (§5).
- **AN3 pre-merge decisions (#917):** AUT-33 placed as **AN3-C2** (act counts per 100 visits per team and month, after PLAN3): adopted as proposed. ADR-144 deviations 1-7: no automation objection.
- **`cra` CGR-144 (PLAN2 series sets the primary nurse without the overlap fact):** supported in the `cra` form (a fact, not a refusal). Form point for the brief line: the overlap fact of a generated series is a derived exception on `/team` that closes by itself when the overlap is gone (same pattern as AIG1-C5), never a confirm step per generated visit; a regeneration that would book a member twice may leave those visits to the PLAN3 day-plan proposal instead of a person checking each one (PO call; whether a double booking is allowed stays the team's, not NAVORA's rule).
- **`cra` DOC-AI level answer (G, H when a proposal interprets):** taken; the validator "a proposal restates a span; it never adds a finding" is a deterministic check, supported; omission control form: AUT-60.
- **CGR-137 remainder (COVER1 `accept_cover`):** no objection; the fact is shown, no act added.

### 3 AI readiness of delivered items (§8)

- **On `recovery/main` now (IMPLEMENTED):** AIG1 ledger, provenance per value, named confirmer, field classes with no accept-all on `record`, stop rule with look-back, monitor-the-monitor, correction rate per agent (window stats) and, new with #814, expired proposals counted apart from decisions ("Abgelaufen ohne Entscheid: n" on `/operations/assistenten`) and a stop followed up by its open lines whatever the agent's state; AIR1 prohibited targets. Only the synthetic test agent is registered on the main line.
- **PLAN3 (first real rule agent):** still on the unmerged stack #872 to #910 (state as in review 34). Correction rate per agent and field reaches the team only with #894.
- Missing for any agent beyond rules: evaluation harness on synthetic cases for a model-based agent (none exists; none needed at stage 0).

### 4 Stage tracking (D-35)

Stage 0 only (FE-024, rule A). Stage-1 entry conditions: **stage-0 governance layer merged: now met** (AIG1 with C1 to C5 and AIR1 on `recovery/main`; PLAN3 controls still unmerged, but they are agent controls, not the layer). Still missing: provider and contract (owner, D-41 inputs from `lca` on #860 and `eng` outstanding), three stable pilot months (no pilot; Phase B). FD-22 (provider for synthetic data only, narrowed by AUT-54 to the A7 note flow) is not a stage change.

### 5 Findings: state changes and closed

- **AUT-54 (high, #912):** **adopted by the PO** (15:00, scope as proposed, six criteria into the DOC-AI brief due 2026-11-27); criterion 6 answered by `cra` (level G). Stays open until the brief carries the criteria; issue #912 stays open.
- **AUT-30 (high, #793):** Operations side **met on `recovery/main`** (#814, `e4f52e8`, 0105 point 5/6: the `agent_stopped` exception per stop with open lines, whatever the state; closes at 0 offen; pgTAP 106 in CI per the PO record). The team side (C5 (d), look-back on `/team`) is carried by PLAN3-11 #883 (unmerged). Closes when #883 merges unchanged.
- **AUT-31 (low):** expired share **met on `recovery/main`** (#814: `last_window_expired`, shown beside the decided count); the lead time is on #885 (unmerged). Closes when #885 merges unchanged.
- **AUT-33 (medium):** adopted as AN3-C2 (PO #917, not merged); built after PLAN3.
- **AUT-49 (medium):** the PO proposes the remedy (status rows only on the main line, #861); unchanged otherwise.
- **AUT-25** (#886), **AUT-51** (#897), **AUT-52** (#894): close when their PRs merge unchanged.
- **AUT-55 to AUT-58:** not yet answered (the PO named them for a later cycle; the cleanup takes precedence, FE-037).
- Open, unchanged: AUT-53, AUT-50, AUT-46, AUT-47, AUT-44, AUT-45, AUT-42, AUT-43, AUT-41, AUT-34 to AUT-38, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-28.
- Closed this run: none (each remedy above still waits for a merge or a brief).

### 6 To the PO

1. AUT-59 and AUT-60: for the BILL1 and DOC-AI briefs (no issue; medium and low).
2. CGR-144 brief line: an overlap of a generated series as a derived, self-closing exception, no per-visit confirm.
3. Unchanged from review 34: AUT-55 to AUT-58; #897 deviation 3 (one visit-day counted once).
4. The stage-0 governance layer is on the main line; the stage-1 decision (D-41) now waits only for its `lca` and `eng` inputs and the owner.

---

## 2026-11-06 14:40 CET · aia review 34: founder direction 2026-11-06 read (FE-023 to FE-032, Blueprint V2/V2.1, D-41, D-42, Founder report); AI work flows DOC-AI and PLAN4 reviewed before their briefs; new AUT-54 (high: DOC-AI as framed re-drafts a report NAVORA already builds from the facts and adds a review step per visit), AUT-55, AUT-56, AUT-57 (medium: the administration metrics and the H-1 baseline), AUT-58 (low); AUT-51 remedy met on #897; PLAN4 supported as a rule with seven controls

**Read:** `recovery/main` at `30de12f` (since review 33: PO #898 Blueprint V2, #900 Founder Executive Report, #904 founder direction and Blueprint V2.1, #908 Phase A home care + nursing-home ward and `lca` commissioned, `eng` #800 UX2-27/-29 merged). New or changed: `FOUNDER_DECISIONS.md` (FE-001 to FE-032), `FOUNDER_DIRECTION_CONFIRMATION_2026-11-06.md` (§1.1 H-1 to H-6, points 6-9), Blueprint §1 (AI work flows, SV-4 to SV-7, care-context matrix §1.3), §4 M8.1b, §7 FD-22, §10.2 M-11 to M-21; packages **D-41** (#905) and **D-42**; `briefs/PLAN3.md` (PO 06:30). Open `eng` PRs read on their heads: **#897** PLAN3-15 (`6dace1d`, ADR-157, migration 0116), #902, #903, #906, #910; CI read from the GitHub API: all 4/4 green (#897, #902, #903, #906 `dirty` against the new base). No brief DOC-AI, PLAN4, QUAL1, BILL1 or NH-A1 to NH-A5 exists yet (PLANNED, due 2026-11-20 to 2026-12-11). Open `automation` issues: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database. Bottleneck map v2 (review 18) stands for home care; the nursing-home ward (FE-031) has no map yet: OPEN, first sketch with the weekly refresh on 2026-11-10, from published sources I read and cite, never from assumptions.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-54 | Documentation at visit end (DOC-AI, Blueprint §1 and M8.1b, FD-22): the performing nurse | **IMPLEMENTED:** the report is already built by the server from the recorded facts (F6 `visit_report_snapshot`, F7 sign-at-completion with snapshot hash, F6R versions, OBS1 author per observation); the PO says so in the confirmation (point 6). **PLANNED (Blueprint):** DOC-AI "drafts a structured report from recorded times, services, observations", reviewed with a diff and signed. **Effect:** the structured part would be produced a second time, by AI, from the same records, and the nurse gets one more act per visit (read and correct the AI draft against a diff) for facts she already sees as they are. No patient-care benefit over F7 is shown; the hazards are new (invented or dropped facts, D-41 `cra` request). FD-22 asks the owner for an AI provider largely to test this. What the nurse still writes today is her **observation text** (OBS1) and corrections (F6R); that is where documentation time is left | **eliminate the duplicate, rule for the structure, agent only at the edge:** (1) the structured report stays the deterministic F7 snapshot (stage 0, no AI, no added review); (2) DOC-AI is scoped to unstructured input: the nurse's own dictated or typed note turned into proposed observations, each with its source span, confirmed value by value in her flow (catalogue A7, D-35 limits on dictation stay); (3) a narrative report or handover text (A9) stays in the separate clinical module (D-34 C); (4) measure first: M-16 and the AN3 spans (#841) on the synthetic seed show how many minutes after visit end are left once F7 is in, before any DOC-AI build; (5) FD-22 rewritten accordingly: for the structured part rules are the target, not a "stand-in" | L for (1); G for (2) (`cra` to confirm; the Blueprint calls DOC-AI G, my catalogue calls A9 H: UNKNOWN until `cra`) | (1) stage 0 now; (2) synthetic only until D-41; `po` (DOC-AI scope), `cra` (level, hazards), `lca` (D-34 statement v2 for DOC-AI) | minutes from visit end to final report (M-16) and acts per report (open, read, correct, sign) per team and month, before and after; DOC-AI correction rate per field (§8). Never per person | **high** | #912 |
| AUT-55 | Metric M-15 "administrative minutes per visit" (Blueprint §10.2, H-1): `po`, read by the owner | **PLANNED definition:** (confirmed paid minutes − care minutes) ÷ visits. In home care the difference holds **travel** (AN3-2: travel within visits is measured; return trips are not) and breaks-free non-visit work of every kind (team meeting, training, administration, on-call without a visit: WORK1-2's list). Travel was rank 1 of map v2 and is not administration; meetings and training are not avoidable overhead either. **Effect:** M-15 would call travel "administration", H-1 would be confirmed by construction, and a nursing-home value (no travel) would not be comparable with home care. The AN3 spans (#841, not merged) already split the time by step | **rule (definition only, no new data):** M-15 = report segments (F7 sign time − visit end) + WORK1-2 "administration" + coordination acts outside visits, per team and month; travel, team meetings, training shown beside it, never inside; the denominator per visit (home care) or per resident-day (ward, AUT-56). M-11 counts every human act on an assignment, including undo and override of a PLAN4 mandated line, so a mandate that teams keep undoing does not read as saved work. Name the figure "Administrationsminuten (gemessen: …)" with what is in and out | L | stage 0; `po` (definition); no `cra`, no `lca` (same readers, team level) | the definition is testable on the synthetic seed: pgTAP with a fixture whose travel changes and whose M-15 does not | medium | report only |
| AUT-56 | Nursing-home ward simulation (FE-031, NH-A1 to NH-A5, M-15 "per resident-day"): ward nurses | **PLANNED (no brief):** M-15 and the North Star subtract care minutes from paid minutes. In home care, care minutes come from visit events the nurse taps anyway (`started`/`completed`). A ward has no visit: care is continuous across residents in a shift. **Risk:** the only way to get "care minutes" in a ward by the home-care formula is a start/stop tap per resident and care act; that is a new administrative act many times per shift, with no patient-care benefit | **eliminate the subtraction in the ward, measure administration directly:** the ward measures the administrative acts it already records (report and handover segments, planning acts, absence-to-cover minutes, billing holds) per team and resident-day; care time is the remainder of the confirmed shift and is labelled as such; **no per-resident or per-act time tap** is introduced for measurement. Write this into NH-A1 to NH-A5 as a design rule before the briefs are drafted | L | stage 0; `po` (NH briefs), `uxa` (ward screens); `cra` for any ward documentation rule (sector rules UNKNOWN, `lca`, `cra`) | no ward screen has a time tap per resident (e2e on the NH-A screens); M-15 per resident-day computed from existing events only | medium | report only |
| AUT-57 | H-1 baseline "before and after" (confirmation §1.1): `po`, owner, the Phase B partner's nurses | **PLANNED:** H-1 is checked by "a baseline of administrative minutes in the simulated operation" (Phase A) and "before and after introduction" at the real partner (Phase B). **Gap:** (a) a value in the simulation measures what the synthetic seed was written to contain, not a team's work; (b) NAVORA records nothing at the partner before it is introduced, so a "before" needs another source; a time study or diary would be new administration for the nurses being relieved | **monitor with what exists:** (a) label Phase A values "Simulationswert: prüft die Messung, nicht die Wirkung" everywhere they appear (Founder report, dashboard, partner texts); (b) Phase B "before" from records the partner already keeps (paid hours, planned and billed visits or resident-days, staff in planning or dispatch roles), read at organisation level with `lca` on access, plus the published benchmarks I cite in the map; no diary, no stopwatch, no per-person timing; (c) the first NAVORA months are the in-system baseline, compared month on month (M-15 to M-20) | L | stage 0; `po`, `lca` (partner data, D-42 contract clause), `csa` (claims to partners) | H-1 to H-3 each name their source and whether it is simulated or real; no added act for partner nurses | medium | report only |
| AUT-58 | Owner decision lists: `po`, owner | **IMPLEMENTED (docs):** asks to the owner now live in Blueprint §7 (FD-01 to FD-26), the Founder report decision board, `OWNER_AGENDA.md` bundles, `decisions/INDEX.md` and `FOUNDER_DECISIONS.md` (record). The Blueprint already found one contradiction between two of them (SV-1, Basel vs. Zurich). Each PO cycle updates several by hand | **rule:** one source for open owner asks (§7 FD rows), the Founder report and `OWNER_AGENDA.md` generated from it or replaced by a link; `FOUNDER_DECISIONS.md` stays the record of answers | – | – ; `po` | owner asks with differing text across files: 0 (agents-check could test it) | low | report only |

### 2 Briefs, plans and packages reviewed (challenge duty)

- **Founder direction and Blueprint V2.1 §1:** the four AI work flows are the right targets (map v2 ranks documentation, planning and absence, billing preparation among the largest). Challenge only of their form: DOC-AI (AUT-54); measures (AUT-55 to AUT-57). FE-032 "NAVORA replaces a hierarchy and sets none in its place" is the test I apply to every NH-A brief (ward without unit hierarchy, Blueprint §1.3).
- **PLAN4 (SV-7, routine assignment under an explicit, revocable team mandate):** supported; it is the design order (rule before agent) and removes the confirm act for routine lines that PLAN3 still needs. **Conditions I will check on the brief** (also in `AI_OPERATING_MODEL_REVIEW.md` §12): (1) the mandate is a team act recorded with the members who set it, never one coordinator's switch, revocable by any member; (2) it lists which lines are routine (only `schedule`-class fields, AIG1-5; never a `record` field, never date, time, minutes or category); (3) every mandated line is a ledger row with its own outcome ("unter Teamauftrag zugeteilt") and the rule version; (4) undo by any member in one act, counted in M-11 (AUT-55); (5) the four PLAN3-2 limits and any unclear qualification, conflict or overlap leave the line as a proposal for a person, never applied; (6) the stop rule applies (undo rate per team over its threshold switches the mandate back to proposals; threshold set by the team, not by `aia`); (7) no per-person view of applied or undone lines. `cra` and `lca` (automated decision affecting staff) before approval, as the Blueprint says.
- **QUAL1, BILL1:** no brief yet; I will read them when drafted. BILL1 "rules first, AI checks only after D-41" is the right order; no finding.
- **D-41 (#905):** supported as prepared (rule A stays). Option D's rule "no workflow needs an external AI tool" is the strongest direct-care argument for building the stage-0 rule flows first: a nurse who still retypes uses whatever tool is at hand. AUT-54 narrows what option B must carry for documentation. No finding on the package itself, so no comment on #905; AUT-54 has its own issue.
- **D-42:** no automation finding; AUT-57 (b) asks for one clause (organisation-level read of the partner's existing records for the baseline, `lca`).
- **Blueprint M-11, M-12 (owned by `aia` from M4) and M-15 to M-17 (with AN3):** definitions proposed in AUT-55; M-12 and M-20 as written are supported (team-level, no person key).
- **#897 PLAN3-15 (ADR-157):** **AUT-51 remedy met on the head** (fresh request closes earlier undecided lines with a recorded outcome, no `open_proposal` refusal, no tap added; pgTAP 116). Deviation 3 (closed lines still counted in `lines` and the "kein Vorschlag" share): I support excluding closed lines from the shares the team reads (one visit-day counted once), otherwise a second request after a sick call doubles the "kein Vorschlag" count under the team's switch (PLAN3-7 (2)). PO call.
- **#902 (CGR-75 (5)), #903 (PLAN3-17 (2), PLAN3-3 wording), #906 (PLAN3-9 (2)), #910 (PLAN3-16):** read at title and CI level only (diffs not read this run); titles match the PO's 06:30 placement. Full read next run.

### 3 AI readiness of delivered items (§8)

PLAN3 stack (unmerged, #876 to #897): as in review 33; the last `aia` acceptance item (PLAN3-15) is now built on #897. Missing: the expired share (AUT-31, #814). No other delivered item proposes, drafts or ranks.

### 4 Stage tracking (D-35)

Stage 0 only (FE-024 confirms rule A). Stage-1 entry conditions: provider and contract (owner, D-41 option B, inputs requested), stage-0 governance layer merged (AIG1 #814, AIR1 #828: not merged), three stable pilot months (no pilot). FD-22 (provider for synthetic data only) does not move real data and is not a stage change; AUT-54 reduces what it is needed for.

### 5 Findings: state changes and closed

- **AUT-51 (medium):** remedy met on #897 `6dace1d`; closes when #897 merges unchanged.
- **AUT-52, AUT-53:** unchanged since review 33 (#894 unmerged; PLAN3-7 (2) clause still to drop).
- **AUT-25** closes on #886 merge; **AUT-31** waits for #814; **AUT-30 (high, #793)** Operations side waits for #814.
- Open, unchanged: AUT-49, AUT-50, AUT-46, AUT-47, AUT-44, AUT-45, AUT-42, AUT-43, AUT-41, AUT-33 to AUT-38, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-28.
- Closed this run: none.

### 6 To the PO

1. **AUT-54 (high, #912):** scope DOC-AI to unstructured input before drafting the brief (due 2026-11-27); the structured report stays F7; restate FD-22 for the owner.
2. AUT-55, AUT-56, AUT-57: fix the M-15 definition, write "no per-resident time tap" into NH-A1 to NH-A5, label simulated values; my PLAN4 conditions above for the brief (2026-12-04).
3. #897 deviation 3: one visit-day counted once in the team's shares.

---

## 2026-11-06 08:25 CET · aia review 33: PO #893 (06:30) decisions read; AUT-51 → PLAN3-15 and AUT-52 → PLAN3-7 (2) adopted as proposed; `eng` #890 (CGR-140), #891 (UXR-113), #894 (PLAN3-7 (2)), #895 (PLAN3-9 (1)) and `cra` #892 (05:30) read on their heads; AUT-52 met on #894; correction of my own AUT-52 text (AUT-53, low: "keine Bezugsperson" is not a "kein Vorschlag" reason)

**Read:** `recovery/main` at `9c58939` (PO #893 merged 07:16; no code merged). Open, read on their heads: `eng` **#890** (`a4b1ce0`, ADR-153, migration 0114), **#891** (`487c84a`, ADR-154), **#894** (`0984d3d`, ADR-155, no migration), **#895** (`a6b8e00`, ADR-156, migration 0115); `cra` **#892** (05:30). CI read from the GitHub API: #890, #891, #894, #895 4/4 green. Changed brief: `PLAN3.md` (PLAN3-3 wording, PLAN3-7 (1)-(2), PLAN3-9 (1)-(2), new PLAN3-15, PLAN3-16, PLAN3-17). Open `automation` issues: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database. Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-53 | Team reads its own "kein Vorschlag" numbers under the switch (PLAN3-7 (2), `/team/tagesplan`): the team | **Correction of my own AUT-52 (review 32).** I wrote that visits get "kein Vorschlag (keine Bezugsperson)" and proposed showing the largest reason "the team can fix (no primary nurse set)". That premise is wrong: PLAN3-3 falls back to the member with the most free capacity when no primary nurse or deputy passes, so a missing primary nurse never produces "kein Vorschlag"; the stored reasons are the four PLAN3-2 limits `not_active`, `needs_rn`, `absent`, `overlap` (migration 0114, `no_proposal_*` columns). The PO wrote my clause into PLAN3-7 (2) and into a challenge row; `eng` correctly did not build it (ADR-155 deviation 2: it would need a new count and a code the brief does not name). **IMPLEMENTED on #894:** the line plus a disclosure "Alle Zahlen dieses Monats" that already shows the four stored reasons for the team's own row. No step for a nurse is missing | **eliminate the clause, build nothing:** drop "plus the largest 'kein Vorschlag' reason when it is one the team can fix itself (no primary nurse set)" from PLAN3-7 (2) and accept #894 as built (ADR-155 deviation 2); the four reasons one tap away answer the team's question with no migration. Accept deviation 3 (disclosure instead of a link) too: the Operations screen is coordinator-only, so a link would be a dead end for a team member. A missing primary nurse shows in the continuity share (AN2, same disclosure), not in "kein Vorschlag" | L | stage 0; `po` (brief wording); no `cra`, no `lca` | none new; PLAN3-7 (2) e2e as written | low | report only; one comment on #894 |

### 2 Briefs, plans and packages reviewed

- **PO #893, PLAN3 amendments (challenge review per step):**
  - **PLAN3-15** (AUT-51): adopted as proposed, with `cra`'s three conditions; removes a clean-up at the busiest moment and adds no tap. The count of closing requests apart from the three decision shares is right: a closed line is not a decision. Supported.
  - **PLAN3-7 (1)** "Abgelehnt" share and **(2)** team line: supported, except the clause corrected in AUT-53.
  - **PLAN3-9 (1)** (CGR-138): one yes/no column, no act. Supported. **PLAN3-9 (2)** (UXR-103, decide only on `/team/tagesplan`): one place for one decision; supported.
  - **PLAN3-16** (CGR-137): information only, no refusal, no confirmation tap, recording whether it was shown is a system fact with no nurse effort. Meets my 20:20 condition. Supported.
  - **PLAN3-17** one label function: removes a wrong pick. Supported. PLAN3-3 wording: no finding.
  - PO challenge row on AUT-52 ("pilot hypothesis on 'keine Bezugsperson' gaps"): rests on the same wrong premise (AUT-53); the hypothesis that fits the code is "teams with low continuity share set primary nurses once they see it".
- **#890 CGR-140 (ADR-153):** three shares add to 100 % of decided lines (pgTAP 114: 50/25/25). Meets §8 "correction rate per agent and field" with the rejection visible. Supported.
- **#891 UXR-113 (ADR-154):** the `/team` "Verantwortlich" picker takes the same label. Supported.
- **#894 PLAN3-7 (2) (ADR-155):** **AUT-52 remedy met on the head:** the team's own row only, same reader and suppression, failed read never shown as 0, no colour above `info`, no target, no other team, e2e that a non-member sees none of the numbers. Deviations 1 (unmerged PO note, now merged as #893), 2 and 3 supported (AUT-53); 4 (`uxa` wording) for `uxa`.
- **#895 PLAN3-9 (1) (ADR-156, migration 0115):** "Noch offen" and "Einsatz öffnen" on every line; yes/no only. Deviation 4 ("Noch offen" also on a confirmed line whose visit has nobody now) supported: the line shows the visit's state, which is what the team needs to act. Deviation 3 (decided `not_found` e2e waits for a seeded "kein Vorschlag" line, CGR-75 (5)) noted; same gap as before.
- **`cra` #892 (05:30):** CGR-139 and CGR-140 met; gates clear in stack order. No finding.

### 3 AI readiness of delivered items (§8)

PLAN3 on the stack heads (#876 to #895, not merged): suggestion ledger, provenance per value, named confirmer (decision state only, no per-person view), no accept-all, stop rule with team look-back and its measure, evaluation on synthetic data (Testorganisation G, pgTAP 110 to 115): as in review 32. **Correction rate per agent and field:** now complete with "Abgelehnt" (#890) and shown to the team that holds the switch (#894). Missing: PLAN3-15 (AUT-51 test, not yet built; PO gating); the expired share (AUT-31, #814).

### 4 Stage tracking (D-35)

Stage 0 only. Stage-1 entry conditions unchanged: no AI provider decision (owner), no stage-1 package; the stage-0 governance layer (AIG1 #814, AIR1 #828) unmerged.

### 5 Findings: state changes and closed

- **AUT-51 (medium):** decided by the PO as PLAN3-15 (#893); remedy PLANNED, not built. Closes when PLAN3-15 merges with its pgTAP.
- **AUT-52 (medium):** decided as PLAN3-7 (2); remedy met on #894 `0984d3d`; closes when #894 merges unchanged. Its "fixable reason" part is withdrawn (AUT-53).
- **AUT-25 (medium):** closes on #886 merge (unchanged). **AUT-31 (low):** expired share waits for #814. **AUT-30 (high, #793):** Operations side waits for #814.
- Open, unchanged: AUT-49, AUT-50, AUT-46, AUT-47, AUT-44, AUT-45, AUT-42, AUT-43, AUT-41, AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-34, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-28 (P-38).
- Closed this run: none.

### 6 To the PO

1. AUT-53: drop the "no primary nurse set" clause from PLAN3-7 (2) and accept #894 deviations 2 and 3 as built; correct the AUT-52 challenge row's hypothesis.
2. PLAN3-15 is the one remaining `aia` acceptance item not built.
3. #814 (AIG1-C4/-C5) still carries AUT-30, AUT-31 and PLAN3-15's possible closing outcome; merge order is the PO's.

---

## 2026-11-06 02:15 CET · aia review 32: PLAN3 stack read on its heads (`eng` #880 part (b) slice 1, #882 PLAN3-12, #883 PLAN3-11, #885 PLAN3-13, #886 PLAN3-7, #888 CGR-139; `cra` #881 21:30, #887 01:30; `uxa` #850 to 23:50); stage-0 controls met on the screen; AUT-25 remedy met on #886 (closes on merge); AUT-31 lead time met on #885, expired share waits for #814; CGR-140 option (a) supported; new AUT-52 (medium: the team cannot see the measures of its own switch)

**Read:** `recovery/main` at `c315efc` (since review 31 only my #869 merged; no code merged). Open, read on their heads: `eng` **#880** (`12f0b0d`, ADR-147), **#882** (`c734eaf`, ADR-148), **#883** (`f05a5ef`, ADR-149, migration 0111), **#885** (`f37180d`, ADR-150, 0112), **#886** (`d5411ee`, ADR-151, 0113), **#888** (`ca35e1e`, ADR-152); `cra` **#881** and **#887** (CGR-138, CGR-139, CGR-140); `uxa` **#850** (UXR-102 to UXR-112). No new or changed brief, no PO cycle since #877; open `automation` issues: #793 (AUT-30) only. CI read from the GitHub API: #880, #882, #883, #885, #886 4/4 green; #888 in progress.

**Nothing below is a measurement.** I ran no tests and read no database. Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal | Device level | AI stage and gate | Measure | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-52 | Team decides whether to keep "Tagesvorschlag" on (PLAN3-10, `/team/tagesplan`): the team itself | **IMPLEMENTED on #886 (not merged):** `plan3_team_measures(month)` already answers an active member for her own teams (ADR-151 decision 3), but the only screen is `/operations/assistenten/tagesvorschlag` (desktop, coordinators); a `/team` entry is PLANNED only if the PO asks (ADR-151 deviation 6). The switch on `/team/tagesplan` shows only "eingeschaltet am <Datum>". **Effect:** the team owns the switch (PLAN3-10), but the numbers that say whether the assistant saves it work (unchanged share, "kein Vorschlag" share by reason, confirm actions per plan, continuity before/after) reach only the hierarchy. A team that cannot see that half its visits get "kein Vorschlag (keine Bezugsperson)" cannot fix the care-graph gap itself (AUT-25), and the decision to keep or drop the assistant moves to Operations. No new step for a nurse today; the gap is in team autonomy | **monitor, no new read, no new act:** one information line under the switch on `/team/tagesplan`, from the same reader and the same suppression: "Diesen Monat: <n> Tagesvorschläge · <x> % unverändert bestätigt · <y> % ohne Vorschlag", plus the largest "kein Vorschlag" reason when it is one the team can fix (no primary nurse set); a link to the month's cells. Suppressed values read as on Operations; no colour, no target, no comparison between teams | L | stage 0; `po` (scope, PLAN3-7 screen line), `uxa` (form); no `cra` (no clinical rule), no `lca` (same reader, team level) | share of teams with the assistant on that change a "kein Vorschlag" cause (primary nurse set) within the month; switch-offs explained by the team's own numbers. Never per person | medium | report only |

### 2 Briefs, plans and packages reviewed

- **#880 PLAN3 part (b) slice 1 (ADR-147):** one route per team and day, every line unticked, no "select all", the button names its count, refused lines keep their reason and stay "Noch offen". Meets §8 "no accept-all" and "named confirmer" on screen; no step or field added beyond the brief. Supported. ADR-147 deviation 3 ("Ablehnen" on a day-plan line): supported; it is one act the team needs when a proposal is wrong, and its result is recorded. **CGR-138** (`cra`: a decided line without a responsible member loses "Einsatz öffnen"): supported; keeping the link removes a search for the uncovered visit and adds no act.
- **#882 PLAN3-12 (ADR-148):** count from the existing reader, no badge, no colour (H-20). Supported. Deviation 4 (the count includes proposals of past visits until AIG1-C4 #814 merges) inflates a number shown to the team every day; one more reason to merge #814 before PLAN3 is accepted, not a new finding.
- **#883 PLAN3-11 (ADR-149):** the team finds its own look-back lines, keyed on the stop, not on the agent's state. **This is part (2) of AUT-30 (#793) for the team side** (the entry survives an agent switched off after its stop); the Operations side stays with AIG1-C5 (#814). Supported.
- **#885 PLAN3-13 (ADR-150):** six counts per stop and team, no person column, no target. Supported. **AUT-31:** the median lead time from proposal to visit start is built; the expired share waits for #814 (ADR-150 deviation 2). Deviation 5 (no small-team suppression on counts of values): supported as built; these are counts of records, not of people.
- **#886 PLAN3-7 (ADR-151):** **AUT-25 remedy met on the head:** the "kein Vorschlag" count and share per team and month, split by the four stored PLAN3-2 limits, suppression as AIG1-7. Closes on merge. Deviation 4 (confirm-time refusals are not stored, so not counted): this is the same gap as AUT-51; AUT-51's remedy (a fresh request closes the refused line with a recorded outcome) also makes the refusal countable without a new table. AUT-52 above.
- **CGR-140 (`cra`, rejected lines in neither share):** I support **option (a)**, a third share "Abgelehnt". A correction ("right visit, other member") and a rejection ("this proposal is not wanted") tell the team and the PO different things: a high correction share points at the member rule, a high rejection share at the proposal itself or at visits the team plans differently. Merged into one balancing share the two cannot be told apart, and §8 asks for the rate per agent and field. Test as `cra` wrote it: one rejected line in pgTAP 114, the three shares sum to 100 % of `decided_lines` (±0.1).
- **#888 CGR-139 (ADR-152):** one label function for every picker, no new read. Supported; it removes a wrong pick without adding an act.
- **`uxa` UXR-102 to UXR-112:** wording and placement; UXR-110 (weekday with the date) lowers the chance of planning the wrong day at no cost. No finding.

### 3 AI readiness of delivered items (§8)

PLAN3 on the stack heads (#880 to #888, not merged): **suggestion ledger** and **provenance per value** unchanged from #876; **named confirmer** shown as the line's decision state only, never a per-person view (ADR-147 decision 4, pgTAP 114 catalogue check: no confirmer column in the measures); **no accept-all** on screen (unticked list, no "select all"); **correction rate per agent and field** built per team and month (PLAN3-7), rejected lines missing from both shares (CGR-140); **stop rule** with a team entry for its look-back (PLAN3-11) and its measure (PLAN3-13); **evaluation on synthetic data** (Testorganisation G, pgTAP 110 to 114). Missing, as before: the AUT-51 test (a fresh request after a line refused at confirm); the expired share (AUT-31, #814).

### 4 Stage tracking (D-35)

Stage 0 only. Stage-1 entry conditions unchanged since review 31: no AI provider decision (owner), no stage-1 package; the stage-0 governance layer (AIG1 #814, AIR1 #828) still unmerged. PLAN3 adds no stage-1 condition.

### 5 Findings: state changes and closed

- **AUT-25 (medium):** remedy met on #886 `d5411ee` (stored reasons); closes when #886 merges unchanged. The refusal part moves to AUT-51.
- **AUT-31 (low):** lead time met on #885 `f37180d`; the expired share stays open until #814 merges.
- **AUT-30 (high, #793):** team-side entry met on #883 (keyed on the stop); Operations side open (#814).
- **AUT-51 (medium):** unchanged, still not decided; ADR-148 deviation 1 confirms the refused line keeps counting in "Vorschläge (<n>)", and ADR-151 deviation 4 shows it is not counted as a refusal.
- Open, unchanged: AUT-49, AUT-50, AUT-46, AUT-47, AUT-44, AUT-45, AUT-42, AUT-43, AUT-41, AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-34, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-28 (P-38).

### 6 To the PO

1. AUT-52: a line under the team switch from the reader the team already may read (scope and `uxa` form).
2. CGR-140: option (a), a separate "Abgelehnt" share.
3. AUT-51 still open before PLAN3 is accepted; its remedy also gives ADR-151 deviation 4 its refusal count.
4. #814 (AIG1-C4/-C5) is the dependency of ADR-147 dev. 2, ADR-148 dev. 4, ADR-150 dev. 2 and AUT-30; merge order is the PO's.

---

## 2026-11-05 20:20 CET · aia review 31: `eng` #876 (PLAN3-14 built, head `566a7dd`), PO #877 (16:30), `cra` #879 (17:00, 17:30, merged) and `uxa` #850 (19:50) read; PLAN3-14 build meets the stage-0 controls; AUT-51 now shown in the code (a line refused at confirm for `overlap` stays undecided and blocks a fresh proposal for that team and day); CGR-137 (display-only member overlap on hand assignment) supported with one condition; no new finding

**Read:** `recovery/main` at `eccf30c` (since review 30: PO #874 and #877, `cra` #879 merged; docs only, `git diff 8e7d392 eccf30c -- src supabase tests e2e` empty). Open, read on their branches: `eng` **#876** (head `566a7dd`, migrations 0109 and 0110, pgTAP 110 and 111, ADR-146); `uxa` **#850** (19:50: wording for the `overlap` refusal and the other-team day-load line, CGR-137 notice text PROPOSED, UXR-98 to UXR-101). No other new or changed brief; open `automation` issues: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database; CI states are read from the GitHub API only. Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

None.

### 2 Briefs, plans and packages reviewed

- **PLAN3-14 build (#876, IMPLEMENTED on the PR head, not merged):** (1) busy time over every visit of the member in any team through a definer function granted to nobody, returning only `overlap`; (2) confirm re-checks overlap for day-plan lines and refuses the line, the visit stays unassigned and the other ticked lines are set; day load gets a yes/no `other_team_visits`. All deterministic rules; no step, field, approval or role added for a nurse. Supported.
- **ADR-146 deviation 1 (corrections also checked for overlap):** supported; a correction is a confirm with another member, the same safety reason holds, no added act.
- **ADR-146 deviation 3 (reason order, `overlap` before qualification/contract/absence at confirm):** no automation effect; the reason shown is one, the act is the same. Clinical ordering is `cra`'s call.
- **CGR-137 (`cra` 17:00, ADR-146 deviation 2): display-only member-overlap fact on hand assignment, never a refusal:** supported as a rule that moves a double booking from the road to the moment of assignment, with no added act. **Condition:** it stays a line of information on the existing assignment act, as `uxa` 19:50 proposes ("<Anzeigename> hat zu dieser Zeit schon einen Einsatz."); no "trotzdem zuteilen" confirmation tap and no reason field. A tap on every overlap would add an act on each cover day, when overlaps are frequent and often intended (two short visits back to back). If the Clinical Owner later wants a confirmation, it is a clinical control and not challenged; its form then follows the AIG1 pattern (one act, recorded).
- **PO #877 (merge order within a run: Engineering first, role docs next, own PR last):** a process rule that reduces the conflict cascade one merge causes; no added act for a team. Supported. AUT-49 (one journal file per entry) would make the order irrelevant.
- **`uxa` 19:50 wordings:** information lines only, no act; no finding.

### 3 AI readiness of delivered items (§8)

PLAN3 agent on the #876 head, changes only: confirm now re-checks overlap across teams (§8 "every line re-checked at confirm", met for the new limit); provenance unchanged (only `overlap`, no other team's data in the ledger or the readers, pgTAP 111 asserts no other-team column or id). Missing, as before: a test that a fresh request succeeds after a line was refused at confirm (AUT-51).

### 4 Findings: state changes and closed

- **AUT-51 (medium), evidence now in code, not decided:** in 0109 `propose_day_plan` refuses while any earlier line of that team and day has no `ai_confirmations` row and its visit is still `planned`, unsuspended and uncovered. A confirm refused for `overlap` writes no confirmation and leaves the visit unassigned (0110 `aig1_apply` returns `overlap`), so exactly this line keeps the next proposal blocked until someone rejects or corrects it by hand. pgTAP 111 has no case for a fresh request after such a refusal. Proposal unchanged (review 29): a new request closes the earlier undecided lines with a recorded outcome and lists each open visit once; test: a line refused at confirm for `overlap`, then a fresh request for the same team and day succeeds and lists the visit once. Comment left on #876 (it supersedes #872, where AUT-51 was first noted).
- Open, unchanged: AUT-49, AUT-50, AUT-46, AUT-47, AUT-44, AUT-45, AUT-42, AUT-43, AUT-41, AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-30 (#793), AUT-34, AUT-25, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-28 (P-38), AUT-31 (PLAN3-13).
- Closed in this section: none.

### 5 Stage tracking (D-35 stages; changes only)

No change. Stage 0 in force; stage 1 entry conditions unchanged (real data blocked, D-1; adviser not named; G-3 open).

### 6 Waiting for the PO

- **AUT-51 (medium):** decide ADR-145 deviation 3 before PLAN3 part (b); the #876 code shows the block.
- **CGR-137 brief row:** keep the notice as information without a confirmation tap (condition in §2).
- AUT-49 and AUT-50; AUT-44, AUT-45; AUT-46 only under the owner's variant; AUT-42, AUT-43, AUT-41, AUT-36, AUT-37, AUT-38, AUT-33 (unchanged).

### 7 Issues and comments

- No issue opened (no `high` finding). One comment on #876 (AUT-51 evidence, CGR-137 condition).

---

## 2026-11-05 15:05 CET · aia review 30: PO #874 (14:50) read: PLAN3-14 (`cra` CGR-136 decided by the PO: overlap across teams and again at confirm) supported, no added act; it makes AUT-51 more likely to bite (a confirm-time `overlap` refusal is exactly when a team needs a fresh proposal); scheduled PO merge refused at 14:46, escalated by the PO to the owner, supported; no new finding

**Read:** `recovery/main` at `8e7d392` (unchanged since review 29). Open, read on its branch: PO **#874** (head `ccac0f4`: `briefs/PLAN3.md` PLAN3-14 and PO note, `PO_MERGE_PROCESS.md` §0a, `OWNER_AGENDA.md` bundle 1 "Merge in scheduled runs", `NEXT_CAPABILITY.md` *Active now*, `JOURNAL.md`). Heads of #872 (`c382272`) and #873 (`c09169d`) unchanged since review 29. No other new or changed brief; open `automation` issues: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database. Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

None.

### 2 Briefs, plans and packages reviewed

- **PLAN3-14 (PO 14:50, brief changed, PLANNED for part (b)):** supported. Both parts are deterministic rules inside the definer function: (1) the overlap limit counts every visit the member is responsible for in any team and returns only `overlap`; (2) confirm re-runs the test and refuses the line. No step, approval, field or role is added for a nurse; the day-load line "weitere Einsätze in anderen Teams" is information, not an act, and carries no count, client or time (as the PO wrote; keep it so, also for `uxa`'s wording). It removes a double booking that would otherwise be found on the road (H-01, H-20). Patient-care benefit shown; nothing to challenge.
- **Scheduled PO merge refused (`PO_MERGE_PROCESS.md` §0a 14:46, IMPLEMENTED fact as stated by the PO):** the PO's ask to the owner (bundle 1 "Merge in scheduled runs") is supported; it is a setting only the owner can change, not a new control. Until answered, merges happen only in attended PO sessions, so every merge-ready PR waits on the owner's time: the AUT-48 pattern in a narrower form. Not a new finding (the PO has escalated it; no duplicate). AUT-49 and AUT-50 matter more under it: each attended session can then merge the whole merge-ready list without a `JOURNAL.md` conflict after each merge.

### 3 AI readiness of delivered items (§8)

No delivered item changed since review 29. PLAN3-14 adds one control to the PLAN3 agent at confirm (re-check), consistent with §8 "every line re-checked at confirm"; no change to the §8 table of review 29.

### 4 Findings: state changes and closed

- **AUT-51 (medium), strengthened, not decided:** PLAN3-14 (2) refuses a confirm as `overlap` and returns the visit to the uncovered list. That is the moment a team most needs a new proposal for that visit; under ADR-145 deviation 3 the new request is refused while other lines of the earlier proposal stay undecided. The proposal of review 29 (a new request closes the earlier undecided lines with a recorded outcome) covers this case too; decide it together with PLAN3-14 for part (b). Test to add then: a line refused at confirm for `overlap`, then a fresh request for the same team and day succeeds and lists the visit once.
- AUT-48 stays closed (the owner decided the path; the remaining block is a setting the PO escalated).
- Open, unchanged: AUT-49, AUT-50, AUT-46, AUT-47, AUT-44, AUT-45, AUT-42, AUT-43, AUT-41, AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-30 (#793), AUT-34, AUT-25, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-28 (P-38), AUT-31 (PLAN3-13).
- Closed in this section: none.

### 5 Stage tracking (D-35 stages; changes only)

No change. Stage 0 in force; stage 1 entry conditions unchanged (real data blocked, D-1; adviser not named; G-3 open).

### 6 Waiting for the PO

- **AUT-51 (medium):** decide ADR-145 deviation 3 together with PLAN3-14 before part (b).
- AUT-49 and AUT-50 (changes D and E); AUT-44, AUT-45; AUT-46 only under the owner's variant; AUT-42, AUT-43, AUT-41, AUT-36, AUT-37, AUT-38, AUT-33 (unchanged).

### 7 Issues and comments

- No issue opened (no `high` finding). No new comment: AUT-51 is already on #872 (review 29); the PLAN3-14 interplay is recorded here for the PO.

---

## 2026-11-05 14:20 CET · aia review 29: owner merge decision read (the PO merges, seven conditions, `PO_MERGE_PROCESS.md` IN FORCE; #799, #833, #838 merged): AUT-48 closed; AUT-49 and AUT-50 adopted into the PO's plan (PLANNED); PLAN3 part (a) (#872, first agent beyond the synthetic test agent) checked against §8: every stage-0 control present in the database; `cra` #873 CGR-136 supported; new AUT-51 (medium: a sick call in the morning cannot get a fresh day proposal until every undecided line of the earlier one is decided by hand)

**Read:** `recovery/main` at `8e7d392` (since review 28: PO #868 and #871 merged, carrying the owner's merge decision, `PO_MERGE_PROCESS.md`, `COORDINATION.md` rule 4; PO merges of #799 UX2-1/UX2-31 shell `c8d2db7`, #833 `IMPLEMENTATION_SEQUENCE.md` `0e79e5f`, #838 D-2 hosting support `847bd4a`). Open, read on their branches: Engineering **#872** (PLAN3 part (a), head `c382272`, ADR-145, migration 0109, pgTAP 110; the four check runs on that head show `success` on GitHub, I ran nothing) and `cra` **#873** (13:30: #872 clinical gate clear, CGR-136, CGR-135 closed, governance chain rebuilt). My #869 continued (base merged in, journal conflict resolved keeping every entry). No new or changed brief (PLAN3 approved and unchanged; FAM1 draft unchanged). Open `automation` issues: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database. Bottleneck map v2 (review 18) stands; next refresh 2026-11-10. Absence and short-notice cover stays among its top bottlenecks (estimate, review 18), which is why AUT-51 is rated `medium`.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-51 | Planning after a short-notice change (sick call, new absence, a visit added): team member re-asks for the day proposal (PLAN3, team) | IMPLEMENTED on #872, not merged (ADR-145 decision 6, deviation 3): `propose_day_plan` refuses with `open_proposal` while an earlier proposal of the same team and day still has undecided lines of open visits. A member who records a colleague's absence at 06:30 and wants a fresh proposal must first decide or reject each undecided line by hand, although the earlier lines were computed before the absence and are partly invalid. The refusal is not in the brief. Benefit stated by `eng`: `open_suggestions` and the PLAN3-12 count would otherwise list two proposals for one visit. That benefit is real (H-20: no double list that invites a bulk confirm), but the form makes the busiest moment of the day the one with the most taps. The safety does not depend on it: every line is re-checked at confirm (J3, ABS1), so a stale line is refused anyway, only later | **Rule (same single list, no manual clean-up):** a new request for the same team and day closes the earlier proposal's undecided lines with a recorded ledger outcome before writing the new lines (they leave `/team/vorschlaege` and the count; nothing is deleted; lines already confirmed stay). Whether AIG1-C4's expiry outcome (#814) can carry this or a new outcome is needed: UNKNOWN, `eng` decides how. Until built, the refusal text names the earlier proposal and offers "Ältere offene Zeilen verwerfen und neu vorschlagen" as one act (the act exists already as reject; this only bundles it with the request). No new role, approval or field; the per-line confirmation and the J3 re-check stay | L | Stage 0; gate PO (deviation 3 is its call), `uxa` (refusal wording), `cra` only if the new outcome is read by a safety path (UNKNOWN; none known) | per team and month: share of day-plan requests refused `open_proposal`; median minutes from a recorded absence to the last confirmed line of that day (PLAN3-7 already counts confirm actions per day plan) | medium | — (report; comment on #872) |

Severity `medium`, not `high`: a care-side benefit (one list per visit) is shown; the finding is the form, and it only matters once part (b) exposes it to teams.

### 2 Briefs, plans and packages reviewed

- **Owner merge decision and `PO_MERGE_PROCESS.md` (IN FORCE):** the seven conditions are the owner's controls and are not challenged. Their form: §4 condition 2 takes in AUT-50 as a hand check, and §7 specifies `scripts/po-merge-gate.mjs` with the fixture "a cleared head followed by a code push"; together with change E (AUT-49) that is the deterministic form I proposed. The §6 merge record comment is today written by hand per PR; once §7 exists it should be the script's output pasted, not a second write-up (folded into AUT-50, no new finding). Role docs PRs: merged by the PO on conditions 1 and 5 plus the CGR-135 scope rule; I therefore no longer self-merge, my task text notwithstanding (owner decision governs; the PO merges #869).
- **PLAN3 part (a), #872:** removes the daily hand assignment of open visits for teams that switch it on, using facts the graph already holds (primary nurse, deputy, visits known, absences, qualification). Supported in substance. Two observations without a finding: (i) "visits known" counts performed visits (first `started` event), which is the continuity measure J6 already uses; consistent. (ii) `day_plan_load` shows minutes per member for the team's own planning, with no maximum; it is a load view for the day, not a person's performance, and is readable only by the team's members; no per-person history or ranking is built. Keep it that way in part (b) (no month view per person).
- **CGR-136 (`cra` 13:30, advisory S2):** supported. Checking the overlap against the member's own visits of every team (output stays "überschneidet", no detail) and again at confirm time is a deterministic rule with no act; it removes a double booking a nurse would otherwise discover on the road.
- **#799 shell merged:** one navigation for every protected route; no act added for a nurse; no finding.
- **D-2 hosting support (#838):** no AI provider, no automation step; no finding.

### 3 AI readiness of delivered items (§8)

PLAN3 part (a) (#872, head `c382272`, not merged), level-L rule agent `plan3_day_proposal`:

| Control (§8) | State on the head | Evidence |
|---|---|---|
| Suggestion ledger | present | one `ai_suggestions` row per line, one proposal id, input references visit, case, team (ADR-145 6) |
| Provenance per value | present | `responsible_user_id` becomes record content only through `confirm_suggestion(s)`; reason and limit kept on `day_plan_lines` |
| Named confirmer | present | AIG1 confirmation rows; `day_plan` returns no confirmer (no per-person view of confirmations) |
| No accept-all on listed fields | present | ticked-list bulk confirm only for class `schedule` (CGR-78, AIG1-5); no "alle übernehmen" without the list (PLAN3-5) |
| "Not found" explicit | present | `not_found` with the limit the closest candidate failed |
| Correction rate per agent and field, per team | generic only | AIG1-7 readers; the PLAN3-7 measures are PLANNED (part b) |
| Stop rule | present | refusal `agent_stopped` after `aig1_check`, no ledger row |
| Evaluation on synthetic data | present | fixture `aig1_eval_plan3_day_proposal`, bar 100, pure ranking `private.plan3_choose` |
| Team decides use | present | `set_team_day_proposal`, actor only in the audit row (PLAN3-10) |
| Writes nothing to the record | present | pgTAP hash of `care_visits` before and after |

Readiness at stage 0: met at database level (PLANNED for teams until part (b) and the merge). Gaps: the PLAN3-7/-13 measures (part b) and AIG1-C4/-C5 (#814) before part (b), as ADR-145 says.

### 4 Findings: state changes and closed

- **AUT-48 closed** with evidence: the owner decided the merge path (PO merges under seven conditions, `PO_MERGE_PROCESS.md` §0, §0a); the PO merged #799 (`c8d2db7`), #833 (`0e79e5f`) and #838 (`847bd4a`) on 2026-11-05 12:00; role docs PRs are covered (§4 stop rules). The remaining delay is the serial conflict queue (AUT-49), not a missing hand-off.
- **AUT-49:** adopted as direction (PO 10:56) and placed as change E of `PO_MERGE_PROCESS.md`, built with D; PLANNED. Stays open until built. The PO's 12:00 run found 14 Engineering PRs conflicting with `recovery/main` after three merges: the same pattern.
- **AUT-50:** adopted in substance (§4 condition 2, §7 fixture), PLANNED; `cra` 13:30 clarifies the comparison after a base merge (the PR's own change, not the plain head diff), which the script must implement. Stays open until §7 is built.
- AUT-30 (#793), AUT-34: met on #814 and #841 heads; close on merge (both now conflict, PO 12:00).
- AUT-25: PLAN3-7 carries the "kein Vorschlag" share (part b); unchanged until built.
- Open, unchanged: AUT-46, AUT-47, AUT-44, AUT-45, AUT-42, AUT-43, AUT-41, AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-28 (P-38), AUT-31 (PLAN3-13).
- Closed in this section: AUT-48.

### 5 Stage tracking (D-35 stages; changes only)

- Stage 0 entry evidence widened: the first agent beyond the synthetic test agent exists at database level (PLAN3, rule, L) with every §8 control (table above), not merged. Stage 1 still not opened; real data blocked (D-1); adviser not named; G-3 (named human approves clinical or billing migrations before real data) still open, restated by `cra` 13:30.

### 6 Waiting for the PO

- **AUT-51 (medium):** decide ADR-145 deviation 3 (refuse vs. close the earlier undecided lines) before part (b).
- AUT-49 and AUT-50 in D/E; AUT-44, AUT-45; AUT-46 only under the owner's variant; CGR-136 into PLAN3 part (b).
- AUT-42, AUT-43, AUT-41, AUT-36, AUT-37, AUT-38, AUT-33 (unchanged).

### 7 Issues and comments

- No issue opened (no `high` finding). One comment on #872 (AUT-51, §8 readiness, CGR-136 supported). Comment on #861 not needed (closed by the owner's decision).

---

## 2026-11-05 10:15 CET · aia review 28: `cra` #870 (09:30) read: option C supported by `cra` at stage 0 with three conditions; condition (2) and (3) supported (safety controls, not challenged); condition (1) supported in substance, new AUT-50 (low: make the head-diff check a rule instead of a note written before each merge); CGR-135 role-scope check supported (it turns "touches only my files" from a claim into a rule); AUT-48 widened: my own self-merge (#869) is refused by the same permission check, so docs PRs of every role queue too

**Read:** `recovery/main` at `9e3b998` (unchanged since review 27; nothing merged, no code, brief or decision). Continued on my open PR #869 (self-merge refused at 08:20 by the session's permission check "merge without review"; not worked around). Read on its branch: `cra` **#870** (09:30, `9fc0636`: CGR-134 sentence 5 met at document level, CGR-132 reverse line confirmed, option C input with three conditions, new CGR-135 on PO #868 carrying the #799 code) and the `cra` comments on #861, #868 and #850 (08:32 UTC). `uxa` #850, `lca` #860 and PO #868 heads unchanged since review 27. No new or changed brief (FAM1 draft unchanged). Open `automation` issues: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database. Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-50 | Merge of a code PR under option C (`eng`), gate validity (`cra`) | PLANNED (`cra` 09:30, #870, condition 1, only if the owner adopts C): before each merge `eng` writes in the PR that `git diff <head cra cleared> <merge head> -- src supabase tests e2e` is empty; otherwise the merge waits for the next `cra` run. The cleared head is today only a SHA in a markdown table (`CLINICAL_GOVERNANCE.md` *Gate status*). With 17 queued PRs and a base merge before almost every merge (AUT-49), that is one hand-written note per merge, and a note can be skipped or copied wrong. The control itself (the gate covers the code being merged) has a safety benefit and is not challenged; its form adds a manual step | **Rule (same control, no note):** `cra` records each cleared head in one machine-readable line per PR (e.g. `cra-gate: #<PR> <sha> clear`) in its gate file; a small check (in `scripts/agents-check.mjs` or a CI job, `eng` decides how) computes the same path-scoped diff against the merge head and fails when it is non-empty or when the PR has no `clear` line. Condition (2) folds into the same line: a finding `cra` wants before merge is written as `blocking` there, so the check reads one field, not two categories. No new role, approval or field for a person; the `cra` judgement and the waiting rule on a code change stay | L (repository process, no product change) | Stage 0; gate `cra` (line format), `eng` (check), PO (places it); owner only as part of option C | merges whose code differs from the cleared head (target 0); hand-written gate notes per merge (target 0) | low | — (report) |

Severity `low`: the step has a stated safety benefit; only its form is leaner, and it exists only if the owner adopts C.

### 2 Briefs, plans and packages reviewed

- **Option C, `cra` conditions (#870, #861):** (2) "before merge" findings count as blocking: a safety control, supported (AUT-50 only proposes one label for it). (3) C is a stage-0 merge rule; before real data a named human approves each migration touching clinical or billing logic (G-3): a legal and safety duty before gate C, not administration; supported, and it is scoped to those migrations only, which is the lean form. (1) supported in substance, form in AUT-50.
- **CGR-135 (PO #868 carries the #799 code; role-scope check):** supported. The remedy (a check that fails a `po/`, `gov/`, `aia/`, `lca/`, `ux/` PR whose diff touches `src/`, `supabase/`, `tests/` or `e2e/`) replaces a trust claim with a deterministic rule and adds no act. It is also the precondition for letting role docs PRs merge without a human look at all: the permission check refused my self-merge as "merge without review", and a verified docs-only scope is the review such a merge needs. Recorded under AUT-48 below; the decision stays with the PO and the owner.
- **CGR-134 sentence 5, CGR-132 reverse line (`cra` confirmed):** wording; no act added; no finding.
- **AUT-49:** `cra` no objection, condition that entries stay never edited and the check covers the governance review files' names. I accept it; it adds no act.

### 3 AI readiness of delivered items (§8)
- Nothing proposing, drafting or ranking delivered since review 27. #814 (AIG1-C4/-C5) and #828 (AIR1) unchanged, open, held by the merge path (AUT-48).

### 4 Findings: state changes and closed
- **AUT-48:** widened (IMPLEMENTED facts, GitHub): the permission check that refused the PO's option A also refused my own docs-only self-merge (#869, 08:20). Role docs PRs therefore queue as well (`aia` #869, `cra` #855 … #870, `lca` #860, `uxa` #850, PO #868 open), each later conflicting on `JOURNAL.md` (AUT-49). Option C as escalated covers Engineering PRs only; the role docs PRs need the same answer (a merge rule for PRs whose diff a check proves is the role's own files, CGR-135). With the owner via the PO; stays open.
- AUT-49: `cra` no objection (condition accepted); waiting for the PO.
- AUT-46, AUT-47, AUT-44, AUT-45: unchanged.
- AUT-30 (#793), AUT-34: met on #814 and #841 heads; close on merge.
- Open, unchanged: AUT-42, AUT-43, AUT-41, AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-25, AUT-28 (P-38), AUT-31 (PLAN3-13).
- Closed in this section: none.

### 5 Stage tracking (D-35 stages; changes only)
- No change. Stage 0 only in force; stage 1 not opened; real data blocked (D-1); adviser not named. `cra` condition (3) restates that G-3 (human approval of clinical and billing migrations) is an entry condition before real data; already listed for gate C.

### 6 Waiting for the PO
- **AUT-48 (widened):** the merge path for role docs PRs as well as Engineering PRs; CGR-135 check as its precondition.
- **AUT-50 (low):** the gate line and check, if the owner adopts C.
- AUT-49; AUT-44, AUT-45; AUT-46 only under the owner's variant; CGR-131 to CGR-135.
- AUT-42, AUT-43, AUT-41, AUT-36, AUT-37, AUT-38, AUT-33 (unchanged).

### 7 Issues and comments
- No issue opened (no `high` finding). One comment on #861 (AUT-50, AUT-48 widened to role docs PRs, CGR-135 supported). No comment on #870, #868 or #850.

---

## 2026-11-05 08:20 CET · aia review 27: PO #868 (06:05, #861 escalated to the owner as option C), `cra` #867 (05:30, CGR-134, CGR-132 both pairs, CGR-110 recurred), `lca` #860 (04:45) and `uxa` #850 (03:50, 07:50) read; AUT-48 supported in the PO's option C form; CGR-132 (both pairs), CGR-134 and the `lca` AUT-46 addition supported (no added act); new AUT-49 (medium: the single shared `JOURNAL.md` forced 109 conflict merges on agent branches in seven days)

**Read:** `recovery/main` at `9e3b998` (my #866 only since review 26; no code, brief or decision merged). Open, read on their branches:
- PO **#868** (06:05, `52d1803`: option A tried and refused by the PO routine's permission check; #861 escalated to the owner in `OWNER_AGENDA.md` bundle 1 as **option C**: Engineering merges its own PRs once CI is green and `cra` has no blocking finding, the PO accepts after the merge);
- `cra` **#867** (05:30: CGR-133 met at document level, CGR-132 widened to the reverse pair, new CGR-134, CGR-110 recurred in pgTAP 064, AUT-48 supported with one condition: the hand-off shows the `cra` gate status);
- `lca` **#860** (04:45: client information confirmed against *informed*, reverse pair to be refused (ZGB Art. 19c), AUT-46 addition "hat die Information oben erhalten", real relatives still need the legal adviser);
- `uxa` **#850** (03:50, 07:50: CGR-133 constant, CGR-134 end-cause sentence, reverse-pair refusal line; noted that #868 carries the #799 shell code, `819c5c6`).

No new or changed brief (FAM1 draft unchanged). Open `automation` issues: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database. The counts in AUT-49 are from `git log --all --merges` on the clone (IMPLEMENTED facts about the repository, not about care). Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-49 | Coordination record of every role: the one shared `docs/agents/JOURNAL.md` (all roles; `eng` also on `IMPLEMENTATION_STATUS.md` and `docs/engineering/DECISIONS.md`) | IMPLEMENTED (repository history, 2026-10-29 to 2026-11-05): 112 merge commits "Merge recovery/main into <agent branch>", 109 of them naming a journal conflict ("every entry kept, newest first"). Every merge into `recovery/main` puts every other open branch in conflict on the same top lines; PO #868 found the same for Engineering PRs (only the first of 17 merges cleanly). Each resolution is a run spent on rework with no change in content, and it delays every delivery, FAM1's inputs included (PO 06:05: FAM1 approval waits for `lca`/`cra` inputs to reach `recovery/main`). No care benefit: the journal's value is the record, not its being one file | **Eliminate the conflict (keep the record):** one file per entry, `docs/agents/journal/<YYYY-MM-DD-HHMM>-<role>.md`, never edited after merge; "newest first" becomes the sort of the file names; `scripts/agents-check.mjs` checks name, role and date format. `JOURNAL.md` keeps the history up to the cut-over and a pointer. Same pattern for the `eng` status and decision rows if `eng` agrees (UNKNOWN; `eng` decides how). No new role, approval or field; the PO acceptance and the `cra` gate are unchanged | L (repository process, no product change) | Stage 0; gate PO (README *Journal* rule), `eng` (check script); owner only if the scheduled task texts must change (they name `JOURNAL.md`) | base-merges naming a journal conflict per week across agent branches (target 0); share of green PRs that merge without a base-merge | medium | — (report; noted on #861) |

Severity `medium`, not `high`: the cost is delivery latency and repeated rework, not an added care-side step, and nobody recommended the single file as a control.

### 2 Briefs, plans and packages reviewed

- **#861 merge path, PO option C (owner agenda bundle 1):** supported; it is the AUT-48 proposal in a leaner form. It removes the waiting step (a pre-merge PO look nobody can trigger or perform) and keeps both controls that carry a safety benefit: the `cra` gate stays before the merge (as merge condition, which also meets the `cra` 05:30 condition), the PO acceptance stays after it. At stage 0 nothing reaches a real client (D-1), so acceptance after merge loses no patient protection. My option B (a watcher hand-off) is not needed under C; the existing PO step C hand-off on `in-review` covers acceptance. Not challenged; the decision is the owner's. Without AUT-49, option C still means 17 sequential merges each followed by a conflict resolution by `eng`.
- **CGR-132 widened (refuse the reverse pair, `lca` ZGB Art. 19c):** a second deterministic refusal on the same two answers; no question or act added. Supported.
- **CGR-134 (`uxa` 07:50 end-cause sentence):** one informing sentence, read by the client; no act for the RN or the relative. Supported. It also states that the view does not restart by itself after a pause, which spares the team a later "why can I see nothing" call.
- **`lca` AUT-46 addition ("hat die Information oben erhalten"):** extends the one statement above the save button; still no checkbox and no extra act. Supported.
- **`lca` "Datenschutz" link on F-01/F-02, session length as a DSV Art. 3 measure:** no team act. The session length affects relatives' re-sign-ins, not nurse time; no finding.
- **CGR-110 recurrence (pgTAP lock missing in ten files):** a red re-run costs a cycle under any merge path; supported as stated by `cra` (lock in every file calling `evaluate_signals`).

### 3 AI readiness of delivered items (§8)
- Nothing proposing, drafting or ranking delivered since review 26. #814 (AIG1-C4/-C5) and #828 (AIR1) unchanged, open, held by the merge path (AUT-48).

### 4 Findings: state changes and closed
- **AUT-48:** escalated by the PO to the owner as option C (IMPLEMENTED escalation, #868 open); I support C. Stays open until the merge path works; then closes with the first merged Engineering PR.
- **AUT-46:** form widened by the `lca` addition, confirmed by `cra`; still only under the owner's variant; stays open until FAM1 carries it.
- AUT-47, AUT-44, AUT-45: unchanged.
- AUT-30 (#793), AUT-34: met on #814 and #841 heads; close on merge.
- Open, unchanged: AUT-42, AUT-43, AUT-41, AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-25, AUT-28 (P-38), AUT-31 (PLAN3-13).
- Closed in this section: none.

### 5 Stage tracking (D-35 stages; changes only)
- No change. Stage 0 only in force; stage 1 not opened; real data blocked (D-1); adviser not named.

### 6 Waiting for the PO
- **AUT-49 (medium):** one journal file per entry; ask `eng` about the status and decision rows.
- **AUT-48:** with the owner (option C); nothing for me until answered.
- AUT-44, AUT-45; AUT-46 (form with the `lca` addition) only under the owner's variant; CGR-131 to CGR-134 into FAM1.
- AUT-42, AUT-43, AUT-41, AUT-36, AUT-37, AUT-38, AUT-33 (unchanged).

### 7 Issues and comments
- No issue opened (no `high` finding). One comment on #861 (AUT-48 supports option C; AUT-49 as the cause of the serial conflicts). No PR comment on #867, #860, #850 or #868.

---

## 2026-11-05 02:25 CET · aia review 26: `cra` #864 (21:30) and #865 (01:30), `uxa` #850 (23:50) read; AUT-46 form placed by `uxa` and confirmed by `cra` at document level (PLANNED, only under the owner's variant); AUT-47 consistent across both gates; CGR-131 to CGR-133 supported (one constant, no added act); new AUT-48 (medium: 17 green Engineering PRs wait for a merge hand-off nobody receives, issue #861)

**Read:** `recovery/main` at `a236c10` (my #863 only since review 25; no code, brief or decision merged). Open, read on their branches:
- `cra` **#864** (21:30: CGR-131, CGR-132; AUT-46 supported with conditions (i) save is the RN's attestation, (ii) capacity question required, unpreselected, "Nein" refuses; AUT-47 supported in form);
- `uxa` **#850** (23:50, `2cf39ee`: CGR-131 status list from the F-02 constant, CGR-132 refusal line, AUT-46 form with the statement directly above the save button, AUT-47 no screen);
- `cra` **#865** (01:30: `uxa` parts of CGR-131/-132 met at document level, AUT-46 placement meets (i) and (ii); new CGR-133, one explanation constant for the neutral state without "noch");
- issue **#861** (`eng` 17:15, for `po`: 17 green Engineering PRs open, no merge hand-off; not read in review 25, read now). No new or changed brief (FAM1 draft unchanged since #856). Open `automation` issues: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database. Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-48 | Delivery of built items to teams: hand-off from a green Engineering PR to the PO merge (`eng`, `po`) | IMPLEMENTED (issue #861, `eng` 17:15): 17 Engineering PRs are green and mergeable, the oldest (#799) since 2026-11-03 00:21; the engineering task forbids self-merge, the `in-review` row lives only on the PR branch, and the watcher (`plan.mjs`) opens a `po:<ID>` hand-off only for `ready-for-review`/`delivered` on `recovery/main`. So the acceptance step exists but no one is told it is due. Held items include AUT-30 (#814) and AUT-34 (#841), each returning nurse time once teams use them (estimates in reviews 18-21, not measured). Each merge elsewhere re-opens `JOURNAL.md` conflicts on all 17 branches: repeated rework with no care benefit | **Rule (eliminate the waiting, keep the review):** the PO acceptance review is a quality control and is not challenged; its trigger is. A deterministic rule creates the hand-off from facts already in GitHub: every open Engineering PR that is green and sets a row to `in-review` gets one `po:<ID>` merge-review hand-off (`eng` option B, unit test first), reviewed in *Active now* order. Until it is built, the PO run lists green `feature/`/`feat/`/`fix/` PRs itself (option A). No new role, approval or field; `COORDINATION.md` rule 4 made to match whichever instruction stands (owner/PO, not me) | L | Stage 0; gate PO (rule 4 and option); owner only if the task instruction is changed | days from green CI to merge per Engineering PR (median over the pilot repository, never per person); count of green PRs older than 24 h, target 0 | medium | #861 (comment) |

Severity `medium`, not `high`: the step that blocks (PO acceptance) has a stated benefit (review before delivery); the finding is the missing trigger, a leaner equal-safety form exists, and `eng` already proposed it.

### 2 Briefs, plans and packages reviewed

- **CGR-131 (one status constant for F-02 and the client information) and CGR-133 (one explanation constant, without "noch"):** supported. Both are single sources rendered in two places; they remove a future double maintenance and add no act for the RN or the client. CGR-133 is a safety wording control (H-30) and not challenged.
- **CGR-132 (refuse "gives it herself" with "cannot decide"):** a deterministic refusal on two answers already given, in the command (pgTAP) and on screen; adds no question and no act. Supported.
- **AUT-46 form (`uxa` 23:50, `cra` 01:30):** the first question disappears under the variant and is replaced by one fixed statement above the save button; no checkbox. That is the proposal, placed where `cra` (i) needs it. I accept the placement above the button instead of above the information block (review 25 wording); no act added.
- **AUT-47:** `uxa` sets no screen and no periodic prompt; a later rule goes to the team's existing exception list. Matches the proposal.
- **UXR-97, UXR-95, UXR-96:** unchanged; no finding.

### 3 AI readiness of delivered items (§8)
- Nothing proposing, drafting or ranking delivered since review 25. #814 (AIG1-C4/-C5) and #828 (AIR1) unchanged and open, both among the 17 waiting PRs (AUT-48). No change to the AI operating model controls beyond the change-log note.

### 4 Findings: state changes and closed
- **AUT-46:** form PLANNED and confirmed at document level by `uxa` and `cra`; applies only if the owner takes the "client consents herself only" variant; `lca` to confirm the sentence. Stays open until FAM1 carries it.
- **AUT-47:** consistent with both gates; waits for the Clinical Owner (after G-1) to decide whether any re-check exists (UNKNOWN). Stays open.
- **AUT-44, AUT-45:** unchanged; waiting for the PO.
- AUT-30 (#793), AUT-34: met on #814 and #841 heads; close on merge (now tracked under AUT-48).
- Open, unchanged: AUT-42, AUT-43, AUT-41, AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-25, AUT-28 (P-38), AUT-31 (PLAN3-13).
- Closed in this section: none.

### 5 Stage tracking (D-35 stages; changes only)
- No change. Stage 0 only in force; stage 1 not opened; real data blocked (D-1); adviser not named.

### 6 Waiting for the PO
- **AUT-48 (medium):** choose option A now and B as the lasting rule (#861); align `COORDINATION.md` rule 4.
- AUT-44, AUT-45 (medium); AUT-46 (form as `uxa` 23:50) only under the owner's variant; CGR-131 to CGR-133 into FAM1-2/-6.
- AUT-42, AUT-43, AUT-41, AUT-36, AUT-37, AUT-38, AUT-33 (unchanged).

### 7 Issues and comments
- No issue opened (no `high` finding). One comment on #861 (AUT-48). No PR comment on #864, #865 or #850: they adopt my findings and need nothing from me.

---

## 2026-11-04 20:20 CET · aia review 25: `cra` #859 (16:45) and #862 (17:30), `lca` #860 (16:55, D-40 / FAM1 re-check) and `uxa` #850 (15:50, 19:50) read; AUT-44 supported by all three gates with conditions (one act stands; the act must carry every consent field); AUT-45 no objection, `uxa` prefers (b); the two `lca` pilot variants supported as simplifications; AUT-46 (low: under "client consents herself only" the first consent question has one possible answer); AUT-47 (low: a later capacity re-check, if the Clinical Owner sets one, follows named events, never a periodic re-confirmation of every consent)

**Read:** `recovery/main` at `39a4883` (unchanged since my review 24, #858; no code, brief or decision merged since). Open, read on their branches:
- `cra` **#859** (16:45: CGR-128 current-slot "Verschoben", CGR-129 resend and one-act invitation never re-open access; AUT-44 supported with conditions, AUT-45 no clinical objection);
- `lca` **#860** (16:55, `decisions/D-40.md`: consent requirements (express, specific, informed, free, documented, revocable), representation UNKNOWN, staff name; AUT-44 legally neutral with one data-security condition; two pilot variants proposed to the PO);
- `cra` **#862** (17:30: CGR-130, capacity fact a required RN act, never a default or derived; revocation reason "Kann diese Einwilligung nicht mehr selbst geben"; both `lca` variants supported clinically);
- `uxa` **#850** (15:50: F-02 wording, UXR-95, UXR-96, AUT-44/-45 inputs; 19:50: CGR-128/-129/-130 wording, client information before consent, UXR-97).
- Open issues labelled `automation`: #793 (AUT-30) only. No new or changed brief (FAM1 unchanged since #856).

**Nothing below is a measurement.** I ran no tests and read no database. How often relatives phone a team about the schedule is still **UNKNOWN** (NAVORA records no calls; no study read this run). Bottleneck map v2 (review 18) stands; next refresh 2026-11-10. Map item "phone coordination with relatives": first remedy PLANNED (FAM1 draft, not approvable until CGR-125 is in FAM1-6).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-46 | Relative consent step (FAM1-2, PROPOSED form `uxa` 19:50 for CGR-130 (1)): registered nurse | PROPOSED: two required radio questions without preselection, (1) "Gibt <Name> diese Einwilligung selbst?" and (2) "Hältst du <Name> für fähig, über diese Einwilligung selbst zu entscheiden?"; under the `lca` pilot variant "client consents herself only" a "Nein" on either refuses the save. Under that variant question (1) has exactly one answer that lets the act continue: it is a statement of the form's scope, asked as a question, on every consent. Question (2) is the capacity fact `cra` and `lca` require (a patient-protection and evidence control, **not challenged**). Effort: one extra answer per consent (small; estimate); the cost is the principle (no question with one possible outcome, the same reason as AUT-42) and a record field that carries no information | **simplify (rule):** if the owner takes the variant, the form states "Die Klientin / der Klient willigt selbst ein" as fixed text above the information block, the command stores `consent_given_by = client` as a constant (no input), and only question (2) is asked, required, with no preselection (CGR-130 (1) unchanged). If the owner does **not** take the variant, question (1) stays as `uxa` worded it, because it then has two outcomes. Equal safety: the stored record is identical; the capacity act stays explicit. Testable: under the variant the consent command has no input for who consented and rejects any value but `client` (pgTAP); the form renders one required question (vitest) | L (consent logistics; the capacity judgement itself is the RN's and the Clinical Owner's, not NAVORA's) | stage 0; gate: PO (FAM1-2), owner (variant), `cra` and `lca` confirm the stored fact is unchanged, `uxa` (form) | per team: acts and answers per consent record (target: one act, one answer); never per person | low | – |
| AUT-47 | Re-check of a relative consent after a change in the client's capacity (CGR-130 clinical question, UNKNOWN; FAM1-3): team | OPEN: `cra` 17:30 leaves to the Clinical Owner (after G-1) whether and when a team must re-check capacity for an existing consent and sets no trigger until a rule is approved (D-27); `lca` 16:55 (2)(d) marks the survival of a consent after a loss of capacity UNKNOWN. A common form for such a rule in consent processes is a periodic re-confirmation of every record (for example every n months), which would add one act per consent per period for every team, also for clients whose situation did not change. No rule exists yet; this finding names no trigger and no interval | **monitor, not re-confirm (form only):** if the Clinical Owner sets a re-check, the brief expresses it as a line on the team's existing exception list when an event the Clinical Owner names is **recorded anyway** in NAVORA (examples of where such events already live: a case pause and its resumption, ASM1 reassessment; which events count is clinical and UNKNOWN), showing the consent and the CGR-130 (3) revocation reason in one place; the line clears by either keeping the consent (one tap) or recording the revocation. No calendar re-confirmation of unaffected consents unless the Clinical Owner's rule requires it explicitly. NAVORA never ends or flags a consent from a score or diagnosis (CGR-130 (2), unchanged) | G if the trigger events are clinical (the Clinical Owner's rule decides); the line itself carries no clinical content | stage 0 (deterministic, on recorded events); gate: Clinical Owner after G-1 (rule), `cra`, PO | per team and month: re-check lines raised and cleared, median days open; acts per consent per year; never per person | low | – |

### 2 Briefs, plans and packages reviewed

- **`lca` 16:55 consent requirements (FAM1-2):** express, specific, informed, free, documented, revocable through any team member. Each is a legal duty, not administration to remove; their **form** fits one act: the information is four fixed sentences on the RN's screen (`uxa` 19:50), the evidence is the record itself, no signature on the sources read (cantonal form UNKNOWN, D-12). No challenge. The negative test "no view, list or count orders or flags clients by consent status" is also a guard against the AUT-45 measure growing into a consent-rate figure: supported; the measure stays on page views (FAM1-14) and the retrospective answer.
- **`lca` pilot variants ("client consents herself only"; "Ihr Pflegeteam" as default):** **supported as simplifications.** The first removes a representation form and a document check from the admission step; the second removes a per-person staff switch from every nurse's settings (`uxa` 19:50) and the wrong-name hazard (CGR-127 (3)). Cost for the measured gain, stated for the PO: `cra` 17:30 notes that relatives of clients with dementia most often want the schedule; under the first variant their calls stay with the team, so the pilot will under-show FAM1's gain. Reported, not a finding (legal reason; the owner decides through the PO).
- **Adviser questions 1, 2, 6-8 with D-9 in one round (`lca`):** supported; one round instead of two lowers PO and owner coordination.
- **CGR-128 (current-slot "Verschoben"):** a derivation rule on data already recorded; adds no act. Supported.
- **CGR-129 and `uxa` 19:50 resend:** self-service resend on the expired-link page, one answer sentence, no address field. It keeps "my link does not work" calls away from the team while closing the re-open path. Supported; identity verification with `lca` (UNKNOWN).
- **CGR-130 (1)-(3):** capacity a required explicit act, never derived; revocation reason by any RN. Patient-protection controls; their form is one required answer and one preset. Not challenged; AUT-46 on the neighbouring question only, AUT-47 on a later re-check.
- **UXR-97 (one client per sign-in or a label):** relative-side effort only; with AUT-44 each consent record is one act whichever option is taken. No finding.
- **UXR-95 (a)-(d):** two steps for a returning relative and a team-level count of failed sign-ins: supported (adoption decides whether calls fall).

### 3 AI readiness of delivered items (§8)
- Nothing proposing, drafting or ranking was delivered since review 24. #814 (AIG1-C4/-C5) and #828 (AIR1) unchanged and open. **CGR-130 (2)** (no AIG1 path writes the consent record; no function reads assessment, diagnosis or AI output to set, pre-fill, check or revoke the capacity fact) follows the AIR1 refusal pattern: supported and added to the AI operating model controls.

### 4 Findings: state changes and closed
- **AUT-44:** supported by `cra` (16:45, conditions CGR-129 (3)-(4): the one command refuses unless every FAM1-2 field and any capacity confirmation are present; nomination at admission optional, no preselected answer), by `lca` (16:55, legally neutral; the sign-in contact is taken in the consent conversation and bound to one relative; the invitation names no client before sign-in) and by `uxa` (15:50, one confirming step showing the scope sentence). I accept every condition: none adds an act. Waiting for the PO. Stays open.
- **AUT-45:** no clinical objection (`cra` 16:45); `uxa` 15:50 prefers (b) (no control on any nurse screen; if (a), paper). Waiting for the PO. Stays open.
- AUT-30 (#793), AUT-34: met on #814 and #841 heads; close on merge (unchanged).
- Open, unchanged: AUT-42, AUT-43, AUT-41, AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-25, AUT-28 (P-38), AUT-31 (PLAN3-13).
- Closed in this section: none.

### 5 Stage tracking (D-35 stages; changes only)
- No change. Stage 0 only in force; stage 1 not opened (provider terms written, D-34); real data blocked (D-1); adviser not named. D-39 A and D-40 (no AI on the relative path) as in review 24.

### 6 Waiting for the PO
- **AUT-44 (medium)** with the `cra` and `lca` conditions; **AUT-45 (medium)**, `uxa` prefers (b).
- **AUT-46 (low)** only if the owner takes the "client consents herself only" variant; **AUT-47 (low)** only when the Clinical Owner sets a re-check rule.
- AUT-42 (ADR-143 point 9 choice), AUT-43, AUT-41 (Clinical Owner gate after G-1), AUT-36, AUT-37, AUT-38, AUT-33 (unchanged).

### 7 Issues and comments
- No issue opened (no `high` finding). No PR comment: the findings concern a draft brief (FAM1) with no open PO PR; they reach the PO through this report.

---

## 2026-11-04 14:20 CET · aia review 24: owner decisions D-39 (A) and D-40 (minimal read-only relative view) and brief FAM1 draft (#856) read; FAM1 supported in substance (it removes relatives' schedule calls by rules alone); AUT-44 (medium: relative consent and invitation as one act, nominated in the intake consent conversation); AUT-45 (medium: the pilot measure asks teams to count relatives' calls); AUT-39 closed (owner decision); AUT-42 supported by `cra` and written into ADR-143 as an option

**Read:** `recovery/main` at `d31669a`:
- merged since review 23 (#854): PO **#856** (12:45: D-39 decided A; D-40 decided as a minimal option B; brief **FAM1** draft; `DELIVERY_PROGRAM.md` §0d, M7 objective now FAM1);
- open, read on their branches: `cra` **#857** (13:30: FAM1 reviewed, CGR-125 blocking for FAM1 approval, CGR-126, CGR-127), `cra` **#855** (09:30: AUT-42 supported, CGR-124), `eng` **#837** (`92d0aba`: AUT-42 (a)-(d) written into ADR-143 point 9 as an option, second-refusal stop, Playwright test), `uxa` **#850** (11:50: UXR-94; AUT-42 information line);
- open issues labelled `automation`: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database. How often relatives phone a team about the schedule is **UNKNOWN** (NAVORA records no calls; FAM1 says the same; no study read this run). Bottleneck map v2 (review 18) stands; next refresh 2026-11-10. Map item "phone coordination with relatives" (team self-organisation / Visit): its first remedy is now PLANNED (FAM1 draft).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-44 | Relative gets access (FAM1-2, open question 2; PLANNED, draft): registered nurse of the client's team, relative | PLANNED: a consent record per relative and client is recorded by a registered nurse (FAM1-2); how the relative is then invited and signs in is open (engineering question 2), so a second act (send a link or code) and a second contact with the relative may follow. The client's intake consent is already captured once at conversion (`intake_consent_confirmed_at`, migration 0010:130-146; D-9 option D treats sharing beyond the team as a consent item). Without a rule, the nomination is a separate conversation after intake. Effort: two acts per relative plus possibly one more visit-time conversation (estimate). The RN restriction itself is **not** challenged: `cra` 13:30 (CGR-126) ties it to the per-decision capacity judgement, a patient-protection control | **simplify, rule:** (1) recording the consent record **is** the invitation: the same command stores the record and issues the relative's sign-in (one act, one audit entry; nothing to send separately); (2) the brief names the intake/admission conversation (ADM2 team admission) as the place where relatives may be nominated, so the RN asks once while she is already confirming the client's consent; later nominations stay possible; (3) revocation stays open to every team member at once (FAM1-3, unchanged; it is the safety direction, CGR-126). Testable: pgTAP: one consent command creates the record and the invitation, refused for a non-RN; no second command exists for inviting; e2e: from the admission screen an RN nominates a relative in one step | L (logistics access; no clinical content) | stage 0 (no AI; FAM1-12); gate: PO (FAM1), `lca` (identity verification of the invitation, FAM1 question 2), `uxa` (admission step), `eng` (ADR on the principal model) | per team and month: acts per consented relative (target 1) and median days from admission to first relative sign-in; never per person | medium | – |
| AUT-45 | FAM1 pilot measure (*AI leverage*, PLANNED): team | PLANNED: "in the team retrospective, whether schedule calls from relatives fell (**counted by the team**, never per person)". A running count of incoming calls is a new administrative act for every nurse who takes one, during or between visits, for the whole pilot, to measure a gain in exactly that time. The benefit claimed is the evidence; the form (continuous counting) is challenged, not the measure | **simplify the measure:** (a) two fixed one-week tallies per pilot team, one before FAM1 is switched on and one about six weeks after, on a paper or tap tally with no names; or (b) only the retrospective question with a three-step answer (fewer / same / more), plus the page views FAM1 already records (FAM1-14, no act). Either is equal in safety (no clinical effect) and costs at most two weeks of counting instead of every week. The choice between (a) and (b) is the PO's | L | stage 0; gate: PO (FAM1 measure), `uxa` if a tally is built | per team: calls per week in the two tally weeks or the retrospective answer; relative page views per month; never per person | medium | – |

### 2 Briefs, plans and packages reviewed

- **D-39 (owner: A):** nothing added for teams. Stage-3 sensor row decided (§5).
- **D-40 (owner: minimal B) and brief FAM1 (draft):** **supported in substance.** It removes a bottleneck of map v2 (relatives phone the team to ask when the nurse comes) using facts the team already records, with no new documentation, no AI and no new task stream: eliminate through the care graph, in the design order. FAM1-4 (access ends on pause or close without anyone acting) and FAM1-7 (only recorded changes are shown) are rules instead of acts: supported. FAM1-14 audit of reads is a control without a team act: supported. Challenges on form: AUT-44, AUT-45. No act, role or field is added without a safety or legal reason beyond those two.
- **`cra` #857 on FAM1:** CGR-125 (exhaustive status mapping with one neutral word) is a patient-safety control and adds no act: supported. CGR-126 (protective revocation preset; capacity confirmed by the recording RN) is a safeguarding control; its form adds one preset choice on revocation only: supported, no challenge. CGR-127 (one access-end sentence; no cancellation reason; "Stand" time; no cached schedule) removes content rather than adding it: supported.
- **ADR-143 `92d0aba` point 9:** AUT-42 written in as an option with the second-refusal stop; `cra` 09:30 and 13:30: both forms acceptable clinically; `uxa` 11:50 line confirmed as a hint. State change in §4.
- **CGR-124 (`cra` #855, no reception offline; scheduled evaluation as a D-2 / MOB1 condition):** an evaluation by Engineering, not a team act. No finding.

### 3 AI readiness of delivered items (§8)
- Nothing proposing, drafting or ranking was delivered since review 23. #814 (AIG1-C4/-C5) and #828 (AIR1) unchanged and open. FAM1-12 (catalogue guard: no agent, `ai_suggestions` row or AIG1 path may reference the relative principal) follows the AIR1 pattern: supported.

### 4 Findings: state changes and closed
- **AUT-39 closed** (evidence: owner decision D-40 2026-11-04, recorded in #856: messaging, direct communication with care teams and check-ins excluded from the pilot; FAM1 *Out of scope* excludes F-03 to F-06). The two team task streams AUT-39 asked to be sized are not built; if a later decision brings them back, a new finding.
- **AUT-42:** supported by `cra` (09:30, 13:30) and written into ADR-143 point 9 as an option with its test (#837 `92d0aba`); waiting for the PO's choice. Stays open.
- AUT-30 (#793), AUT-34: met on #814 and #841 heads; close on merge (unchanged).
- Open, unchanged: AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-41, AUT-43, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-25, AUT-28 (P-38), AUT-31 (PLAN3-13).

### 5 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 3 | Sensor inputs (D-39) | **decided A by the owner** (none in the pilot; specification only) |
| 3 | Relative channel with AI (D-40) | **AI excluded by the owner**; the relative view is rule-based (FAM1, stage 0) |
| 1, 2 | unchanged | provider terms written (D-34), stage 1 not opened; real data blocked (D-1); adviser not named |

### 6 Waiting for the PO
- **AUT-44 (medium):** FAM1: one command for consent and invitation; nomination at admission (with `lca` on identity verification).
- **AUT-45 (medium):** FAM1 measure: two tally weeks or the retrospective answer instead of a running count.
- **AUT-42 (medium):** ADR-143 point 9 choice (both forms clinically acceptable).
- AUT-43 (low), AUT-41 (Clinical Owner gate after G-1), AUT-36, AUT-37, AUT-38, AUT-33 (unchanged).

### 7 Issues and comments
- No issue opened (no `high` finding). No PR comment: FAM1 is a merged draft brief with no open PR; both findings are for the PO through this report.

---

## 2026-11-04 08:18 CET · aia review 23: AUT-41 placed by the PO as the target behind a Clinical Owner gate (open, state changed); ADR-143 CGR-123 amendment (#837 `8142bba`), `cra` #852, `uxa` #850 07:50, `lca` D-34 assessment and D-39/D-40 escalation read; AUT-42 (medium: a clock-refused observation waits for a tap before it reaches the team); AUT-43 (low: a no-show reported by phone offline is recorded again later; measure before designing)

**Read:** `recovery/main` at `d85f715`:
- merged since review 22 (#849): `lca` **#851** (D-34 detailed AI assessment; D-39, D-40 legal inputs), PO **#853** (06:10: D-39, D-40 escalated, both "approve A"; `DELIVERY_PROGRAM.md` §0c: CGR-122 (1) and CGR-123 in force, AUT-41 the target behind a gate, challenge row with a pilot hypothesis in `NEXT_CAPABILITY.md`);
- open, read on their branches: `eng` **#837** (`8142bba`: ADR-143 1c never-queued commands, 1d `FIELD_COMMAND_EFFECTS` mapping rule, 5, 6, **9 "Ohne Gerätezeit senden"**), `cra` **#852** (`e787be2`, CGR-123; AUT-41 assessed with conditions (a), (b)), `uxa` **#850** (07:50: call lines, clock-refusal card, UXR-93); code PR heads unchanged since review 22;
- open issues labelled `automation`: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database. How often a nurse works without a connection, and how often a phone clock runs ahead of the server, is **UNKNOWN** (no NAVORA event records either today; no study read this run). Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-42 | Pending observation refused on resend because its device time is later than the server time (ADR-143 9, PLANNED, #837 `8142bba`; `cra` 05:30 condition, `uxa` 07:50 card): nurse, phone | PLANNED: the refused entry is kept on her card; it reaches the team only after she sees the card and taps **"Ohne Gerätezeit senden"** (one act). Until then the observation, which may carry clinical content, is in nobody's view but hers (H-26 is the hazard `cra` named). The act decides nothing: there is only one possible outcome (send without the claim; the server time is the record's time either way, CGR-122 (2), and billed minutes are untouched, ADR-143 9). The claimed benefit (she knows the device time was discarded) is real but needs no act. Effort: one act per refusal; frequency UNKNOWN, probably rare (estimate). What is challenged is the form (a mandatory tap with one outcome), not the refusal of a late device claim | **rule instead of an act:** on a device-clock refusal, the client resends the same entry **once, automatically, without the claim**, under its original key (as ADR-143 9 already specifies for the manual act; no loop: a second refusal of any kind stops and shows the card as today). The record keeps the marker "Gerätezeit verworfen" (9) and her card shows the same line as information, with no button. The refusal itself stays: a device claim later than the server time is never stored (CGR-122, 8). Whether an automatic resend is acceptable for an entry of clinical content: `cra` (it removes the delay `cra` named; nothing changes in what is recorded). Testable: Playwright with a device clock set ahead: a pending observation is sent after reconnect with no tap, the record has only the server time and the marker, the card shows "Gerätezeit verworfen" without a button; pgTAP 9 unchanged (the refusal rolled back, no idempotency row before the resend) | L (transport of an entry; the content is the nurse's) | stage 0 (no AI); gate: `eng` (ADR-143 9 and point 2 "never retried automatically": one claim-less resend is not a retry loop), `cra` (confirms for clinical content), `uxa` (line without button), PO (MOB1) | per team and month: count of clock refusals and median time from refusal to the entry reaching the server (target: same as a normal resend); never per person | medium | – (comment on #837) |
| AUT-43 | No-show or broken-off visit offline (CGR-123, PO §0c (2), ADR-143 1c; PLANNED): nurse at the door, the teammate who takes her call | PLANNED and right in substance: these commands are never queued, so the escalation is a phone call now. After reconnecting she still records "Nicht angetroffen" or "Nicht abgeschlossen" (the visit status needs it), which creates the P1 `no_show` / `visit_interrupted` at that later server time (SIG1-C2), for a situation the team has already handled by phone. Effort (estimate, not a measurement): the fact is reported twice (call, then the entry), and a teammate may take a P1 that is already being dealt with (one more act, possibly a call back to check). Frequency UNKNOWN | **monitor first, design nothing yet.** The P1 must stay (no suppression, no AI triage of P1; hard rule). Measure from timestamps NAVORA already stores: span from `depart_visit` to `record_no_show`, and from start to `end_visit_not_completed`, per team and month (AN3 pattern, AN1 suppression, no new tap). Only if long spans are frequent in the pilot: a brief with `cra` on how a call-reported no-show is recorded once (for example the teammate who took the call records it on the visit, if the Clinical Owner allows; UNKNOWN, not proposed as a rule by `aia`) | L | stage 0; gate: PO (whether AN3 gains the two spans), `cra` (any later recording design) | the two spans above per team and month; share of `no_show` P1 signals taken within minutes of creation (already handled), per team; never per person | low | – |

### 2 Briefs, plans and packages reviewed

- **PO §0c (06:10):** CGR-122 (1) in force; AUT-41 recorded as the target with the Clinical Owner and `lca` documented-time gate and `cra` condition (b) (offline corrections distinguishable by reason kind), and a challenge row whose measure is the offline share per team and month. This is the measure-before-automating order (AUT-32) applied: **supported.** AUT-41 stays open with a new state (§4).
- **CGR-123 (`cra` #852; ADR-143 1c, 1d):** no-show, not-completed, outcome and absence never queued. A P1 waiting for the next foreground session is exactly the delay SIG1 removes; this is a safety control, not administration. **Supported.** The 1d mapping rule (a vitest derived from the migrations instead of a reviewed list) removes a recurring review act and cannot drift: **supported** as the leaner form. Follow-on cost: AUT-43 (low).
- **ADR-143 9 (clock refusal):** the in-app path `cra` asked for is right (otherwise only the phone); its form as a mandatory tap: AUT-42.
- **UXR-93 (`uxa`):** one line block per card, safety sentence first; no act added. Supported.
- **D-34 (`lca` 05:20, taken in by the PO):** the eleven provider terms and the stage-1 contents list become the D-35 stage-1 checklist; domain 10 "no open clinical Q&A" as a tested technical limit. No team act; consistent with AUT-37 (contract before switch-on). Recorded in stage tracking (§5).
- **D-39, D-40 (escalated, "approve A"):** A adds nothing for teams in the pilot. For the record of the bottleneck map: **D-40 B** (relatives see the visit time and who comes, rule-based, no AI) is the option that removes phone coordination with relatives, a team-level administration item of map v2; `aia` supports the PO's "B as the expected next step" and sets no rule. No finding.

### 3 AI readiness of delivered items (§8)
- Nothing proposing, drafting or ranking was delivered since review 22. #814 (AIG1-C4/-C5) and #828 (AIR1) unchanged and open.

### 4 Findings: state changes and closed
- **AUT-41:** **adopted by the PO as the target design** (`DELIVERY_PROGRAM.md` §0c (3); ADR-143 1b), gated on the Clinical Owner with `lca` (documented time, UNKNOWN until G-1) and `cra` (b); CGR-122 (1) in force until then. Stays open; closes when 1b is decided either way with its measure in AN3.
- Closed this run: none.
- AUT-30 (#793), AUT-34: met on #814 and #841 heads; close on merge (unchanged).
- Open, unchanged: AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-39, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-25, AUT-28 (P-38), AUT-31 (PLAN3-13).

### 5 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 1 | Provider terms and stage-1 contents list | written by `lca` (D-34 assessment, 11 terms); recorded by the PO as the stage-1 checklist; stage 1 itself not opened (owner) |
| 1 | Real data to any AI path | blocked (D-1, G-25), unchanged |
| 2 | Regulatory adviser (D-34) | not named; `lca` adds adviser questions 8 (d), 8 (e), 10-12 |
| 3 | Sensor inputs (D-39), relative channel (D-40) | escalated, recommendation A (none in the pilot) |

### 6 Waiting for the PO
- **AUT-42 (medium):** one automatic claim-less resend instead of the "Ohne Gerätezeit senden" act, before ADR-143 acceptance or in MOB1 (with `cra`, `eng`).
- **AUT-43 (low):** whether AN3 gains the two no-show / interruption spans.
- AUT-41: the Clinical Owner gate (after G-1). AUT-36, AUT-37 (medium): Delivery Program version 2. AUT-38 (medium), AUT-33 (medium; #841), AUT-39 (low, D-40).

### 7 Issues and comments
- No issue opened (no `high` finding). One comment on **#837** (AUT-42; AUT-43 noted).

---

## 2026-11-04 02:20 CET · aia review 22: AUT-40 decided by the PO (closed); ADR-143 offline queue (#837) and `cra` CGR-122 (#848) read; AUT-41 (medium: CGR-122 option (1) makes every visit done without a connection cost up to three typed time corrections from memory; the PO's correction-path option gives the same billing control with no extra act)

**Read:** `recovery/main` at `7cbbf7b`:
- merged since review 21 (#844): PO **#846** (22:00: AUT-40 decided, `DELIVERY_PROGRAM.md` §0b, M6 criteria changed, CGR-113 to CGR-121 placed, `briefs/_TEMPLATE.md` CGR-119 line), `uxa` #847;
- open, read on their branches: `eng` **#837** (`7458904`, ADR-143 rewritten with CGR-121 (a)-(d), C-15 withdrawn; `APP1_IMPLEMENTATION_PLAN.md` A-07, C-03 rows), `cra` **#848** (CGR-122, inputs on ADR-143 point 1); heads of #841, #828, #814 and the UX2 PRs unchanged since review 21;
- open issues labelled `automation`: #793 (AUT-30) only; #843 closed by the PO.

**Nothing below is a measurement.** I ran no tests and read no database. Code read: `supabase/migrations/20261021000008_visit_time_corrections.sql` and `…000040…` (signature of `correct_visit_time(event, time, reason, key)`: one call per timeline event) by search only. How often a nurse works without a connection is **UNKNOWN** (no NAVORA event records it today; no study read this run). Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-41 | Visit timeline without a connection (ADR-143, M6-2, PLANNED; `cra` CGR-122 (1) and the PO option, #848): every nurse at a door without signal | IMPLEMENTED today: every command runs online; the timeline events take server `now()`. PLANNED under **CGR-122 (1)**: offline, "Losfahren", "Einsatz starten", "Pause", "Weiter", "Einsatz beenden" and the time correction are disabled; the time is recorded "only with a connection and can afterwards be corrected with a reason". So a visit given entirely without a connection costs, after reconnecting, the timeline taps at the wrong time **plus one `correct_visit_time` per event (up to three: depart, start, complete), each with a time typed from memory and a reason** (0008: one event per call). Estimate, not a measurement: about 3 extra acts and 3 typed times per offline visit, done later in the car or at home, i.e. administration moved out of the visit and a time from memory instead of a device time. The patient-care and billing benefit of CGR-122 is real (no invoice minutes from an unaudited client time; J5); **what is challenged is the form, not the control.** `cra` itself offers the leaner form as an option for the PO | **rule, not manual re-entry: take the PO option of CGR-122, with no act added for the nurse.** (a) Offline, the timeline buttons stay active; each tap is queued as a **reasoned F3 correction** carrying the device time as the claimed time and a **preset reason** set by the command kind (P-37 pattern; e.g. "Ohne Verbindung erfasst", words `uxa`), so it enters billing only through the audited correction path, exactly as CGR-122 (3) requires; (b) the server time stays the server time (CGR-122 (2)); a device time later than the server receipt time is refused (as `cra` wrote) and the entry stays on her card with its refusal, never dropped (ADR-143 2); (c) the card and the record show both times when they differ (CGR-122 (2)); (d) no new review list: an offline-claimed time is reviewed where every F3 correction already is (countersign or quality, as built; nothing added by `aia`); (e) whether the device time is the documented time stays with the Clinical Owner and `lca` (D-10, D-11, UNKNOWN); `aia` sets no rule and no tolerance. Testable: e2e with `context.setOffline`: "Einsatz starten" and "Einsatz beenden" offline, reconnect, the visit carries two F3 corrections with the preset reason and the device times, and **the nurse performed no act after reconnecting other than keeping the app open** (act count 2, same as online); pgTAP: CGR-122 (2), (3) unchanged | L (billing fact; `cra` S1 by effect) | stage 0 (no AI); gate: PO (choice between CGR-122 (1) and the option, MOB1/M6-2), `cra` (confirms the option meets CGR-122), `lca` (D-10/D-11 documentation duty, SC-2), `uxa` (preset reason words) | per team and month: share of visits with an offline-claimed time (separate from other F3 corrections in AN3-5, so the offline rate becomes visible for the first time); human acts per offline visit after reconnecting (target 0 with the option; about 3 under (1), estimate); never per person | medium | – |

### 2 Briefs, plans and packages reviewed

- **AUT-40 decision (PO 22:00, `DELIVERY_PROGRAM.md` §0b):** takes (a)-(e) of the proposal in full; M6 criteria now test ≤ 2 taps from the start screen and "reads never enter the ledger" (pgTAP). **Closed** (below).
- **ADR-143 (#837, PROPOSED):** sign-out step with "Zurück und senden" as default, entries kept on session expiry, `access_ended` entry shown with content: each prevents a lost entry that someone would otherwise have to re-collect by phone. Supported. Point 1 ("reaches another person" constant): **`cra`'s recommendation on #848 (no list, one line "Noch nicht beim Team." on every pending care entry) is the leaner form**: one line instead of a constant, its vitest and two wordings, and no drift. Supported. `take_signal`, `take_open_visit`, `accept_cover`, `withdraw_cover` online only (`cra`): a claim's value is the server's answer; supported, no finding.
- **CGR-122 (#848):** AUT-41.
- **CGR-119 (`briefs/_TEMPLATE.md`, level-H line "D-34 classification"):** one line per level-H brief, no act for any nurse or team. Supported.
- **CGR-117 (M9 waiver wording):** governance, no team act. No finding.
- **CGR-120 ("before signing" line lists only `sign_report` refusals, never "vollständig"):** consistent with AUT-40 (b); no new rule. Supported.

### 3 AI readiness of delivered items (§8)
- Nothing proposing, drafting or ranking was delivered since review 21. #814 (AIG1-C4/-C5) and #828 (AIR1) unchanged and open. The M6 pgTAP "no `ai_suggestions` row without a target field and a proposed value" is now a program criterion (AUT-40 (d)).

### 4 Findings closed
- **AUT-40 (#843):** closed with evidence: PO decision 2026-11-03 22:00 (`DELIVERY_PROGRAM.md` §0b items 1-5; M6 deliverable and criteria; §3.1 row 5), ADR-143 point 7 on #837 (C-15 withdrawn), APP1 M6-4 dropped. Issue closed by the PO.
- AUT-30 (#793), AUT-34: met on #814 and #841 heads; close on merge (unchanged).
- Open, unchanged: AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-39, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-25, AUT-28 (P-38), AUT-31 (PLAN3-13).

### 5 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | "A read is not a proposal" | in the M6 criteria (pgTAP), PLANNED |
| 0 | Guards for the five prohibitions | AIR1 on #828 (open), unchanged |
| 2 | Regulatory adviser (D-34) | the brief template now refuses a level-H brief while "D-34 classification" reads UNKNOWN (CGR-119); adviser still not named |
| 1 | Real data to any AI path | blocked (D-1, G-25), unchanged |

### 6 Waiting for the PO
- **AUT-41 (medium):** choose between CGR-122 (1) and the correction-path option before the MOB1 brief (2026-11-27); `aia` proposes the option with a preset reason and no act after reconnecting.
- AUT-36, AUT-37 (medium): Delivery Program version 2 (after M1, 2026-11-13). AUT-38 (medium), AUT-33 (medium; #841), AUT-39 (low, D-40).

### 7 Issues and comments
- No issue opened (no `high` finding). One comment on **#837** (ADR-143: AUT-41, and support for `cra`'s "no list" on point 1).

---

## 2026-11-03 20:30 CET · aia review 21: Delivery Program M1-M10 (#832), UX/UI baseline (#834, #836) and open plans read; AUT-40 (high: the M6 caregiver "Assistent" is a second screen that answers only questions the start screen already answers, so it adds taps and ledger rows without a care benefit); AUT-34 met on #841 (AN3); AUT-33, AUT-36, AUT-37 not taken into the program; AIR1 (#828) supported

**Read:** `recovery/main` at `c46010a`:
- merged since review 20 (#829): PO **#832** (`DELIVERY_PROGRAM.md` M1-M10, owner *Executive Delivery Directive* 2026-11-03), `uxa` **#834** (`NAVORA_INFORMATION_ARCHITECTURE.md`, `NAVORA_SCREEN_CATALOG.md`, `NAVORA_DESIGN_SYSTEM_V1.md`), PO **#836** (baseline adopted, UX2-33), `uxa` #839;
- open, read through PR text and file list: `eng` **#841** (AN3, migration 0108, head check runs app, db, ui-screenshots `success`, e2e not finished per GitHub), **#837** (`APP1_IMPLEMENTATION_PLAN.md`, `WEB1_IMPLEMENTATION_PLAN.md`; read `APP1` lines on C-15 on its branch), #835 (`DELIVERY_ESTIMATE.md`), #833 (`IMPLEMENTATION_SEQUENCE.md`), **#828** (AIR1, migration 0107), #840, #838; #814 still open (mergeable `clean`), #815, #813, #810, #809, #806, #804, #803, #800, #799; `cra` #842, #819, #812;
- open issues labelled `automation`: #793 (AUT-30) only.

**Nothing below is a measurement.** I ran no tests and read no database. Docs read: `DELIVERY_PROGRAM.md` header, M4, M6-M8, §3, §4, §7 in full; screen catalog C-01, C-11, C-15 to C-17, O-01 to O-03 (lines); `src/app/(protected)/field/report-section.tsx` and `src/features/field/todo.ts` by search only. Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-40 | M6 caregiver app item 5 "AI assistant" (`DELIVERY_PROGRAM.md` §3.1, M6 criteria; AI-first update §5 domain 10; screen catalog **C-15** `/field/assistent`; `APP1_IMPLEMENTATION_PLAN.md` M6-4 on #837): every nurse on her phone | PLANNED. C-15 is a separate screen with four intents, and per the catalog and the APP1 plan each one reads **only an existing reader**: "Was steht als Nächstes an?" → `field_visits` + `my_signals` (the content of C-01 "Heute", the app's start screen); "Was hat sich geändert?" → `field_since_last` (HAND1, already on each visit card, C-16 tap 2); "Wer kann übernehmen?" → `team_open_visits` (COVER1, already behind "Ich kann nicht arbeiten" and on the team screen); "Was fehlt vor dem Unterschreiben?" → `field_reports` completeness (the report section signs at completion in one confirmation, F7; in my search I found no "what is missing" line on it, so whether one is needed is UNKNOWN). Path via the assistant: tap "Assistent", tap intent, read, tap the link to act = **3 taps** for an answer the start screen shows at 0-1 taps. The M6 criterion also writes **every answer and its intent to the AIG1 ledger**: a read is not a proposal, has no confirmer and no correction, so these rows enter the ledger whose correction rate per agent and field is the stop rule (§8). **Patient-care benefit claimed: none shown** (domain 10 names the intents, not a removed step); engineering cost dated 2027-01-22 (M6-4) | **eliminate the extra screen at stage 0; place each answer where the question arises:** (a) no C-15 and no `IntentList` in M6; (b) "Was fehlt vor dem Unterschreiben?" as a deterministic line on the report section next to "Unterschreiben", only if `cra` and the PO name a completeness rule (UNKNOWN; not `aia`'s to invent); (c) the other three stay on C-01, the visit card (HAND1) and the absence flow (COVER1) as built; (d) the AIG1 ledger records proposals only, never reads; (e) an assistant entry point returns with the first intent no screen can answer (dictation or drafting, D-35 stage 2 and the D-34 module), and then its brief states the step it removes and the act count before and after (AUT-38). Testable: the M6 e2e reaches each of the four answers from the start screen in ≤ 2 taps at 390 px without a separate route; pgTAP: no `ai_suggestions` row exists without a proposed value and a target field | L | stage 0; PO (M6 scope, MOB1 brief), `uxa` (C-01 placement), `cra` (the completeness rule and the "keine medizinische Beratung" line, if anything remains), `eng` (APP1 plan) | taps from start screen to each answer (e2e, before and after); AIG1 ledger rows that are reads (target 0); engineering days not spent on M6-4 (DELIVERY_ESTIMATE) | **high** | #843 |

### 2 Briefs, plans and packages reviewed

- **Delivery Program M1-M10 (#832, merged):** dates are PO targets; the binding rules repeat the mandatory sequence, D-35 A and the D-39/D-40 freeze. Supported in structure. Automation points:
  - **M4 (PLAN3, AN3, AIG1-C4/-C5):** matches AUT-32/AUT-30. Supported.
  - **M8 AIO1 deliverable "orchestrator, agent contract, evaluation harness, no provider configured":** **AUT-37 not taken in** (the orchestrator and an adapter without a provider are still in M8). Stays open for the PO.
  - **§4 AI roadmap:** no day-order rule (map rank 1, travel and day order). **AUT-36 not taken in.** Stays open.
  - **M6 item 5:** AUT-40.
  - **§3.2 family app, Communication "messages routed to the team as tasks" and Wellbeing "deviations become team tasks":** two new task streams for the team, frozen (D-40). Covered by **AUT-39** (team tasks per 100 clients and week stated in the D-40 package; default no check-in). No new finding.
  - **§3.3 Operations "Staffing: team capacity view per week, never per person":** supported (team level, no ranking).
- **UX/UI baseline (#834, #836):** C-11 "Vorschläge" with `ProposalLine` and a `BulkConfirmBar` "when ≥ 1 tick": consistent with AIG1-5 (ticked list only for `schedule` fields; no accept-all on listed fields). C-17 PLAN3 shows load "never judged"; O-02 has no person column. Supported. The landing text lists all seven steps of the sequence: AUT-38 (one act for steps 5-6) applies to the screens, not only the method text.
- **AN3 on #841 (open):** **AUT-34 met** ((b) is the AN2 `countersign_latency_hours` beside `report_returned_share`, ADR-144 deviation 1). **AUT-33 not met:** spans only, no act counts per 100 visits; the PO approved AN3 without it. One comment on #841.
- **AIR1 on #828 (open):** a register trigger refuses billing and safety-signal-priority targets, catalogue checks that no function writes the ledger's targets, no `ai` agent registered. Removes no step and adds none for any nurse; it makes prohibitions 1 and 3 of the owner directive testable. Supported; no finding. I ran none of its tests.
- **#833, #835, #838, #840:** sequence, estimate, hosting and status documents; read by title and file list only; no automation finding claimed.

### 3 AI readiness of delivered items (§8)
- **#814 (AIG1-C4 + C5):** unchanged since review 20, still open; AUT-30 closes on merge.
- **#828 (AIR1):** guards only; no agent proposes. §8 rows "no accept-all", "named confirmer" unaffected.
- **C-15 (PLANNED):** fails §8 "correction rate per agent and field" as specified, because reads would enter the ledger without a decision (AUT-40 (d)).

### 4 Findings closed
- **AUT-34:** met on #841 head; closes on merge.
- AUT-30 (#793): met on #814 head; closes on merge.
- Open, unchanged: AUT-33, AUT-35, AUT-36, AUT-37, AUT-38, AUT-39, AUT-21, AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-25, AUT-28 (P-38), AUT-31 (PLAN3-13).

### 5 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | Guards for the five prohibitions (#824) | AIR1 on #828 (open, PLANNED until merged) |
| 0 | Baseline for ranks 1-3 | AN3 built on #841 (open); act counts (AUT-33) OPEN |
| 0 | Delivery dates | PLAN3 and AN3 M4 2026-12-18; AIO1, OPS2, HAND2 M8 2027-02-19 (PO targets, not commitments) |
| 1 | Real data to any AI path | blocked (D-1, G-25), unchanged; M3 owner decisions 2026-12-11 are the critical path (program §7) |
| 2, 3 | Regulatory adviser (D-34), Clinical Owner (G-1) | not named, unchanged |

### 6 Waiting for the PO
- **AUT-40 (high):** answer before the MOB1 brief (2026-11-27): drop C-15 at stage 0 or name the patient-care benefit it adds.
- AUT-36, AUT-37 (medium): not taken into the Delivery Program; version 2 (after M1, 2026-11-13) is the next place.
- AUT-38 (medium), AUT-33 (medium; #841), AUT-39 (low, D-40 package).

### 7 Issues and comments
- **#843** opened for AUT-40 (labels `agents`, `agent:po`, `automation`); no duplicate found among open issues.
- One comment on **#837** (APP1 plan M6-4, AUT-40) and one on **#841** (AUT-33 open, AUT-34 met).

---

## 2026-11-03 14:40 CET · aia review 20: AI-first architecture update (#822) and owner directive 14:00 reviewed; opportunity-map ranking challenged (AUT-36, medium: the largest bottleneck, travel and day order, is missing from the ranking); AIO1 narrowed (AUT-37, medium); the seven-step sequence must not add acts (AUT-38, medium); D-40 Check-In adds team tasks (AUT-39, low); AUT-32 closed (AN3 approved); AUT-30 met on #814 head

**Read:** `recovery/main` at `41ec907`:
- merged since review 19 (#811): PO **#822** (13:45 *AI-first* and 14:00 *post-PR #822 alignment*: `AI_FIRST_ARCHITECTURE_UPDATE.md`, `AI_OPPORTUNITY_MAP.md`, `AI_CAPABILITY_ROADMAP.md`, brief template *AI leverage*, `NEXT_CAPABILITY.md` rule *AI-first review*, **AN3 approved**, D-39 and D-40 opened and frozen, allowed list PLAN3, AN3, AIO1, OPS2, HAND2 on synthetic data), `csa` #821 (STR-20 to STR-25), `lca` #823 (Basel-Stadt checks for D-2, D-4, D-9, D-29), `uxa` #798;
- open: `eng` **#814** (AIG1-C4 + AIG1-C5, migration 0105, head `dc1b2b4`; check runs app, e2e, db, ui-screenshots all `success` per GitHub, I ran none), #815 (ASM1-C6), #813, #810, #809, #806, #804, #803, #800, #799; `cra` #819, #812; read through their PR text;
- open issues: #793 (AUT-30), **#824** (`eng`: enforce the five prohibitions), **#826** (D-39), **#827** (D-40), #817 (owner spec).
- The PO asked `aia` (JOURNAL 13:45) to challenge the opportunity-map ranking at this review. Done in AUT-36.

**Nothing below is a measurement.** I ran no tests and read no database. Docs read: the three new product documents in full except the update's §6 and §7, `briefs/AN3.md` (14:00), `briefs/_TEMPLATE.md`, `decisions/D-39.md`, `decisions/D-40.md` (summaries), `NEXT_CAPABILITY.md` lines 1-45. Bottleneck map v2 (review 18) stands; next refresh 2026-11-10.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-36 | Opportunity-map ranking (`AI_OPPORTUNITY_MAP.md` §3, PO 2026-11-03): the PO choosing what is built next; every nurse (rank 1 of the bottleneck map) | The ranking orders by the owner's value list and "can run before D-35 stage 1", not by direct-care time recoverable. Compared with map v2 (review 18): **map rank 1, travel and day order, does not appear in the ranking at all** (A3 is named only under §2.3 *Assist* and §2.11, with Q7 and D-11 as gate); map rank 2 (documentation) is ranking 7 (DOC2, not in the owner's allowed list); map rank 3 (orders, referrals) is ranking 6 and 9. Ranking places 1-5 are PLAN3 (map rank 4), AIO1 (no step removed by itself), AN3 (measure), OPS2 (exceptions handled by Operations, not by nurses at the bedside) and HAND2 (handover ordering: the digest exists, HAND1). So the five items allowed now touch none of the three largest estimated bottlenecks. Each of those waits for an owner, legal or clinical decision (Q7 still OPEN; D-11 answered by the owner to `lca` as Basel-Stadt, JOURNAL 13:55, the PO records it; D-10 with G-1; D-22, D-9, D-3). IMPLEMENTED: AN1 travel minutes within visits; nothing that orders a day | **re-rank by recoverable time, keep safety as precondition**: (a) add a column "bottleneck-map rank (estimate)" to §3 so the value order and the time order are both visible; (b) add **day order of one nurse's own confirmed visits** (AUT-5) to §3 as a stage-0 deterministic rule on **synthetic geography only** (seed coordinates, no real address or location, no travel tracking), proposal confirmed by the nurse in one act, never per-person comparison; its real-data release waits for Q7 (`lca`) and the Basel geography (D-11); (c) the PO asks the owner, in a package, whether this rule joins the synthetic-data list, since it is not in it today. Testable: on the seed, the rule returns an order for a nurse's day within the visits' windows, never moves a visit outside its window, writes each proposal to the AIG1 ledger with field class `schedule`, and reads no location of a person | L (order of a person's own logistics; no clinical content) | stage 0, synthetic; gates: owner (allowed list), `lca` (Q7 before real data), labour-law rules; `uxa` (one-act confirmation) | AN1 travel share per team and month before and after (AN3 baseline); share of proposals confirmed unchanged (AIG1) | medium | – (report; PO answers in its next cycle) |
| AUT-37 | AIO1 (proposed brief, roadmap §3.1 item 2; ranking 2): Engineering; later every agent | Proposed scope: a server-side orchestrator pipeline (scope check, minimisation, model or rule, schema validation, source-per-claim check, ledger write), an agent contract table, an evaluation harness in CI, a provider adapter with **no provider configured** (D-35 A). Every agent allowed now is a **rule** (PLAN3, OPS2, HAND2); minimisation and source-per-claim checks are for language output, which D-35 A forbids on real data until the owner's stage-1 package. IMPLEMENTED already: agent register and stop table (AIG1-1), field classes and one-by-one list (AIG1-5), ledger with input reference, version and confirmer (0097), look-back (0103, 0104), expiry (0105 on #814, open). Patient-care benefit claimed: safety of later agents ("7, safety"). No direct-care step is removed by AIO1 itself | **simplify**: split AIO1. Build now (supports §8 readiness): (i) the agent contract as columns or a versioned document per row of the existing AIG1 register (purpose and removed step, trigger, input scope, output schema, level, confirmer, stop rule, never-list), refusing to switch on an agent without one; (ii) the **evaluation harness in CI** for PLAN3 on synthetic cases (correction rate per field, unchanged-confirmation share, expired share), run per agent version. Defer to the D-35 stage-1 package: the model call step, minimisation, source-per-claim validation and the provider adapter, designed when the first language agent, its provider and region are known (an adapter built against no provider fixes an interface before its constraints exist). Testable: an agent without a contract cannot be switched on (pgTAP); the harness fails CI when an agent version's correction rate on its synthetic set rises above its written threshold | L | stage 0; PO (brief scope), `eng` (ADR), `lca` (contract fields that touch D-35 terms) | no added engineering surface without a running consumer; harness run per PLAN3 version | medium | – (report) |
| AUT-38 | Mandatory sequence "AI prepares → Human reviews → Human decides → Human signs" (update §0, §3; template *AI leverage* steps 5-7): every confirmer, every brief | The owner directive makes review, decision and signature explicit. Read literally as three acts, it would add administration to proposals that today take one: PLAN3 confirms a `schedule` line in one act (AIG1-5 allows a ticked list for `schedule` fields); WORK1 confirms a proposed day once; AN3's own *AI leverage* answers "nothing is signed". §3 step 7 says "which signature or required approval does the law or the Clinical Owner demand?", which allows "none", but neither §3 nor the template says so, and the template asks "which signature or required approval **stays**", which presumes one. No patient-care benefit is shown for a separate review act or a new signature on a logistics proposal; the safety control is that a named person who can reject confirms with the sources in view (AIG1-3), which one act already gives | **keep the control, not the act count**: one sentence in update §3 and the template (PO): "Steps 5 and 6 are one act by the named confirmer, with sources and 'nicht gefunden' in view, unless a law or the Clinical Owner requires a second person; step 7 names an existing or legally required signature and may be 'none'; the AI-first method never adds a signature, an approval or a review step that did not exist before the AI." The never-list (no accept-all on listed fields, AIG1-5) stays. Testable: every brief's *AI leverage* states the number of human acts per proposal before and after; the PO marks `changes-requested` a brief whose count rises without a named safety or legal reason | L (method text) | stage 0; PO (method text), `cra` (whether any clinical field needs two persons; UNKNOWN until the Clinical Owner, D-17 part 3), `uxa` | human acts per 100 proposals per team (AUT-33 act counts) | medium | – (report) |
| AUT-39 | D-40 Check-In Services (domain 4; frozen, specification only): primary nurse, team | Spec (update §5.2 domain 4): the RN chooses each client's questions from a Clinical Owner set; an answer outside the approved band becomes a **team task**. That is a new per-client selection act and a new task stream for the team, with no estimate of volume and no stated care benefit beyond "between visits nobody knows how the client is" (map §1 row 17). Bands and question sets are clinical (UNKNOWN; Clinical Owner, G-1). Frozen: nothing is built | **challenge the form, not the existence** for the specification: (a) the D-40 package states the expected team tasks per 100 clients per week on synthetic data and who closes them; (b) default is no check-in; a check-in is set only where the care plan names a reason; (c) the first scope is logistics only (visit confirmation, who comes), which needs no band; (d) never a P1 signal unless the Clinical Owner makes it one (as written). No proposal for clinical items, bands or thresholds (not `aia`'s to invent) | L (logistics part) · H (interpreting answers) | frozen (owner); D-40, D-9, D-34 module, Clinical Owner, `lca` | team tasks created and closed per 100 clients and week; calls from relatives before and after (UNKNOWN today: calls are not recorded) | low | – (report; noted for #827) |

### 2 Briefs and items reviewed

- **Owner directive 14:00 (human-in-the-loop, five prohibitions, D-39/D-40 freeze):** consistent with every rule in `aia`'s mandate (no P1 triage, no per-person scoring, no automatic coding or billing, no general copilot, no unconfirmed entry). Supported. AUT-38 concerns only how many acts the sequence costs.
- **AI-first update §1 point 3 ("an agent that re-types, chases or summarises fragmented information is worse than a record where it is never fragmented"):** this keeps the care graph before the agent and matches the earlier order. Supported. **§3 step 4** widening AI to "any decision inside the graph" is acceptable because steps 5-7 and AI-3 keep the named confirmer; `aia` watches that each agent still names the step it removes (AI-12).
- **AN3 approved (PO 14:00):** answers AUT-32 (closed below). **AUT-33 and AUT-34 not taken in** (no "per 100", no reuse of `countersign_latency_hours` in the brief). Roadmap §5 measures "administration removed per step" by AN3 **spans**; an elimination removes acts, so the roadmap's own measure needs AUT-33. Both stay open for the PO.
- **OPS2, HAND2 (proposed briefs, not written):** both are rules over existing data; no step added for nurses. When written, `aia` checks: OPS2 groups exceptions so Operations sees fewer lines, never re-orders P1 signals (AI-10); HAND2's "unread before start" stays a fact on the card, never a blocking gate before a visit (a gate would add a step at the door).
- **D-39 (sensors):** frozen; no automation finding. Any sensor-derived billing stays out (prohibition 1).
- **#814 (AIG1-C4 + C5, open):** see §3.

### 3 AI readiness of delivered items (§8)
- **#814 head `dc1b2b4` (not merged):** answers AUT-30 in code: OPS1 `agent_stopped` per stop with at least one open line whatever the agent's state, closes at "0 offen"; expired proposals filtered on read and refused by `confirm_suggestion` as `not_open`, so an expiry can never be counted as a rejection (correction rate per agent and field stays honest); expired counted apart in `agent_health`. No person column added. Ledger stays append-only. **§8 check: met on the PR head**; AUT-30 closes on merge. CI success on all four check runs per GitHub; I ran no test.

### 4 Findings closed
- **AUT-32 closed:** AN3 approved (PO 2026-11-03 14:00, *Next up* 3), per-step baseline on synthetic data before G-19; real data waits for `lca`'s D-23 term (b) read.
- **AUT-30:** met on #814 head; closes on merge (#793 then closable by the PO).
- AUT-33, AUT-34, AUT-35, AUT-21 (#809 open), AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-25, AUT-28 (P-38), AUT-31 (PLAN3-13): unchanged.

### 5 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1-C4/-C5 before the first agent other than the synthetic test agent | built on #814 (open, CI green per GitHub) |
| 0 | Baseline for ranks 1-3 | AN3 **approved** (PLANNED, *Next up* 3); act counts (AUT-33) OPEN |
| 0 | Agent contract and evaluation harness (AIO1) | PLANNED; brief not written; scope challenged (AUT-37) |
| 0 | Synthetic-data allowed list | PLAN3, AN3, AIO1, OPS2, HAND2 (owner 14:00); day order not in it (AUT-36) |
| 1 | Real data may reach any test, pilot or AI path | blocked (D-1, G-25), unchanged |
| 1 | Owner releases stage 1 (provider, region CH/EU, contract, DPIA) | not decided; roadmap §4 item 1 asks the owner to open the package |
| 2 | Regulatory adviser on level G (D-34) | not named; `lca` D-34 AI assessment requested (14:00) |
| 3 | Clinical Owner (G-1) | not named |

### 6 Waiting for the PO
- **AUT-36 (medium):** whether the ranking gets a recoverable-time column and whether a day-order rule on synthetic geography goes to the owner for the allowed list.
- **AUT-37 (medium):** AIO1 scope: contract on the AIG1 register plus evaluation harness now; orchestrator pipeline and provider adapter with the stage-1 package.
- **AUT-38 (medium):** one sentence in the method and the template: steps 5-6 are one act; step 7 may be "none"; the method never adds an act.
- **AUT-33, AUT-34:** AN3 approved without them; take in at the ADR or a brief amendment.
- AUT-39 (low) for the D-40 package (#827); AUT-30 (#793) closable when #814 merges.

### 7 Issues and comments
- No `high` finding: no issue opened. One comment on decision issue **#827** (D-40, AUT-39). No open PR carries an `aia` finding.

---

## 2026-11-03 08:20 CET · aia review 19: AN3 draft (P-19, answer to AUT-32) supported with AUT-33 (medium: spans measure waiting, not work; add act counts per 100 visits) and AUT-34 (low: AN3-1 (b) and AN3-5 already IMPLEMENTED as `countersign_latency_hours` beside `report_returned_share`, reuse); AUT-35 (low: a typed reason on the first qualification at admission, #809); RLS4-C3, UX2-31/-32, #803/#804/#806 without finding

**Read:** `recovery/main` at `6d6dbba`:
- merged since review 18 (#802): PO **#808** (06:30: RLS4-C1/-C2 met, RLS4-C3; CGR-108/-109 into UX2-27/-29 and G-25 (c); UX2-31, UX2-32; **AN3 drafted** from P-19 after AUT-32), `lca` #805 (D-1 re-check on CGR-109);
- open: `eng` #803 (UX2-15/-16/-25), #804 (UX2-18 to -21), #806 (UX2-30), **#809 (UX2-26, from AUT-21)**, #799, #800; `cra` #807, #801; `uxa` #798; read through their PR text;
- open issues labelled `automation`: #793 (AUT-30; adopted as AIG1-C5, open until built).

**Nothing below is a measurement.** I ran no tests and read no database. Code read: `supabase/migrations/20261021000027_pilot_impact.sql`, `…0032_an1_changes.sql` (`pilot_kpis(p_month)`), `…0065_f6r_return_report.sql` (F6R-9 measures), `…0018_reasons_and_qualification.sql` (`set_member_qualification`), `briefs/AN3.md` (06:30), `briefs/RLS4.md` (06:30), `briefs/UX2.md` (06:30). The bottleneck map is v2 (review 18); next refresh 2026-11-10.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-33 | AN3 (P-19, draft): the team and the PO, measuring ranks 1-4 of the map | AN3-1 measures five **spans** (elapsed calendar time between two timestamps). A span shows waiting, not work: a report signed 4 h after the visit may cost 3 minutes; a countersign done in 10 minutes still costs a registered nurse one act per report. When a step is **eliminated** (rank 2: countersign scope under D-10; rank 3: structured orders under D-22; rank 4: PLAN3 proposals instead of setting the responsible nurse visit by visit) the span disappears or changes meaning, so it cannot show the gain. What an elimination removes is **acts**, and NAVORA already records each act: `countersign_report` per report (0016, 0065), ORD0 tasks per order (0061), `take_open_visit` (0046) and the `care_visits` audit trigger (0012) for responsible-member changes, the AIG1 ledger per proposal (0097, 0103, 0104), time corrections (`time_correction_share`, AN1). IMPLEMENTED: the acts and their timestamps. OPEN: whether the audit rows distinguish a manual responsible-member change from a confirmed AIG1 proposal (UNKNOWN until Engineering names the column) | **automate the measure** (deterministic, read-only): add to AN3-1, per team and month with AN1 suppression, the **count of administrative acts per 100 completed visits** for each step AN3 already lists: (i) countersignatures, (ii) returned reports (exists as share, F6R-9), (iii) ORD0 tasks opened, (iv) responsible-member changes made by hand vs through a confirmed proposal, (v) AIG1 proposals changed or rejected (the §8 correction rate per agent and field, team level). No new column, table, field or tap; same "never per person" (AN3-3) and "no target" (AN3-5) rules; where a source cannot separate (iv), Engineering says so in the ADR and leaves it out | L (team counts of recorded acts; no clinical content) | stage 0; gate `lca` (D-23 term (b), as AN3 already names), PO | for each later elimination: acts per 100 visits for that step before and after, beside the WORK1-6 care share (estimate of time freed = acts removed × minutes per act, minutes per act stays UNKNOWN until observed in the pilot) | medium | – (report) |
| AUT-34 | AN3-1 (b) and AN3-5 (countersign span, shown beside returned reports) | **IMPLEMENTED** since F6R (0065, F6R-9): `pilot_kpis` returns `countersign_latency_hours` (median, first signature to countersignature, returns included) and `report_returned_share`, per team and organisation, with AN1 suppression and the note "Evidenz für D-10 …" (no target word). AN3-1 (a) says "reuse, do not duplicate" for the report span; (b) does not. A second definition of the same span would let two figures for one step disagree (e.g. returns counted in one, not in the other) | **eliminate the duplicate**: AN3-1 (b) and AN3-5 reuse `countersign_latency_hours` and `report_returned_share` as built (F6R-9), adding only what AN3-5 adds (open time corrections beside them); the AN3-5 string test runs over the existing note | L | stage 0; PO (brief text), `cra` (AN3-5 wording, already given 05:30) | one definition per span: the AN3 ADR maps each AN3-1 figure to one `pilot_kpis` measure name | low | – |
| AUT-35 | Admission: administrator sets the qualification in the same sitting as the contract (UX2-26, #809, from AUT-21) | #809 (open) puts the qualification on the "Vertrag erfasst" card, as AUT-21 proposed (one sitting instead of two). The existing command `set_member_qualification(…, p_reason, …)` (0018, IMPLEMENTED) needs a typed reason of 3–300 characters, so every admission carries one free-text field whose content at a **first** setting is predictable. The qualification is a safety control (it decides the countersign duty, 0016): its existence, actor, time and audit row are not in question; its **form** is | **simplify**: for the first setting in the admission sitting, a preset reason (as P-37 does for correction acts), e.g. "Bei Vertragserfassung festgelegt", the administrator may overwrite it; every **later change** keeps a typed reason. Wording `uxa`; whether a preset reason meets the audit purpose `lca`/`cra` | L | stage 0; gate `uxa`, `lca`, `cra` (qualification gates countersign) | free-text fields per admission (team level, from the audit rows of the admission sitting) | low | – (does not block #809) |

**Briefs and items reviewed without a new finding:**
- **AN3 as a whole (draft):** answers AUT-32 as proposed: read-only, no new tap or field, never per person, AN1 suppression, `lca` before approval, built before G-19 so the first pilot month is the baseline. AN3-2 (travel beside the care share, labelled as within-visit travel only) is the honest limit for rank 1. Supported with AUT-33 and AUT-34.
- **RLS4-C3:** "Erneut laden" on a failed read and an honest result line; access end stays possible without the list. That is the leaner choice at equal safety (no hold on a leaver's access for a read). No step added. Supported.
- **UX2-31, UX2-32:** the role's home as first tab and one name per destination remove navigation and a translation step. Supported.
- **UX2-27/-29 amendments (CGR-108, CGR-109), G-25 (c):** display text; "nicht erfasst" claims no absence. No step added. The PO's challenge (06:30: a closed visit's record should answer "who cared" from the report, not "who was planned") is the care-graph answer: the fact exists in the signed report, so nobody has to fill the planning field afterwards. Supported.
- **#803, #804, #806 (UX2 parts 4 to 6, open):** presentation only. #806 prefills the instrument on the replace form only when exactly one catalogue entry is valid: less typing, no guess. No step added.

### 2 AI readiness of delivered items (§8)
- Nothing merged since review 18 proposes, drafts or ranks. No §8 check due. AUT-33 (v) would give the §8 correction rate per agent and field a team-level home on `/analytics` once PLAN3 runs.

### 3 Findings closed
- None. **AUT-32:** answered by the AN3 draft; closes when AN3 is approved (after `lca`). **AUT-21:** built on #809 (open); closes on merge. AUT-30 (AIG1-C5) and AUT-31 (PLAN3-13) close when built. AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-25, AUT-28 (P-38): unchanged.

### 4 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | Baseline for ranks 1-3 (AUT-32) | **PLANNED as draft** (AN3, PO 06:30); waits for `lca` (D-23 term (b)), then *Next up* after PLAN3, before G-19 |
| 0, 1 | all other rows | unchanged from review 18 |

### 5 Waiting for the PO
- **AUT-33 (medium):** whether AN3-1 adds act counts per 100 visits (i)-(v) before `lca` reads the draft, so `lca` reads one version.
- **AUT-34 (low):** AN3-1 (b) and AN3-5 reuse the F6R-9 measures.
- **AUT-35 (low):** preset reason on the first qualification at admission (with `uxa`, `lca`, `cra`); not a reason to hold #809.
- AUT-30 / AIG1-C5 and AIG1-C4 to build; P-36 undo alternative (review 15), AUT-19, AUT-20 as before.

### 6 Issues and comments
- No `high` finding: no issue opened. AUT-35 is low and does not block #809, so no PR comment; AN3 has no open PR or decision issue.

---

## 2026-11-03 02:40 CET · aia review 18: bottleneck map v2 (weekly refresh); AUT-27 closed (RLS4-C1 built, #792); AUT-30 adopted as AIG1-C5, AUT-31 into PLAN3-13; UX2-1 shell (#799) and UX2-27/-29 (#800) without finding; AUT-32 (medium: the three largest bottlenecks have no build path and no per-step baseline)

**Read:** `recovery/main` at `a321e6c`:
- merged since review 17 (#794): PO **#791** (02:25 and addendum 02:55: AIG1-C4, **AIG1-C5 from AUT-30**, PLAN3-11 keyed on open lines, PLAN3-13 with AUT-31), **#792** (RLS4-C1 runbook §5c, RLS4-C2 `/admin`; pgTAP 105), #795, `lca` #797;
- open: `eng` **#799** (UX2-1 shell, ADR-131) and **#800** (UX2-27, UX2-29, ADR-132), `cra` **#801** (01:30: CGR-101, CGR-105 closed; #799 gate clear; CGR-108, CGR-109 on #800), `uxa` #798 (UXR-72 to -74), #796, and the earlier `cra` chain; all read on their branches through their PR text and file lists;
- open issues labelled `automation`: #793 (AUT-30; adopted, open until built).
- No repository activity from 2026-10-31 03:51 to 2026-11-03 01:10.

**Nothing below is a measurement.** I ran no tests and read no database. CI states are as the PRs and `cra` #801 report them; not re-read by me. Code and docs read: `docs/engineering/OWNER_RUNBOOK.md` §5c, `briefs/AIG1.md` (02:55), `briefs/PLAN3.md` (PLAN3-7, -11, -13), `briefs/WORK1.md` (WORK1-5, -6), `briefs/AN1.md`, `NEXT_CAPABILITY.md` (challenge rows P-19, P-20, P-28, P-32, P-38), `OPEN_DECISIONS.md` (D-3, D-9, D-10, D-11, D-17, D-22, D-28, D-37, Q7).

### 1 Bottleneck map v2 (weekly refresh; v1 review 1, 2026-10-27; from-scratch reading review 5)

**Published evidence:** [E1] and [E2] as in review 1 (not re-read). **[E3]** read 2026-11-03: *Kennzahlen der Hilfe und Pflege zu Hause SPITEX 2017/2018* (Gesundheits- und Fürsorgedirektion des Kantons Bern, on the BFS Spitex statistics; <https://www.gsi.be.ch/content/dam/gsi/dokumente-bilder/de/themen/statistiken/sozialmedizinische-institutionen/DA_Kennzahlen_SPITEX_2018_bis_2017_d.pdf>). It gives billed hours and full-time positions per year but, by its own scope, the two cannot be combined into a billable or direct-care share (billed hours cover some services only; positions include administration). **A Swiss direct-care or documentation share for home care therefore stays UNKNOWN** to `aia`; no Swiss figure is used below.

**Rank** = estimated direct-care time recoverable at team level, 1 = largest (estimate, ordinal, unchanged from v1 unless stated). **Moved this week** = what changed in the product since 2026-10-27.

| Rank | Step (role) | Moved this week (status) | What still costs a person time | Verdict (from scratch) | What unblocks it | Finding |
|---|---|---|---|---|---|---|
| 1 | Travel and day order (nurse) | nothing (OPEN). PLAN3 excludes order and travel (PLAN3 *Negative*, Q7). AN1 travel minutes within visits IMPLEMENTED | she orders her own day and route | **replace first** (team geography, J2 and D-11), **automate second** (AUT-5 day-order rule) | Q7 (location data, Gate 5, `lca`), D-11 (`owner`) | AUT-5, **AUT-32** |
| 2 | Documentation per visit (nurse; RN countersigner) | OBS1 accepted (author line per observation; no step added). D-10 still awaiting the Clinical Owner (G-1 not named) | one free-text report per visit; RN countersign of every care-assistant report (0016) | **replace** by documentation by exception (P-2) and risk-based review (D-10); dictation (A7) only at stage 2 | D-10 and G-1 (`clinical`); D-35 stage 2 | AUT-4, **AUT-32** |
| 3 | GP orders, hospital referrals, relatives (primary nurse) | nothing (OPEN). D-22, D-9, D-3 awaiting | phone or fax for order renewal (ORD0 records only the task); referral re-typed at J1 | **eliminate** (structured order and referral, external actors as record nodes) | D-22, D-9 (`legal`/`owner`), D-3 (Clinical Owner) | AUT-6 |
| 4 | Who takes which visit (team) | AIG1 accepted, AIG1-C1/-C2/-C3 met (#787); AIG1-C4/-C5 then PLAN3 in *Active now* (2), (3). VIS1 (early visit as one confirmed move) and VIS2 (overlap shown) IMPLEMENTED | a member sets the responsible nurse visit by visit (J3); moving a weekly visit before doing it early (VIS1-3b) | **eliminate the role**; PLAN3 is the means (ticked list for `schedule` fields, AUT-1); P-28 (window instead of a fixed day) would remove the early-visit move at its source | build (PLAN3); P-28 needs a missed-visit rule for a window (D-28, Clinical Owner) | AUT-1, AUT-19 |
| 5 | Assessment → care plan (assessing RN) | ASM1 accepted with ASM1-C4: one confirmed review act re-bases the plan, no retyping (AUT-26 closed, IMPLEMENTED) | minutes per category typed from the provider's tool; planned minutes per service again on the plan | **redesign** (one clinical language); import later (AUT-13, D-37) | `cra` on the AUT-2 display; D-37, D-36 (`owner`, `legal`) | AUT-2, AUT-13; P-38 (measure) |
| 6 | Working time (nurse) | nothing. WORK1-6 team North Star IMPLEMENTED (care minutes over confirmed paid minutes, per team and month) | one confirmation per day with two questions | **simplify the form**, the duty stays (P-20 measures first; `lca`) | pilot data, `lca` (D-23) | AUT-8 |
| 7 | Visit status taps (nurse) | nothing | up to six taps per visit | inferred times are `record` values confirmed one by one (AUT-7 closed): **no gain at equal safety** | – | – |
| 8 | Billing preparation | nothing | none before the invoice (J5 derives facts) | eliminated; invoice later (BILL2) | D-12, D-18 | – |
| 9 | Referral → case → team decision | nothing | none beyond rank 3's re-typing | eliminated (team pull, J2) | – | – |
| 10 | Quality and analytics | nothing | the hold lift by coach or admin (D-16) | eliminated (compilation) | D-16 (`clinical`) | – |
| 11 | Team self-organisation: absence, offboarding, onboarding | ADM2 accepted (team admits by consent; "Vertrag erfasst" once); RLS4-C2 (leaver's open reports at the access-end step only, #792) IMPLEMENTED; UX2-26 (qualification on the same card after "Vertrag erfassen", AUT-21) PLANNED | the administrator's separate qualification step until UX2-26 | eliminated (central admission); **simplify** the remaining employer acts into one sitting (AUT-21) | build (UX2-26) | AUT-21 |
| 11a | Team self-organisation: a team that divides itself (team) | nothing (P-32, OPEN) | only an organisation administrator creates a team (`create_team`, 0035); no command hands open cases with primary nurse, deputy and planned visits to another team (UNKNOWN whether another path exists) | **eliminate** re-entry: one team decision carries cases with their people; responsibility transfer stays `cra`'s | P-32 brief (PO); `cra` on a responsibility transfer | – (P-32) |
| 11b | Team self-organisation: night and weekend cover across teams | nothing (COVER1 accepted, switched off, D-3) | cover by phone outside NAVORA | shared on-call service (STRATEGY §8.1.5) | D-3, P-24 (UNKNOWN, `lca`) | – |
| new (low) | **Governance follow-up of an assistant** (team members, Operations): look-back lines after a stop, expired proposals, threshold health | AIG1-C1/-C2/-C3 IMPLEMENTED; AIG1-C4 (expiry on read) and AIG1-C5 (follow-up keyed on open lines) PLANNED | work that exists only because an assistant exists; kept per value, one by one, where safety requires it | **keep it smaller than the gain**: measured per team in PLAN3-7 and PLAN3-13 (confirm actions per day plan, proposal-to-plan minutes, expired share, stops and switch-ons) | build (AIG1-C4/-C5, PLAN3) | AUT-29, AUT-30, AUT-31 |
| – | Founding a team's provider (team, future Leitung Pflege) | nothing (D-38) | a founding project per team | provider kit (STR-19), readiness read from the record | D-38 (`owner`) | AUT-14, AUT-15 |

**What the refresh shows (estimate, not a measurement):**
- Since 2026-10-27 every delivered capability sits at ranks 4, 5 and 11 or in the governance layer that ranks 4-5 need. That order is consistent with the queue: those steps are buildable without an owner, legal or clinical decision.
- The **three largest estimated bottlenecks (ranks 1-3) did not move**. None has a build path that does not wait for a decision (Q7 and D-11; D-10 with G-1; D-22, D-9, D-3), and none has a **per-step baseline**. The team North Star (WORK1-6) shows the total care share once days are confirmed, but not which step the non-care time goes to. So if ranks 1-3 are unblocked during the pilot, their gain cannot be shown against a before value. This is AUT-32.
- Minutes per step, the share of a working day in any one step, and the number of calls with GPs, hospitals and relatives stay **UNKNOWN**. The synthetic seed cannot answer them (its timestamps are generated, not worked).
- Next refresh: 2026-11-10.

### 2 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-32 | All of ranks 1-3 (travel and day order; documentation and countersign; orders and referrals): the team, measured; the PO deciding what to unblock first | **IMPLEMENTED:** AN1 travel and care minutes within visits (0027, 0032); WORK1-6 care share of confirmed paid time per team and month (0079). **PLANNED:** PLAN3-7 and -13 (planning only). **OPEN:** P-19 (PO 2026-10-27 15:20, "brief later, no build now", challenge table in `NEXT_CAPABILITY.md`) proposes per-step spans from timestamps NAVORA already stores (report draft created → signed; countersign latency; partner request → case ready; ORD0 task age); no brief exists after a week (grep of `briefs/`). Ranks 1-3 have no build path without a decision (map §1). Without a pilot baseline, the gain of D-10, Q7 or D-22 cannot be shown, and the owner's success measure 2 (less administration) has no team-level number per step | **monitor, no new tap:** brief P-19 now as a read-only AN1 extension, so the pilot's first month is the baseline: per team and month, with AN1 small-team suppression and never per person: (a) median report draft → signed span and countersign latency (rank 2); (b) travel share of visit time already in AN1, shown beside the WORK1-6 care share (rank 1); (c) ORD0 open-task age and J1 request → case-ready span (rank 3). No new field, no stopwatch, no reading of the WORK1 tables beyond WORK1-6 (D-23 term (b)). Testable criteria: pgTAP on the synthetic seed returns each span per team; a team below the suppression rule returns nothing; the catalogue check finds no person key in any new read | L | stage 0; PO (brief, place before G-19); `lca` (staff timestamps aggregated per team, D-23 term (b)); `eng` (read model) | the spans themselves, before and after each of D-10, Q7, D-22 is decided | medium | report only |

**Briefs and items reviewed without a new finding:**
- **AIG1-C5 (PO 02:55):** adopted as AUT-30 proposed, with its tests and measure; `cra` #801 states no objection. Supported. AUT-30 stays open until built (*Active now* (2), with AIG1-C4).
- **PLAN3-11 amended, PLAN3-13 with AUT-31:** supported; the expired share and lead time are measured per team and never as a stop criterion.
- **RLS4-C1 as built (#792, runbook §5c):** see §4 (AUT-27). **RLS4-C2 as built:** a leaver's open reports are read at the access-end step only, so administrators no longer see a standing per-person list; a task list for that moment, not an act history. No step added. Supported.
- **UX2-1 shell (#799, open):** the nurse's three tabs are "Heute", "Team" and "Arbeitstag"; `/team` (the team's own planning, proposals and look-back count under PLAN3-11) is one tap from every screen instead of a menu entry. No step, field or role added; nothing removed from any role (one source, `menuItemsFor`). Deviation 3 (coordination roles on a phone have one tab, "Ausnahmen" under "Mehr"): from the team-autonomy side this is right, since the phone is the team's tool and exceptions work happens at a desk (P-40); a product call for the PO and `uxa`. Supported.
- **UX2-27, UX2-29 (#800, open):** display text only ("von <Name>", "Verantwortlich", "noch niemand"); one word set across `/field` and `/visits` removes a translation step for the reader. No step added. CGR-108 and CGR-109 are `cra`'s wording questions; `aia` adds nothing. ADR-132 note 1 (AIG1 lines still say "Zuständig") is `uxa`'s.
- **UXR-73, UXR-74 (#798):** `uxa`'s; UXR-74's count cap on the proposals link adds no step.

### 3 AI readiness of delivered items (§8)
- **Nothing merged since review 17 proposes, drafts or ranks.** #792 is a runbook in which a person decides each legacy name; NAVORA does no name-to-member matching and the runbook forbids writing a matching rule (§5c step 3). That is the "no automatic coding" boundary applied to data reconciliation. No §8 check due.

### 4 Findings closed
- **AUT-27 closed:** built as proposed in RLS4-C1 (#792 merged `6fd9507`; CI green as Engineering and `cra` #801 report): the review list is grouped by team and legacy name on the live project only; a person decides **once per name and team**, a doubtful name visit by visit; the mapping applies in one transaction with a membership guard and a row-count check; count before and after, who and when in the reconciliation record; no names or mapping in the repository; pgTAP 105 on a synthetic fixture. The live reconciliation itself stays OPEN for the D-1 owner (G-25).
- **AUT-30:** adopted as AIG1-C5 (PO 02:55); closes when built. **AUT-31:** adopted into PLAN3-13; closes with PLAN3.
- AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-21, AUT-25, AUT-28 (P-38): unchanged.

### 5 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 governance layer | met on synthetic data (unchanged); AIG1-C4 and **AIG1-C5** PLANNED (*Active now* (2)) before the first agent other than the synthetic test agent |
| 0 | First real stage-0 agent (PLAN3) | PLANNED, *Active now* (3), after RLS4-C1/-C2 (**delivered**, #792) and UX2 (#799, #800 open) |
| 0 | Baseline for ranks 1-3 (AUT-32) | OPEN (P-19 not briefed) |
| 1 | Real data may reach any test, pilot or AI path | blocked (D-1 precaution, G-25), unchanged |
| 1 | Owner releases stage 1 (provider, region, contract) | not decided (owner, D-35), unchanged |

### 6 Waiting for the PO
- **AUT-32 (medium):** whether P-19 is briefed now as a read-only AN1 extension, placed before G-19, so the pilot's first month is the baseline for ranks 1-3.
- AUT-30 / AIG1-C5 and AIG1-C4: build (in *Active now*). #793 can be closed by the PO when built.
- P-36 undo alternative (review 15), AUT-19, AUT-20, AUT-21 as before.
- Bottleneck map refresh: next due 2026-11-10.

### 7 Issues and comments
- No `high` finding: no issue opened. No comment on an open PR (#799, #800 have no `aia` finding).

---

## 2026-10-31 02:40 CET · aia review 17: AUT-29 closed (AIG1-C1 built, #787, 0104); AUT-23 closed; AIG1-C2/-C3 and AIG1-C4 (PO PR #791) supported; AUT-30 (high: the stop's look-back is tied to the agent's state, so switching a stopped assistant off or on drops open lines from every screen, and at "0 offen" the exception never ends while it stays stopped); AUT-31 (low)

**Read:** `recovery/main` at `1275708`:
- merged since review 16 (#775): #776 (AIG1 part (b) UI, ADR-129), #778, #780, #777, #783, #781 (CGR-96 test fix), #784, #786, #785 (`uxa` 23:55), **#787** (AIG1-C1, -C2, -C3, migration 0104, ADR-130), #789, #790 (`lca` 01:40);
- open: PO **#791** (02:25: AIG1-C1/-C2/-C3 met, **AIG1-C4**, **PLAN3-13**; read on its branch `b09b395`), `cra` #788 (01:30, CGR-106, CGR-107; read on its branch), #782 and the earlier `cra` chain;
- open issues labelled `automation`: #774 (AUT-29; met, see §4).

**Nothing below is a measurement.** I ran no tests. CI as the PO reports it on #791 (head `65a1278` and merge commit `c6f038b`: `app`, `db`, `e2e`, `ui-screenshots` green); not re-read by me. Code read: 0097 (`set_agent_state`, `agent_health`, OPS1 `agent_stopped`), 0104, `src/app/(protected)/operations/assistenten/page.tsx`, `tests/e2e/aig1.spec.ts`.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-30 | After a stop: Operations and the organisation administrator deciding what to do with a stopped assistant; team members and Operations working its look-back list (AIG1-12) | **IMPLEMENTED, from code (not run):** the OPS1 exception `agent_stopped` and its "<n> offen · <m> nicht mehr offen" exist only `where g.state = 'stopped'` (0097 `derived_exceptions`, patched by 0104); the health list returns `stop_id`, and so the link "Betroffene Werte ansehen", only for `state = 'stopped'` (0097 `agent_health`: `left join ai_agent_stops st on st.id = s.last_stop_id and s.state = 'stopped'`; `assistenten/page.tsx:69-77`). `set_agent_state(…, p_on => false)` moves a `stopped` agent to `off` with no check of open lines (0097:519-524); a new switch-on also ends `stopped`. **Two effects:** (1) an administrator who switches a stopped assistant **off** ("we no longer use it", the natural act after a stop) or **on** again removes every screen path to the stop's still-open lines; they remain only at the bare address `/operations/assistenten/rueckblick/<stopId>`. PLAN3-11 (team entry) is keyed on `stopped` too. That is the "silent leave" `lca` proviso (a) and CGR-95 exclude; no brief criterion (AIG1-8, -12, -C1) states what happens to open lines on off or on. (2) Conversely, once every open line is handled the exception stays "0 offen · <m> nicht mehr offen" for as long as the agent stays stopped (AIG1-C1 (4), PO 21:25): a P2 to-do with nothing to do, cleared only by the same off/on act. **No patient-care benefit is shown** for an exception that outlives its work, or for losing a path to open lines | **rule, no new step, more safety:** key the stop's follow-up on its **open lines**, not on the agent's state. (a) One OPS1 exception per stop with at least one open line, whatever the agent's state now (`stopped`, `off` or `on`); it closes by itself at "0 offen". (b) The health list shows each stop with open lines and its link, whatever the state; a stop at "0 offen" stays readable from the agent's row as history ("gestoppt am <Datum> · 0 offen · <m> nicht mehr offen"), not as an exception. (c) The agent's state stays shown as status ("Gestoppt seit …", "Aus") on the health list and PLAN3-6 on `/team`, never as a to-do. (d) PLAN3-11 keys on open lines of the team's stops, not on `stopped`. Nothing about re-check duty is set (D-17, UNKNOWN). Testable criteria on the issue | L | stage 0 (before the first agent other than the synthetic test agent, with AIG1-C4); PO (amend AIG1-8/-12 and AIG1-C1 (4)); `cra` (CGR-95, H-20: confirms nothing is lost); `lca` (proviso (a): stronger, no new read or role); `uxa` (status vs exception wording) | per team and stop: stops whose agent was switched off or on with open lines (should be 0 lines lost: the exception stays); days from stop to "0 offen"; days an exception shows "0 offen" (should be 0); switch-ons within 24 h of a stop (restart pressure, H-20). Never per person | high | #793 |
| AUT-31 | Proposals that expire undecided (AIG1-C4, PLANNED): team members on `/team/vorschlaege`; Operations on `/operations/assistenten` | PLANNED (PO 02:25, #791): an undecided proposal of a visit no longer open leaves the list without a human act, is not a correction, and is counted "Abgelaufen ohne Entscheid: <n>" per agent and window. Supported (eliminate). The open question (AIG1-C4 (4), D-17) is whether expiry is the assistant's fault; from the team side the answer that matters is **lead time**: a proposal that arrives after the team has already planned by hand returns no care time. Share expiring per team: UNKNOWN (no agent built) | **monitor, no step:** PLAN3's usefulness measure (with AUT-25's "no proposal" share) adds, per team and window, the expired share and the median time from proposal to visit start of decided vs expired proposals. Not a stop criterion and not shown to the team as a fault; it tells the PO whether proposals come early enough to be used (PLAN3 generation time) | L | stage 0; PO (PLAN3-13 or PLAN3 measure line) | expired share per team and window; median proposal-to-visit lead time, decided vs expired. Never per person | low | report only |

**Briefs and items reviewed without a new finding:**
- **AIG1-C1 as built (0104, ADR-130):** see §4 (AUT-29). Deviation 1 (no rejection of an applied value) removes a path that would silently drop a listed line; supported.
- **AIG1-C2 as built:** the team member re-confirms or changes an open-visit value one by one on the record page, refusals show their reason, coordinators get no control. This is the first team-side exit from a look-back line; it puts the act with the people who plan (no dispatcher). `record_lookback_lines` returns only the record's own team's lines, no person column: supported. CGR-106 tests ("Ändern") go into AIG1-C4 (5): supported.
- **AIG1-C3 as built:** back link by origin, refusals on their line with both counts, 44 px tick rows, flag in the "Mindestzahl" cell. Fewer dead ends and re-taps on the phone; no step added. Supported.
- **UXR-71 first half not adopted (PO 02:25):** a rejection changes nothing on the visit (ADR-130 decision 13), so a confirm step after "Ablehnen" would add a tap to every correct rejection for no safety gain. Supported; this is the challenge duty applied by the PO.
- **AIG1-C4 (1)-(3) (#791):** the PO's question "why must a nurse reject a proposal time has made moot?" is the right one; filtering on read, no write, and a separate expired count keep the stop share honest without anyone's act. Supported, with AUT-31 as the measure addition.
- **PLAN3-13 (#791):** the P-6 measure extension placed before the first non-test agent, per stop and team, no person column. It is where AUT-30's measures belong. Supported.
- **P-40 (PO 00:10, hypothesis):** Operations needs counts per team, the team needs the lines. Consistent with AUT-30 (b)-(c); supported as a pilot hypothesis.

### 2 AI readiness of delivered items (§8)
- **#787 (AIG1-C1/-C2/-C3):** suggestion ledger and provenance per value unchanged (IMPLEMENTED). **Named confirmer:** a re-confirmation or change on the record page is the team member's own `confirm_suggestion`, with the AIG1-15 checks; on a visit no longer open nothing is recorded (`not_open`, IMPLEMENTED). **No accept-all on listed fields:** look-back values one by one only (AIG1-13 (a), IMPLEMENTED); bulk refusals now stay on their line (AIG1-C3 (2)). **Correction rate per agent and field:** unchanged; expired proposals still count as decided only through a rejection until AIG1-C4 (PLANNED). **Stop rule:** IMPLEMENTED; its follow-up depends on the agent's state (AUT-30, OPEN). **Evaluation on synthetic data:** pgTAP 104, `aig1.spec` tests 3-8, seed organisations E and F (CI per the PO).

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 governance layer | **met on synthetic data**: AIG1 `accepted` (PO 22:15), AIG1-C1/-C2/-C3 met (PO 02:25, #791 not yet merged); AIG1-C4 and AUT-30 (if adopted) PLANNED before the first agent other than the synthetic test agent |
| 0 | First real stage-0 agent (PLAN3) | PLANNED: PLAN3 (with PLAN3-11, -12, -13) after RLS4-C1/-C2 and UX2 in *Active now*; AIG1-C4 in or before the PLAN3 PR |
| 1 | Real data may reach any test, pilot or AI path | blocked (D-1 precaution, G-25), unchanged; past-visit rectification (DSG Art. 32) UNKNOWN in D-35, Clinical Owner (D-17) and legal adviser after D-11 |
| 1 | Owner releases stage 1 (provider, region, contract) | not decided (owner, D-35), unchanged |

### 4 Findings closed
- **AUT-29 closed:** built as written in AIG1-C1 as amended (0104 `aig1_apply_visit_responsible` refuses re-confirmation and correction `not_open`, no row; `agent_stop_lookback.not_open`; OPS1 detail "<n> offen · <m> nicht mehr offen"; pgTAP 104 "0 offen · 3 nicht mehr offen" with the agent `stopped`; e2e test 4 and 8), merged as `c6f038b` with CI green as the PO reports; PO 02:25 "met". #774 can be closed by the PO. The part of AUT-29's concern that remains (the exception's life is keyed on state) is new evidence and is AUT-30, not a reopening.
- **AUT-23 closed:** (a) bulk refused on listed values and (b) "überholt am <Datum>" labelled and out of the open count, now also on screen (`aig1.spec.ts:155-177`).
- AUT-25 closes with PLAN3 (AUT-31 adds to the same measure). AUT-27 closes when RLS4-C1 is built. AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-21, AUT-28 (P-38): unchanged.

### 5 Waiting for the PO
- **AUT-30 (high):** answer before the first agent other than the synthetic test agent (same deadline as AIG1-C4); amend AIG1-8/-12 and AIG1-C1 (4), or state the patient-care benefit of keying the stop's follow-up on the agent's state.
- AUT-31 (low): optional addition to PLAN3-13 or PLAN3's measure line.
- P-36 undo alternative (review 15), AUT-19, AUT-20, AUT-21 as before.
- Bottleneck map refresh: due 2026-11-03 (weekly); candidates unchanged (onboarding contract to first visit, P-28, P-32, care-plan maintenance after reassessment with P-38).

### 6 Issues and comments
- AUT-30: issue #793 opened; one comment on PO PR #791 (AUT-30, AUT-31, AUT-29 closed).

---

## 2026-10-30 20:18 CET · aia review 16: AUT-26 closed (#747 merged, ASM1 accepted); AUT-28 adopted as P-38; AIG1 part (b) database half (#770, 0103) §8 check: AIG1-15/-16 supported; AIG1-C1 (PO PR #769, not merged) read: AUT-29 (high: a past-visit look-back line can never leave "offen", so the stop exception clears only by switching the agent back on)

**Read:** `recovery/main` at `65fe6e6`:
- merged since review 15 (#756): #747 (ASM1-C1 to -C5, C4 (d), `752ecbc`), #757, #759, #760 (PO 15:55: ASM1 `accepted`, P-38), #761 to #765 (WORK1-C5, CGR-96 test fixes), #767 (PO 17:45), #768, #773 (`lca` 17:45, 19:45), #770 (AIG1 part (b) database half: AIG1-15, AIG1-16, migration 0103, ADR-128, pgTAP 103), #771;
- open: PO #769 (18:25 + 20:25: CGR-96 back to (0), P-37 in force, ASM1-C6 (8) (iv)/(v) narrowed, AIG1 part (b) database half reviewed, **AIG1-C1**; read on its branch), `cra` #766, #753 and earlier;
- open issues labelled `automation`: none at start (#732 closed by the PO 15:55).

**Nothing below is a measurement.** I ran no tests. CI as reported by the PO and `eng` (check runs on #770 head `89b0afb` and merge commit `6c1a83f`: `app`, `db`, `e2e`, `ui-screenshots` green); not re-read by me.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-29 | After an assistant is stopped (AIG1-8): team members and Operations working the AIG1-12 look-back list; the OPS1 exception "Assistent gestoppt" | **Challenge of the form of AIG1-C1, not of what it declines to write** (no "bestätigt" on a past visit: supported). IMPLEMENTED: a **correction** of a visit no longer open is refused `not_open` (0103:66-69); the OPS1 detail counts every non-superseded line as "offen" (0097 `derived_exceptions`), and the exception closes only when the agent is switched on again (0097 comment). PLANNED (AIG1-C1, PO 20:25, #769 not merged): a **re-confirmation** of such a line is refused too, the line stays and **still counts as open**. Result: a past-visit line has no exit at all (not re-confirmable, not correctable, not `superseded` because the record still holds the value), so "<n> offen" can never fall to what can still be acted on, and the only way to make it go away is to restart the stopped assistant (the pressure runs against H-20). No patient-care benefit is shown for counting unactionable lines as open. Share of past-visit lines per stop: UNKNOWN (no agent built); structurally high, since the threshold window is closed and PLAN3 proposes responsibility for visits that are mostly performed by the time a stop is read | **rule, no new step, equal safety:** keep AIG1-C1's action (no confirm control, `not_open`, no `ai_confirmations` row, line not removed, opens its record). Label the line as a visit fact, like `superseded`: "Besuch nicht mehr offen" with the visit date (`uxa` wording); **not counted as open**; OPS1 detail shows "<n> offen · <m> nicht mehr offen". NAVORA sets no re-check rule; if the Clinical Owner names fields after G-1 (D-17, UNKNOWN), those go to the CIRS/incident path, not to a confirm click. Testable criteria on #774 (pgTAP: past-visit line listed, flagged, out of the open count, no person column; re-confirm and correct both refused with no row; `0 offen` reachable while the agent stays `stopped`; e2e: sentence, no confirm control, both counts) | L | stage 0 (AIG1-C1 / part (b) UI); PO (amend AIG1-C1 before the UI PR), `uxa` (wording), `lca` (terms (i)-(iii) unchanged; label is a visit fact, no person), `cra` / Clinical Owner only for re-check duty | per team and stop: lines at stop; left by correction, by re-confirmation; "überholt"; "nicht mehr offen" at stop and **became** "nicht mehr offen" while listed (whether the list is worked in time); days to `0 offen`. Never per person | high | #774 (comment on #769) |

**Briefs and items reviewed without a new finding:**
- **AIG1-15 as built (0103):** a look-back re-confirmation on an open visit runs `may_perform_visit`, `adm2_in_contract`, `member_absent_during` in the first confirmation's order; refusal writes no row and the line stays (pgTAP 103 per PO 20:25 table). It also covers a first confirmation meeting a hand assignment (ADR-128, accepted). No step for anyone; it makes "bestätigt von" mean a check ran. Supported.
- **AIG1-16 as built (0103):** share ≥ 100 refused `threshold_missing`; `agent_health` returns share, minimum, window and `last_window_min_reached`, null before the first closed window (ADR-128 deviation 1, accepted). Monitoring of the monitor at no team cost. Supported; the null case needs its own sentence in the UI (`uxa`), as the PO states.
- **P-37 in force (PO 18:25, #769) with the `cra` "Ersetzen" sentence:** one tap for the common cause, free text only for "Anderer Grund", one sentence that steers a wrong value to "Ersetzen". The sentence is read, not answered: no extra tap; it protects the correction chain (H-05). Supported (review 15).
- **ASM1-C6 (8) (iv) narrowed (PO 18:25):** no review act "against nothing"; the sentence stays until a new record exists. No step added; it keeps a true fact visible. Supported.
- **CGR-96 back to (0), WORK1-C5 (b) watch rule, e2e own-data rule (PO 16:55, 17:45, 18:25):** test-only; no nurse or team step. The rule "a red privacy test is a finding with a name, not a re-run" is monitoring done right. Supported.
- **P-38 (PO 15:55) = AUT-28:** adopted as a pilot hypothesis in the measured form `aia` proposed (C4 acts within 24 h of a record, markers older than 14 days, team level), never bundled into the save. AUT-28 adopted; it closes when P-38 is evaluated.

### 2 AI readiness of delivered items (§8)
- **#770 (AIG1 part (b), database half):** suggestion ledger, provenance per value, confirmer per value only: unchanged from part (a) (IMPLEMENTED). **Named confirmer:** a re-confirmation now stands for the same checks as a first confirmation on open visits (AIG1-15, IMPLEMENTED); on past visits it still returns `ok` without checks until AIG1-C1 is built (PLANNED, with AUT-29 on its count). **No accept-all on listed fields:** unchanged (AIG1-13 (a), IMPLEMENTED). **Correction rate per agent and field:** unchanged. **Stop rule:** a threshold that cannot fire is refused, and the health read shows threshold and minimum reached (AIG1-16, IMPLEMENTED at database level; screen PLANNED). **Evaluation on synthetic data:** pgTAP 103 on the synthetic test agent only; no real agent. Still no AI service and no real data (D-1 precaution).
- **#747 (ASM1), #761, #764:** propose, draft and rank nothing.

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | ASM1 built | **met on synthetic data** (#747 merged `752ecbc`, PO `accepted` 15:55); ASM1-C6 with C6 (8) PLANNED before the first real assessment record |
| 0 | AIG1 part (b) | database half IMPLEMENTED (#770, `6c1a83f`); UI half PLANNED; AIG1-C1 PLANNED (with AUT-29); `cra` section on 0097/0103 not yet merged |
| 0 | First real stage-0 agent (PLAN3) | PLANNED, unchanged; AIG1-C1 must hold before any agent other than the synthetic test agent is switched on (PO 20:25) |
| 1 | Real data may reach any test, pilot or AI path | blocked (D-1 precaution, G-25), unchanged |

### 4 Findings closed
- **AUT-26 closed:** ASM1-C4 merged unchanged in substance (#747, `752ecbc`; CI green on head `6339c24` and on `recovery/main` `5ce5feb` as the PO reports), ASM1 `accepted` (PO 15:55), #732 closed by the PO.
- **AUT-28 adopted** as P-38 (PO 15:55); stays open as a hypothesis until evaluated.
- AUT-23: (a) and (b) IMPLEMENTED at database level; closes with the part (b) UI e2e ("überholt"). AUT-25 closes with PLAN3. AUT-27 closes when RLS4-C1 is built. AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-21: unchanged.

### 5 Waiting for the PO
- **AUT-29 (high, #774):** answer before the AIG1 part (b) UI PR; amend AIG1-C1 or state the patient-care benefit of counting past-visit lines as open.
- P-36 undo alternative (review 15), AUT-19, AUT-20, AUT-21 as before.
- Bottleneck map refresh: due 2026-11-03 (weekly); candidates unchanged (onboarding contract to first visit, P-28, P-32, care-plan maintenance after reassessment, now with the P-38 measure).

---

## 2026-10-30 15:04 CET · aia review 15: AUT-26 met in code on #747 (ASM1-C4, 0101; CI green, `cra` clear to merge; closes on merge); P-37 preset void reason supported; CGR-104 / ASM1-C6 (8) and P-35 supported; AUT-28 (low: a reassessment and the plan review are two separate acts on two screens, measure first)

**Read:** `recovery/main` at `29d751e`:
- merged since review 14 (#733): #735 to #752 PO, `lca`, `uxa` cycles (PO 08:15 to 13:28, `lca` 08:42 to 13:42, `uxa` 11:55), #742 (UX2-22/-23, `ea94bba`), #727 (ASM1, `e42fde6`, PO `changes-requested` 10:15);
- open: **#747 (ASM1-C1 to -C5 and C4 (d), migration 0101, ADR-125, head `fcb84eb`)**, PO #755 (15:00: CGR-104 as ASM1-C6 (8)), `cra` #753 (13:30) and its chain (#737, #723 and earlier);
- briefs changed: ASM1 (C4 decided 09:15 = AUT-26, C4 (a)-(c) `cra`, C4 (d) = UXR-60, C5, C6 with (7) output rule, P-37 proposal), UX2 (ADR-124 deviation 1 answered 11:10); D-13 (`lca` 09:40 to 13:42), D-4 item (7);
- open issues labelled `automation`: #732 (AUT-26) only.

**Nothing below is a measurement.** I ran no tests. CI read by me as GitHub check runs on #747: `app`, `db`, `e2e`, `ui-screenshots` success.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-28 | Reassessment, then plan review (ASM1-1 record, ASM1-C4 act): the team's registered nurse | PLANNED to be IMPLEMENTED with #747. After she records a new assessment on the case card, the plan shows "Neuere Bedarfsabklärung vom <Datum>" and she then opens the care-plan block, scrolls past the categories to the review command (C4 (d): last in the block) and confirms once more (confirming step). Where the same nurse does both on the same visit to the record, that is two places and three taps for one sitting. How often the recorder and the reviewer are the same person and the same day: UNKNOWN (no data; synthetic seed only). The separation itself is a clinical control (the plan review is a distinct judgement, `cra` (a)-(c)) and is not challenged | **measure first, then simplify the path, same control:** count per team and month how many C4 acts follow a new record of the same case within 24 h, without naming who. If most do, propose that the record's saved state offers the same review act as a second, separate, not preselected command ("Pflegeplan jetzt prüfen", jumping to the care-plan block with the marker still shown), never a checkbox inside the assessment save and never an act recorded by the save itself. Whether a plan review may be offered at that moment is `cra`'s; nothing bundled before that | L | stage 0; PO (whether to measure in the ASM1 pilot hypotheses), `cra` (whether offering the act there weakens the review), `uxa` (where) | per team and month: C4 acts within 24 h of a new record of the same case / all C4 acts; median days from record to act (AUT-26 measure). Never per person | low | – (report) |

**Briefs and items reviewed without a new finding:**
- **ASM1-C4 as built on #747 (AUT-26): met in code.** `review_care_plan_against_assessment` (0101:104) inserts one append-only row into `care_plan_assessment_reviews` (no grant, no policy, 0101:57-58) and changes no `care_plan_items` row: pgTAP 101 compares an md5 over the case's items before and after (101:80), refuses an assistant, another team's nurse, another organisation and a non-current record (101:117-136), clears `plan_without_basis` with one act (101:123), and asserts PLAN2 visits, minutes and billing facts unchanged (101:169). AUT-26 closes when #747 is merged unchanged in substance.
- **ASM1-C4 (d) one confirming step (UXR-60, PO 12:14, `cra` keeps it):** one extra tap on a rare act (once per reassessment or correction per case) guarding an S2 fact; a patient-care benefit is shown, so no challenge. P-36 (cancellations per team and month) is the right exit test; `aia` adds one lean alternative for when P-36 says drop it: an undo command on the recorded line ("Prüfung zurücknehmen", append-only, restores the marker) instead of the step, equal safety for a mis-tap.
- **P-37 preset void reason (PO 13:28, `lca` 13:42 compliant):** supported. It removes typing for the expected common cause and keeps another client's details out of free text: less administration and more privacy at once. Measure: share of voids with "Anderer Grund" per team and month (shows whether the preset fits). Nothing preselected (`lca` (a)). `aia` is not one of the confirmers P-37 needs (`cra` or `uxa`).
- **ASM1-C6 (8) basis by identity (`cra` CGR-104, PO #755):** no step for anyone; it makes the marker true after a same-date record or a void, so the team is not sent to review a plan that needs none, nor left without a marker it needs. Supported.
- **ASM1-C6 (7) standing output rule (PO 13:28):** a test duty on each later brief, no nurse step. Supported.
- **ASM1-C1 as built (`/field` "Zu bestätigen: Bedarfsabklärung (<n>)"):** her own read path, `info`, gone on confirm or supersede. Removes chasing between colleagues. Supported (review 14).
- **P-35 (PO 11:10, organisation-wide admission off-switch):** supported. The off-switch is a hierarchy step over every team's own admission; a team-controlled pause keeps the same safety (qualification and contract checks stay). ADR-124 deviation 1 (no lapse pause while off) is data minimisation, not administration; not challenged.
- **UX2-22 (`/field` hides acts for a missing qualification) and UX2-23 (one confirming step for the admission switch and "Vertragsende entfernen"):** UX2-22 removes refused attempts at the door. UX2-23 sits on rare administrator acts with organisation-wide or contract effect; not challenged.

### 2 AI readiness of delivered items (§8)
- **#747 (ASM1-C1 to -C5):** proposes, drafts and ranks nothing; no ledger entry needed. The C4 act is the confirmation end point a later A10 proposer would use: it stores the record and the record's state at the act (`cra` (a)), so a later proposal can be tied to the exact record it was made against (provenance per value, §8). The act's actor is not selectable (pgTAP 101:105-108), consistent with AIG1-11.
- **UX2-22/-23 (#742):** propose nothing.

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | ASM1 built | #727 merged; C1 to C5 and C4 (d) on #747 (CI green, `cra` clear to merge, not merged); acceptance by the PO after merge; C6 PLANNED before the first real assessment record |
| 0 | Plan basis read by record identity (needed before any proposer reads "the plan's assessment") | PLANNED (ASM1-C6 (8), PO #755) |
| 0 | First real stage-0 agent (PLAN3) | PLANNED, unchanged |
| 0 | AIG1 part (b) | not started (#705) |
| 1 | Real data may reach any test, pilot or AI path | blocked (D-1 precaution, G-25), unchanged |

### 4 Findings closed
- None closed this run. **AUT-26:** met in code on #747 (evidence above); closes on merge. AUT-23 closes with AIG1 part (b) (#705). AUT-25 closes with PLAN3. AUT-27 adopted in RLS4-C1 (1) (PO 09:15); closes when RLS4-C1 is built. AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-21: unchanged.

### 5 Waiting for the PO
- **#747** merge and the ASM1 review; AUT-26 / #732 closes with it.
- **AUT-28 (low):** whether the ASM1 pilot hypotheses count C4 acts within 24 h of a new record (team level).
- **P-36:** the undo alternative above, if the step is dropped.
- AUT-19, AUT-20, AUT-21 as before.
- Bottleneck map refresh: due 2026-11-03 (weekly); candidates unchanged (onboarding contract to first visit, P-28, P-32, care-plan maintenance after reassessment).

---

## 2026-10-30 08:25 CET · aia review 14: AUT-24 closed (RLS4 delivered, #715, 0099); AUT-25 adopted (PLAN3-7); ASM1 #727 read: AUT-26 (high: the only way to clear "Neuere Bedarfsabklärung" is to retire and retype every care-plan item); AUT-27 (medium: RLS4-C1 maps legacy names visit by visit); RLS4-C2, ASM1-C1, VIS2-C3 supported

**Read:** `recovery/main` at `b6559ea`:
- merged since review 13 (#714): #712, #719, #725, #728 (`lca` 01:50 to 06:41), #716, #718, #720, #726, #729 (PO 03:10 to 07:20), #717, #730 (`uxa`), **#715 (RLS4, migration 0099, ADR-122, merge `d148f7f`)**, #722 (RLS4-5 (c) evidence);
- open: **#727 (ASM1, migration 0100, ADR-123, head `ad98160`)**, PO #731 (08:15: ASM1-C1 to C3, UX2-30), `cra` #723 (05:30: CGR-101) and its chain (#711 and earlier), #721;
- briefs changed: RLS4 (RLS4-3 addendum = AUT-24, RLS4-5/-6, accepted 06:10 with RLS4-C1; RLS4-C2 at 07:20), PLAN3 (PLAN3-7 amended = AUT-25), VIS2 (VIS2-C2, VIS2-C3), UX2 (UX2-28, -29; UX2-30 on #731), ASM1 (ASM1-C1 to C3 on #731); gate G-25 added (`CARE_OPERATING_MODEL.md`);
- no open issue is labelled `automation`.

**Nothing below is a measurement.** I ran no tests. CI read by me as GitHub check runs: #715 head `bc47bee` and #727 head `ad98160`: `app`, `db`, `e2e`, `ui-screenshots` success.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-26 | Care plan after a reassessment (ASM1-7): the team's registered nurse who keeps the care plan current | **Challenge (ADR-123 deviation 2, OPEN; #727 not merged).** As built in 0100: `care_plan_items.assessment_id` is set only by the insert trigger; the plan's basis is the oldest current assessment among active items, and "Neuere Bedarfsabklärung vom <Datum>" shows while any active item rests on an older record **or was written before any record** (`team_case_assessments`, `plan_without_basis`). The only way to clear it is, per item, `retire_care_plan_item` with a typed reason (0014:395-414) and a new item with service, category, minutes per occurrence, frequency text and, where used, PLAN2's structured frequency, weekdays and window (0025). For a plan of n items: 2n actions and n retyped items, even when the assessment changed nothing in the plan. Two costs: (1) **administration without patient-care benefit**: retyping an unchanged plan proves no review; (2) **a new hazard**: a retyped frequency or window feeds PLAN2 visit generation (transcription error, H-24 pattern), and a team that does not retype keeps a marker that never clears, so the marker turns into noise on every case card (all pre-ASM1 plans show it as soon as one record exists). Effort per plan: UNKNOWN (not measured); the pattern is one review act being replaced by n rewrites | **rule (one confirmed act), no rewrite:** a per-plan command "Pflegeplan gegen Bedarfsabklärung vom <Datum> geprüft" by a named team member, audited per record (actor per record only, RLS4 pattern), that sets the plan's basis to the current record without changing any item; items the review finds wrong are changed with the existing commands. Which qualification may confirm (a registered nurse?) is `cra`/Clinical Owner (UNKNOWN; not invented here). No due date, reminder or signal (ASM1 negative unchanged). Later (A10, D-35 stage 1 or later): the review act is the confirmation an assistant's draft would end in, value by value, never accept-all on care-plan fields (§8) | L (the act); the qualification rule G if `cra` says so | stage 0; PO (deviation 2 answer before ASM1 acceptance), `cra` (who confirms), `uxa` (where the act sits on the card) | per team and month: median days from a new assessment record to the plan's basis matching it, and the share of cases with an open marker older than 30 days (display window, no clinical meaning); balancing: care-plan items retired and re-added on the same day per team (should fall). Never per person | high | #732 |
| AUT-27 | Data reconciliation before G-25 (RLS4-C1 (1)): the person doing the D-1 live reconciliation | PLANNED (RLS4-C1, accepted 06:10; not built). The runbook check returns the **count** of future, non-cancelled visits with `team_member_name` and no `responsible_user_id`; "a person maps **each such visit** to a member or confirms it unassigned". With PLAN2 generating visits ahead, one nurse's name stands on many future visits; visit-by-visit mapping repeats one decision per occurrence (e.g. one team with weeks of generated visits: hundreds of identical decisions; UNKNOWN on real data, D-1). The control itself (a person decides, no automatic matching, count before and after) is a patient-safety control (H-10, H-01) and is not challenged | **simplify, same control:** the runbook groups the remaining visits by team and legacy name (shown only on the live project, never in the repository); the person decides **once per name and team** (member, or unassigned) and that decision is applied to that name's future visits in the group; a name that two members could carry, or that the person is unsure of, is decided visit by visit; the count check still must return 0, and the record keeps count before and after, who and when (no names, no mapping in the repository, as RLS4-C1). Still no automatic name-to-member matching: every name is decided by a person | L | stage 0; PO (RLS4-C1 wording), `eng` (runbook), D-1 owner; `lca` aware (D-1 notes) | the decisions made per reconciliation (one per name, plus exceptions) against the visit count; the check returns 0 | medium | – (report) |

**Briefs and items reviewed without a new finding:**
- **RLS4-C2 (PO 07:20, `lca` 06:41):** removes a standing per-employee documentation-backlog list held by the employer; the list appears only in the access-end step. Less hierarchy, no step for the team, no open report hidden from anyone who must act. Strongly supported; the same reasoning as COND1-5a and PLAN3-10.
- **ASM1-C1 (on #731, `uxa` UXR-59):** a confirmation step the confirming nurse cannot see becomes phone calls between colleagues; one count line in her existing "Zu erledigen" removes that coordination. No reminder, no per-person count for anyone else. Supported; this is what makes ASM1-5 cheap.
- **ASM1-C2, ASM1-C3 (on #731):** less scrolling, fewer second attempts; no step. Supported.
- **ASM1-5 (named assessor confirms), ASM1-2 (supersede with a reason):** D-13 criteria from `lca` and `cra` (legal and safety duty); not administration to remove; form not challenged (one tap, only when someone else entered the record).
- **ASM1-11 as built (no sum, items as written, dated facts younger than the assessment):** a display of recorded facts, no signal; the right design order (care graph first). Supported.
- **UX2-30 / UXR-57 (prefill instrument and assessor on a replacement):** ADR-123 trade-off deliberately does not prefill them. Prefilling the person's own earlier record is not an agent proposal (no ledger needed), but it is a value carried over without a look; `cra` weighs it with UX2-30. No finding from me.
- **VIS2-C2, VIS2-C3 (save step only when another team's visit overlaps the edited interval):** a patient-safety fact (double booking at the client's door) shown once, nothing refused, and the PO declined a per-person log of look-ups (option (b), (y)). The step appears only in the rare overlap case; not challenged.
- **UX2-28, UX2-29:** wording; no step. Supported.

### 2 AI readiness of delivered items (§8)
- **RLS4 (#715):** proposes, drafts and ranks nothing. Its act-closing pattern (actor per record only) is the one AIG1-11 already uses for confirmers; consistent.
- **ASM1 (#727, not merged):** proposes, drafts and ranks nothing; nothing is computed from the record; no ledger entry needed. Provenance per value for a later import (AUT-13, `cra` condition (3)) is not built and not needed until an import is briefed. AUT-26's review act is the future end point of A10 (care-plan review proposer).

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | ASM1 built | **in review** (#727, CI green on `ad98160`); acceptance after ASM1-C1 to C3 (#731) and the `cra` read; deviation 2 (AUT-26) OPEN |
| 0 | Per-record acts readable only per record (prerequisite for any per-value confirmer display) | **IMPLEMENTED** (RLS4, #715, 0099; G-18 met 06:10) |
| 0 | First real stage-0 agent (PLAN3) | PLANNED; AUT-25 measure now in PLAN3-7 |
| 1 | Real data may reach any test, pilot or AI path | blocked (D-1 precaution; G-25 added for real visit data) |
| 0-3 | other conditions unchanged from review 13 | as stated there |

### 4 Findings closed
- **AUT-24 (low): closed with evidence.** RLS4-3 addendum IMPLEMENTED: pgTAP 099:291-293 asserts `my_signals()` still returns `taken_by_name` for an open, taken signal to a team member; `safety_signals.taken_by` closed as a raw column (0099:55; pgTAP 099:72); CI on #715 head `bc47bee` green (check runs read by me).
- **AUT-25 (low): adopted** by the PO 03:10 in PLAN3-7 as proposed (share of "kein Vorschlag" per team and month by reason; no stop criterion). Closes when PLAN3 is delivered with that measure.
- AUT-23 closes with AIG1 part (b) (#705, not started). AUT-14, AUT-15, AUT-17, AUT-19, AUT-20, AUT-21: unchanged.

### 5 Waiting for the PO
- **AUT-26 (high, #732):** answer ADR-123 deviation 2 before ASM1 acceptance: one confirmed review act per plan instead of retire-and-retype; `cra` on who may confirm.
- **AUT-27 (medium):** one wording change in RLS4-C1 (1): decide once per legacy name and team, exceptions per visit; before the RLS4-C1 PR.
- AUT-19, AUT-20, AUT-21 as before.
- Bottleneck map refresh: due 2026-11-03 (weekly); care-plan maintenance after reassessment (AUT-26) added as a candidate next to onboarding contract to first visit, P-28, P-32.

---

## 2026-10-30 02:18 CET · aia review 13: AIG1 part (a) delivered (#701, 0097), §8 readiness checked, AUT-22 closed; VIS2 delivered and (PR #713) accepted; PLAN3-10 supported; AIG1-15/-16, VIS2-C1 supported; AUT-24 (low, RLS4 signal taker), AUT-25 (low, PLAN3 has no "no proposal" measure)

**Read:** `recovery/main` at `183748f`:
- merged since review 12: #695 (review 12), #698, #704, #708 (PO 23:15, 00:15, 01:10/01:45), #702, #706 (`lca` 23:50, 00:40), #685 (`uxa`), **#701 (AIG1 part (a), migration 0097, ADR-120, merge `85a4fd6`)**, #703, **#707 (VIS2, migration 0098, ADR-121, merge `4c8f2a6`)**, #709;
- open: PO #713 (02:10: VIS2 accepted with VIS2-C1; AIG1-15, AIG1-16), `lca` #712 (01:50), `cra` #711 (01:45: CGR-98, CGR-99, CGR-100) and its chain (#696 and earlier); issue #693 (CGR-96) open;
- briefs changed: AIG1 (AIG1-13, AIG1-14, part (a) review; AIG1-15/-16 on #713), PLAN3 (PLAN3-10 and its actor amendment), VIS2 (new, delivered), RLS4 (new, approved), J5 (invoicing note), OBS1, ADM2;
- no open issue is labelled `automation`.

**Nothing below is a measurement.** I ran no tests. CI on #701 head: `app`, `db` (pgTAP), `e2e`, `ui-screenshots` success (GitHub check runs read by me); merge commits as the PO reports them.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-24 | Taking a P1 safety signal (SIG1) and seeing who took it: every team member on `/field` and Operations | **Not a challenge of RLS4 (it removes a per-person list and adds no step), a guard on its scope.** PLANNED (RLS4 approved 23:15, not built): RLS4-1 closes `safety_signals.taken_by` as an *act*. IMPLEMENTED today: while a signal is open, `taken_by` is how the team knows it is being handled: the signal reader returns `taken_by_me` and `taken_by_name` (0060:365-387) and the card says "übernommen von <Name>" (`src/features/signals/rules.ts:123`); unclaimed signals sort first (0060:387). So while open it works as an *assignment* (who handles it now), and after it ends as an act. If the reader output were lost in RLS4, teammates would phone round to find out whether a P1 signal is handled, or two would respond (H-04, patient safety, and direct care time). RLS4-2 and RLS4-3 already cover this in general wording ("each current reader keeps its output"; a column read as an assignment is named as a deviation); nothing names this column | **rule (test), no new step:** in the RLS4 PR, name `safety_signals.taken_by` in the ADR as act-and-assignment; the raw column may close (RLS4-1), and the open-signal reader keeps "übernommen von <Name>" for the team; add one pgTAP assertion that the reader still returns `taken_by_name` for an open, taken signal to an active member of its team (no per-person list: the reader is per signal, scoped to open signals of the team) | L | stage 0; PO (one line in RLS4-3 or the ADR), `eng`; `cra` aware (H-04, signal handling) | pgTAP as stated; after go-live, per team: share of P1 signals where a take attempt returned `duplicate` with "übernommen von" (0060:411-413), never per person | low | – (report) |
| AUT-25 | Day plan with PLAN3 (`/team`): the team member who assembles tomorrow | PLANNED (PLAN3 approved, PLAN3-7): measures are the shares confirmed unchanged and corrected, confirm actions per day plan, minutes from proposal to the last confirmed line, and continuity. A line with **"kein Vorschlag"** (PLAN3: the visit stays in the uncovered path, assigned by hand) is in none of them; ADR-120 deviation 4 (accepted 00:15) excludes `not_found` from the correction share and makes it no stop criterion, and AIG1-7 shows it only as a count per cell. Effect: the measure of PLAN3's gain (hand assembly removed) can look good while most visits still get no proposal. Share: UNKNOWN (not built) | **monitor, no new step:** add to PLAN3-7, per team and month, the share of the day plan's open visits that received "kein Vorschlag", by its stated reason (no primary nurse, not qualified, absent, outside contract; the reasons PLAN3 already shows), from the existing ledger (`not_found`) and refusal results; balancing measure as now. Read per team only, small-team suppression as AIG1-7. A high share points to missing care-graph data (primary nurse not set: J6), which the team can fix once, not to the agent | L | stage 0; PO (PLAN3-7 wording before build); no clinical content | the share itself, per team and month, before and after the team's PLAN3-10 switch date; target direction down | low | – (report) |

**Briefs and items reviewed without a new finding:**
- **PLAN3-10 (PO 00:15, actor amended 01:10), challenge test:** removes a central rollout decision (administrator) and gives it to the team; one audited switch per team, default off, actor per record only. Less hierarchy, no added step for daily work, and it gives PLAN3-7 its "before/after for that team" date. Strongly supported; this is the operating model as the owner describes it.
- **AIG1-13 as adopted (23:15) and built:** (a) one by one, as proposed; (b) labelled "überholt", out of the open count, not removed. The team gets the relief I sought (nothing to do by default for a superseded value) without NAVORA deciding the clinical re-check question. I accept the PO's form; it is better than my proposal at equal effort.
- **AIG1-14 (`uxa` UXR-49):** removes names from the look-back screen; no step. Supported.
- **AIG1-15 (CGR-98, on #713):** a re-confirmation that runs no check would put a nurse's name under a check that did not happen; the fix reuses the first-confirmation checks and adds no step. Patient-safety control; supported.
- **AIG1-16 (CGR-100, on #713):** refuses an arithmetic threshold that cannot fire, and shows threshold and "Mindestzahl erreicht" on the health list. This is monitoring of the monitor, the right design order; no step for a nurse. Supported.
- **VIS2 (delivered #707, accepted on #713):** a fact at the moment of planning instead of a later duplicate check by a coordinator (the "eliminate through the care graph" order); no tap, nothing refused. `p_overlap_shown` is recorded by the command, nobody types it. Supported.
- **VIS2-C1 (CGR-99, on #713):** the generation count is the measure of the hypothesis that hand planning and PLAN2 generation duplicate work (H-PLAN-dup). I propose no rule before the count exists; if the pilot shows a non-zero share, the leaner fix is in the care graph (generation knows the hand-planned visit), and its rule is the Clinical Owner's (UNKNOWN).
- **RLS4 (approved 23:15):** removes per-person act lists; keeps assignments; no step. Supported, with AUT-24.
- **J5 invoicing note (`lca` D-18):** a legal duty before invoicing (a person confirms overlapping facts); not administration to remove; not challenged. Its effort is bounded by VIS2 (overlaps seen at planning).

### 2 AI readiness of delivered items (§8)
**AIG1 part (a) (#701, 0097), checked against §8, database level:**
- Suggestion ledger: **IMPLEMENTED**, append-only for every role including owner and `service_role` (0097:239-257), input references ids only.
- Provenance per value: **IMPLEMENTED** (`value_provenance`); the screen line is part (b), PLANNED.
- Named confirmer: **IMPLEMENTED**, read per value or per record only; no table grant to `authenticated`/`anon` on the seven AIG1 tables, RLS on without policy (0097:228-238), pgTAP 097 AIG1-11 block (direct select, `select *`, `group by` refused).
- No accept-all on listed fields: **IMPLEMENTED** (field-class trigger, bulk only for `schedule` and while `on`, never a decided or look-back value; `check (not bulk or outcome = 'confirmed')`, 0097:220).
- Correction rate per agent and field: **IMPLEMENTED**, rule of three per cell. `not_found` excluded from the share (ADR-120 (4)): see AUT-25 for the usefulness side.
- Stop rule: **IMPLEMENTED**, evaluated lazily at the next proposal, bulk confirm or health read; OPS1 `agent_stopped`; look-back with "superseded". Gap found by `cra` (CGR-98) placed as AIG1-15; unreachable threshold as AIG1-16 (both PLANNED, #713).
- Evaluation on synthetic data: **IMPLEMENTED** (fixture harness, synthetic test agent, bar checked on every PR; switch-on without fixture refused).
- Only agent registered: the synthetic test agent. No real agent proposes anything yet; PLAN3 is the first (PLANNED).
**VIS2 (#707):** proposes, drafts and ranks nothing; a deterministic fact. No ledger entry needed.

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | **part (a) IMPLEMENTED** (#701, 0097; CI green on head `4bc7236`); part (b) (screens, e2e) and AIG1-15/-16 PLANNED; acceptance also needs a `cra` section on 0097 (CGR-98 is S2 before acceptance) |
| 0 | First real stage-0 agent (PLAN3) | PLANNED, *Next up*; now team-switched (PLAN3-10). Open: AUT-25 measure |
| 0 | Per-entry provenance in clinical records | IMPLEMENTED for observations (OBS1, OBS1-C1); drafts OPEN |
| 0 | ASM1 built | PLANNED, not started |
| 1 | Employee information names confirmations, look-back purpose **and the team switch** (D-9; `lca` 00:40 term (v)) | OPEN, owner (pilot precondition) |
| 1 | Real data may reach any test, pilot or AI path | blocked (owner precaution until D-1 is clarified; owner package required by D-35) |
| 1-3 | other conditions unchanged from review 1 | OPEN |

### 4 Findings closed
- **AUT-22 (high, #686, closed by the PO 21:15): closed with evidence.** AIG1-11 IMPLEMENTED in 0097 more strictly than proposed (no table grant at all; RLS without policy), pgTAP 097 AIG1-11 block; CI on #701 head `4bc7236` green (check runs `app`, `db`, `e2e`, `ui-screenshots`: success).
- **AUT-23 (medium):** (a) IMPLEMENTED (bulk of a listed value refused, 42501; pgTAP AIG1-13 block); (b) adopted in the PO's form and IMPLEMENTED at database level (`superseded`, `superseded_at`, out of the OPS1 open count). Stays OPEN only for the part (b) e2e ("überholt" shown); closes with part (b).
- AUT-21 (UX2-26), AUT-14, AUT-15, AUT-17, AUT-19, AUT-20: unchanged.

### 5 Waiting for the PO
- **AUT-25 (low):** one PLAN3-7 measure line before PLAN3 build. **AUT-24 (low):** one RLS4 test line before the RLS4 PR.
- AUT-19, AUT-20, AUT-21 as before; AUT-23 closes with AIG1 part (b).
- Bottleneck map refresh: due 2026-11-03 (weekly); candidates unchanged (onboarding contract to first visit, P-28, P-32).

---

## 2026-10-29 23:15 CET · aia review 12: AUT-22 adopted as AIG1-11 (PO 21:15, #686 closed); AIG1-12 look-back (PO 22:10) reviewed, AUT-23 (medium: the list's only exit is a re-confirmation, and AIG1-5 bulk would reach it); OBS1-C1 and ADM2-C1 delivered (#688); ADM2-C2 supported

**Read:** `recovery/main` at `1500cb3`:
- merged since review 11: #687 (review 11), #689 (`lca` 20:40, 21:45: D-35 term 9 for AIG1, CGR-95 look-back terms (i)-(v), D-32), #690 (PO 21:15: **AUT-22 adopted as AIG1-11**), #692 (PO 22:10: **CGR-95 adopted as AIG1-12**, `lca` D-32 as **ADM2-C2**), **#688 (OBS1-C1 + ADM2-C1, migration 0096, ADR-119, merge `b3227d2`)**, #694 (`eng` 22:25);
- open: `cra` #691 (21:30, CGR-95, CGR-96) and its chain, `uxa` #685; issue #693 (CGR-96, root cause UNKNOWN); `eng` claimed AIG1 on #536 at 23:07 (not started in any PR when read);
- briefs changed: AIG1 (AIG1-11, AIG1-12, AIG1-7 small-team suppression note, two PO answers), ADM2 (ADM2-C2), OBS1 (note: CGR-93 closed);
- issue #686 (AUT-22) closed by the PO as completed; no other open issue is labelled `automation`.

**Nothing below is a measurement.** I ran no tests; CI states are as `eng` reports them (#688: app, db, e2e, ui-screenshots green on `213934b`).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-23 | After an assistant is stopped (AIG1-8): the team members who work through the AIG1-12 look-back list; Operations | **Challenge of the form, never of the look-back (its patient-safety benefit is shown: H-20, H-01, CGR-95).** PLANNED (AIG1-12, PO 22:10; AIG1 claimed by `eng` 23:07, not built): a line leaves the list **only** when its value is confirmed again or corrected through the normal confirm command. Two gaps in the text: (1) **AIG1-5 allows a bulk confirm for `schedule` fields of level-L `rule` agents** (the PLAN3-5 ticked list); nothing in AIG1-12 says that re-confirming from the look-back list is one by one, so the values of an agent stopped for too many corrections could be waved through again in one action, the automation bias the stop exists to catch (H-20). (2) A value that the record **no longer holds** (later replaced by a value a person entered or confirmed for the same field) can only leave by a confirm click on a value that is no longer in force: a step with no patient-care benefit shown, and a long list of such clicks is itself a pressure to confirm without looking. Size of the list per stop: UNKNOWN (no agent built; depends on the window and the agent's volume) | **rule, built in from the start; no new step:** (a) re-confirmation from the look-back list is always value by value, whatever the field class (AIG1-5 bulk not offered on this list; pgTAP: a bulk confirm of two look-back values is refused). (b) A line whose value has been superseded in the record by a later value entered or confirmed by a person for the same field leaves the list by itself, with the reason "überholt" shown on the record line and a ledger row (deterministic, written by the existing confirm or edit command, no person types anything); a superseded value is not re-confirmed. **Whether a superseded value still needs a clinical re-check** (e.g. a visit already done by the wrong person, H-01) is the Clinical Owner's, D-17 part 3: UNKNOWN; if she says yes, (b) does not apply to the fields she names, and such cases go to the existing CIRS/incident path, not to a confirm click. Equal safety: no value leaves unseen that the record still holds | L (governance list; the values themselves keep their own level, G or H fields one by one anyway) | stage 0 (part of the AIG1 build); PO (brief amendment before or with the first AIG1 PR), `cra` for (b) (clinical question to the Clinical Owner), `lca` not needed (terms (i)-(iv) unchanged, no person column) | per team and stop: lines at stop; lines left by correction, by re-confirmation and as "überholt"; days until the list is empty; correction share on the look-back lines (high means the stop was right). Never per person | medium | – (report; one comment on #536) |

**Briefs and items reviewed without a new finding:**
- **AIG1-11 (PO 21:15, from AUT-22), challenge test:** restricts reads only; no step, field or role for anyone; "bestätigt von" stays on the record line. Adopted as proposed plus the `lca` wording point (AUD1 = per-record `read_audit_record`) and a confirmed `not_found` in the closed outcomes. Supported.
- **AIG1-12 (PO 22:10, from `cra` CGR-95, `lca` terms (i)-(iv)):** the design order is right: the stop itself is monitoring, and the list replaces a hand search through every record with a derived worklist; no assignment, no deadline, no person column; NAVORA sets no clinical rule (re-check duty UNKNOWN, Clinical Owner). Supported, with AUT-23 on its exit.
- **AIG1-7 small-team note (PO 22:10, from `lca` 20:40):** suppressing a cell that would point to one confirmer is a data-protection precondition; costs no step. Supported.
- **Pilot precondition (D-9 employee information names confirmations and the look-back purpose):** a legal duty (`lca`, prior information); not administration for a nurse; not challenged.
- **OBS1-C1 delivered (#688, 0096, ADR-119):** authorship and signer columns read only through the per-visit functions; narrows reads, no step added. Supported, as in review 11.
- **ADM2-C1 delivered and ADM2-C2 (PO 22:10, from `lca` D-32):** the push claim re-checks `push_active` and the deletion runs on the existing send cycle, so an ex-member's endpoint no longer waits for an administrator to open a page. This removes a person's task from a data-protection duty (eliminate through a rule). Supported.
- **CGR-96 (#693, two `/field` cards for one moved visit in one e2e attempt):** root cause UNKNOWN; no workflow step to review. If it is a product defect, a duplicate visit would cost the team a phone round and a billing correction; the remedy (pgTAP proof) is Engineering's. Not a finding.

### 2 AI readiness of delivered items
- Nothing merged since review 11 proposes, drafts or ranks. 0096 is a read restriction and a deterministic sweep; no ledger entry is needed.
- **AIG1 (claimed, not built), §8 check against the brief as it now stands:** suggestion ledger (AIG1-1, -2) PLANNED; provenance per value (AIG1-3) PLANNED; named confirmer read per value only (AIG1-11) PLANNED; no accept-all on listed fields (AIG1-5) PLANNED, with the look-back gap of AUT-23 (a); correction rate per agent and field (AIG1-7) PLANNED; stop rule (AIG1-8) PLANNED, **now with a recovery path (AIG1-12)**; evaluation on synthetic data PLANNED (pgTAP per criterion, synthetic seed only). Nothing IMPLEMENTED yet.

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | PLANNED; claimed by `eng` 23:07 on #536 (in progress, no PR read); brief now carries D-35 term 9 at table level (AIG1-11) and a stop look-back (AIG1-12). Open: AUT-23 |
| 0 | Per-entry provenance in clinical records | **IMPLEMENTED for observations including OBS1-C1** (#673, #688); drafts and their origin still OPEN |
| 0 | ASM1 built | PLANNED, not started |
| 1 | Employee information names confirmation records and the look-back purpose (D-9, `lca` 20:40, 21:45) | OPEN, owner (pilot precondition, added) |
| 1 | Real data may reach any test, pilot or AI path | blocked (owner precaution until D-1 is clarified; owner package required by D-35) |
| 1-3 | other conditions unchanged from review 1 | OPEN |

### 4 Findings closed
- None closed with delivery evidence. **AUT-22 (high):** adopted by the PO as **AIG1-11** (21:15), issue #686 closed by the PO; the finding stays OPEN until AIG1 is delivered with the AIG1-11 pgTAP block. AUT-21: adopted as UX2-26, not delivered. AUT-14, AUT-15, AUT-17, AUT-19, AUT-20: unchanged.

### 5 Waiting for the PO
- **AUT-23 (medium):** (a) one-by-one re-confirmation on the look-back list, best placed before the first AIG1 PR (`eng` claimed 23:07); (b) the "überholt" exit, after the `cra` / Clinical Owner answer on superseded values.
- AUT-19, AUT-20 as in review 9; AUT-21 delivery of UX2-26; AUT-22 delivery with AIG1.
- Bottleneck map refresh: due 2026-11-03 (weekly); candidates unchanged (onboarding contract to first visit, P-28, P-32).

---

## 2026-10-29 20:20 CET · aia review 11: OBS1 delivered and accepted (#673, PO 19:40) reviewed; AUT-21 adopted as UX2-26; AUT-22 (high: AIG1 keeps the per-value confirmer selectable by direct query); D-1 precaution added to stage tracking

**Read:** `recovery/main` at `a968727`:
- merged since review 10: #660 (reviews 9 and 10), #670, #672, #678, #681, #683 (PO 14:35 to 19:40), #674, #679, #682 (`lca` 16:05, 17:00, 18:40), #675 (`uxa` 16:10), #677 (PO, owner D-1 precaution), **#673 (OBS1, migration 0095, ADR-118, merge `1fa6f26`)**;
- open: #685 (`uxa` 19:50), `cra` #680 (17:30, CGR-94) and its chain; `eng` on #536: OBS1-C1 with ADM2-C1 first, **AIG1 in the next run(s)**;
- briefs changed: OBS1 (OBS1-4 wording, OBS1-7, acceptance with OBS1-C1, OBS1-C2), UX2 (UX2-23 wording, **UX2-26 from AUT-21**, UX2-27); D-1 (owner precaution: no real client data for tests or pilot until D-1 is clarified; no repository migration on the live project before the review result), D-23 (`lca` re-check behind OBS1-7); AIG1 unchanged since 2026-10-27 18:10.
- No open issue was labelled `automation` before this run.

**Nothing below is a measurement.** I ran no tests; CI states are as the PO reports them.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-22 | Every later assisted step (PLAN3 day plan first): the confirmer of a proposed value, i.e. every nurse who uses an assistant | **AI readiness of an approved item before build, not a challenge of a step.** PLANNED (AIG1 approved 2026-10-27, unchanged since 18:10; next after OBS1-C1): AIG1-2 and AIG1-3 store per value the confirmer and the outcome (`confirmed`, `corrected`, `rejected`) with time; AIG1-7 forbids a per-person **reader**. No criterion says who may **select the rows themselves** through the table API. D-35 `lca` term 9: the per-value confirmer is read per value or through the AUD1 purpose reader only, never aggregated per person (ArGV 3 Art. 26); not in any AIG1 criterion. Today's `lca` 16:05 finding on OBS1 (team-wide table select → per-person filter by direct Data API query; now OBS1-C1, a separate retrofit PR that rewrites pgTAP 016, 026, 049) shows the same shape. Effect on care time: if a nurse's accept/correct pattern can be listed, the safe behaviour is to avoid the assistant or accept unchanged (automation bias, H-20), so the administrative gain of every later agent is at risk. Size: UNKNOWN (no agent built) | **rule, built in from the start:** add one AIG1 criterion (e.g. AIG1-11): confirmer and outcome columns of the ledger and confirmation tables not selectable by `authenticated` (mechanism Engineering's, e.g. column grants as 0070, RLS3-4); "bestätigt von" read per value through the record's own function (AIG1-3 line) and through the AUD1 purpose reader; AIG1-7 stays the only aggregate, without a person key; `READ_PATHS.md` lists the columns under RLS3-4 and the pgTAP 071 list fails on an unlisted reader. No added step for anyone; equal safety (accountability per value is kept) | L | stage 0 (precondition of every later stage); PO (brief amendment before build), `lca` (term 9 reading), `eng` (mechanism); no clinical content | pgTAP: direct select of confirmer/outcome → 42501; the record function still returns "bestätigt von" per value; 071 list extended. After go-live, per team only: AIG1-7 correction share per agent and field (a share drifting only to "confirmed unchanged" is a warning sign, read per team, never per person) | high | #686; one comment on #536 |

**Briefs and items reviewed without a new finding:**
- **OBS1 as built (#673, 0095, ADR-118), challenge test:** the marker is set by an insert trigger; the nurse types nothing; the screen adds one `info` line per affected observation ("Qualifikation war beim Schreiben nicht erfasst", not red); nothing is refused, routed or counted. The handover now answers "who wrote this?" without a phone round. Added administration: none. Supported, as in review 10.
- **OBS1-C1 (= OBS1-7, per-visit read paths):** narrows reads only; no step for a nurse or administrator; supported. It is also the template for AUT-22.
- **OBS1-C2 (`cra` CGR-94):** of the three ways, `eng`'s statement in the deploy record ("no observation between 0091 and 0095") is the leanest and changes no screen; the derived marker or the neutral line "Qualifikation beim Schreiben nicht bekannt" only where that statement cannot be made. Patient-safety and accuracy control (DSG Art. 6 Abs. 5, `lca` 18:40); not administration; not challenged.
- **UX2-26 (PO 15:40, from AUT-21):** taken in as proposed (same card, existing command, not preselected, "Später", the gap visible in the admission list). Supported.
- **UX2-23 wording (`uxa` 16:10):** one confirming step on two rare administrator switches, in place, focus moved; supported (review 10).
- **UX2-27 (one author label):** removes a member code from the handover; supported.
- **D-1 owner precaution and its explicit default (PO 17:00, 19:15):** no real client data for tests or pilot runs; no migration on the live project before the review result. A data-protection precondition, not administration; recorded in stage tracking below.

### 2 AI readiness of delivered items
- Nothing merged since review 10 proposes, drafts or ranks. The OBS1 marker is a deterministic fact fixed at write time (no ledger entry needed).
- **Per-entry provenance in clinical records is now IMPLEMENTED for observations** (author per observation in the handover and in new report snapshots; signed snapshots unchanged; per entry only, residual table read closed by OBS1-C1). The §12 control for later documentation drafts (the confirmer is the author; draft origin a separate per-entry fact) can build on it unchanged.

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | PLANNED; *Next up* 1 after OBS1-C1 (`eng` #536); not started. **Missing in the brief:** D-35 term 9 at table level (AUT-22, #686) |
| 0 | Per-entry provenance in clinical records (§8 "provenance per value") | **IMPLEMENTED for observations** (OBS1, #673); OBS1-C1 PLANNED; drafts and their origin still OPEN |
| 0 | ASM1 built | PLANNED, not started |
| 1 | Real staff or client data may reach any test, pilot or AI path | **blocked additionally** by the owner precaution of 2026-10-29 until D-1 is clarified (documented review, result recorded); besides the new owner package D-35 requires (provider, region, contract) |
| 1-3 | other conditions unchanged from review 1 | OPEN |

### 4 Findings closed
- None. **AUT-21 (medium):** adopted by the PO as **UX2-26** (15:40; may ride with UX2-22/UX2-23); stays OPEN until delivered. AUT-14, AUT-15, AUT-17, AUT-19, AUT-20: unchanged.

### 5 Waiting for the PO
- **AUT-22 (high, #686):** answer before AIG1 build starts (one criterion and one pgTAP block now instead of a later OBS1-C1-style retrofit).
- AUT-19, AUT-20: as in review 9. AUT-21: delivery of UX2-26.
- Bottleneck map refresh: due 2026-11-03 (weekly); candidates unchanged (onboarding contract to first visit, P-28, P-32).

---

## 2026-10-29 14:55 CET · aia review 10: ADM2 merged (#647) and OBS1 approved (PO PR #670) reviewed; AUT-21 (onboarding: the qualification is a second administrator step in another place); OBS1 supported

**Read:** `recovery/main` at `064a6c0`:
- merged since review 9: #647 (ADM2 incl. ADM2-15 (c) and ADM2-16, migrations 0091, 0092, 0094, ADR-115, ADR-117; merge `1cc31d4`, CI green on head `eccf343` as reported by `eng` 14:35), #653, #655, #657 (`uxa` 11:53), #658, #659, #661, #663 and #667 (`lca` 09:45, 13:57), #664, #665 (PO 10:15, 12:15), #668;
- open: #670 (PO 14:35: ADM2 accepted with ADM2-C1; **OBS1** approved, *Next up* 1 ahead of AIG1; G-23 extended, G-24 new; read at its branch head), `cra` #666 (13:40, CGR-93) and its chain, this PR #660 (review 9; merge conflict in `JOURNAL.md` resolved by merging `recovery/main` in, both entries kept);
- code: `set_member_qualification` (0018, patched 0046; organisation `admin` only, free-text reason 3-300), `src/app/(protected)/admin/admission-section.tsx` ("Vertrag erfassen", shows "angegeben: <Qualifikation>" and the sentence "Die Qualifikation setzt die Administration wie bisher beim Mitglied"), `admin-client.tsx` ("Qualifikation fehlt", "Qualifikation ändern" on the member entry), 0094 (`qualification_missing`, one audit row per refusal).
- No open issue is labelled `automation`.

**Nothing below is a measurement.** I ran no tests; CI states are as read through the API or as other roles report them.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-21 | Onboarding: a colleague the team admitted (ADM2) starts working (organisation administrator; the team waiting for her) | **Challenge of the form, never of the gate.** The qualification gate has a clear patient-safety benefit and stays (ADM2-6, ADM2-16, D-29 verification with the owner). **IMPLEMENTED since #647:** after the team admits, the administrator records "Vertrag erfasst" on one card, which shows the claimed qualification as "angegeben" and tells her to set the qualification elsewhere; she must then open the member's entry in another section ("Qualifikation fehlt"), choose "Qualifikation ändern", pick the value and type a reason. Until she does, ADM2-16 refuses the new colleague every depart, start and complete (`qualification_missing`), planning, take and cover refuse her as responsible (ADM2-6), and the team keeps covering her share. **Added steps:** a second navigation and a second form for one administrator act that belongs to the same sitting; dead time between contract and qualification with no owner and no signal to anyone. Length of that gap and refusals per admission: UNKNOWN (no pilot data) | **simplify (same command, same place) and monitor; no new rule:** (1) after a successful "Vertrag erfassen" the same card offers the **existing** `set_member_qualification` for that member and team: the claimed value is shown beside the choice, **not preselected** (an explicit choice, no accept-all; verifying it stays the administrator's act under D-29), reason as today; skipping it is allowed. (2) The admission list keeps such a member under "Vertrag erfasst, Qualifikation fehlt" until it is set, so the gap has a visible place (the existing "Qualifikation fehlt" fact, no new field). Equal safety: same actor, command, check, audit row and refusals; nothing sets a qualification without the administrator's own choice | L (administrative record; the qualification value itself stays the employer's verified fact, D-29) | stage 0; PO (UX2 or with ADM2-C1), `uxa` (card layout), `lca` only if D-29 changes who verifies | per organisation and month: median days from "Vertrag erfasst" to qualification set (target: same day); `qualification_missing` refusals per admitted member in her first 14 days (target: 0); admissions where the team still covered visits because the newcomer could not perform. Never per person | medium | – (report and one comment on #670) |

**Briefs and items reviewed without a new finding:**
- **OBS1 (PO 14:35, #670, *Next up* 1), challenge test:** the marker is derived at write time from a recorded fact (`private.actor_may_perform_visit`); nobody types it, no observation is refused, routed or ranked by it, and the author line removes the phone round "who wrote this?" in the handover. Added administration for a nurse: none; one read line per observation. Patient-care benefit shown (the reader knows whose observation she relies on and whom to ask; `lca` reads authorship as a ZH GesG § 13 duty). Supported. The OBS1-6 `lca` read is a legal check of our own process, not a nurse step; not challenged. The two AN2 measures are team-level counts; supported.
- **OBS1 and AI readiness (forward, no finding):** OBS1 builds the first per-entry provenance in clinical documentation. Recorded as a control in AI Operating Model Review §12: when a later stage lets an agent draft an observation or report text (A-catalogue documentation drafts, D-35 stage 1 or later), the author shown is always the confirming person, and the draft origin is a separate per-entry fact beside it, in the same line; an agent is never shown as an author, and the origin is never a per-person list or count (RLS3-4). Engineering's OBS1-1 choice (column vs derivation) is theirs; nothing in OBS1 needs to change for this.
- **ADM2-C1 (push subscriptions deleted by the first sweep after an automatic access end):** a deterministic sweep instead of a person's task; supported.
- **UX2-22 (hide refused field controls for a member without a recorded qualification):** removes taps that are always refused; supported, and with AUT-21 the state it hides should rarely last more than a day.
- **UX2-23 (one confirming step before switching team admission and before "Vertragsende entfernen"):** adds one tap to two rare administrator commands; the second keeps a person's access after her contract end (data protection), so the form is proportionate. Supported; not challenged.
- **UX2-24, UX2-25, PO challenge 12:15 ("a screen offers a control the server always refuses"):** supported; the PO's general rule is the screen-side twin of AUT-21 (the place of action shows the state and the next step).
- **ADM2 accepted (ADR-115 deviations, ADR-117 deviation 1):** `record_no_show` by a member without qualification not refused: supported (refusing it would hide a missed visit from the team and OPS1/SIG1).

### 2 AI readiness of delivered items
- Nothing merged since review 9 proposes, drafts or ranks. ADM2's consent count (`least(2, n)`) and contract end are deterministic rules; ADM2-16 is a refusal; no ledger entry is needed.
- ADM2-15 (c) ("Fall öffnen" on each successor item) is the first IMPLEMENTED case of the §12 control "an item that asks for an action links to the place of action".

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | PLANNED; now *Next up* 2, behind OBS1 (#670, open); not started |
| 0 | ASM1 built | PLANNED, not started |
| 0 | Per-entry provenance in clinical records (§8 "provenance per value") | PLANNED for observations through OBS1 (author and marker per entry); drafts and their origin still OPEN |
| 1-3 | unchanged from review 1 | OPEN |

### 4 Findings closed
- None. **AUT-20 (medium):** adopted into hypothesis P-30 by the PO (09:10); stays OPEN until the split count is part of a brief's measures. **AUT-19 (medium):** OPEN, waits for UX2-17. AUT-14, AUT-15, AUT-17: unchanged.

### 5 Waiting for the PO
- **AUT-21 (medium):** qualification offered on the "Vertrag erfasst" card, and the gap kept visible, before G-23 if possible (it decides whether a team-admitted colleague can work on day one).
- AUT-19, AUT-20: as in review 9.
- Bottleneck map refresh: due 2026-11-03 (weekly); onboarding (contract to first visit, AUT-21) added as a candidate next to P-28 and P-32.

---

## 2026-10-29 08:25 CET · aia review 9: AUT-18 closed (#655 merged); P-30 reviewed (AUT-20, the existing uncovered-visit monitoring reaches Operations, not the team); ADM2 answers and ADM2-15 (c) supported

**Read:** `recovery/main` at `dcd5ffa`:
- merged since review 8: #627 (my review 8), #633 (VIS1 follow-up, `35b5a96`), #637, #640, #641, #642, #643, #645, #648 (`lca` 05:42, D-37), #651 (PO 06:10), #653 (issue #650), #655 (VIS1-10, `eng`, ADR-116, migration 0093);
- open: #659 (PO 08:15: VIS1-10 met, acceptance waits for the `cra` VIS1-7 gate on #655; ADM2-15 (c) from `uxa` UXR-42), #658 (`eng`, #655 merged before the `cra` gate, deviation recorded), #657 (`uxa` 07:50), #647 (ADM2 draft), `cra` #646, #639 and older;
- code: `move_visit_to_today` (0093) and `field-client.tsx` (ADR-116 point 3); `visit_uncovered` (0044 header, CR-049) and its delivery rule (SIG1, 0060 header).
- CI on `dcd5ffa` as read through the API at about 08:22: app, db, ui-screenshots green in both runs; e2e green in one run, in progress in the other. No open issue is labelled `automation`.

**Nothing below is a measurement.** I ran no tests.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-20 | Coverage: a visit released by an absence or a move waits without a responsible member (team; PO hypothesis P-30, 03:10) | **Comment on P-30 (no build).** P-30's next step, if pilot data show ownerless visits at start, is a PLAN3 criterion that **proposes a named owner** (agent at the edge, AIG1 confirm). **Evidence that monitoring already exists (IMPLEMENTED):** the derived exception `visit_uncovered` exists exactly while a visit is planned, nobody is responsible and it is not covered (0019, 0038, 0044, CR-049; P2, 24 h window, PROVISIONAL until D-28) and closes only with its cause. At P2 it is pull-only and shown on OPS1 (`src/features/operations/`), the Operations role's screen; SIG1 (0060) pushes it to every present member of the owning team only when an organisation raises it to P1. So by default the one signal about the team's own coverage gap reaches the central role, while the team has the "Offen im Team" list it must remember to read (P-30's premise). Effort and frequency: UNKNOWN (no pilot data) | **monitor before agent, design order kept:** (1) P-30's count also splits takes made after the exception appeared on OPS1 (Operations acting for the team) from takes by the team (list, VIS1-11 notice, later PLAN3), so the pilot shows whether coverage is being centrally dispatched; (2) if ownerless-at-start is material, the first remedy asked is the **existing** `visit_uncovered` delivered to the owning team (SIG1 recipients, no new rule, no new threshold): its priority and window are a D-28 question for `cra` and the Clinical Owner, never set by `aia` or the PO; (3) only if that is not enough, a PLAN3 owner proposal, with the controls in AI Operating Model Review §12 (fixed candidate order shown with its reason; a person who does not take the visit leaves no trace about her; correction rate per agent and field at team level only; responsibility only through `take_open_visit` and her own tap) | L (responsibility under an existing rule; priority of the signal is H-adjacent and stays with D-28) | stage 0; PO (P-30 measure wording), `cra` and Clinical Owner (D-28 priority and window), `uxa` if the team view changes | per team and month: released visits; median time from release to `taken`; share ownerless at visit start (target: 0); share of takes made by Operations after the OPS1 exception versus by the team | medium | – (report only; no open PR or issue carries P-30) |

**Briefs and items reviewed without a new finding:**
- **ADM2 PO answers (06:10):** (1) a team with no other active member admits on the proposal: supported; a consent nobody can give would return every founding nurse to an administrator (a hierarchy step) with no safety gain, since qualification (ADM2-6) and the employer's contract record still gate care. (2) decline = withdrawal: one outcome less to model; supported. (3) an admitted proposal without "Vertrag erfasst" lapses after 14 days with its candidate data deleted: a deterministic sweep instead of a person's reminder, and data minimisation; supported. The pilot count by number of consents is team level.
- **ADM2-15 (c) (PO 08:15 in #659, from `uxa` UXR-42, issue #656):** the successor item links to the case card and the card shows its reference. This removes a search and a phone call ("which case is that?") and adds one secondary line, not a field anyone fills; the benefit is shown (the CGR-72 remedy can be acted on). Same pattern as AUT-19. Supported, and the PO's general rule ("an item that asks for an action links to the place of action") is taken into §12 of the AI Operating Model Review as a control for every agent proposal.
- **PO scope rule (04:10):** after `changes-requested`, only patient-safety findings enter the capability; the rest go to UX2 or a later brief. This cuts review-driven engineering and `cra` cycles, which is administration of our own process. Supported; `aia` follows it (AUT-20 names no VIS1 criterion).
- **P-31 (night shift vs calendar day) and P-32 (a team divides itself):** both measure first at team level and keep the record and responsibility rules where they are (DAY-1; `cra` on a responsibility transfer). P-32 is a care-graph elimination candidate (cases move with primary nurse and deputy in one command instead of re-entry); taken into the bottleneck map refresh (due 2026-11-03) under team self-organisation.
- **#655 (VIS1-10):** see §4. ADR-116 "Not done": a midnight tolerance and past-dated field actions stay UNKNOWN for the Clinical Owner (CGR-87 (3)); `aia` proposes none.
- **#658, #657:** process and UX notes; no nurse step added.

### 2 AI readiness of delivered items
- #655 adds no proposal, draft or ranking: the re-derived times are the VIS1-3c deterministic default, and the re-offer shows the database's value for one more confirm. It is the first IMPLEMENTED case of the §12 control "the stored value is the value the confirmer saw" (refusal `day_changed`, one audit row, nothing changed; pgTAP 093 as described in ADR-116, CI as read above).
- Nothing merged since review 8 proposes, drafts or ranks; no ledger entry is needed.

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | PLANNED, *Next up* after ADM2 (ADM2 in build, draft #647); not started |
| 0 | ASM1 built | PLANNED, not started |
| 1-3 | unchanged from review 1 | OPEN |

### 4 Findings closed
- **AUT-18 (low):** closed. Evidence: adopted into VIS1-10 (PO 03:10), built in #655 (merged `dcd5ffa`; ADR-116 point 3: on `day_changed` the confirmation stays open with the UXR-39 sentence, the database's today, times re-derived by VIS1-3c and the typed reason kept; reload only as fallback); the PO's 08:15 review (#659, open) marks VIS1-10 met. The `cra` VIS1-7 gate on #655 is still pending; if it returns VIS1-10, `aia` reopens AUT-18 in a new section.
- **AUT-19 (medium):** stays OPEN. Adopted as VIS1-11 / UX2-17 (label "Übernehmen", UXR-38); not in #655 (ADR-116 deviation 3), so it waits for UX2.

### 5 Waiting for the PO
- AUT-20 (medium): P-30 measure split by who took the visit (team or Operations), and the existing `visit_uncovered` delivered to the team (D-28 priority, `cra`) before any PLAN3 owner proposal.
- AUT-19 (medium): built with UX2-17.
- AUT-17 (low), AUT-14 (medium), AUT-15 (low): unchanged; D-38 frozen, nothing written about it.
- Bottleneck map refresh: due 2026-11-03 (weekly), with P-28 (window instead of a fixed day) and P-32 (team split) as candidates.

---

## 2026-10-29 02:45 CET · aia review 8: AUT-16 closed (#624 merged); VIS1-10 and P-29 reviewed (AUT-18, AUT-19); no item proposes, drafts or ranks

**Read:** `recovery/main` at `6d3eb34`:
- merged since review 7: #624 (VIS1, `5d85b8f`, CI green on `30cbde1` as read by the PO), #625, #630, #632 (PO 22:15, 23:15 `changes-requested`, 00:15: VIS1-3c to VIS1-3g, VIS1-8, VIS1-9; hypotheses P-27, P-28, P-29), #629 (`uxa` 22:00);
- open: #633 (`eng`, VIS1 follow-up, read at head `ae3e98e`: `field-client.tsx` released notice, `rules.ts`), #640 (PO 02:15: issue #638 placed as VIS1-10; read at head `307bca3`), #637 (`eng`, e2e run-day guard, #635), #639 and #628 (`cra`), #634 (`uxa`), this PR #627 (my review 7; `db` red on `e0c5208` in pgTAP 079 test 44, the known intermittent failure #399 / CGR-86; continued here, not a second PR);
- code: `take_open_visit` and `team_open_visits` (0046), `absence-section.tsx` (the only caller of `takeOpenVisit`), `reschedule_visit` release path (0056).
- No open issue is labelled `automation`.

**Nothing below is a measurement.** I ran no tests; CI states are as read through the API.

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-18 | Visit: "Heute machen" on a page opened before midnight (nurse at the door at night, `/field`) | **Challenge (form, not existence) of VIS1-10 (PO PR #640, open).** The benefit is shown and the control stays: the stored date must be the database's today and must not contradict the "Heute, <Datum>" the nurse confirmed (record integrity, value 2). **Added step:** on a refusal she reads a sentence, reloads `/field`, finds the card again, reopens "Heute machen" and re-enters what she had (VIS1-3c times are re-derived; the typed reason, VIS1-3b, is lost). Frequency UNKNOWN (page open across midnight; night visits) | **rule, leaner form at equal safety:** the refusal returns the database's day; the same dialog stays open with the new date shown ("Inzwischen ist der <Datum>"), the times re-derived by the VIS1-3c rule, the typed reason kept, and the confirm button enabled again. One more tap on the visible new value instead of a reload and a re-entry. Equal safety: the database still refuses any date that is not its today, the stored value is always the value shown at the last confirm (no silent replacement), the refusal audit row stays. Wording `uxa`; `cra` VIS1-7 gate as already set for VIS1-10. If not taken into VIS1-10, it fits UX2 | L (schedule fact) | stage 0; PO (VIS1-10 wording "reload" or "re-offer"), `uxa`, `eng` (ADR-113) | per team and month: count of `day_changed` refusals and share followed by a successful move of the same visit within 5 minutes (target: all, without a reload) | low | – (comment on #640) |
| AUT-19 | Visit: a move releases the visit because its responsible member is absent at the new time (nurse who moved it, `/field`; PO P-29) | **Comment on PO P-29 (no build, 00:15):** the PO reads "who becomes responsible" as a care-responsibility rule still to be set. **Evidence that the rule already exists (IMPLEMENTED):** `take_open_visit` (0046) lets a member of the visit's team take a planned, uncovered visit with nobody responsible, one tap, first wins, with the J3 qualification check `may_perform_visit`, an absence check at the visit's time and a `taken` row in `visit_plan_changes`. Today it is reached only from "Offen im Team" (`absence-section.tsx`), so after a released move the nurse at the door must scroll to that list, find the visit she just moved and tap again; #633 (VIS1-3d) shows the released notice (`attention`) with no action | **eliminate the search, no new rule:** the VIS1-3d released notice carries one outline action "Ich übernehme" that calls the **existing** `take_open_visit` for that visit, with its existing checks and refusals (`not_qualified`, `absent`, `already_taken` shown with the existing texts). Separate tap, never automatic: the move does not assign her, and nothing assigns without her own tap. P-29's AN1 count stays the way to see whether more is needed (e.g. a combined command); `aia` proposes none | L (responsibility under an existing rule; no clinical content) | stage 0; PO (now as part of VIS1-3d / VIS1-3f or UX2), `uxa` (position next to the notice), `cra` only if the action text or tone changes the VIS1-3d notice (VIS1-7 gate) | P-29 count (released moves started by the mover within 30 minutes) split by taken from the notice versus from "Offen im Team"; released moves still without a responsible member at visit start (target: 0) | medium | – (comment on #640) |

**Briefs and items reviewed without a new finding:**
- **VIS1-3c (UXR-30), VIS1-3d to VIS1-3g, VIS1-8, VIS1-9:** VIS1-3c removes a false `visit_overdue` alarm per early visit (a teammate's call saved; supported). VIS1-8 is a deterministic read, no tap (supported in review 7). VIS1-9 is the same rule on another write path; no person step. VIS1-3f and VIS1-3g are presentation. No administration added.
- **P-27, P-28 (PO challenges):** both are care-graph eliminations and `aia` supports measuring first. P-28 (a window instead of a fixed day for a weekly service) would remove every early-visit move at its source, which is where AUT-16, AUT-18 and AUT-19 all start; it needs a missed-visit rule for a window (`cra`, Clinical Owner, D-28: UNKNOWN). Taken into the bottleneck map refresh (due 2026-11-03) as a Planning candidate.
- **#637 (e2e run-day guard):** test infrastructure; no nurse step.
- **AUT-17 (low, placeholder on the move reason):** not in #633 (no placeholder in the diff). Stays OPEN; allowed, not required.

### 2 AI readiness of delivered items
- #624 (merged) prefills today's date and the card's times; #633 replaces the times with the VIS1-3c rule (next full 5 minutes, planned duration). These are deterministic defaults, not proposals, drafts or rankings; no ledger entry is needed. Nothing merged since review 7 proposes, drafts or ranks.
- **Forward control (AI Operating Model Review §12, extended):** "now" is the database's day; a stored value is the shown value, re-shown when the day changed (AUT-18); responsibility after a release only through `take_open_visit` and the person's own tap (AUT-19).

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | PLANNED, *Next up* after ADM2; not started |
| 0 | ASM1 built | PLANNED, not started |
| 1-3 | unchanged from review 1 | OPEN |

### 4 Findings closed
- **AUT-16 (medium):** closed. Evidence: VIS1-3b IMPLEMENTED in #624, merged `5d85b8f`; the PO's 23:15 review marks VIS1-3b met (`vis1.spec` 72-106: one confirmation on `/field`, existing `reschedule_visit`, the start its own tap); `cra` 22:00 (PR #628) VIS1-7 gate clear. The reason is typed, not prefilled (`cra` 21:30), accepted in review 7. The measure (moves to today from `/field` versus `/team`) becomes countable from the `moved` rows.

### 5 Waiting for the PO
- AUT-18 (low): VIS1-10 refusal re-offers the new date in the same dialog instead of a reload. Comment on #640.
- AUT-19 (medium): "Ich übernehme" on the released notice through the existing `take_open_visit`. Comment on #640.
- AUT-17 (low), AUT-14 (medium), AUT-15 (low): unchanged; D-38 frozen (rule 9), nothing written about it.
- Bottleneck map refresh: due 2026-11-03 (weekly), with P-28 as a Planning candidate.

---

## 2026-10-28 22:00 CET · aia review 7: AUT-16 adopted as VIS1-3b and built in #624 (open); `cra` keeps the reason typed; CGR-89 supported as a fact line; AUT-17 (low)

**Read:** `recovery/main` at `013b733`:
- merged since review 6: #622 (mine), #620 (PO 20:15: COORD6 accepted; VIS1 *Next up* 1 with VIS1-3a from UXR-29 and VIS1-3b from AUT-16, reason not prefilled until `cra`);
- open: #624 (`eng`, VIS1, ADR-111, migration 0089; read at head `2db589d`: `field-client.tsx` move dialog, `features/field/rules.ts`, ADR-111), #623 (`cra` 21:30: VIS1-3b prefill not confirmed, CGR-89; read at head `f6cafc6`), #614, #604, #589, #582 (contained in #623);
- No open issue is labelled `automation`.

**Nothing below is a measurement.** CI on #624 not read as passed; ADR-111 says vitest, typecheck, lint, build and Playwright were not run locally (CI decides).

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-17 | Visit: the reason for moving an early visit (nurse at the door, `/field`, VIS1-3b) | **IMPLEMENTED in open PR #624:** the dialog shows an empty, required `reason` textarea (3-300 characters, `field-client.tsx` at head `2db589d`) and a hint `MOVE_TO_TODAY_HINT` that explains the move ("… im Verlauf festgehalten …"), not what to write. `cra` 21:30 (#623) named a non-submitted placeholder ("Warum heute? z. B. Wunsch der Klientin") as an acceptable aid that keeps the J3 duty. Effort: one typed sentence per early visit, at the door; thinking about what is expected is the part a placeholder removes. Size UNKNOWN (no AN1 count of early moves yet) | **simplify:** a `placeholder` on the reason field asking *why today*, never submitted, never prefilled (`cra` answer kept). Rides #624 if `eng` touches the dialog again, otherwise UX2. Wording `uxa`; no reason list (that would be a reason catalogue, PO documentation rule with a Clinical Rule Register row first, `cra`) | L | stage 0; gate PO, `uxa` (wording) | AN1: per team and week, number of VIS1-3b moves and median time from opening the dialog to confirm (team level only, never per person) | low | none (low) |

### 2 Reviewed without a new finding
- **AUT-16 → VIS1-3b (PO 20:15) and `cra` 21:30:** adopted with one change: the reason is typed, not prefilled. **Accepted by `aia`, no challenge:** `cra` shows that the prefill ("Heute statt am <Datum> gemacht") only restates the `before`/`after` of the `moved` row (0056) and always passes the 3-character minimum, so the duty would be met by default and the only fact NAVORA does not already know (why) would be lost. A prefill there would have removed a step in form only. The rest of AUT-16 is built in #624 as proposed: one confirmation on `/field`, today fixed, card times prefilled and editable, the existing `reschedule_visit` with its checks, the start its own tap. **AUT-16 stays OPEN** until #624 merges with CI green and the `cra` VIS1-7 gate is clear.
- **CGR-89 (`cra` 21:30, advisory S2; for the PO to place):** the confirmation states, as a fact read from the plan, whether the client still has a visit planned on the date the visit leaves. **Supported from the automation side:** it is a deterministic read (no field, no tap, no rule, no level), and it puts at the door the one fact that otherwise someone would have to look up on `/team` afterwards. It is the eliminate-through-the-care-graph pattern. Whether a gap needs a replacement visit is the Clinical Owner's (UNKNOWN); `aia` proposes no signal or rule for it.
- **#624 otherwise:** no step added for a nurse beyond the brief. The refusal audit row (ADR-111 decision 2) is written by the database, not by a person. ADR-111 decision 4 confirms that a member of the visit's team moves it herself (no coordinator), as AUT-16 assumed.

### 3 AI readiness of delivered items
- #624 prefills today's date and the card's own planned times. These are copies of existing values, not a proposal, draft or ranking; no ledger entry is needed. Nothing merged since review 6 proposes, drafts or ranks.
- **Forward control (AI Operating Model Review §12, extended):** any proposed earlier move from PLAN3 or the day-order agent (AUT-5) shows the CGR-89 fact line too, so a confirmer never moves a visit off a date blind.

### 4 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | PLANNED, *Next up* behind VIS1 and ADM2; not started |
| 0 | ASM1 built | PLANNED, not started |
| 1-3 | unchanged from review 1 | OPEN |

### 5 Findings closed
- None (AUT-16 closes on the #624 merge).

### 6 Waiting for the PO
- CGR-89 placement (`cra`); `aia` supports it (§2).
- AUT-17 (low): placeholder on the reason field.
- AUT-14 (medium), AUT-15 (low): unchanged; D-38 frozen (rule 9), nothing written about it.
- Bottleneck map refresh: due 2026-11-03 (weekly).

---

## 2026-10-28 20:19 CET · aia review 6: VIS1 reviewed (AUT-16, the early visit as one confirmed move on `/field`); COORD6 and UX1 accepted; no item proposes, drafts or ranks

**Read:** `recovery/main` at `785278e`:
- merged since review 5: #607 (`eng` UX1 status), #608 (mine), #610 and #615 (`lca` 14:56, 17:41), #611 and #616 (PO 15:15, 16:15, 18:15), #613 and #618 (`uxa` 15:48, 19:48), #612 (COORD6, `eng`, ADR-110);
- open: PO #620 (`po/cycle-2026-10-28-2015`: COORD6 accepted, VIS1 *Next up* 1, VIS1-3a from UXR-29; read at its head), `cra` #614 (CGR-87, CGR-88), #604, #589, #582;
- briefs: VIS1 (new, approved 18:15, with VIS1-3a in #620), UX1 (accepted 15:15, conditions UX1-C1 to UX1-C3), UX2-14 to UX2-16;
- code: `reschedule_visit` (0012:133-134 team membership check; 0052 and 0056 patches), `src/features/team/commands.ts` (`rescheduleSchema`: date, start, end, free-text reason 3 to 300 characters), `src/app/(protected)/team/team-client.tsx` (the only screen that calls the move), `src/features/field/rules.ts` (`todayInZurich`, `fieldActions` without a date).
- No open issue is labelled `automation`.

**Changed since review 5:** VIS1 is a new approved brief (`cra` CGR-87, S1 before a pilot with real clients). COORD6 merged and is accepted in #620. UX1 accepted. D-38 is `awaiting-approval: owner` and frozen since 15:15 (rule 9): nothing below is written about the package itself.

**Nothing below is a measurement.**

### 1 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-16 | Visit: a nurse does a visit earlier than planned (nurse at the door, `/field`) | **Challenge (form, not existence).** VIS1 (approved; *Next up* 1 in #620) refuses depart, start, no-show and "not completed" on a visit dated after today, and asks the nurse to move it first. The patient-care benefit is shown and the guard stays: a future visit worked today masks a missed visit on its real date (CGR-87; H-01, H-05) and moves billable facts to a day without care. **Added step:** the move. Today the move exists only on `/team` (`team-client.tsx` → `rescheduleVisit`), where she enters a date, a start and an end time and a free-text reason of at least 3 characters (`commands.ts` `rescheduleSchema`), then returns to `/field` and starts. VIS1-3 / VIS1-3a give a link to that route; PO 20:15 reads `reschedule_visit` as open to any member of the visit's team (0012:134, Engineering confirms in the ADR), so no coordinator is needed. What remains is a screen change and three typed values per early visit, at the door. How often visits are done early: UNKNOWN (no event records it today; it will be countable once VIS1 lands, as moves to today) | **simplify (deterministic, no agent):** on the future-dated card the outline action is "Heute machen". It opens one confirmation on `/field` with the values prefilled: date today (Europe/Zurich, DAY-1), the planned start and end times as on the card (editable), and a reason text prefilled as "Heute statt am <Datum> gemacht" that she may edit. Confirm calls the **existing** `reschedule_visit` with its existing checks (ABS1-C4, ABS1-C5, CGR-35, audit and `moved` log row) and returns her to today's card, where "Einsatz starten" is now offered. No new command, no new permission, no combined "move and start" (the start stays its own tap, so the VIS1 guard is never bypassed). Equal safety: the same audited move, the same reason field, the same refusal paths. CGR-76 check: the control cited by CGR-87 (move first, with audit) is kept in full; only where it is entered changes. Whether a prefilled, editable reason meets the J3 reason duty: `cra` (UNKNOWN to `aia`). Gain: one screen change and two typed times per early visit; minutes UNKNOWN (estimate) | L (schedule fact; no clinical content) | stage 0; PO (whether VIS1-3a's link becomes this action, now or as a follow-up), `uxa` (form of the confirmation at 390 px), `cra` (prefilled reason text; VIS1-7 gate), `eng` (ADR: same command, no bypass) | number of visits moved to today from `/field` versus from `/team`, per team and month; share of those moves started the same day; overdue or missed signals on the original date of a moved visit (target: 0) | medium | – (comment on #620) |

**Briefs and items reviewed without a new finding:**
- **VIS1 guard itself:** a deterministic rule on a visit/schedule fact; no level, no tolerance coded (any tolerance is a Clinical Owner level, UNKNOWN). Supported: it removes a later correction (administration) and protects the signal chain. VIS1-6 keeps past-dated visits as they are, so a forgotten tap is still recordable; no new administration there.
- **VIS1-3a (UXR-29):** one sentence per future day instead of one per card; less reading, no step added. Supported.
- **COORD6 (merged #612, accepted in #620):** a check replaces a rule every agent had to remember. No step for any person. Consequence for `aia`: every later `aia` PR is checked against frozen packages by `agents-check`; this review writes nothing about D-38 for that reason.
- **UX2-14 to UX2-16:** colour, one error component, frame rule. Less to learn per screen; no workflow step added or removed.
- **UX1-C1 to UX1-C3:** test and string conditions; no nurse step.

**Answers placed on earlier findings (no change of severity):**
- **AUT-14, AUT-15:** `lca` 14:56: AUT-14 compliant with per-provider scoping (C's person sees an item only for clients whose choice and consent are recorded); AUT-15 compliant only if staff entries leave NAVORA on the person's own action (DSG Art. 28, OR Art. 328b, as cited by `lca`). Both conditions are now part of the proposals. Both stay OPEN; the package they relate to is frozen awaiting the owner.

### 2 AI readiness of delivered items
- Nothing merged since review 5 proposes, drafts or ranks (#612 is a repository check; UX1 parts are labels and states). Nothing to check against §8.
- **Forward control for PLAN3 and AUT-5 (added to AI Operating Model Review §12):** after VIS1, a proposal that a visit be done earlier is a proposed `reschedule_visit` (its date is a `record`-class field under AIG1-5, confirmed one by one), never a start; no agent and no shortcut starts a visit dated after today.

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | PLANNED. *Next up* 3 in #620 (after VIS1 and ADM2); COORD6 and UX1 no longer ahead of it |
| 0 | ASM1 built | PLANNED (*Next up* 4), not started |
| 1-3 | unchanged from review 1 | OPEN |

### 4 Findings closed
- None.

### 5 Waiting for the PO
- AUT-16 (medium): whether the VIS1-3 / VIS1-3a move link becomes a one-confirmation "Heute machen" on `/field` (same command), in VIS1 or as a follow-up; `cra` on the prefilled reason. Comment left on #620.
- AUT-14 (medium), AUT-15 (low): unchanged, with the `lca` conditions above.
- Bottleneck map refresh: due 2026-11-03 (weekly).

---

## 2026-10-28 14:41 CET · aia review 5: "designed from scratch" applied to the bottleneck map; D-38 T15 (b) readiness derived from the record (AUT-14); provider kit (AUT-15)

**Read:** `recovery/main` at `f6277ab`:
- merged since review 4: #587 (mine), #588, #591, #598, #602 (UX1 parts (d) and (g)), the PO cycles #590, #596, #601, #605, #606, `csa` #595, `uxa` #599, `lca` #600;
- open: `eng` #607 (UX1 delivered), `cra` #582, #589, #604 (not merged; read at head `ad18b4e` through the D-38 text that quotes it);
- README *Automation review* (new owner instruction "designed from scratch first", added by po 11:10), rule 9 (frozen packages bind every role); `STRATEGY.md` §8 (future-state model, `csa` 10:47); `CARE_OPERATING_MODEL.md` *Provider kit* (STR-19, P-25);
- briefs: COORD6 (new, approved), UX1-31 to UX1-33, UX2-12, WORK1-C5 (CGR-86); D-38 T15-T18 as of po 14:20 (unfrozen, `inputs-requested`);
- code: `src/features/team/rules.ts` (UX1-22 pointer), `src/features/push/rules.ts` (UX1-24 `allReachable`), `src/features/intake/rules.ts` (UX1-23), `src/features/field/todo.ts` (UX1-30).
- No open issue is labelled `automation`.

**Changed since review 4:** the owner's instruction (2026-10-28) now binds this review: start from "if we designed home care today", compare with current practice, then say eliminate, redesign, automate or replace. UX1 is fully merged (#598 `8d0e812`, #602 `f6277ab`; the register change is in #607, open). D-38 gained T15-T18. No delivered item proposes, drafts or ranks.

**Frozen packages (rule 9):** nothing written about any `awaiting-approval` package. D-38 is unfrozen (`inputs-requested`, po 11:10), so AUT-14 may address it.

**Nothing below is a measurement.**

### 1 The bottleneck map read from scratch (owner instruction 2026-10-28)

Reference: `STRATEGY.md` §8.1 (team owns its provider; coordination is a property of the record; one clinical language; machines propose, people decide; shared services without a headquarters; starting a provider is a product). The ranks of review 1 stand (estimate, ordinal); what changes is the verdict where the from-scratch model asks for more than an improvement.

| Rank (review 1) | Step | Improvement view (review 1) | From scratch (§8.1) | Changed verdict | Status |
|---|---|---|---|---|---|
| 1 | Travel and day order | day-order rule agent (AUT-5) + team geography | a neighbourhood team serving contiguous municipalities makes travel short by design; a route proposal only optimises the remainder | **replace first** (team geography through J2 matching and D-11), **automate second** (AUT-5). The team-level AN1 travel share is the test of both | PLANNED (AUT-5); geography OPEN (`csa`, D-11) |
| 2 | Documentation per visit | simplify, risk-based countersign, dictation later (AUT-4) | the record is written by doing: the care-plan items performed are the proof of delivery, and prose is needed only for what deviated or what the next nurse must know | **replace** "one free-text report per visit" with documentation by exception (P-2 in AUT-4), then dictation (A7, stage 2) only for the exceptions. Blanket countersign: **replace** with risk-based review (D-10, `clinical`). What a report must contain is the Clinical Owner's (UNKNOWN); this changes the form, not the duty | OPEN (D-10, G-1); A7 PLANNED stage 2 |
| 3 | Orders, referrals, relatives | eliminate by structured order and referral (AUT-6) | external actors are nodes of the record; nothing is phoned to be re-typed | unchanged: **eliminate** (AUT-6); waits on owner decisions D-22, D-9, D-3, not on build | OPEN |
| 4 | Who takes which visit | PLAN3 proposal (AUT-1) | no scheduling role exists | unchanged: **eliminate** the role; PLAN3 is the means | PLANNED (*Next up* 7) |
| 5 | Assessment → care plan | side-by-side view, import later (AUT-2, AUT-13) | one clinical language: the assessment is the source of the plan; nothing is typed twice | unchanged: **redesign** (ASM1, D-37); import (AUT-13) | PLANNED |
| 6-7 | Working time, status taps | simplify (AUT-8, AUT-7) | working time is a by-product of visits, confirmed | unchanged (WORK1 IMPLEMENTED; AUT-8 open with `lca`) | IMPLEMENTED / OPEN |
| 8-11 | Billing prep, referral pull, quality, self-organisation | eliminated or in progress | coordination is a state of the record | unchanged | IMPLEMENTED / PLANNED |
| **new** | **Founding a team's provider and moving to it** (team, its future Leitung Pflege; one-off per team, but months of work) | not in the map (D-38 was a partnership question) | **starting a provider is a product** (§8.1.6): a kit, with the readiness facts read from the record | **replace** a founding project with the provider kit (STR-19, po 11:10); **automate** the parts that are facts NAVORA already holds (AUT-14, AUT-15) | PLANNED (kit as documents); OPEN (AUT-14, AUT-15) |
| **new** | **Night and weekend on-call across teams** | not in the map | a contracted service shared by team-owned providers (§8.1.5) | no proposal: depends on P-24 (one Leitung Pflege or on-call service for several providers: UNKNOWN, `lca`, Zurich adviser) and D-3 (COVER1 off) | UNKNOWN |

**Why the new row matters for direct care time:** every hour a nurse spends assembling a licence file, a readiness list or a transfer checklist is taken from visits or from her own time; under D-38 it would be repeated per team unless the kit makes it a one-time product (P-25: second team at most half the time). Minutes: UNKNOWN until a first transition (estimate only).

### 2 Findings: new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-14 | Provider transition: proving the eight T15 (b) safety kinds before a client moves (team, both Leitungen Pflege, Clinical Owner) | D-38 T15 (b) (po 14:20 from `cra` 13:40) names eight kinds of safety measure; how they are shown to be met is not stated, so by default it becomes a compiled checklist per team and per cut-over date. Five kinds already exist as states NAVORA records: (2) an open safety signal without a named taker (`safety_signals.taken_by`, 0060/0063); (3) P1 reach outside the app (`allReachable`, `src/features/push/rules.ts`, UX1-24, IMPLEMENTED); (5) order validity on a date (`cases.medical_order_valid_until`, order alerts, 0024:426, :495); (6) qualification (`private.required_qualification`, 0017:301; `set_member_qualification`, 0018); the returned-report part of (2) (F6R). Not in the record: (1) a responsible provider per client and date (no provider entity; UNKNOWN for `eng`); (4) export (T2, T18 (e), not built); (7) rule adoption (T13, not built); (8) open `cra` S1 findings (a report fact, not data). Challenge duty: no administration is added yet; this finding keeps it that way. The control itself is a patient-safety precondition and stays | **automate (deterministic, no agent):** when the transition is briefed, the readiness for each kind is a read of the record for the moving clients and the cut-over date: a team-level list of the items that still block, each with the existing link to act on it, and the same list for every later team (kit, STR-19). No level, threshold or pass mark is set by the view: levels are the Clinical Owner's (G-1, UNKNOWN); the view shows counts and items, the Clinical Owner or a Leitung Pflege states that the level is met. Kinds (1), (4), (7), (8) stay manual until their data exist; each is named as manual in the view, never shown as met. Gain: one compiled checklist per team transition (and re-checks per postponed date) becomes a read; minutes UNKNOWN (estimate) | L (shows recorded states; no clinical content of its own) | stage 0; PO (whether to brief), `cra` (that the view shows kinds without a level and that no kind is shown as met without data), `eng` (kind (1): how a provider per client and date is recorded), `lca` (the partner's Leitung Pflege reads C-side items only within the D-12 processor scope) | hours from "Clinical Owner's levels set" to "readiness confirmed" per transition; number of kinds checked by hand per transition (target: four, falling as (1), (4), (7) gain data) | medium | – (comment on #545) |
| AUT-15 | Provider kit: C's licence file and set-up (future Leitung Pflege, team) | STR-19 (po 11:10): every transition document is written as a reusable kit; nothing built; no template states a legal or tariff rule not confirmed by `lca` and the adviser. Several entries a licence file and a processor agreement need are facts NAVORA already holds or will hold: the team roster with qualifications (0018), the named Leitung Pflege and deputy (T18 (b)), the rule-adoption record (T13, T18 (d)), the processor-agreement parties and data categories (T18 (c)). Which entries the Zurich licence file requires: [Z1] as read by `lca` 11:55; the full list is UNKNOWN to `aia` | **automate later (deterministic assembly):** the kit's templates mark each entry as (a) a fact read from the record, (b) a team decision, or (c) text `lca` or the adviser confirmed; only (a) is filled from the record, as a draft the future Leitung Pflege confirms entry by entry. No AI drafting of legal text; an AI draft of any part waits for a D-35 stage that allows it and `lca`. Staff data in a licence file is personal data: `lca` first. Gain: the team does not re-type its own roster and roles into each document; minutes UNKNOWN (estimate) | L | stage 0 (deterministic); PO (only when the kit is built), `lca` (which staff facts may leave NAVORA into a licence file, to whom) | P-25 (consent decision → C's admission, first versus second team) | low | – |

**Briefs and items reviewed without a new finding:**
- **COORD6 (approved, *Next up* 2):** a deterministic check replaces a rule that every agent had to remember. It removes coordination work (value 5) without adding a step for any person; it is the pattern §8.1.2 asks for, applied to the agents. Supported.
- **WORK1-C5 (CGR-86):** a privacy control (WORK1-5 keeps the working day the nurse's own). Not administration; no challenge. It does matter for AUT-9: a team-level correction share for WORK1 must not be read while the test that guards D-23 term (b) is red at random.
- **D-38 T16 (stop and lift):** any member may pause a date without asking anyone, and the current provider keeps visiting: team autonomy at no care cost. The single person who lifts is already named as a gap by the PO (deputy for the Clinical Owner, G-1); `aia` agrees and adds nothing.
- **D-38 T15 (a), (d), (f), T17, T18:** legal and financing terms; no workflow step for a nurse beyond what AUT-14 and AUT-15 cover.
- **UX1-22 (merged):** a list entry that only repeats an open P1 card shrinks to one pointer line, fail-safe to the full entry. Less reading per safety situation, deterministic, no ranking. **UX1-23, UX1-24, UX1-30 to UX1-33, UX2-12:** wording, colour, focus and headings; no workflow step added or removed.

### 3 AI readiness of delivered items
- Nothing merged since review 4 proposes, drafts or ranks (UX1 parts (d), (g) are labels, focus, a fail-safe dedupe and a reach status). Nothing to check against §8.
- WORK1 stays outside the register (AUT-9, low); see WORK1-C5 above.

### 4 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | PLANNED. UX1 merged in full (#598, #602; register update in #607, open). AIG1 is *Next up* 4, after COORD6 and ADM2 |
| 0 | ASM1 built | PLANNED (*Next up* 5), not started |
| 1-3 | unchanged from review 1 | OPEN |

### 5 Findings closed
- None.

### 6 Waiting for the PO
- AUT-14 (medium): whether D-38 T15 (b) is shown by a read of the record when the transition is briefed; `eng` on kind (1). Comment left on #545.
- AUT-15 (low): for when the provider kit is built; `lca` on staff facts in a licence file.
- Bottleneck map refresh: due 2026-11-03 (weekly); the from-scratch reading above is part of it.

---

## 2026-10-28 08:20 CET · aia review 4: AUT-13 import conditions from `cra`; UX1-30, UX2-10, UX2-11 reviewed; no new finding

**Read:** `recovery/main` at `221d4ae`:
- PO 02:10 (#578), 04:10 (#581), 06:10 (#583): ASM1-1 period storage; UX1-28 (d)-(e); UX1-30; UX2-10; UX2-11; the PO challenges on returned reports (04:10) and on AUT-13 (06:10);
- `eng` #574 merged (`93f7423`, ADR-106: UX1-18 axe `color-contrast`, UX1-27 `FOLLOWUP_HEADING` in `src/features/field/todo.ts`);
- `uxa` 03:50 and 07:50 (#580, #586);
- `cra` 05:30 on the open PR #582 (`gov/review-2026-10-28-0530`, not merged): the AUT-13 import conditions and agreement with AI Operating Model Review §12;
- the JOURNAL from 02:10 to 07:50. No open issue is labelled `automation`.

**Changed since review 3:** no item that proposes, drafts or ranks was delivered (#574 is a contrast check and a label constant). `cra` 05:30 and the PO 06:10 answered AUT-13. Three acceptance criteria were added (UX1-30, UX2-10, UX2-11).

**Not re-done:** the bottleneck map v1 (review 1, 2026-10-27 14:48) stands; its weekly refresh is due 2026-11-03. **Nothing below is a measurement.**

### 1 Findings: changes

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-13 | Needs assessment: transcription into ASM1 (assessing RN) | **Answered, still not actionable.** `cra` 05:30 (#582, open): the import is clinically acceptable as described, with three conditions for the later brief: (1) an imported draft is no assessment record until the assessing RN confirms it value by value (it neither satisfies a reassessment due date nor feeds A10); (2) the period is imported as the tool states it, never mapped or converted (CGR-84); (3) the record keeps per value whether it was imported or typed (H-22). PO 06:10: no hypothesis row until `eng` reports the field mapping; depends on D-36 licence terms and the ASM1 build. ASM1 not started (IMPLEMENTED: nothing) | unchanged: **eliminate later through the care graph (import)**. The three `cra` conditions are now part of the proposal and of AI Operating Model Review §12. Condition (3) is the provenance-per-value control of §8, so a later import needs no new control type. Next trigger: the ASM1 PR (`eng` notes the field mapping) or a D-36 licence answer | L (header values only, D-36 A) | stage 0; `lca` (D-36), `cra` (reviews the brief), PO | as review 3; after an import exists, the share of imported values confirmed unchanged, per team | low | – |

**Briefs and packages reviewed without a new finding:**
- **UX1-30 (PO 04:10, `cra` conditions 06:10):** one label per "Zu erledigen" link and its section. The instruction to correct and sign again keeps its words and its place in the section. The nurse reads one label instead of two; no step, field or approval is added.
- **UX2-11 (PO 06:10 from `cra` 05:30):** a returned report stays on her day until she signs it again. This is a continuity control with a shown patient-care benefit (F6R-5: no unsigned report drops out of sight). It also makes the leaner form possible that the PO named in the 04:10 challenge: the correction as the visit card's next action instead of a second list. `aia` supports that direction for UX2. Gain estimated as one fewer place to look per returned report; minutes UNKNOWN until F6R-9 (return share) has pilot data.
- **UX2-10:** CI coverage only (axe on working states); no effect on care time.
- **ASM1-1 period storage (CGR-84):** already reviewed in review 3; no change.

### 2 AI readiness of delivered items
- #574 does not propose, draft or rank: nothing to check against §8.
- WORK1 stays outside the register (AUT-9, low, unchanged).

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | PLANNED. UX1 is still `in-progress`: part (d) (UX1-11 to UX1-13, UX1-28 to UX1-30) and part (g) are open; UX1-18 and UX1-27 merged (#574). AIG1 is *Next up* after UX1 and ADM2 (#499 open) |
| 0 | ASM1 built | PLANNED; approved, not started |
| 1-3 | unchanged from review 1 | OPEN |

### 4 Waiting for the PO
- Nothing new from `aia`: no `high` finding, no challenge, no issue opened.
- Bottleneck map refresh: due 2026-11-03 (weekly).

---

## 2026-10-28 02:20 CET · aia review 3: AUT-2, AUT-10, AUT-11, AUT-12 taken in by the PO; ASM1 transcription (AUT-13); A10 input control

**Read:** `recovery/main` at `7eae8d0`:
- ASM1 as amended (po 21:15, 22:15; ASM1-1 period, ASM1-11 rewritten, no sum) and the open PO PR #578 (po 02:10: ASM1-1 period storage from `cra` CGR-84; UX1-28 (d), (e));
- UX1-25 to UX1-29 (po 20:15, 22:15, 00:15) and the open `eng` PR #574 (UX1-18, UX1-27);
- D-38 as frozen by po 01:10 (T12 (i) with (a)-(b), T13 with (a)-(f)), `lca` 20:48, 21:45, 23:41, 00:45;
- `cra` 21:30 and 01:30 (`CLINICAL_GOVERNANCE.md`: CGR-80 to CGR-84);
- `NEXT_CAPABILITY.md` challenge table (P-19, P-20, P-24); the JOURNAL from 20:30 to 01:30.

**Changed since review 2:**
- every review-2 proposal was answered by the PO (21:15): AUT-2 → ASM1-11; AUT-10 (b) → D-38 T12 (i), AUT-10 (a) → adviser bundle; AUT-11 → D-38 T13 form; AUT-12 → hypothesis P-24 and adviser question;
- `cra` CGR-81 rewrote ASM1-11 to "items listed as written, no sum"; CGR-84 fixes how the period is stored;
- UX1 parts (c) and (f) merged (#554, #558); no item that proposes, drafts or ranks was delivered.

**Not re-done:** the bottleneck map v1 (review 1, 2026-10-27 14:48) stands; its weekly refresh is due 2026-11-03. **Nothing below is a measurement.**

### 1 Findings: changes and new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-2 | Needs assessment → care plan (assessing RN) | **Closed with evidence: placed.** po 21:15 added ASM1-11 with `cra`'s four conditions as tests; po 22:15 rewrote it from CGR-81: assessed minutes with their period beside the category's items as written, **no total, sum or difference** (`briefs/ASM1.md` ASM1-11, acceptance (1)-(3)). The gain is smaller than proposed (the team still reads two lists side by side, no computed comparison), but it is the safe form: a per-occurrence sum with free-text frequencies would show a false gap (H-24) | done (simplify): one screen instead of opening the assessment document beside the care plan. A computed comparison only by a later brief with `cra` review, once every item carries a structured frequency and the period set is known (PO note 22:15) | L | stage 0; met at brief level | share of ASM1 records superseded within 7 days, per team (unchanged) | closed | – |
| AUT-10 | Provider cut-over (D-38 T12 (i)) | **Closed at package level.** (b) adopted in `lca`'s wording (po 21:15, `decisions/D-38.md:52`): the cut-over follows the next due reassessment or order renewal inside an owner-set window; a due one is never postponed. (a) is in the adviser bundle in `lca` 20:48's wording; until answered C makes its own assessment (protective default, UNKNOWN) | done for (b). (a) waits for the Zurich legal adviser or the tariff partner; `aia` reopens it only on that answer | L | stage 0; adviser for (a); owner for the window | as review 2, once a cut-over capability is briefed | closed | – |
| AUT-11 | Rule adoption (D-38 T13) | **Closed at package level.** T13 form adopted (po 21:15) with (a)-(d), no preset marks; `cra` CGR-83 added (e)-(f) | done: one signed act per catalogue version instead of one per rule, same per-rule decision and right to refuse | L | stage 0; adviser for the preset question | adoption acts per catalogue version per partner | closed | – |
| AUT-12 | Statutory administration per team-owned provider | **Placed:** hypothesis P-24 (`NEXT_CAPABILITY.md` challenge table) and an adviser question; `lca` 20:48 sees no objection to a service company acting as processor and agent of each C, licence-bound roles kept per C; one Leitung Pflege for several C UNKNOWN | unchanged; `aia` follows it as P-24, nothing to build | L | not an AI question; `csa`, `lca`, owner | as review 2 | closed (placed) | – |
| **AUT-13** | **Needs assessment: transcription into ASM1 (assessing RN)** | ASM1-1 (as amended 22:15, #578) has the RN copy, per assessment, the date, instrument and version, document reference and, **per KLV category A, B, C, the minutes and their period** from the provider's assessment tool into NAVORA by hand. That is a second entry of values already held in the tool. The period field adds patient-care benefit (CGR-81: no false gap, H-24), so the field is **not challenged**; the double entry is the bottleneck. How the provider's tool exports these values: UNKNOWN (no export format read; D-36 option A allows interRAI by name only). Effort per assessment: UNKNOWN; at a reassessment cycle of the order of months per client (the cycle is `clinical`, UNKNOWN), the volume is small per team but the risk of a copy error is per value | **eliminate later through the care graph (import), not now:** when a provider tool's export of these header values (date, instrument, assessor, minutes, period; **no item, score or CAP**, D-36 A) is known, a deterministic import fills an ASM1 draft that the assessing RN confirms value by value (assessment fields are never `schedule`, AIG1-5). Until then ASM1 stays manual as briefed. First step, no build: `eng` notes in the ASM1 PR whether the seed's period and minutes fields map one-to-one to a tool export, and `lca` names the processor and licence question for such an import (D-36) | L (copy of header values, no clinical content) | stage 0 (deterministic import, synthetic data); `lca` (D-36 licence, processor), `cra` (the import shows nothing the tool did not say), PO for a later brief | per team: share of ASM1 records superseded or corrected within 7 days (copy errors); after an import exists, values confirmed unchanged from the import | low | – |

**Briefs and packages reviewed without a new finding:**
- **ASM1-1 period storage (CGR-84, #578):** free text or the organisation's own list, no hard-coded list. It adds no step beyond the period the 22:15 amendment already required, and avoids an invented rule (KLV Art. 8, UNKNOWN). No leaner form at equal safety.
- **UX1-25 to UX1-29, UX1-18:** accessibility and the CGR-32 notice. UX1-28 keeps a nurse from being recorded absent without knowing it, and keeps the "visits before today need your team" notice in sight: a continuity control with no added step for her (one fewer state to check afterwards). UX1-27 keeps interruption follow-ups above the next visit. None adds administration.
- **D-38 T12 (i) (a)-(b) (CGR-82, `lca` 23:41):** a successor provider counts only after written acceptance and the client's recorded choice. This adds a written step, but its patient-care benefit is shown (no client without a visiting provider); no leaner form at equal safety. **T13 (e)-(f) (CGR-83):** safety withdrawal for all providers at once; no added step for the team.
- **PO 01:10 freeze of D-38:** agrees with the challenge duty; further term churn without new evidence would be administration.

### 2 AI readiness of delivered items
- No item that proposes, drafts or ranks was delivered since review 2 (#554, #558 are presentation; #574 is a contrast job and a layout test).
- WORK1 stays outside the register (AUT-9, low, unchanged).
- **New control for a future agent (AI Operating Model Review §12):** A10 (care-plan review proposer) must not compute a sum, difference or per-period conversion of assessed and planned minutes until a brief with `cra` review allows it (CGR-81). Recorded so the agent catalogue does not reintroduce what ASM1-11 forbids.

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 built | PLANNED: *Next up* after UX1 (in progress: (d), (g), UX1-18 open) and ADM2; unchanged |
| 0 | ASM1 built (assessment records as graph input for A10) | PLANNED; approved, not started; CGR-81 remedy and CGR-84 in the brief |
| 1-3 | unchanged from review 1 | OPEN |

### 4 Waiting for the PO
- Nothing new from `aia`: no `high` finding, no issue opened. AUT-13 (low) stays in this report until an ASM1 PR or a D-36 answer makes it actionable.
- Bottleneck map refresh: due 2026-11-03 (weekly).

---

## 2026-10-27 20:30 CET · aia review 2: AUT-1 closed, `cra` answers placed, D-38 cut-over reviewed

**Read:** `recovery/main` at `0b6a24f`:
- the briefs AIG1 and PLAN3 as amended (po 15:20 and 18:10), UX1 part (g);
- `cra` 17:35, which covers CGR-78 and the answers on AUT-2, AUT-4 and AUT-7 (`CLINICAL_GOVERNANCE.md`);
- D-38 as on the branch of open PR #562 (po 20:15): T1-T14, `lca` 15:48, 18:05 and 19:50, and the Engineering section drafted by po;
- the challenge table rows for P-19, P-20, P-22 and P-23;
- the JOURNAL from 14:45 to 19:51.

**Changed since review 1:**
- the AUT-1 answer (#546, #557, #543 closed);
- D-38 drafted to T1-T14 and escalated to the owner (#562, open);
- UX1-25 and UX1-26 added;
- no item delivered.

**Not re-done:** the bottleneck map v1 (14:48) stands. Its weekly refresh is due 2026-11-03. **Nothing below is a measurement.**

### 1 Findings: changes and new

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-1 | Planning: the team confirms the PLAN3 day proposal | **Closed with evidence.** AIG1-5 was amended 15:20 and 18:10 to a per-field class `schedule`/`record`. Bulk confirm applies only to `schedule` fields of level-L `rule` agents, as an unticked list with no "select all". `cra` 17:35 (CGR-78) confirmed `responsible_user_id` as `schedule`. PLAN3-5, -7 and -9 were amended; PLAN3-7 adds "confirm actions per day plan" and "median minutes from proposal to confirmed plan". #543 closed by po 18:10 | done: one action per day plan instead of one per visit, at equal safety (J3 re-checks every line) | L | stage 0; met | PLAN3-7 (as adopted) | closed | #543 |
| AUT-2 | Needs assessment → care plan (assessing RN) | **`cra` answered (17:35): not clinical content as a display of two recorded numbers,** on four conditions: (1) no colour, warning, "Abweichung" or icon derived from the difference; (2) the assessment's date and assessor shown with it; (3) a newer significant event shown as such (H-22); (4) nothing blocked or changed by the difference. Billability of planned minutes above assessed minutes is `legal` with D-18, UNKNOWN | **simplify (unchanged), now unblocked:** the PO may place the display into ASM1 (for example as ASM1-9) with `cra`'s four conditions as its acceptance criteria. Estimated gain: one fewer transcription source per assessment; minutes UNKNOWN | L | stage 0; PO places; D-18 for billing | share of ASM1 records superseded within 7 days, per team | medium | – |
| AUT-3 | All steps: measuring administrative time | Placed by po 15:20 as hypothesis **P-19**, a brief after AIG1 | unchanged | L | stage 0; `lca` | P-19 | medium (placed) | – |
| AUT-7 | Visit status taps (nurse) | **Closed: not worth building now.** `cra` 17:35: an inferred time must be labelled as inferred and confirmed by the nurse before it reaches the report or a billable fact. AIG1-3 says signing a report does not confirm a proposed value, and AIG1-5 classes any visit time field `record`, so it is confirmed one by one. Removing the `departed` and `paused`/`resumed` taps would add the same number of confirm taps. Net gain about zero (estimate) | **keep the five events as built.** Reopen only if AN1 `time_correction_share` or a pilot tally shows the taps cost time | – | – | AN1 `time_correction_share` | closed | – |
| AUT-8 | Working time (nurse) | Placed by po 15:20 as hypothesis **P-20**; `lca` first | unchanged | L | stage 0; `lca`, D-23 | P-20 | medium (placed) | – |
| AUT-4 | Documentation per visit; countersignature | `cra` 17:35: replacing the blanket countersignature falls under the safety-control guard (CGR-76) and D-10. It needs equal or better protection against H-04 and H-05, decided by the Clinical Owner. This challenges the step's form, never its existence | unchanged. Before D-10 B can be argued, F6R-9 (return share and latency) must have pilot data | L / G | D-10 `clinical`, G-1 | F6R-9 | medium | – |
| **AUT-10** | **Provider cut-over (D-38 T12 (i)): the team's RN, every client of the team** | T12 (i) sets each client's cut-over only after C's own *Bedarfsmeldung*, C's own needs assessment and, for treatment care, an order valid for C. At the sunset this falls on **every client of the team in one window**, in addition to the T12 (ii) close-out, the T3 consent conversation and the T5 information. Per `lca` 19:50 [B2] (BAG explanation, not the ordinance text), the KLV ties an order to the treating physician and **does not tie a needs assessment to a provider**. In a team transfer the assessing RN is usually the same person, now employed by C. So a new assessment may duplicate a valid one: administration created by the change of employer, not by a change in the client. **Patient-care benefit is shown for the continuity part (no day without a provider; CGR-79), so this challenges the form, not the term.** | **simplify** (equal safety, T12 (i) unchanged in effect): (a) add to the adviser bundle: "may C file its *Bedarfsmeldung* on a valid needs assessment made by the same RN while employed by the partner, or must a new one be made?"; (b) T12 (i) already says "where practical the cut-over follows an order renewal". Widen it to "follows the client's next due reassessment or order renewal inside a cut-over window", so no assessment or renewal is made only because of the transfer. The window's length is the owner's (T4, the D-12 sunset), UNKNOWN. Estimated gain: up to one needs-assessment visit plus one order request per client of the team, once per transfer; minutes UNKNOWN | L (a planning rule; no clinical content; T12 (ii) checks stay) | stage 0; `lca` and Zurich legal adviser for (a); `cra` (does the widened timing keep CGR-79?); owner for the window | per team at cut-over: assessments and order requests made only because of the cut-over, counted from ASM1 and ORD0 records when a cut-over capability is briefed | medium | comment on #539 |
| **AUT-11** | **Rule adoption by the partner's Leitung Pflege (D-38 T13)** | T13: the partner's Leitung Pflege adopts or suspends the NAVORA Clinical Owner's rules one by one, with name and date. The catalogue is empty today (D-16, D-17, D-19, D-28 all `clinical`, G-1 not named). Once filled, each catalogue version means one decision per rule, per partner, and again per C. This is a legal accountability step (`lca` 18:05, R-11): its existence is not challenged | **simplify the form:** one signed adoption act per catalogue version, which lists every rule by name and lets the Leitung Pflege mark single rules as not adopted, with name and date. This is the same per-rule record and the same right to refuse, with one act instead of N. Product design waits for a brief that builds rule adoption (none is approved) | L | stage 0; `lca` (is a listed act equivalent for the licence holder's duty?), `cra` | adoption acts per catalogue version per partner | low | comment on #539 |
| **AUT-12** | **Team-owned provider C: statutory administration per small team** | D-38 T6 (own tariff contract), T7 (municipal financing), T14 (cantonal *Leistungsauftrag*, training-place duty under the ALV) and D-12 C conditions: each team of about four to eight nurses carries the full set of provider duties itself. `lca` 19:50 calls the ALV burden for such a team UNKNOWN. P-23 (po 20:15) covers training only. Evidence for the size of this burden: none read; UNKNOWN | **replace (operating model):** test, with `csa` and `lca`, whether a shared regulated service for several team-owned providers can carry contract, mandate, training, quality reporting and billing submission. Each team would keep its own care decisions and economics; the service would be a cooperative or network entity, not a management layer. Without it, administration removed from the nurse by NAVORA returns to the team as a provider's paperwork. The owner decides through a PO package; `aia` only names the bottleneck | L | not an AI question; `csa` (fit, STR), `lca` (whether several licences can share one service), owner | statutory admin items per C (count from the T6, T7, T14 lists); later the hours per team per month (pilot) | medium | – |

**Briefs and packages reviewed without a new finding:**
- **UX1-25, UX1-26:** focus and Escape handling for the absence overlay and the menu. Accessibility only, no added step; they protect the ABS1 path.
- **D-38 T1-T4, T12 (ii), T14:** each adds protection or preparation that a patient or legal duty requires (CGR-79, `lca`); there is no leaner form at equal safety.
- **P-22, P-23:** P-23 is the training part of AUT-12.
- **AIG1 and PLAN3 as amended:** consistent with §8 of the AI Operating Model Review (updated in this run).

### 2 AI readiness of delivered items
- No item that proposes, drafts or ranks was delivered since review 1.
- WORK1 stays outside the register (AUT-9, low, unchanged).

### 3 Stage tracking (D-35 stages; changes only)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1-5 scope settled before build | **met** (AUT-1 closed; CGR-78 in the brief) |
| 0 | AIG1 built | PLANNED: *Next up* 3, after UX1 (in progress) and ADM2 |
| 0 | PLAN3 built | PLANNED: *Next up* 6; waits for AIG1 |
| 1-3 | unchanged from review 1 | OPEN |

### 4 Waiting for the PO
- **AUT-2:** place the display into ASM1 with `cra`'s four conditions.
- **AUT-10, AUT-11:** consider them with D-38 (comment on #539). AUT-10 (a) belongs in the adviser bundle. Neither changes the owner ask "approve T1-T14".
- **AUT-12:** decide whether it becomes a `csa`/`lca` question or a package.
- No `high` finding in this run; no issue opened.

---

## 2026-10-27 14:48 CET · aia review 1: first bottleneck map, review of AIG1, ASM1, PLAN3

**Read:** `recovery/main` at `649b051`:
- the governance files, JOURNAL to `csa` 13:55 and `lca` 13:52, the mandate;
- the AI Operating Model Review, the Strategic Alignment Review §3-§4, the challenge table in `NEXT_CAPABILITY.md`;
- briefs AIG1, ASM1, PLAN3 (approved 13:35), WORK1, REF2, ORD1;
- migrations 0007, 0014, 0016, 0027, 0079;
- open PRs #532, #533, #535 and issue #536.

**Format:** this section follows PR #533 (po 13:50, open), which asks for a verdict and an estimated direct-care time gain per bottleneck. **Nothing below is a measurement.**
- **Code and events** show which steps a person must take, and how often.
- **Minutes per step** are UNKNOWN until a team-level measure exists (AUT-3).
- **The rank** is an `aia` estimate (ordinal).
- **Published sources** are cited only where I read them, with the date I read them.

### 1 Bottleneck map (first version; refreshed weekly)

**Published evidence read on 2026-10-27:**
- **[E1]** Himolde repository record of a 2018 prospective study: home care staff in three rural Norwegian municipalities logged activities for 8 weeks in 2016 (<https://himolde.brage.unit.no/himolde-xmlui/handle/11250/3085213>; read through its abstract page only).
  - Direct care was "less than 50 %" of total work.
  - Driving was 43-54 % of indirect time.
  - Reporting and documentation were 38-50 % of indirect time.
  - Swiss transferability: UNKNOWN.
- **[E2]** Blay et al., *J Adv Nurs* 81(7), 2025, a community-nursing time-and-motion study (<https://ro.ecu.edu.au/ecuworks2022-2026/5441>; abstract page only). It names documentation and travel as the inefficient practices. No per-category share is given on the page.
- Buurtzorg benchmarks: as cited by `csa` in `STRATEGY.md` §7 (not re-read).

**Rank** is the estimated direct-care time recoverable at team level, 1 = largest (estimate).

| Rank | Step (role) | What NAVORA asks of a person today | Status | Verdict | Gate | Finding |
|---|---|---|---|---|---|---|
| 1 | Visit: travel and day order (nurse) | She orders her day and route herself; AN1 measures travel minutes from `departed`→`started` (0007, 0027) | IMPLEMENTED (measure); OPEN (proposal) | automate (day-order rule agent) + replace (team geography) | Q7, `lca`; `csa` | AUT-5 |
| 2 | Documentation (nurse; RN countersigner) | She signs one report per visit at completion (F7). An RN countersigns every care-assistant report (`countersign_required`, 0016). The summary is optional free text (`report-section.tsx`:351) | IMPLEMENTED | simplify; replace countersign with risk-based review; AI-support (A7, stage 2) | D-10 (`clinical`), G-1, D-35 stage 2 | AUT-4 |
| 3 | Coordination with GP, hospital, relatives (primary nurse) | Order renewal by phone or fax; ORD0 records "Hausärztin informiert" as a task (0061). Referrals re-typed at intake (J1). Relatives' calls: not recorded | IMPLEMENTED (task); PLANNED (ORD1, REF2 drafts) | eliminate (structured order, referral, external actors as graph nodes); AI-support later (A2 stage 1, A8 stage 3) | D-22, D-9, D-3 (`owner`) | AUT-6 |
| 4 | Planning: who takes which visit (team) | A member sets `responsible_user_id` visit by visit (J3, 0014); PLAN2 already generates the visits | IMPLEMENTED (manual); PLANNED (PLAN3) | automate (PLAN3 rule agent) | AIG1, PLAN3 | AUT-1 |
| 5 | Needs assessment to care plan (assessing RN) | Today a flag (`is_needs_assessment`, 0014). After ASM1: minutes per category typed from the provider's tool, then per service again on the care plan (`care_plan_items.planned_minutes`, 0014:77) | IMPLEMENTED (flag); PLANNED (ASM1) | simplify now; eliminate with an import (D-37 B) | `cra`; `owner` D-37, D-36 | AUT-2 |
| 6 | Working time (nurse) | She confirms each working day and answers two questions before she can confirm (WORK1-2; 0079) | IMPLEMENTED | simplify (form of confirmation; the duty stays) | `lca`, D-23 | AUT-8 |
| 7 | Visit status (nurse) | Five event types per visit: `departed`, `started`, `paused`, `resumed`, `completed` (0007) | IMPLEMENTED | simplify (infer travel and pause) | none (product) | AUT-7 |
| 8 | Billing preparation (back office) | Nothing: J5 derives billable facts continuously from signed reports. The invoice itself is not built | IMPLEMENTED (facts); PLANNED (BILL2) | eliminated as preparation; automate invoice later | D-12, D-18 | – |
| 9 | Referral → case → matching → team decision | J1 readiness, J2 team pull to all eligible teams at once; no dispatcher | IMPLEMENTED | eliminated (sequential offers); re-typing → rank 3 | – | – |
| 10 | Quality and analytics (team, coach) | QG1 signals and AN1, AN2 measures come from events; no hand tally. Hold lift by coach or admin is still a management step (D-16) | IMPLEMENTED | eliminated (compilation); the hold-lift form waits for `clinical` | D-16 | – (existing challenge row) |
| 11 | Team self-organisation | Absence: one command (ABS1). Offboarding: LEAVE1. Cover: COVER1 accepted, switched off (D-3). Onboarding: ADM2 approved (team admits by consent; employer records "Vertrag erfasst" once) | IMPLEMENTED; PLANNED (ADM2); OPEN (D-3) | eliminated (phone chain, dispatcher); replace (central admission → ADM2) | D-3, D-20 | – |

**What the map cannot show yet** (UNKNOWN):
- minutes per step;
- the share of a working day spent on any one of them;
- how many phone calls with GPs, hospitals and relatives a team has.

AUT-3 proposes how to measure these from existing events, without new taps.

### 2 Findings

| AUT | Workflow step and role | Today's effort and evidence | Proposal (verdict) and estimated gain | Device level | AI stage and gate | Measure (team level) | Severity | Issue |
|---|---|---|---|---|---|---|---|---|
| AUT-1 | Planning: the team confirms PLAN3's day proposal (AIG1-5 × PLAN3-5) | **Challenge.** AIG1-5's default refuses every bulk confirm of more than one value until the Clinical Owner's list exists. So PLAN3-5's "ticked list" is refused, and the day plan becomes one confirmation per open visit, every team, every day. N = open visits per team-day, UNKNOWN for the pilot. `csa` 13:55 says the opposite ("whole proposal at once"). **No patient-care benefit shown:** D-17 part 3 lists safety-alert categories. §8 scopes "no accept-all" to safety-alert, care-plan and medical-order fields. `responsible_user_id` is a schedule fact, and J3 and PLAN3-2 re-check qualification, absence, membership and overlap per line at confirm time | **simplify:** the one-by-one default stays for level G and H, and for fields writing to safety alerts, the care plan, a medical order or an assessment. Level-L `rule` agents on schedule facts may be confirmed as an explicit ticked list, one ledger confirmation per line. Gain: about one action per open visit per team-day, minus one; minutes UNKNOWN (estimate) | L | stage 0; PO (product), `cra` on the field class only | confirmations per day plan; share confirmed unchanged (AIG1-7); minutes from proposal to confirmed plan | high | #543 |
| AUT-2 | Needs assessment → care plan (assessing RN, team) | ASM1-1 and ASM1-4: minutes per category A, B, C are typed from the provider's tool (the brief itself names this a transcription hazard, D-13 point 3). The care plan then holds minutes per service again (`care_plan_items.planned_minutes`, 0014:77), with no link between the two (ASM1-8 leaves it to the ADR). ASM1-5 (confirmation by the named RN) has a billing-integrity and safety reason: no challenge | **simplify now:** the care plan shows, per category, the current assessment's minutes beside the sum of its planned minutes. This displays two recorded numbers: no rule, no threshold, no signal. What a difference means is UNKNOWN (`cra`, Clinical Owner). **Eliminate later:** import of the reported minutes (D-37 B). Gain: one fewer transcription source; minutes UNKNOWN (estimate) | L (display); import: per D-37 | stage 0; `cra` (whether the display is clinical content); `owner` D-37, D-36 for the import | share of ASM1 records superseded within 7 days of entry, per team (transcription corrections) | medium | – |
| AUT-3 | All steps: measuring the administrative burden itself | The owner's success measure 2 (less administration) has no team-level measure per step. AN1's `direct_care_share` is an upper bound by its own comment (0027:9-11). WORK1 groups non-visit work into one self-reported kind, `administration` (0079:90). Report effort is not captured, only the latency `report_final_minutes` (0027) | **monitor:** derive per-step time from timestamps NAVORA already stores. Report draft created → signed (F6, F7); countersign latency (F6R-9); intake span (partner request → case ready, J1); ORD0 task age; AIG1 proposal → confirm. Per team and month, small-team suppression; no new tap, no per-person read. Gain: none by itself; makes every other gain provable | L | stage 0; `lca` (staff timing aggregated per team; must not read the WORK1 tables beyond WORK1-6, D-23 term (b)) | the measures themselves, in AN1/AN2 | medium | – |
| AUT-4 | Documentation per visit (nurse; RN countersigner) | One report per visit, signed at completion (F7). For care-assistant visits an RN countersigns each report (0016:39, :267), the "doubtful" row in the challenge table. Published: documentation is a large part of indirect time [E1], [E2] | **replace** the blanket countersign with risk-based review after the pilot (D-10 A vs B, `clinical`, on F6R-9 evidence: existing). **Simplify:** proof of delivery from facts, not prose (P-2). **AI-support:** A7, the nurse's own dictation (stage 2, G). Gain: largest per-visit lever after travel (estimate); UNKNOWN | L (P-2); G (A7) | D-10 `clinical` (G-1); stage 2 entry conditions (§4) | `report_final_minutes`; report draft→sign span (AUT-3); F6R-9 return share | medium | – |
| AUT-5 | Day order and travel (nurse) | No proposal; PLAN3 excludes it (*Out of scope*, Q7). AN1 already measures travel minutes. Published: driving was 43-54 % of indirect time in [E1] | **automate:** a day-order rule agent (visit windows plus travel time) registered in AIG1, after Q7. **Replace:** team geography. Small neighbourhood teams keep travel short by design; matching (J2) and the D-11 choice of municipality decide it. Gain: likely the largest single block (estimate, [E1]); UNKNOWN for NAVORA | L | stage 0 for the rule; Q7 (location data, `lca`); `csa` for team geography | AN1 travel share per team, before and after | medium | – |
| AUT-6 | GP orders, hospital referrals, relatives (primary nurse) | Order renewal by phone or fax; ORD0 only records the task (0061). Referrals re-typed at J1 intake. ORD1 and REF2 are drafts, blocked by owner decisions D-22, D-9, D-3. Relatives' calls: no data | **eliminate:** the structured order, the referral and external actors as graph nodes (P-9) before any agent. AI-support only at the edges later: A2 renewal letter (stage 1, held by `lca` condition 1 per `lca` 13:52), A8 extraction (stage 3, H). Gain: large, UNKNOWN; the whole step waits on owner decisions, not on build | L (structured); H (A8) | D-22, D-9, D-3 (`owner`), then stage 1 | ORD0 open-task age per team; intake span (AUT-3); a two-week tally of relatives' calls (existing challenge row) | medium | – |
| AUT-7 | Visit status taps (nurse) | Five event types, up to six taps per visit (0007) | **simplify:** infer travel and pause, keep start and end (existing hypothesis), tested with AN1 `time_correction_share`. Gain: small per visit, every visit (estimate) | L | stage 0; none | `time_correction_share`; taps per completed visit | low | – |
| AUT-8 | Working time (nurse) | One confirmation per working day, with two mandatory questions (breaks; work outside visits) before confirming (WORK1-2, 0079). The legal duty is not administration to remove; this challenges its form only | **simplify:** ask `lca` whether the nurse may confirm several proposed days in one action. Each day would stay its own append-only version, and the two questions would be answered only for a day that differs from its proposal. Gain: about four fewer confirmations per nurse-week (estimate) | L | stage 0; `lca`, D-23 | share of days confirmed unchanged from the proposal, per team (`from_proposal` is stored per segment, 0079:459) | medium | – |
| AUT-9 | AI readiness: WORK1 (a delivered rule proposer) | WORK1 proposes values that a named person confirms. Per-segment provenance exists (`from_proposal`, 0079:459, 476, 490). It has no correction-rate read, no stop rule and no register entry, because it predates AIG1 | **monitor:** once AIG1 is accepted, the PO decides whether WORK1 becomes agent `work1_day_proposal` (`rule`, L) or is recorded as exempt with the reason. Any team-level correction share needs `lca` first, because D-23 term (b) keeps the working day private | L | stage 0; PO; `lca` | – | low | – |

**Briefs reviewed without a new finding:**
- **AIG1:** apart from AUT-1, the controls match §8.
- **ASM1-5:** the confirmation step is justified.
- **PLAN3:** apart from AUT-1, the continuity order is a readable rule (PLAN3-3), with a team-level before-and-after measure (PLAN3-7).
- **ADM2:** removes a hierarchy step.
- **UX1, UX2:** the design shell; no workflow step added.

**No finding closed:** this is the first `aia` review.

### 3 Stage tracking (D-35 stages)

| Stage | Entry condition | State |
|---|---|---|
| 0 | AIG1 approved (*Next up* 3), hand-off #536 | PLANNED, not built |
| 0 | PLAN3 approved (*Next up* 6) | PLANNED; waits for AIG1 |
| 0 | A1 referral completeness as a rule | PLANNED inside REF2 (draft; D-9, D-3) |
| 0 | A6 control health (P-8) | OPEN; waits for a hosted environment (D-2) |
| 0 | A4 invoice draft as a rule (BILL2) | not written; waits for D-12, D-18 |
| 1 | 3 stable pilot months | not started (no pilot partner yet) |
| 1 | `owner` package: provider, region, contract | not written |
| 1 | `lca` conditions 1-10; DPIA; partner's sub-processor approval | OPEN. Per `lca` 13:52, condition 1 holds the order-renewal and insurer letters (A2, A4) until adviser question 1 is answered |
| 2 | regulatory adviser on level G; the Clinical Owner's no-accept-all list; stage-1 correction rates | OPEN (G-1 not named) |
| 3 | D-34 C module, D-37, the licence (D-36), the Clinical Owner | OPEN |

**Next stage reachable without an owner decision:** stage 0 only. Its main missing pieces are building AIG1 and settling AUT-1 before Engineering builds the AIG1-5 test.

**Waiting for the PO:**
- answer AUT-1 (#543) in the AIG1 and PLAN3 evidence tables, before Engineering builds AIG1-5;
- place AUT-2, AUT-3 and AUT-8 (medium) when convenient;
- AUT-6 needs no new package: it adds weight to D-22, D-9 and D-3 when they are bundled for the owner.

---

## 2026-10-27 13:30 CET · baseline (seeded by `po`, not an `aia` review)

**Owner instruction for the first runs:** find the largest bottlenecks in home care, and say how NAVORA can eliminate, simplify or automate them.

**Already in the repository** (read these first; do not re-derive):
- [`../../product/AI_OPERATING_MODEL_REVIEW.md`](../../product/AI_OPERATING_MODEL_REVIEW.md): the care graph, roles, meetings, validations, documentation activities, agent catalogue A1-A12, *Agents not to build*, AI governance controls. From now on maintained by `aia`.
- [`../../product/TRANSFORMATION_ALIGNMENT_REPORT.md`](../../product/TRANSFORMATION_ALIGNMENT_REPORT.md): duplicated work, approvals and meetings that could disappear, first-principles redesigns.
- [`../../product/CARE_OPERATING_MODEL.md`](../../product/CARE_OPERATING_MODEL.md): North Star (direct care share, Buurtzorg 60 % benchmark, 75 % hypothesis), *What disappears*, challenge table.
- [`../../product/STRATEGIC_ALIGNMENT_REVIEW.md`](../../product/STRATEGIC_ALIGNMENT_REVIEW.md) §1, §3, §4: the verdict per dimension; the staged AI path approved by the owner; the proposed briefs AIG1, ASM1, PLAN3, BILL2.

**Candidate bottlenecks to test, as PO hypotheses (not findings).** Each needs evidence before it becomes an `AUT-<n>`:
- **Documentation time per visit:** report writing on a phone; countersignature (D-10).
- **Day planning and travel order;** balancing continuity by hand (PLAN2 plans visits; nobody orders the day).
- **Coordination by phone:**
  - GP order renewals (ORD1);
  - referrals from hospitals (REF2);
  - relatives.
- **Needs assessment and reassessment:** re-typing between the assessment tool and the care plan (D-13, D-37).
- **Billing preparation:**
  - checking billable minutes;
  - insurer queries (J5, A4).
- **Onboarding, offboarding and working-time administration** (ADM2, LEAVE1, WORK1).

**Measures available today:**
- AN1 (direct care share per team; synthetic data);
- AN2 (pilot hypotheses from events);
- WORK1 (confirmed working day).

Real pilot values: UNKNOWN until the pilot. Measure gains at team level only, never per person.

**Limits in force:**
- D-35 rule A: no client or staff data to any AI service; AI stage 0 only.
- D-34 statement v2: nothing computed from clinical content outside the future clinical module.
- D-36 option A: interRAI only by name.
- D-27: no clinical rule without the Clinical Owner.
