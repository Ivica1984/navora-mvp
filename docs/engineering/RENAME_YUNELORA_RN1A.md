# Rename NAVORA → Yunelora — founder answers and slice RN-1a (`eng`)

Live session with the founder, 2026-12-09 ca. 10:50 Europe/Zurich (session_011vs8746tJ8kfv87UPApwa4). The founder answered the five questions of [`RENAME_YUNELORA_INVENTORY.md`](RENAME_YUNELORA_INVENTORY.md) §7 (PR #2365). This file records the answers, what slice RN-1a changes, the names kept on purpose, and the proposals the founder asked to see before anything else changes. `po` places RN-1a in the package order and alone merges (issue #2364). Labels: IMPLEMENTED (on branch `feature/rn-1a-yunelora-sidebar-export`, not merged), PLANNED, OPEN, UNKNOWN.

## 1. Founder answers (wording in German, as given)

1. **Test-Anmeldeadressen:** «Die bestehenden …@navora.test-Adressen bleiben vorerst erhalten. Sie sind technische Testkennungen. Bitte keine Testkonten oder Passwörter nur wegen der Umbenennung neu anlegen. Dokumentiert diese bewusst beibehaltenen Namen.»
2. **Arbeitszeit-Export:** «Bitte den sichtbaren Dateinamen auf yunelora-arbeitszeit-<Monat>.csv ändern. Inhalt, Spalten, Format und Zugriffsrechte bleiben unverändert. Betroffene Tests entsprechend aktualisieren und den Download prüfen.»
3. **Agenten-Anweisungen und geplante Aufgaben:** «Die aktuellen Produktbezeichnungen sollen ebenfalls Yunelora verwenden. Bitte zuerst die betroffenen Stellen und die konkreten Ersatztexte vorlegen. Wenn nur ich die Einstellungen ändern kann, gebt mir eine einfache Anleitung. Nur die Produktbezeichnung ändern: keine Sicherheitsregeln, Zuständigkeiten, Zeitpläne oder Arbeitsreihenfolgen verändern. Historische Zitate und notwendige technische Kennungen beibehalten.»
4. **Supabase-E-Mail-Vorlagen:** one read-only look allowed if an authorised access already exists; report only; change nothing, send nothing, show no secret or personal content; without access stop and give the founder a guide.
5. **Seitenleiste:** «Ja, bitte «Yunelora» als normalen Text im bestehenden Stil verwenden. Noch keine neue Wortmarke oder neues Logo entwickeln. Die Darstellung auf Computer und Handy prüfen.»

Closing line: «Alle bestehenden Sicherheits- und Qualitätsprüfungen bleiben unverändert.»

## 2. RN-1a: what changes (IMPLEMENTED on the branch)

| Where | Before | After | Test |
|---|---|---|---|
| Sidebar (desktop, ≥ 768 px), `src/components/layout/AppShell.tsx` | text «NAVORA», landmark `aria-label="NAVORA"` | text «Yunelora», `aria-label="Yunelora"`; same classes, same element (`<p>`, not a heading) | `tests/e2e/ux2-shell.spec.ts`: sidebar shows «Yunelora», landmark named «Yunelora», «NAVORA» no longer there, still no heading, no horizontal scroll at 1440 px |
| Working-time export file name, `src/features/work/commands.ts` via `exportFilename` in `rules.ts` | `navora-arbeitszeit-<Monat>.csv` | `yunelora-arbeitszeit-<Monat>.csv` | unit `tests/unit/work-rules.test.ts` «exportFilename (RN-1a)»; e2e `tests/e2e/work.spec.ts` checks the downloaded file name and the content as before |

Unchanged on purpose (founder answer 2): the file content, including its first line `# NAVORA Arbeitszeit <Monat> (…)`, the columns, the format, the database function `export_working_month`, its audit and grants. A unit test pins the header and the column line, so the content cannot change by accident. Whether the header line should later read «Yunelora» is a content change and needs its own founder answer (OPEN).

Phone (390 px): the sidebar is hidden below 768 px (`md:flex`), as before; the phone shows the tab bar, which carries no product name. Nothing changes on the phone; `tests/e2e/ux1.spec.ts` keeps asserting that no sidebar landmark is shown at phone width.

No migration, no RLS, grant, function or audit change; no new account, password or secret.

## 3. Kept on purpose (founder answer 1 and the inventory §4)

| Name | Where | Why it stays |
|---|---|---|
| `…@navora.test` sign-in addresses (all demo, station, CI and smoke accounts) | `supabase/seed.sql`, e2e and staging-smoke tests, GitHub secrets of the smoke | founder 2026-12-09: technical test identifiers; no account or password is re-created for the rename |
| `navora-staging` (Render service and Supabase project), `navora-prod` (planned), repository `navora-mvp` | hosting and repository | technical names; the smoke refuses any other host |
| `NAVORA_MIGRATION`, `NAVORA_CI_FAKE_CALLS`, `navora.*` database settings and lock keys, cron job `navora-sig1-signals`, push tag `navora-signal` | build, CI, database internals | never shown; a change needs its own technical package |
| CSV header line `# NAVORA Arbeitszeit …` | export content | founder answer 2: content unchanged |
| Founder decisions, journals, acceptance records, gate lines, historical migrations, archived prompt records (`docs/agents/ENG_PROMPT_FE-096.md`, `ENG_PROMPT_FE-099.md`, `BLOCK_RULE_PROMPTS_2026-11-12.md`, `SOURCE_RULE_PROMPTS_2026-11-13.md`) | history | never rewritten |
| Every other visible «NAVORA» in the app (sign-in, browser title, `/heim`, `/team`, `/field`, invoices, push texts, …) | `src`, `public` | not part of RN-1a; stays for RN-1 as `po` places it (inventory §2) |

## 4. Agent instructions and scheduled tasks — places and replacement texts (PROPOSED, nothing changed)

### 4.1 Scheduled tasks (only the founder can change them; agents never edit scheduled tasks)

Read on 2026-12-09 (read-only listing). Nine recurring tasks:

| Task name today | Proposed name | Enabled |
|---|---|---|
| NAVORA Engineering agent | Yunelora Engineering agent | yes |
| NAVORA Product Owner agent | Yunelora Product Owner agent | yes |
| NAVORA AI & Automation Architect | Yunelora AI & Automation Architect | yes |
| NAVORA Chief Strategy Architect | Yunelora Chief Strategy Architect | yes |
| NAVORA weekly engineering status | Yunelora weekly engineering status | yes |
| NAVORA Clinical & Regulatory Architect | Yunelora Clinical & Regulatory Architect | no (paused, FE-089) |
| NAVORA UX/UI Design Architect | Yunelora UX/UI Design Architect | no (paused, FE-089) |
| NAVORA Legal & Compliance Agent | Yunelora Legal & Compliance Agent | no (paused, FE-089) |
| NAVORA hourly product review | (old, disabled since 2026-10-22; leave or delete, your choice) | no |

Renaming a task changes nothing in its schedule, model, ID or permissions. The PO prompt names three tasks by name **and** ID; the IDs stay valid.

**Replacement texts inside the prompts** (each phrase as it stands → replacement). Apply only these; leave every other sentence as it is.

| Phrase in the prompts today | Replace with | Prompts |
|---|---|---|
| `You are the NAVORA <role>` / `You are the permanent NAVORA <role>` | `You are the Yunelora <role>` / `You are the permanent Yunelora <role>` | all |
| `for NAVORA, a Swiss platform …` | `for Yunelora, a Swiss platform …` | uxa, lca, csa |
| `the NAVORA platform` | `the Yunelora platform` | cra |
| `NAVORA software is not a management tool` | `Yunelora software is not a management tool` | aia, csa |
| `NAVORA earns only …`, `NAVORA NEVER takes …`, `NAVORA only invoices its own fee` | `Yunelora earns only …`, `Yunelora NEVER takes …`, `Yunelora only invoices its own fee` | eng, po, aia, csa, uxa, lca, cra |
| `no money flows through NAVORA` (running text) | `no money flows through Yunelora` | all except the quoted title below |
| `NAVORA subscription`, `NAVORA B2B`, `NAVORA platform subscription`, `NAVORA B2B software revenue` | `Yunelora subscription`, `Yunelora B2B`, … | all |
| `NAVORA operator, finance, support and coach/mediator views`; `NAVORA Betreiber- & Financial Dashboard`; `NAVORA Neutral Coach/Mediator View`; `under a common NAVORA umbrella`; `NAVORA BUSINESS MODEL`; `design and govern NAVORA as …`; `NAVORA's official working book` | same with `Yunelora` | eng, po |
| `You build the whole NAVORA SaaS platform`; `NAVORA's decisive technical success factor`; `how NAVORA can take over administrative work`; `distinguish NAVORA from …` | same with `Yunelora` | eng |
| `«Das kannst du jetzt in NAVORA als …»` (report template to the founder) | `«Das kannst du jetzt in Yunelora als …»` | eng |
| `turn NAVORA from a rules-focused interface …`; `compare one NAVORA workflow`; `what NAVORA should adopt` | same with `Yunelora` | uxa |
| **`one product name NAVORA`** (uxa review rule) | **`one product name Yunelora`** | uxa — important: without it, `uxa` would report the new name as an inconsistency |
| `how NAVORA can eliminate …`; `where NAVORA must exceed it`; `drift NAVORA back …`; `given the owner's goal that NAVORA is not a medical device` | same with `Yunelora` | aia, csa, lca |

**Keep exactly as they are** (historical quotes and technical identifiers): `FE-078 «Kein Geldfluss über NAVORA»` (quoted decision title); `Ivica1984/navora-mvp`; `navora-staging`; `navora-prod`; `jwmfxrmougneeceldhsa`; `…@navora.test`; the task IDs `trig_…`; every rule, role, schedule, order, gate and hard rule.

**Simple guide for the founder (scheduled tasks):**
1. Open Claude (web or desktop) and go to your scheduled tasks.
2. Open one task, for example «NAVORA Engineering agent», and choose edit.
3. Change the name as in the table above.
4. In the prompt, use your browser's search (Ctrl+F / Cmd+F) for «NAVORA» and change only the phrases in the replacement table; skip the «keep» list.
5. Save. Leave schedule, model, connectors and the on/off switch unchanged; paused tasks stay paused.
6. Repeat for the other tasks. Optional: a short note to `po` on issue #2364 that it is done, so the role files can follow.

### 4.2 Instruction files in the repository (owners change them; PROPOSED)

| File (owner) | Today | Proposed |
|---|---|---|
| `CLAUDE.md` (founder / `po`) | line 1 `# NAVORA`; line 3 `Du arbeitest am NAVORA-Projekt.` | `# Yunelora (bis 2026-12-09: NAVORA)`; `Du arbeitest am Yunelora-Projekt (früher NAVORA).` |
| `docs/agents/README.md` (`po`) | title `NAVORA agent collaboration layer`; running text lines 32, 33, 59, 69, 70, 83; role table lines 130–136 `NAVORA … agent` | title and running text with `Yunelora`; role table with the new task names once you renamed them |
| `docs/agents/COORDINATION.md` (`po`) | task names lines 44–48, 79–82 | the new task names, IDs unchanged, after the rename |

## 5. Supabase Auth e-mail templates (founder answer 4) — not read

**UNKNOWN.** This session has no authorised read path to the Auth e-mail templates of `navora-staging`: they are part of the project's Auth configuration (dashboard / Management API), not of the database, and none of this session's tools reads that configuration. As ordered, `eng` stopped here: nothing read, nothing changed, no e-mail sent. The repository holds no template (`supabase/templates` does not exist; `supabase/config.toml` has no `[auth.email.template]` section).

**Guide for the founder (read only):**
1. Sign in at supabase.com and open the project **navora-staging** (not any other project).
2. In the left menu choose **Authentication**, then **Emails** (in some versions «Email Templates» under Authentication → Templates).
3. Open each tab one after another: *Confirm signup*, *Invite user*, *Magic link*, *Change email address*, *Reset password*, *Reauthentication*. In each, look at **Subject** and **Message body** and search for «NAVORA» or «Navora».
4. Also open **Authentication → Emails → SMTP Settings** (or Project Settings → Authentication → SMTP): if a custom SMTP is set, check **Sender name**.
5. Change nothing and do not press «Save» or «Send test e-mail». Note for each tab only: name found yes/no, in subject or body.
6. Text change needed where found: replace «NAVORA»/«Navora» by «Yunelora», nothing else. If you send `eng` your yes/no list, `eng` writes the exact replacement lines per template for a later, separately approved change.

Note: Supabase's default templates do not contain «NAVORA»; a hit is only possible where someone edited them earlier. Today the app sends no invitation e-mail (FE-067, accounts by hand).

## 6. AI label

No AI function; text, file name and documentation only; synthetic data; D-35 rule A unchanged.
