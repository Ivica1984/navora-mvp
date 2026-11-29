---
id: HD-PEN-HAND-F1-F1
title: «Stunden nicht prüfbar» – Woche benannt, offene Einteilung bleibt auch nach einem Fehler, Rückweg sagt, dass erneut gewarnt werden kann
author: po
status: approved   # PO 2026-11-28 22:35 (Founder-Auftrag FE-138 (2)); Vertrag von `eng` bestätigt 22:53 (#1885); #1893 gemergt 23:00 → Bau freigegeben; Ergänzung vor dem Bau 23:45
updated: 2026-11-28
---

# HD-PEN-HAND-F1-F1 — Woche benannt, offene Einteilung bleibt, ehrlicher Rückweg

Block: **HEIM-DP**. Bündelt die benannten Folgepunkte aus dem Gate-Fenster von HD-PEN-HAND-F1 (#1885, Kopf `37d43908`; für die Simulation abgenommen 2026-11-28 22:35 auf `c4359f54`): **CGR-293** (a) und (b) (`cra`, `CLINICAL_GOVERNANCE.md` 2026-11-28 18:43), **AUT-251** (`aia`, `AUTOMATION_REVIEW.md` 2026-11-28 20:18; gleicher Fall wie CGR-293 (b)), **UXR-321** und **UXR-322** (`uxa`, `UX_REVIEW.md` 2026-11-28 20:05). Ein Engineering-PR. Simulation, synthetische Daten. Der PO hat keinen Code gelesen; Codefakten aus den genannten Befunden (Datei und Zeile dort).

**Reihenfolge und Bauregel (FE-138 (2), Blockregel README Regel 12):** aktiv ist HD-3s-F2-F1-F2 (#1893). Dieses Paket ist **vertragsbereit**. `eng` bestätigt den Vertrag mit einem Kommentar (Ziel und offene Fragen unten) und darf danach eine **rote Reproduktions-Probe** anlegen (Branch `probe/hd-pen-hand-f1-f1-red`, nicht zum Merge, FE-099 Arbeitsmodus). **Feature-Code beginnt erst, wenn #1893 gemergt ist.** Nach FE-138 (3) wartet ein fertiges, grünes Paket nicht auf die formelle Abnahme von HD-3s-F2-F1-F2: die beiden Pakete berühren verschiedene Dateien und Regeln (Handeinteilung `/heim` gegen Tagesplan-Vorschlag `/team`), es gibt keine technische oder fachliche Abhängigkeit.

## Problem

HD-PEN-HAND-F1 (abgenommen) sagt Bereich, Ursache und Folge von «Stunden nicht prüfbar». Drei Stellen sind noch ungenau (IMPLEMENTED laut den Befunden):
1. **Woche nicht benannt (CGR-293 (a)):** die Monatsform nennt ihren Monat, die Wochenform sagt «in dieser Woche», auch wenn die gezeigte Woche nicht die laufende ist. In einer vergangenen oder künftigen Woche liest man das als aktuelle Kalenderwoche.
2. **Offene Einteilung geht nach einem Fehler still verloren (CGR-293 (b), AUT-251):** nach einem Link aus der Warnbox bleibt die offene Handeinteilung (`warnung`) nur bei den drei Erfolgscodes erhalten. Scheitert das Speichern (Validierungsfehler) oder wählt die Leitung «Monatssoll entfernen» (`monthly_target_removed`), fällt die offene Einteilung ohne Satz weg, obwohl die Box «Nach dem Speichern bleibt dieser Dienst hier offen» versprochen hat. Die Leitung sucht danach Dienst und Person erneut: dieselbe Einteilung zweimal.
3. **Rückweg sagt nicht, dass erneut gewarnt werden kann (UXR-321):** fehlen zwei Werte (z. B. Wochensoll und Pensum) oder gilt eine andere Regel, zeigt «Jetzt einteilen» dieselbe Box wieder, ohne dass vorher stand, dass das möglich ist. Liest sich wie eine Schleife.
4. **Zwei handlungsleitende Sätze in 12 px (UXR-322):** «Nach dem Speichern bleibt dieser Dienst hier offen …» und «Der Link öffnet den ersten von n Diensten.» stehen in `text-xs`; die Typo-Skala erlaubt 12 px nur für Metadaten.

Alle vier Fälle sind **fail safe**: nichts wird ohne Regelprüfung gespeichert oder bestätigt. Es geht um Wege und Klarheit für die Heimleitung, nicht um eine Sicherheitslücke.

## Users and journey step

Heimleitung und Planung auf `/heim` (Woche, Monat, Warnbox, Formulare Pensum, Monatssoll, Wochensoll), Schritt «Planning». Betrachter sehen die Zählzeile unverändert.

## Outcome (Ablauf nach dem Paket)

1. Die Leitung öffnet `/heim`, Ansicht «Woche», eine **andere als die laufende** Woche → die Zählzeile sagt «… ohne Stundenprüfung in KW <n>» (oder Datumsbereich; Wortlaut `uxa`), nie «in dieser Woche» für eine fremde Woche.
2. Sie teilt eine Person ohne Pensum ein → Warnbox «Noch nicht eingeteilt.» → Link «Pensum eintragen».
3. Sie speichert einen **ungültigen** Wert (Validierungsfehler) → die Fehlermeldung steht im Formular, **die offene Einteilung bleibt erhalten** und die Seite sagt das in einem Satz; nach dem Korrigieren führt «Jetzt einteilen» zurück, ohne Dienst und Person neu zu suchen.
4. Wählt sie «Monatssoll entfernen» → ein Satz sagt, dass der Dienst weiter offen ist und die Prüfung beim Einteilen wieder warnen wird; die offene Einteilung bleibt erhalten (Zweig «behalten» von CGR-293 (b), wie AUT-251 vorschlägt; «nur Verlust melden» allein ist nicht genug, weil dann die Doppelerfassung bleibt).
5. Nach dem erfolgreichen Speichern sagt die Rückweg-Box zusätzlich: «Fehlt noch ein Wert oder gilt eine andere Regel, zeigt NAVORA die Warnung erneut.» (Vorschlag UXR-321; Wortlaut `cra`.)
6. Die zwei handlungsleitenden Sätze stehen in 14 px (`text-sm`).

«Jetzt einteilen» trägt weiterhin nie eine Bestätigung (`confirm`) mit; die Datenbank prüft jede Regel neu (unverändert aus HD-PEN-HAND-F1).

## Scope

- Darstellung und Navigation auf `/heim`: Zählzeile Woche, Erhalt von `warnung` bei Fehler- und Entfernen-Ergebnissen der drei Formulare, ein Satz je Fall, ein Satz in der Rückweg-Box, Schriftgrad zweier Sätze.
- Unit- und e2e-Tests unten. Keine Migration erwartet.

## Non-goals (ausdrücklich nicht in diesem Paket)

- Heimweite Zählung über alle Wochen (neuer Lesepfad, eigener Folgepunkt aus HD-PEN-HAND-F1).
- Vollständigkeits-Arbeitsliste HEIM-ONB; Sammelbestätigung (AUT-243); Sperre statt Warnung (vor realen Daten `lca`/Owner, CR-263).
- Neue Regel, neuer Schwellenwert, neue Arbeitszeitlogik; HD-3a-F3-F1 (Wochenmaximum); UXR-290.
- Jede Änderung am Tagesplan-Vorschlag, an Übernahmen oder an `private.plan3_*` (das ist HD-3s-F2-F1-F2, #1893).
- UXR-323, UXR-324 (Vorprüfung #1893, andere Fläche).

## Acceptance criteria (positive und negative Tests)

- [ ] **CGR-293 (a), Woche benannt:** die Wochenform nennt die Woche (KW-Nummer oder Datumsbereich, Wortlaut `uxa`). Unit: laufende Woche, vergangene Woche, künftige Woche, Wochenwechsel über den Jahreswechsel (KW 1 / KW 52 oder 53); Monatsform unverändert. **Negativ:** für eine nicht laufende Woche erscheint nie «in dieser Woche».
- [ ] **CGR-293 (b) / AUT-251, offene Einteilung bleibt:** `warnung` (Person, Dienst, Regelcode) bleibt nach einem Fehlerergebnis jedes der drei Formulare (Pensum, Monatssoll, Wochensoll) und nach `monthly_target_removed` erhalten, mit einem Satz je Fall (Fehler: «Die Einteilung ist noch offen. Nach dem Korrigieren: Jetzt einteilen.» o. ä.; Entfernen: Dienst offen, Prüfung warnt wieder). Unit je Code (drei Erfolgscodes unverändert, Fehlercodes, `monthly_target_removed`). e2e bei 390 px: ungültiger Wert → Fehlermeldung → Korrektur → «Jetzt einteilen» → Box oder «Eingeteilt.» ohne neue Auswahl von Dienst und Person.
- [ ] **Negativ (Sicherheit, unverändert):** kein Weg dieses Pakets speichert eine Einteilung ohne Regelprüfung; `confirm` wird nie aus dem Link oder dem Rückweg übernommen (Unit auf dem Linkziel; e2e: nach «Monatssoll entfernen» und «Jetzt einteilen» erscheint die Warnung erneut, nichts ist gespeichert, bis «Trotzdem einteilen» mit Audit gewählt wird). Betrachterrolle sieht keine Formularlinks (Regression).
- [ ] **UXR-321, ehrlicher Rückweg:** die Rückweg-Box sagt, dass die Warnung erneut kommen kann; Unit auf dem Text; e2e mit **zwei** fehlenden Werten (Wochensoll und Pensum): nach dem Nachtragen eines Werts zeigt «Jetzt einteilen» die Box wieder mit der verbleibenden Lücke.
- [ ] **UXR-322:** `heim-rule-next-return` und `heim-hours-unknown-note` tragen kein `text-xs` (Komponenten- oder e2e-Assertion); kein seitliches Scrollen bei 390 px.
- [ ] **Regression:** Regelquelle `private.institution_rule_breaches` unverändert; Handweg (Warnung, nichts gespeichert, Bestätigung mit Audit), «übernehmen»; pgTAP 157, 188 grün; bestehende e2e `hd-pen-hand-f1.spec.ts` und `hd-pen-hand.spec.ts` grün. Falls doch eine Migration nötig ist: im Bereitbericht begründen, Funktion ganz aus der kanonischen Datei (FE-100).
- [ ] `ci` grün auf dem Kopf (alle sechs Prüfungen); nach dem Merge `staging`-Job, `staging-smoke`, dann `ci-repeat` 10/10 (`db`, `e2e`).

## Staging-Klickpfad (FE-137 (a), FE-138 «geliefert erst nach Ausführung auf Staging»)

**Ziel:** dieser Ablauf wird nach dem Merge **auf Staging tatsächlich ausgeführt**, nicht nur in CI. Bisher fehlt dafür eine synthetische Person ohne Pensum im Staging-Seed (bekannte Grenze STG-PH-1, gleiche Ursache bei HD-PEN-HAND und HD-PEN-HAND-F1).

- **Pfad (Rolle Heimleitung, synthetische Daten):** Anmelden auf `navora-staging` → `/heim` → «Woche», nächste Woche → Zählzeile nennt KW → eine Person ohne Pensum einteilen → «Noch nicht eingeteilt.» → «Pensum eintragen» → ungültigen Wert speichern → Fehlermeldung, Satz «Einteilung noch offen» → gültigen Wert speichern → «Wert gespeichert …», Satz «Warnung kann erneut kommen» → «Jetzt einteilen» → «Eingeteilt.».
- **Vertragsfrage an `eng` (Bestätigung vor dem Bau):** (A, bevorzugt) ein neuer `staging-smoke`-Pfad 12 mit einer synthetischen Person ohne Pensum im Staging-Seed, der nach jedem Lauf keinen Rest hinterlässt (Einteilung wieder entfernen oder eigene Testwoche); damit wäre STG-PH-1 für die Familie HD-PEN-HAND geschlossen. (B) Wenn (A) nicht sicher machbar ist (z. B. Seed-Änderung auf `navora-staging` nur über Migration oder Seed-Job): einmaliger Handklick durch `eng` auf Staging nach dem Merge mit Bericht (Schritte, Ergebnis, App-Commit, Datenbankstand), und STG-PH-1 bleibt mit dem benannten Folgepunkt **STG-PH-1-SEED** offen. Die Wahl steht in `eng`s Vertragsbestätigung, nicht erst im Bereitbericht.
- Bestehende Pfade 1–9 und 11 bleiben grün.

## Rules and their input class

Keine neue Regel. Nur Darstellung und Navigation der bestehenden Vollständigkeitsprüfung (*schedule fact*, synthetisch). Kein klinischer Wert, keine Schwelle. Kennzeichnung «Arbeitszeitgesetz nicht abschliessend geprüft» bleibt.

## AI leverage

1. Entfernen: die zweite Suche nach Dienst und Person nach einem Fehler; das Rätsel «gilt das für diese Woche?». 2. Regel: unverändert fest. 3. Überwachen: Zählzeile nennt ihren genauen Bereich. 4. KI: **keine** (reiner Text und Navigation). 5.–7. Die Leitung entscheidet und trägt nach. Messgrösse (Team-Ebene, synthetischer Seed): Einteilungen, die nach einem Link aus der Warnbox neu begonnen werden müssen → 0 (e2e-Fall); Schritte von der Warnung bis «Eingeteilt.» ≤ 3 auch mit einem Fehlversuch.

**KI-Ehrlichkeit:** feste, prüfbare Regel; kein Testersatz; kein Modell angeschlossen.

## Integration (FE-136)

1. Sichten: `/heim` Woche, Monat, Warnbox, Formulare; `/team`, `/field` unverändert. 2. Datensätze: keine neuen. 3. Nachgelagert: unverändert. 4. Benachrichtigung: keine. 5. Schutz: unverändert (`assert_access_open`, Sperren und Audit wie HD-PEN-HAND). 6. Staging-Pfad: siehe oben (A oder B, vorab festgelegt).

## Gates

Ein Gate-Fenster nach `Paket prüfbereit:` auf einem stabilen Kopf mit allen CI-Jobs grün (FE-089 (2), FE-097): **`uxa`** (alle vier Punkte, 390/1440 px, Wortlaut Woche), **`cra`** (Wortlaut der Sätze zu Fehler, Entfernen und «Warnung kann erneut kommen»; Bestätigung, dass kein Weg eine Bestätigung mitträgt). `lca` nicht für die Simulation.

## Fixed residual list (FE-089 (3))

Die Kriterien oben sind die vollständige Merge-Liste. Spätere Befunde gehen in benannte Folgepunkte; Ausnahme nur ein belegter wesentlicher Sicherheits-, Datenschutz- oder Funktionsfehler im vereinbarten Ablauf.

## Ready report (FE-105 (4), FE-095, FE-138 (4))

Genau **ein** `Paket prüfbereit:`-Kommentar, von der Sitzung in der Writer-Zeile des PR-Texts (FE-099 Punkt 1 «ein Schreiber je Paket-Branch»; gilt nach FE-138 (4) auch für Bereit- und Staging-Berichte). Inhalt: Kopf-SHA, Tests je CI-Job, Migrationen (erwartet keine), bekannte Grenzen, Staging-Wahl A/B, Review-Fragen je Gate.

## Constraints and references

HD-PEN-HAND-F1 (`briefs/HD-PEN-HAND-F1.md`, `ABNAHMEAKTE.md` §2); CGR-293; AUT-251; UXR-321; UXR-322; FE-089 (3), FE-099, FE-136, FE-137, FE-138.

## Open questions for engineering (Antwort in der Vertragsbestätigung)

1. Staging: (A) Pfad 12 mit Seed-Person ohne Pensum oder (B) Handklick plus STG-PH-1-SEED? Wie wird ein Rest auf `navora-staging` vermieden?
2. Reicht der bestehende Zustand (`warnung` im URL-Zustand), um ihn bei Fehlercodes zu behalten, ohne neue Abfrage?
3. KW-Nummer nach ISO 8601 oder Datumsbereich: welche Hilfsfunktion besteht schon (Wortlaut entscheidet `uxa`)?

## Vision check (FE-070 (7), kurz)

Keine doppelte Erfassung, keine falsche Lesart der Woche, keine Überraschung beim Rückweg. Die Leitung behebt die Ursache selbst; keine Disposition, keine Hierarchie, kein Geldfluss über NAVORA, keine KI. Patientensicherheit unverändert: nichts wird ohne Regelprüfung gespeichert.

## PO amendment 2026-11-28 23:45 (vor dem Bau; Antwort auf die `eng`-Vertragsbestätigung)

`eng` bestätigt den Vertrag in [#1885](https://github.com/Ivica1984/navora-mvp/pull/1885) (Kommentar vom 2026-11-28 22:53 CET, Sitzung `session_011vs874sB4awmwTfArG1xci`): machbar, keine Migration, rote Probe #1907 (`c4011f82`, nicht zum Merge). **Staging-Wahl: A** (neuer `staging-smoke`-Pfad 12 mit eigener synthetischer Person ohne Pensum im «Testheim Rhein (synthetisch)», über die App angelegt, Aufräumen am Anfang und Ende, eigene Testwoche). Damit schliesst STG-PH-1 für die Familie HD-PEN-HAND; kein Folgepunkt STG-PH-1-SEED. Wochenzahl nach ISO 8601 über das bestehende `isoWeek`.

Entscheide des PO zu den drei Vorschlägen. Sie sind Teil des Vertrags, weil der Bau noch nicht begonnen hat; es ist keine Bedingung, die nach `Paket prüfbereit:` dazukommt:
- **(a) Lückenzeile der Woche («Keine Lücke in dieser Woche.» / «… in dieser Woche.»): aufgenommen.** Gleicher Fehler wie CGR-293 (a), gleiche Ansicht, nur Darstellung. Kriterium: für eine nicht laufende Woche nennt auch die Lückenzeile die KW; Unit wie bei der Zählzeile.
- **(b) UXR-321 konkret: aufgenommen, mit Grenze.** Nach dem Speichern nennt die Box den noch fehlenden Wert, wenn `hoursUnknownNext` ihn ohne neue Abfrage liefert («… gespeichert. Es fehlt noch: Wochensoll.»). Der allgemeine Satz «Fehlt noch ein Wert oder gilt eine andere Regel, zeigt NAVORA die Warnung erneut.» bleibt für alle anderen Fälle. Kein Satz darf behaupten, die Lücke sei geschlossen. Wortlaut `cra`.
- **(c) `heim-rule-next-lead` in `text-xs`: aufgenommen** wie UXR-322 (14 px), wenn `uxa` ihn im Gate als handlungsleitend bestätigt. Sonst bleibt er, und das Gate nennt den Grund.
- **Risiko aus Antwort 1 bleibt eine Bedingung vor dem Bereitbericht:** fällt eine inaktive Person auf Staging nicht aus jeder Zählzeile und aus dem Vorschlag, meldet `eng` das vor `Paket prüfbereit:`, und der PO entscheidet den Weg.

Die feste Restliste (FE-089 (3)) ist damit geschlossen: Kriterien des Briefs plus (a) bis (c).

## PO acceptance (2026-11-29 02:48, geplanter PO-Lauf 02:39, Signal FE-105 (1) (d))

**Entscheid:** für die Simulation teilabgenommen (Gate «Simulation, synthetische Daten») auf dem integrierten Commit **`9e417818`** (enthält Merge-Commit `67438d35` von #1910). Der PO hat keine Tests lokal ausgeführt; Nachweise aus Rohprotokollen über die API (alle 20 `db`/`e2e`-Protokolle von `ci-repeat` 46210849080 heruntergeladen und durchsucht). Akte: `docs/product/ABNAHMEAKTE.md` §2 HD-PEN-HAND-F1-F1. **Geliefert im Sinn von FE-138:** der Ablauf lief auf Staging (Pfad 12).

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| CGR-293 (a) Woche benannt, nie «in dieser Woche» für eine andere Woche | erfüllt | Unit im grünen `app`-Job (`ci` 46207555536, Ergebnis über die API gelesen); e2e `hd-pen-hand-f1-f1.spec.ts:72` grün in `e2e` ×10; `cra-gate` 7247808334 |
| CGR-293 (b) / AUT-251 offene Einteilung bleibt nach Fehler und `monthly_target_removed` | erfüllt | e2e `hd-pen-hand-f1-f1.spec.ts:72` (390 px) ×10; Staging-Pfad 12 grün |
| Negativ: kein Speichern ohne Regelprüfung, `confirm` nie übernommen, Betrachter ohne Formularlinks | erfüllt | e2e `hd-pen-hand-f1-f1.spec.ts:190` ×10 |
| UXR-321 ehrlicher Rückweg | erfüllt | Unit; e2e; `uxa-gate` 7247811472, 7247812035 |
| UXR-322 kein `text-xs` an den zwei Zeilen | erfüllt | e2e-Assertion; `uxa-gate` |
| Regression: Regelquelle, Handweg, pgTAP 157, 188; keine Migration | erfüllt | `db` ×10 «Files=187, Tests=7741», «Result: PASS», 0 «# SKIP»; `staging` 141176380316 «Remote database is up to date» |
| `ci` grün, `staging`, `staging-smoke`, `ci-repeat` 10/10 | erfüllt | `ci` 46207555536 (`67438d35`) 5/5 und `ci` 46208910061 (`9e417818`) `success`; `staging-version` «serves commit 9e417818…», «expects migration 20261021000193», «0 commit(s) behind»; `ci-repeat` 46210849080 22/22, Fenster 02:26–02:46; `e2e` ×10 «250 passed», keine skipped/failed/flaky-Zeile |
| Staging-Klickpfad (A) Pfad 12 | erfüllt | `staging-smoke` Job 141173694219: «path 12: a person without Pensum … (390 px)» ✓ gegen `9e417818`; erster Durchgang Pfad 8 rot während Deploy `6025b66f` → `9e417818`, Pfade 9, 11, 12 nicht gelaufen; eine Wiederholung 4 passed, Urteil «green after one rerun of 4 failed paths; deploy …» (Zeilen vom PO gelesen) |
| Gates `cra`, `uxa` | clear | 7247808334, 7247811472, 7247812035 auf `7f628c7b` |

**Grenzen:** Pfad 8 brauchte eine Wiederholung (Deploy-Wechsel im Lauf, kein App-Fehler belegt; ein späterer `staging-smoke` ohne Deploy bestätigt ihn). Folgepunkte: HD-PEN-HAND-F1-F2 (#1917: CGR-294 (a)(b), UXR-325, UXR-326 (a)/(b)); HD-WEEK-YEAR (Wochentitel ohne Jahr, `eng`-Hinweis, nicht eingeplant). STG-PH-1 für die Familie HD-PEN-HAND geschlossen. KI-Ehrlichkeit: feste, prüfbare Regel; kein Testersatz; kein Modell.
