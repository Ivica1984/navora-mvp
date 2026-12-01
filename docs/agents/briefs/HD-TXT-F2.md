---
id: HD-TXT-F2
title: Tagesvorschlag nennt die Anzahl der Einsätze, die bei einer laufenden Übernahme bleiben (UXR-323)
author: po
status: accepted   # PO-Abnahme 2026-11-29 17:39 (Simulation, synthetische Daten) auf `c4a818ab`; vorher approved: PO 2026-11-29 11:39 (geplanter Lauf 11:39, Schritt G nach dem Merge von #1926); Bau erst nach der `eng`-Vertragsbestätigung (Antworten auf die offenen Fragen unten)
updated: 2026-11-29
---

# HD-TXT-F2 — Tagesvorschlag sagt, was bei der Übernahme bleibt

Block: **HEIM-DP**. Benannter Folgepunkt aus HD-TXT-F1 (#1926, gemergt `a77f0a71`): UXR-323 fiel dort nach dem Non-goal heraus, weil die Antwort des Tagesvorschlags die Anzahl nicht liefert (`eng`-Vertragsbestätigung [7253008046](https://github.com/Ivica1984/navora-mvp/pull/1926#issuecomment-7253008046), Punkt 1). Eingaben: `eng`-Vorschlag `held_by_take` (gleiche Stelle), `cra`-Bedingungen (`CLINICAL_GOVERNANCE.md` 2026-11-29 10:46, Antwort 5), `uxa` UXR-323 (`UX_REVIEW.md` 2026-11-28 22:50).

Simulation, synthetische Daten. Der PO hat keinen Code geändert; Codefakten aus den genannten Kommentaren, nicht vom PO verifiziert.

## Problem

`/team/tagesplan` «Tag vorschlagen» mit «auch zugewiesene neu vorschlagen» lässt Einsätze einer laufenden Übernahme still weg (fail safe: sie bleiben bei der übernehmenden Person, `plan3_visit_open` false für `order_take_id`, CR-266). Wer die Einsätze des Tages zählt, kann nicht erkennen, ob sie vergessen oder bewusst geblieben sind. Folge: Rückfragen und Nachzählen im Team.

## Users and journey step

Planning → Tagesplan (Teammitglieder auf `/team/tagesplan`). Betrachterrolle unverändert.

## Outcome

Lässt der Tagesvorschlag Einsätze einer laufenden Übernahme weg, sagt eine neutrale Statuszeile, wie viele es sind und dass sie bei der übernehmenden Person bleiben. Nur die Anzahl.

## Scope

- Datenbank (Vorschlag `eng`, Entscheid über das Wie bei `eng`): `propose_day_plan` gibt zusätzlich die Anzahl `held_by_take` zurück (Einsätze des Teams und Tags mit `order_take_id` gesetzt, im selben Durchlauf gezählt). Ganze `create or replace` aus `supabase/schema/functions/` (TESTS 6); `security definer`, `search_path ''` und bestehende Revokes bleiben.
- App: `/team/tagesplan` zeigt die Zahl als `role="status"`-Zeile, nur wenn sie > 0 ist.

## Non-goals

- Keine Änderung daran, welche Einsätze vorgeschlagen werden, und keine Änderung an der Bestätigung (`aig1_apply_visit_responsible`, BK-E1B-A) oder an `member_take_window`.
- Kein Name einer Person, eines Auftrags oder einer Kundin, keine Uhrzeit, keine Auftragsart in Antwort oder Zeile (CGR-137).
- Keine neue Regel, keine Schwelle, keine Benachrichtigung.
- HD-3b-0 (Planerwahl) gehört nicht hierher; es wartet auf die Founder-Freigabe (FE-135).

## Acceptance criteria (positive und negative Tests)

- [ ] **pgTAP Zahl:** mit einer laufenden (auch geteilten) Übernahme von zwei Einsätzen im Fixture liefert `propose_day_plan` mit «auch zugewiesene» `held_by_take = 2`; ohne Übernahme `0`.
- [ ] **pgTAP Negativ (Vorschlag unverändert, `cra`):** die Vorschlagszeilen mit und ohne die Änderung sind gleich (dieselben Einsätze, dieselben Personen); kein Übernahme-Einsatz wird eine Vorschlagszeile.
- [ ] **pgTAP Negativ (Datensparsamkeit, `cra`):** die Antwort enthält zur Übernahme nur die Zahl; kein Schlüssel mit Person, Auftrag, Kundin oder Zeit.
- [ ] **pgTAP Rechte:** Aufruf ohne Teammitgliedschaft wie heute abgelehnt; die Zahl zählt nur Einsätze des eigenen Teams und Tags.
- [ ] **Unit / e2e:** Zeile mit der Anzahl bei Übernahme (Wortlaut `cra`, Vorschlag `uxa`: «2 Einsätze gehören zu einer laufenden Übernahme und bleiben bei der übernehmenden Person.»; Einzahl für 1); ohne Übernahme `toHaveCount(0)`; 390 und 1440 px.
- [ ] **Regression:** `hd3s-f2-f1-f2-replan-take.spec.ts`, pgTAP 190 (HD-3s-F2-F1-F2) und die bestehenden Tagesplan-Tests grün.
- [ ] `ci` grün auf dem Kopf (alle Prüfungen); nach dem Merge `staging`-Job wendet die Migration auf `navora-staging` an, `staging-smoke` grün, dann `ci-repeat` 10/10 (`db`, `e2e`).

## Staging-Klickpfad (FE-137 (a))

Bekannte Grenze: STG-PH-1 (keine laufende Übernahme im Staging-Seed), der neue Ablauf läuft nur in CI e2e. Auf Staging nur: bestehende Pfade grün, Tagesvorschlag ohne Übernahme zeigt keine neue Zeile. Im Bereitbericht nennen.

## Rules and their input class

Keine neue Regel. Zählung eines bestehenden Fakts (*visit/schedule fact*, synthetisch). Kein klinischer Wert.

## AI leverage

Keine KI (Grund: Textehrlichkeit über eine bestehende feste Regel). 1 Entfernen: Nachzählen und Rückfrage «wo sind die Einsätze?» entfallen. 2 Regeln: unverändert. 3–7: entfällt. Messgrösse: stille Auslassungen im Tagesvorschlag → 0.

**KI-Ehrlichkeit:** feste Regel; kein Testersatz; kein Modell angeschlossen.

## Integration (FE-136)

1. Sichten: Tag `/team/tagesplan` (Statuszeile). Woche, Monat, Personal, Leitung, externer Auftrag: unverändert.
2. Gemeinsame Datensätze: nur gelesen (`visits.order_take_id`); nichts geschrieben, keine Duplikate.
3. Nachgelagerte Abläufe: keine.
4. Benachrichtigungen und Audit: keine neuen (ehrliche Grenze).
5. Schutz: unverändert (`plan3_visit_open`, BK-E1B-A in der Bestätigung, RLS).
6. End-to-end: CI e2e; Staging nur Regression (STG-PH-1).

## Gates

Ein Gate-Fenster nach `Paket prüfbereit:` auf einem stabilen Kopf mit allen CI-Jobs grün (FE-089 (2), FE-097): **`cra`** (Wortlaut, CGR-137, Vorschlag unverändert, beide pgTAP-Negative), **`uxa`** (Statuszeile 390/1440 px). `lca` nicht für die Simulation.

## Fixed residual list (FE-089 (3))

Die Kriterien oben sind die vollständige Merge-Liste. Spätere Befunde gehen in benannte Folgepunkte; Ausnahme nur ein belegter wesentlicher Sicherheits-, Datenschutz- oder Funktionsfehler im vereinbarten Ablauf.

## Ready report (FE-105 (4), FE-095, FE-138 (4))

Genau ein `Paket prüfbereit:`-Kommentar von der Sitzung in der Writer-Zeile: Kopf-SHA, Tests je CI-Job, Migration (Version), bekannte Grenzen (STG-PH-1), angepasste Erwartungen, Review-Fragen je Gate.

## Constraints and references

HD-TXT-F1 (`briefs/HD-TXT-F1.md`, #1926); HD-3s-F2-F1-F2 (#1893); UXR-323; CGR-137, CGR-292; CR-266; FE-089 (3), FE-136, FE-137, FE-138.

## Open questions for engineering (Antwort in der Vertragsbestätigung)

1. Ist `held_by_take` im selben Durchlauf von `plan3_lines` zählbar, ohne die Vorschlagszeilen zu berühren? Wenn nicht: welcher kleinste Weg?
2. Welche Aufrufer von `propose_day_plan` lesen die Antwort (Typen, `day-plan-client.tsx`)? Bleibt die Antwort rückwärtsverträglich?
3. Gibt es einen kanonischen Quelltext der geänderten Funktion(en) in `supabase/schema/functions/`, oder entsteht er mit `scripts/fn-source.mjs`?

## Vision check (FE-070 (7), kurz)

Das Team liest den Tagesvorschlag richtig, ohne nachzuzählen: weniger Verwaltung (Wertordnung 5), Kontinuität bleibt sichtbar (2). Keine Disposition, keine Hierarchie, kein Geldfluss über NAVORA, keine KI. Patientensicherheit unverändert (fail safe bleibt).

## PO acceptance (2026-11-29 17:39, geplanter PO-Lauf 17:39, Signal FE-105 (1) (d))

**Entscheid:** für die Simulation teilabgenommen (Gate «Simulation, synthetische Daten») auf dem integrierten Commit **`c4a818ab`** (enthält Merge-Commit `d85b8c2f` von #1934). Der PO hat keine Tests lokal ausgeführt; Nachweise aus Rohprotokollen über die API (alle 20 `db`/`e2e`-Protokolle von `ci-repeat` 46282525489 heruntergeladen und durchsucht). Akte: `docs/product/ABNAHMEAKTE.md` §2 HD-TXT-F2. **Geliefert im Sinn von FE-138** als Regression auf Staging; die neue Zeile selbst nur in CI (STG-PH-1, im Brief als bekannte Grenze vereinbart).

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| pgTAP Zahl (`held_by_take` = 2 mit Übernahme, 0 ohne) | erfüllt | `db` ×10 «Files=188, Tests=7773», «Result: PASS»; `cra-gate` 7256032117 |
| pgTAP Negativ: Vorschlagszeilen unverändert, kein Übernahme-Einsatz als Zeile | erfüllt | wie oben; `cra-gate` 7256032117 |
| pgTAP Negativ Datensparsamkeit (nur die Zahl) | erfüllt | wie oben; CGR-137 im `cra-gate` |
| pgTAP Rechte (ohne Mitgliedschaft abgelehnt, nur eigenes Team und Tag) | erfüllt | wie oben; Merge-Protokoll 7256723395 (Schutz und Rechte der Funktion unverändert) |
| Unit / e2e: Zeile mit Anzahl, Einzahl, ohne Übernahme keine Zeile, 390/1440 px | erfüllt (nur CI, STG-PH-1) | `e2e` ×10 «250 passed», keine skipped/failed/flaky-Zeile; `uxa-gate` 7256029283 |
| Regression (`hd3s-f2-f1-f2-replan-take.spec.ts`, pgTAP 190, Tagesplan-Tests) | erfüllt | `ci-repeat` 46282525489 22/22 |
| `ci` grün, `staging` wendet 0194 an, `staging-smoke` grün, `ci-repeat` 10/10 | erfüllt | `ci` 46268765546 auf `d85b8c2f`; `staging`-Job 141367827395 (0194 angewendet); `staging-smoke` 46274220995 «12 passed» auf `03518e30`; `ci-repeat` 46282525489, Fenster 17:10–17:30 |
| Gates `cra`, `uxa` | clear | 7256032117, 7256029283 auf `5700230c` |

**Grenzen:** erster `staging-smoke` nach dem Merge (46268848386) rot in Pfad 5 (Staging-Daten im Suchfenster erschöpft), behoben durch STG-SMK-P5 (#1943). Render-Deploy-ID nur nach `eng`. KI-Ehrlichkeit: feste, prüfbare Regel; kein Testersatz; kein Modell.

## Folgepaket HD-TXT-F3: PO acceptance (2026-12-01 12:39, geplanter PO-Lauf 12:39, Signal FE-105 (1) (d))

HD-TXT-F3 (#2006) hat keinen eigenen Brief: Vertrag ist der Founder-Entscheid 2026-11-30 ca. 13:35 über `eng` ([#1994 7278483686](https://github.com/Ivica1984/navora-mvp/issues/1994#issuecomment-7278483686)), Umfang = die benannten Folgepunkte dieses Briefs UXR-329 (a)(b), UXR-330 und CGR-296 (a); Nachweis-Zuordnung im Bereitbericht [7295567574](https://github.com/Ivica1984/navora-mvp/pull/2006#issuecomment-7295567574).

**Entscheid:** für die Simulation teilabgenommen (Gate «Simulation, synthetische Daten») auf dem integrierten Commit **`eef03bd8`** (enthält Merge-Commit `5e3d4619` von #2006). Der PO hat keine Tests lokal ausgeführt; Nachweise aus Rohprotokollen über die API (alle 20 `db`/`e2e`-Protokolle von `ci-repeat` 46631324204 heruntergeladen und durchsucht). Akte: `docs/product/ABNAHMEAKTE.md` §2 HD-TXT-F3.

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| UXR-329 (a): Antwort vor der Übernahme-Zeile | erfüllt (nur CI) | Unit `hd-txt-f3-day-plan-wording`; e2e `hd3s-f2-f1-f2-replan-take` Schritt 5 (390/1440 px); `e2e` ×10 «279 passed»; `uxa-gate` 7305686423 |
| UXR-329 (b): Antwort nennt den angefragten Tag, andere Ablehnungen unverändert | erfüllt | Unit; e2e Schritte 4 und 5; `cra-gate` 7307907645 (Wortlaut in jedem `nothing_open`-Fall wahr) |
| UXR-330: Übernahme-Zeile in immer vorhandener `role="status"`-Region | erfüllt im Code und Test; Ansage UNKNOWN | Unit (Region nicht bedingt); e2e (Region leer ohne Zeile); kein AT-Lauf |
| CGR-296 (a): Mehrzahl wahr, nur die Zahl (CGR-137) | erfüllt | Unit (3 Einsätze); `cra-gate` 7307907645 |
| Regression (Tagesplan-, Übernahme-, Heim-Tests) | erfüllt | `ci-repeat` 46631324204 22/22; `db` ×10 «Files=193, Tests=8230» PASS |
| `ci` grün auf dem Merge, keine Migration, `staging-smoke` grün, `ci-repeat` 10/10 | erfüllt | `ci` 46628994398 auf `5e3d4619`; `staging`-Job 142585722009 «Remote database is up to date.»; `staging-smoke` 46628994312 «15 passed» gegen Render `eef03bd8`; Fenster 11:55–12:12 |
| Gates `uxa`, `cra` | clear | 7305686423, 7307907645 auf `26a9c9e7` |

**Grenzen:** neuer Ablauf nur in CI (STG-PH-1); Screenreader-Ansage UNKNOWN. Folgepunkt HD-TXT-F4 (CGR-312, UXR-361, UXR-365). KI-Ehrlichkeit: fester Wortlaut; kein Testersatz; kein Modell.
