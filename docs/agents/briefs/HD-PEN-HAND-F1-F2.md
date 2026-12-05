---
id: HD-PEN-HAND-F1-F2
title: «Stunden nicht prüfbar» – jeder Fehlercode sagt «Nichts gespeichert», kürzere Entfernen-Box, Kalenderwoche mit Jahr
author: po
status: approved   # PO 2026-11-29 01:42 (geplanter Lauf 01:39, Schritt G nach dem Merge von #1910); Bau erst nach der `eng`-Vertragsbestätigung (Antworten auf die offenen Fragen unten)
updated: 2026-11-29
---

# HD-PEN-HAND-F1-F2 — jeder Fehler ehrlich, kürzere Entfernen-Box, KW mit Jahr

Block: **HEIM-DP**. Bündelt die benannten Folgepunkte aus dem Gate-Fenster von HD-PEN-HAND-F1-F1 (#1910, Kopf `7f628c7b`, gemergt 2026-11-29 01:41 → `67438d35`, noch nicht abgenommen): **CGR-294** (a) und (b) (`cra`, `cra-gate` [7247808334](https://github.com/Ivica1984/navora-mvp/pull/1910#issuecomment-7247808334), `CLINICAL_GOVERNANCE.md` 2026-11-29 01:00), **UXR-325** (`uxa`, beide Gate-Läufe 01:05 und 01:10), **UXR-326** in beiden Lesarten (siehe «ID-Kollision» unten). Ein Engineering-PR. Simulation, synthetische Daten. Der PO hat keinen Code gelesen; Codefakten aus den genannten Befunden.

**ID-Kollision UXR-326 (OPEN, `uxa`):** die zwei `uxa`-Gate-Läufe auf `7f628c7b` vergeben UXR-326 zweimal: Lauf 01:05 (#1913, gemergt; Gate-Zeile [7247811472](https://github.com/Ivica1984/navora-mvp/pull/1910#issuecomment-7247811472)) = Problemcode ohne `PROBLEM_TEXT` ergibt `null` statt `not_saved` (gleich CGR-294 (a)); Lauf 01:10 (#1914, offen, Konflikt in `UX_REVIEW.md`; Gate-Zeile [7247812035](https://github.com/Ivica1984/navora-mvp/pull/1910#issuecomment-7247812035)) = «in KW n» ohne Jahr. Dieser Vertrag nennt sie **UXR-326 (a)** (= CGR-294 (a)) und **UXR-326 (b)** (Jahr), bis `uxa` beim Auflösen des Konflikts in #1914 eine eigene ID vergibt; die PO ändert keine `uxa`-Datei.

## Problem

1. **CGR-294 (a) / UXR-326 (a):** ein abgelehntes Ergebnis eines der drei Box-Formulare (Pensum, Monatssoll, Wochensoll), dessen Code keinen Text hat (`messageText` gibt `null`), behält `warnung`, zeigt die Box aber ohne den Satz «Nichts gespeichert. …». Die Leitung weiss dann nicht, ob ihr Wert gespeichert ist.
2. **UXR-325:** nach «Monatssoll entfernen» sagt die Seite viermal fast dasselbe («entfernt» und «warnt erneut» je zweimal: Seitenmeldung, Box-Zustand `removed`, «Es fehlt noch: …», allgemeiner Satz).
3. **UXR-326 (b):** «in KW n» nennt kein Jahr. Eine Woche in einem anderen ISO-Jahr (z. B. die Staging-Pfad-12-Woche, rund 470 Tage voraus) liest sich wie eine Woche dieses Jahres.
4. **CGR-294 (b):** verschachtelte Anführungszeichen im `not_saved`-Satz.

## Users and journey step

Heimleitung und Planende auf `/heim` (Woche, Warnbox «Stunden nicht prüfbar», drei Formulare). Betrachterrolle unverändert ohne Formularlinks.

## Outcome (Ablauf nach dem Paket)

- Jedes Nicht-Erfolgsergebnis der drei Formulare zeigt «Nichts gespeichert. …», auch für einen Code ohne eigenen Text.
- Nach «Monatssoll entfernen» sagt die Box jede Aussage einmal.
- Eine Woche ausserhalb des laufenden ISO-Jahrs heisst «in KW n/JJJJ» (Wortlaut `uxa`); im laufenden Jahr bleibt «in KW n», die laufende Woche bleibt «in dieser Woche».

## Scope

Nur Text und Zustandszuordnung in `/heim` und `home-plan/rules.ts` (`warningReturnState`, `weekRangeText`, `weekGapsText`, Textkonstanten). Keine Migration, keine RLS-, Grant- oder Funktionsänderung.

## Non-goals (ausdrücklich nicht in diesem Paket)

- Keine neue Regel, keine Schwelle, keine Änderung an `private.institution_rule_breaches` oder `institution_assign_staff`.
- UXR-323 und UXR-324 (Tagesplan-Satz und Hinweis zur Übernahme, HD-3s-F2-F1-F2) gehören nicht hierher; sie bleiben benannte Folgepunkte ohne Platz.
- Keine neue Staging-Seed-Person (Pfad 12 aus HD-PEN-HAND-F1-F1 wird nur erweitert).

## Acceptance criteria (positive und negative Tests)

- [ ] **CGR-294 (a) / UXR-326 (a):** jeder Nicht-Erfolgscode der drei Formulare ergibt `not_saved`, auch ein unbekannter Code. Unit mit einem erfundenen, unbekannten Code; Unit je bestehendem Fehlercode; die drei Erfolgscodes und `monthly_target_removed` unverändert.
- [ ] **UXR-325:** im Zustand `removed` enthält die Box die Wörter «entfernt» und «erneut» je höchstens einmal (Seitenmeldung plus Box zusammen; Wortlaut `cra`). Unit auf dem Text; bestehende e2e «Monatssoll gespeichert, dann entfernt» angepasst.
- [ ] **UXR-326 (b):** Unit über den Jahreswechsel: laufende Woche → «in dieser Woche»; andere Woche im selben ISO-Jahr → «in KW n»; Woche in einem anderen ISO-Jahr (auch KW 53 → KW 1 und ein Datum Ende Dezember, das zur KW 1 des Folgejahrs gehört) → mit Jahr. Monatsform unverändert. **Negativ:** nie «in dieser Woche» für eine andere Woche; nie ein Kalenderjahr statt des ISO-Jahrs.
- [ ] **CGR-294 (b):** `not_saved`-Satz ohne verschachtelte Anführungszeichen (Wortlaut `uxa`, Unit auf dem Text).
- [ ] **Negativ (Sicherheit, unverändert):** «Jetzt einteilen» sendet nie `confirm` (bestehender Quellwächter bleibt grün); kein Weg speichert eine Einteilung ohne Regelprüfung; Betrachterrolle ohne Formularlinks (Regression).
- [ ] **Regression:** `tests/unit/hd-pen-hand-f1-f1.test.ts`, `tests/e2e/hd-pen-hand-f1-f1.spec.ts`, `hd-pen-hand-f1.spec.ts`, `hd-pen-hand.spec.ts` grün (angepasste Erwartungen im Bereitbericht genannt); pgTAP unverändert grün.
- [ ] `ci` grün auf dem Kopf (alle sechs Prüfungen); nach dem Merge `staging`-Job, `staging-smoke` (Pfad 12 liest die KW mit Jahr), dann `ci-repeat` 10/10 (`db`, `e2e`).

## Staging-Klickpfad (FE-137 (a), FE-138 «geliefert»)

Pfad 12 (synthetische Person «Smoke Pensum (synthetisch)», aus HD-PEN-HAND-F1-F1) prüft zusätzlich: die Zählzeile der Pfad-Woche nennt das Jahr; nach «Monatssoll entfernen» erscheint jede Aussage einmal. Aufräumen an beiden Enden bleibt.

## Rules and their input class

Keine neue Regel. Darstellung der bestehenden Vollständigkeitsprüfung (*schedule fact*, synthetisch). Kein klinischer Wert. Kennzeichnung «Arbeitszeitgesetz nicht abschliessend geprüft» bleibt.

## AI leverage

Keine KI. Feste, prüfbare Regel (Text und Zustand). Messgrösse: Nicht-Erfolgsergebnisse ohne «Nichts gespeichert» → 0 (Unit); Wiederholungen in der Entfernen-Box → 0.

**KI-Ehrlichkeit:** feste Regel; kein Testersatz; kein Modell angeschlossen.

## Integration (FE-136)

Sichten: nur `/heim`. Keine neuen Datensätze, keine Benachrichtigung, Schutz unverändert.

## Gates

Ein Gate-Fenster nach `Paket prüfbereit:` auf einem stabilen Kopf mit allen CI-Jobs grün (FE-089 (2), FE-097): **`uxa`** (Wortlaut KW mit Jahr, CGR-294 (b), 390/1440 px), **`cra`** (Wortlaut UXR-325, Bestätigung `not_saved` für jeden Fehlercode). `lca` nicht für die Simulation.

## Fixed residual list (FE-089 (3))

Die Kriterien oben sind die vollständige Merge-Liste. Spätere Befunde gehen in benannte Folgepunkte; Ausnahme nur ein belegter wesentlicher Sicherheits-, Datenschutz- oder Funktionsfehler im vereinbarten Ablauf.

## Ready report (FE-105 (4), FE-095, FE-138 (4))

Genau ein `Paket prüfbereit:`-Kommentar von der Sitzung in der Writer-Zeile: Kopf-SHA, Tests je CI-Job, Migrationen (erwartet keine), bekannte Grenzen, angepasste Erwartungen bestehender Tests, Review-Fragen je Gate.

## Constraints and references

HD-PEN-HAND-F1-F1 (`briefs/HD-PEN-HAND-F1-F1.md`, #1910); CGR-294; UXR-325; UXR-326 (a)/(b); FE-089 (3), FE-099, FE-136, FE-137, FE-138.

## Open questions for engineering (Antwort in der Vertragsbestätigung)

1. Gibt es eine ISO-Jahr-Hilfe neben `isoWeek`, oder liefert `isoWeek` das ISO-Jahr schon mit?
2. Ist «jeder Nicht-Erfolgscode → `not_saved`» als Vorgabe in `warningReturnState` möglich, ohne die Liste der Erfolgscodes zu verdoppeln?
3. Welche bestehenden e2e-Erwartungen ändern sich (Pfad 12, `hd-pen-hand-f1-f1.spec.ts`)?

## Vision check (FE-070 (7), kurz)

Die Leitung weiss bei jedem Ergebnis, ob etwas gespeichert ist, und liest die Woche richtig. Weniger Text, keine Disposition, keine Hierarchie, kein Geldfluss über NAVORA, keine KI. Patientensicherheit unverändert.

## PO acceptance (2026-11-29 10:39, geplanter PO-Lauf 10:39, Signal FE-105 (1) (d))

**Entscheid:** für die Simulation teilabgenommen (Gate «Simulation, synthetische Daten») auf dem integrierten Commit **`de9266a7`** (enthält Merge-Commit `94a60530` von #1917). Der PO hat keine Tests lokal ausgeführt; Nachweise aus Rohprotokollen über die API (alle 20 `db`/`e2e`-Protokolle von `ci-repeat` 46246087802 heruntergeladen und durchsucht). Akte: `docs/product/ABNAHMEAKTE.md` §2 HD-PEN-HAND-F1-F2. **Geliefert im Sinn von FE-138:** der Ablauf lief auf Staging (Pfad 12).

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| CGR-294 (a) / UXR-326 (a): jeder Nicht-Erfolgscode ergibt `not_saved`, auch ein unbekannter | erfüllt | Unit im grünen `app`-Job (`ci` 46239147731, Ergebnis über die API gelesen); `cra-gate` 7252469912 |
| UXR-325: «entfernt» und «erneut» je höchstens einmal | erfüllt | Unit; angepasste e2e in `e2e` ×10 grün; `cra-gate` 7252469912 |
| UXR-326 (b): KW mit ISO-Jahr über den Jahreswechsel, nie Kalenderjahr | erfüllt | Unit; Staging-Pfad 12 prüft `in KW ${isoWeek}/${isoWeekYear}.` (`founder-click-paths.spec.ts:808`); `uxa-gate` 7252445031 |
| CGR-294 (b): `not_saved`-Satz ohne verschachtelte Anführungszeichen | erfüllt | Unit; `uxa-gate` 7252445031 |
| Negativ: «Jetzt einteilen» nie `confirm`, kein Speichern ohne Regelprüfung, Betrachter ohne Formularlinks | erfüllt | Quellwächter im `app`-Job; e2e ×10 «250 passed» |
| Regression inkl. pgTAP; keine Migration | erfüllt | `db` ×10 «Files=187, Tests=7741», «Result: PASS», kein «# SKIP»; eingerückte «not ok» nur in erwarteten Rot-Vorher-Fixtures; `staging` 141274693227 «Remote database is up to date» |
| `ci` grün, `staging`, `staging-smoke`, `ci-repeat` 10/10 | erfüllt | `ci` 46239147731 (`3776051e`) und 46244138530 (`de9266a7`) `success`; `staging-version` 46244138478 «serves commit de9266a7…, expects migration 20261021000193»; `ci-repeat` 46246087802 22/22, Fenster 10:10–10:25; `e2e` ×10 «250 passed», keine skipped/failed/flaky-Zeile |
| Staging-Klickpfad Pfad 12 | erfüllt | `staging-smoke` Job 141275221912: Pfad 12 ✓; erster Durchgang Pfad 7 Zeitlimit während Deploy-Wechsel, Wiederholung «5 passed», Endstand «7 passed» (Zeilen vom PO gelesen) |
| Gates `cra`, `uxa` | clear | 7252469912, 7252445031 auf `d0e09a6a` |

**Grenzen:** Pfad 7 brauchte eine Wiederholung (Deploy-Wechsel, kein App-Fehler belegt). Render-Deploy-ID UNKNOWN. Folgepunkt Wochentitel mit Jahr: HD-TXT-F1 (#1926). KI-Ehrlichkeit: feste, prüfbare Regel; kein Testersatz; kein Modell.
