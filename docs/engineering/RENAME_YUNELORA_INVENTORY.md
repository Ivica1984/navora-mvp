# Rename NAVORA → Yunelora — inventory and package proposal (`eng`, PROPOSED)

`eng` live session with the founder, 2026-12-09 (session_011vs872QLisML9QCztpbNn9). **Founder decision (read by `eng` itself, live):** the new product and platform name is «Yunelora»; the visible name «NAVORA»/«Navora» is to be replaced; no change of business model, functions or permissions; `po` places the order in the existing package sequence; historical documents are not rewritten; no blind technical replacement; no domain purchase or domain change and no claim of legally confirmed availability (domain and trademark not confirmed); no new design or logo. Full wording relayed to `po` in issue [#2364](https://github.com/Ivica1984/navora-mvp/issues/2364).

This file is **step 1 of the order (inventory)** only: analysis, no code, no migration, no UI change. Read on `recovery/main` `44b877e6`. Staging facts come from one read-only aggregate query on `navora-staging` (counts only). Each statement is labelled IMPLEMENTED (fact read), PLANNED, OPEN or UNKNOWN.

## 1. Size (IMPLEMENTED, `git grep -i navora`, without `package-lock.json`)

About 7,470 hits in 1,643 files. Per area: `docs/agents` 1,104 files (journals, briefs, decisions: historical working records), `supabase` 216 (almost all historical migrations), `tests` 126, `docs/engineering` 49, `docs/product` 41, `src` 40, `scripts` 30, `.github` 7, the rest single files. **Only a small part is visible to users:** 45 lines in 19 files of `src` and `public`, plus one data row in the database (§2).

## 2. Category A — visible product name (to change; IMPLEMENTED list)

| Where | What the user sees | Files |
|---|---|---|
| Browser title and description | «NAVORA», «NAVORA – Plattform für selbstorganisierte Pflegeteams (Staging, synthetische Daten)» | `src/app/layout.tsx` |
| Sidebar wordmark (text, not a graphic) | «NAVORA» (`aria-label` and visible text) | `src/components/layout/AppShell.tsx` |
| Sign-in | «Bei NAVORA anmelden», «…mit deinem NAVORA-Zugang an…» | `src/app/(auth)/login/page.tsx` |
| Admin | «…der NAVORA-Administration vorbehalten.», «…die NAVORA-Betriebsverantwortung…» | `src/app/(protected)/admin/admin-client.tsx` |
| Home planning `/heim` (Heim-DP) | six sentences «…prüft NAVORA…», «NAVORA gibt keinen Personalschlüssel vor…» etc. | `heim/page.tsx`, `src/features/home-plan/rules.ts` (4) |
| Team and carer views `/team`, `/field` | cover section, contract end («…keinen Zugang mehr zu NAVORA…»), invoices («…keine Zahlung über NAVORA», «NAVORA zieht kein Geld ein», price label), offers, orders («Bitte NAVORA melden»), reach rule | `field/cover-section.tsx`, `features/contract-end`, `features/invoices` (3), `features/orders` (3), `features/reach` |
| Intake `/intake` | two sentences | `intake/intake-client.tsx` |
| Analytics | one sentence | `analytics/step-spans.tsx` |
| Signals and push | push text «NAVORA: Ein Sicherheitssignal wartet auf dich.», notification title «NAVORA», two signal hints | `public/sw.js`, `features/push/rules.ts`, `features/signals` (2) |
| Working-time page and export | eight sentences on `/field` working time; CSV header «# NAVORA Arbeitszeit …»; **file name** `navora-arbeitszeit-<Monat>.csv` | `features/work/rules.ts`, `features/work/commands.ts` |
| **Database data row** | operations exception «Bezugspflege ohne Zugang», next step «…NAVORA wählt niemanden…» (`exception_rules.next_step`, type `successor_needed`); on staging 1 row (read 2026-12-09) | inserted by migration 0092 (historical, not rewritten) |

Not found (IMPLEMENTED): no e-mail or notification template in the repository (`supabase/templates` does not exist); no web manifest; no logo graphic: `src/app/favicon.ico` is the default Next.js triangle without lettering; the print view `/heim/druck` has no hit of its own (whether it shows the sidebar wordmark: UNKNOWN, checked in RN-1). No organisation or team on staging carries «NAVORA» in its name (0 and 0).

**UNKNOWN:** the Supabase Auth e-mail templates of `navora-staging` (sign-in, recovery) live in the Supabase dashboard, not in the repository. `eng` has not read them. Today no invitation e-mail is sent (FE-067, accounts by hand).

## 3. Category B — current documentation (to change in a docs package)

Blueprint V3.2 (190 hits; owner `po`), Handbook V2.2 (18; owner `eng`), `docs/product/FOUNDER_STAGING_UEBERSICHT.md` (6; `po`), `README.md` (2), `docs/agents/README.md` (14; governance, `po`). Proposal: name line «Yunelora (bis 2026-12-09: NAVORA)» at the top, running text in the new name, quotations and decision references unchanged. The SVG diagrams and wireframes of the Blueprint (8 files with the word) are part of this package; they are document figures, not the product UI.

## 4. Category C — technical identifiers (keep; founder approval needed for any change, order §4)

| Identifier | Why it stays | Risk of a change |
|---|---|---|
| Repository `navora-mvp`, branch names, `package.json` `"name"`, `supabase/config.toml` `project_id` | infrastructure names; Render builds from the repo URL | broken deploy hook and links |
| Hosts `navora-staging.onrender.com`, Supabase project `navora-staging`; `navora-prod` (planned) | hosting names; the staging smoke refuses any other host by design (`tests/staging-smoke/target.ts`) | smoke red, Render subdomain change |
| Test sign-in addresses `*.test@navora.test` (61 seed rows, all staging and smoke accounts) | they are the accounts' login names; the smoke secrets belong to them | every demo and station account and every smoke secret would have to be re-created |
| Environment variables `NAVORA_MIGRATION`, `NAVORA_CI_FAKE_CALLS` | build and CI wiring | `staging-version` red |
| Database settings `navora.command`, `navora.plan_regen`, `navora.test_now` …, advisory-lock keys `hashtext('navora.…')`, cron job `navora-sig1-signals` | internal keys inside functions and audit; never shown | concurrency and audit behaviour; needs full function re-creation |
| Push tag `navora-signal` | technical grouping key of notifications | duplicate notifications during a switch |
| Historical migrations (`supabase/migrations/*`) | never rewritten (TESTS 6) | — |

## 5. Category D — historical records (keep, order §3)

`docs/product/FOUNDER_DECISIONS.md`, `docs/product/ABNAHMEAKTE.md`, every journal in `docs/agents/journal/` and `JOURNAL.md`, closed briefs, gate lines, test evidence, PR and issue texts, the archived root handover documents. A note in the new FE entry and in the Blueprint version table records the rename date.

## 6. Proposed packages (input for `po`; one at a time, FE-099 (3))

- **RN-1 «Yunelora in the app» (code, small):** every line of §2 in `src`/`public` (45 lines, 19 files) plus the CSV file name and header; one idempotent data migration for the `successor_needed` text (`update … set next_step = … where exception_type = 'successor_needed' and next_step = <old text>`; no function change, no grant change; a pgTAP test reads the new text); tests that assert the old visible text are changed to the new text with the same assertion (never weakened; up to 26 non-comment lines in `tests` name the word, most of them test titles; the exact list is part of RN-1); one `staging-smoke` check that the sign-in page reads «Bei Yunelora anmelden». Views checked at 1440 px and 390 px and on `/heim/druck` via `ui-screenshots`. Gates: `uxa` (texts, nothing else changes), `cra` not needed (no rule or care text changes meaning), `lca` advisory only if the founder wants the brand statement checked. Estimate (ESTIMATE): 2–3 hourly runs including CI.
- **RN-2 «Yunelora in the current documents» (docs only):** §3, with the name line; Blueprint and governance files by their owners (`po`), Handbook by `eng`.
- **RN-3 «final search»:** one listing of every remaining hit with its reason (category C or D), added to this file after RN-1 and RN-2; it is the acceptance evidence of order §7.

## 7. Questions for the founder (OPEN; `eng` changes none of them)

1. **Test sign-in addresses** `…@navora.test`: keep (recommended; they are technical login names, nobody outside the test sees them, a change means new accounts and secrets), or rename later together with new secrets?
2. **CSV file name** `navora-arbeitszeit-<Monat>.csv`: change to `yunelora-arbeitszeit-<Monat>.csv` in RN-1 (recommended, it is visible), or keep?
3. **Agent prompts and `CLAUDE.md`** («Du arbeitest am NAVORA-Projekt», role prompts of the scheduled tasks): only the founder can change the scheduled prompts; agents keep working under the old word. Change now, later, or not at all?
4. **Supabase Auth e-mail templates** in the dashboard (§2 UNKNOWN): check them yourself, or allow `eng` one read-only look?
5. **Brand line in the app:** the sidebar shows the name as plain text in the existing style. Is plain text «Yunelora» enough until a designed wordmark exists (recommended), or do you want a wordmark proposal first?

## 8. Contradiction (reported, not resolved)

The project memory records the founder decision of 2026-11-03 «NAVORA remains the project and working product name; no rebranding activities approved» and an approved brand-validation phase. Today's founder decision replaces it for the visible name; the trademark and domain check stays open (order §4). Recording the new decision is `po`'s (`FOUNDER_DECISIONS.md`).

AI label: no AI function; text and configuration only; synthetic data; D-35 rule A unchanged.
