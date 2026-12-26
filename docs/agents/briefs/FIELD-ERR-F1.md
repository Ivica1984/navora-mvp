---
id: FIELD-ERR-F1
title: Bericht-Aktionen im Einsatz melden einen Abbruch sichtbar statt still zu hängen (STG-SIG-1)
author: po
status: approved   # PO 2026-11-29 13:39 (geplanter Lauf 13:39, Schritt G nach der Abnahme von HD-TXT-F1); Bau erst nach dem Merge von HD-TXT-F2 (#1934, ein Paket im Bau, README-Regel 12) und der `eng`-Vertragsbestätigung (Antworten auf die offenen Fragen unten)
updated: 2026-11-29 (PO amendment 14:39, see §PO amendment 2026-11-29 14:39)
---

# FIELD-ERR-F1 — Ein abgebrochener Bericht-Schritt sagt «nicht unterschrieben»

Block: **HEIM-DP** (Querschnitt Einsatz/Dokumentation, gleiche Bauregeln). Benannter Folgepunkt **STG-SIG-1** aus HD-TXT-F1 (PO [7255277439](https://github.com/Ivica1984/navora-mvp/pull/1926#issuecomment-7255277439)). Eingabe: `eng`-Antwort aus dem Code [7255820633](https://github.com/Ivica1984/navora-mvp/pull/1926#issuecomment-7255820633) (Punkte 1–4). Simulation, synthetische Daten. Codefakten aus diesem Kommentar, vom PO nicht im Code verifiziert.

## Problem

`eng` (IMPLEMENTED laut Code): Ein falscher Erfolg ist ausgeschlossen; «Bericht abgeschlossen» kommt nur aus dem gespeicherten Status `signed`, und eine Ablehnung der Datenbank (`{ok:false}`) zeigt eine sichtbare Meldung. **Lücke:** `run()` in `report-section.tsx` hat kein `try/catch` um `await call()`. Wirft die Server-Aktion selbst (Netzabbruch, Versionswechsel während eines Deploys), bleibt die Taste auf «Wird gespeichert …» und deaktiviert; es gibt keine Meldung, und unter `src/app` fehlt eine `error.tsx`. Die Pflegeperson sieht nicht, dass ihr Bericht **nicht** unterschrieben ist, und kann nicht erneut versuchen, ohne die Seite neu zu laden. Wer den Einsatz verlässt, kann einen unterschriebenen Bericht vermuten, der nicht existiert (Dokumentationslücke, kein falscher Status).

## Users and journey step

Visit → Documentation (Pflegeperson auf `/field`, Bericht anlegen, unterschreiben, gegenzeichnen). Weitere Rollen unverändert.

## Outcome

Wirft eine Bericht-Aktion, zeigt die Karte eine sichtbare Meldung (`role="alert"`), gibt die Taste wieder frei und lädt den gespeicherten Zustand neu. Ein zweiter Versuch ist möglich. **Geändert 14:39 (CGR-297):** Die Meldung behauptet kein Ergebnis, das die App nicht kennt; massgeblich ist der gespeicherte Status auf der Karte (siehe §PO amendment 2026-11-29 14:39).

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

## PO amendment 2026-11-29 14:39 (before the build; part of the fixed residual list)

Grund: `cra` CGR-297 (`CLINICAL_GOVERNANCE.md` 2026-11-29 13:50, advisory S2, Vertragseingabe) und `eng` 14:13 zeigen: Eine werfende Server-Aktion beweist **nicht**, dass nichts gespeichert wurde (Antwort nach dem Commit verloren; `signAtCompletion` sind zwei Aufrufe). Der feste Text «Der Bericht ist nicht unterschrieben» könnte deshalb falsch sein. `aia` AUT-256 (medium): nach einem abgefangenen Fehler leert React 19 das unkontrollierte Zusammenfassungsfeld wahrscheinlich (UNKNOWN bis getestet). Das Fenster ist noch nicht offen, also gehört beides jetzt in den Vertrag (FE-089 (3)). Diese Kriterien ersetzen die Wortlaut-Annahme oben und ergänzen die Abnahmekriterien; zusammen sind sie die vollständige Merge-Liste.

**Zusätzliche Abnahmekriterien:**

- [ ] **CGR-297 (1) Wortlaut:** Die Abbruchmeldung behauptet kein Ergebnis (z. B. «Verbindung unterbrochen. Ob gespeichert wurde, ist nicht bestätigt. Massgeblich ist der Status unten.»), **oder** der Text wird erst nach dem Neuladen aus dem gespeicherten Status gewählt und nur gezeigt, solange dieser noch der alte ist (`eng`-Vorschlag 14:13). Endgültiger Wortlaut `uxa`, Bestätigung `cra` im Gate.
- [ ] **CGR-297 (2) e2e 390/1440:** Anfrage erreicht den Server, nur die Antwort bricht ab (`route.fetch()`, dann `route.abort()`) → nach dem Neuladen zeigt die Karte «Bericht abgeschlossen» und **keinen** Text «nicht unterschrieben»; gleich für die Gegenzeichnung.
- [ ] **CGR-297 (3) Teilfall:** geänderte Zusammenfassung gespeichert, Unterschrift abgebrochen → Karte zeigt «Entwurf» mit der gespeicherten Zusammenfassung; die Meldung behauptet nichts Falsches.
- [ ] **CGR-297 (4):** Schlägt das Neuladen selbst fehl, sagt die Meldung, dass der Status nicht bestätigt ist, und nennt «Seite neu laden»; «Entwurf» erscheint nie als bestätigter Zustand.
- [ ] **CGR-297 (5):** unverändert: nie «Bericht abgeschlossen», solange der gespeicherte Status nicht `signed`/`final` ist (CGR-02).
- [ ] **AUT-256 e2e 390 px:** Zusammenfassung tippen, `createReportDraft` (und das Speichern einer Bearbeitung) per `page.route` abbrechen → das Feld enthält danach noch den getippten Text, und der zweite Versuch speichert genau ihn. Wie der Text erhalten bleibt, entscheidet `eng` (kein lokaler Speicher, keine Hintergrund-Wiederholung; Non-goals bleiben).

**Entscheide des PO zu den `eng`-Fragen (14:13):**

1. Wortlaut je Aktion (Entwurf/Bearbeitung/Unterschrift/Gegenzeichnung) passend, aber unter CGR-297 (1): keine Meldung behauptet «nicht unterschrieben» oder «nicht gespeichert» als Tatsache, solange der gespeicherte Status das nicht zeigt.
2. Die Grenze von `router.refresh()` (Rückfall auf ganzes Neuladen, Meldung geht verloren, der ehrliche gespeicherte Status wird gezeigt) ist als bekannte Grenze angenommen; zusätzlich CGR-297 (4).
3. Weitere Stellen mit demselben Muster (`quality-section`, `visit-lifecycle`, `field-client` ×4, `cover-section`, `absence-section`, `report-assist-panel`): **nicht in diesem Paket**. Benannter Folgepunkt **FIELD-ERR-F2** (zuerst Einsatz beginnen/beenden und Zeitkorrektur, weil daran die Zeiterfassung hängt). Empfehlung (`aia` AUT-258, Entscheid `eng`): die Fehlerbehandlung von `run()` als eine gemeinsame Hilfe bauen, die FIELD-ERR-F2 wiederverwendet.
4. **Idempotenz-Schlüssel (AUT-257): Option (b)** in diesem Paket (unverändert: neuer Schlüssel je Tippen; ein zweiter Versuch nach verlorener Antwort wird mit dem wahren `not_draft`-Text abgewiesen, pgTAP 041). Option (a), ein Schlüssel je Absicht, wird benannter Folgepunkt **FIELD-ERR-F3** (`cra`-Gate Dokumentationsstatus). Grund: kleinster Umfang, die Datenbank ist in beiden Fällen sicher (pgTAP 016, 041), und CGR-297 (1) macht die Anzeige auch bei (b) ehrlich.

Gates unverändert: `cra` (Dokumentationsstatus, CGR-297 (1)–(5)), `uxa` (Meldung, Fokus, Feld nach dem Fehler, 390/1440 px). Keine Migration erwartet. Feste Regel; kein Testersatz; kein Modell.
