# Rename NAVORA → Yunelora — RN-3 final search and residual list (`eng`)

Order: founder FE-155 / FE-159 («RN-3: Schlusssuche mit begründeter Restliste»), placed by `po` in *Active now* (2026-12-09 21:39: RN-3 also takes the `uxa` wording «Bitte an Yunelora melden.» and the `lca` note RN-1b-F-lca1). Inventory and categories: [`RENAME_YUNELORA_INVENTORY.md`](RENAME_YUNELORA_INVENTORY.md) (A visible, B current documents, C technical identifiers, D historical records). Search run on branch `feature/rn-3` (base `recovery/main` `64b22a0d`, 2026-12-10). Each statement is labelled IMPLEMENTED (fact read), PLANNED, OPEN or UNKNOWN.

## 1. What RN-3 changes in the app (IMPLEMENTED on this branch)

| Place | Before | After | Test |
|---|---|---|---|
| `src/features/orders/rules.ts` `orderListNotices`, both cap lines on the client's order list (`/orders`, ordering party) | «… Bitte Yunelora melden.» | «… Bitte an Yunelora melden.» (`uxa` wording, UX_REVIEW on #2389 point (2)) | `tests/unit/order-cap-notice.test.ts` new case «RN-3 …», red on the base (1 failed, 6 passed), green after the change |
| `src/features/work/rules.ts`, comment at `NOTICE_VERSION` | — | records that `work1-notice-v3` stands for the NAVORA and the Yunelora rendering of the same content, changed by RN-1b (#2389, merged `b61d95b8`), no re-acknowledgement (`lca` RN-1b-F-lca1). Comment only, nothing shown, version unchanged. | none needed (comment) |

Not changed (OPEN, `po`): UXR-425 (who receives «Bitte an Yunelora melden» and how). RN-3 invents no channel.

## 2. Search method (IMPLEMENTED)

`git grep -I -i navora` over the whole repository without `package-lock.json`, then per area `git grep -w -E 'NAVORA|Navora'` (product word) and `git grep -w navora` (lower-case identifier). For `src` and `public/sw.js` the guard `tests/unit/rn-1b-visible-name.test.ts` reads every string literal, template part and JSX text with the TypeScript parser; it is green on this branch with the single allowed line (§3 A).

**Result:** 7,703 hits in 1,697 files (inventory 2026-12-09: about 7,470 in 1,643; the growth is new journals, briefs and tests written since). **Visible product name in the app: 0 hits outside the one kept export header line.** Every other hit falls into a category below.

| Area | Files | Hits | Category |
|---|---:|---:|---|
| `docs/agents` (journals, briefs, decisions, reports) | 1,161 | 4,840 | D |
| `docs/product` (Blueprint 190, founder decisions, acceptance record, others) | 41 | 825 | B (Blueprint, staging overview) / D (rest) |
| `supabase/tests` (pgTAP) | 127 | 413 | C (`@navora.test` 301, setting and lock keys) and test text |
| `docs/engineering` | 52 | 412 | D (ADRs, records) and this rename series |
| `tests/e2e` | 100 | 341 | C (`@navora.test` sign-in names, `navora-staging`) and test text |
| `supabase/migrations` | 72 | 254 | D (never rewritten, TESTS 6) |
| `scripts` | 30 | 113 | C (env names, hosts, `@navora.test`), D (`scripts/docs` figure generators) |
| `tests/unit` | 27 | 85 | test text and guards |
| `supabase/seed.sql` | 1 | 69 | C (62 `@navora.test` accounts), comments |
| `ROADMAP.md` and the other archived root documents | 10 | 82 | D (FE-077 archive) |
| `docs/design` | 8 | 58 | D (design records; YD packages bring the new brand) |
| `.github` | 7 | 50 | C (workflow names of hosts, secrets, `@navora.test`) |
| `supabase/schema` (function sources) | 17 | 38 | C (setting and lock keys) and SQL comments |
| `src` | 25 | 36 | §3 A (1), C, comments |
| `docs/architecture` (Handbook V2.2 18, others) | 2 | 31 | B |
| `tests/staging-smoke`, `tests/screenshots`, `tests/bench` | 4 | 31 | C (host guard `navora-staging`, `@navora.test`) |
| other single files (`docs/ops`, `docs/recovery`, `README.md`, `CLAUDE.md`, `package.json`, `next.config.ts`, `.env.example`, `supabase/config.toml`, `playwright.staging-smoke.config.ts`, `public/sw.js`) | 15 | 23 | B (`README.md`, `CLAUDE.md` name line «Yunelora (früher NAVORA)», kept on purpose), C, D |

## 3. Residual list with reasons

### A. Kept visible text (founder decision)

| Place | Text | Reason |
|---|---|---|
| `src/features/work/rules.ts:317` | `# NAVORA Arbeitszeit <Monat> (von der Pflegenden bestätigt und exportiert)` (first line of the month CSV) | Founder answer 2 (b), FE-155: content, columns and format of the export stay unchanged; only the file name changed (RN-1a). The RN-1b guard allows exactly this text and fails if it disappears silently. |

### B. Current documents still naming NAVORA (RN-2, OPEN; not changed by RN-3)

| Document | Hits | Owner | State |
|---|---:|---|---|
| Blueprint V3.2 `docs/product/ARCHITECTURE_REVIEW_AND_IMPLEMENTATION_BLUEPRINT_V3.md` (+ 8 SVG figures) | 190 | `po` | OPEN (RN-2 not placed in *Active now*) |
| Handbook V2.2 `docs/architecture/ARCHITECTURE_HANDBOOK_V2.md` | 18 | `eng` | OPEN; proposal: name line «Yunelora (bis 2026-12-09: NAVORA)», running text and ledger names «Yunelora-Abo», «Yunelora-B2B», with a version-table row; as its own docs PR when `po` places RN-2 |
| `docs/product/FOUNDER_STAGING_UEBERSICHT.md` | 6 | `po` | OPEN |
| `docs/agents/README.md` | 3 (role text and quoted owner rules) | `po` | the 14 hits of the inventory are down to 3; remaining ones are quotations (D) — `po` decides |
| `README.md`, `CLAUDE.md` | 2 + 3 | — | done: name line «Yunelora (früher NAVORA)»; the word stays on purpose as the former name |
| `scripts/docs/*.py` (Blueprint figure generators: `build-pdf.py` cover band «NAVORA», swimlane, platform map, value chain «NAVORA-Ledger A/B», «NAVORA-Abo») | 13 | `po` / `eng` with RN-2 | OPEN; they produce document figures, not app UI; changed together with the Blueprint figures so text and figures agree |

### C. Technical identifiers (kept, FE-155 (4); a change needs founder approval)

Unchanged from the inventory §4, confirmed by the search: repository `navora-mvp` and branch names; `package.json` `"name"`; `supabase/config.toml` `project_id`; hosts `navora-staging.onrender.com`, Supabase projects `navora-staging` and `navora-prod`; the smoke host guard in `tests/staging-smoke/target.ts`; the test sign-in addresses `…@navora.test` (founder answer 1; 62 seed rows, 301 pgTAP, 264 test and 38 script lines, 20 in workflows); environment names `NAVORA_MIGRATION`, `NAVORA_CI_FAKE_CALLS`; setting keys `navora.command`, `navora.plan_regen`, `navora.test_now` and advisory-lock keys `hashtext('navora.…')` inside database functions; the cron job name `navora-sig1-signals`; the push tag `navora-signal` (`public/sw.js:13`); test-only strings such as `Coach.Test@Navora.TEST` in `tests/unit/auth.test.ts` (case-folding test of a sign-in address).

### D. Historical records and non-shown text (kept, FE-155 (3))

- Founder decisions, acceptance record, journals, `JOURNAL.md`, closed briefs, gate lines, reports, prompt records, PR and issue texts, the archived root documents (`ARCHITECTURE.md`, `MASTER_CONTEXT.md`, `ROADMAP.md` …): never rewritten.
- Historical migrations (`supabase/migrations/*`, TESTS 6), including the `comment on …` catalogue texts that name NAVORA (e.g. 0035, 0097, 0155, 0159, 0209): catalogue comments are never shown in the app; a later function source may reword them when that function is changed anyway. 0092's `successor_needed` text is superseded on the data row by 0222 (RN-1b).
- **Code and SQL comments** (never shown; RN-1b left them for this list): 21 comment lines in 19 `src` files (plus the RN-1a and RN-1b notes in `work/rules.ts` that name the rename itself) (e.g. «NAVORA stores no reason for an absence», «NAVORA sets no minimum or maximum pause»), the comment line 1 of `public/sw.js`, 7 lines in `supabase/schema/functions/*.sql`, 6 in `supabase/seed.sql`, 2 in `scripts/*.mjs` (one a founder quote, STAB-1, #1587). Proposal (PROPOSED, not done): reword a comment only when its file is touched anyway; a mass comment edit would touch 40 files for no user effect and would change function sources (TESTS 6: a full `create or replace` per function) for a comment.
- **Test titles and guards:** two e2e titles «a NAVORA team nurse …» (`hd1-home-plan.spec.ts:164`, `hd3a-draft-screen.spec.ts:91`), a unit title «never a NAVORA default», pgTAP descriptions (e.g. «no NAVORA default», «NAVORA names nobody»), and the guards that must name the old word to forbid it (`ux1-strings`, `ux1-contrast`, `ux2-shell`, `rn-1b-visible-name`, pgTAP 227). Kept: titles are not shown to users, and renaming them changes the test-name history that `ci-repeat` evidence and acceptance records cite. Proposal: new tests use «Yunelora».

### E. Outside the repository (UNKNOWN to `eng`)

- Supabase Auth e-mail templates of `navora-staging` (inventory §11): no access from `eng` sessions; the founder guide stands. No e-mail is sent by the app today (FE-067).
- Scheduled task names and prompts (inventory §10): only the founder edits them. The engineering task already names «Yunelora» (prompt of this run); whether all nine are renamed is UNKNOWN to `eng`.

## 4. Acceptance evidence for FE-159 (what `po` can check)

1. `tests/unit/rn-1b-visible-name.test.ts` green on the head (no visible old name outside §3 A).
2. `tests/unit/order-cap-notice.test.ts` case «RN-3» red on the base, green on the head.
3. This list: every remaining hit is in category A (1 line), B (OPEN, owned by RN-2), C or D, each with its reason.

AI label: no AI function; text, comments and documentation only; synthetic data; D-35 rule A unchanged.
