---
id: HEIM-VIEWS-F3
title: Dienstplanung — Folgepunkte aus den Gates von HEIM-VIEWS-F2
author: po
status: approved
updated: 2026-12-03
---

# HEIM-VIEWS-F3 — Folgepunkte aus den Gates von HEIM-VIEWS-F2

**Status:** approved by `po`, scheduled PO run 2026-12-03 12:39 Europe/Zurich, after the acceptance of HEIM-VIEWS-F2 on `0012e984` (`ABNAHMEAKTE.md` §2). Block HEIM-DP. Gate «Simulation, synthetische Daten». Eigentümer: `po` (WAS, WANN, Merge), `eng` (WIE). **Reihenfolge:** STG-DB-57014 (#2158, im Bau) zuerst; HEIM-VIEWS-F3 wird gebaut, sobald #2158 gemergt ist (ein aktives Engineering-Paket, FE-138 (6)). `eng` bestätigt den Vertrag vorher per Kommentar.

**Herkunft (fester Restkatalog, nichts dazu erfunden):** `cra` CGR-322, CGR-323 (gate [7370161136](https://github.com/Ivica1984/navora-mvp/pull/2141#issuecomment-7370161136)); `uxa` UXR-389 (gate [7370148865](https://github.com/Ivica1984/navora-mvp/pull/2141#issuecomment-7370148865)); `aia` AUT-309 (review 132, journal `2026-12-03-0820-aia.md`). Alle vier sind S3/medium, fail-closed heute: keine Warnung geht verloren, sie wird nur missverständlich oder doppelt gezeigt.

## Problem

HEIM-VIEWS-F2 ist abgenommen. Die Gates haben vier Stellen benannt, an denen die Ansicht heute ein falsches Signal geben oder Arbeit kosten kann: (1) «✓ Regel von Hand bestätigt» kann als bestandene Prüfung gelesen werden, weil ✓ auf A1 «alle besetzt» bedeutet (CGR-322); (2) ein A1-Tagesfeld ausserhalb von heute + 13 zeigt ✓, obwohl an dem Tag eine Verletzung offen ist (CGR-323; in Station, Woche, Tag und P1 sichtbar); (3) bei 390 px wird ein Stationsname länger als «Rhein 2» abgeschnitten, und unter 1024 px ist die Auswahl der einzige sichtbare Stationsname (UXR-389); (4) ein Dienst, dessen einzige offene Regel «Stunden nicht prüfbar» ist, zählt in «Zu erledigen» doppelt (AUT-309).

## Users and journey step

Heimleitung, Planung, Stationsleitung (Planning), am Handy (390 px) und am Desktop (1440 px). Mitarbeitende unverändert.

## Outcome

Ein Zeichen bedeutet überall dasselbe: ✓ heisst nur «in Ordnung», eine bestätigte Verletzung bleibt als Verletzung lesbar, und (n) zählt jede offene Sache genau einmal.

## Acceptance criteria

1. **CGR-322:** eine von Hand bestätigte Regelverletzung wird in Woche, Tag, geöffnetem Dienst und «Zu erledigen» **ohne ✓** und mit Worten gezeigt, die die Verletzung behalten (Vorschlag `cra`: «Regelverletzung von Hand bestätigt»; endgültiger Wortlaut `uxa` am Gate). Unit- und e2e-Textprüfung. Negativ: ein Dienst ohne Warnung bekommt kein Zeichen.
2. **CGR-323, PO-Entscheid «offenes Zeichen»:** ein A1-Tagesfeld zeigt für einen Tag mit offener (nicht bestätigter) Verletzung das offene Regelzeichen statt ✓, auch wenn der Tag ausserhalb von heute + 13 liegt. Die Liste «Zu erledigen» behält ihr Fenster (F2 Kriterium 3, unverändert). Unit: Tag 20 mit offener Verletzung → Tagesfeld offen, nicht ✓, nicht in der Liste; Negativ: Tag ohne Verletzung und voll besetzt → ✓.
3. **UXR-389:** bei 390 px ist die Beschriftung «Station» unter 640 px visuell verborgen (bleibt Label für Screenreader); e2e bei 390 px mit einem synthetischen Stationsnamen von 24 Zeichen: `scrollWidth <= clientWidth` auf `heim-station-select`. Nichts Bedienbares entfällt; höchstens drei Steuerzeilen (F2 Kriterium 5) bleiben.
4. **AUT-309:** solange die Stundenzeile auf A1 steht, erscheint ein Dienst, dessen einzige offene Regel `hours_unknown` ist, nicht zusätzlich als eigener Regelpunkt; (n) zählt ihn einmal. Hat der Dienst daneben eine andere offene Regel, bleibt er als Regelpunkt. Unit: beide Fälle und der Negativfall (Stundenzeile fehlt → der Regelpunkt bleibt). `cra` bestätigt am Gate, dass keine Warnung verloren geht.
5. **Tests:** Unit für jede geänderte Ableitung, e2e bei 390 und 1440, `ui-screenshots`; keine bestehende Aussage abgeschwächt; `staging-smoke` Pfad 22 bleibt grün.

## Rules and their input class

Keine neue Regel, keine neue Schwelle. Alle Kriterien ändern nur die Darstellung bestehender Ergebnisse von `ruleWarning` und gespeicherter Dienstfakten (*visit/schedule fact*). Wortlaute sind Anzeigeentscheidungen (`uxa`), die Frage «keine Warnung verloren» entscheidet `cra`.

## AI leverage

1. Remove: Missverständnis «✓ = geprüft» und doppeltes Abarbeiten derselben Stundenzeile entfallen. 2. Rules: feste Ableitungen aus `institution_plan`. 3. Monitor: «Zu erledigen» und A1-Tagesfelder bleiben die laufende Überwachung. 4. AI prepares: keine — bewusst, Zeichen und Zahl müssen deterministisch und prüfbar sein. 5.–7. Mensch prüft, entscheidet und bestätigt wie heute. Gate D-35: synthetische Daten. Die KI darf hier nichts entscheiden und nichts ausblenden. AI label: feste Regeln und Texte; kein Modell; kein Testersatz.

## Integration (FE-136)

1. Ansichten: Übersicht (A1: Tagesfelder, «Zu erledigen»), Station · Tag/Woche, geöffneter Dienst; Monat, P1, Druck unverändert.
2. Gelesen: `institution_plan` (HEIM-ACL-gefiltert); geschrieben: nichts Neues.
3. Folgeabläufe: unverändert.
4. Benachrichtigung/Audit: keine neue (ehrliche Grenze).
5. Schutz: bestehende RLS/HEIM-ACL und Datenbank-Nachprüfungen; keine Migration, keine neue Datenbankfunktion.
6. Staging: `staging-smoke` Pfad 22 bleibt grün; der neue Wortlaut wird dort mitgeprüft, wo der Pfad ein Regelzeichen liest.

## Out of scope

Neue Regeln oder Schwellen; ein anderes Fenster für «Zu erledigen»; UXR-384 («Mein Plan» für Mitarbeitende); HEIM-VIEWS-F-lca1/-F-lca3; STG-DB-57014; Migrationen; Push-Benachrichtigungen; die PO-Hypothese «Verletzung im eigenen Monat der Person» (Challenge 08:39, braucht `cra`, `uxa`, `lca` vor einem Brief).

## Gates

`cra` (Kriterien 1, 2, 4: keine Warnung verloren, bestätigt ≠ in Ordnung), `uxa` (Kriterien 1–3: Wortlaut, 390/1440). `lca` nicht nötig (keine neuen Daten, kein Druck geändert). `aia` nicht nötig (keine KI); AUT-309 schliesst mit Kriterium 4 und der `cra`-Bestätigung.

## Vision check (FE-070 (7))

Sicherheit: ein ✓ heisst nie mehr «Verletzung»; offene Verletzungen auch jenseits von zwei Wochen sichtbar. Kontinuität: weniger übersehene Dienste. Weniger Administration: jede offene Sache einmal gezählt. Teamautonomie: Stationsleitung erkennt ihre Station auch am Handy. Keine neuen Daten, keine KI, kein Geldfluss.

## Open questions for engineering

Ob das A1-Tagesfeld (Kriterium 2) die Regelwarnungen ausserhalb von heute + 13 schon aus dem geladenen `institution_plan` kennt; wenn nicht ohne neuen Lesezug, meldet `eng` das vor dem Bau, und der PO entscheidet zwischen «offenes Zeichen» und einer Notiz, die das Fenster nennt (die andere `cra`-Abhilfe).

## PO amendment 2026-12-03 15:39 (scheduled PO run; decision on `eng` scope proposal [#2141 7381052625](https://github.com/Ivica1984/navora-mvp/pull/2141#issuecomment-7381052625); before the build)

STG-DB-57014 (#2158) is merged (`4e50b85c`), so the F3 build may start (FE-138 (6)). Two follow-ups of the STG-DB-57014 gates are taken in, because they touch the same derivations or the same gate and would otherwise open a second window:

6. **CGR-324 (a) — fail closed on unreadable `rules`:** an assigned person whose `rules` value from `institution_plan` is not an array (`null`, missing, a string) is treated as unreadable, never as «no rule»: `withKnownRules` counts it as `unknown_open`, so the sign is open and the text is the existing F2 R-1 text «Regel in dieser App-Version unbekannt» (or the `uxa` wording at the gate). Every `a.rules ?? []` default in `ruleWarning`, `unconfirmedRules` and `ruleMark` uses the same path. Unit: `rules: null`, `rules` missing, `rules: "x"` → open sign and one counted item each; negative: `rules: []` → no sign. No new sign, no new rule, no migration. `cra` confirms at the gate that «unreadable = open» loses no warning.
7. **UXR-390 — one word for «load again»:** `PLAN_RELOAD_LABEL` becomes «Erneut laden», like `SIGNALS_RETRY_LABEL`, `OPEN_REPORTS_RETRY_LABEL` and `VISIT_ALERTS_RELOAD_LABEL`; one unit test asserts the four labels are equal; the STG-DB-57014 e2e reads «Erneut laden». Presentation only.

Gates unchanged: `cra` (criteria 1, 2, 4, 6), `uxa` (criteria 1–3, 6 wording, 7). Out of F3, named follow-ups without a slot: **UXR-391** (second sentence in the plan-unavailable alert after a failed retry, and what is not visible; needs a `cra` sentence first) and **CGR-324 (b)** (pgTAP 206 equality case as station lead; test only, STG-DB-57014 follow-up). Fixed residual list = criteria 1–7; no further merge condition (FE-089 (3)).

## PO amendment 2026-12-03 16:39 (scheduled PO run; scope decision on `eng` [#2167](https://github.com/Ivica1984/navora-mvp/pull/2167) 15:29 UTC, UXR-389; before the gate)

`eng` measured that the remedy of criterion 3 leaves a 24-character station name cut at 390 px (about 18 characters fit) and that `scrollWidth <= clientWidth` is true on a native `<select>` before and after the fix, so the test cannot fail. A test that cannot fail is no evidence. Criterion 3 is restated by its outcome (scope `po`; the look stays `uxa`'s decision in the gate):

3. **UXR-389 (restated):** at 390 px the chosen station name of 24 characters is fully visible in `heim-station-select`: inner width (`clientWidth` minus padding) ≥ measured text width of the chosen name in its computed font plus 24 px for the arrow; shown red before the change. At most three control rows (counted by distinct `top` values); nothing operable dropped; the label stays available to screen readers; from 640 px nothing changes. `eng` builds the layout of proposal (A) (station choice alone on row 1 below 640 px; «‹ Übersicht» before Tag/Woche/Monat; «Heute» next to the period nav). If `uxa` rejects (A) in the gate, the fallback is (B): the brief's remedy plus the known limit «names over about 18 characters are cut at 390 px», with an 18-character e2e name; then the restated test is not required.

Reason: a cut station name is the only visible station name below 1024 px; two stations with the same prefix could be confused (continuity, value order 2). Fixed residual list unchanged in number (criteria 1–7).

## PO status 2026-12-03 20:39 (scheduled PO run; signal (b): `uxa-gate` and `cra-gate` `clear` on `4da41ae2`)

**Merged, not yet accepted.** #2167 merged on head `4da41ae2` → `af143315` ([record](https://github.com/Ivica1984/navora-mvp/pull/2167#issuecomment-7390077632)). Gate «Simulation, synthetische Daten». Gate lines: `uxa` [7388574790](https://github.com/Ivica1984/navora-mvp/pull/2167#issuecomment-7388574790) (wording «Regelverletzung von Hand bestätigt», layout (A)); `cra` [7388609328](https://github.com/Ivica1984/navora-mvp/pull/2167#issuecomment-7388609328) (criteria 1, 2, 4, 6; no warning lost). CGR-322, CGR-323, CGR-324 (a), AUT-309, AUT-310, UXR-389 and UXR-390 are met on the merged head per the gate reports and close with the acceptance.

Open for the acceptance (no new condition, §5, FE-150 (7)(b)(d)): `ci` green on the merge commit; `staging-smoke` path 22 green in one run on `af143315` or a later commit with the same app code and migration (the cause of any red run named); `ci-repeat` 10/10 (`db`, `e2e`) on an integrated commit that contains `af143315`, together with STG-DB-57014 and HEIM-ACL.

Named follow-ups after the window, no slot, not conditions (FE-089 (3), §4a (4)): UXR-391, UXR-392 (a gap day hides an open breach in the A1 field), UXR-393 (panel and box use different state words), AUT-312 (screen-reader text of ✓ lacks «keine Regel offen»), CGR-324 (b).

AI label: fixed view logic and texts; no model; no test substitute; synthetic data only; D-35 rule A unchanged. PO did not run tests locally.

## PO status 2026-12-03 21:39 (scheduled PO run; signal (d): post-merge of #2167, `eng` staging report [7391596688](https://github.com/Ivica1984/navora-mvp/pull/2167#issuecomment-7391596688))

**Merged, not yet accepted** (unchanged). Evidence since 20:39, read by `po` (PO did not run tests locally):

| Criterion (§5, FE-150 (7)(b)(d)) | Result | Evidence |
|---|---|---|
| `ci` green on the merge commit | met | `ci` 47187729819 on `af143315` `success` (20:39 run); `ci` 47188413739 on `7c0ab3ea` `success` |
| `ci-repeat` 10/10 on an integrated commit containing `af143315` (with STG-DB-57014 `4e50b85c` and HEIM-ACL 0202/0203) | met | [47193194178](https://github.com/Ivica1984/navora-mvp/actions/runs/47193194178) on `7c0ab3ea` (`git merge-base --is-ancestor af143315 7c0ab3ea` true), attempt 1, 22/22 jobs `success`. Raw logs of all 20 repeat jobs read: `db` ×10 «Files=202, Tests=8586», «Result: PASS»; `e2e` ×10 «298 passed», no failed, flaky or skipped count line. Window verdict: «Inside the e2e acceptance window: start 2026-12-03 21:11, end 2026-12-03 21:34» |
| Render and database | reported | Render `navora-staging` serves `7c0ab3ea` (contains `af143315`); Supabase `navora-staging` on 20261021000204; no migration in F3 (per `eng`; `po` touches no Supabase or Render project) |
| `staging-smoke` path 22 green on `af143315` or later (FE-150 (7)(d)) | open | 47187730028 (`af143315`): path 3 red, 15 paths not run; 47188413681 (`7c0ab3ea`) and 47193168767 (`932448f8`): sign-in timeout, 18 not run. Cause named by `eng`: statement timeouts and pooler disconnects on `navora-staging` (resource pressure, deferred by FE-150 (2)); no code change in the affected flows. Manual run 47198231467 on `932448f8` (same app code and migration, started by `eng`): red at the demo-account sign-in, 18 paths did not run, path 22 not run (read by `po` ca. 21:50) |
| HEIM-ACL paths 19–21 | open | «Vorbedingung fehlt»: the founder's three repository secrets are not set (FE-150 (7)(c)) |

The acceptance of HEIM-VIEWS-F3, STG-DB-57014 and HEIM-ACL is recorded together at the HEIM-DP hand-over by `eng` (FE-150 (4)), once path 22 has one green run and paths 19–21 have run. No new condition.

AI label: fixed view logic and texts; no model; no test substitute; synthetic data only; D-35 rule A unchanged.


## PO status 2026-12-04 15:39 (scheduled PO run; signal (d): HEIM-DP hand-over)

**`accepted`** for the simulation on the named integrated commit **`1d484f62`** (contains `af143315`); gate «Simulation, synthetic data» (`ABNAHMEAKTE.md` §2). The two open rows of 2026-12-03 21:39 are now met:

| Criterion (§5, FE-150 (7)(b)(d)) | Result | Evidence |
|---|---|---|
| `staging-smoke` path 22 green on `af143315` or later | met | selected run 47214613001 on `2361bb52` (read 2026-12-03 23:39); again in push run 47293789482 on `51b14c5f` |
| HEIM-ACL paths 19–21 | met | `staging-smoke` on `51b14c5f` (app code and migrations identical to `1d484f62`; `git diff` outside `docs/` only `ROADMAP.md`; database 20261021000205): push run [47293789482](https://github.com/Ivica1984/navora-mvp/actions/runs/47293789482) job 144912017274 «19 passed», `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`, paths 1–9, 11–18, 22 green, Render `51b14c5f` before and after; selected run [47351416921](https://github.com/Ivica1984/navora-mvp/actions/runs/47351416921) job 145104676020 «4 passed», paths 19, 20, 21 green, `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`, Render `51b14c5f` before and after (raw logs read by `po` this run; FE-150 (7)(d)) |
| `ci-repeat` 10/10 | met | `ci-repeat` [47279289900](https://github.com/Ivica1984/navora-mvp/actions/runs/47279289900) on `1d484f62` (contains the merge), attempt 1, 22/22, window 07:10–07:33 Zurich; `db` ×10 «Files=205, Tests=8644», «Result: PASS»; `e2e` ×10 «298 passed», no failed/flaky/skipped (raw logs read by `po` at 08:39); earlier [47193194178](https://github.com/Ivica1984/navora-mvp/actions/runs/47193194178) on `7c0ab3ea`, 22/22 (read 2026-12-03 21:39) |

CGR-322, CGR-323, CGR-324 (a), AUT-309, AUT-310, UXR-389, UXR-390 close with this acceptance. Named follow-ups, no slot: UXR-391, UXR-392, UXR-393, AUT-312, CGR-324 (b).

AI label: fixed access rules / fixed view logic and texts; no model; no test substitute; synthetic data only; D-35 rule A unchanged. PO did not run tests locally.
