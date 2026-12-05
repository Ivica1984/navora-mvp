---
id: FIELD-ERR-F2
title: Einsatz-Aktionen in /field melden einen Abbruch sichtbar statt still zu hängen (Folgepunkt aus FIELD-ERR-F1)
author: po
status: approved   # PO 2026-11-30 08:39 (geplanter Lauf 08:39, Schritt G nach dem Merge von HD-3b #1975, FE-138 (6)); PO-Ergänzung 2026-11-30 09:39 (Antworten `eng` 7272702751, siehe unten): Bau ab sofort
updated: 2026-11-30
---

# FIELD-ERR-F2 — Ein abgebrochener Einsatz-Schritt behauptet nichts und lässt sich wiederholen

Block: **HEIM-DP** (Querschnitt Einsatz/Zeiterfassung, gleiche Bauregeln). Benannter Folgepunkt aus FIELD-ERR-F1, PO-Entscheid 3 der Ergänzung 2026-11-29 14:39 («zuerst Einsatz beginnen/beenden und Zeitkorrektur, weil daran die Zeiterfassung hängt»), Queue FE-141 (5) Platz 2. Simulation, synthetische Daten. Codefakten vom PO am 2026-11-30 im Code von `recovery/main` gelesen (nicht ausgeführt).

## Problem

IMPLEMENTED laut Code: FIELD-ERR-F1 hat die gemeinsame Hilfe `settleFieldAction` (`src/features/field/action-failure.ts`) gebaut; nur die Bericht-Karte (`report-section.tsx`) nutzt sie, und `absence-section.tsx` fängt schon selbst ab (CGR-85). Alle anderen Aufrufe in `/field` rufen die Server-Aktion ohne `try/catch` auf:

- `field-client.tsx` `run()` (`:514`): `depart`, `start`, `pause`, `resume`, `complete` (inkl. Berichtsentwurf nach `complete`, `:523`);
- `field-client.tsx`: `recordObservation` (`:845`), `correctVisitTime` (`:944`), `moveVisitToToday` (`:1119`);
- `visit-lifecycle.tsx` `run()` (`:40`): Absage, Nichtantreffen, Ergebnis, Unterbruch;
- `quality-section.tsx` `run()` (`:39`);
- `cover-section.tsx`: `acceptCover` (`:24`), `withdrawCover` (`:72`).

Wirft eine dieser Aktionen (Netzabbruch, Versionswechsel während eines Deploys), bleibt die Taste im Wartezustand, es kommt keine Meldung, und die Pflegeperson weiss nicht, ob ihr Einsatz begonnen oder beendet ist. Daran hängen die Zeiterfassung und der spätere abrechenbare Fakt.

## Users and journey step

Visit (Pflegeperson auf `/field`: losfahren, beginnen, pausieren, beenden, Zeit korrigieren, absagen, Nichtantreffen, Beobachtung, Übernahme). Übrige Rollen und Sichten unverändert.

## Outcome

Wirft eine dieser Aktionen, gibt die Karte die Taste frei, zeigt eine sichtbare Meldung (`role="alert"`), die **kein Ergebnis behauptet**, und lädt den gespeicherten Zustand neu. Massgeblich ist der gespeicherte Status auf der Karte (Regel aus CGR-297 (1), übernommen). Ein zweiter Versuch ist möglich und wird von der Datenbank wie heute geprüft.

## Scope

- Alle oben genannten Aufrufer laufen über `settleFieldAction` (eine Hilfe, AUT-258); der Wartezustand wird in jedem Fall zurückgesetzt; danach `router.refresh()`.
- Meldungstext je Aktion im Muster von `interruptedText`: «Verbindung unterbrochen. Ob <der Einsatz begonnen / beendet / die Zeit korrigiert / …> wurde, ist nicht bestätigt. Massgeblich ist der Status oben. …». Sobald der neu geladene Zustand vom Zustand beim Abbruch abweicht, ersetzt ein neutraler Text («Der Status oben ist neu geladen.») die Meldung (wie `reportStateKey` in FIELD-ERR-F1). **Endgültiger Wortlaut `uxa`, Bestätigung `cra`** im Gate.
- Eingetippter Text (Zeitkorrektur-Grund, Absagegrund, Beobachtung) bleibt nach einem Abbruch im Feld (wie AUT-256).

## Non-goals

- Keine Änderung an Datenbankfunktionen, RLS, Grants; keine Migration.
- Kein optimistischer Zustand; kein automatisches Wiederholen im Hintergrund; kein lokaler Speicher; keine Offline-Warteschlange.
- Kein neuer Idempotenz-Schlüssel je Absicht (das ist FIELD-ERR-F3); heute bleibt: ein Schlüssel je Tippen. **Ausnahme (PO-Ergänzung 09:39, Entscheid 1):** die Zeitkorrektur.
- `absence-section.tsx` bleibt wie es ist (fängt schon ab), ausser `eng` vereinheitlicht ohne Verhaltensänderung. **Ausnahme (PO-Ergänzung 09:39, Entscheid 3):** `take()`.
- Keine globale `error.tsx`-Gestaltung.

## Acceptance criteria (positive und negative Tests)

- [ ] **Unit:** je Aufrufer oben: eine werfende Aktion → Wartezustand zurück, Meldung gesetzt, `refresh` aufgerufen; eine Ablehnung (`{ok:false}`) zeigt weiter ihren Text wie heute.
- [ ] **e2e 390 und 1440 px, Beginnen:** `startVisit` per `page.route` abgebrochen → Meldung sichtbar, behauptet kein Ergebnis, Taste wieder bedienbar; zweiter Versuch ohne Abbruch → Status «begonnen».
- [ ] **e2e 390 px, Beenden:** Anfrage erreicht den Server, nur die Antwort bricht ab (`route.fetch()`, dann Abbruch) → nach dem Neuladen zeigt die Karte den gespeicherten Status «beendet» und **keinen** Text, der «nicht beendet» behauptet.
- [ ] **e2e 390 px, Zeitkorrektur:** Abbruch → der eingetippte Grund steht noch im Feld; der zweite Versuch speichert genau ihn.
- [ ] **e2e 390 px, Absage (`visit-lifecycle`):** Abbruch → Meldung, Dialog bleibt bedienbar (Escape und «Abbrechen» nicht gesperrt).
- [ ] **Negativ (kein doppelter Fakt):** ein zweiter Versuch nach verlorener Antwort legt keinen zweiten Beginn, kein zweites Ende und keine zweite Korrektur an; bestehende oder neue pgTAP benannt (Zustandsübergang wird abgewiesen oder ist idempotent).
- [ ] **Negativ (kein falscher Status):** nach einem Abbruch erscheint nie ein Status, den die Datenbank nicht gespeichert hat.
- [ ] **Regression:** bestehende `/field`-Tests, FIELD-ERR-F1-Tests und `staging-smoke` grün.
- [ ] `ci` grün auf dem Kopf; nach dem Merge `staging`-Job, `staging-smoke` grün, dann `ci-repeat` 10/10 (`db`, `e2e`).

## Staging-Klickpfad (FE-137 (a))

Bestehende Pfade mit Einsatz beginnen/beenden bleiben grün (Regression). Der Abbruch selbst ist auf Staging nicht auslösbar (nur CI e2e); bekannte Grenze im Bereitbericht nennen.

## Rules and their input class

Keine neue Regel. Ehrliche Anzeige eines bestehenden Zustands (*visit/schedule fact*, synthetisch). Kein klinischer Wert, kein Tarif.

## AI leverage

Keine KI (Grund: Fehlerehrlichkeit bestehender Aktionen).
1. Entfernen: die Rückfrage «ist mein Einsatz begonnen/beendet?» und das stille Hängen entfallen.
2. Regeln: die Datenbank prüft jeden zweiten Versuch wie heute.
3. Überwachen: keine neue Überwachung.
4.–7. Nicht anwendbar; die Person entscheidet über den zweiten Versuch.

Messgrösse: stille Abbrüche der `/field`-Aktionen → 0.

**KI-Ehrlichkeit:** feste Regel; kein Testersatz; kein Modell angeschlossen.

## Integration (FE-136)

1. Sichten: `/field` Einsatzkarte (Aktionen, Zeitkorrektur, Absage/Nichtantreffen, Qualität, Übernahme). Tages-, Wochen-, Monats-, Personal-, Leitungs- und Auftragssicht unverändert.
2. Gemeinsame Datensätze: nur über die bestehenden Befehle geschrieben; nichts zusätzlich.
3. Nachgelagerte Abläufe: unverändert (Zeiterfassung und Bericht hängen am gespeicherten Status).
4. Benachrichtigungen und Audit: keine neuen.
5. Schutz: unverändert (Datenbank prüft jeden Zustandsübergang).
6. End-to-end: CI e2e; Staging Regression.

## Gates

Ein Gate-Fenster nach `Paket prüfbereit:` auf einem stabilen Kopf mit allen CI-Jobs grün (FE-089 (2), FE-097): **`cra`** (Zeiterfassung und Einsatzstatus: kein falscher Erfolg, kein doppelter Fakt), **`uxa`** (Meldung, Fokus, Feld nach dem Fehler, 390/1440 px). `aia` nicht nötig (keine KI, keine Automatisierung); `lca` nicht für die Simulation.

## Fixed residual list (FE-089 (3))

Die Kriterien oben sind die vollständige Merge-Liste. Spätere Befunde gehen in benannte Folgepunkte; Ausnahme nur ein belegter wesentlicher Sicherheits-, Datenschutz- oder Funktionsfehler im vereinbarten Ablauf.

## Ready report (FE-105 (4), FE-095, FE-138 (4))

Genau ein `Paket prüfbereit:`-Kommentar von der Sitzung in der Writer-Zeile: Kopf-SHA, Tests je CI-Job, Migration (keine erwartet), bekannte Grenzen, angepasste Erwartungen, Review-Fragen je Gate.

## PO-Ergänzung 2026-11-30 09:39 (geplanter PO-Lauf 09:39, auf die Vertragsbestätigung `eng` 09:11)

Gelesen: Vertragsbestätigung `eng` auf #1975 ([7272702751](https://github.com/Ivica1984/navora-mvp/pull/1975#issuecomment-7272702751), 2026-11-30 08:16 UTC) und Rot-Probe #1988 (`194_field_err_f2_retry_probe.test.sql`, `db` rot nur in der Probe, Job 141717217290). Vom PO gelesen, nicht ausgeführt. Die Ergänzung gilt vor dem Bau; sie ist Teil der festen Restliste (FE-089 (3)).

1. **Zweiter Versuch der Zeitkorrektur (Frage 1): Option (a), im Paket.** Befund `eng`: eine identische Korrektur mit neuem Schlüssel legt eine zweite Zeile in `visit_time_corrections` an; die wirksame Zeit und jede Dauer bleiben gleich, aber der Korrekturverlauf (Team- und Abrechnungssicht) zeigt sie doppelt. Das verletzt das bestehende Negativkriterium «keine zweite Korrektur» und die Nachvollziehbarkeit (Audit vor Tempo). Darum: **ein Schlüssel je Korrektur-Absicht im Client**, gehalten bis zu einer endgültigen Antwort (`ok` oder Ablehnung) und erst danach erneuert, im Muster von `proposeKey` (`report-assist-panel.tsx`). Der zweite Versuch nach verlorener Antwort antwortet `duplicate`, der Verlauf bleibt einfach. Keine Migration. Zusätzliche Tests:
   - [ ] **Unit:** Schlüssel bleibt nach einem Wurf gleich, wechselt nach `ok` und nach einer Ablehnung; eine geänderte Zeit oder ein geänderter Grund ist eine neue Absicht (neuer Schlüssel).
   - [ ] **e2e 390 px:** Anfrage erreicht den Server, die Antwort bricht ab, zweiter Versuch → genau **eine** Zeile im Korrekturverlauf; die Probe #1988 (oder ihr Inhalt) wird zum grünen Test, der die Client-Seite belegt, und die Datenbankgrenze (zwei Tabs oder Geräte) steht als bekannte Grenze im Bereitbericht.
   Option (b) (Datenbankwächter «Korrektur gleich wirksamer Zeit → `duplicate`», mit Migration) geht in den benannten Folgepunkt **FIELD-ERR-F3**; keine Migration in F2. Beginnen und Beenden sind laut Probe schon durch den Zustandsautomaten abgewiesen (pgTAP 009, Probe §1–§3); `eng` nennt diese pgTAP im Bereitbericht als Nachweis des Negativkriteriums.
2. **Abbruch zwischen `complete` und Berichtsentwurf (Frage 2): Vorschlag `eng` übernommen.** `complete` hat `ok` geantwortet, also darf «Einsatz beendet» stehen; Text sinngemäss «Einsatz beendet. Ob der Bericht automatisch angelegt wurde, ist nicht bestätigt. Massgeblich ist der Bericht unten.»; Schritt «Bericht anlegen» bleibt auf der Karte; keine Weiterleitung in diesem Fall; wirft `complete` selbst, wird der Entwurf nicht angefragt und der Text behauptet weder «beendet» noch «nicht beendet». Endgültiger Wortlaut `uxa`, Bestätigung `cra` im Gate. Zusätzlicher Test:
   - [ ] **Unit:** `complete` `ok`, Entwurf wirft → Text wie oben, keine Weiterleitung, `refresh` aufgerufen.
3. **Weitere Aufrufer (Frage 3):** `absence-section.tsx` `take()` → `takeOpenVisit` kommt **in den Umfang** (gleiches Muster wie `acceptCover`, Taste bleibt sonst im Wartezustand); Unit-Test wie für die übrigen Aufrufer. `report-assist-panel.tsx` (`proposeReportDraft`, `recordReportInput`, `decideReportDraftLine`) bleibt **ausserhalb**: benannter Folgepunkt **FIELD-ERR-F2-AI** (Gate `aia`, `uxa`; UXR-252), damit F2 kein KI-Gate öffnet. `since-last-section.tsx`: nichts zu tun.

Gates unverändert: `cra`, `uxa`. Schätzung `eng` (nicht gemessen): 4–5 Stundenläufe bis zum Bereitbericht.

## Constraints and references

FIELD-ERR-F1 (#1944, Ergänzung 2026-11-29 14:39, Entscheid 3); CGR-297, CGR-85, AUT-256, AUT-258; FIELD-ERR-F3 (Idempotenz je Absicht, eigener Folgepunkt); FE-089 (3), FE-136, FE-137, FE-138, FE-141 (5).

## Open questions for engineering (Antwort in der Vertragsbestätigung)

1. Wird ein zweiter Versuch von `startVisit`, `completeVisit`, `correctVisitTime` nach verlorener Antwort (neuer Schlüssel je Tippen) heute abgewiesen oder doppelt angewandt? Welche pgTAP zeigt es? Wenn doppelt: sofort melden; das wäre ein Sicherheitsbefund, der den Umfang ändert (PO-Entscheid).
2. `complete` legt danach den Berichtsentwurf an (`:523`). Wie wird ein Abbruch zwischen den beiden Aufrufen angezeigt, ohne etwas zu behaupten?
3. Gibt es weitere `/field`-Aufrufer ohne Abfangen, die oben fehlen (z. B. `report-assist-panel`, `since-last-section`)? Nur nennen; Ausweitung entscheidet der PO.

## Vision check (FE-070 (7), kurz)

Die Pflegeperson weiss nach jedem Tippen sicher, ob ihr Einsatz begonnen, beendet oder korrigiert ist: Zeiterfassung und Kontinuität (Wertordnung 2), weniger Rückfragen und Nacharbeit (5), mehr Vertrauen in die eigene Zeiterfassung der Teams (4). Keine Disposition, keine Hierarchie, kein Geldfluss über NAVORA, keine KI. Patientensicherheit: schliesst eine stille Lücke im Einsatzstatus.

## PO-Abnahme 2026-11-30 12:39 (geplanter PO-Lauf 12:39, Signal FE-105 (1) (d))

Vom PO gelesen, keine Tests lokal ausgeführt. Gate: «Simulation, synthetische Daten». Integrierter Commit `629585c5` (enthält `865173b5`).

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| Unit je Aufrufer (Wurf → Wartezustand zurück, Meldung, `refresh`; Ablehnung unverändert) | erfüllt | `app` 141757974670 «Tests 2286 passed» auf `e4cef789`; `ci` 46402387445 auf `865173b5` grün |
| e2e Beginnen 390/1440 px, Beenden (Antwort verloren), Zeitkorrektur (Grund bleibt, eine Zeile), Absage (Dialog bedienbar) | erfüllt | `e2e` «270 passed» in `ci` und ×10 in `ci-repeat` 46411490194 |
| Negativ: kein doppelter Fakt | erfüllt für Beginnen/Beenden (Zustandsautomat, pgTAP 009) und Zeitkorrektur (Schlüssel je Absicht); Datenbankgrenze zwei Tabs → FIELD-ERR-F3 | `db` ×10 «Files=191, Tests=7948», «Result: PASS» |
| Negativ: kein falscher Status | erfüllt (Gate `cra` clear) | `cra-gate` 10:05/10:06 UTC auf `e4cef789` |
| Regression `/field`, FIELD-ERR-F1, `staging-smoke` | erfüllt | `staging-smoke` 46402387330 «13 passed» auf `865173b5` |
| `ci` grün, `staging`-Job, `ci-repeat` 10/10 (`db`, `e2e`) | erfüllt | `staging` 141798377223 «Remote database is up to date»; `ci-repeat` 22/22, Fenster 12:40–12:55 (Job 141831047985) |

PO-Status: **accepted** (`ABNAHMEAKTE.md`).
