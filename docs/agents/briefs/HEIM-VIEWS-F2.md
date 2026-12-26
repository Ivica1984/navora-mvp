---
id: HEIM-VIEWS-F2
title: Dienstplanung — Folgepunkte aus den Gates von HEIM-VIEWS
author: po
status: approved
updated: 2026-12-03
---

# HEIM-VIEWS-F2 — Folgepunkte aus den Gates von HEIM-VIEWS

**Status:** approved by `po`, scheduled PO run 2026-12-03 02:39 Europe/Zurich, after the merge of HEIM-VIEWS (#2120 `20fd03df` → `bc7bef34`). Block HEIM-DP. Gate «Simulation, synthetische Daten». Eigentümer: `po` (WAS, WANN, Merge), `eng` (WIE). `eng` bestätigt den Vertrag per Kommentar (FE-138 (6)). Keine technische Abhängigkeit von der HEIM-ACL-Abnahme (Founder-Zugänge): F2 darf sofort beginnen, Merge nach PO_MERGE_PROCESS §4.

**Herkunft (fester Restkatalog, nichts dazu erfunden):** `uxa` UXR-381, UXR-382, UXR-383, UXR-386 (pre-gate 2026-12-02 21:45), UXR-387, UXR-388 (gate 7363489477); `cra` CGR-321 (gate 7363525542, #2136); `aia` AUT-308 (review 131, #2138); `lca` HEIM-VIEWS-F-lca2 (gate 7363502264).

## Problem

HEIM-VIEWS ist gemergt und erfüllt seinen Vertrag. Die Gates haben benannt, wo die neuen Ansichten im Alltag noch Arbeit kosten oder ein Risiko verstecken: (1) eine Regelwarnung einer eingeteilten Person ist in Woche und Tag nicht mehr sichtbar, nur noch im geöffneten Dienst (CGR-321 (a)); (2) «Zu erledigen» zeigt vergangene Lücken und am Wochenende nicht die Lücken vom nächsten Montag (UXR-383, AUT-308); (3) am Handy ist der erste Bildschirm fast nur Kopf und Navigation (UXR-381); (4) kleinere Zugänglichkeits- und Dichtefehler (UXR-382, UXR-386, UXR-387, UXR-388).

## Users and journey step

Heimleitung, Planung, Stationsleitung (Planning → Visit/Schicht-Vorbereitung), am Handy (390 px) und am Desktop (1440 px). Mitarbeitende nur lesend, unverändert.

## Outcome

Wer plant, sieht eine offene Regelwarnung und alles, was jetzt zu tun ist, ohne einen Dienst zu öffnen; am Handy beginnt die Arbeit im ersten Bildschirm.

## Acceptance criteria

1. **CGR-321 (a) Regelzeichen in Woche und Tag:** hat eine eingeteilte Person `ruleWarning` (auch eine erst nach der Einteilung entstandene, nicht bestätigte Verletzung), zeigen Wochenfeld und Tageskarte ein Zeichen **und** Worte (nie Farbe allein); «nicht bestätigt» ist anders dargestellt als «bestätigt». e2e bei 390 und 1440: das Zeichen ist sichtbar, ohne den Dienst zu öffnen. Negativ: ohne Warnung kein Zeichen.
2. **CGR-321 (b), PO-Entscheid:** «Zu erledigen» enthält zusätzlich (a) eingeteilte Personen mit **nicht bestätigter** Regelverletzung und (b) eingeteilte Personen, die nicht mehr aktiv sind, je mit Aktion «Öffnen». Nur aus gespeicherten Fakten von `institution_plan` abgeleitet; keine neue Regel, keine neue Schwelle. Unit-Test je Punkt, Negativtest (bestätigte Warnung erscheint nicht als neuer Punkt).
3. **UXR-383 + AUT-308 Zeitfenster der Liste (PO-Entscheid):** «Zu erledigen» liest ab **heute** (Europe/Zurich) über **14 Tage** (heute + 13), unabhängig von der gezeigten Woche, und nennt das Fenster in der Überschrift («Zu erledigen · nächste 14 Tage (n)»). Die sieben Tagesfelder folgen weiter der gewählten Woche. Vergangene Tage sind nicht in Liste und Zahl. Unit-Tests: Samstag mit Lücke am folgenden Montag → in der Liste; Lücke von gestern → nicht in der Liste; Tag 15 → nicht in der Liste.
4. **UXR-382:** «Stunden nicht geprüft» und «Hinweise des Heims nicht berücksichtigt» stehen auf A1 als Punkte in bzw. direkt bei «Zu erledigen» und werden in (n) gezählt; keine dieser Zeilen verschwindet oder wird abgeschwächt.
5. **UXR-381 Handy-Kopf:** bei 390 px höchstens drei Zeilen Steuerung über dem Inhalt der Stationsansicht (wie Canvas A3: Zurück + Stationswahl, Tag/Woche/Monat, Zeitraum ◀ ▶); Stationen als Auswahl statt Linkgruppe; nichts Bedienbares entfällt. e2e: erster Dienst bzw. erste Karte bei 390 × 844 im Viewport.
6. **UXR-386:** das geöffnete Dienstfeld wiederholt Zeit und Vorgabe nicht (`compact`).
7. **UXR-387:** nach «Dienst schliessen» liegt der Tastaturfokus auf dem Feld des Dienstes (e2e `toBeFocused()`).
8. **UXR-388:** der Titel des geöffneten Dienstes ist eine Überschrift (`h3`, gleiche Klassen, `id`, `tabIndex={-1}`).
9. **HEIM-VIEWS-F-lca2:** zwei e2e auf `/heim/druck`: das ausgelieferte HTML für Mitarbeitende enthält keine Abwesenheitsart; eine gefälschte `person` einer anderen Station ergibt `heim-print-none`.
10. **Tests:** Unit für jede neue Ableitung, e2e bei 390 und 1440, `ui-screenshots`; keine bestehende Aussage abgeschwächt; `staging-smoke` Pfad 22 bleibt grün.

## Rules and their input class

Keine neue Regel. Kriterien 1–3 zeigen bestehende Ergebnisse von `ruleWarning` und gespeicherte Personen- und Dienstfakten (*visit/schedule fact*). Das 14-Tage-Fenster ist eine Anzeigeentscheidung des PO, keine klinische Regel; `cra` bestätigt am Gate, dass dadurch keine Warnung verloren geht.

## AI leverage

1. Remove: Suchen nach Warnungen und Lücken durch Öffnen jedes Dienstes entfällt. 2. Rules: feste Ableitungen aus `institution_plan`. 3. Monitor: «Zu erledigen» ist die laufende Überwachung (AUT-307). 4. AI prepares: keine — bewusst, die Liste muss deterministisch und prüfbar sein. 5.–7. Mensch prüft, entscheidet und teilt ein wie heute. Gate D-35: synthetische Daten; die KI darf hier nichts entscheiden und nichts ausblenden. AI label: feste Regeln und Texte; kein Modell; kein Testersatz.

## Integration (FE-136)

1. Ansichten: Übersicht (A1), Station · Tag/Woche (A2/A3), geöffneter Dienst, Druck (nur Tests); Monat, P1 unverändert.
2. Gelesen: `institution_plan` (HEIM-ACL-gefiltert); geschrieben: nichts Neues, nur bestehende Befehle.
3. Folgeabläufe: unverändert.
4. Benachrichtigung/Audit: keine neue (ehrliche Grenze: «Zu erledigen» ist keine Push-Benachrichtigung).
5. Schutz: bestehende RLS/HEIM-ACL und Datenbank-Nachprüfungen; keine neue Datenbankfunktion, keine Migration.
6. Staging: `staging-smoke` Pfad 22 um das Regelzeichen und das Fenster von «Zu erledigen» erweitert.

## Out of scope

UXR-384 (eigener «Mein Plan» für Mitarbeitende, braucht neue Daten; Founder-Frage); HEIM-VIEWS-F-lca1 und -F-lca3 (vor Phase B, Founder mit Heim); HEIM-VIEWS-F1 (gespeicherter Vorschlag); STG-DB-57014; neue Datenbankfunktionen und Migrationen; Push-Benachrichtigungen.

## Gates

`uxa` (Kriterien 3–8, 390/1440), `cra` (Kriterien 1–3: keine Warnung verloren, Darstellung bestätigt/nicht bestätigt). `lca` nicht nötig (Kriterium 9 sind Tests ohne neue Daten). `aia` nicht nötig (keine KI); AUT-308 wird mit Kriterium 3 geschlossen.

## Vision check (FE-070 (7))

Mehr direkte Pflegezeit: weniger Suchen im Plan. Kontinuität: Lücken der nächsten Tage früher sichtbar. Sicherheit: Regelwarnung wieder sichtbar ohne Klick. Teamautonomie: Stationsleitung sieht selbst, was zu tun ist; keine zentrale Disposition. Weniger Administration: ein Ort für alles Offene. Keine neuen Daten, keine KI, kein Geldfluss.

## Open questions for engineering

Ob «nicht mehr aktiv» (Kriterium 2 (b)) im heutigen `institution_plan` schon als Fakt vorliegt; wenn nein, entfällt 2 (b) aus diesem Paket und wird als eigener Punkt gemeldet (keine neue Datenbankfunktion hier).

## PO review 2026-12-03 12:39 (scheduled PO run) — `accepted` (Simulation, synthetische Daten)

Integrated commit: **`0012e984`** (`recovery/main`, merge of #2152 S1-RETRY-RACE; contains merge `ec8cf99f` of #2141 on head `48517b1a`). PO did not run tests locally; evidence read by `po` from GitHub job logs. The earlier `ci-repeat` 47064321249 on `ec8cf99f` did not count (flaky test in attempt 1, FE-071 (4); PO review 10:39).

| criterion | result | evidence |
|---|---|---|
| 1 CGR-321 (a) Regelzeichen in Woche und Tag | met (by gate and tests; not clicked by `po`) | `cra-gate` [7370161136](https://github.com/Ivica1984/navora-mvp/pull/2141#issuecomment-7370161136) clear on `48517b1a`; unit `tests/unit/heim-views-f2.test.ts` (sign none/open/confirmed, words not colour, unknown code); e2e `heim-views.spec.ts` in all ten `e2e` repeats |
| 2 CGR-321 (b) unbestätigte Verletzung und nicht mehr aktive Person in «Zu erledigen» | met | same `cra-gate`; unit cases incl. negative (confirmed breach adds nothing) |
| 3 UXR-383 + AUT-308 Fenster heute + 13 | met | unit «today to today + 13», «Saturday → following Monday, not yesterday, not day 15»; `uxa-gate` [7370148865](https://github.com/Ivica1984/navora-mvp/pull/2141#issuecomment-7370148865) clear; `aia` review 132 (AUT-308 met) |
| 4–8 UXR-382, UXR-381, UXR-386, UXR-387, UXR-388 | met | `uxa-gate` 7370148865 clear (criteria 3–8); e2e at 390 and 1440 px |
| 9 HEIM-VIEWS-F-lca2 Druck | met | e2e `heim-acl-station-access.spec.ts` (`heim-print-none`) in all ten `e2e` repeats |
| 10 Tests | met | `ci-repeat` [47089070611](https://github.com/Ivica1984/navora-mvp/actions/runs/47089070611) on `0012e984`, **attempt 1**, 22/22 `success`, window «start 2026-12-03 11:44, end 2026-12-03 12:19» inside ADR-198; all 20 raw logs downloaded by `po`: `db` ×10 «Files=200, Tests=8544», «Result: PASS», 0 «# SKIP», 0 `not ok` at line start (the B0-4 red fixture reports inside its own ok-verdict); `e2e` ×10 «294 passed», no failed, flaky, skipped or ✘ line. Second run [47089061068](https://github.com/Ivica1984/navora-mvp/actions/runs/47089061068) by `eng` on the same commit also attempt 1, 22/22 (`eng` [7376661137](https://github.com/Ivica1984/navora-mvp/pull/2141#issuecomment-7376661137)). `ci` 47089012392 and 47089022762 on `0012e984` all jobs `success` |
| Staging | executed | `staging-smoke` 47089012245 job 144207889437 (raw log read by `po`): «Render served 0012e984… before and after the click paths», «19 passed (24.1m)», path 22 ✓ («the home lead reads the overview, opens a station, a shift and the day, then a person's month and its print (390 px)»), `FAILED_PATHS: 0`; verdict «Vorbedingung fehlt» only for HEIM-ACL paths 19–21 (founder's three station secrets). `staging-version` 47089012341: «navora-staging serves commit 0012e984…», «app and database match (migration 20261021000203)», «0 commit(s) behind recovery/main». `eng` staging report on `ec8cf99f`: [7372165913](https://github.com/Ivica1984/navora-mvp/pull/2141#issuecomment-7372165913) |

Remaining limits: follow-ups HEIM-VIEWS-F3 (CGR-322, CGR-323, UXR-389, AUT-309; brief [`HEIM-VIEWS-F3.md`](HEIM-VIEWS-F3.md)); station lead and staff views not proven on staging until paths 19–21 run (HEIM-ACL, founder step). AI label: fixed view logic; no model; no test substitute; synthetic data only.
