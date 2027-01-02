# HEIM-ACL — Zugriff nach Rolle und Station mit eigenem Passwort-Login (Heimleitung, Stationsleitung, Mitarbeitende)

**Status:** PO approved 2026-12-02 16:39 (geplanter PO-Lauf, Signal (e) Founder-Entscheid, live an `eng` 2026-12-02 ca. 16:55, übermittelt auf [#1994 7350679433](https://github.com/Ivica1984/navora-mvp/issues/1994#issuecomment-7350679433); **vom PO nicht selbst gelesen**; eingetragen als **FE-148**). Block HEIM-DP (FE-142); exklusives Paket von `eng` bis es auf Staging testbar ist. Gate «Simulation, synthetische Daten». Eigentümer: `po` (WAS, WARUM, WANN); `eng` (WIE). Writer: die `eng`-Sitzung, die den PR `feature/heim-acl` eröffnet (FE-138 (4)).

**Bindender Rahmen (Founder, FE-148):** «ja, die stationsleitung soll nur ihre eigene Station sehen dürfen mit passowort einloggen und genau das gleich gilt für die mitarbeitenenden und die heimleitung. […] das ist eine founder decision». Fragekarte: (1) Heimleitung sieht alle Stationen ihres Heims, kein anderes Heim; (2) Mitarbeitende mit eigenem Login sehen den Plan ihrer Station, nur lesen, Abwesenheiten nur als «abwesend»; (3) Stationsleitung mit eigenem Login sieht nur ihre Station, darf dort Dienste einteilen und Abwesenheiten ihres Stationspersonals erfassen; Monatsvorschlag für das ganze Heim und Heim-Einstellungen bleiben bei der Heimleitung; (4) feste synthetische Testkonten auf Staging, Passwörter nie in GitHub, Chat oder Dokumenten.

## Problem

Heute gibt es Rollen nur auf Heimebene (`institution_members.role` ∈ `lead`, `planner`, `viewer`, Migration 0159). Alle 36 `public.institution_*`-Funktionen prüfen nur die Mitgliedschaft im Heim; `institution_plan(von, bis)` liefert immer das ganze Heim mit allen Abwesenheiten samt Art (Fakten von `eng`, [#1994 7350251973](https://github.com/Ivica1984/navora-mvp/issues/1994#issuecomment-7350251973) §3, IMPLEMENTED auf `c3c2d50b`; vom PO nicht im Code nachgeprüft). Eine Stationsauswahl in der Oberfläche wäre nur ein Anzeigefilter: die Daten aller Stationen kämen trotzdem in den Browser. Das widerspricht «Datenschutz vor Komfort» und dem Founder-Ziel, dass die Stationsleitung mit ihrer Station arbeitet.

## Users and journey step

B2B-Modul 1 (Planung) im simulierten Pflegeheim, Schritt Planung: Heimleitung (`/heim`, ganzes Heim), Stationsleitung (eine Station), Mitarbeitende (Plan ihrer Station lesen). Founder als Prüfer auf `navora-staging` mit den synthetischen Testkonten.

## Outcome

Jede Person meldet sich mit eigenem Passwort an und bekommt aus der Datenbank nur die Daten, die ihre Rolle erlaubt. Die Stationsleitung plant ihre Station ohne Daten anderer Stationen; Mitarbeitende sehen ihren Stationsplan ohne Abwesenheitsart; die Heimleitung behält die Gesamtsicht und die heimweiten Werkzeuge. Der Founder kann das auf Staging mit jedem Konto selbst durchklicken.

## Acceptance criteria

Jedes Kriterium mit automatisiertem Test auf dem Prüf-Head; «Positiv» und «Negativ» sind beide Pflicht.

1. **Echte Beschränkung in der Datenbank, fail closed.** Neue Rollen (Stationsleitung, Mitarbeitende) bekommen nur, was hier ausdrücklich erlaubt ist; jede bestehende und neue Funktion, die eine Station, eine Person der Station, eine Einteilung oder eine Abwesenheit liest oder schreibt, prüft die Station serverseitig. Eine Funktion ohne ausdrückliche Freigabe für eine neue Rolle lehnt sie ab. Nachweis: pgTAP-Matrix je Funktion × Rolle (erlaubt / abgelehnt), inklusive einer Prüfung, dass keine Funktion für eine neue Rolle stillschweigend Daten zurückgibt.
2. **Heimleitung.** Positiv: sieht und bearbeitet alle Stationen ihres Heims wie heute (keine Regression an HEIM-DP; bestehende HEIM-DP-Tests bleiben grün). Negativ: kein Lese- oder Schreibzugriff auf ein anderes Heim.
3. **Stationsleitung.** Positiv: sieht den Plan ihrer zugewiesenen Station; teilt Dienste auf ihrer Station ein; erfasst Abwesenheiten von Personal ihrer Station. Negativ: Station B weder lesen noch ändern (direkter Funktionsaufruf mit fremder Station-ID → Ablehnung, nichts geschrieben); kein Monatsvorschlag für das Heim, keine Heim-Einstellungen (Mindestbesetzung, Stationen, Personal anlegen), keine heimweiten Lückenanfragen; kein anderes Heim.
4. **Mitarbeitende.** Positiv: sehen den Plan ihrer Station, nur lesen. Negativ: jede schreibende Funktion lehnt ab; jede Abwesenheit erscheint nur als «abwesend» — die Art (`kind`) verlässt die Datenbank für diese Rolle nicht (Test prüft die Antwort der Funktion, nicht nur die Anzeige); keine andere Station, kein anderes Heim.
5. **Kein Datenabfluss über die Antwort.** Für Stationsleitung und Mitarbeitende enthält die Antwort von `institution_plan` (und jeder Nachfolgefunktion) keine Zeile einer anderen Station und kein Personal, das nicht auf ihrer Station eingeteilt oder dort beheimatet ist. Nachweis: pgTAP auf die Rückgabe und ein Playwright-Test, der die Netzwerkantwort im Browser prüft.
6. **Personen anderer Stationen (PO-Entscheid für dieses Paket, fail closed; `lca` prüft im Gate):** Ist eine Person einer anderen Stammstation auf der Station der Stationsleitung eingeteilt, sieht die Stationsleitung nur diese Einteilung auf ihrer Station (Name, Dienst, Tag), nicht die Einteilungen dieser Person auf anderen Stationen und nicht deren Abwesenheitsart. Einteilen darf die Stationsleitung nur Personal ihrer Station. Stationsübergreifendes Einteilen bleibt bei der Heimleitung (spätere Liste, HEIM-ACL-F1).
7. **Zuordnung und Zugangsende.** Die Zuordnung Person → Rolle → Station wird nur von der Heimleitung gesetzt (oder für Staging per synthetischem Seed), ist auditiert (wer, wann, alt → neu) und endet mit dem bestehenden Zugangsende (LEAVE1): danach sieht die Person nichts mehr (pgTAP). Eine Person ohne Stationszuordnung sieht nichts (fail closed).
8. **Login mit Passwort.** Heimleitung, Stationsleitung und Mitarbeitende melden sich mit eigenem Konto und Passwort an (bestehender Auth-Weg der App). Auf `navora-staging` gibt es feste **synthetische** Testkonten für das Testheim, mindestens: Heimleitung, Stationsleitung Station A, Stationsleitung Station B, eine Mitarbeitende Station A. Kein Passwort im Klartext in Repository, PR, Issue, Kommentar, Job-Log, Chat oder Dokument. Die Übergabe der Zugangsdaten an den Founder geht über einen Weg ausserhalb von GitHub, den `eng` im PR beschreibt (ohne die Daten selbst); verschlüsselte Actions-Secrets wie die bestehenden `STAGING_SMOKE_PW_*` gelten als zulässig für die Tests (PO-Lesart, UNKNOWN bis zur Founder-Bestätigung; siehe Offene Fragen).
9. **Oberfläche.** Nach dem Login landet jede Rolle auf ihrer Ansicht; Kopfzeile zeigt Heim, Station (bei Stationsleitung und Mitarbeitenden) und Zeitraum. Für Mitarbeitende keine Schaltflächen, die schreiben würden. Bildschirmprüfung 390 px und 1440 px je Rolle (`ui-screenshots`). Neue Ansichten A/B/P aus FE-147 sind **nicht** Teil dieses Pakets.
10. **Staging.** Neuer `staging-smoke`-Pfad je neuer Rolle: Login → eigene Station sichtbar → fremde Station per direktem Aufruf abgelehnt; Mitarbeitende: kein Schreiben, «abwesend» ohne Art. Migrationen erreichen `navora-staging` nur über den `staging`-Job nach dem Merge.
11. **Abnahme.** `ci` grün auf dem Prüf-Head und dem Merge-Commit; `ci-repeat` 10/10 (`db`, `e2e`) im ADR-198-Fenster auf einem Commit, der den Merge enthält; Staging-Bericht von `eng` (Render-App-Commit, Datenbankversion, `staging-smoke`); danach `ABNAHMEAKTE.md`.

## Rules and their input class

Zugriffsregeln sind feste, prüfbare Regeln aus dem Founder-Entscheid FE-148 und dem PO-Entscheid Kriterium 6. Keine klinische Regel, keine Tarif- oder Rechtsregel. Synthetische Daten.

## AI leverage

Keine. Kein Modell, kein Test-Ersatz (Fake) für Zugriffsentscheide. D-35 Regel A unverändert.

## Integration (FE-136) — required for every planning package

Baut auf HEIM-DP (`/heim`, `institution_plan`, Einteilungen, Abwesenheiten, Monatsvorschlag, Mindestbesetzung) auf; ändert deren Verhalten für die Heimleitung nicht. Monatsvorschlag (Optimierer) und Lückenanfragen bleiben heimweit und nur der Heimleitung zugänglich.

## Gates

`cra` (Sicherheit der Berechtigungen und Planungsablauf; Mindestbesetzung bleibt unverändert geschützt), `lca` (Datenschutz: Datenminimierung je Rolle, Abwesenheit nur «abwesend», Personen anderer Stationen, Testkonten), `uxa` (Login, Rollenansichten 390/1440). `aia` nicht nötig (keine KI). Gate-Start durch `po` nach `Paket prüfbereit:` auf einem stabilen Head mit allen CI-Jobs grün (FE-089 (2), PO_MERGE_PROCESS §4a), ein Fenster, alle drei Rollen.

## Fixed residual list

Dieser Brief ist die feste Restliste (FE-089 (3)). Befunde nach dem Gate-Fenster gehen auf benannte Folgepunkte, ausser ein belegter wesentlicher Sicherheits-, Datenschutz- oder Funktionsfehler im vereinbarten Ablauf.

## Out of scope

Neue Ansichten A1/A2/A3/P1/P2 und «Zu erledigen» (FE-147, UX-Vorschlag über `po` mit `uxa`); A4-Ausdruck; native App; Selbstregistrierung und Passwort-Zurücksetzen per E-Mail; stationsübergreifendes Einteilen durch die Stationsleitung (HEIM-ACL-F1); Änderung der bestehenden Rollen `planner` und `viewer` (bleiben heimweit wie heute; HEIM-ACL-F2, Founder-Frage); reale Personen und Daten.

## Constraints and references

FE-148, FE-147, FE-142, FE-089, FE-105; Blueprint V3.2 §5.4 (keine Spalte für den Abwesenheitsgrund), FE-119; LEAVE1; TESTS 6 (vollständiges `create or replace` aus der Quelldatei je geänderter Funktion); ADR-198 (`ci-repeat`-Fenster). Nur synthetische Daten; keine echten Supabase-Projekte ausser `navora-staging` über den `staging`-Job.

## Vision check (FE-070 (7), kurz)

Mehr direkte Pflegezeit: Stationsleitung plant ohne Umweg über die Heimleitung. Kontinuität: unverändert. Einkommen: neutral. Teamautonomie: gestärkt (Station plant selbst). Administration: weniger Rückfragen. Patientensicherheit: Mindestbesetzung bleibt heimweit geschützt. Skalierung: Rollenmodell ist Voraussetzung für reale Heime (Phase B). Keine neue Hierarchie: die Stationsleitung erhält Rechte nur für ihre Station; keine zentrale Disposition.

## Open questions

- **Founder (UNKNOWN):** Gelten verschlüsselte GitHub-Actions-Secrets als zulässiger Ort für die Testpasswörter, oder meint «nie in GitHub» auch diese? Bis zur Antwort: wie bestehend `STAGING_SMOKE_PW_*`, nie im Klartext.
- **Founder (OPEN, HEIM-ACL-F2):** Sollen `planner` und `viewer` später ebenfalls auf Stationen beschränkt werden?
- **`lca` im Gate:** Sieht die Mitarbeitende auch die eigene Abwesenheit nur als «abwesend»? Dieses Paket: ja (Wortlaut Founder), fail closed.
- **`eng`:** kann eine Stationsleitung mehrere Stationen haben? Dieses Paket: genau die zugewiesene(n) Station(en) aus der Zuordnungstabelle; die Testkonten haben je eine.


## PO status 2026-12-04 15:39 (scheduled PO run; signal (d): HEIM-DP hand-over, `eng` on [#1994](https://github.com/Ivica1984/navora-mvp/issues/1994) 14:16 UTC: paths 19–21 green after the founder set the three accounts and secrets)

**`accepted`** for the simulation on the named integrated commit **`1d484f62`** (contains `8a7af69a`); gate «Simulation, synthetic data» (`ABNAHMEAKTE.md` §2).

| Criterion | Result | Evidence |
|---|---|---|
| 1–7 database restriction, roles, no data leak, other-station persons, assignment and access end | met | pgTAP matrix and Playwright network test in CI on the merged head; gates `cra`, `lca`, `uxa` clear on `4e93c14e`; merge `8a7af69a` (record on #2116) |
| 8 password login, synthetic accounts, no clear-text password | met | three station accounts created by the founder on `navora-staging` (FE-067), checked read-only by `eng` (14:16 UTC); passwords only as repository secrets set by the founder himself (FE-150 (7)(c) answers the open question: encrypted Actions secrets are the agreed place) |
| 9 views per role, 390/1440 | met | `ui-screenshots` in `ci` on the merged head and on `1d484f62` |
| 10 staging path per new role | met | paths 19, 20, 21 green in `staging-smoke` on `51b14c5f` (app code and migrations identical to `1d484f62`; `git diff` outside `docs/` only `ROADMAP.md`; database 20261021000205): push run [47293789482](https://github.com/Ivica1984/navora-mvp/actions/runs/47293789482) job 144912017274 «19 passed», `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`, paths 1–9, 11–18, 22 green, Render `51b14c5f` before and after; selected run [47351416921](https://github.com/Ivica1984/navora-mvp/actions/runs/47351416921) job 145104676020 «4 passed», paths 19, 20, 21 green, `FAILED_PATHS: 0`, `RERUN_OUTCOME: skipped`, Render `51b14c5f` before and after (raw logs read by `po` this run; FE-150 (7)(d)) |
| 11 acceptance | met | `ci` 47275289055 on `1d484f62` and 47293799599 on `51b14c5f` all jobs `success`; `ci-repeat` [47279289900](https://github.com/Ivica1984/navora-mvp/actions/runs/47279289900) on `1d484f62` (contains the merge), attempt 1, 22/22, window 07:10–07:33 Zurich; `db` ×10 «Files=205, Tests=8644», «Result: PASS»; `e2e` ×10 «298 passed», no failed/flaky/skipped (raw logs read by `po` at 08:39); earlier [47193194178](https://github.com/Ivica1984/navora-mvp/actions/runs/47193194178) on `7c0ab3ea`, 22/22 (read 2026-12-03 21:39) |

Staging writes of run 47351416921: three station grants and one absence, removed again in path 21 (log: «absence removed», three «revoke», HTTP 200). Named follow-ups, no slot: HEIM-ACL-F1, HEIM-ACL-F2 (founder), UXR-376 to UXR-379, UXR-384 (founder), UXR-385 (`lca`).

AI label: fixed access rules / fixed view logic and texts; no model; no test substitute; synthetic data only; D-35 rule A unchanged. PO did not run tests locally.
