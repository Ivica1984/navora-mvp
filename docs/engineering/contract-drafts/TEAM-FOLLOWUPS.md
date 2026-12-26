# TEAM-FOLLOWUPS: the remaining follow-ups of Block TEAM in one branch (contract and build record)

**Owner:** `eng` · **Order:** founder, live to `eng`, 2026-12-26 ca. 18:20 Europe/Zurich, recorded on [#3011](https://github.com/Ivica1984/navora-mvp/issues/3011) (not heard by `po` itself) · **Branch:** `feature/team-followups` · **Block:** TEAM (FE-153, FE-171, founder order #3011)

The founder wrote: «Jetzt alles 15 kleine pakette in einem programmieren, auch wenn die stündliche status updates folgen erst alle 15 klein pakette fertig coddiereb und dann im po übergeben, dass ist ein founder entscheid».

How `eng` reads the order (PROPOSED, `po` may correct it on #3011):
- One branch, one PR. The PR goes to `po` only when every package is coded.
- The contract is drafted and built at the same time. `po` reviews this file together with the code when the PR is handed over.
- Gates, `ci-repeat` 10/10, R6, D-27, D-35 rule A, synthetic data only and the PO merge rules stay unchanged.
- Hourly runs do not end, narrow or split this order (same as FE-171).

All statements are labelled. IMPLEMENTED means the code is in the branch and the named test runs. The CI result of that test is reported on the PR, not here.

## Packages

| # | Package (source) | What changes for whom | Tests (red first on `6251f1ae` where marked) | Gate question |
|---|---|---|---|---|
| 1 | **SIGNAL-AGAIN-STYLE** (UXR-509) | The «Sicherheitssignale wieder aktuell.» line inside the S-1 safety area is neutral (stone border, secondary text), never the green success style. Every role that sees S-1 on `/field`, `/team`, `/operations`. | `team-followups-signal.test.ts` (red: emerald class) | `uxa`, `cra`: is the neutral style right? UXR-510 (read twice by a screen reader) is still UNKNOWN: no real screen reader was run, and the role stays. |
| 2 | **UXR-498** | A second failed «Erneut laden» in the same minute is announced again, both on the S-1 banner and on the `/team` run line (the line is re-mounted by a key per failure). | same file (red: same node) | `uxa` |
| 3 | **SAVED-SAID-F1** (UXR-501, UXR-502) | On the `/team` plan form, the «gespeichert» region keeps its DOM node whether the form is open or closed, so a screen reader announces the saved sentence. After an ok save the sentence takes the focus once. After a refusal the focus does not move. | `team-followups-saved-said-f1.test.ts` (red: re-mounted, focus on `<body>`) | `uxa` |
| 4 | **UXR-494, UXR-495** | The `/login` line says «Deine Anmeldung ist beendet. Melde dich wieder an, um weiterzuarbeiten.» It gives no reason it does not know and does not say «Sitzung». The `/login` box says that a closed tab or a reload deletes held text. The protected error page names each held `/field` field with its visit time next to «Erneut laden», never the text itself. With held text, the tap reloads only the route, so the text is not lost. | `team-followups-signed-out-words.test.ts` | `uxa` (words), `cra` confirms |
| 5 | **UXR-496** | With `buttonFirst`, «Erneut laden» in a «nicht geladen» box has the box's lines as its accessible description (`aria-describedby`). | `team-followups-kept-alert.test.ts` | `uxa` |
| 6 | **CGR-408** | Test only. A kept non-access alert row with `notLoaded` renders «nicht geladen» in tone `none`, without the earlier value, note or meta line. The e2e line 223 now asserts «nicht geladen» directly instead of «not nicht erfasst». | `team-followups-kept-alert.test.ts`, `field-degrade-1-f1.spec.ts:224` | `cra` |
| 7 | **FOLLOWUP-FORM-RESET** | The decision form of a visit ended as not completed (`/field`, `/team`, `/operations`) keeps the chosen decision and her note after a refusal or the «note required» check (`onSubmit` instead of a function `action`). | `team-followups-followup-form.test.ts` (red: both cases) | `uxa`, `cra` |
| 8 | **REOPEN-FORM-KEEP** | The «Begründung» of «Wiedereröffnen» on `/team` stays after a refusal. | `team-followups-form-keep.test.ts` (red) | `uxa` |
| 9 | **INTAKE-LINK-RESET** | Fixes a safety fault on `/intake` in «Prüfen und in Fall überführen». After a refused submit, the select showed «Nein, neue Klient:in» while its state kept the earlier case, so the next submit would link a case she no longer saw chosen. Now the select always shows the case that will be linked. | `team-followups-form-keep.test.ts` (red: select `''`, state = earlier case) | `uxa`, `cra` |
| 10 | **KEPT-ROW-GONE** (UXR-497, CGR-407) | On `/field` «Entscheid offen»: when a later good read no longer holds the row she was typing in (someone else settled it), a line names the field and the visit. The line says «Das hat inzwischen jemand anders erfasst. Deine Eingabe wurde nicht gespeichert.» and stays until «Verstanden». Her own save never counts as «someone else»: the form reports «sending». | `team-followups-kept-row-gone.test.ts` (pure rule and hook) | `uxa` (words), `cra`: CGR-407's remedy says to show her unsent text once; UXR-497 says never her text. This build follows UXR-497. Which one applies? |
| 11 | **LOOK-BACK-UNSEEN-F1** (UXR-503, UXR-504) | UXR-504: in the opened «Seit deinem letzten Einsatz» list, the entries the line had counted carry the text mark «Vorher nicht zu sehen». Nothing is re-ordered or filtered. UXR-503: the e2e records where «Einsatz abschliessen» stood before the line arrived, names in an annotation the control now at that place, and fails if it is another button. | `team-followups-look-back-mark.test.ts` (red: no mark); `look-back-unseen.spec.ts` | `uxa` (words, mark); UXR-503 shows on CI whether space must be reserved |
| 12 | **CASE-CLOSED-WORDS** (UXR-499, UXR-500) | UXR-499: the refused move on `/team` uses one form of address («ihr») and names the page and control that cancel («Mein Tag», «Mehr» → «Einsatz absagen»). UXR-500: the `/field` card of an open visit of a closed case names the next step only where the card offers «Einsatz absagen». A take visit (BK-7) and a started visit get no step. | `team-followups-case-closed-words.test.ts`; `pause-move-f2-words.test.ts` updated to the new sentence | `cra`: does a next step belong on the line, also after a death? `uxa` words. AUT-417 (overdue row) is **not** built: it needs a change to the signal read and was not placed. |
| 13 | **Lifecycle-events index** | Migration `20261021000248`: index `(case_id, kind, created_at desc)` on `case_lifecycle_events`. Before it, no index started with `case_id`. | pgTAP 256: catalogue, plan uses the index without a sort | `aia` |
| 14 | **TEAM-OVERLAP-INDEX** (AUT-419) | Same migration: `care_visits (team_id, visit_date)` and `(case_id, visit_date)`, so the window reads of `team_client_overlaps` and `client_overlap_visits` are bounded by the window, not by the visit history. Output unchanged. | pgTAP 256: plans on a synthetic history of 2000 visits show the date as an index condition; output of `team_client_overlaps` unchanged | `aia`; assertion 5 tightened (Index or Recheck Cond, no date filter) after `eng` finding 2 |
| 15 | **EMPTY-404** | Fail closed: a 404 that the Supabase library would read as success (empty body, or a JSON list) reaches the page as an error with code `EMPTY_404`, for database functions and table reads. The page then says «nicht geladen», never an empty day. A real API 404 with its own code (PGRST202) is unchanged. | `team-followups-empty-404.test.ts` (real client and library, local HTTP server; red: error null) | `aia`, `cra` |
| 16 | **ASK-JSON-LIMIT** (C4) | Every JSON question of a page (`askJson`) gives up after 30 s (one signal interval) and answers null. The callers' own shorter rules stay. | `team-followups-ask-json-limit.test.ts` (red: no limit); `aut-458-ask-json-without-abort-any.test.ts` (red 5/6 on `a44cbc23`) | `aia` (bound), `cra` named it for a look before real persons. **AUT-458 (residual list, `po` 21:39):** no `AbortSignal.any` (missing before Safari/iOS 17.4, Firefox 124, Chrome 116, where every signal read would answer null): one local `AbortController`, aborted by the limit or the caller, listeners removed in `finally` (taken from probe #3016, `cc981f5e`). **AUT-459:** the UXR-498 unit case is pinned to the start of a minute (it failed when a run started near hh:mm:25). Browser baseline for team devices: OPEN, follow-up DEVICE-BASELINE (`po`). |
| 17 | **AUT-427 (a)** | Staging-smoke instrument. One verdict per red click-path test of the first run (stall, not stall, unknown), joined with the 57014 lines of the window. Log only: it never decides the job, and the acceptance rule is unchanged. The CI has no 57014 source today, so every verdict is «unknown» and says why (OPEN: log access, founder). | `team-followups-smoke-stall.test.ts` | `aia` |

UXR-494/495 and UXR-496/498 each count as one package in the founder's 15. Lines 13 and 14 ship in one migration.

## Non-goals and limits

- **Waiting for their owners, not built:** AUT-425 (team view), ADR-285 gap 2 / CGR-409, TEAM-READINESS-EDIT, CGR-406, UXR-506.
- **AUT-417** (the overdue row names the closing): not built, see line 12.
- **UXR-510:** a manual screen-reader check is still needed (UNKNOWN).
- **Remaining forms with the same fault, not changed (OPEN, proposal FORM-KEEP-INVENTORY for `po`):** the same class of fault as lines 7 to 9, reset after a refusal, can be in the other client forms with a function `action`. On `/team` these are «Hausärztin/Hausarzt informiert», «Bezugspflege», «Leistung beenden», «Leistung hinzufügen», «Kollegin vorschlagen» and «Stundenpreis». Also `/operations` «Sperre aufheben», `/intake` «Angaben ergänzen», and the `/heim` server forms. They were not tested, so the fault there is UNKNOWN. Proposal: one guard test (an AST or regex inventory) that lists every form with a function `action` and allows only reviewed ones.
- **No staging path:** no new `staging-smoke` path. None of these packages adds a new user flow; they change behaviour inside existing paths. The staging check after the merge is the next morning click-path window.
- **AI label:** no model. Fixed rules and UI behaviour on synthetic data. AUT-427 (a) is a test instrument.

## Migration and staging effect

`20261021000248_team_followups_indexes.sql` only creates three indexes with `if not exists`. No table, function, policy or grant changes, and no data is written. The way back is `drop index if exists` for the three names. It reaches `navora-staging` only through the CI `staging` job after the merge (ADR-190).

## Tests run locally (this session, 2026-12-26, on the branch head before push)

- `npm ci`: ran and passed.
- `npm run lint`: 0 errors (1 warning, pre-existing in `work-client.tsx`).
- `npm run typecheck`: passed.
- `npm test`: 320 files, 4028 tests passed. The new files were also shown red on the base where the table says «red».
- `npm run build`: passed.
- `node scripts/agents-check.mjs`: ok.
- `npm run test:db` and `npm run e2e`: could not run here (no Docker daemon in this session, so no local Supabase). pgTAP 256 and the changed e2e cases run only in CI.
