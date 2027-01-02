# HEIM-VIEWS — Neue Ansichten der Dienstplanung nach dem Design-Canvas (Vorschlag A, P1, P2)

**Status:** founder order relayed (live an `eng`, 2026-12-02 ca. 20:46 Europe/Zurich, [#1994 7356737606](https://github.com/Ivica1984/navora-mvp/issues/1994#issuecomment-7356737606); Ja/Nein-Antworten [#1994 7356796454](https://github.com/Ivica1984/navora-mvp/issues/1994#issuecomment-7356796454)). Noch nicht von `po` als FE eingetragen. Block HEIM-DP. Gate «Simulation, synthetische Daten». Eigentümer: `po` (WAS, WANN, Merge), `eng` (WIE). Gestapelt auf HEIM-ACL (#2116), merged nach ihm.

**Bindender Rahmen (Founder):** «Ich möchte, dass du die neuen Ansichten genau so baust, wie das der UX entworfen hat … erst wenn alle Durchläufe grün sind, es im PO gibst zur Gegenprüfung und Mergen.» Quelle des Entwurfs: Design-Canvas «Dienstplanung – drei Gestaltungsvorschläge» (Artboards A1, A2, A3, B1, P1, P2). Founder-Ergänzung 16:45 ([7350561035](https://github.com/Ivica1984/navora-mvp/issues/1994#issuecomment-7350561035)): der Canvas bindet Aufbau und Abläufe, nicht Pixel; `uxa` entscheidet gewöhnliche Layoutfragen.

**Founder-Antworten (Ja/Nein):** (1) Vorschlag A bauen: Ja. (2) P1 und P2 im selben Paket: Ja. (3) Liste «Was ist zu tun» aus B oben in A1: Ja. (4) Die neuen Ansichten ersetzen die heutige lange Seite `/heim`: Ja.

## Outcome

Statt einer langen Seite für alles: (A1) die Heimleitung sieht zuerst, was zu erledigen ist, und je Station, an welchen Tagen der Woche etwas fehlt; (A2) sie öffnet eine Station und wechselt dort Tag, Woche, Monat; geändert wird nur im geöffneten Dienst (Seitenfeld); (A3) dieselbe Station am Handy als Tagesliste mit «Dienst öffnen»; (P1) persönlicher Monatsplan einer Person als Kalender; (P2) derselbe Plan als A4-Ausdruck.

## Acceptance criteria

1. **Navigation** `Übersicht · Stationen · Mitarbeitende · Einstellungen` (Einstellungen nur Heimleitung, wie heute `canSettle`). Kopfzeile nennt Heim, Rolle/Station (HEIM-ACL `scopeText`) und Zeitraum.
2. **A1 Übersicht** (Start für Heimleitung, Planung, Nur lesen): «Zu erledigen (n)» mit nur festen, aus `institution_plan` ableitbaren Punkten (Dienst mit Lücke; eingeteilte Person abwesend ohne Ersatz; externer Auftrag gesendet, noch nicht gedeckt), je mit Aktion; darunter je Station sieben Tagesfelder (✓ = alle Dienste besetzt, Zahl = Dienste mit Lücke; Zeichen und Farbe, nie Farbe allein) und «Station öffnen». Woche vor/zurück, «Heute».
3. **A2 Station · Woche**: Stationswahl, Zeitraum Tag/Woche/Monat, Tabelle Dienst × Tag mit Status und Namen je Zelle; ein Klick öffnet den Dienst im Seitenfeld mit den **heutigen** Aktionen und Prüfungen (Einteilen, entfernen, Ersatz suchen, Externen Auftrag vorbereiten/ansehen/zurückziehen, Regelwarnung). Keine Formulare mehr in jeder Zelle. «Plan vorschlagen» bleibt (Planung).
4. **A3 Station · Tag** (390 px tauglich): je Dienst eine Karte mit Status und Namen, bei Lücke «Dienst öffnen» (gleiches Seitenfeld als ganze Seite am Handy).
5. **Station · Monat**: die heutige Monatsansicht, auf die gewählte Station beschränkt.
6. **P1 Mitarbeitende**: Personenliste mit Suche, Monatskalender der gewählten Person (Dienst, Zeit, Station; «abwesend» ohne Art), Summe Diensttage, geplante Stunden, Abwesenheitstage; die heutigen Bearbeiten-Formulare eingeklappt (nur Leitung/Planung wie heute).
7. **P2 Ausdruck A4**: Kopf Heim, Monat, Person, Summen; Tabelle Datum/Tag/Dienst/Zeit/Station; Fuss «Stand …»; druckt ohne App-Navigation.
8. **Rechte unverändert**: jede Ansicht liest nur `institution_plan` (HEIM-ACL-gefiltert) und schreibt nur über die bestehenden Befehle; Mitarbeitende sehen keine schreibenden Schaltflächen; keine neue Datenbankfunktion für die Ansichten.
9. **Ersetzt die heutige Seite**: alte Ansichten `woche`/`monat` leiten auf die Stationsansicht; Vorschlag, Ersatz, Auftrag und Einstellungen bleiben als Abläufe erreichbar.
10. **Tests**: Unit für die Ableitungen (Zu-erledigen-Liste, Tagesfelder, Kalender, Druckzeilen); e2e für A1→A2→Dienst öffnen→Einteilen, A3 bei 390 px, P1→P2; bestehende e2e auf die neue Bedienung umgestellt, keine Aussage abgeschwächt; `ui-screenshots` 390/1440; ein `staging-smoke`-Pfad für die Ansichten.

## Out of scope

Vorschläge B und C als eigene Ansichten; eigener Zugang für Mitarbeitende über HEIM-ACL hinaus; neue Datenbankfunktionen; «Vorschlag gespeichert, noch nicht übernommen» als Zu-erledigen-Punkt (braucht eine weitere Abfrage; Folgepunkt HEIM-VIEWS-F1, falls der Founder ihn will).

## Gates

`uxa` (Treue zum Canvas, 390/1440, Zugänglichkeit), `cra` (Planungsablauf: keine Aktion und keine Prüfung verloren), `lca` nur falls P2 Daten zeigt, die HEIM-ACL nicht schon prüft. `aia` nicht nötig (keine KI). AI label: feste Regeln und Texte; kein Modell.

## PO review 2026-12-03 03:39 (scheduled PO run) — `accepted` (Simulation, synthetische Daten)

Integrated commit: **`b9abd5d4`** (`recovery/main`, contains merge `bc7bef34` of #2120). PO did not run tests locally; evidence read by `po` from GitHub job logs.

| criterion | result | evidence |
|---|---|---|
| 1–7 Navigation, A1, A2, A3, Station·Monat, P1, P2 | met (by gates and tests; not clicked by `po`) | `uxa-gate` [7363489477](https://github.com/Ivica1984/navora-mvp/pull/2120#issuecomment-7363489477) clear on `20fd03df`; e2e `heim-views.spec.ts` (390 and 1440 px) in all ten `e2e` repeats; staging path 22 ✓ (overview → station → shift → day → person month → print) |
| 8 Rechte unverändert, keine neue DB-Funktion | met | no migration, no RLS/grant change (merge record [7364613450](https://github.com/Ivica1984/navora-mvp/pull/2120#issuecomment-7364613450)); `lca-gate` [7363502264](https://github.com/Ivica1984/navora-mvp/pull/2120#issuecomment-7363502264) clear |
| 9 ersetzt die alte Seite, kein Ablauf verloren | met | `cra-gate` [7363525542](https://github.com/Ivica1984/navora-mvp/pull/2120#issuecomment-7363525542) clear (CGR-321 advisory → HEIM-VIEWS-F2) |
| 10 Tests | met | `ci-repeat` [47017663274](https://github.com/Ivica1984/navora-mvp/actions/runs/47017663274) on `b9abd5d4`: 22/22 `success`, window «03:11–03:33» inside ADR-198; 20 raw logs downloaded by `po`: `db` ×10 «Files=200, Tests=8544», «Result: PASS» ×2, 0 «# SKIP», only `not ok 6–11` of the intended red B0-4 fixture; `e2e` ×10 «292 passed», no failed/flaky/skipped line. `ci` 47013578875 on `bc7bef34` all `success` |
| Staging | executed | `staging-smoke` 47013578821 job 143937611834 (raw log read by `po`): Render serves `b9abd5d4` (contains `bc7bef34`), «19 passed», path 22 ✓, `FAILED_PATHS: 0`; verdict «Vorbedingung fehlt» for paths 19–21 (HEIM-ACL station secrets, founder step) — not a HEIM-VIEWS path; database 20261021000203 unchanged (no migration) |

Remaining limits: follow-ups in [`HEIM-VIEWS-F2.md`](HEIM-VIEWS-F2.md); station lead and staff views not proven on staging until paths 19–21 run. AI label: fixed view logic; no model; no test substitute.
