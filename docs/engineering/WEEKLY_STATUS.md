# NAVORA weekly engineering status

**Owner:** Engineering (`eng`) · **For:** the owner and `po` · **Cadence:** every Friday (Europe/Zurich), newest week first. The first entry was written on Tuesday 2026-11-03, when the owner asked for this report (Engineering Directive Response).

**Each entry covers:** completed work, blocked work, dependency changes, milestone risks, date risks, architecture concerns.

**Labels:** IMPLEMENTED (merged on `recovery/main`) · IN REVIEW (open PR, CI state named) · PLANNED · OPEN · UNKNOWN. "Done" only means merged with green CI. Engineering does not run the tests itself; CI does.

## Escalation rule (owner, 2026-11-03)

Anything that threatens one of these dates is escalated **at once**, not in the weekly report:

| Milestone | Date |
|---|---|
| M2 Web App | 2026-11-27 |
| M4 PLAN3/AN3 | 2026-12-18 |
| M6 Caregiver App | 2027-01-29 |
| M8 Operations App | 2027-02-19 |
| M9 Pilot Readiness | 2027-03-12 |

**How:**
- a push notification to the owner;
- a journal entry;
- a line in `IMPLEMENTATION_STATUS.md`.

Each names the cause, the date at risk, the new estimate and what is needed. M5 (website, priority 5) is reported weekly only.

**"Threatens" means:** the estimated finish moves past the date, or a predecessor's own needed-by date in `APP1_IMPLEMENTATION_PLAN.md` §6 or `IMPLEMENTATION_SEQUENCE.md` §7.1 passes without its input.

**Owner priority:** 1 M2 · 2 M4 · 3 M6 · 4 M8 · 5 M5. Focus: the shortest path to M9.

---

## 2026-W53 (Mon 2026-12-28 to Sun 2027-01-03) · Friday entry, Fri 2027-01-01 13:00

Read at about 11:56–12:10 UTC on `recovery/main` `c67871ef` (PO merge #3123, 01.01. 11:51 CET), by the GitHub REST API (search of PRs merged into `recovery/main` since Fri 25.12. 12:00 UTC: **119**; merge commit and `ci` push run of each Engineering package; `ci` push runs on `recovery/main` since then: **117**; `staging-smoke`: **117**; `staging-version`: **117**; `ci-repeat`: **1**; `staging-accounts`: **0**; open PRs with head, checks and mergeability; open `agent:eng` issues), Render (service `navora-staging`, deploy list, read only) and Supabase `navora-staging` (`list_migrations`; one read-only count of the AI call reservation and switch-event tables, counts only, no rows). Engineering ran no test for this entry; every CI statement is a read of a named GitHub run. The entry covers Fri 25.12. 13:00 to Fri 01.01. 13:00 CET. Product name «Yunelora» (FE-155); technical identifiers unchanged. `Learnings: 729036b8` (FE-178 (a); applied Kernregeln 1 and 10: steering read from the repository, no cause named without a read).

**Headline (escalation, see «Milestone and date risks»):** **The four FE-175 packages were handed over today, but BK-d can no longer start in its window, and Block TEAM is still not accepted.** The joint `Paket prüfbereit:` of TEAM-AUTOPLAN-2, PATH23-RESIDUE, AG-1 and AG-2 came on #3104 at 11:34 CET. `po` released the four contracts at 11:43 and opened the gate window. Three gates are clear; `aia` is missing (its gate start was refused by a permission check); `cra` blocked AG-2 with **CGR-422 (S1)**: a reported hospital discharge lost its 4-hour deadline and its P1 escalation. `eng` pushed a red-first fix at 12:29 (head `48730fb1`, CI running). 11 Engineering packages were merged this week (3 migrations, 0247–0249). **No `staging-smoke` window was green this week (0 of 117 runs).** The Block TEAM acceptance still waits for R1, which needs a founder secret. **BK-d (planned KW 2–3, 11.–22.01.2027) cannot start on time, and BK-g (KW 3–4, 18.–29.01.2027) will be missed.** Their predecessor AI1-F1 is not started or placed, and the founder order FE-175 puts AG-1, AG-2, RN-3 and PROD1–3 ahead of it. **M9 Phase A (2027-03-12) stays at high risk.** New estimate: **UNKNOWN**; Engineering's rough guess is BK-d not before February and BK-g not before March 2027 (low confidence). Needed: `po` re-dates `BK_ROADMAP.md`, and the founder decides whether M9 keeps its date with less content or moves; also the three founder secrets (row 1 of «Blocked»).

### Contradictions found (README rule 10; documented, nothing changed)
1. **FE-150 (5) vs this task's step 6** (fifth week): the founder wants yes/no questions with a recommendation, not summaries. The newer founder decision holds. The push of this run carries the escalation sentence, one yes/no question with a recommendation, and the PR link.
2. **`BK_ROADMAP.md` v3 and `FOUNDER_STAGING_UEBERSICHT.md`** (sixth week): still dated 27.11. («JETZT» = HEIM-DP; BK-d/BK-g «directly after HD-3d»). They contradict FE-153, FE-156, FE-161, FE-166, FE-170, FE-171, FE-174 and FE-175. Proposal for `po` unchanged: re-date both.
3. **Blueprint V3.2 §8** (no change since 14.12.): still marks HEIM-DP «aktiv» and has no row for Block TEAM or for the FE-175 sub-block (AG-1, AG-2) (fifth week).
4. **Escalation table at the top of this file** (M2, M4 2026-12-18, M6, M8) is pre-FE-077 history (README rule 13); the M4 date has passed. Proposal unchanged: mark the table archived.
5. **This task's escalation rule** asks for a line in `IMPLEMENTATION_STATUS.md`; this task's hard rules forbid editing that file. The escalation is here, in the journal and in the push only.
6. **`CLAUDE.md`** still names the archived root handover documents (FE-077) as required reading. `eng`'s `gov/` PR #3122 (FE-178 (b), step 0) is open since 31.12. 19:39 and touches only step 0. Repository and `FOUNDER_DECISIONS.md` followed.
7. **Count, not a conflict:** the PO Friday report (`FOUNDER_EXECUTIVE_REPORT.md` KW 53, PR #3130) counts 9 Engineering merges. This entry counts 11 for its window (Fri 13:00 to Fri 13:00), listed below with their merge commits; the difference is the window and whether the fix-forward #3078 and the test-only packages are counted. UNKNOWN which window `po` used.

### Active block and package
- **Block TEAM «Selbstorganisiertes Team»** (FE-153, FE-171, FE-174). **State: in progress; partly accepted.** TEAM-1 with TEAM-1-F3 and TEAM-2 were accepted on `3f7db184` (07.12.). SMK-SCOPE-DOCS was accepted for the simulation on `bd3e62ca` (`ci-repeat` 52258803433, 22/22, 28.12., per `po` 10:39; evidence goes into the one Block TEAM record, `ABNAHMEAKTE.md` itself unchanged since 11.12.). Every other package merged since 07.12. is **merged, not accepted**. The TEAM follow-up list was built and merged as one PR (#3012, FE-174, 26.12.). The Block TEAM acceptance now waits for: R1 (READ-COST-3; founder secret `STAGING_SMOKE_PW_KUNDE2BS`, OPEN) → R6 window → `ci-repeat` 10/10 → record on a named commit (FE-175 (b)).
- **Package now (FE-175, four PRs, one hand-over): IN REVIEW, in gates.** The joint `Paket prüfbereit:` was posted on #3104 at 11:34 CET ([8279041675](https://github.com/Ivica1984/navora-mvp/pull/3104#issuecomment-8279041675)). `po` released the contracts at 11:43 ([8279174690](https://github.com/Ivica1984/navora-mvp/pull/3104#issuecomment-8279174690)). Merge order #3104 → #3114 → #3112 → #3115, only by `po`.
  - TEAM-AUTOPLAN-2 (#3104): when two colleagues are equally suitable and neither is the primary nurse, the proposal prefers the one whose previous visit is closer by a synthetic postcode table. Also the case postcode field at intake (W8, FE-177).
  - PATH23-RESIDUE (#3114): smoke path 23 names a day filled by an earlier smoke run as `not-run`, not green (test code only).
  - AG-1 (#3112): accounts and views per client kind.
  - AG-2 (#3115): order path per client kind. Parts that need AG-Q2, AG-Q3, AG-Q4 or the medical-order question stay blocked and fail closed (FE-175 (d)).
- **Next (FE-175 (a), FE-178 (c)):** after the four packages: RN-3 rest, PROD1–3, LEARN-GUARD. AI1-F1, BK-d and BK-g are not placed. PLANNED.

### Delivered this week
**Acceptances:** SMK-SCOPE-DOCS only (CI instrument, above). No product package was accepted. The gate of every merge below is «Simulation, synthetic data»; none is «released for real persons and data».

**`ci-repeat`:** one run, 52258803433 on `bd3e62ca` (28.12.), `success` (db and e2e 10/10 per `po`). 8 packages were merged after `bd3e62ca`; none of them is covered by a `ci-repeat`.

**Engineering PRs merged into `recovery/main`, Fri 25.12. 13:00 to Fri 01.01. 13:00** (merge commit; `ci` push run on it, all jobs `success` unless noted). Merged is not accepted (IMPLEMENTED = in `recovery/main` only).
- **Product and database:**
  - #2996 READ-COST-3, migration 0247 (`1d8ba3f0`, 51923507404): smoke leftovers cleanup; the home plan reads the qualification facts once per call.
  - #3012 TEAM-FOLLOWUPS, 17 items, migration 0248 (`5b49f42a`, 52013334662): form inputs kept after a refusal (decision, reopen, intake link); «settled by someone else» line; closed-case words; neutral «wieder aktuell» line; a 404 read as a failed read; a 30 s limit on every JSON question; two indexes.
  - #3069 READ-COST-PAA step 1, migration 0249 (`bb533779`, 52523434032: **`db` job 162498377210 `failure`**, other jobs green): the proposal after an absence reads each member's own checks once. It was fixed forward by #3078 (`1c12cc44`, 52543675594, measurement red line, `success`).
- **CI and test instruments only:**
  - #3005 SMK-SCOPE-DOCS (`9e608b9e`, 51955766784; accepted, above).
  - #3031 CI-E2E-BUDGET (`eca904d9`, 52051960315).
  - #3034 CI-SMOKE-CI-WAIT (`45222256`, 52070206937).
  - #3053 SMK-GAP-DAYS step 1 (`3751b559`, 52306995664) and #3057 step 1b (`cfc6101a`, 52328350140). Probe #3051 shows «merged» only because its head is contained.
  - #3082 SMK-STMT-DELTA (`0eb8381c`, 52577333611; probe #3080 the same).
  - #3094 SMK-P1-BAND (`e4ce70ec`, 52723311786).
- **`ci` push runs on `recovery/main`:** 117 runs: 112 `success`, 3 `failure` (`bb533779` above, and `3cdcb46b` and `4a344fb9` on 29.12., before the fix forward), 2 `cancelled`. The newest, 53128097238 on `c67871ef`, is `success`.

**Not Engineering:** of the 119 merged PRs, the rest are PO cycles, `eng` journals and documents, and role reviews (`aia`, `uxa`, `cra`/`gov`, `lca`).

### Operable on staging
- **App:** Render `navora-staging`, deploy `dep-dcroacp3iqcc73fq5frg`, commit **`c67871ef`** (= `recovery/main` head), live since 01.01. 11:54 CET.
- **Database:** `navora-staging`, highest migration **20261021000249** `read_cost_paa_plan3_lines` = highest file in `supabase/migrations` on `recovery/main`. **App and database match: yes.** `staging-version` 53128097209 on `c67871ef` is `success`. The FE-175 branches carry migrations 0250–0259 and newer (AG-2 fix 0267, per `eng` 12:09). They are not merged and not on staging.
- **Executed on staging:** by automation only; no person's click-through is recorded. `staging-smoke` since 25.12. 13:00: 117 runs, **0 `success`**, 97 `failure`, 18 `cancelled`, 2 running. The click paths actually ran in 7 runs (26.12. ×5, 27.12., 30.12.), all red. Example: 52723311870 on `e4ce70ec`, 30.12.: first pass 20 passed and 7 failed, rerun 4 failed (paths 5, 9, 23, 26). `po` read paths 5 and 9 as R1 (missing fresh smoke client), 23 as smoke residue, and 26 as `57014`, once at a time with no bad host minute (cause UNKNOWN). The other window runs carried an earlier verdict («already ran this window on the same code»). **Today's first window run, 53128081093 on `141609c8`,** started its click paths at 12:29 CET after 37 minutes of host readiness. At the time of writing it was still running: **result UNKNOWN**.

| Newly merged this week (merged, not accepted) | Role and click path | Run on staging? |
|---|---|---|
| After a refusal, the decision form, the «Wiedereröffnen» form and the `/intake` case link keep what she entered or show the case that would really be linked (FOLLOWUP-FORM-RESET, REOPEN-FORM-KEEP, INTAKE-LINK-RESET) | team nurse `/team` → case card; intake `/intake` | no (CI e2e and unit) |
| A line when her decision row was settled by someone else; closed-case words; a neutral «wieder aktuell» line; a second failed «Erneut laden» is announced again (KEPT-ROW-GONE, CASE-CLOSED-WORDS, SIGNAL-AGAIN-STYLE, UXR-498) | team nurse `/team`; carer `/field` | partly (the pages load in every smoke; the words only in CI) |
| A read answered «not found» counts as failed, not empty; every JSON question gives up after 30 s (EMPTY-404, ASK-JSON-LIMIT) | all roles | no visible change intended; fault cases in CI only |
| The home plan and the proposal after an absence read their facts once per call (READ-COST-3, READ-COST-PAA step 1) | home management; team nurse after an absence | read in every smoke; whether `57014` is gone: **not shown** (no green window) |

**Not yet built or not accepted:** the Block TEAM acceptance; the four FE-175 packages (in gates, not merged); R1 (founder secret); CONTRACT-END-COVER and the org-S restart step on staging (secret `STAGING_SMOKE_PW_ADMINBS`); the AG-1 smoke path (secret `STAGING_SMOKE_PW_AG1`); PROD1 (#2373, draft since 09.12., last change 15.12.) to PROD3; LEARN-GUARD; AI1-F1, BK-d, BK-g, INTAKE-E2E; DEMO1 (#1540) and PLATFORM1 (#1541), held. `app.yunelora.ch` not read this run (UNKNOWN).

### AI
- **Fixed rule (IMPLEMENTED):** the TEAM follow-ups, READ-COST-3 and READ-COST-PAA read rules, plus all earlier TEAM and HEIM-DP rules. **Fixed rule (IN REVIEW):** the distance tie rule of TEAM-AUTOPLAN-2 (a synthetic table of 13 service postcodes, never a home or GPS), the AG-1 views and the AG-2 order path.
- **Test substitute (mock) (IMPLEMENTED, unchanged):** report draft from notes (BK-e2, AI1): a fake provider in CI; on staging the rule substitute «regelbasiert, keine KI».
- **Connected AI model: none has run.** Read-only count on `navora-staging` this run: **0** model call reservations, **0** switch events. AI1-F1 is not placed. D-35 rule A unchanged.

### In review and gates
| PR | Item | Head | CI on head | Ready report | Gate lines | Waiting |
|---|---|---|---|---|---|---|
| #3104 | TEAM-AUTOPLAN-2 | `498ab302` | all 6 `success`, `clean` | 01.01. 11:34 (joint) | `cra` clear (advisory), `uxa` clear, `lca` clear; **`aia` missing** | `aia`: start refused by a permission check; asked on #3104 at 11:44 |
| #3114 | PATH23-RESIDUE | `bd3c1d02` | all 6 `success`, `clean` | joint | none needed (`po`) | merge order |
| #3112 | AG-1 | `9d2b719a` | all 7 `success`, `clean` | joint | `cra`, `uxa`, `lca` clear | merge order |
| #3115 | AG-2 | `48730fb1` (gates read on `9093a965`) | `e2e` running, rest `success`, `unstable` | joint; CGR-422 fix 12:29 «not a ready report» | **`cra` blocked CGR-422 (S1)**, `uxa` clear, `lca` clear; **`aia` missing** | `eng` addendum with the new head, then new `cra` and `aia` lines |
| #3122 | `CLAUDE.md` step 0 (FE-178 (b), gov) | `97505038` | not read | docs | – | `po`, since 31.12. 19:39 (~17 h) |
| #3124, #3125, #3128, #3129, #3130 | `eng` journals, `lca`/`uxa`/`cra` gate reviews, PO cycle 11:39 | – | not read | docs | – | `po`, after today's click-path run (sharpened rule, `po` 11:39) |
| #2373 (draft) | PROD1 | `bcd19e6a` | not re-read | none | not named | after FE-175 (a) |
| ~55 probe PRs | red-test probes, draft, do not merge | – | not read | – | – | 63 open draft PRs in total |
| #1611, #1612, #1540, #1541 | HEIM1, floor plan V1, DEMO1, PLATFORM1 | – | not read | – | – | held since 19./20.11. |
| #1716 | Dependabot against `main` | `a49b06f3` | not read | – | – | targets `main` |
| #3 | M2 `recovery/main` → `main` | `c67871ef` | – | – | – | blocked by D-7, D-8 (owner) |

**Gate latency:** fast where the start worked. The joint ready report came at 11:34, contracts were released at 11:43, three roles were started at 11:43:49–51, and their lines were read at 11:55. The `cra` finding was answered by a pushed fix in 34 minutes. What waits: `aia` (the start was refused, so a person must «Run now» or the next `aia` schedule picks it up), and the `cra`/`aia` re-read of AG-2 on the new head.

**Open `agent:eng` issues: 39** (W52: 36). Not triaged by this task.

### Blocked
| Item | Owner | Needed by | Safe path |
|---|---|---|---|
| **Three smoke secrets:** `STAGING_SMOKE_PW_KUNDE2BS` (R1, the Block TEAM acceptance), `STAGING_SMOKE_PW_ADMINBS` (org-S restart, contract-end path), `STAGING_SMOKE_PW_AG1` (AG-1 path) | **founder** | now: the Block TEAM acceptance cannot start without R1 | GitHub → repository → Settings → Secrets and variables → Actions → New repository secret, one name each; the value never goes in chat, a document or a comment. Then `eng` starts `staging-accounts` |
| `aia` gate on #3104 and #3115 | founder (optional «Run now» of the `aia` task) or the next `aia` schedule | before the FE-175 merges | claude.ai → scheduled tasks → «Yunelora AI & Automation Architect» → Run now. This task does not start or change tasks |
| CGR-422 fix re-gate on #3115 | `eng` (addendum), `cra` | before the AG-2 merge | as asked by `po` on #3115 (10:50 UTC) |
| FE-178 (b) step 0 in the hourly Engineering task prompt | founder | now (the duty is in force) | edit the prompt of the hourly Engineering scheduled task; only the founder may |
| **Render build filter for documents-only merges** (FE-165 (e), open since 27.11.) | founder (free, one setting) | now | Render dashboard → service `navora-staging` → Settings → Build & Deploy → Build Filters → ignored path `docs/**`. Way back: delete the filter. Today two docs merges again deployed inside the window start (11:51 and 11:52 CET) |
| Placement of AI1-F1 and BK-d/BK-g; M9 content and date | `po`, founder | now | re-date `BK_ROADMAP.md`. Model values later go in Render → `navora-staging` → Environment (names in `briefs/AI1.md`), never in chat, GitHub or a document |
| Clinical owner (G-1, D-27); AG-Q2/Q3/Q4 and the medical-order question (`cra`/`lca`); B0-6 repository protection (D-7) | owner | before the blocked AG-2 parts and Phase B | unchanged |

### Milestone and date risks (read this run)
- **`BK_ROADMAP.md` v3 (27.11., unchanged):**
  - «AI1-F1, AI1 (b), INTAKE-E2E, HD-3c, HD-3d KW 51 – KW 2 (bis ca. 15.1.2027)»: **missed**. None is started or placed, and two weeks are left.
  - **BK-d KW 2–3 (11.–22.01.2027): cannot start on time** (its predecessor «AI1 Schritt (b) abgenommen» has not begun).
  - **BK-g KW 3–4 (18.–29.01.2027): will be missed** (escalation, fourth week).
  - Cause: founder order FE-175 put TEAM-AUTOPLAN-2, AG-1, AG-2 and path 23 first, then RN-3 rest and PROD1–3. Block TEAM is not accepted (R1 waits on a founder secret), and no staging window was green this week.
  - New estimate: UNKNOWN; Engineering's guess is BK-d not before February and BK-g not before March 2027, low confidence.
- **Blueprint §10 M9 Phase A 2027-03-12** («beide Abläufe und der BK-Auftragsablauf auf einem benannten Commit im Staging, alle Stoppfälle belegt»):
  - the home flow is accepted;
  - the outpatient team flow is partly accepted, and its acceptance has no date;
  - the BK flow lacks BK-d and BK-g;
  - B2-Kern to B11 have no estimate.
  - 10 weeks are left. **At high risk (escalation).**
- **Blueprint §10 M10:** OPEN.

### Architecture and platform concerns
1. **Staging evidence is stuck, not the code.** 0 green `staging-smoke` runs in a week, while `ci` is green on 112 of 117 pushes. The red paths are named causes: R1 (5, 9), smoke residue (23), and `57014` (26, cause UNKNOWN). Three of these need a founder secret or a test-data reset, not a product fix. As long as no window is green, no acceptance is possible, and the stock of merged, not accepted work grows: at least 90 package merges and 27 migrations (0223–0249) since 07.12.
2. **Host readiness takes long.** Today's window waited 37 minutes for three clean pg_cron minutes (limit «at most 15 min» per the workflow comment; UNKNOWN why it passed after 37). The pg_cron startup timeouts named in W52 are not explained.
3. **Stacked migrations on four branches** (0250–0267) land together. `eng` proved a clean probe merge in order (31.12. 21:09). After the AG-2 fix, the order and numbering must be checked again before the merge (Kernregel 8).
4. **The gate start depends on a permission check.** The `aia` start was refused today, and the FE-175 merges wait for it. One refused click can hold four packages.
5. **63 open draft PRs** and planning documents that are five weeks old make the state hard to read for the founder.

### Innovation proposals for the PO (PROPOSED, not decided)
1. **One «founder settings» list, kept current by `po`:** a fixed section at the top of `FOUNDER_STAGING_UEBERSICHT.md` listing each open founder setting (secret names, the Render filter, prompt steps) with the safe path and what it unblocks. Benefit: three secrets and one filter currently block the Block TEAM acceptance and make the smoke red; one list makes that one sitting. Cost: one PO edit per week. Way back: drop the section.
2. **Weekly `ci-repeat` on the `recovery/main` head, Sunday night** (repeated from W52, not decided): integrated evidence never older than a week. Cost: about 45 CI minutes per week, one workflow line (`eng`, no gate). Way back: remove the schedule.
3. **A fallback for a refused gate start:** if `fire_trigger` is refused, `po` posts the gate request (as today) and the role's next scheduled run reads open gate requests first. Benefit: no package waits on one refused click. Cost: one line in each role's prompt (founder) and in `PO_MERGE_PROCESS.md` §4a. Way back: remove the line.

---

## 2026-W52 (Mon 2026-12-21 to Sun 2026-12-27) · Friday entry, Fri 2026-12-25 13:00

Read at about 11:56–12:15 UTC on `recovery/main` `1254c2a9` (PO merge #2988, 24.12. 18:41 CET; nothing merged since), by the GitHub REST API (search of PRs merged into `recovery/main` since Fri 18.12. 12:00 UTC: **156**; merge commit and `ci` push run of each Engineering package; `ci` push runs on `recovery/main` since then: **155**; `staging-smoke` runs: **157**; `ci-repeat`: **3**; `staging-version`; `staging-accounts`: **0**; open PRs; open `agent:eng` issues), Render (service `navora-staging`, deploy list, read only) and Supabase `navora-staging` (`list_migrations`; one read-only count of the AI call reservation and switch-event tables, counts only, no rows). Engineering ran no test for this entry; every CI statement is a read of a named GitHub run. The entry covers Fri 18.12. 13:00 to Fri 25.12. 13:00 CET. Product name «Yunelora» (FE-155); technical identifiers unchanged.

**Headline (escalation, see «Milestone and date risks»):** **Block TEAM keeps growing, still no acceptance; the January BK windows are now practically lost.** 22 Engineering packages were merged with green CI on their merge commit (one exception, below), 8 migrations (0239 to 0246) are on staging, **nothing was accepted** (`ABNAHMEAKTE.md` unchanged since 11.12.). Two things improved: `ci-repeat` ran **10/10 three times** (latest 50943947619 on `1be7c484`, 22.12.), and on 24.12. 12:00–13:00 CET staging produced the **first `full=yes` window this task has seen since 09.12.** (`staging-smoke` 51562753087 on `281f1a95`, every path green after one rerun of 3 paths, with a Render deploy in between; **not yet read or counted by `po` or `eng`**, see below). But the founder widened the hand-over on 22.12. (FE-171: all TEAM follow-ups first), so the one TEAM hand-over has no date. **BK-d (planned KW 2–3, 11.–22.01.2027) and BK-g (KW 3–4, 18.–29.01.2027) are threatened for the third week; BK-d cannot start in KW 2** (AI1-F1, its predecessor, is not started or placed). **M9 Phase A (2027-03-12) stays at high risk.** New estimate: **UNKNOWN**; Engineering's rough guess is unchanged (BK-d not before February, BK-g not before March 2027, low confidence). Needed: `po` re-dates `BK_ROADMAP.md` with an end for the TEAM list, and the founder says whether M9 keeps its date with less content or moves.

### Contradictions found (README rule 10; documented, nothing changed)
1. **FE-150 (5) vs this task's step 6** (fourth week): the founder wants yes/no questions with a recommendation, not summaries. The newer founder decision holds; the push of this run carries the escalation sentence, one yes/no question with a recommendation and the PR link. Proposal for `po` unchanged.
2. **`BK_ROADMAP.md` v3 and `FOUNDER_STAGING_UEBERSICHT.md`** still dated 27.11. 15:39 («JETZT» = HEIM-DP; BK-d/BK-g «directly after HD-3d»). **Fifth week**, neither changed this week. They contradict FE-153, FE-156, FE-161, FE-166, FE-170 and FE-171. Proposal for `po` unchanged: re-date both.
3. **Blueprint V3.2 §8** (running 3.2.153, unchanged this week): still marks HEIM-DP «aktiv» and has no row for block TEAM (fourth week). Proposal for `po`: add TEAM, mark HEIM-DP accepted.
4. **Escalation table at the top of this file** (M2, M4 2026-12-18, M6, M8) is pre-FE-077 history (README rule 13); M4's date has passed. Proposal unchanged: mark it archived.
5. **This task's escalation rule** asks for a line in `IMPLEMENTATION_STATUS.md`; this task's hard rules forbid editing that file. The escalation is here, in the journal and in the push only.
6. **Fact, not a founder conflict:** `po` 24.12. 11:39 (and `eng` 11:25) wrote that `staging-smoke` 51562753087 on `281f1a95` «skipped its click paths». The run's jobs show the opposite: host readiness `success`, click paths job 159389212825 started 12:01 CET, «24 passed», then 3 failed paths (8, 13, 25) rerun green, job 159420659839 «full=yes on 281f1a95…». Nobody has read this window since. Named for `po` (In review, row 2).

### Active block and package
- **Block TEAM «Selbstorganisiertes Team»** (FE-153; FE-166 one hand-over; **FE-170** six packages, 18.12.; **FE-171** «Block TEAM jetzt vollständig fertig bauen, einschliesslich aller Folgepunkte», 22.12.). **State: in progress; partly accepted** (TEAM-1 with TEAM-1-F3 and TEAM-2 on `3f7db184`, 07.12.). Everything merged since 07.12. is **merged, not accepted**. The hand-over now waits for (a) every package of the TEAM follow-up list in *Active now* built and merged (FE-171 (a)), (b) R6 (`full=yes` without `57014`), (c) `ci-repeat` 10/10 on the named commit. Items that wait for another owner (Clinical Owner D-27: AUT-425, ADR-285 gap 2 / CGR-409; `cra`/`lca`: TEAM-READINESS-EDIT, CGR-406 after `lca` #2806, UXR-506) are built only after their answer, otherwise named as limits (FE-171 (d)).
- **Package now: READ-COST-3** (cause of the `57014` burst on the home-care paths 23–26; step 1 measure S0 done and merged #2981; step 2 attribution probe #2983, draft, do not merge). **Contract draft by `eng`: written** (24.12. 19:15) on docs PR #2987, with `aia` reviews 229–231 taken in; **waiting for `po`** (questions 1, 2, 4 and «burst delta today?») since 24.12. 19:15. State: **PLANNED (contract not approved)**.
- **Next in *Active now* (`po` 17:39 on 24.12.):** SMK-SCOPE-DOCS (draft on `recovery/main` since 22.12.) → rest of the TEAM list. PLANNED.
- **No `po` run since 24.12. 17:39** at the time of reading (about 19 h, holiday); `eng` ran hourly (journals on #2987). Cause UNKNOWN; this task does not read or change scheduled tasks.

### Delivered this week
**Acceptances: none.** `ABNAHMEAKTE.md` unchanged since 11.12. Gate of every merge below: «Simulation, synthetic data»; none «released for real persons and data».

**`ci-repeat` (integrated evidence, not an acceptance):** 50617489876 on `a944f9f1` (20.12.), 50845071986 on `0507e620` (21.12.), 50943947619 on `1be7c484` (22.12.): each `db` 10/10, `e2e` 10/10, verdict `success`. 12 packages were merged after `1be7c484`; none is covered by a `ci-repeat`.

**Engineering PRs merged into `recovery/main`, Fri 18.12. 13:00 to Fri 25.12. 13:00** (merge commit; `ci` push run on it, all jobs `success` unless noted). 22 packages. **Merged is not accepted (IMPLEMENTED = in `recovery/main` only).**
- **FE-170 packages (all six done):** #2833 SIGNED-OUT-SAID (`5bbbd14d`, 50460988070); #2842 FIELD-DEGRADE-1-F1 (`51b1214f`, 50495170837); #2850 SIGNAL-READ-LIMIT (`3f5609d2`, 50519307908); #2856 PAUSE-MOVE-F2, migration 0239 (`5f3a63af`, 50560920772); #2864 SAVED-SAID, 0240 (`4abb52a3`, 50592796050); #2871 LOOK-BACK-UNSEEN, 0241 (`719d5eb7`, 50615093889).
- **TEAM follow-ups (FE-171):** #2887 SIGNAL-RETRY-FOCUS (`9220dd09`, 50793322147); #2892 READINESS-LOCK, 0242 (`a0400f9d`, 50826459018); #2906 UXR-505 (`1be7c484`, 50938112975); #2913 GUARD-ORDER (`2bce7327`, 51140031852); #2934 COVER-OFFER-ONCE (AUT-434b, FE-172), 0243 (`f60d5948`, 51279195356); #2942 READ-COST-2 (`0b54887d`, 51312935206); #2955 READ-COST-2-F1a (`5e4e8955`, 51466330931); #2960 READ-COST-2-F1b, 0244 (`1b1d92b8`, 51485588479); #2969 AUT-431 signal part, 0245 (`6c593aa3`, 51547792828); #2980 COVER-BASE, 0246 (`f857b446`, 51617808385).
- **Test instrument and test code only:** #2820 SMK-SPLIT-BUSY (`6e0170f0`, 50297305590); #2877 AUT-415 (`2205ea93`, 50652870894); **#2826 SMK-GO-ON (`0613d306`, 50762382682: `e2e` job 156644707002 `failure`, other jobs green; `po` recorded green `ci` on the next commit `97dfe2a2`)**; #2900 FDF1-193 (`300684bf`, 50836690221); #2953 SMK-RESIDUE-2526 (`b947427e`, 51445001923; probe #2951 shows «merged» only because its head is contained); #2959 VIS1-3d-OWN-ITEM (`c3532b69`, 51475222207).
- **Other red `ci` push runs on `recovery/main`** (all on documents or PO merges): `e2e` on `76a15094`, `fe9e7760`, `9f606786` (fixed by FDF1-193), `00c7f92a`, `f1074a5b`; `staging` on `402f94c9`; `ui-screenshots` on `4f081c5c`. 155 runs: 147 `success`, 8 `failure`. The newest, 51636595013 on `1254c2a9`, is `success`.

**Not Engineering:** of the 156 merged PRs, about 33 are `eng` documents and journals, 44 PO cycles, the rest role reviews (`aia` 24, `uxa` 10, `cra`/`gov` 14, others).

### Operable on staging
- **App:** Render `navora-staging`, deploy `dep-dcmlifs0916s73ca9460`, commit **`1254c2a9`** (= `recovery/main` head), live since 24.12. 18:42 CET.
- **Database:** `navora-staging`, highest migration **20261021000246** `cover_base` = highest file in `supabase/migrations`. **App and database match: yes**; `staging-version` 51636595185 on `1254c2a9` `success`.
- **Executed on staging:** by automation only; no person's click-through recorded. `staging-smoke` since 18.12. 13:00: 157 runs, 4 `success`, 122 `failure`, 31 `cancelled`. Of the 4 `success`, three ran no click paths (docs-only scope or after 13:00); **one ran them all: 51562753087 on `281f1a95`, 24.12. 12:00–13:00, «24 passed», 3 failed (paths 8, 13, 25) and green on the one rerun, `full=yes`**; the app switched from `76a15094` to `86e7437a` during the paths (Render deploy of a documents merge). The job log carries no `57014` line (app log not read). Whether this window meets R6 is `po`'s reading: **OPEN**. Other windows this week red, mostly `57014` bursts on the home-care paths 23–26 (per `eng`/`po` journals 22.12. and 24.12.; e.g. 51547863438, 24.12., 23 passed, paths 23–26 red in one 9-minute burst). **No `staging-smoke` run today** (no merge since 24.12. 18:41).

| Newly merged this week (merged, not accepted) | Role and click path | Run on staging? |
|---|---|---|
| The sign-in page says plainly that she is signed out; a sign-in service that does not answer is not called «signed out» (SIGNED-OUT-SAID) | any role → `/login` | sign-in yes (every smoke); the «no answer» case only in CI |
| On `/field`: what she typed stays when a list is missing (FIELD-DEGRADE-1-F1); after the start the closed section says how many entries were not on her screen, only her tap counts (LOOK-BACK-UNSEEN); a closed case is named (PAUSE-MOVE-F2) | carer `/field` (390 px) → visit | partly (path 23 finishes a visit); fault cases only in CI |
| On `/team`: «gespeichert» with day and time, «Abbrechen» waits for the answer (SAVED-SAID); a paused case not ready refuses a move after its end (PAUSE-MOVE-F2); a signal read without answer is given up at the next tick, «Erneut laden» always asks and keeps her focus (SIGNAL-READ-LIMIT, SIGNAL-RETRY-FOCUS, UXR-505) | team nurse `/team` → plan a visit / case card / signal line | planning yes (paths 23–26, in the one `full=yes` window); fault and focus cases in CI only |
| An intake edit or a returning referral that empties a readiness entry takes the case pause lock (READINESS-LOCK) | organisation intake | no (CI pgTAP) |
| A visit is recorded once as «offered» even when two people open `/field` at once (COVER-OFFER-ONCE); cover figures count a visit taken before any sync, and the help says so (COVER-BASE) | carer `/field`; organisation `/analytics` | no (0 cover events on staging, by contract no path) |
| `/field` and `/team` run at most 4 reads at a time, safety and continuity first, and log how long they waited; the signal page refreshes every 30 s instead of 15 s (READ-COST-2, -F1a, -F1b, AUT-431) | all roles, no visible change intended | yes (every smoke reads them); the `57014` burst on paths 23–26 is **not** gone (24.12. morning) |

**Not yet built or not accepted:** the TEAM hand-over and its rest list (READ-COST-3, SMK-SCOPE-DOCS and further items in *Active now*); every package above; TEAM-AUTOPLAN-2, TEAM-COVER; PROD1 (#2373, draft since 09.12., not updated since 15.12.) to PROD3; CONTRACT-END-COVER on staging (no administrator account; `staging-accounts` not run since 06.12.); BK-d, BK-g, AI1-F1, INTAKE-E2E; DEMO1 (#1540), PLATFORM1 (#1541) held. `app.yunelora.ch` not read this run (UNKNOWN).

### AI
- **Fixed rule (IMPLEMENTED):** cover offer once and cover base (COVER-OFFER-ONCE, COVER-BASE), readiness lock, pause and move (PAUSE-MOVE-F2), read order and limit (READ-COST-2 family), signal page throttle (AUT-431), plus all earlier TEAM and HEIM-DP rules (unchanged).
- **Test substitute (mock) (IMPLEMENTED, unchanged):** report draft from notes (BK-e2, AI1): fake provider in CI; on staging the rule substitute «regelbasiert, keine KI».
- **Connected AI model: none has run.** Read-only count on `navora-staging` this run: **0** model call reservations, **0** switch events. AI1-F1 not placed. D-35 rule A unchanged.

### In review and gates
| PR | Item | Head | CI on head | Ready report | Gate lines | Waiting |
|---|---|---|---|---|---|---|
| #2987 | READ-COST-3 contract draft + step-2 records (docs) | `d31ba0fe` | not re-read (`eng` 23:15: `c25bc8e5` six runs `success`) | – | `aia` 229–231 answered | **`po` since 24.12. 19:15 (~18 h)** |
| – | R6 reading of window 51562753087 (`full=yes` on `281f1a95`, 24.12.) | – | – | – | – | **`po`, not yet read (contradiction 6)** |
| #2983 (draft) | READ-COST-3 attribution probe, do not merge | – | not read | – | – | – |
| #2989, #2990, #2991 | `uxa` review, `lca` SIGNED-OUT-SAID A3 answer (#2806), `aia` reviews 229–231 | – | not read | docs | – | `po` |
| #2373 (draft) | PROD1 | `bcd19e6a` | not re-read | none | not named | after the TEAM hand-over (FE-156, FE-161) |
| 57 probe PRs | red-test probes, draft, do not merge | – | not read | – | – | **7 more than in W51** |
| #1611, #1612, #1540, #1541 | HEIM1, floor plan V1, DEMO1, PLATFORM1 | – | not read | – | – | held since 19./20.11. |
| #1716 | Dependabot against `main` | `a49b06f3` | not read | – | – | targets `main` |
| #3 | M2 `recovery/main` → `main` | `1254c2a9` | – | – | – | blocked by D-7, D-8 (owner) |

**Gate latency:** short and steady. Example COVER-BASE: ready 24.12. 16:08, `cra` started 16:40, clear 16:43, merged 16:45. All six FE-170 packages went from founder order (18.12. 18:45) to merged in under two days (20.12. 10:45). The long waits are R6 and, today, the PO holiday gap.

**Open `agent:eng` issues: 36** (W51: 33). Not triaged by this task.

### Blocked
| Item | Owner | Needed by | Safe path |
|---|---|---|---|
| A defined end of the TEAM follow-up list, so the one hand-over (FE-166, FE-171) gets a date | `po` (list), founder (whether owner-dependent items may stay as named limits, FE-171 (d)) | now, if BK-d/BK-g or M9 are to be planned | `po` numbers the remaining TEAM items with an estimate in *Active now*; founder answers whether the hand-over waits for D-27 items |
| R6 reading of the 24.12. `full=yes` window | `po` | next PO run | read 51562753087 (jobs 159389212825, 159420659839); decide whether «green after one rerun, deploy in between» counts |
| **Render build filter for documents-only merges** (FE-165 (e), open since 27.11.; again the cause of a deploy inside the only `full=yes` window) | **founder** (free, one setting) | now | Render dashboard → service `navora-staging` → Settings → Build & Deploy → Build Filters → ignored path `docs/**`. Way back: delete the filter. `eng` then adjusts the `staging-version` check |
| Accounts for the contract-end path and a fresh smoke client (READ-COST-3 option R1) | founder | before CONTRACT-END-COVER is shown on staging; R1 only if `po` chooses it | GitHub → repository → Settings → Secrets and variables → Actions → new repository secret (`STAGING_SMOKE_PW_ADMINBS`; for R1 a new name from the READ-COST-3 draft), value never in chat or a document; then `eng` starts `staging-accounts` |
| Placement of AI1-F1 and BK-d/BK-g; M9 content and date | `po`, founder | now | re-date `BK_ROADMAP.md`; model values later in Render → `navora-staging` → Environment (names in `briefs/AI1.md`), never in chat, GitHub or a document |
| Clinical owner (G-1, D-27); B0-6 repository protection (D-7); founder walk-through of HEIM-DP | owner | before TEAM limits can close; before Phase B | unchanged |

### Milestone and date risks (read this run)
- **`BK_ROADMAP.md` v3 (27.11., unchanged):** «AI1-F1, AI1 (b), INTAKE-E2E, HD-3c, HD-3d KW 51 – KW 2 (bis ca. 15.1.2027)»: **will be missed**; none started or placed, three weeks left including the holidays. **BK-d KW 2–3 (11.–22.01.2027): cannot start on time** (predecessor «AI1 Schritt (b) abgenommen» not begun). **BK-g KW 3–4 (18.–29.01.2027): threatened** (escalation, third week). Cause: Block TEAM is not handed over and its scope grew by founder order (FE-170, FE-171); after it come PROD1–3 and TEAM-AUTOPLAN-2 (FE-156, FE-161). New estimate: UNKNOWN; Engineering guess BK-d not before February, BK-g not before March 2027, low confidence.
- **Blueprint §10 M9 Phase A 2027-03-12** («beide Abläufe und der BK-Auftragsablauf auf einem benannten Commit im Staging, alle Stoppfälle belegt»): home flow accepted; outpatient team flow partly accepted, hand-over without date; BK flow lacks BK-d and BK-g; B2-Kern to B11 have no estimate. 11 weeks left. **At high risk (escalation)**; if BK-g lands in March, B11 has no time before 12.03. Estimate UNKNOWN.
- **Blueprint §10 M10:** OPEN.

### Architecture and platform concerns
1. **Unverified stock keeps growing.** Since the last acceptance (07.12.): at least 80 package merges (58 in W51, 22 this week) and at least 24 migrations (0223–0246). Three `ci-repeat` 10/10 this week are good news, but 12 packages came after the newest one, and no named commit has both `ci-repeat` and an R6 window.
2. **`e2e` flakes on documents merges.** Five of eight red `ci` push runs were `e2e` on merges that changed only documents (one was fixed as FDF1-193, one as VIS1-3d-OWN-ITEM). A red `e2e` on a docs merge is a test fault by definition; each costs a PO cycle. Worth a count per week (proposal 2).
3. **Staging read load is partly self-made.** `eng` measured (24.12. 19:10, read only) that the smoke client account holds 1,280 running or future orders plus 352 recent ones, so every `/order` open runs the cover rule about 1,630 times, and 288 open gap orders. The `57014` bursts may say more about smoke residue than about the product at pilot volume; READ-COST-3 addresses it first. Until then, R6 measures the test data as much as the code.
4. **pg_cron startup timeouts** (`eng` 23:15): one whole night (17./18.12.) of «job startup timeout» for all four jobs, including 12 missed cover-event runs and the night planning run; 15 more since, all in click-path windows. Cause UNKNOWN. For real persons a missed planning or signal run must be visible to the team (CGR-418 (a), AUT-450).
5. **57 open probe PRs** and five-week-old planning documents make the state hard to read for the founder.

### Innovation proposals for the PO (PROPOSED, not decided)
1. **A countable TEAM rest list (burn-down):** `po` gives each remaining TEAM item a number, an owner and a size (S/M/L), and `eng` reports «n of N done» in every staging report. Benefit: the founder sees when the one hand-over comes and can decide FE-171 (d) limits early; BK and M9 can be re-dated. Cost: one PO edit, one line per `eng` report. Way back: drop the counter.
2. **Scheduled `ci-repeat` on the `recovery/main` head, Sunday night:** one 10/10 run per week on whatever is merged. Benefit: the integrated evidence is never more than a week old, so the hand-over does not wait for a fresh repeat, and docs-merge `e2e` flakes are counted. Cost: about 45 CI minutes per week, one workflow line (`eng`, no gate). Way back: remove the schedule.
3. **Smoke data reset before each window** (generalises READ-COST-3 R1/R2): the smoke starts from a known, small synthetic data set each morning instead of growing residue. Benefit: R6 measures the product, not three weeks of leftovers; results become comparable day to day. Cost: one `eng` package (script plus a founder secret for a fresh account, or a `po`-approved withdraw/delete script as on 01.12.). Way back: keep the current account and stop the reset.

---

## 2026-W51 (Mon 2026-12-14 to Sun 2026-12-20) · Friday entry, Fri 2026-12-18 13:05

Read at about 11:56–12:05 UTC on `recovery/main` `e62a55a9` (PO merge #2819), by the GitHub REST API (search of PRs merged into `recovery/main` since Fri 11.12. 12:00 UTC: **302**; merge commit and `ci` push run of each Engineering package; `ci` push runs on `recovery/main` since then: **299**, 277 `success`, 21 `failure`, 1 `cancelled`; `staging-smoke` runs since then: **304**; `staging-version`; `ci-repeat`; `staging-accounts`; open PRs; open `agent:eng` issues), Render (service `navora-staging`, deploy list, read only; service `yunelora-prod`, read only) and Supabase `navora-staging` (`list_migrations`; one read-only count of the AI call reservation and switch-event tables, counts only, no rows). Engineering ran no test for this entry; every CI statement is a read of a named GitHub run. The entry covers Fri 11.12. 13:00 to Fri 18.12. 13:00 CET. Product name «Yunelora» (FE-155); technical identifiers unchanged.

**Headline (escalation, see «Milestone and date risks»):** **a week of building, no acceptance.** 58 Engineering packages were merged with green CI (one merge commit with a red `db` job, below), 16 migrations (0223 to 0238) are on staging, but **nothing was accepted** and **no `ci-repeat` ran** since 11.12. Block TEAM cannot be handed over (FE-166) because none of the **80 staging windows** met R6 (`full=yes` without `57014`, per `po` 12:39). The causes in the newest windows are no longer `57014` in the job logs: a smoke that reads a split take wrongly (SMK-SPLIT-BUSY, #2820), and Render deploys of documents merges during the click paths (window 80). **The `BK_ROADMAP.md` v3 windows BK-d (KW 2–3, 11.–22.01.2027) and BK-g (KW 3–4, 18.–29.01.2027) stay threatened (second week), and M9 Phase A (2027-03-12) is now at high risk:** AI1-F1, BK-d and BK-g are not started and not placed; after the TEAM hand-over the queue is PROD1–3 and TEAM-AUTOPLAN-2 (FE-156, FE-161). New estimate: **UNKNOWN**; Engineering's rough guess for BK-g is March 2027, low confidence, which would leave no room for B11 before 12.03. Needed: `po` re-dates `BK_ROADMAP.md`, and the founder says whether M9 keeps its date and content or AI1-F1 moves forward. **One free founder setting would remove one red cause at once:** the Render build filter for documents-only merges (FE-165 (e), open since 27.11.; «Blocked», row 2).

### Contradictions found (README rule 10; documented, nothing changed)
1. **FE-150 (5) vs this task's step 6** (third week): the founder wants yes/no questions with a recommendation by push, not summaries. The newer founder decision holds; the push of this run carries the escalation sentence, one yes/no question with a recommendation and the PR link. Proposal for `po` unchanged: confirm or adjust the weekly prompt.
2. **`BK_ROADMAP.md` v3 and `FOUNDER_STAGING_UEBERSICHT.md`** still dated 27.11. 15:39 («JETZT» = HEIM-DP; BK-d/BK-g «directly after HD-3d»). Fourth week; neither file changed this week. Proposal for `po` unchanged: re-date both against FE-153, FE-156, FE-161, FE-166.
3. **Blueprint V3.2 §8** (running 3.2.153): diagram and table still mark HEIM-DP «aktiv» and have no row for block TEAM (third week). Proposal for `po`: add TEAM, mark HEIM-DP accepted.
4. **Escalation table at the top of this file** (M2, M4 2026-12-18, M6, M8) is pre-FE-077 history (README rule 13). M4's date is today; it is not a running milestone. Proposal unchanged: mark it archived (as `IMPLEMENTATION_STATUS.md` did on 27.11.).
5. **Brief `CONTRACT-END-COVER.md`** says «the build starts after the one TEAM hand-over (FE-166 (c))»; FE-169 (c) and (e) (15.12.) let `eng` build it before the hand-over, and it was merged on 16.12. The founder decision holds; the brief line is stale (`po` file, not changed here).
6. **This task's escalation rule** asks for a line in `IMPLEMENTATION_STATUS.md`; the task's hard rules forbid editing that file. This run writes the escalation here, in its journal and in the push only.

### Active block and package
- **Block TEAM «Selbstorganisiertes Team»** (FE-153; one hand-over after all parts are built and tested, FE-166). **State: in progress; partly accepted** (TEAM-1 with TEAM-1-F3 and TEAM-2 on `3f7db184`, 07.12.). Everything merged since 07.12. is **merged, not accepted**. Hand-over condition (FE-166 (a)): one `staging-smoke` window `full=yes` without `57014`, all paths green, then `ci-repeat` 10/10 (`db`, `e2e`) on the named integrated commit. **Open: R6.** 80 windows counted by `po`, none meets R6; the last `ci-repeat` is 48695988588 on `112fe10d` (11.12., `success`), older than every package below.
- **Trial SMK-MORNING** (#2809, merged `df518333` 18.12. 09:41): click paths after a merge start only 06:00–13:00 Europe/Zurich, until 2026-12-21 09:41; `eng` counts long stalls and merges per day. Result: OPEN (from 21.12.).
- **Package in build: SMK-SPLIT-BUSY** (test instrument only, brief approved by `po` 18.12. 11:39, no gate): paths 23 to 26 count the pause of a split take as busy, as the product does. **IN REVIEW (draft)** #2820, head `2c71251a`, six check runs `success` (`app`, `db`, `e2e`, `ui-screenshots`, `staging`, `codeql`); no `Paket prüfbereit:` yet.
- **Next in *Active now* (`po` 11:39):** SIGNED-OUT-SAID (contract by `po` first, with AUT-409), SMK-GO-ON, FIELD-DEGRADE-1-F1, SIGNAL-READ-LIMIT, PAUSE-MOVE-F2, SAVED-SAID, LOOK-BACK-UNSEEN → EMPTY-404; as soon as one window meets R6: `ci-repeat` 10/10 and the TEAM hand-over ahead of every build. PLANNED.

### Delivered this week
**Acceptances: none.** `ABNAHMEAKTE.md` unchanged since 11.12.; no `ci-repeat` run since 48695988588 (11.12.). Gate of every merge below: «Simulation, synthetic data»; none «released for real persons and data».

**Engineering PRs merged into `recovery/main`, Fri 11.12. 13:00 to Fri 18.12. 13:00** (merge commit; `ci` push run on it, all jobs `success` unless noted). 58 packages. **Merged is not accepted (IMPLEMENTED = in `recovery/main` only).**
- **Read cost on staging (`57014`), behaviour- and output-preserving, gate `cra`:** #2478 FIELD-57014b, migrations 0223–0224 (`297056b2`, 48816260627); #2510 FIELD-57014c C1+C2, 0225 (`7bef0543`, 49041471644); #2532 FIELD-57014d D1, 0226 (`29bdcf39`, 49129181550); #2558 D2, 0227 (`ccbc0386`, 49193305080); #2563 C4 incl. the LEAVE1 check of FE-167, 0228 (`c9bb604c`, 49221237777); #2579 TEAM acceptance fixes, CGR-358 (`67d517c4`, 49237287346); #2625 VISIT-STEP-RECHECK, 0230 (`bbc3bc50`, 49501882938); #2645 FIELD-ASSESS-COUNT, 0231 (`633d7a34`, 49580096380); #2684 GUARD-NO-PILEUP (`7b53e804`, 49770174298); #2699 FIELD-SINCE-FAST, 0235 (`1f22a8ca`, 49839041127); #2783 OVERLAP-READ (`40095927`, 50118638646); #2801 QUEUE-READ (`7dd1ec58`, 50178352744); #2637 READ-RETRY (`2305abb1`, 49554259123).
- **Team planning and cover (fixed rules):** #2604 FIELD-COVER-OVERLAP, 0229, FE-168 (`e1ecef4d`, 49387648776); #2655 CONTRACT-END-COVER, 0232, FE-169 (`065c97fa`, 49704664054); #2666 TAP-LOCK-ORDER, 0233 (`0b1beaec`, 49721514090); #2673 TAP-LOCK-ORDER-F1, 0234 (`6398f810`, 49745944297); #2759 PAUSE-MOVE, 0236 (`b1487425`, 50072340163); #2772 PAUSE-MOVE-F1, 0237 (`84260575`, 50091483081).
- **`/field` and `/team` never lose work or hide a failed read:** #2690 FIELD-TEXT-KEEP (`f9911584`, 49801264737); #2703 FIELD-DRAFT-MISSING (`87746e98`, 49853127593); #2716 FIELD-NO-NET (`62c12814`, 49900599030); #2722 EMPTY-FORM-GUARD (`0cf0e546`, 49925169576); #2729 TEAM-DEGRADE 1 (`4e0460ac`, 49961311379); #2740 TEAM-DEGRADE 2 (`b6b57509`, 49986181546); #2789 FIELD-DEGRADE-1a, 0238 (`e2f44950`, 50141803406); #2791 FIELD-DEGRADE-1b (`905c6132`, 50153984778); #2752 OPS-AGE-HYDRATE (`2c2a8915`, 50017758768); #2757 TEAM-DUE-HYDRATE (`ae18ab94`, 50032011526); #2756 TEAM-WIDTH-390 (`242fa34d`, 50046623850); #2768 TEAM-WIDTH-390-F1 (`a7dddc21`, 50085435101).
- **Sign-in and sign-out:** #2745 SIGN-IN-WAIT (`2e933e83`, 50003665993); #2811 SIGN-IN-WAIT-F1 (`e021736c`, 50279249526).
- **Staging smoke instrument and test infrastructure (test files and workflows only):** #2486 SMK-P23 (`72597d71`, 48860629244); #2498 SMK-P23-REOPEN (`49e72124`, 48986756254); #2522 FIELD-57014c-C3 (`38150f4e`, 49077832596); #2531 CI-RED-1213 (`6e592ef4`, 49072809023); #2534 E2E-ERRCTX (`592ac2eb`, 49083027222); #2544 STG-SMK-P23-LINE (`dbb09435`, 49105083697); #2546 CI-RED-1213b (`c6f7a121`, 49110716177); #2581 STG-DRYRUN-RETRY (`b5dd8da5`, 49246417935); #2585 E2E-ADM1-RESTORE (`d83dbb3e`, 49277866358); #2594 SMK-P24 (`84195880`, 49324790286); #2597 SMK-NAV-ROUTE-ERROR (`96211874`, 49350696000); #2614 SMK-HOST-READY (`ec99f184`, 49421770227); #2628 SMK-HOST-LAG (`1cfda693`, 49514711752); #2633 SMK-P24-BUSY (`0beb9d19`, 49531716299); #2650 SMK-ORDER (`125952dd`, 49642372149); #2667 STG-CEC-ADMIN (`d1947ab4`, 49728516369); **#2675 PGTAP-235-STABLE (`9d93ee08`, 49737015155: `db` job `failure`, job 153216429062; other jobs green; the next push run 49745944297 on `6398f810` is `success`)**; #2682 SMK-P23-FINISHED (`5f748477`, 49755914246); #2697 CI-RED-1216 (`9d1f421f`, 49826434397); #2708 SMK-RESTART-NAME (`a54bb886`, 49874907233); #2724 SMK-P3-WINDOW (`54c936bf`, 49936259310); #2732 SMK-P3-WINDOW-F1 (`e29ca8ed`, 49952736827); #2762 SMK-P23-LEFTOVER (`44b6f5d1`, 50055249337); #2779 SMK-P3-REOPEN (`d722c56b`, 50104006843); #2809 SMK-MORNING (`df518333`, 50259066315).
- **Probe PRs #2593, #2755, #2763** show as «merged» only because their heads are contained in the package merges above.
- **Other red `ci` push runs on `recovery/main`** (documents or PO merges, not package merge commits): `staging` job red on `418e7cde`, `7deef399`, `43eeea09`, `eb3bd898` (13./14.12.), `ab80c5de`, `d3a97388`, `6b932f17`, one cancelled on `3904f593`; `e2e` red on `211c7a19`, `3d841009`, `f6fbfdc4`, `fd4243c2`, `5a3da58f`, `a087850a`; `db` on `3e3bc5b4`; `app` on `2cbb23fe`, `ad8ba233`; `ui-screenshots` on `f2e4ff58`, `adaab646`, `cf8243a4`, `6a987896`. Each was followed by green push runs; the newest `ci` push run, 50284900254 on `e62a55a9`, is `success`. Causes not re-read by this task (several were named by `eng` as CI-RED-1213, -1213b, -1216 and fixed above).

**Not Engineering:** of the 302 merged PRs, 67 are `eng` documents and journals, 103 PO cycles, the rest role reviews and journals.

### Operable on staging
- **App:** Render `navora-staging`, deploy `dep-dciher7lk1mc738qv8l0`, commit **`e62a55a9`** (= `recovery/main` head), live since 12:23 CET.
- **Database:** `navora-staging`, highest migration **20261021000238** `field_degrade1a_look_back_record` = highest file in `supabase/migrations`. **App and database match: yes**; `staging-version` 50284900164 on `e62a55a9` `success`.
- **Executed on staging:** by automation only; no person's click-through recorded. `staging-smoke` since 11.12. 13:00: 304 runs, 10 `success`, 181 `failure`, 112 `cancelled`, 1 running. **No window met R6** (80 counted by `po`, journal 12:39; this task did not open the logs of the 10 `success` runs). Today: window 78 (50259222362) red on path 5, then path 23 after a deploy; window 79 (50265581997) red, 17 passed, path 23 refused by the smoke's own misreading of a split take, 8 not run; window 80 (50278278915 on `c613cc63`) red, paths 1–6 green, path 7 HTTP 502 while Render switched to `e62a55a9` (deploy of a PO documents merge during the paths). Run 50284900174 on `e62a55a9` was in progress at the time of reading. No `57014` in today's job logs (per `eng` 11:11 and `po` 12:39; app log not read).

| Newly merged this week (merged, not accepted) | Role and click path | Run on staging? |
|---|---|---|
| A visit covered by a colleague counts as busy in every overlap check; an overlap is **shown as a fact, not refused** (FIELD-COVER-OVERLAP; whether to refuse is UNKNOWN, clinical owner D-27) | team nurse `/team` → plan a visit | partly (paths 23–26 plan visits); not proven as its own path |
| A recorded contract end releases the carer's later shifts once confirmed, so another team can take them days earlier (CONTRACT-END-COVER) | administration of the organisation → contract end → confirm; client sees «noch nicht gedeckt» | **no**: Testorganisation S has no administrator on staging; the accounts need the founder secret `STAGING_SMOKE_PW_ADMINBS` (STG-CEC-ADMIN); `staging-accounts` last ran 06.12. |
| No visit is moved into a pause; a longer stay gets a new end in one act; a closed case's visit is not moved to today (PAUSE-MOVE, -F1) | team nurse `/team` → case card → pause / extend | not shown as its own path |
| Absence or end of access is never lost when two people act at once (TAP-LOCK-ORDER, -F1) | carer `/field` → absence; administration | no (CI pgTAP only) |
| On `/field`: unsent text survives the error page and a lost connection; «Einsatz abschliessen» makes the report draft in the same request; a list that could not be read is named in one box; her day stays when «Seit deinem letzten Einsatz» fails (FIELD-TEXT-KEEP, FIELD-NO-NET, FIELD-DRAFT-MISSING, FIELD-DEGRADE-1a/1b, EMPTY-FORM-GUARD) | carer `/field` (390 px) → visit → report | partly (path 23 finishes a visit); fault cases only in CI |
| On `/team`: a list or part that could not be read says so, the page stays (TEAM-DEGRADE 1, 2); long names stay in their card at 390 and 320 px and 200 % text (TEAM-WIDTH-390, -F1); times on offer and exception cards no longer jump (TEAM-DUE-HYDRATE, OPS-AGE-HYDRATE) | team `/team`, carer `/field` | layout in `ui-screenshots` (CI); on staging only as part of paths |
| After the password she is led on, never to a guessed page; «Abmelden» on `/start` signs this device out at once (SIGN-IN-WAIT, -F1) | any role → `/login` → `/start` → «Abmelden» | sign-in **yes** (every smoke); path 27 (sign-out) **not yet run** |
| Faster reads with the same result: `/field`, `/team`, client orders, take candidates, overlap check, signal read (FIELD-57014b/c/d, VISIT-STEP-RECHECK, FIELD-ASSESS-COUNT, FIELD-SINCE-FAST, OVERLAP-READ, QUEUE-READ, GUARD-NO-PILEUP, READ-RETRY) | all roles, no visible change intended | **yes** (every smoke reads them); effect on R6 not yet proven |

**Not yet built or not accepted:** the TEAM hand-over (R6, `ci-repeat` 10/10); every package above; TEAM-AUTOPLAN-2, TEAM-COVER; PROD1 (#2373, draft since 09.12.) to PROD3; `app.yunelora.ch`: whether the domain points at `navora-staging` (FE-164 (A), founder click) was **not read** (UNKNOWN); `yunelora-prod` Render service unchanged (Starter, Frankfurt, auto-deploy off, last update 09.12.); BK-d, BK-g, AI1-F1, INTAKE-E2E; DEMO1 (#1540), PLATFORM1 (#1541) held.

### AI
- **Fixed rule (IMPLEMENTED):** cover and overlap (FIELD-COVER-OVERLAP), contract end release (CONTRACT-END-COVER), pause and stay (PAUSE-MOVE, -F1), lock order (TAP-LOCK-ORDER, -F1), team week proposal and night run (TEAM-AUTOPLAN-1), replacement proposal (TEAM-AUTOPLAN-3), absence and take (TEAM-2), all HEIM-DP planning rules (unchanged).
- **Test substitute (mock) (IMPLEMENTED, unchanged):** report draft from notes (BK-e2, AI1): fake provider in CI; on staging the rule substitute «regelbasiert, keine KI».
- **Connected AI model: none has run.** Read-only count on `navora-staging` this run: **0** model call reservations, **0** switch events. AI1-F1 not placed. D-35 rule A unchanged.

### In review and gates
| PR | Item | Head | CI on head | Ready report | Gate lines | Waiting |
|---|---|---|---|---|---|---|
| #2820 (draft) | SMK-SPLIT-BUSY (test only) | `2c71251a` | six check runs `success` | none yet | none (no gate, brief) | brief approved 11:39 today |
| – | TEAM hand-over | `e62a55a9` on staging | last `ci-repeat` 48695988588 on `112fe10d` (11.12.) | – | gates of each merged package given | R6 open since 09.12.; trial until 21.12. |
| #2373 (draft) | PROD1 | `bcd19e6a` | not re-read | none | not named | after the TEAM hand-over (FE-156, FE-161) |
| #2817, #2818, #2821 | `cra`, `uxa` gate records, PO cycle 12:39 | – | not read | docs | – | `po` merges after the running click paths end |
| 50 probe PRs | red-test probes, draft, do not merge | – | not read | – | – | **20 more than in W50** |
| #1611, #1612, #1540, #1541 | HEIM1, floor plan V1, DEMO1, PLATFORM1 | – | not read | – | – | held since 19./20.11. |
| #1716 | Dependabot against `main` | `a49b06f3` | not read | – | – | targets `main` |
| #3 | M2 `recovery/main` → `main` | `e62a55a9` | – | – | – | blocked by D-7, D-8 (owner) |

**Gate latency:** short. SIGN-IN-WAIT-F1: gates started 11:40, `cra` clear 11:42, `uxa` clear 11:44, merged 11:47. One process wait: the ready report of SMK-MORNING (01:01) was missed by the PO signal check for eight hours; `po` changed its own check on 18.12. 09:39. The long wait is R6, not reviews.

**Open `agent:eng` issues: 33** (unchanged since W49). Not triaged by this task.

### Blocked
| Item | Owner | Needed by | Safe path |
|---|---|---|---|
| A staging window that meets R6, for the TEAM hand-over | `eng` (SMK-SPLIT-BUSY), `po` (no merge while click paths run) | now; every later block reuses the evidence | trial SMK-MORNING until 21.12.; result read then. Larger plan stays declined (FE-169 (a)) unless new measurements change the case |
| **Render build filter for documents-only merges** (FE-165 (e), open since 27.11.) | **founder** (free, one setting) | now: window 80 broke on a documents deploy | Render dashboard → service `navora-staging` → Settings → Build & Deploy → Build Filters → ignored path `docs/**`. Effect: a merge that only changes `docs/` no longer redeploys staging. Then the app commit on staging can be older than the `recovery/main` head; acceptances already name a «runtime-identical» commit, and `eng` would adjust the `staging-version` check. Way back: delete the filter |
| Accounts for the contract-end path on staging | founder | before CONTRACT-END-COVER is shown on staging | GitHub → repository → Settings → Secrets and variables → Actions → new repository secret `STAGING_SMOKE_PW_ADMINBS` (at least 12 characters, value never in chat or a document); then `eng` starts `staging-accounts`. Whether it is set: UNKNOWN (secret names not readable by this task; `staging-accounts` not run since 06.12.) |
| Placement of AI1-F1 and BK-d/BK-g; M9 content and date | `po`, founder | now, if January windows and M9 are to hold | re-date `BK_ROADMAP.md`; founder decides M9 scope or date; model values later in Render → `navora-staging` → Environment (names in `briefs/AI1.md`), never in chat, GitHub or a document |
| `app.yunelora.ch` on the current build (FE-164 (A)) | founder | when the founder wants to test under the domain | unchanged from W50 (Render custom domains; Infomaniak CNAME `app` → `navora-staging.onrender.com`); name and logo check (FE-162 (6)) stays a founder matter |
| Founder walk-through of HEIM-DP; clinical owner (G-1, D-27); B0-6 repository protection (D-7) | founder / owner | before HEIM-DP close; before Phase B (B12) | unchanged |

### Milestone and date risks (read this run)
- **`BK_ROADMAP.md` v3 (27.11.):** «HD-… bis ca. KW 51 (18.12.)»: met in W49. «AI1-F1, AI1 (b), INTAKE-E2E, HD-3c, HD-3d KW 51 – KW 2»: **missed for KW 51**; none started or placed. **BK-d KW 2–3 (11.–22.01.2027) and BK-g KW 3–4 (18.–29.01.2027): threatened (escalation, second week).** Cause: block TEAM is not handed over (R6), and after it come PROD1–3 and TEAM-AUTOPLAN-2 by founder order; AI1-F1 must precede BK-d. New estimate: UNKNOWN; Engineering guess BK-d not before February, BK-g not before March 2027, low confidence. Needed: placement by `po`/founder (Blocked, row 4).
- **Blueprint §10 M9 Phase A 2027-03-12** («both flows and the BK order flow on one named commit on staging, all stop cases evidenced»): home flow accepted; outpatient team flow partly accepted, hand-over waits on R6; BK flow lacks BK-d and BK-g; B2-Kern to B11 have no estimate; staging has not produced a fully green window since 09.12. 12 weeks left, including the holidays. **At high risk (escalation)**; if BK-g lands in March, B11 (overall test of both flows) has no time before 12.03. Estimate UNKNOWN.
- **Blueprint §10 M10:** OPEN.

### Architecture and platform concerns
1. **Unverified stock grows.** 58 package merges and 16 migrations this week, on top of the stock since 07.12., with no acceptance and no `ci-repeat` on any of them. Each package is CI-green and gated, but the integrated whole has not been repeated (10/10) or run end-to-end on staging. The larger the stock, the harder it is to name the cause when the first R6 window or `ci-repeat` fails. `po` named the same point (09:50) and holds new UX follow-ups behind the hand-over.
2. **R6 is now blocked by the instrument and by deploys, not (only) by the database.** Today's job logs show no `57014`; the reds were the smoke's own reading of a split take, a 502 during a Render switch and a rerun at the 10-minute limit. Whether the staging database still stalls (window 78, path 5) is UNKNOWN (`po`, `eng`). The free build filter and «no merge while paths run» address the deploy part; SMK-SPLIT-BUSY the instrument part.
3. **The smoke re-implements product rules** (busy time, free slots, split takes) and drifts from them: SMK-P24-BUSY, SMK-P3-WINDOW, SMK-P23-FINISHED, SMK-SPLIT-BUSY are all the same kind of fault. See proposal 1.
4. **Read-path refactors touch RLS helpers** (57014c: helpers without per-row access checks under the strict LEAVE1 policy; `p_open` parameter, FE-167, ADR-164 question answered by `cra` «yes, for the simulation», CGR-358 fixed in #2579). Equality pgTAP guards the output; before real persons these helpers deserve one more `cra`/`aia` read as a set, not per package.
5. **50 open probe PRs** (W50: 30) and stale planning documents (contradictions 2, 3) make the queue harder to read for the founder.

### Innovation proposals for the PO (PROPOSED, not decided)
1. **The smoke asks the product, not a copy of its rules:** paths 23–26 and 3 read busy time and free slots from one read-only product function (for example the same reader `/team` uses) instead of computing them in test code. Benefit: the whole class of smoke faults above disappears; a smoke red then means the product refused. Cost: one `eng` package (test code plus, if needed, a read-only RPC with RLS, gate `cra`). Way back: keep the current helpers behind a switch and restore them.
2. **Deploy-aware windows:** the smoke records the Render deploy id at the start and end of its click paths and labels a window with a deploy in between «void: deploy», named in the verdict (it stays red, `full=no`; no R6 rule changes). Benefit: `po` and `eng` stop spending runs on diagnosing windows like 80. Cost: small workflow change, read-only Render call. Way back: remove the step.
3. **Close probe PRs at merge** (repeated from W50): when a package merges, its red probes are closed with a link. Benefit: 50 fewer open PRs. Cost: one line in the merge checklist. Way back: reopen.

---

## 2026-W50 (Mon 2026-12-07 to Sun 2026-12-13) · Friday entry, Fri 2026-12-11 13:05

Read at about 11:56–12:05 UTC on `recovery/main` `b5eeeabe` (PO merge #2479), by the GitHub REST API (search of PRs merged into `recovery/main` since Fri 04.12. 12:00 UTC: **252**; merge commit and `ci` push run of each Engineering package; `ci` push runs on `recovery/main` since then: **248**, 232 `success`, 13 `failure`, 3 `cancelled`; the newest 100 `staging-smoke` runs; `staging-version`; `ci-repeat`; open PRs; open `agent:eng` issues), Render (service `navora-staging`, deploy list, read only; service `yunelora-prod`, read only) and Supabase `navora-staging` (`list_migrations`; one read-only count of the AI call reservation and switch-event tables, counts only, no rows). Engineering ran no test for this entry; every CI statement is a read of a named GitHub run. The entry covers Fri 04.12. 13:00 to Fri 11.12. 13:00 CET. Product name «Yunelora» (FE-155); technical identifiers unchanged.

**Headline (escalation, see «Milestone and date risks»):** the **`BK_ROADMAP.md` v3 windows for BK-d (KW 2–3, 11.–22.01.2027) and BK-g (KW 3–4, 18.–29.01.2027) are threatened.** Cause: since FE-153 (04.12.) block TEAM is active and the queue after it is TEAM acceptance → FIELD-COVER-OVERLAP → UX follow-ups → PROD1–3 → TEAM-AUTOPLAN-2 (FE-156, FE-161, FE-163 «Reihenfolge so lassen»); AI1-F1, which BK-d needs, is on the later list and not started. New estimate: **UNKNOWN** (no placement exists to estimate from); Engineering's rough guess is not before February 2027, low confidence. Needed: `po` re-dates `BK_ROADMAP.md` against the founder's current order, or the founder places AI1-F1 earlier. M9 (2027-03-12) stays **UNKNOWN**, with less slack than last week. **Second point:** the TEAM block acceptance waits only on one fully green staging smoke (R6); the last fully green one ran on 09.12. (run 48315302879 on `443e6351`, 26 paths after one rerun). Since then every full smoke was red, from statement timeouts (`57014`), Auth 504 and cron start timeouts on the Free `navora-staging` database, plus two smoke-instrument gaps on path 23 (SMK-P23). FIELD-57014b (in build) is the behaviour-preserving fix of the hottest reads.

### Contradictions found (README rule 10; documented, nothing changed)
1. **FE-150 (5) vs this task's step 6** (repeated from W49): the founder wants no summaries, only yes/no questions with a recommendation by push. The newer founder decision holds; the push of this run is one yes/no question with a recommendation, the escalation sentence and the PR link. The prompt was updated on 09.12. for the product name only. Proposal for `po`: confirm or adjust the weekly prompt.
2. **`BK_ROADMAP.md` v3 and `FOUNDER_STAGING_UEBERSICHT.md`** are still dated 27.11. 15:39: «JETZT» = HEIM-DP, BK-d/BK-g «directly after HD-3d». Since FE-153 the active block is TEAM, and FE-156/FE-161 placed RN, PROD1–3 and TEAM-AUTOPLAN-2 before anything on the later list. Third week in a row; proposal for `po` unchanged (re-date both).
3. **Blueprint V3.2 §8** (running 3.2.137): the diagram and the table still mark **HEIM-DP «aktiv»** and BK-Abschluss «direkt nach HD-3d», while the version table since 3.2.129 records block TEAM (FE-153) and HEIM-DP accepted. Block TEAM has no row in the §8 chain. Proposal for `po`: add TEAM to §8 and mark HEIM-DP accepted.
4. **Escalation table at the top of this file** (M2 2026-11-27, M4, M6, M8) is from pre-FE-077 plans; history under README rule 13. Repeated; proposal unchanged (mark archived).
5. **Daily smoke duty script vs PO rule 11.12. 06:39** (at most one `-b` push per day): the script does not yet know the cap (`eng` journal 09:25, on #2480). Reported by `eng`; not changed here.
6. **FE-164 (A) vs FE-162 (6)/(7):** pointing `app.yunelora.ch` at `navora-staging` would make the name public before the name and logo check. Already recorded by `po` in FE-164 (e); repeated for completeness.

### Active block and package
- **Block TEAM «Selbstorganisiertes Team»** (FE-153; whole outpatient team flow, including automatic team planning). **State: in progress; partly accepted.** TEAM-1 (with TEAM-1-F3) and TEAM-2 **accepted for the simulation** on `3f7db184` (07.12. 17:39). Merged and waiting for one TEAM acceptance: TEAM-AUTOPLAN-0/1/3, TEAM-HYDRATE, ORDER-CAP, FIELD-57014a-F1 family, RN-1a/1b/3, TEAM-HOURS-HYDRATE and the test-infra fixes (list under «Delivered»). Acceptance evidence so far: `ci-repeat` 48695988588 on `112fe10d` `success` (11.12. 03:10, run level; raw logs are read by `po` at the acceptance). **Open: R6, one full staging smoke in the day window with every path green** (SMK-WINDOW evidence job, `full=yes`).
- **Package in build: FIELD-57014b** (R2, behaviour-preserving; contract `po` 11.12. 06:39 on #2468, proposal `docs/engineering/FIELD-57014b_R2_PROPOSAL.md` §3; gate `cra`). **IN REVIEW (draft)**: #2478, head `cf26f27d`, all six check runs `success` (`ci` run 48762975192: `db` 224 files / 9 401 tests incl. pgTAP 229, 230; `staging` dry run of migrations 0223 and 0224, nothing applied), `mergeable_state` `clean`. Items (1) `client_orders()` and (2) `team_order_offers` built; (3) `my_signals`/`team_visit_alerts` measured, no lever found; (4) `take_order` measure only, next. No `Paket prüfbereit:` yet; `cra` gate line not yet given. R0 on staging (read only, `eng`): `order_takes` 18.0 M sequential scans since 11.11. on 1 112 rows; `team_order_offers()` 884 rows in 1 756 ms.
- **Parallel, placed by `po`:** SMK-P23 (two red probes, unmerged branches; proposal for one test-infra item before the TEAM acceptance, estimate 2–3 runs, decision `po`).

### Delivered this week
**Acceptances (PO, `ABNAHMEAKTE.md` §2; each gate «Simulation, synthetische Daten», none «released for real persons and data»):**

| Package | Decided | Named commit | `ci-repeat` | Label |
|---|---|---|---|---|
| HEIM-ACL, STG-DB-57014, HEIM-VIEWS-F3; HEIM-DP complete for `po` (FE-150 (7)(b)) | 04.12. 15:39 | `1d484f62` | 47279289900 22/22 (paths 19–21 green in selection run 47351416921) | IMPLEMENTED (accepted) |
| SIG-RUN-HEALTH and SIG-RUN-ISOLATE | 05.12. 03:39 | `24e7ead7` | 47465934440 22/22 | IMPLEMENTED (accepted) |
| SIG-RUN-ISOLATE-F1 | 05.12. 08:39 | `f0f2fe4a` | 47492651513 22/22 | IMPLEMENTED (accepted) |
| **TEAM-1 (with TEAM-1-F3) and TEAM-2** | 07.12. 17:39 | `3f7db184` | 47859087838 22/22 | IMPLEMENTED (**partial acceptances in block TEAM**) |

No acceptance since 07.12.: the acceptances prepared on `63cf9ec4` (`ci-repeat` 48090255270 `success`, 08.12.) were held on smoke path 23; the TEAM acceptance on `112fe10d` waits on R6 (above).

**Engineering PRs merged into `recovery/main`, Fri 04.12. 13:00 to Fri 11.12. 13:00** (merge commit; `ci` push run on it, all jobs `success` unless noted). Merged is not accepted.
- **Signal safety:** #2203 SIG-RUN-HEALTH (`9269f902`, 47431030203); #2215 SIG-RUN-ISOLATE (`25eaac32`, 47448644394); #2224 SIG-RUN-ISOLATE-F1 (`431ddf82`, 47485000294 **`staging` job `cancelled`**, other jobs green; next push run green); #2286 CI-DEADLOCK-0206 test fix (`84180c0a`, 47893416945); #2292 F1-FLAKE test fix (`a98c71ee`, 47946692006); #2461 SIG-RUN-ISOLATE-FLAKE (`67a4835d`, 48683587505).
- **Block TEAM:** #2222 TEAM-1 C1 (`5a14b6f3`, 47474602527); #2219 TEAM-1 (`aad12b16`, 47609359400); #2248 TEAM-1-F2 (`185cf227`, 47629089857); #2237 TEAM-2 (`ef7ca484`, 47634384640); #2255 TEAM-AUTOPLAN-0 ADR-249 (docs); #2259 TEAM-AUTOPLAN-1 R1 (`718c5685`, 47656368856); #2272 TEAM-1-F3 (`03ae4a1c`, 47833225117); #2261 TEAM-AUTOPLAN-1 R2–R7 (`eea05bed`, 47955834180); #2300 ORDER-CAP (`b8c0ee67`, 48012628845); #2304 TEAM-HYDRATE (`939bd98f`, 48031816311); #2319 TEAM-AUTOPLAN-3 (`13933ce8`, 48072755032); #2323 UX1-20 `/field` minutes (`620abfe3`, 48084211253); #2468 TEAM-HOURS-HYDRATE (`0540f2b5`, 48692064253).
- **FIELD-57014a family (`/team` and `/field` never show a stale state silently):** #2346 FIELD-57014a (`95e1c0a4`, 48210247623) **reverted** by the named safety fix #2356 (`9057cb23`, 48222667432); #2359 FIELD-57014a-F1 (`1b9bdf43`, 48294084490); #2382 F1-CORR (`61c923e5`, 48364956208); #2395 F1-GUARD (`cb18d23d`, 48422886036); #2374 F1-FOCUS (`9bbcff91`, 48537754073); #2438 F1-FOCUS-ROW (`cb065279`, 48570593823); #2449 R-CORR-ROW (`74f55ace`, 48595736134); #2458 R-CORR-SAMPLE-2 (`1cf46ddd`, 48654012036); #2447 F1-GUARD-UX (`546431a8`, 48664834117).
- **Rename to Yunelora (FE-155, FE-159):** #2367 RN-1a (`3d2b1f82`, 48352132218); #2389 RN-1b, incl. migration 0222 (`b61d95b8`, 48400671055); #2423 RN-3 (`700aadae`, 48497633975 **`staging` job `failure`**, pooler/infrastructure per `eng` and `po`; `app`, `db`, `e2e`, `ui-screenshots` green).
- **Staging smoke instrument (test files and workflow only):** #2316 SMK-P6-RACE (`6caf9ad6`, 48044285271); #2340 STG-SMK-RESIDUE (`7af00a91`, 48145106727); #2352 STG-SMK-P13 (`ac0f2967`, 48274436697); #2404 STG-SMK-H18 (`88b012a3`, 48432816653); #2409 STG-SMK-H18b (`7c4baf18`, 48450318589); #2414 STG-SMK-P3-WINDOW (`1b90ca16`, 48466118313); #2419 STG-SMK-GUARD (`910c6167`, 48481338955 **`staging` job `failure`**, infrastructure, other jobs green); #2453 R-SMK-CAP incl. `GET /api/order/state` (`0378dfa7`, 48674644328); #2475 SMK-WINDOW (`d5569397`, 48722467970).
- **Probe PRs #2383, #2408, #2413, #2464** show as «merged» only because their heads are contained in the package merges above (same merge commit); no separate merge.
- **Engineering docs:** #2197, #2198 (W49 report), #2205, #2217 (TEAM-0 inventory), #2230, #2238, #2278, #2309, #2313, #2334, #2343, #2365 (rename inventory), #2476 (57014b R2 proposal) and the daily `eng` journal PRs.
- **Other red `ci` push runs on `recovery/main`** (docs merges, not package merge commits): `staging` job red or cancelled on `63cf9ec4`, `8082b81d`, `aa73cbb4`, `beae994f`, `14dbb06b`, `b21c6fdc` and two cancellations (Supabase pooler / `EAUTHQUERY` at the connection; no migration pending); `db` red on `b549b135` (deadlock, fixed by #2286) and `cc41e0a8`; `e2e` red on `3ac02c11` and `bfc24c86`; `ui-screenshots` red on `1375160e`. Each was followed by green push runs; the newest `ci` push run, 48730839383 on `b5eeeabe`, is `success` (all jobs).

**Not Engineering:** about 160 of the 252 merged PRs are PO cycles, role reviews and journals.

### Operable on staging
- **App:** Render `navora-staging`, deploy `dep-dcdpo43bc2fs73bemgk0`, commit **`b5eeeabe`** (= `recovery/main` head), live since 07:47 CET.
- **Database:** `navora-staging`, highest migration **20261021000222** `rn1b_exception_rule_next_step_yunelora` = highest file in `supabase/migrations` on `recovery/main`. **App and database match: yes**; `staging-version` 48730839364 on `b5eeeabe` `success`. Migrations 0223/0224 (FIELD-57014b) exist only on #2478 and are not applied.
- **Executed on staging:** by automation only; no person's click-through recorded. Last **fully green** smoke: 48315302879 on `443e6351` (09.12., «25 passed», one path rerun green → 26 paths). Since then no full smoke is green. Newest: daily duty run 48751603068 (`staging-smoke/daily-2026-12-11-b` → `b5eeeabe`, 11.12. ~10:10): sign-in and paths 1–2 green, path 3 red, 22 paths not run, `full=no` (cause per `eng`, read only: billing preview and visit alerts `57014` on the reload after a stored invoice; not a product regression shown). Of the newest 100 `staging-smoke` runs since 04.12.: 4 `success`, 63 `failure`, 33 `cancelled`.

| Newly operable this week (merged; label) | Role and click path | Run on staging? |
|---|---|---|
| Whole outpatient team flow without a dispatcher: assignment → case taken in the team → needs assessment → care plan → visit on the phone → report signed and countersigned → billable service (TEAM-1, **accepted**) | team nurse `/team` → «Fall übernehmen» → assessment, plan; carer `/field` (390 px) → visit → report → sign | **yes**, path 23, green on 07.12. (47846266900) and 09.12. (48315302879); red or not run since |
| Absence → planned visit once «Offen im Team» → colleague takes it with one tap (TEAM-2, **accepted**) | carer `/field` → absence; colleague `/team` → take | **yes**, path 24 (green in 48695479555 on `112fe10d`) |
| Week proposal ready in the morning (night run, fixed rules) (TEAM-AUTOPLAN-1, merged, not accepted) | team `/team` → week proposal → confirm | path 25: green on 09.12.; **red twice with `57014`** on 11.12. 03:38 |
| Absence → named replacement proposal at once; a released visit is never re-assigned by PLAN2 (TEAM-AUTOPLAN-3, merged, not accepted) | carer `/field` → absence; team `/team` → proposal | path 26: green on 09.12.; not run in the newest full runs |
| Write buttons on `/team` and `/field` never silently dead or stale; card, row and focus guards after a stored step (TEAM-HYDRATE, FIELD-57014a-F1 family, TEAM-HOURS-HYDRATE; merged, not accepted) | `/team`, `/field` → any write | partly (guard lines seen in paths 1–3, 5, 23); stale-render case only in CI |
| Client order list never hides upcoming orders silently (ORDER-CAP; merged, not accepted) | client `/order` | **yes** (paths 1, 5, 6 at the row cap, 11.12.) |
| Product name «Yunelora» in every visible app text (RN-1a, RN-1b, RN-3; merged, not accepted) | any role, sign-in onwards | **yes** (every smoke signs in) |

**Not yet built or not accepted:** TEAM acceptance of everything merged since 07.12. (R6); FIELD-57014b (in build); TEAM-AUTOPLAN-2, TEAM-COVER (after D-3); PROD1 (#2373, draft) to PROD3; `app.yunelora.ch`: whether the domain now points at `navora-staging` (FE-164 (A), founder click) was **not read** (UNKNOWN); `yunelora-prod` Render service exists (Starter, Frankfurt, auto-deploy off), database empty per FE-160; BK-d, BK-g, AI1-F1, INTAKE-E2E; DEMO1 (#1540), PLATFORM1 (#1541) held.

### AI
- **Fixed rule (IMPLEMENTED):** team week proposal and night run (TEAM-AUTOPLAN-1, PLAN2 lock order), replacement proposal after absence (TEAM-AUTOPLAN-3), absence and take in the team (TEAM-2), signal run health and isolation (SIG-RUN-HEALTH, -ISOLATE, -F1), order list bound (ORDER-CAP), all HEIM-DP planning rules (unchanged).
- **Test substitute (mock) (IMPLEMENTED, unchanged):** report draft from notes (BK-e2, AI1): fake provider in CI; on staging the rule substitute «regelbasiert, keine KI».
- **Connected AI model: none has run.** Read-only count on `navora-staging` this run: **0** model call reservations, **0** switch events. AI1-F1 not placed (later list). D-35 rule A unchanged.

### In review and gates
| PR | Item | Head | CI on head | Ready report | Gate lines | Waiting |
|---|---|---|---|---|---|---|
| #2478 (draft) | FIELD-57014b | `cf26f27d` | six check runs `success` | none yet (items 3–4 open) | `cra` missing (expected after the ready report) | in build since 11.12. 07:34 |
| – | TEAM acceptance (on `112fe10d` or a runtime-identical later commit) | `b5eeeabe` on staging | `ci-repeat` 48695988588 `success` | – | gates of each merged package given | R6 smoke since 09.12.; FIELD-57014b and SMK-P23 placed before it |
| #2373 (draft) | PROD1 migrations to `yunelora-prod` only from CI | `bcd19e6a` | `success` on 09.12. (`prod` job skipped) | none | not named | placed after the TEAM acceptance (FE-156, FE-161) |
| #2480 | `eng` daily docs | `dc67b60e` | `success` | docs | – | opened today |
| #2481 | `aia` review 166 | `536169d4` | not read | docs | – | opened today |
| 30 probe PRs (#1767 … #2473) | red-test probes, draft, do not merge | – | not read | – | – | 17 more than in W49; most packages they prove are merged |
| #1611, #1612, #1540, #1541 | HEIM1, floor plan V1, DEMO1, PLATFORM1 | – | not read | – | – | held since 19./20.11. |
| #1716 | Dependabot against `main` | `a49b06f3` | not read | – | – | targets `main` |
| #3 | M2 `recovery/main` → `main` | `b5eeeabe` | – | – | – | blocked by D-7, D-8 (owner) |

**Gate latency:** short where a package is ready (for example SMK-WINDOW ready 04:44 UTC → merged 05:40 UTC). The long waits are acceptance evidence on staging (R6 since 09.12.) and the founder's capacity decision, not reviews.

**Open `agent:eng` issues: 33** (unchanged from W49). Not triaged by this task.

### Blocked
| Item | Owner | Needed by | Safe path |
|---|---|---|---|
| Fully green staging smoke for the TEAM acceptance (R6) | `eng` (FIELD-57014b, SMK-P23), then founder if capacity dominates | before the TEAM acceptance; every later block reuses the same evidence | FIELD-57014b first (behaviour-preserving); if R0 after it still shows Free throttling as the main cause, the plan size of `navora-staging` is a **founder decision (cost)**: Supabase dashboard → project `navora-staging` → Settings → Billing / compute; never a key in chat or a document |
| `app.yunelora.ch` on the current build (FE-164 (A)) | founder | when the founder wants to test under the domain | Render dashboard → service `yunelora-prod` → Settings → Custom domains: remove; service `navora-staging` → add `app.yunelora.ch`; Infomaniak DNS CNAME `app` → `navora-staging.onrender.com`. Name and logo check (FE-162 (6)) stays a founder matter |
| Next placement of AI1-F1 and BK-d/BK-g | `po` (founder if the order changes) | now, if the January windows in `BK_ROADMAP.md` are to hold | re-date `BK_ROADMAP.md` or place AI1-F1; model values later in Render → `navora-staging` → Environment (names in `briefs/AI1.md`), never in chat, GitHub or a document |
| Founder walk-through of HEIM-DP | founder | before HEIM-DP is closed (FE-148 (1)) | possible on staging since 04.12.; about 30–45 min with synthetic accounts |
| Clinical owner named (G-1, D-27) | founder | before Phase B (B12) | unchanged |
| B0-6 repository protection (D-7 stage 1) | owner | before B12 | unchanged since W46 |

### Milestone and date risks (read this run)
- **`BK_ROADMAP.md` v3 (27.11.):** «HD-3s-F2-F1 … HD-3b bis ca. KW 51»: met (W49). «AI1-F1, AI1 (b), INTAKE-E2E, HD-3c, HD-3d KW 51 – KW 2»: AI1-F1 and INTAKE-E2E **not started, not placed**. **BK-d KW 2–3 (11.–22.01.2027) and BK-g KW 3–4 (18.–29.01.2027): threatened (escalation).** Cause: block TEAM (FE-153) plus PROD1–3 and TEAM-AUTOPLAN-2 come first by founder order; AI1-F1 must precede BK-d. New estimate: UNKNOWN; Engineering guess not before February 2027, low confidence. Needed: placement by `po`/founder (Blocked, row 3).
- **Blueprint §10 M9 Phase A 2027-03-12:** «both flows (outpatient and home) and the BK order flow on one named commit on staging, all stop cases evidenced». Home flow (HEIM-DP) accepted; outpatient team flow partly accepted (TEAM-1, TEAM-2); BK flow lacks BK-d and BK-g; B2-Kern to B11 have no estimate; staging cannot currently produce a fully green run. 13 weeks left. **UNKNOWN**, risk higher than in W49; if BK-g slips to late February, B11 (overall test of both flows) has under three weeks.
- **Blueprint §10 M10:** OPEN.

### Architecture and platform concerns
1. **Staging capacity and read cost are now the critical path.** Statement timeouts `57014` on reads (`client_orders`, `team_order_offers`, billing preview, visit alerts), Auth `POST /token` 504 and cron `job startup timeout` (36 of 120 per-minute runs over 2 h on 11.12.) made every full smoke red since 09.12. R0 shows a code share (unindexed `order_takes` reads, per-row step functions) that FIELD-57014b addresses; how much remains Free-tier throttling is UNKNOWN until 57014b is on staging.
2. **The smoke grows with every package** (26 paths, ~45 min serial, ~70 synthetic orders a day, STG-SMK-GROWTH). Longer runs on a throttled database fail more often; residue from one path blocks another (path 3 takes vs path 23, SMK-P23 (b)).
3. **A refused write leaves no line** (`plan_visit` `rejected` writes no audit row and no app log, SMK-P23 (b)). For the smoke this is an instrument gap; for operations it means a refusal is only visible on the screen. Worth a `cra` look before real persons.
4. **Merge-and-revert in one night** (#2346 → #2356): the safety fix worked as designed; the cause was a removed success reload that only showed on staging. Staging evidence before merge would have caught it; today staging cannot deliver that reliably (point 1).
5. **30 open probe PRs** (W49: 13) and ~160 role/PO document merges a week; `BK_ROADMAP.md`, the founder staging overview and Blueprint §8 are stale (contradictions 2 and 3).

### Innovation proposals for the PO (PROPOSED, not decided)
1. **Two-tier smoke:** a short «core» smoke (sign-in plus one path per role, ~10 min) on every code merge, and the full 26-path run once a day in the quiet window (SMK-WINDOW already provides the daily slot). Benefit: fewer reds from throttling, faster signal, acceptance still on the full run. Cost: one workflow input and a path list, `eng` package with PO approval. Way back: restore the push trigger to the full run.
2. **Read budget per protected function in CI** (extends `aia` AUT-372): a pgTAP catalogue test that fails when a read function exceeds a scan/call budget on the scaled fixture. Benefit: the next `57014` is caught in CI, not on staging. Cost: one test file plus a budget table; small upkeep per new function. Way back: delete the test.
3. **Close probe PRs at merge:** when a package merges, its red probes are closed with a link (or opened as branches only, without a PR). Benefit: 30 fewer open PRs, less CI and reviewer noise. Cost: one line in the merge checklist. Way back: reopen.

---

## 2026-W49 (Mon 2026-11-30 to Sun 2026-12-06) · Friday entry, Fri 2026-12-04 13:05

Read at about 11:55–12:05 UTC on `recovery/main` `51b14c5f` (PO merge #2196), by the GitHub REST API (search of PRs merged into `recovery/main` since Fri 27.11. 12:00 UTC: 342; merge commit of each Engineering package; `ci` push runs on `recovery/main` since then: 342 runs, 328 `success`, 12 `failure`, 2 `cancelled`; newest `staging-smoke` and `staging-version` runs; open PRs; open `agent:eng` issues), Render (service `navora-staging`, deploy list, read only) and Supabase `navora-staging` (`list_migrations`; one read-only count of the AI call reservation and switch-event tables, counts only, no rows). Engineering ran no test for this entry; every CI statement is a read of a named GitHub run. The entry covers Fri 27.11. 13:00 to Fri 04.12. 13:00 CET.

**Headline (no date escalation):** Block **HEIM-DP is built and accepted by the PO for the simulation** (block acceptance on `6a93445e`, 02.12., plus HEIM-VIEWS and HEIM-VIEWS-F2 since). The **only open condition for the HEIM-DP hand-over** is a founder step: the three repository secrets `STAGING_SMOKE_PW_STATIONSLEITUNG`, `STAGING_SMOKE_PW_STATIONSLEITUNG2`, `STAGING_SMOKE_PW_MITARBEIT` (FE-150 (7)(c), FE-148). Without them staging paths 19–21 (station lead and staff see only their own station) never run, so HEIM-ACL and HEIM-VIEWS-F3 stay «merged, not accepted». The HEIM-DP packages that `BK_ROADMAP.md` v3 (27.11.) placed «bis ca. KW 51 (18.12.)» were delivered in KW 48–49, ahead of that window. No milestone in Blueprint §10 or `BK_ROADMAP.md` is shown threatened this week; **M9 2027-03-12 stays UNKNOWN** (below).

### Contradictions found (README rule 10; documented, nothing changed)
1. **FE-150 (5) vs this task's step 6.** FE-150 (03.12.) says the founder wants no summaries, only yes/no questions with a recommendation, by push. The weekly prompt (19.11.) asks for a push with the week's points. The newer founder decision holds: this run's push is one yes/no question with a recommendation, the minimum facts and the PR link; the full report stays in this file. Proposal for `po`: confirm or adjust the weekly prompt.
2. **Escalation table at the top of this file** (M2 2026-11-27, M4, M6, M8) is from pre-FE-077 plans; history under README rule 13. Repeated from W47 and W48; proposal for `po` unchanged (mark as archived).
3. **`BK_ROADMAP.md` §00 and `FOUNDER_STAGING_UEBERSICHT.md`** are both from 27.11. 15:39 and name HD-3s-F2-F1 as «JETZT» and HD-3c/HD-3d with a model inside HEIM-DP. Since FE-142 to FE-150, HEIM-DP ended with HD-3c-0 and HD-3d-0 (no model), HEIM-ACL, HEIM-VIEWS(-F2, -F3) and HEIM-DP-R; AI1-F1, INTAKE-E2E, BK-d and BK-g are on the later list (FE-150 (7)(b)). Proposal for `po`: re-date both, with the order after HEIM-DP.
4. **`IMPLEMENTATION_STATUS.md`** still shows HEIM-DP-R, HEIM-VIEWS, HEIM-VIEWS-F2 and SIG-JOB-COST as `in-review` although `ABNAHMEAKTE.md` §2 records them as accepted for the simulation. `eng` file; this report task does not edit it.

### Active block and package
- **Block HEIM-DP** (FE-109; contract FE-142 to FE-150, brief `HEIM-DP-R.md`). **State: accepted for the simulation, hand-over waiting.** PO block acceptance on `6a93445e` (`ci-repeat` 46838974122 22/22, 02.12. 09:39). Parts merged after it: HEIM-ACL (#2116), HEIM-VIEWS (#2120, accepted), HEIM-VIEWS-F2 (#2141, accepted), STG-DB-57014 (#2158, `changes-requested` then superseded by FE-150 (2)), HEIM-VIEWS-F3 (#2167, merged, not accepted). `ci-repeat` 47193194178 on `7c0ab3ea` 10/10 (contains HEIM-VIEWS-F3 and HEIM-ACL); path 22 green on its own (run 47214613001 on `2361bb52`, FE-151 (1)). **Open: paths 19–21 (founder secrets).** Founder walk-through `HEIM-DP_RUNDGANG.md` paused by FE-148 (OPEN).
- **Parallel package SIG-JOB-COST** (FE-151 (2), brief `SIG-JOB-COST.md`): **accepted** for the simulation on `1d484f62` (04.12. 08:39); criterion (7) «after» value open until 2026-12-05 05:59.
- **No Engineering package in build** (`eng` journal 08:30). Open docs PR #2197 (`eng`: SIG-RUN-HEALTH engineering answer, staging-smoke diagnosis). Draft brief SIG-RUN-HEALTH (PO, not approved; start needs a founder «Ja», FE-150 (3)).

### Delivered this week
**Acceptances (PO, `ABNAHMEAKTE.md` §2; every one gate «Simulation, synthetische Daten», none «released for real persons and data»):**

| Package | Decided | Named commit | `ci-repeat` | Label |
|---|---|---|---|---|
| HD-3s-F2-F1 pause of a split take busy on the hand path | 27.11. 20:39 | `bfa275ae` | 46054928186 22/22 | IMPLEMENTED (partial acceptance) |
| HD-3a-F1 «übernehmen» checks Pensum and Wochensoll in the DB | 28.11. 04:39 | `c2a38a9a` | 46101633614 22/22 | IMPLEMENTED (partial acceptance) |
| HD-3a-F3 Monatssoll per person and month | 28.11. 08:39 | `8fa8f90a` | 46120023950 22/22 | IMPLEMENTED (partial acceptance) |
| HD-PEN-HAND «Stunden nicht prüfbar» | 28.11. 12:39 | `ed7759e8` | 46138674419 22/22 | IMPLEMENTED (partial acceptance) |
| HD-3s-F2-F1-F1 day proposal sees the pause as busy | 28.11. 16:39 | `9d5d90fa` | 46158746414 22/22 | IMPLEMENTED (partial acceptance) |
| HD-PEN-HAND-F1 range, cause, consequence | 28.11. 22:35 | `c4359f54` | 46187030874 22/22 | IMPLEMENTED (partial acceptance) |
| HD-3s-F2-F1-F2 and HD-PEN-HAND-F1-F1 | 29.11. 02:39 | `9e417818` | 46210849080 22/22 | IMPLEMENTED (partial acceptance) |
| HD-PEN-HAND-F1-F2 «Nichts gespeichert» | 29.11. 10:39 | `de9266a7` | 46246087802 22/22 | IMPLEMENTED (partial acceptance) |
| HD-TXT-F1 week title with ISO year | 29.11. 13:39 | `7aa55df4` | 46260905346 22/22 | IMPLEMENTED (partial acceptance) |
| HD-TXT-F2 day proposal counts visits held by a take | 29.11. 17:39 | `c4a818ab` | 46282525489 22/22 | IMPLEMENTED (partial acceptance) |
| FIELD-ERR-F1, HD-3b-0, HD-3b-0-H (solver benchmark, synthetic) | 30.11. 02:39 | `17ee41cc` | 46336236588 22/22 | IMPLEMENTED (partial acceptance) |
| HD-3b optimiser in `/heim`, stored proposal, hand changes | 30.11. 09:39 | `c5b64bd5` | 46383828946 22/22 | IMPLEMENTED (partial acceptance) |
| FIELD-ERR-F2 `/field` steps report an interruption | 30.11. 12:39 | `629585c5` | 46411490194 22/22 | IMPLEMENTED (partial acceptance) |
| HD-3c-0 home rule in own words, binding after confirmation (no AI) | 01.12. 02:39 | `532abb21` | 46555220619 22/22 | IMPLEMENTED (partial acceptance) |
| HD-3d-0 replacement after absence | 01.12. 09:39 | `e58e2afb` | 46603136487 20/20 | IMPLEMENTED (partial acceptance) |
| HD-TXT-F3 day proposal wording | 01.12. 12:39 | `eef03bd8` | 46631324204 22/22 | IMPLEMENTED (partial acceptance) |
| HD-3b-F1 and HD-3b-F-MONAT month proposal | 01.12. 16:39 | `2da8909a` | 46667352122 22/22 (one non-verifying job re-run) | IMPLEMENTED (partial acceptance) |
| HD-3b-0-P absence robustness, measurement only | 01.12. 17:39 | `846458a5` | 46675043636 (one non-verifying job re-run) | IMPLEMENTED (partial acceptance) |
| HD-3c-0-S1 staffing rule never lowered further than shown | 01.12. 18:39 | `5098b62c` | 46700265017 22/22 | IMPLEMENTED (partial acceptance) |
| **HEIM-DP-R R1–R6 and block HEIM-DP** | 02.12. 09:39 | `6a93445e` | 46838974122 22/22 | IMPLEMENTED (**block accepted** for the simulation; founder walk-through OPEN) |
| HEIM-VIEWS design-canvas views replace the long `/heim` page | 03.12. 03:39 | `b9abd5d4` | 47017663274 22/22 | IMPLEMENTED (partial acceptance) |
| HEIM-VIEWS-F2 follow-ups | 03.12. 12:39 | `0012e984` | 47089070611 22/22 | IMPLEMENTED (partial acceptance) |
| SIG-JOB-COST per-minute signal job cheaper, same signals | 04.12. 08:39 | `1d484f62` | 47279289900 22/22 | IMPLEMENTED (accepted) |

**Merged, not accepted:** HEIM-ACL (#2116, paths 19–21 missing), HEIM-VIEWS-F3 (#2167, same), STG-DB-57014 (#2158, PO `changes-requested`; topic deferred by FE-150 (2)). Still not accepted from earlier weeks: AI1 (#1697), S-1 (#1677), SEC-DEP1 (#1713).

**Engineering PRs merged into `recovery/main`, Fri 27.11. 13:00 to Fri 04.12. 13:00** (merge commit; `ci` push run on it, attempt 1 `success` unless noted). 47 Engineering packages, tests and docs:
- **HEIM-DP packages:** #1825 (`2ca16e9c`, 46051349188); #1838 HD-3a-F1 (`bf9185c0`, 46089198925 **`e2e` `failure`**, job 140805869586; test fix #1848 `c2a38a9a`, 46099304543 `success`); #1854 (`bf64e753`, 46117761443); #1863 (`ed7759e8`, 46136355774); #1872 (`9d5d90fa`, 46155936398); #1885 (`f133db3d`, 46182427291); #1893 (`7fa5597e`, 46194053305); #1910 (`67438d35`, 46207555536); #1917 (`94a60530`, 46239098346); #1926 (`a77f0a71`, 46253511047); #1934 (`d85b8c2f`, 46268765546); #1952 (`9764b171`, 46308577120); #1966 (`e1d725b7`, 46322323125); #1975 HD-3b (`c9cbd240`, 46375708708); #1998 (`533d0543`, 46547341422); #2004 (`b784c541`, 46600437449); #2006 (`5e3d4619`, 46628994398); #2012 (`e2c8712e`, 46648677258); #2017 (`cab3c1d6`, 46658969852); #2019 (`8135531f`, 46670318927); #2044 (`eb6d1377`, 46682032424).
- **HEIM-DP-R R1–R6:** #2057 R1 (`2a191d38`, 46717723510); #2065 (`36c3e06c`, 46762374376 **`e2e` `failure`**, job 143054038378: FIELD-ERR-F2 seed before 00:40 Zurich, test fixture; fix #2087 `8b2def63`, 46789132307 `success`); #2069 (`b27d2f58`, 46772272006); #2089 (`1627b93b`, 46780992574); #2092 (`ec1971db`, 46796810530 **`ui-screenshots` `failure`**, job 143172840995: «Docker could not bind 54322», ADR-174, no test ran); #2070 (`6a699b47`, 46804303088); #2072 (`4016b215`, 46811654099); #2062 R2 (`578e2695`, 46818888383); #2073 (`5da9971c`, 46826615331).
- **HEIM-ACL and HEIM-VIEWS:** #2116 (`8a7af69a`, 46968183913); #2120 (`bc7bef34`, 47013578875); #2141 (`ec8cf99f`, 47059928984); #2167 (`af143315`, 47187729819).
- **`/field` safety:** #1944 FIELD-ERR-F1 (`4026c9fb`, 46300274317); #1990 FIELD-ERR-F2 (`865173b5`, 46402387445).
- **Staging, smoke and load:** #1943 (`03518e30`, 46274221042); #2129 STG-SMK-PRE (`b0ca256e`, 46996798583); #2148 (`4aa65145`, 47078472566); #2152 S1-RETRY-RACE (`0012e984`, 47089012392); #2158 STG-DB-57014 (`4e50b85c`, 47129621699); #2181 STG-SMK-SELECT (`b8bb576f`, 47209185957); #2185 SIG-JOB-COST (`a1691270`, 47268344033).
- **Engineering docs:** #1828 (W48 report), #1881 (MET-1 baseline), #1981, #1996, #2090, #2096, #2110, #2156, #2182, #2186 (docs only).
- **Other red `ci` push runs on `recovery/main`** (docs merges, not on a package merge commit): `staging` job red on `2095bafe`, `5dce303a` (01.12.) and `000e1c35`, `4cb4bb46` (03.12.; log: «Connection terminated unexpectedly» to the `navora-staging` pooler); `e2e` on `d0433be2`, `719c13d0` (28.11., the #1838 race before #1848) and `611b0809`, `62f6002e`, `1bd447d5` (01.12., the #2065 fixture before #2087). Each was followed by green push runs.

**Not Engineering:** 342 PRs were merged in the period (GitHub search); about 295 are PO cycles, role reviews and journals.

### Operable on staging
- **App:** Render `navora-staging`, deploy `dep-dc9765m8bjmc738hmhtg`, commit **`51b14c5f`** (= `recovery/main` head), live since 09:01:59 CET.
- **Database:** `navora-staging` (Zurich), highest migration **20261021000205** `sig_job_cost_take_step_candidates` = highest migration in `supabase/migrations`. **App and database match: yes**; `staging-version` 47293789396 on `51b14c5f` `success`.
- **Executed on staging: yes, by automation; no person's click-through recorded** (founder walk-through paused, FE-148). Newest full run: `staging-smoke` 47293789482 on `51b14c5f`, «19 passed (27.7m)», `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`; run conclusion red only through the verdict «Vorbedingung fehlt: path 19, path 20, path 21 not run; missing secrets …» (STG-SMK-PRE). Two smoke runs on docs-only merges this morning (47291239193 on `6cc885d7`, path 4; 47291257077 on `28115508`, paths 2 and 6) were red; `eng` diagnoses a Render instance swap and database answers not reaching the browser, not a product regression (#2197, IN REVIEW, docs).

| Newly operable this week (IMPLEMENTED, accepted for the simulation) | Role and click path | Run on staging? |
|---|---|---|
| Plan proposal by the optimiser, stored; change rows by hand; take it over; diff log (HD-3b, HD-3b-F1) | home lead `/heim` → ask for a proposal → change a row → «übernehmen» | **yes** (path 13) |
| Month proposal grouped by day; overlapping proposals replace (HD-3b-F-MONAT, R1) | home lead `/heim` → month → proposal → hand change → «übernehmen» | **yes** (paths 16, 18) |
| Home rule in own words next to the form, binding only after confirmation; staffing rule never lowered unseen (HD-3c-0, HD-3c-0-S1, R2) | home lead `/heim` → rules → write rule → confirm | **yes** (paths 14, 17) |
| Replacement after an absence: up to three checked options, one command (HD-3d-0) | home lead `/heim` → absence → replacement options → choose | **not recorded** in the acceptance (UNKNOWN) |
| Pensum, Wochensoll and Monatssoll checked in the database on «übernehmen»; «Stunden nicht prüfbar» on the hand path (HD-3a-F1, HD-3a-F3, HD-PEN-HAND family) | home lead `/heim` → assign by hand or «übernehmen» | **partly** (path 12; the rest in CI) |
| New views: overview per station, station, day, person, print (HEIM-VIEWS, -F2) | home lead `/heim` → overview → station → day or person | **yes** (path 22) |
| `/field` steps and report action report an interruption instead of hanging (FIELD-ERR-F1, -F2) | carer `/field` → step or report | **partly** (path 9; interruption only in CI) |
| Station lead and staff see only their own station, own password (HEIM-ACL, **not accepted**) | station lead or staff sign-in → `/heim` | **no** (paths 19–21 wait for the founder's secrets) |

**Not yet built or not accepted:** HEIM-ACL and HEIM-VIEWS-F3 acceptance (secrets); founder walk-through of HEIM-DP; AI order capture (BK-d); BK-g end to end; AI1-F1 and any connected model; intake with AI extraction (INTAKE-E2E); SIG-RUN-HEALTH (draft); DEMO1 (#1540) and PLATFORM1 (#1541), both held.

### AI
- **Fixed rule (IMPLEMENTED):** home plan optimiser and repair run (HD-3b, measured against the greedy in HD-3b-0/-H, synthetic benchmark), Pensum/Wochensoll/Monatssoll checks (HD-3a-F1, -F3), «Stunden nicht prüfbar», split shift and take window (HD-3s family), replacement options (HD-3d-0), rule in own words with confirmation (HD-3c-0, deliberately without AI), staffing-rule lowering guard (HD-3c-0-S1, R2), station access (HEIM-ACL), signal job (SIG-JOB-COST, same signals), absence robustness as a measurement only (HD-3b-0-P, FE-143 (1)).
- **Test substitute (mock) (IMPLEMENTED, unchanged):** report draft from notes (BK-e2, AI1): fake provider and evaluation set in CI; on staging the rule substitute «regelbasiert, keine KI».
- **Connected AI model: none has run.** Read-only count on `navora-staging` this run: **0** model call reservations, **0** switch events. AI1-F1, INTAKE-E2E and BK-d are on the later list after HEIM-DP (FE-150 (7)(b)); PLANNED, no date. Whether the Render model variables are set: not read (UNKNOWN; values never read).

### In review and gates
| PR | Item | Head | CI on head | Ready report | Gate lines | Waiting |
|---|---|---|---|---|---|---|
| – | HEIM-DP hand-over (HEIM-ACL, HEIM-VIEWS-F3 acceptance) | `51b14c5f` on staging | `ci` and `ci-repeat` green (above) | joint hand-over pending | all gates of the merged parts given | since 03.12. ca. 17:40 on the founder's three secrets |
| #2197 | `eng` docs: SIG-RUN-HEALTH answer, smoke diagnosis | `43de4ee8` | not read | docs, no gate | – | opened today |
| #2160, #2144, #2137, #2060, #2024, #1988, #1973, #1922, #1907, #1891, #1868, #1794, #1767 | red-test probes (draft, do not merge) | – | not read | – | – | evidence only; candidates for closing by `eng`, since every package they prove is merged |
| #1611, #1612 | HEIM1 proposal, floor plan V1 (docs, PROPOSED) | – | – | – | – | held by the PO since 20.11. |
| #1540, #1541 | DEMO1, PLATFORM1 | `dcfa52c0`, `bc2a3915` | not read | none | none | open since 19.11.; not placed |
| #1716 | Dependabot against `main` | `a49b06f3` | not read | – | – | targets `main` |
| #3 | M2 `recovery/main` → `main` | `51b14c5f` | – | – | – | blocked by D-7, D-8 (owner) |

**Gate latency:** several packages went from ready report to merge within one or two PO cycles this week (FE-138 parallel windows), for example SIG-JOB-COST ready 04:39 → gate `cra` → merged 05:39 → accepted 08:39. The longest wait is now a founder setting, not a review.

**Open `agent:eng` issues: 33** (W48: 29). Not triaged by this task.

### Blocked
| Item | Owner | Needed by | Safe path |
|---|---|---|---|
| Staging secrets for HEIM-ACL paths 19–21 (`STAGING_SMOKE_PW_STATIONSLEITUNG`, `STAGING_SMOKE_PW_STATIONSLEITUNG2`, `STAGING_SMOKE_PW_MITARBEIT`) | founder (FE-150 (7)(c)) | now: the HEIM-DP hand-over waits only on this | GitHub → repository Settings → Secrets and variables → Actions → New repository secret, with the passwords of the synthetic station accounts; never in chat, an issue or a document |
| Founder walk-through `HEIM-DP_RUNDGANG.md` | founder | before HEIM-DP is closed (FE-143 (2), FE-144) | paused by FE-148; about 30–45 min on staging with synthetic accounts |
| Next block after HEIM-DP | `po` (founder if the order changes) | at the HEIM-DP hand-over | `BK_ROADMAP.md` v3 says BK-d then BK-g directly after HEIM-DP; FE-150 (7)(b) lists a later list without order |
| AI1 activation (first model call on staging) | founder, after AI1-F1 is built | when AI1-F1 is placed (not yet) | Render dashboard → `navora-staging` → Environment: model variables named in `briefs/AI1.md`; spending cap in the provider console; never in chat, GitHub or a document |
| Clinical owner named (G-1, D-27) | founder | before Phase B (B12) | unchanged |
| B0-6 repository protection (D-7 stage 1) | owner | before B12 | unchanged since W46 |

### Milestone and date risks (read this run)
- **`BK_ROADMAP.md` v3 (27.11.) windows:** «HD-3s-F2-F1 → … → HD-3b bis ca. KW 51»: **met early** (all accepted by 30.11.). «AI1-F1, AI1 (b), INTAKE-E2E, HD-3c, HD-3d KW 51–KW 2»: HD-3c and HD-3d were replaced by HD-3c-0 and HD-3d-0 without a model (accepted); AI1-F1 and INTAKE-E2E moved to the later list and are not started; estimate UNKNOWN. **BK-d KW 2–3 2027, BK-g KW 3–4 2027:** not threatened yet, but they need AI1 step (b) with the founder's Render values first; whether they hold depends on the next-block decision (Blocked, row 3).
- **Blueprint §10 M9 Phase A 2027-03-12:** in progress, 14 weeks left. HEIM-DP (the home flow) is accepted for the simulation; BK-d, BK-g, B2-Kern to B11 still have no estimate. Engineering cannot say M9 is threatened, nor that it is safe (**UNKNOWN**).
- **Blueprint §10 M10:** OPEN.

### Architecture and platform concerns
1. **Free-tier staging capacity:** this week's red smoke runs came from database CPU throttling (`private.evaluate_all_signals` 3.5–10 s per minute, FE-151), Render instance swaps and the Supabase pooler dropping the `staging` migration job. SIG-JOB-COST lowered the signal job's cost; FE-059 «Staging Free» stands. Proposal 3 below.
2. **A failed signal run is invisible:** per `eng` (#2197, read-only, 48 h) 90 failed runs on the evening of 03.12., the longest gap 13.6 min, none recorded as missed. SIG-RUN-HEALTH (draft) would surface it; a safety-relevant gap until it is built.
3. **Merge-commit red after a green head, twice this week** (#1838 test race on a shared week; #2065 a seed that crossed midnight). Acceptance on a named commit with `ci-repeat` caught both; time-of-day fixtures remain a pattern to guard.
4. **Thirteen open probe PRs** with deliberately red tests; all their packages are merged. They cost reviewer attention and CI minutes on every update.
5. **Document throughput:** 342 merges in a week, about 86 % role and PO documents; `BK_ROADMAP.md` and the founder staging overview again went stale within a week (contradiction 3).

### Innovation proposals for the PO (PROPOSED, not decided)
1. **Missing-secret check before a hand-over:** a `workflow_dispatch` step that reports only «present / missing» for named secrets (never a value) and posts it with the hand-over. Benefit: the founder sees in one line which setting blocks a block, as for paths 19–21 now. Cost: one small workflow step, no product code. Way back: delete the step.
2. **Close probes at acceptance:** when the PO records an acceptance, the matching probe PRs are closed with a link to the acceptance. Benefit: fewer open PRs, less noise. Cost: one line in the PO merge checklist. Way back: reopen.
3. **Staging smoke in a quiet window only for docs merges:** run the full smoke on code merges as today, but for docs-only merges once per night in a fixed quiet window. Benefit: fewer reds from Render swaps on commits that change nothing, clearer signal for the founder. Cost: one schedule change in `staging-smoke.yml` (an `eng` package with PO approval). Way back: restore the push trigger.

---

## 2026-W48 (Mon 2026-11-23 to Sun 2026-11-29) · Friday entry, Fri 2026-11-27 13:05

Read at about 11:50–12:05 UTC on `recovery/main` `2ac2cc34` (PO merge #1826), by the GitHub API (PR list, check runs and comments of the open PRs, `ci` push runs on `recovery/main` (300 newest), `staging-smoke` and `staging-version` runs, open `agent:eng` issues, PR search for merges since 20.11. 12:00 UTC), Render (service `navora-staging`, deploy list, read only, FE-132), and Supabase `navora-staging` (`list_migrations`; one read-only count of the AI call reservation and switch-event tables, counts only, no rows). Engineering ran no test for this entry; every CI statement is a read of a named GitHub run. The entry covers Fri 20.11. 12:45 (end of the W47 read) to Fri 27.11. 13:00.

**Headline (date escalation against `BK_ROADMAP.md`, not against Blueprint §10):** the BK windows in `BK_ROADMAP.md` §3 (v2, 18.11.) are **missed**: BK-d «mit Testersatz frühestens Ende KW 48 (ca. 27.11.)» has not started, and BK-g «frühestens 1.–2.12.» cannot be met. **Cause:** founder order FE-109 (20.11.) made **HEIM-DP** the active block; the queue in *Active now* (09:39) is HD-3s-F2-F1 → HD-3a-F1 → HD-3a-F3 → HD-3b-0 → HD-3b → INTAKE-E2E → HD-3c → HD-3d, and BK-d and BK-g are not placed in it. **New estimate:** BK-d and BK-g **not before early to mid January 2027** if they follow HD-3d (Low confidence: eight packages at this week's pace of one package per 0.5 to 2 working days, plus HD-3c and INTAKE-E2E with a model, which are larger; no blocking clinical or legal question assumed). **M9 Phase A 2027-03-12** (Blueprint §10) needs «beide Abläufe (ambulant und Heim) und der BK-Auftragsablauf» on one named commit; 15 weeks remain; there is still no estimate for B2-Kern to B12, so whether M9 is threatened is **UNKNOWN**, not shown safe. **Needed:** the PO re-dates `BK_ROADMAP.md` (v2 is from 18.11.) and places BK-d and BK-g after or inside HEIM-DP; a founder decision only if the order should change.

**Second point (good news, IMPLEMENTED):** eight acceptances for the simulation in the period, each on a named commit with `ci-repeat` green (table below), and staging now runs **nine automated click paths**, the home planning flows among them.

### Contradictions found (README rule 10; documented, nothing changed)
1. **Escalation table at the top of this file** still lists M2 2026-11-27 (today), M4, M6, M8 from pre-FE-077 plans; the same in the header of `IMPLEMENTATION_STATUS.md`. Under FE-077 and README rule 13 they are history; this entry measures only against Blueprint §10 and `BK_ROADMAP.md`. Repeated from W47; proposal for `po` unchanged (mark as archived).
2. **Blueprint §8 body** (table «Status am 2026-11-13» and the diagram) still shows **BK as active**, while version rows 3.2.83 to 3.2.100 (Kap. 14) say «Kap. 8 Block HEIM-DP» and `NEXT_CAPABILITY.md` *Active now* names HEIM-DP. HEIM-DP appears nowhere in the §8 chain. Proposal for `po`: add HEIM-DP to the §8 chain with its place relative to B2-Kern, B3 and BK-g.
3. **`BK_ROADMAP.md` v2 (18.11.) and `FOUNDER_STAGING_UEBERSICHT.md` (18.11. 22:00)** describe BK-e as next and «kein KI-Anbieter gewählt»; both predate FE-094 and FE-109. The current founder view is `FOUNDER_EXECUTIVE_REPORT.md` (KW 48).
4. **`IMPLEMENTATION_STATUS.md` row AI1** says migrations 0166–0170 are «not on `navora-staging`»; `list_migrations` on `navora-staging` shows 0166–0170 applied (up to 0184). `eng` file; this report task does not edit it.
5. **Issue #1723** («codeql red on all runs since 2026-11-24») is still open, while `codeql` is `success` on #1825 (`c790a43b`, job 140479373172) and the fix #1728 is merged. Proposal: close after a check by `eng`.
6. **HD-3s-F2-F1 staging path:** the brief §6 names «bestehende Pfade 8/9 grün», the `eng` prompt STAGING 3a asks for a new path 10; raised by `eng` to `po` on #1825 (7217482763). Open.

### Active block and package
- **Block HEIM-DP** active since 20.11. (FE-109), replacing BK as the active block. **Package now: HD-3s-F2-F1** «the hand path reads a live take window (pause included) as busy and rejects with the take named» (CGR-289), contract `briefs/HD-3s-F2-F1.md`.
- **State: in progress (draft), IN REVIEW not yet.** #1825, branch `fix/hd3s-f2-f1`, head **`c790a43b`**, draft, `ci` run 45991260824 all `success` (`app` 140479374421, `db` 140479374416 «Files=181, Tests=7453, Result: PASS» per the writer's log read, `e2e` 140479374344 «234 passed», `ui-screenshots` 140479373946, `staging` dry run 140485317202), `codeql` 140479373172 `success`. **No `Paket prüfbereit:` comment yet**; the writer (12:10) names one open item (AIG1 apply without day plan, pgTAP assertion) and a PO question on staging path 10 before the ready report. Gate window `cra`, `uxa` not opened.
- **Then (PLANNED, *Active now* 09:39):** HD-3a-F1 (#1745) → HD-3a-F3 (FE-135 Monatssoll option A) → HD-3b-0 → HD-3b → INTAKE-E2E (#1726) → HD-3c (first AI help in planning) → HD-3d.

### Delivered this week
**Acceptances (PO, `ABNAHMEAKTE.md` §2; all gate «Simulation, synthetische Daten», none «released for real persons and data»):**

| Package | Decided | Named commit | `ci-repeat` | Label |
|---|---|---|---|---|
| BK-f invoice draft from the signed report | 20.11. 15:39 run | `40a2ce1` | 44746720886 20/20 | IMPLEMENTED (accepted) |
| STAB1 one readable source per DB function | 20.11. ca. 18:40 | `f7dfd2d` | 44778677226 20/20 | IMPLEMENTED (accepted) |
| HD-1 planning in the home (week, month, per person) | 21.11. 03:39 | `9debf74` | 44852899930 20/20 | IMPLEMENTED (partial acceptance) |
| HD-2 gap → external order → status back | 21.11. 14:39 | `0b8f537` | 44905215040 20/20 | IMPLEMENTED (partial acceptance) |
| PERF1 hint lists degrade visibly | 22.11. 08:39 | `4310526` | 44999346857 20/20 | IMPLEMENTED (accepted) |
| HD-3a optimiser (fixed rules) with ORDER-F1 (F2, F3, F5) | 26.11. 11:39 | `217a9a58` | 45781858795 22/22 | IMPLEMENTED (partial acceptance) |
| HD-3s split shift (two blocks) | 27.11. 03:39 | `5e9a0474` | 45922060591 22/22 | IMPLEMENTED (partial acceptance) |
| HD-3s-F2 external order with two blocks | 27.11. 06:39 | `1aeb5459` | 45944289812 22/22 | IMPLEMENTED (partial acceptance) |

Test guards accepted by the PO without `ci-repeat` (no block acceptance, by their contract): AUT-220 (#1788, `d2e78ace`), STG-SMOKE-3 (b) (#1821, `4130c011`). **Not accepted:** AI1 (#1697 merged 24.11., test substitute only), S-1 (#1677), SEC-DEP1 (#1713), HD-3a register acceptance «KI-gestützt» (OPEN), HEIM-DP register walk-through by the founder on staging (OPEN, `ABNAHMEAKTE.md` §2 HD-1, PERF1).

**Engineering PRs merged into `recovery/main`, Fri 20.11. 12:45 to Fri 27.11. 13:00** (merge commit; `ci` push run on that commit, attempt 1 `success` unless noted):
- **BK-f and STAB1:** #1581 (`e4e02c9`, 44738480843); #1604 tolerance row 0157 (`3d67dd4`, 44742633356); #1619 STAB1 (`d3b2233`, 44776130676).
- **HEIM-DP HD-1, HD-2, PERF1:** #1623 HD-1 (`2378c2a`, 44822518383); #1641 HD-2 (`ca334ce`, 44900259914); #1661 UXR-269 (`cdf7a5e`, 44942246424); #1671 PERF1 (`448e9c4`, 44995151978).
- **AI1:** #1697 (`2f2d785`, 45428323690). Merged with green CI; IMPLEMENTED as built, not accepted.
- **HD-3a and ORDER-F1:** #1729 HD-3a (`4823eee`, 45656780068: **`e2e` `failure`** on the merge commit, job 139355475736; test fix #1752 `b4cb8d3`, 45677677382 `success`); #1760 ORDER-F1 (`992a7e3`, 45715319517); #1765 (`edfacb8`, 45730576487 **attempt 2** `success`); #1770 ORDER-F1-F2 (`00b59f9`, 45750496490 **`cancelled`** by the concurrency group; next push `57d1ae4` #1774, 45756832135 `success`); #1774 F3; #1780 F5 (`661f8cb`, 45777230783); #1788 AUT-220 (`d2e78ac`, 45822152119).
- **HD-3s:** #1790 (`7e48a7a`, 45899843762); #1808 HD-3s-F2 (`d361205`, 45941372007).
- **Safety and security:** #1677 S-1 fail-visible P1 banner (`0194937`, 44977195499 **attempt 2** `success`); #1625 Next.js 16.4.6 (`e853e12`, 44857264639); #1713 SEC-DEP1 (`323e6df`, 45405736532).
- **CI and staging smoke:** #1624, #1644, #1649, #1694, #1754, #1821 (all `success`); #1728 CodeQL permissions (`4869e38`, 45451366479); #1733 artifact retention (`126a410`, 45483233440); #1701 AN2-F1 test (`050f480`, 45377228020).
- **Engineering docs:** #1599 W47 report, #1600, #1605, #1652 (docs only).
- **Red on `recovery/main` in the period (`ci` push, besides #1729):** `3b8c2fc` (22.11.), `09388e4` (24.11.), `ee1c2f0` (25.11., attempt 2); causes not read for this entry (UNKNOWN). Each was followed by green push runs.

**Not Engineering:** 205 PRs were merged into `recovery/main` from 20.11. 13:00 to 27.11. 13:00 CET (GitHub search); 34 carry an Engineering title, the rest are PO cycles and role reviews.

### Operable on staging
- **App:** Render `navora-staging`, deploy `dep-dc4kd10jo6nc73boqj5g`, commit **`2ac2cc34`** (= `recovery/main` head), live since 10:01 CET. Contains every code merge above (`4130c011` is an ancestor).
- **Database:** `navora-staging` (Zurich), highest migration **0184** `hd3s_f2_field_both_blocks` = highest migration in `supabase/migrations` on `recovery/main`. **App and database match: yes**; `staging-version` 45970011270 on `2ac2cc34` `success`.
- **Executed on staging: yes, by automation, no person's click-through recorded.** Newest run with all paths: `staging-smoke` 45960192885 on `4130c011`, «10 passed» (PO reading of the log, *Active now* 09:39; sign-in plus paths 1–9), verdict «green on the first run». The later runs 45960279709 (`581fc2c2`) and 45970011299 (`2ac2cc34`) are `success`; the latter took 14 s, so its paths were scoped out (docs-only change). The PO counts 52 red of 161 smoke runs since 21.11. (`FOUNDER_EXECUTIVE_REPORT.md` §5); STG-SMOKE-3 now separates deploy changes from real failures.

| Newly operable this week (IMPLEMENTED, accepted for the simulation) | Role and click path | Run on staging? |
|---|---|---|
| Invoice draft from the signed report; the team sends it; the client reads it (BK-f) | carer `/field` → «Bericht unterschreiben» → team «Rechnungsentwurf» → «Senden»; client `/order` → «Rechnungen» | **yes** (path 3, 390 px) |
| Week and month plan of the home, plan per person, absence, gap (HD-1) | home lead `/heim` → week or month → assign a person, record an absence → gap shown | **yes** (path 4, 390 px) |
| Order a gap externally; a Basel nurse takes it; the home reads «Gedeckt»; withdraw an order (HD-2) | home lead `/heim` → gap → external order; carer `/team` → take; home `/heim` → «Gedeckt»; withdraw → `/order` «Zurückgezogen» | **yes** (paths 5, 6) |
| Plan proposal by the optimiser, take it over, order the remaining gap (HD-3a, fixed rules) | home lead `/heim` → ask for a plan → «übernehmen» → order for a remaining gap | **yes** (path 7) |
| Split shift with two blocks in the plan (HD-3s) | home lead `/heim` → split shift → «übernehmen» → week shows two times | **yes** (path 8) |
| One external order for a split gap; the nurse sees two block cards (HD-3s-F2) | home `/heim` → order split gap; carer `/team` → take; carer `/field` → two cards | **yes** (path 9) |
| P1 safety signal banner never silently empty (S-1, not accepted) | carer `/field`, `/team`, `/operations` | **no** (not in the smoke; UNKNOWN) |

**Not yet built or not accepted:** HD-3s-F2-F1 hand-path rejection (#1825, draft); HD-3a-F1 server re-check of Pensum and Wochensoll (#1745; executive report: required before real data); Monatssoll HD-3a-F3; HD-3b to HD-3d; AI order capture (BK-d); BK-g end to end; intake with AI extraction (INTAKE-E2E); any connected model; DEMO1 one-click login (#1540) and `/platform` (#1541), both not placed.

### AI
- **Fixed rule (IMPLEMENTED):** home plan optimiser and its checks (HD-3a, greedy solver), split shift and split order (HD-3s, HD-3s-F2), take window (HD-3s-F2-F1, in progress), order list and offer reasons (ORDER-F1), matching and reason line (BK-b, BK-c3), invoice amount, refusals and send (BK-f), stop rule (AUT-152), staging click-path rerun decision (STG-SMOKE-3, a CI decision table).
- **Test substitute (mock) (IMPLEMENTED):** report draft from notes (BK-e2, AI1): in CI a fake provider and the evaluation set; on staging the rule substitute «regelbasiert, keine KI».
- **Connected AI model: none has run.** AI1 (#1697) built the guarded path (DB kill switch, call and money caps, prompt pin, reservation before a proposal; migrations 0166–0170, on `navora-staging`). Read-only count on `navora-staging` this run: **0** model call reservations and **0** switch events, so no model call was made there. Activation waits for AI1-F1 and step (b) (PLANNED). Whether the Render model variables are set: not read (UNKNOWN; values never read). Next AI functions in the queue: INTAKE-E2E extraction and HD-3c planning help (PLANNED).

### In review and gates
| PR | Item | Head | CI on head | Ready report | Gate lines | Waiting |
|---|---|---|---|---|---|---|
| #1825 | HD-3s-F2-F1 (draft) | `c790a43b` | 45991260824 all `success`; `codeql` `success` | none yet | none (window not opened) | open since 09:37; waits for one pgTAP item and the PO answer on path 10 |
| #1794 | probe HD-3a-F1 (draft, do not merge) | `363e50dd` | not read | – | – | open since 26.11.; evidence for #1745 |
| #1767 | probe pgTAP 178 hang (draft, do not merge) | `0fde6be2` | not read | – | – | open since 26.11. |
| #1611, #1612 | HEIM1 proposal, floor plan V1 (docs, PROPOSED) | – | – | – | – | held by the PO since 20.11. |
| #1540, #1541 | DEMO1, PLATFORM1 | `dcfa52c`, `bc2a391` | not read | none | none | open since 19.11.; not in *Active now* |
| #1716 | Dependabot against `main` | `a49b06f` | not read | – | – | targets `main`, not `recovery/main` |
| #3 | M2 `recovery/main` → `main` | `2ac2cc34` | – | – | – | blocked by D-7, D-8 (owner) |

**Measured gate latency (PO, M-03):** HD-3s ready 26.11. 14:41 → merge 22:39 (about 8 h waiting for gate lines) → acceptance 27.11. 03:39. Review and acceptance windows, not build time, set the pace.

**Open `agent:eng` issues: 29** (W47: 21). Stale candidates for `po` to close or relabel (no change by this task): #1230 and #1213 still `active` (B1.1 and BK no longer active), #1465 (answered by `staging-smoke`), #1723 (CodeQL fixed by #1728), #1222, #1211, #1194, #1544, #1626 (closed work).

### Blocked
| Item | Owner | Needed by | Safe path |
|---|---|---|---|
| Staging path 10 for HD-3s-F2-F1 (one synthetic case in Testteam Basel) | `po` decides (a) / (b) / limit; if (a), the founder | before the #1825 ready report (today or Mon 30.11.) | (a) founder signs in as the synthetic Operations demo account in the app, records one intake with a clearly synthetic name and assigns it to Testteam Basel; no secret. (b) a new GitHub secret for that demo account, set only by the founder in GitHub → Settings → Secrets; never in chat or a document |
| AI1 activation (first model call on staging) | founder, after AI1-F1 is ready | when AI1-F1 is ready (not in the queue yet) | Render dashboard → `navora-staging` → Environment: model variables named in `briefs/AI1.md`; spending cap in the provider console. Never in chat, GitHub or a document |
| STG-OBS-1 Render API key as a secret (optional, executive report §8) | founder | no date | GitHub → Settings → Secrets; a read-only key; never in a file |
| Clinical owner named (G-1, D-27) | founder | before Phase B (B12) | name a person; unchanged |
| B0-6 repository protection (D-7 stage 1) | owner | before B12 | GitHub → Settings → Rules; unchanged since W46 |

### Milestone and date risks (read this run)
- **Blueprint §10 M9 2027-03-12:** in progress; 15 weeks left. HEIM-DP has eight packages left; BK-d, BK-g and the blocks B2-Kern to B12 have no estimate. Engineering cannot say M9 is threatened, nor that it is safe (UNKNOWN). The executive report shows the same critical path.
- **Blueprint §10 M10:** OPEN.
- **`BK_ROADMAP.md` §3 windows (v2, 18.11.):** BK-e: met early (accepted 20.11.). BK-f «ca. 25.–27.11.»: **met early** (accepted 20.11. on `40a2ce1`). BK-d «frühestens Ende KW 48»: **missed**, not started. BK-g «frühestens 1.–2.12.»: **will be missed** (headline); new estimate early to mid January 2027 (Low). First live model run «KW 49»: **at risk**; AI1 is merged but AI1-F1 is not in the queue; estimate UNKNOWN.

### Architecture and platform concerns
1. **Staging smoke stability:** about a third of the smoke runs since 21.11. were red, most probably from Render deploy changes during a run (PO, cause not proven). STG-SMOKE-3 (b) reruns only on a proven deploy change. Watch whether real failures now stay red and visible.
2. **Query cost with growing data:** slow queries were found and fixed four times this week (PO count; PERF1 and the ORDER-F1 follow-ups F2, F3, F5). The budget tests (pgTAP 178–181, AUT-220) now guard them; pgTAP 178 still hangs in some runs (probe #1767, UNKNOWN cause).
3. **Uncontrolled React 19 forms reset after a rejected action** (#1825 review 10:10): a lead could lose her entries and save on the wrong day or person. Fixed for the plan and move forms on #1825; the same pattern may exist in other forms. Proposal: one repository-wide check (below).
4. **Two `eng` sessions on one branch:** the writer-line rule (FE-099 2a) worked on #1825: reviews by other sessions, no overwrite. It costs reviewer runs while the writer is away.
5. **Merge commit red after a green head:** #1729 (HD-3a) was green on its head and red in `e2e` on the merge commit (a test race, fixed by #1752). Acceptance on a named commit with `ci-repeat` caught it in time; the merge rule alone would not have.
6. **Throughput of documents:** 205 merges in a week, about 170 of them role and PO documents. The Blueprint §8 body, `BK_ROADMAP.md` and the staging overview went stale at the same time (contradictions 2 and 3).

### Innovation proposals for the PO (PROPOSED, not decided)
1. **Form-reset guard:** a lint rule or unit check that flags `<form action={…}>` with uncontrolled inputs on any path that can return a refusal, plus one e2e pattern «rejected save keeps the inputs». Benefit: removes the class of defect found on #1825 before HD-3b adds more planning forms. Cost: about half a package-day, test and lint only. Way back: remove the rule.
2. **Living roadmap from the queue:** a small script in `agents-check` that warns when `BK_ROADMAP.md` or Blueprint §8 names a block as active that is not *Active now* in `NEXT_CAPABILITY.md`. Benefit: the founder never reads a stale plan; contradictions 2 and 3 would have shown on 20.11. Cost: one script, no product code. Way back: delete the check.
3. **Smoke data fixture for staging:** one documented, synthetic, read-only fixture set per path (for example the case for path 10), created once by a named person and checked by a read-only smoke step. Benefit: new click paths no longer stall on missing staging data. Cost: one founder action and one smoke step. Way back: paths fall back to «in CI only» as today.

---

## 2026-W47 (Mon 2026-11-16 to Sun 2026-11-22) · Friday entry, Fri 2026-11-20 13:00

Read at about 11:50–12:00 UTC on `recovery/main` `e6d8768` (PO merge #1597), by the GitHub API (PR list, PR comments and check runs, Actions runs of `ci`, `staging-smoke`, `staging-version` on `recovery/main`, open `agent:eng` issues), Render (service `navora-staging`, deploy list, read only) and Supabase (`list_migrations` on `navora-staging`, read only). Engineering ran no test for this entry; every CI statement is a read of a named GitHub run. This entry also covers the weekend Sat 14 to Sun 15 Nov, which came after the W46 entry (Fri 13:05).

**Headline: BK-f, the first invoice draft from a signed report, is `Paket prüfbereit:` and waits only for the mandatory `lca` gate line.** `cra` and `uxa` named head `ba19210` `clear` at 11:47; the PO's start of `lca` was refused by its session permission check, so the founder is asked to start «NAVORA Legal & Compliance Agent» by hand («Run now»). Until then nothing more merges on BK-f.

**Second point (date risk, not a Blueprint §10 escalation):** the BK-g window «frühestens 1.–2.12. mit Testersatz» in `BK_ROADMAP.md` §3 (v2, 18.11.) is **threatened**. Cause: the founder orders FE-099 and FE-100 (20.11.) put four packages between BK-f and BK-g: STAB1 → AI1 → BK-d «Station bestellt» → absence and cover for a ward (`NEXT_CAPABILITY.md` *Active now*, `BK.md` §PO amendment 09:30 (2)). New estimate for BK-g: **about 7–11 Dec (KW 50), Low confidence** (assumes one package per one to two working days, the pace of BK-e2 and BK-f this week, and no blocking clinical or legal question). Needed: no founder action for the risk itself; `BK_ROADMAP.md` v2 should be re-dated by the PO. **M9 Phase A 2027-03-12 (Blueprint §10) is not shown to be threatened by this week's facts (UNKNOWN beyond BK; no estimate exists yet for B2-Kern to B12).**

### Contradictions found (README rule 10; documented, nothing changed)
1. **Escalation table at the top of this file** lists M2 2026-11-27, M4, M6, M8 from pre-FE-077 plans. Blueprint V3.2 §10 (running 3.2.79) names only **M9 2027-03-12** and **M10 OPEN**. Under FE-077 and README rule 13 the table is history. This entry measures risk only against Blueprint §10 and `BK_ROADMAP.md`. Proposal for `po`: mark the table as archived. The same stale table is in the header of `IMPLEMENTATION_STATUS.md` (`eng` file; this report task does not edit it).
2. **FE-101 to FE-104** are cited by `eng` (#1596, LEARNINGS.md) and by FE-105 (d), but are **not in `FOUNDER_DECISIONS.md`** (v55, 12:45). Source of FE-101/FE-102: the founder's live session with `eng` (journal `2026-11-20-1209-eng.md`). FE-103 and FE-104: UNKNOWN to Engineering.
3. **FE-105 (2)** asks for «Staging: verifiziert» before the merge, but migrations reach `navora-staging` only after the merge (`ci.yml` job `staging`). The PO's safe reading (FE-105 (b): green dry run before, real apply checked after) is adopted by Engineering.
4. `BK_ROADMAP.md` (v2, 18.11.) §0 and §8 still say «kein KI-Anbieter gewählt»; FE-094 (19.11.) chose Anthropic API direct for synthetic data on staging only. The roadmap is stale, not wrong in direction.

### Active block and package
- **Block BK** active since 13.11. 18:40 (Blueprint §8). **Slice BK-f «Rechnungsentwurf aus dem unterschriebenen Bericht»**, contract `briefs/BK.md` §PO package contract 2026-11-20 06:39 with amendments 08:39, 09:30, 09:39.
- **State: in gates (IN REVIEW).** #1581, head `ba19210`, `Paket prüfbereit:` comment 7037015711 (11:18 CET). CI run 44713939706 on the head: `app` 136218534468, `db` 136218614176 (Files=156, Tests=5565, PASS), `e2e` 136218589319 (193 passed, 0 skipped), `ui-screenshots` 136218531464 (second attempt after a Docker port-bind failure before any test, ADR-174), `staging` 136224749635 (dry run), CodeQL 136212386144: all `success`. Gate window opened ca. 11:47 (FE-097): `cra` clear (comment 7037575054), `uxa` clear (7037583660), **`lca` missing**.
- **Next in order (PLANNED):** tolerance-row PR after the BK-f merge (value from `lca`) → STAB1 → AI1 → BK-d → ward absence → BK-g.

### Delivered this week
**Acceptances (PO, `ABNAHMEAKTE.md` §2; all with gate «Simulation, synthetische Daten», none for real persons and data):**

| Slice | Decided | Named commit | `ci-repeat` | Label |
|---|---|---|---|---|
| BK-b reach and hard filters | 17.11. 02:39 | `ab90875` | 43994886883 20/20 | IMPLEMENTED (accepted) |
| BK-c take, acknowledgement, cover state, reason line | 18.11. 02:39 | `d51d1c1` | 44215240768 20/20 | IMPLEMENTED (accepted) |
| BK-e1 taken shift in `/field`, night across midnight | 18.11. 21:39 run | `3ea17ee` | 44393766620 20/20 | IMPLEMENTED (partial of BK-e) |
| BK-e2 report draft, «nicht übernommen» list, signature; **BK-e as a whole** | 20.11. 05:39 | `8155ac6` | 44669473293 20/20 | IMPLEMENTED (accepted) |

Carried over from after the W46 entry: B1.1 (cut) accepted 13.11. 18:40 on `33523a5` (20/20); BK-a accepted 14.11. 09:39 on `634ccb7` (20/20).

**Engineering PRs merged into `recovery/main`, Mon 16.11. to Fri 20.11. 12:45** (merge commit; `ci` push run on that commit: attempt 1 `success` for every line unless noted):
- **BK-b:** #1295 CGR-220 (`ab90875`); #1335 acceptance commit note (`f50e5fa`); #1337 ADR-198 ci-repeat self-labelling (`abaddca`).
- **BK-c:** #1342 BK-c1 (`781944f`); #1358 BK-c2 (`25d7cdf`); #1381 BK-c3 ADR draft, docs (`23c88f9`); #1388 BK-c3 (`ad21dd2`); #1403 pgTAP 147 (`a71c0bc`).
- **Staging:** #1087 STG1 staging job, owner-directed (`e0b38a1`); #1492 ADR-205 staging smoke (`2201628`).
- **BK-e:** #1417 BK-e1a (`3d9f1e6`); #1421 BK-e1b (`7c04240`); #1476 BK-e1c (`0ca04b6`); #1489 CGR-256 (`8532942`); #1494 BK-e2a part 1 (`e5f138f`); #1497 part 2a (`30bf219`); #1527 part 2b-1 (a) (`a411601`); #1529 (`51011c3`); #1531 (`ef0284d`); #1549 BK-e2 Abschlusspaket (`9f1d673`); #1572 AUT-152 stop-rule row (`8155ac6`).
- **BK measures:** #1503 ADR-208 taps per order, time to «Gedeckt» (`14e16d0`).
- **CI and quality (FE-098 Q1–Q6):** #1460 ADR-204 Docker Hub retry (`09712bb`); #1558 scorecard and ADR-218 (`0446985`); #1559 Q4 (a) local fonts (`2dff1a2`); #1560 Q6 (a) CodeQL (`1646ee0`); #1561 Q1 (a) version in the app, `/api/version`, staging match check (`f0229a4`); #1580 Q1 (a) fix (`8823e2a`).
- **Engineering docs:** #1500 standards S1–S8 PROPOSED (`87f6f8b`); #1504 and #1523 BK-e2 plans (`6b1698c`, `fb4ff32`); #1596 `LEARNINGS.md` (`5e3e27e`; its push run was `in_progress` at read time, the next push `e6d8768` run 44730002691 is `success`).
- **Weekend 14–15 Nov (after W46 entry):** #1238, #1246, #1252, #1257 (BK-a; merge-commit CI not re-read for this entry, UNKNOWN here; BK-a acceptance 20/20 covers `634ccb7`); #1268, #1270, #1273, #1276, #1291 (BK-b; merge-commit `ci` `success`).
- **Red on `recovery/main` this week:** three docs-only PO merges (`f8cab84` #1367, `dfb1ad3` #1458, `31a7e0d` #1518). For #1518 the `e2e` job failed at «Start local Supabase», before any test (infrastructure). Causes of the other two: not read (UNKNOWN). Each was followed by green push runs.

**Not Engineering:** 333 PRs were merged into `recovery/main` from Sat 14.11. 00:00 to Fri 20.11. 12:45 CET (GitHub search). About 50 are Engineering code or docs; the rest are PO cycles and role reviews. FE-105 (today) ends the PO's hourly docs PRs.

### Operable on staging
- **App:** Render `navora-staging`, deploy `dep-dc035267bikc739s0ka0`, commit **`e6d8768`** (= `recovery/main`), live since 12:45 CET. Region Frankfurt, Render free plan.
- **Database:** `navora-staging` (Zurich `eu-central-2`), highest migration **0153** `bk_e_aut152_simulation_stop_rule` = highest migration on `recovery/main`. **App and database match:** yes; `staging-version` run 44730002759 on `e6d8768` `success`.
- **Executed on staging:** **yes for click paths 1 and 2**, by automation: `staging-smoke` run 44699041140 (workflow_dispatch, 09:00 CET, on `269e4b5`), 3 of 3 passed (sign-in of each demo account; path 1; path 2 at 390 px). This is the first green run against `navora-staging` itself. Earlier runs 1–3 (18.11.) failed. No person's click-through is recorded.

| Newly operable this week (IMPLEMENTED, accepted for the simulation) | Role and click path | Run on staging? |
|---|---|---|
| Take an offer for the team, «Bestätigen» or «Ich kann nicht»; the client reads «Gedeckt» or «Noch nicht gedeckt» (BK-c) | client `/order` → order a shift; carer `/team` → «Übernehmen mit Pflegekraft»; client `/order` → «Gedeckt» | **yes** (smoke path 1) |
| Reason line per own team, fixed rule (BK-c3) | carer `/team` → offer card «Empfohlen für euch: …» | partly (path 1 opens the card; the line itself not asserted: UNKNOWN) |
| Taken shift as a card in `/field`, night 22:00–07:00 as one card under «Heute» (BK-e1) | carer `/field?datum=…` | **yes** (smoke path 2) |
| Report draft from the carer's notes, each line decided, signature (BK-e2; rule substitute, labelled) | carer `/field` → «Bericht» → notes → «Entwurf aus Notizen» → decide per line → «Bericht unterschreiben» | **no** (not in the smoke; UNKNOWN) |
| App version and migration level visible (Q1 (a)) | any role, `/api/version` | yes (`staging-version` reads it) |

**Not yet operable:** invoice draft and sending (BK-f, in gates; after merge every draft on staging is refused until the `lca` tolerance row is applied); AI order capture (BK-d); a connected model (AI1); ward view; `/platform`; one-click demo login (#1540, not placed).

### AI
- **Fixed rule:** matching (postcode distance, qualification, availability, BK-b); reason line (BK-c3); stop rule and thresholds (AUT-152, 0153); every BK-f function (amount, refusals, send). IMPLEMENTED.
- **Test substitute (mock):** the report draft from notes (BK-e2) runs in CI with a fake provider and the S2 evaluation set; on staging it runs as the rule substitute «regelbasiert, keine KI», because the model mode is not switched on. IMPLEMENTED.
- **Connected AI model:** **none has run.** The Claude provider path for the report draft is built (#1494, #1527, #1549; host fixed to `api.anthropic.com` by FE-094; refuses outside `navora-staging` and outside simulation organisations; kill switch; ledger without text). It is PLANNED to be enabled in package **AI1** (`briefs/AI1.md`; founder answers 20.11. ca. 09:45: provider FE-094 confirmed, cap CHF 50 per month, `lca` terms reading as a gate). No live model call is recorded on staging; whether the Render model variables are set: not read (UNKNOWN; values never read).

### In review and gates
| PR | Item | Head | CI on head | Ready report | Gate lines | Waiting |
|---|---|---|---|---|---|---|
| #1581 | BK-f | `ba19210` | run 44713939706, all `success` | 7037015711, 11:18 | `cra` clear, `uxa` clear, **`lca` missing** | ca. 1 h 40 min since the ready report at read time; `lca` paused, start needs the founder |
| #1540 | DEMO1 one-click demo login (ADR-212) | `dcfa52c` | not read | none | none | open since 19.11. 16:12; not in *Active now*; base 31 merges behind |
| #1541 | PLATFORM1 `/platform` counts (ADR-213) | `bc2a391` | not read | none | none | same; PO: later, with AUT-164 |
| #3 | M2 `recovery/main` → `main` | `e6d8768` | – | – | – | blocked by D-7, D-8 (B0-6, owner) |

**Follow-ups named in the BK-f window (not merge conditions):** BK-f-F1 (AUT-162), BK-f-F2 (AUT-163), BK-f-F3 (`team_prices_read`, PO), CGR-263 (S2: send ignores a hold opened after the draft), CGR-264 (S3: swallowed void error), UXR-261 to UXR-264.

**Open `agent:eng` issues:** 21. Several are stale: #1230 still carries `active` although B1.1 was accepted on 13.11.; #1465 (staging click path) is answered by `staging-smoke` 44699041140; #1222, #1211, #1194 refer to closed work. Engineering proposes that `po` closes or relabels them (no change by this task).

### Blocked
| Item | Owner | Needed by | Safe path |
|---|---|---|---|
| `lca` gate line on #1581 `ba19210` | founder (start «NAVORA Legal & Compliance Agent» by hand), then `lca` | Mon 23.11. (keeps the BK-f, tolerance row, STAB1 sequence in the week) | claude.ai scheduled tasks → the `lca` task → «Run now». No secret involved |
| Tolerance row value (simulation) for BK-f on staging | `lca` (in the gate line) | same | named in the gate line; `eng` ships it as a one-line PR |
| AI1 activation | founder, after the AI1 ready report | when AI1 is ready (after STAB1) | Render dashboard → `navora-staging` → Environment: set the model variables named in `briefs/AI1.md` §7 (4) and a CHF 50 cap in the provider console. Never in chat, GitHub or a document |
| B0-6 repository protection (D-7 stage 1) | owner | before B12 | GitHub → Settings → Rules (ruleset); unchanged since W46 |

### Milestone and date risks (read this run)
- **Blueprint §10 M9 2027-03-12:** in progress; BK slices a, b, c, e accepted in eight days, f in gates. No estimate exists for B2-Kern, B3, B6, B8, B5, B9, B10, B4-Rest, B1.1-2 to -5, B11, B12 (UNKNOWN). Engineering cannot say M9 is threatened, nor that it is safe.
- **Blueprint §10 M10:** OPEN.
- **`BK_ROADMAP.md` §3 windows:** BK-e with test substitute «Merge ca. 24.–25.11.»: **met early** (accepted 20.11.). BK-f «ca. 25.–27.11.»: **on track** (in gates 20.11.). BK-d with test substitute «frühestens Ende KW 48»: **moved** behind STAB1 and AI1 by FE-099; new estimate early KW 49 (Low). **BK-g «frühestens 1.–2.12.»: threatened** (headline). First live model run «KW 49 if provider and key by ca. 24.11.»: the provider is chosen (FE-094) and the cap is set; the date now depends on STAB1 and AI1; estimate KW 48 end to KW 49 (Low).

### Architecture and platform concerns
1. **Logic by text patch in SQL (IMPLEMENTED, being fixed):** on 20.11. a copied function lost the LEAVE1 guard; pgTAP 074 caught it (job 136125670120). STAB1 (FE-100) is the right next package; it must stay bounded (25 functions, one consolidation migration, drift check in CI).
2. **Shared e2e database:** BD-2 counted a visit left by the new BK-f spec (`ci` 44707414690). Fixed by scoping the query (`986fb0a`); the class of error stays open for every new take spec (`LEARNINGS.md`).
3. **Two `eng` sessions on one branch** (#1581, 08:28): no overwrite, but it cost a run. The writer-claim line is a PROPOSED working rule, not in the README.
4. **CI infrastructure:** Docker port-bind failures (ADR-174) and Docker Hub limits still cause first-attempt failures (BK-f head, #1518). `DOCKERHUB_USERNAME` set 20.11.; effect UNKNOWN.
5. **Staging host:** the app runs on Render Frankfurt, free plan, reachable from anywhere. Fine for synthetic data. If DEMO1 (#1540) is merged, anyone with the URL can sign in as a demo person with a public seed password; that needs an explicit PO and `lca` view before placement, and it must never coexist with real data.
6. **Review latency is now the bottleneck, not build time:** BK-f was built and green in about 5 hours; the merge waits on a paused mandatory role.

### Innovation proposals for the PO (PROPOSED, not decided)
1. **Run `staging-smoke` automatically after every Render deploy of a code commit** (today by hand). Benefit: «executed on staging» answered with a run ID for every merge, as FE-099 (2) asks. Cost: about 3 min of Actions per code merge; the secrets exist. Way back: remove the trigger line.
2. **Gate-window watcher:** a small workflow that, on a `Paket prüfbereit:` comment, posts one status comment and updates it with each gate line and the minutes waited (Blueprint §10 M-02/M-03). Benefit: the founder sees at once which role blocks and for how long. Cost: one workflow, no product code. Way back: delete the workflow.
3. **Per-spec synthetic namespace in e2e:** each spec creates its own simulation team and organisation, so no test can count another test's records. Benefit: removes the BD-2 class of failures before BK-g adds many specs. Cost: about one package-day inside STAB1 or BK-g. Way back: specs keep working on the shared seed.

---

## 2026-W46 (Mon 2026-11-09 to Sun 2026-11-15) · Friday entry, Fri 2026-11-13 13:05

Read at about 12:00 UTC on `recovery/main` `07a5296` (PO merge #1197), using the GitHub API: PR list, `mergeable_state`, check runs on every head and merge commit named below, Actions runs on `recovery/main`, open `agent:eng` issues. Engineering ran no test for this entry; every CI statement is a read of GitHub check runs.

**Headline (escalation): M2 Web App 2026-11-27 is threatened.**
- **Cause:** the founder's block order. FE-054 allows one active block. FE-073 and FE-074 put the core chain first: B1.1 (cut), then BK in seven slices. The UX2 remainder (M2.3: UX2-3, -4, -2, -8, -10, the screen items, UX2-33; due 2026-11-20) is in block B4. B4 is not active and has not started.
- **Second cause:** M2 criterion (6) (`main` equals `recovery/main` after D-8) needs D-7 stage 1, the ruleset. That is B0-6, an owner action, still open. Its latest date is 2026-11-20 (Blueprint §6.3).
- **New estimate:** M2 earliest about **2026-12-18** (Low confidence). This assumes BK finishes in about 3 weeks and UX2 then takes 8-12 runs plus 3-5 review days (`IMPLEMENTATION_SEQUENCE.md` §8).
- **What is needed:** a founder decision to re-baseline M2 (and the M6 dates that follow from it) under the block order, or to make the UX2 remainder an active block. The second option contradicts FE-054 (1) and FE-073, so Engineering does not recommend it.
- **Engineering changes nothing on its own:** FE-073 is the newest founder decision and overrides the older milestone date (README rule 10).

**Otherwise:** merging is no longer the bottleneck. This week the PO merged 44 Engineering or Engineering-documentation PRs. Three blocks or sub-blocks were accepted for the simulation: B0 without B0-6, a BD partial acceptance, and SAFE-D11. The bottleneck is now gate latency and the size of the next block (BK).

### Active block (FE-052, FE-054, README rule 12)
**Active:** **B1.1 «Sichere Anfrage», cut by FE-073 to B1.1-1 … B1.1-1c** (issue #1163, `active`). The next block is **BK** (brief `briefs/BK.md`, approved; issue #1187). BK starts when B1.1 is accepted.

| Criterion (brief `B1.1.md`, cut by FE-073) | State | Evidence |
|---|---|---|
| B1.1-1 region list and legacy values | IMPLEMENTED (merged) | #1164, merge `31bca54` (Fri 07:40), ADR-186; merge-commit `ci` 4/4 success (one earlier run cancelled by concurrency) |
| B1.1-1b CGR-201 share lock and safety net, CGR-202 (b), UXR-187 | IMPLEMENTED (merged) | #1181, merge `4c963f2` (Fri 11:41), ADR-187, pgTAP 133, race script in `db`; merge-commit `ci` 4/4 success; gates `cra`, `lca`, `uxa` on `c0b3728` (PO 12:39) |
| CGR-203 race «Zuordnen» against «Fall eröffnen» (test only) | IN REVIEW | #1184, head `f27d6e2`, 4/4 green. CI ran 09:24-09:31 UTC, while the base was still #1181's branch; it has not run since #1181 merged. `mergeable_state` `clean`. No `cra` gate line |
| B1.1-1c seed only BS/BL with case postcodes; legacy values as fixtures (FE-073 (2)) | IN REVIEW | #1196, head `42f57ea`, 4/4 green, `clean`, stacked on #1184 |
| Negative tests per PR, BD-2 stays green | met per PR on the merged parts | pgTAP 133 and the RLS negatives in #1164 and #1181 (PR descriptions). Block-level evidence is still OPEN |
| Repeatable: `ci` green on the last B1.1 merge commit **and** `ci-repeat` 10/10 with every time-of-day-guarded test passed | OPEN | needs the B1.1-1c merge commit |
| B1.1-2 to B1.1-5 | moved after BK (FE-073) | – |

**B1.1 is not accepted.** A merged PR and a green CI are not a block acceptance (FE-052 (2)).

### Completed (merged on `recovery/main`, CI green on the merge commit)
The check runs `app`, `db`, `e2e` and `ui-screenshots` were read on each merge commit. `cancelled` runs are concurrency cancellations; a later run on the same commit is green.

**Block acceptances this week (PO, `ABNAHMEAKTE.md`):**

| Block | Decision | Named commit and run | Label |
|---|---|---|---|
| B0 | **accepted for the simulation, without B0-6** (repository protection: owner, own gate before B12) | `9bb38d1`, `ci-repeat` 42944657786 20/20 (Wed 03:39) | IMPLEMENTED (accepted) |
| BD | **partial acceptance for the simulation:** home-care steps 1, 1b, 2-5, 8, 9. **Steps 6-7 (dictation, AI draft) not shown**, nor stop cases (a), (b), (e) or BD-H | `4a543c0`, `ci-repeat` 43231715012 20/20 (Thu 14:39) | IMPLEMENTED (partial) |
| SAFE-D11 | **accepted for the simulation** (a reopened case without a team gets a new search or a visible Operations exception) | `29e54ec`, `ci` 43341179263 4/4 and `ci-repeat` 43345332342 20/20 (Fri 02:39) | IMPLEMENTED (accepted) |

**Engineering PRs merged** (Mon 2026-11-09 to Fri 12:41; merge commit, then a CI note only where one applies):
- **B0:**
  - #985 B0-2 repeat check (`407568a`);
  - #991 B0-3 parts 1 and 2 (`a1060cf`);
  - #1002 B0-3 part 3 (`9170d1c`);
  - #1005 B0-3 part 4 (`29b8b83`);
  - #1008 B0-3 part 5 (`966652d`);
  - #1012 runner ports ADR-174 (`3fa8a2c`);
  - #1018 B0-2 evidence (`b520f79`);
  - #1026 B0-8 (`6ddd001`);
  - #1020 B0-7 (`4681eca`);
  - #1032 B0-1 (`22a38f6`);
  - #1039 B0-4 (`dfe4773`);
  - #1052 B0-2 final evidence (`5921473`).
  - CI note: on the merge commits of #991 and #1005, one `e2e` run failed and a re-run was green. These are the B0-3 F1 and VIS1 flakes. B0-3 was accepted under the stability rule (`PRODUCT_BLOCKS.md` §3.5), and the F1 cause stays OPEN.
- **BD:**
  - #1057 BD-1 inventory (`07cb664`);
  - #1060 UXR-155 (`1f2e0b7`);
  - #1062 Q-BD-2 simulation seed (`0c7e38b`);
  - #1064 D-18 (I1) billing-reader guard (`b4f4577`);
  - #1071 seed G-a/G-b (`de196df`);
  - #1072 G-6 gap fix (`42fdccf`);
  - #1069 BD-2 (`dcf7231`);
  - #1093 and #1096 BD-4 stop cases (`836246f`, `c9c83e8`);
  - #1104 CGR-185 (`d938535`);
  - #1109 BD-2 steps 1b, 3-4 (`00432e9`);
  - #1113 and #1119 status rows;
  - #1116 BD-5 evidence;
  - #1127 BD-7 negative reads (`00b4700`).
  - CI note: the merge-commit run of #1069 was lost on GitHub (queued, no jobs). Under **FE-061** the evidence is the later green merge commit with `ci-repeat`; BD's 20/20 on `4a543c0` covers it.
- **SAFE-D11:** #1143 (`c6b0ff8`).
- **B1.1:**
  - #1164 (`31bca54`);
  - #1181 (`4c963f2`);
  - docs only: #1172, #1174, #1177.
- **Engineering documentation:**
  - #907 W45 weekly status;
  - #971 owner answers on production readiness;
  - #1041 position on V1-V14;
  - #1100 owner session record (FE-057 to FE-067);
  - journal entries #1077, #1086, #1089, #1102, #1122, #1131, #1161.

**Not Engineering:** about 135 PO and role PRs (`po`, `cra`, `lca`, `uxa`, `aia`, `csa`). The PO counts 178 merges in total for the week (Blueprint §10.3).

### In review (Engineering)
| PR | Item | Block | Head | CI on head | Mergeable | Waits for |
|---|---|---|---|---|---|---|
| #1184 | CGR-203 race, test only | B1.1 | `f27d6e2` | 4/4 green (before the base change) | clean | `cra` gate line; CI against the new base |
| #1196 | B1.1-1c seed BS/BL + postcodes | B1.1 | `42f57ea` | 4/4 green | clean (base #1184) | #1184; gates |
| #1087 | STG1 migrations to `navora-staging` from CI | B11 (FE-057 exception) | `43a539a` | `app`, `db`, `e2e`, `ui-screenshots`, `sync` green; **`staging` failure** (owner secret `STAGING_DB_URL` missing) | **dirty** | owner secret; Engineering merges in the base |

The following are not Engineering PRs: #3 (D-8, `recovery/main` → `main`, `blocked` by the missing ruleset) and #1084 (Dependabot, base `main`).

### Blocked
| Item | Blocked by | Owner | Needed by |
|---|---|---|---|
| **M2 date under the block order** (UX2 remainder M2.3 = B4) | FE-054 (one active block) and FE-073 (BK first): UX2 cannot start | **founder** (re-baseline) | **2026-11-20** (M2.3 due date) |
| B0-6 / D-7 stage 1 ruleset; then D-8 (#3) | owner clicks (FE-045) | owner | 2026-11-20 (Blueprint §6.3) |
| STG1 #1087 → B11 part 1 (staging, restore test) | secret `STAGING_DB_URL`; base merge | owner (secret), `eng` (base) | about 2026-11-27, for B11 part 1 by 2026-12-04 (`PRODUCT_BLOCKS.md` §6 step 2) |
| BK-d AI capture, BK-e report draft on synthetic data | O-4: no AI provider chosen for synthetic data; D-35 rule A stays | founder | 2026-11-27 (Blueprint §6.3) |
| #1184 merge | `cra` gate line | `cra` | next `cra` run |
| MERGE1 (#964) | labelled `blocked`; FE-053 already removed the journal conflicts | `po` | – (M2 criterion 5) |
| M6.1 MOB1 brief | not written | `po` | 2026-11-27 |
| M8.1 AIO1 brief; M5.1 WEB1 brief | not written | `po` | 2026-11-20 |
| M9.0a NH-A2 to NH-A5 briefs; NH-A1 gate (c) | not written; `lca` | `po`, `lca` | before B9 (step 6, by 2027-02-19) |
| G-1 Clinical Owner | not named | owner | 2027-01-15 for the Phase A review |
| `DELIVERY_ESTIMATE.md` v2 (FE-021, FE-031, FE-036, NH-A; now also BK) | Engineering's own item; not done | `eng` | before M1.5, Tue 2026-11-17 |

### Dependency changes this week
- **FE-052 / FE-054 / FE-070 to FE-072: block by block.**
  - Merges only with tests.
  - Acceptance only on a named commit with `ci-repeat`.
  - The order now comes from blocks, not milestone percentages. This is the root of the M2 escalation above.
- **FE-073 (Fri):** core chain first; the legacy-data topic ends after #1181 and #1184; B1.1 is cut; the new block BK comes next. **FE-074 (Fri):** BK is generic. It has a client view with voice or free-text capture and AI extraction, hard filters before AI ranking, and an offer cascade. Its slices BK-a to BK-g are each one PR with gates.
- **FE-075 (Fri):** Blueprint V3.0 and Architecture Handbook V2.0 are drafts awaiting founder approval. Issue #1194 asks Engineering to check the Handbook against the code and confirm it by ADR. Until approval, V2.x and `ARCHITECTURE.md` lead.
- **FE-062 to FE-067:**
  - production is built now, with synthetic data only;
  - Supabase Free in Zurich for `navora-prod` (not yet created) and `navora-staging`;
  - app host Infomaniak Jelastic (CH);
  - Infomaniak default subdomain;
  - a new synthetic Basel test world;
  - accounts created by hand (D-26 open).
- **FE-056:** GitHub Actions is the only test environment; no npm registry for agent sessions. **FE-061:** rule for a lost merge-commit run. **FE-053:** one journal file per entry, which ended the journal conflicts.
- **FE-069:** D-43 (qualification and activity matrix with release stages) and D-18 (time rules) are built in Phase A as mechanisms, with PROPOSED content only.

### Milestone risks
| Milestone | Risk | Level | Why |
|---|---|---|---|
| **M2 2026-11-27** | block order; D-7 | **High, escalated today** | See the headline. Merged this week: no UX2 item. The UX2 queue #800 to #809 merged on 2026-11-06, which met the 2026-11-10 needed-by date. New estimate about 2026-12-18 (Low confidence). |
| M4 2026-12-18 | acceptance slot | Medium | All M4 build is on `recovery/main`: #814, #934, and AN3 #841 merged 2026-11-06. M4.5 (AN3) waits for the PO's re-check before B10 (FE-072 (1)). B10 re-verification is step 3 in `PRODUCT_BLOCKS.md` §6, by 2026-12-18, now behind B1.1 and BK. UNKNOWN whether AN3-C1 to C3 need build. |
| M6 2027-01-29 | follows M2 | **High, not escalated** | M6.2 (installable `/field`, due 2026-12-18) builds on M2.3. If M2 moves to about 2026-12-18, M6.2 to M6.4 have about 6 weeks for the caregiver core: 3-4 build PRs, 8-12 runs and 2-3 review days (`IMPLEMENTATION_SEQUENCE.md` §8). The offline e2e and the iOS behaviour are UNKNOWN. MOB1 brief due 2026-11-27. Decided with the M2 re-baseline. |
| M8 2027-02-19 | briefs | Medium | AIO1 brief due 2026-11-20, OPS2 and HAND2 due 2026-12-04, none written; not in the block chain yet. |
| **M9 2027-03-12** (Phase A passed + Phase B readiness file; incl. M9.0a/b nursing-home sector layer) | BK size, staging, nursing-home layer | **High, not escalated** | The PO reports "M9 on track: No" (Blueprint §10.3, W46). `PRODUCT_BLOCKS.md` §6 holds M9 only if staging stands by early December (step 2), but STG1 is blocked on the secret. BK (seven slices with AI capture and billing draft) was not in that path. M9.0a: NH-A2 to A5 have no briefs. M9.0b (nursing-home build, `eng`, due 2027-01-29) has not started. Engineering has **no** new estimate: the estimate v2 is its own open item (above). No needed-by date of a predecessor has passed today, so by the rule M9 is not escalated. It will be escalated if O-4 (2026-11-27) or the staging secret (about 2026-11-27) passes without input. |
| M5 (weekly only) | inputs | Low-Medium | WEB1 brief due 2026-11-20; domain at M3 (FE-065); no Engineering work (priority 5). |

### Date risks
- **Passed today:** M1 baseline 2026-11-13. The PO reports 75 %; M1.5 waits for Engineering's estimate v2 (FE-021, FE-031, FE-036, NH-A, now BK). Engineering proposes to deliver it as a docs PR by Tue 2026-11-17. The PO places it, because it is not a feature and needs no active block.
- **2026-11-16 / -17:** founder deliveries 3 and 4 (PO, FE-072 (6)); M1.5 delivery program v2.
- **2026-11-20:**
  - D-7 stage 1 (owner);
  - AIO1 and WEB1 briefs (`po`);
  - M2.3 due (cannot be met, see the escalation).
- **2026-11-27:**
  - O-4 AI provider for synthetic data (founder);
  - MOB1 brief (`po`);
  - staging secret (owner) for B11 part 1 by 2026-12-04.

### Architecture concerns
1. **BK's AI parts have no runtime yet (OPEN, founder).** BK-1a (extraction) and BK-8 (draft report) need a model. D-35 rule A forbids client or staff data in any AI service. FE-051 Muster 4 (an own model in a Swiss data centre) is not built. For Phase A on synthetic data only, the provider is O-4 and still open. Engineering builds BK-a to BK-c (forms, PLZ filters, ranking without AI, cascade) first, and invents no extraction rules.
2. **Handbook V2.0 against the code (IN REVIEW for `eng`, #1194).** The draft names five engines, among them "Matching SQL" and "Voice-to-Report". It also names six portals; only `/team` and `/field` exist (PLANNED for the rest). Engineering confirms or corrects this by ADR before BK-a. T-1 to T-9 are BK ADR inputs.
3. **Staging and production are not running.** `navora-staging` has no deploy from CI: STG1 is `dirty` and lacks its secret. `navora-prod` has not been created (FE-063). The restore test has never run. B11 cannot start, and the PO's statement "production now" (FE-062) is PLANNED, not IMPLEMENTED.
4. **Repository protection (B0-6) is still a substitute control.** The PO merges only with the head SHA and the seven conditions. There is no ruleset, so a faulty agent could push to `recovery/main` (FE-045 (1)). This is an owner action.
5. **Eight runs on `recovery/main` have been `queued` since 2026-11-11 20:41 UTC** (`dcf7231`, `fb25556`, `2909fac`, `fb714b7`). These are the lost runs covered by FE-061. They do not block merging; cancelling them is a repository setting, owner or `po`.
6. **The F1 flake cause stays OPEN** (B0-3 accepted under the stability rule). Two merge commits this week needed an `e2e` re-run (#991, #1005). Since B0's acceptance, no merge-commit failure has been read.
7. **Stacked PRs in B1.1** (#1196 on #1184): merge in order; Engineering re-runs CI on #1184 against the new base before the gate.

### Contradictions found (README rule 10)
- The escalation table (M2 2026-11-27 = UX2-1 to UX2-33) contradicts FE-054 and FE-073, which allow no UX2 work before B1.1 and BK. FE-073 holds. Engineering does not change the date; the founder re-baselines (escalated).
- Blueprint §4 M4.5 still says "BUILT, ready to merge" for AN3 (#841). #841 was merged on 2026-11-06 (`49ab0e0`). This is a PO file; Engineering only names it.

## 2026-W45 (Mon 2026-11-02 to Sun 2026-11-08) · Friday entry, Fri 2026-11-06 13:00

Read at 12:00 UTC on `recovery/main` `051431a` (GitHub API: PR list, check runs and `mergeable_state` on every head named below). This entry replaces the Tuesday entry as the week's report. The Tuesday entry stays below for history.

**Headline:** M2 is at **High risk, not yet escalated**. Only 3 Engineering PRs were merged this week. The open queue grew from 15 to **29 Engineering PRs, all with green CI**. The cause is merging, not building: the PO merges only in attended sessions (FE-018), and the PO's scheduled task has no merge step. The needed-by date for the UX2 queue is **Tue 2026-11-10**. If #800, #803 and #804 are not merged by then, M2 2026-11-27 is escalated that day.

### Completed (merged on `recovery/main`, CI green on the merged head)
| PR | Item | Merged | CI | Label |
|---|---|---|---|---|
| #799 | UX2-1 shell + UX2-31 (ADR-131) | 2026-11-05 | app, db, e2e, ui-screenshots green | IMPLEMENTED |
| #833 | `IMPLEMENTATION_SEQUENCE.md` (M1) | 2026-11-05 | green | IMPLEMENTED (document) |
| #838 | D-2 hosting decision support (no decision) | 2026-11-05 | green | IMPLEMENTED (document) |

- **Not Engineering, merged this week:**
  - PO: #856, #868, #871, #874, #877, #893, #898, #900, #904 (founder decisions FE-001 to FE-030, Blueprint V2.1);
  - `cra`: the review chain up to #879, merged 2026-11-05;
  - `aia`: #854, #858, #863, #866, #869, #889;
  - `lca`: #851.
- **UX2 stays `in-review`.** It is `delivered` only when UX2-1 to UX2-30 hold (brief).

### In review (Engineering, waiting for `po`; CI read 2026-11-06 at about 12:00 UTC on each head)
All 29 have app, db, e2e and ui-screenshots **green on their head**. `dirty` means the PR conflicts with the base, and Engineering merges the base in.

| PR | Item | Milestone | Head | Mergeable |
|---|---|---|---|---|
| #800 | UX2-27, UX2-29 | M2 | `797029c` | clean |
| #803 | UX2-15, -16, -25 | M2 | `8923171` | clean |
| #804 | UX2-18 to -21 | M2 | `5d1cece` | clean |
| #806 | UX2-30 | M2 | `91e7bc9` | **dirty** (since 2026-11-03) |
| #809 | UX2-26 | M2 | `7f74e71` | **dirty** (since 2026-11-03) |
| #810 | CGR-110 pgTAP 062 | M2 | `5074635` | clean |
| #813 | RLS4-C3 | M2 | `d92a2d5` | clean |
| #814 | AIG1-C4/-C5 (0105) | M4 predecessor | `9ee1a34` | clean |
| #815 | ASM1-C6 (0106) | before real assessment data | `81d131b` | clean |
| #828 | AIR1 (0107) | M8 criterion | `e90f2d1` | clean |
| #841 | AN3 (0108) | M4 | `09cdc85` | clean |
| #872 | PLAN3 part (a) (0109) | M4 | `a1880d4` | clean; **superseded by #876** (PO 06:30) |
| #876 → #880 → #882 → #883 → #885 → #886 → #888 → #890 → #891 | PLAN3 stack: PLAN3-14, part (b) slice 1, PLAN3-12, -11, -13, -7, CGR-139, CGR-140, UXR-113 (0110-0114) | M4 | on the heads read | clean |
| #894, #895, #897 | PLAN3-7 (2), PLAN3-9 (1), PLAN3-15 (0115, 0116) | M4 | `1a0799e`, `0c87180`, `6dace1d` | clean |
| #902 | CGR-75 (5) | M4 | `278d3c4` | **dirty** |
| #903 | PLAN3-17 (2) + PLAN3-3 wording | M4 | `c2cc5c3` | **dirty** |
| #906 | PLAN3-9 (2) (0117) | M4 | `d2a6bff` | clean |
| #835 | `DELIVERY_ESTIMATE.md` (M1) | M1 2026-11-13 | `6d0baaa` | clean |
| #837 | WEB1 and APP1 plans, ADR-143 | M1 | `85aa593` | clean |
| #840 | weekly status, first entry | – | `757e513` | dirty; **carried in this PR** |

Note: the PO's merge-ready list (06:30) names #888, #890 and #891 on earlier heads (`4c0ffbc`, `a4b1ce0`, `487c84a`). Those PRs have moved since, so the `cra` gate must be read on the current heads (AUT-50). UNKNOWN whether `cra` has done that: #901 (`cra` 09:30) names #894, #895 and #897 only.

### Blocked
| Item | Blocked by | Owner | Needed by |
|---|---|---|---|
| **Merging in scheduled runs** (all of the queue above) | the PO's scheduled-task prompt has no merge step (FE-018; `OWNER_AGENDA.md` bundle 1). Agents cannot change scheduled-task prompts. | **owner** | **2026-11-10** |
| M2 remainder (UX2-3 tokens and component port, UX2-4/-2/-8/-10, screen items, UX2-33) | PO order item (0): no new UX2 part until #800, #803, #804 are merged | `po` | 2026-11-10 |
| PLAN3 acceptance (M4) | #814 merged "in or before the PLAN3 PR"; the stack merged in order | `po` | 2026-11-27 |
| Own base merges: #806, #809, #902, #903 | Engineering (`dirty`) | `eng` | next hourly runs (before 2026-11-10 for #806 and #809) |
| M1 baseline | #835, #837 merged | `po` | 2026-11-13 |
| T12 staging and production | D-2: the care-app host is not named. FOUNDER_DIRECTION §303 says D-2 is "unchanged". | owner | 2026-12-11 |
| M6 build | MOB1 brief; `lca` SC-2; `cra` CGR-118 | `po`, `lca`, `cra` | 2026-11-27 / 2026-12-11 |
| M8 build | OPS2, AIO1, HAND2 briefs; O-07 brief | `po` | 2026-11-20 (AIO1), 2026-12-04 |
| M5 build | WEB1 brief; domain and demo destination | `po`, owner | 2026-11-20 / 2026-12-11 |

### Dependency changes this week (since Tuesday)
- **FE-021 (owner 2026-11-06): pilot Phase A is a simulated nursing home with synthetic data; no real partner is needed now.** M9 is redefined (FE-014: "M9 durch FE-021 neu gefasst"). Engineering has not re-estimated M9 against Phase A. The scope of Phase A is OPEN (O-1). `DELIVERY_ESTIMATE.md` (#835) still estimates the old M9: earliest technical date 2027-01-15, planning value 2027-01-29. Status: OPEN for `eng`, after O-1.
- **FE-019 D-11 Basel BS/BL; FE-020 D-1 fact answered (no real personal data in the old system); FE-022/D-24 nursing homes in scope.** `IMPLEMENTATION_SEQUENCE.md` §7 covers home care only (W-9). The PO asks `eng` for a nursing-home addendum once O-1 is answered. Status: PLANNED.
- **FE-018: merge authority lies with the PO alone; option C (Engineering merges) rejected.** Merge pace now depends on attended PO sessions until the owner adds a merge step to the scheduled prompt.
- **PLAN3 scope grew** with PO decisions PLAN3-14 to PLAN3-17 (CGR-136 to CGR-140, AUT-51/-52, UXR-102/-103/-113/-114). Engineering built most of them this week as stacked PRs (above).

### Milestone risks
| Milestone | Risk | Level | Why |
|---|---|---|---|
| M2 2026-11-27 | merge throughput | **High** (Tuesday: Medium) | Only 1 UX2 PR was merged this week (#799). 7 M2 PRs wait, two of them `dirty`. The M2 remainder has not started, by PO order. It needs 8-12 runs and 3-5 review days (`IMPLEMENTATION_SEQUENCE.md` §8), which still fits if the queue merges by 2026-11-10. **Not escalated:** the needed-by date has not passed. **Escalated on Tue 2026-11-10** if #800, #803 and #804 are not merged by then. |
| M4 2026-12-18 | stack size and merge order | Medium | PLAN3 build is ahead of the program: 17 PLAN3/AN3 PRs open, all green. Risks: (1) conflicts while 17 PRs merge in order; (2) #814 not merged; (3) `cra` gates on moved heads. Needed by 2026-11-27. |
| M6 2027-01-29 | inputs | Low-Medium | unchanged; MOB1 due 2026-11-27 |
| M8 2027-02-19 | inputs | Low | unchanged; AIO1 brief due 2026-11-20 |
| M9 2027-03-12 | redefinition | Medium, **UNKNOWN direction** | FE-021 changes what M9 is (Phase A, synthetic data). Owner gates that need real data may drop out, and nursing-home scope may be added. No new estimate until O-1 is answered. |
| M5 (weekly only) | inputs | Low-Medium | WEB1 brief due 2026-11-20; no Engineering work this week (priority 5) |

### Date risks
- **None past due today.**
- **Tue 2026-11-10:**
  - UX2 queue merged (#800, #803, #804; #806 and #809 after Engineering's base merge);
  - design set baseline: #834, merged 2026-11-03 (met).
- **Fri 2026-11-13:** M1 baseline. #835 and #837 are green and clean but not merged.
- **Fri 2026-11-20:** AIO1 and WEB1 briefs (`po`).

### Architecture concerns
1. **Large stacked PR chain (OPEN, `po`/`eng`).** PLAN3 now spans migrations 0109 to 0117 in 16 open, cumulative PRs (#906 carries everything back to 0109). Every merge rewrites `JOURNAL.md` and can make the rest `dirty`, as #874 did on 2026-11-05. Proposal: merge the stack in one attended session in stack order, with Engineering standing by for base merges. As long as nothing merges, Engineering should not open further PLAN3 slices.
2. **Care-app host still not named (OPEN, owner).** Unchanged from Tuesday (#838 §6, §12).
3. **Nursing-home scope (UNKNOWN impact).** The data model and the sequence were built for home care (visits, routes). Ward and shift structures are not modelled. Engineering cannot size this until O-1 is answered, and invents no nursing-home rules.
4. **Migration-number discipline.** It held this week: each of 0105 to 0117 has one file name across the open PR branches (checked with `git diff --diff-filter=A` per branch). The rule from Tuesday stands.

## 2026-W45 (Mon 2026-11-02 to Sun 2026-11-08) · first entry, Tue 2026-11-03 16:10

### Completed (merged on `recovery/main` this week)
- **Program and design baseline (not Engineering builds):**
  - #822 AI-first update and the owner directive;
  - #832 Delivery Program;
  - #834 `uxa` design set (IA, screen catalog, design system V1);
  - #836 PO adopts the design baseline and adds UX2-33.
- **Engineering:** no Engineering PR merged since 2026-10-31 (#792). All of this week's Engineering work is IN REVIEW (below).
- **Owner decisions (2026-11-03):**
  - ADR-142 accepted: one installable web app, website separate, demo requests never in the care database;
  - priority order set;
  - D-2 planning baseline set;
  - branding is not a blocker.

### In review (Engineering, waiting for `po`)
| PR | Item | Milestone | CI (last read) |
|---|---|---|---|
| #799 | UX2-1 shell | M2 | green on its head |
| #800 | UX2-27, UX2-29 | M2 | green |
| #803 | UX2-15, -16, -25 | M2 | green |
| #804 | UX2-18 to -21 | M2 | green |
| #806 | UX2-30 | M2 | green |
| #809 | UX2-26 | M2 | green |
| #810 | CGR-110 pgTAP 062 at any hour | M2 | green |
| #813 | RLS4-C3 | M2 | green |
| #814 | AIG1-C4/-C5 (0105) | M4 predecessor | green on its head; **conflicts with the new base** (next hourly run merges the base) |
| #815 | ASM1-C6 (0106) | before real assessment data | green on its head; **conflicts with the new base** |
| #828 | AIR1 AI prohibited targets (0107, #824) | M8 criterion | green |
| #833 | `IMPLEMENTATION_SEQUENCE.md` | M1 | green |
| #835 | `DELIVERY_ESTIMATE.md`, ADR-142 (accepted by the owner) | M1 | updated today; CI to re-run |
| #837 | WEB1 and APP1 implementation plans, ADR-143 | M1 | updated today; CI to re-run |
| #838 | D-2 production hosting decision support; §12 owner baseline | M3 input | updated today |

### Blocked
| Item | Blocked by | Owner | Needed by |
|---|---|---|---|
| M2 remainder (UX2-31 tokens, components, ports, UX2-33) | the open UX2 PRs above (PO order 06:30 item (0): no new UX2 part before they are merged) | `po` | 2026-11-10 |
| PLAN3 (M4) | #814 merged first ("in or before the PLAN3 PR") | `po` | 2026-11-27 (build window starts 2026-11-30) |
| T12 staging and production | D-2 (owner); the **care-app host** is not in the planning baseline | owner | 2026-12-11 |
| M6 build | MOB1 brief; `lca` on device storage (SC-2); `cra` banner wording | `po`, `lca`, `cra` | 2026-11-27 / 2026-12-11 |
| M8 build | OPS2, AIO1, HAND2 briefs; O-07 brief (SC-3) | `po` | 2026-12-04 |
| M5 build | WEB1 brief; domain and demo destination | `po`, owner | 2026-11-20 / 2026-12-11 |

### Dependency changes this week
- The design set (#834) is now the baseline. M2 gains UX2-33 (error, not-found and no-access pages).
- The owner's priority puts the website (M5) last. Its build runs only in slots M2-M8 do not need.
- The D-2 planning baseline is GitHub, Supabase, **Vercel for the website**, 99.9 %, PITR, CH/EU data and a separate website. The website host is settled for planning. The care-app host is not (see concerns).
- ADR-142 was accepted, so `website/` is the website directory. The duplicate draft on #837 was reconciled.

### Milestone risks
| Milestone | Risk | Level | Why |
|---|---|---|---|
| M2 2026-11-27 | review throughput | **Medium** | 15 Engineering PRs open, none merged since 2026-10-31. M2 needs the UX2 queue merged by about 2026-11-10 and then about 7 more PRs reviewed. **Not escalated yet:** the needed-by date (2026-11-10) has not passed. |
| M4 2026-12-18 | PLAN3 start | Medium | needs #814 merged by 2026-11-27; `cra` gate on assignment |
| M6 2027-01-29 | inputs | Low-Medium | MOB1 (2026-11-27) and the `lca`/`cra` answers (2026-12-11); iOS installed-app behaviour UNKNOWN until MOB1 |
| M8 2027-02-19 | inputs | Low | four briefs not written |
| M9 2027-03-12 | owner and clinical decisions | Medium | D-2 app host, G-1, D-12, DPIA; Engineering's technical path is about 2027-01-15 to 2027-01-29 (`DELIVERY_ESTIMATE.md`) |

### Date risks
- **None past due.** The first date to watch is the UX2 queue merged by Tue 2026-11-10. If it is not, M2 2026-11-27 is escalated that day.
- **Still OPEN for the owner (#833 §9 question 1):** whether M9 needs M4 and M8, or only M2, the M6 core and T12. Until answered, Engineering plans to the program, in which M9 depends on M4 and M8.

### Architecture concerns
1. **Care-app host not named (OPEN, owner).** Vercel is named for the website only. The care app carries health data in transit, and Vercel has no Swiss region (nearest is `fra1`); its logs and metadata are global per the vendor (#838 §6). Staging is decided on Render Frankfurt. Engineering needs one host decision for staging and production, or the owner's confirmation that "Vercel" covers the app too.
2. **99.9 % is measured, not contractual,** below the Supabase and Vercel Enterprise plans. Two serial services multiply: 99.9 % × 99.99 % ≈ 99.89 % (#838 §1).
3. **PITR's worst-case data loss is about 2 minutes.** Engineering reads "PITR required" as accepting RPO ≤ 2 minutes with tested restores; the owner confirms (#838 §12 gap 3).
4. **Parallel Engineering sessions.** Two sessions today drafted ADR-142 with different scopes. The duplicate was dropped on #837. **Rule going forward:** before a new ADR or migration number, check every open PR's `DECISIONS.md` and `supabase/migrations`, not only `recovery/main`.

## Change log
- 2026-11-03 eng: file created on the owner's request; first entry 2026-W45.
- 2026-11-06 eng: 2026-W45 Friday entry (scheduled weekly run).
- 2026-11-13 eng: 2026-W46 Friday entry (scheduled weekly run); M2 escalated.
- 2026-12-04 eng: 2026-W49 Friday entry (scheduled weekly run).
