---
id: FIELD-ERR-F1
title: Bericht-Aktionen im Einsatz melden einen Abbruch sichtbar statt still zu hängen (STG-SIG-1)
author: po
status: approved   # PO 2026-11-29 13:39 (geplanter Lauf 13:39, Schritt G nach der Abnahme von HD-TXT-F1); Bau erst nach dem Merge von HD-TXT-F2 (#1934, ein Paket im Bau, README-Regel 12) und der `eng`-Vertragsbestätigung (Antworten auf die offenen Fragen unten)
updated: 2026-11-29
---

# FIELD-ERR-F1 — Ein abgebrochener Bericht-Schritt sagt «nicht unterschrieben»

Block: **HEIM-DP** (Querschnitt Einsatz/Dokumentation, gleiche Bauregeln). Benannter Folgepunkt **STG-SIG-1** aus HD-TXT-F1 (PO [7255277439](https://github.com/Ivica1984/navora-mvp/pull/1926#issuecomment-7255277439)). Eingabe: `eng`-Antwort aus dem Code [7255820633](https://github.com/Ivica1984/navora-mvp/pull/1926#issuecomment-7255820633) (Punkte 1–4). Simulation, synthetische Daten. Codefakten aus diesem Kommentar, vom PO nicht im Code verifiziert.

## Problem

`eng` (IMPLEMENTED laut Code): Ein falscher Erfolg ist ausgeschlossen; «Bericht abgeschlossen» kommt nur aus dem gespeicherten Status `signed`, und eine Ablehnung der Datenbank (`{ok:false}`) zeigt eine sichtbare Meldung. **Lücke:** `run()` in `report-section.tsx` hat kein `try/catch` um `await call()`. Wirft die Server-Aktion selbst (Netzabbruch, Versionswechsel während eines Deploys), bleibt die Taste auf «Wird gespeichert …» und deaktiviert; es gibt keine Meldung, und unter `src/app` fehlt eine `error.tsx`. Die Pflegeperson sieht nicht, dass ihr Bericht **nicht** unterschrieben ist, und kann nicht erneut versuchen, ohne die Seite neu zu laden. Wer den Einsatz verlässt, kann einen unterschriebenen Bericht vermuten, der nicht existiert (Dokumentationslücke, kein falscher Status).

## Users and journey step

Visit → Documentation (Pflegeperson auf `/field`, Bericht anlegen, unterschreiben, gegenzeichnen). Weitere Rollen unverändert.

## Outcome

Wirft eine Bericht-Aktion, zeigt die Karte eine sichtbare Meldung (`role="alert"`), dass nichts gespeichert und der Bericht nicht unterschrieben ist, gibt die Taste wieder frei und lädt den gespeicherten Zustand neu. Ein zweiter Versuch ist möglich.

## Scope

- App: `run()` (und jeder Aufrufer: `createReportDraft`, `sign_report`, `countersignReport` und die übrigen Aufrufe laut `eng`) fängt Ausnahmen ab, setzt den Wartezustand zurück, zeigt die Meldung und ruft `router.refresh()`.
- Wortlaut: Vorschlag `eng` «Verbindung unterbrochen. Der Bericht ist nicht unterschrieben. Bitte erneut versuchen.»; je Aktion passend (Entwurf/Unterschrift/Gegenzeichnung). **Endgültiger Wortlaut `uxa`, Bestätigung `cra`** (Dokumentationsstatus) im Gate.

## Non-goals

- Keine Änderung an `sign_report`, an Datenbankregeln, RLS oder Grants; keine Migration.
- Kein optimistischer Zustand; «Bericht abgeschlossen» bleibt ausschliesslich aus dem gespeicherten Status.
- Kein automatisches Wiederholen im Hintergrund (die Person entscheidet).
- Keine globale `error.tsx`-Gestaltung über die Bericht-Karte hinaus (eigener Folgepunkt, falls `uxa` ihn will).
- Keine Offline-Warteschlange (Blueprint-Ziel offline-first bleibt eigener Block).

## Acceptance criteria (positive und negative Tests)

- [ ] **Unit:** eine werfende Aktion → Wartezustand zurück, Meldung gesetzt, `refresh` aufgerufen; je Aufrufer von `run()`.
- [ ] **e2e 390 und 1440 px:** Unterschrift per `page.route` abgebrochen → Meldung sichtbar (`role="alert"`), Status bleibt «Entwurf», Taste wieder bedienbar; zweiter Versuch ohne Abbruch → «Bericht abgeschlossen».
- [ ] **Negativ (kein falscher Erfolg):** nach dem Abbruch erscheint nie «Bericht abgeschlossen», solange der gespeicherte Status nicht `signed` ist.
- [ ] **Negativ (Datenbank unverändert):** bestehende pgTAP zu `sign_report` und Gegenzeichnung grün; zweiter Versuch auf einem bereits unterschriebenen Bericht wird wie heute abgewiesen oder ist idempotent (bestehender Test benannt).
- [ ] **Regression:** bestehende `/field`-Bericht-Tests und `staging-smoke` Pfad 3 grün.
- [ ] `ci` grün auf dem Kopf; nach dem Merge `staging`-Job, `staging-smoke` grün, dann `ci-repeat` 10/10 (`db`, `e2e`).

## Staging-Klickpfad (FE-137 (a))

Pfad 3 (Bericht unterschreiben) bleibt grün. Der Abbruch selbst ist auf Staging nicht auslösbar (nur CI e2e); bekannte Grenze im Bereitbericht nennen.

## Rules and their input class

Keine neue Regel. Ehrliche Anzeige eines bestehenden Zustands (*documentation fact*, synthetisch). Kein klinischer Wert.

## AI leverage

Keine KI (Grund: Fehlerehrlichkeit einer bestehenden Aktion). 1 Entfernen: Rückfrage «ist mein Bericht unterschrieben?» und stilles Hängen entfallen. Messgrösse: stille Abbrüche der Bericht-Aktionen → 0.

**KI-Ehrlichkeit:** feste Regel; kein Testersatz; kein Modell angeschlossen.

## Integration (FE-136)

1. Sichten: `/field` Bericht-Karte. Übrige Sichten unverändert.
2. Gemeinsame Datensätze: nur gelesen; nichts zusätzlich geschrieben.
3. Nachgelagerte Abläufe: keine (abrechenbarer Fakt hängt weiter an `signed`).
4. Benachrichtigungen und Audit: keine neuen.
5. Schutz: unverändert.
6. End-to-end: CI e2e; Staging Regression Pfad 3.

## Gates

Ein Gate-Fenster nach `Paket prüfbereit:` auf einem stabilen Kopf mit allen CI-Jobs grün (FE-089 (2), FE-097): **`cra`** (Dokumentationsstatus: kein falscher Erfolg, Wortlaut «nicht unterschrieben»), **`uxa`** (Meldung, Fokus, 390/1440 px). `lca` nicht für die Simulation.

## Fixed residual list (FE-089 (3))

Die Kriterien oben sind die vollständige Merge-Liste. Spätere Befunde gehen in benannte Folgepunkte; Ausnahme nur ein belegter wesentlicher Sicherheits-, Datenschutz- oder Funktionsfehler im vereinbarten Ablauf.

## Ready report (FE-105 (4), FE-095, FE-138 (4))

Genau ein `Paket prüfbereit:`-Kommentar von der Sitzung in der Writer-Zeile: Kopf-SHA, Tests je CI-Job, Migration (keine erwartet), bekannte Grenzen, angepasste Erwartungen, Review-Fragen je Gate.

## Constraints and references

STG-SIG-1; HD-TXT-F1 (#1926); `staging-smoke` 46253511214 (Pfad 3 rot während eines Deploy-Wechsels, Ursache UNKNOWN); FE-089 (3), FE-136, FE-137, FE-138.

## Open questions for engineering (Antwort in der Vertragsbestätigung)

1. Welche Aufrufer von `run()` gibt es genau, und gilt die Meldung «nicht unterschrieben» nur für die Unterschrift (sonst «nicht gespeichert»)?
2. Wird `router.refresh()` nach einem Netzabbruch selbst werfen können, und wie bleibt die Meldung dann sichtbar?
3. Gibt es weitere Formulare mit demselben Muster (ohne `try/catch`) in `/field`? Nur nennen; Ausweitung entscheidet der PO.

## Vision check (FE-070 (7), kurz)

Die Pflegeperson weiss am Ende des Einsatzes sicher, ob ihr Bericht unterschrieben ist: Dokumentationsintegrität und Kontinuität (Wertordnung 2), weniger Rückfragen (5). Keine Disposition, keine Hierarchie, kein Geldfluss über NAVORA, keine KI. Patientensicherheit: schliesst eine stille Dokumentationslücke.
