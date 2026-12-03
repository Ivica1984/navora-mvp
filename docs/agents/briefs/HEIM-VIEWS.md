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
