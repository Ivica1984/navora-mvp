---
id: HD-TXT-F1
title: Wochentitel mit ISO-Jahr (HD-WEEK-YEAR), Tagesplan-Hinweis zu laufenden Übernahmen, kürzerer Übernahme-Hinweis
author: po
status: accepted   # PO-Abnahme 2026-11-29 13:39 (Simulation, synthetische Daten) auf `7aa55df4`; vorher approved: PO 2026-11-29 08:39 (geplanter Lauf 08:39, Schritt G nach dem Merge von #1917); Bau erst nach dem Merge von #1917 (erledigt) und der `eng`-Vertragsbestätigung (Antworten auf die offenen Fragen unten)
updated: 2026-11-29
---

# HD-TXT-F1 — Wochentitel mit Jahr, Tagesplan sagt, was bei der Übernahme bleibt, Übernahme-Hinweis Handlung zuerst

Block: **HEIM-DP**. Bündelt drei benannte, niedrige Folgepunkte ohne Platz in ein Paket (ein Engineering-PR, ein Gate-Fenster), statt je ein eigenes Folgepaket zu öffnen (Hypothese E vom 01:42-Lauf: weniger Textfolgepakete je abgenommenem Paket):

- **UXR-328 / HD-WEEK-YEAR** (`uxa`, Gate-Zeile [7252445031](https://github.com/Ivica1984/navora-mvp/pull/1917#issuecomment-7252445031) auf #1917 `d0e09a6a`; `eng`-Hinweis auf #1917): der Wochentitel auf `/heim` nennt kein Jahr, auch wenn die Zähl- und Lückenzeile «in KW 1/2028» sagen.
- **UXR-323** (`uxa`, Gate HD-3s-F2-F1-F2 #1893 `2b16e645`, `UX_REVIEW.md` 2026-11-28 22:50): `/team/tagesplan` «Tag vorschlagen» mit «auch zugewiesene neu vorschlagen» lässt Einsätze einer laufenden Übernahme still weg.
- **UXR-324** (`uxa`, gleiche Stelle): der Hinweis zum Übernahmefenster bei «Einsatz planen» / «Einsatz verschieben» stellt die Bedingung für geteilte Übernahmen vor den Schritt, den die Person tun kann.

Simulation, synthetische Daten. Der PO hat keinen Code geändert; Codefakten aus den genannten Befunden (Dateien und Zeilen dort), nicht vom PO verifiziert.

## Problem

1. **UXR-328:** dieselbe Woche heisst auf derselben Seite «KW 1 · Mo 3.1. bis So 9.1.» (Titel, ohne Jahr) und «in KW 1/2028» (Zählzeile). Der Titel allein liest sich wie eine Woche dieses Jahres.
2. **UXR-323:** die Checkbox verspricht, zugewiesene Einsätze neu vorzuschlagen; Einsätze einer laufenden Übernahme fehlen im Vorschlag ohne ein Wort. Wer die Einsätze des Tages zählt, kann nicht erkennen, ob sie vergessen oder bewusst bei der übernehmenden Person geblieben sind. Fail-safe heute (sie bleiben bei der übernehmenden Person), aber still.
3. **UXR-324:** der Hinweis hat vier Teilsätze (rund 30 Wörter); die Regel für geteilte Übernahmen steht zwischen Ablehnung und nächstem Schritt. Bei 390 px läuft er über mehrere Zeilen, bevor «Andere Zeit oder andere Person wählen.» kommt.

## Users and journey step

Planning → Woche (Heimleitung, Planende auf `/heim`); Planning → Tagesplan und Einsatz planen / verschieben (Teammitglieder auf `/team`, `/team/tagesplan`). Betrachterrolle unverändert.

## Outcome

- Der Wochentitel einer Woche eines anderen ISO-Wochenjahrs trägt «/JJJJ» unter derselben Bedingung wie `weekRangeText`; laufende Woche und Wochen desselben ISO-Jahrs bleiben unverändert.
- Lässt der Tagesvorschlag Einsätze einer laufenden Übernahme weg, sagt eine neutrale Statuszeile, wie viele und dass sie bei der übernehmenden Person bleiben (nur Anzahl; kein Name der Übernahme oder des Auftrags, CGR-137).
- Der Übernahme-Hinweis nennt zuerst die Ablehnung, dann den Schritt, dann die Regel.

## Scope

Nur Text und Darstellung: `/heim` Wochentitel (`heim/page.tsx`, `rules.ts` Titel-Funktion und zweiter Titel, laut UXR-328 `rules.ts:1001`), `/team/tagesplan` Vorschlagsantwort (`day-plan-client.tsx`), `member-overlap-rules.ts` (`TAKE_WINDOW_RULE`, `TAKE_WINDOW_NEXT_STEP`). Keine Migration, keine RLS-, Grant- oder Funktionsänderung.

## Non-goals

- Keine neue Regel, keine Schwelle, keine Änderung am Vorschlagsverfahren (welche Einsätze vorgeschlagen werden, bleibt gleich), keine Änderung an `member_slot_take_window` oder `private.plan3_lines`.
- **UXR-323 nur ohne neuen Lesezugriff:** liefert die bestehende Vorschlagsantwort die Anzahl der weggelassenen Übernahme-Einsätze nicht, fällt UXR-323 aus diesem Paket heraus und bleibt benannter Folgepunkt (`eng` sagt das in der Vertragsbestätigung). Keine neue Abfrage, keine neue Spalte, kein neuer RPC-Rückgabewert ohne neuen Vertrag.
- Kein Jahr an den einzelnen Tagesdaten (`dayLabel`), nur am Wochentitel; ob die Daten ein Jahr brauchen, entscheidet `uxa` im Gate als Folgepunkt.
- HD-3b-0 (Planerwahl, ADR-234, AUT-253 bis AUT-255, CGR-295) gehört nicht hierher; es wartet auf die Founder-Freigabe (FE-135).

## Acceptance criteria (positive und negative Tests)

- [ ] **UXR-328:** Unit auf der Titel-Funktion: laufende Woche und andere Woche desselben ISO-Jahrs → Titel unverändert (ohne Jahr); Woche eines anderen ISO-Wochenjahrs → «KW n/JJJJ · …» mit dem ISO-Wochenjahr (Jahr des Donnerstags; dieselbe Hilfe `isoWeekYear` wie `weekRangeText`), auch für ein Datum Ende Dezember, das zur KW 1 des Folgejahrs gehört. **Negativ:** nie das Kalenderjahr statt des ISO-Jahrs; Titel und Zählzeile nennen dieselbe Woche gleich. e2e: der Titel der Staging-Pfad-12-Woche enthält «/<ISO-Jahr>».
- [ ] **UXR-323 (falls ohne neuen Lesezugriff möglich):** mit einer laufenden Übernahme im Fixture zeigt der Vorschlag eine `role="status"`-Zeile mit der Anzahl (Wortlaut `cra`, Vorschlag `uxa`: «2 Einsätze gehören zu einer laufenden Übernahme und bleiben bei der übernehmenden Person.»); ohne Übernahme `toHaveCount(0)`. **Negativ:** die Zeile nennt keinen Namen der Übernahme, keinen Auftrag und keine Person (CGR-137); die Zeile ändert nichts am Vorschlag und an der Bestätigung.
- [ ] **UXR-324:** Unit auf der Reihenfolge der Sätze: Ablehnung, «So wird nicht gespeichert.», Schritt «Andere Zeit oder andere Person wählen.», dann die Regel für geteilte Übernahmen (Wortlaut `cra`; Inhalt von CGR-292 unverändert).
- [ ] **Negativ (Sicherheit, unverändert):** keine Einteilung oder Übernahme-Zeile wird ohne die bestehende Datenbankprüfung gespeichert; die Ablehnung `overlap` / Übernahmefenster bleibt serverseitig (bestehende pgTAP grün).
- [ ] **Regression:** `hd3s-f2-f1-f2-replan-take.spec.ts`, `hd-pen-hand-f1-f1.spec.ts`, `hd-pen-hand-f1-f2`-Unit und die Tests zu `member-overlap-rules.ts` grün (angepasste Erwartungen im Bereitbericht genannt); pgTAP unverändert grün.
- [ ] `ci` grün auf dem Kopf (alle sechs Prüfungen); nach dem Merge `staging`-Job, `staging-smoke` (Pfad 12 liest den Titel mit Jahr), dann `ci-repeat` 10/10 (`db`, `e2e`).

## Staging-Klickpfad (FE-137 (a), FE-138 «geliefert»)

Pfad 12 (synthetische Person «Smoke Pensum (synthetisch)») prüft zusätzlich den Wochentitel mit Jahr. UXR-323 und UXR-324 laufen auf Staging nicht (STG-PH-1: keine laufende Übernahme im Staging-Seed); bekannte Grenze, im Bereitbericht nennen.

## Rules and their input class

Keine neue Regel. Darstellung bestehender Fakten (*visit/schedule fact*, synthetisch): ISO-Woche und -Jahr, Anzahl weggelassener Übernahme-Einsätze, bestehende Übernahmefenster-Regel (CGR-292). Kein klinischer Wert.

## AI leverage

Keine KI (Grund: reine Textehrlichkeit über bestehende feste Regeln). 1 Entfernen: die Rückfrage «wo sind die Einsätze?» und das Nachzählen entfallen. 2 Regeln: unverändert. 3–7: entfällt. Messgrössen: Ansichten, in denen Titel und Zählzeile dieselbe Woche verschieden nennen → 0; stille Auslassungen im Tagesvorschlag → 0.

**KI-Ehrlichkeit:** feste Regel; kein Testersatz; kein Modell angeschlossen.

## Integration (FE-136)

1. Sichten: Woche `/heim` (Titel), Tag `/team/tagesplan` (Statuszeile), Einsatz planen / verschieben `/team` (Hinweis). Monat, Personal, Leitung, externer Auftrag: unverändert.
2. Gemeinsame Datensätze: nur gelesen, wie heute; keine Duplikate.
3. Nachgelagerte Abläufe: keine.
4. Benachrichtigungen und Audit: keine neuen (ehrliche Grenze: keine Benachrichtigung).
5. Schutz: unverändert (Datenbankprüfung der Übernahmefenster, `institution_rule_breaches`).
6. End-to-end: Pfad 12 (Titel); Übernahme-Teile nur e2e in CI (STG-PH-1).

## Gates

Ein Gate-Fenster nach `Paket prüfbereit:` auf einem stabilen Kopf mit allen CI-Jobs grün (FE-089 (2), FE-097): **`uxa`** (Titel mit Jahr, Statuszeile, Satzreihenfolge, 390/1440 px), **`cra`** (Wortlaut UXR-323 und UXR-324, CGR-137 und CGR-292 unverändert). `lca` nicht für die Simulation.

## Fixed residual list (FE-089 (3))

Die Kriterien oben sind die vollständige Merge-Liste. Spätere Befunde gehen in benannte Folgepunkte; Ausnahme nur ein belegter wesentlicher Sicherheits-, Datenschutz- oder Funktionsfehler im vereinbarten Ablauf.

## Ready report (FE-105 (4), FE-095, FE-138 (4))

Genau ein `Paket prüfbereit:`-Kommentar von der Sitzung in der Writer-Zeile: Kopf-SHA, Tests je CI-Job, Migrationen (erwartet keine), bekannte Grenzen (STG-PH-1), angepasste Erwartungen bestehender Tests, ob UXR-323 drin ist oder herausfiel, Review-Fragen je Gate.

## Constraints and references

HD-PEN-HAND-F1-F2 (`briefs/HD-PEN-HAND-F1-F2.md`, #1917, gemergt `94a60530`); HD-3s-F2-F1-F2 (`briefs/HD-3s-F2-F1-F2.md`, #1893); UXR-323, UXR-324, UXR-328; CGR-137, CGR-292; FE-089 (3), FE-099, FE-136, FE-137, FE-138.

## Open questions for engineering (Antwort in der Vertragsbestätigung)

1. Liefert die bestehende Antwort des Tagesvorschlags die Anzahl der wegen einer laufenden Übernahme weggelassenen Einsätze, ohne neue Abfrage? Wenn nein: UXR-323 fällt heraus (Non-goals).
2. Gibt es zwei Titel-Stellen (`heim/page.tsx:355` und `rules.ts:1001`), und lässt sich eine gemeinsame Titel-Funktion bilden?
3. Welche bestehenden e2e-Erwartungen ändern sich (Pfad 12, `hd3s-f2-f1-f2-replan-take.spec.ts`)?

## Vision check (FE-070 (7), kurz)

Das Team liest die Woche und den Tagesvorschlag richtig, ohne nachzuzählen oder nachzufragen: weniger Verwaltung (Wertordnung 5), Kontinuität bleibt sichtbar (Übernahme bleibt bei der übernehmenden Person, 2). Keine Disposition, keine Hierarchie, kein Geldfluss über NAVORA, keine KI. Patientensicherheit unverändert.

## PO acceptance (2026-11-29 13:39, geplanter PO-Lauf 13:39, Signal FE-105 (1) (d))

**Entscheid:** für die Simulation teilabgenommen (Gate «Simulation, synthetische Daten») auf dem integrierten Commit **`7aa55df4`** (enthält Merge-Commit `a77f0a71` von #1926). Der PO hat keine Tests lokal ausgeführt; Nachweise aus Rohprotokollen über die API (alle 20 `db`/`e2e`-Protokolle von `ci-repeat` 46260905346 heruntergeladen und durchsucht). Akte: `docs/product/ABNAHMEAKTE.md` §2 HD-TXT-F1. **Geliefert im Sinn von FE-138:** Pfad 12 lief auf Staging mit dem Wochentitel des App-Stands von #1926.

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| UXR-328: Wochentitel mit ISO-Wochenjahr nur bei anderem ISO-Jahr, nie Kalenderjahr | erfüllt | Unit im grünen `app`-Job (Merge-Protokoll 7254595778); `staging-smoke` 46253546734 Job 141320780902 Pfad 12 ✓; `uxa-gate` 7253966305 |
| UXR-323 | nicht Teil dieses Pakets | Brief-Non-goal (kein Lesezugriff); Folgepaket HD-TXT-F2 (#1934) |
| UXR-324: Reihenfolge Ablehnung → «So wird nicht gespeichert.» → Schritt → Regel | erfüllt (nur CI, STG-PH-1) | Unit; `cra-gate` 7253996270 |
| Negativ: keine Speicherung ohne Datenbankprüfung; Ablehnung bleibt serverseitig | erfüllt | `db` ×10 «Files=187, Tests=7741», «Result: PASS»; keine Migration |
| Regression | erfüllt | `e2e` ×10 «250 passed», keine skipped/failed/flaky-Zeile |
| `ci` grün, `staging`, `staging-smoke`, `ci-repeat` 10/10 | erfüllt | `ci` 46255466135 auf `7aa55df4` `success`, `staging`-Job 141326053078 «Remote database is up to date», «migrations applied to navora-staging at 7aa55df4» (Datenbank 20261021000193); `ci-repeat` 46260905346 22/22, Fenster 13:10–13:24; `db` ohne «# SKIP», eingerückte «not ok» nur in den erwarteten Rot-Vorher-Fixtures (079 «test 44 failed», B0-4 «17 failed of 58», äusserer Test «ok») |
| Gates `cra`, `uxa` | clear | 7253996270, 7253966305 auf `62939c86` |

**Grenzen:** `staging-smoke` 46253511214 auf `a77f0a71` rot in Pfad 3 («Entwurf» statt «Bericht abgeschlossen») während eines Render-Deploy-Wechsels; Wiederholung auf `69a42dd2` «12 passed». Ursache UNKNOWN; `eng` schliesst einen falschen Erfolg aus dem Code aus und benennt eine stille Hänge-Lücke → Folgepaket **FIELD-ERR-F1** (STG-SIG-1). Render-Deploy-ID UNKNOWN. KI-Ehrlichkeit: feste, prüfbare Regel; kein Testersatz; kein Modell.
