# HEIM-DP-R — Restumfang HEIM-DP nach FE-144 (sechs benannte Punkte)

**Status:** PO approved 2026-12-01 17:39 (geplanter PO-Lauf, Signal (e) Founder-Klarstellung [#1994 7316533602](https://github.com/Ivica1984/navora-mvp/issues/1994#issuecomment-7316533602), FE-144). Block HEIM-DP (FE-142). Gate «Simulation, synthetische Daten». Eigentümer: `po` (WAS, WARUM, WANN); `eng` (WIE). Prüfende Rollen je Punkt siehe unten.

**Bindende Rahmen (Founder, FE-144, unverändert aus FE-089, FE-105, FE-142):** Die Punkte R1 bis R6 werden **nacheinander** abgearbeitet, **ein Paket = ein eigener überschaubarer PR** (Branch `feature/`, `fix/`), mit vollständigen CI-, Gate-, `ci-repeat`- und Staging-Prüfungen auf dem jeweiligen Commit. Kein Test wird ausgelassen, abgeschwächt oder als bestanden gemeldet, wenn er nicht lief; unbekannte Ursachen heissen UNKNOWN, Blockaden BLOCKED. Nur synthetische Daten, auch auf `navora-staging`. Jeder Test, der auf Staging speichert oder ändert, nennt vorher **Setup, erwartetes Ergebnis und Rücksetzverfahren**. Gemergt heisst nicht abgenommen. Braucht ein Punkt eine neue Founder-Entscheidung, wird **nur dieser Punkt** pausiert; die übrigen gehen weiter. Keine weiteren Folgepunkte stillschweigend in HEIM-DP; neue Befunde gehen auf die spätere Liste, ausser ein konkreter Sicherheits-, Datenschutz- oder Kernfunktionsfehler verhindert den Abschluss: dann Befund mit Beleg an den Founder (über `po`).

**Vorab (Founder, FE-144 letzter Absatz):** «zuerst den bereits laufenden Staging-Test für #2017 beenden und den versprochenen Staging-Bericht dazu veröffentlichen». Stand laut Repository: der Staging-Bericht HD-3b-F-MONAT liegt vor ([7313832294](https://github.com/Ivica1984/navora-mvp/pull/2017#issuecomment-7313832294), `staging-smoke` 46658969812 «16 passed», Pfad 16: Monat vorgeschlagen, gespeichert, nach Tag gruppiert, nichts übernommen); der `ci-repeat`-Nachweis ebenfalls ([7316392291](https://github.com/Ivica1984/navora-mvp/pull/2017#issuecomment-7316392291)). `eng` bestätigt auf #2017 in einem Satz, ob damit der laufende Test beendet ist oder was noch fehlt, bevor R1 beginnt.

## Problem

HEIM-DP sollte nach FE-143 mit drei Paketen enden; der Founder will vor seinem Abschluss sechs benannte Lücken geschlossen haben: ein auf Staging nicht vorgeführter Teil des Monatsablaufs, eine Umgehung der Bestätigung beim Senken der Mindestbesetzung über die Datenbankschnittstelle, ein falscher Bestätigungstext, offene Text- und Prüfbefunde, eine Lücke im Schutztest des Messpakets und ein unklar roter Staging-Pfad.

## Users and journey step

Heim- oder Wohnbereichsleitung in `/heim` (B2B-Modul 1, FE-114: die Leitung bestätigt), Schritt Planung. Pflegefachperson in `/team` und `/field` nur über bestehende Pfade (R6). Founder als Prüfer auf `navora-staging`.

## Outcome

Die Leitung kann den ganzen Monatsablauf (vorschlagen, einzelne Zeilen ändern, übernehmen) auf Staging nachvollziehen; eine Mindestbesetzung sinkt auf keinem Weg ohne die vorgesehene Bestätigung; jeder Text sagt, was die App tut; der Founder bekommt eine verlässliche Rundgang-Anleitung.

## Acceptance criteria

### R1 HD-3b-F-MONAT-STG — Monatsübernahme auf Staging nachgewiesen (Bezug #2017, ABNAHMEAKTE «Bekannte Grenzen»)
- **Vorher dokumentiert (im PR):** welcher synthetische Monat und welches Beispielheim, was auf Staging gespeichert wird (Vorschlag, geänderte Zeile, übernommene Zuweisungen), wie der Zustand zurückgesetzt wird (z. B. Plan entfernen wie in Pfad 8 und 13) und wie geprüft wird, dass nach dem Rücksetzen nichts übrig ist.
- Positiv: neuer `staging-smoke`-Pfad: Monat vorschlagen → eine Zeile von Hand ändern → übernehmen → Monatsansicht zeigt die geänderte Zeile und die übernommenen Dienste → Rücksetzen → Monatsansicht wieder ohne diese Dienste.
- Negativ: ein älterer, überlappender Vorschlag wird auch auf Staging abgelehnt, nichts geschrieben (bestehende Regel aus 0199); ein Rücksetz-Fehler macht den Pfad rot (nicht stillschweigend grün).
- Prüfung: `uxa` nur, wenn sich ein Bildschirm ändert; sonst kein Gate (Testpaket). Nachweis: `staging-smoke` grün auf dem Merge-Commit oder einem späteren Commit, der ihn enthält.
- **PO-Ergänzung 2026-12-01 20:39 (Signal (d), kein neuer Vertrag):** #2057 gemergt (`2a191d38`), `staging-smoke` rot an Pfad 18 auf `2a191d38` (46717723745) und `98566024` (46721240050); Ursache laut `eng` ([7323172441](https://github.com/Ivica1984/navora-mvp/pull/2057#issuecomment-7323172441)): Testpfad setzt voraus, dass eine Monatszeile eine andere Person anbietet; auf Staging bietet keine Zeile eine an (vom PO nicht im Code geprüft). **Entscheid PO (WAS), Variante (a)** ([7323236565](https://github.com/Ivica1984/navora-mvp/pull/2057#issuecomment-7323236565)): eigener PR `fix/hd-3b-f-monat-stg-path18`, nur Testdateien. Bietet eine Zeile eine andere Person an, läuft der Personenwechsel wie vereinbart; sonst wird eine Zeile auf «— Dienst entfernen —» gesetzt (wie Pfad 13) und geprüft: «1 Zeile von Hand geändert», übrige übernommene Dienste im Monatsraster, entfernte Zeile nicht im Raster; das Protokoll nennt den gelaufenen Fall. Das erfüllt «eine Zeile von Hand ändern» und ist keine Abschwächung. Negativprüfung (0199) und Rücksetzen unverändert; der PR sagt, ob gespeicherte Vorschläge (A und B aus den abgebrochenen Läufen) als Rückstand gelten und wie sie über die App-Wege entfernt werden, und wie die Setup-Schleife begrenzt bleibt. Kein Gate (Testpaket). Der Fix ist Teil von R1 und wird vor R2 gemergt. Nachweis unverändert. Folgepunkt **STG-SMK-P18-SWAP** (garantierter Personenwechsel auf Staging mit synthetischer Reservekapazität) → spätere Liste, keine Merge-Bedingung.

### R2 CGR-315 — Mindestbesetzung sinkt serverseitig nie ohne Bestätigung (Bezug HD-3c-0-S1 #2044, FE-143 14:10)
- Heute (laut `cra` auf #2044, vom PO nicht selbst geprüft): ein direkter `authenticated`-Aufruf ohne die neuen Argumente senkt in einem Schritt, nur protokolliert. Eine reine Protokollierung genügt dem Founder nicht.
- Positiv: Senken nur mit der vorgesehenen Bestätigung (erwarteter Vorwert und ausdrückliches Senken) auf **jedem** Weg (Formular, Notiz, direkter Aufruf); Erhöhen und gleicher Wert unverändert wie heute; Audit-Zeile wie heute.
- Negativ (pgTAP, rot vor der Änderung, grün danach): direkter Aufruf ohne Bestätigung, der senken würde → abgelehnt, nichts geschrieben, kein Audit-Eintrag «gesenkt»; falscher Vorwert → `stale`, nichts geschrieben; fremdes Heim → abgelehnt wie heute (RLS und Rechte unverändert).
- Wo die Regel serverseitig durchgesetzt wird, entscheidet `eng` (WIE) und schreibt es in den PR. Keine Abschwächung von Rechten, Audit oder bestehenden Regeln.
- Gates: `cra` (Pflicht), `uxa` (wenn sich ein Text oder Bildschirm ändert).

### R3 UXR-369 — Text «ab dem nächsten Vorschlag» stimmt nicht mit dem Verhalten überein
- **PO-Lesart des freigegebenen Vertrags:** Brief HD-3c-0, Kriterium 3: «eine bestätigte Regel wirkt im nächsten Vorschlag wie heute eine Formularregel». Eine Formularregel gilt heute sofort für jeden angezeigten Tag (`institution_plan.sql` liest die Regel live, laut `uxa` 15:42). Beabsichtigt ist damit das heutige Verhalten («gilt sofort, auch im nächsten Vorschlag»); falsch ist der Text in `rule_lowered`, `note_confirmed`, `note_lowered`. Der Founder kann diese Lesart auf #1994 korrigieren; dann pausiert nur R3.
- Positiv: neuer fester Wortlaut sagt, dass die Regel ab sofort an jedem Tag gilt und schon übernommene Dienste nicht verändert werden (sofern das so ist; `eng` belegt es); Unit-Test prüft den Wortlaut.
- Negativ: kein Text verspricht eine Wirkung, die der Code nicht hat (Test gegen das Verhalten, nicht nur gegen den String).
- Wortlaut: Vorschlag `eng`, Bestätigung `cra` (klinische Aussage) und `uxa` (Verständlichkeit). Der PO erfindet keinen Wortlaut.

### R4 HD-TXT-F4 — offene Text- und Prüfbefunde aus HD-3b/HD-3c
- Umfang genau die benannten Befunde: CGR-312, CGR-313, CGR-314, UXR-361, UXR-365, UXR-366, UXR-367, UXR-368, AUT-291, AUT-292 und die `cra`-Kleinigkeiten auf #2017. Kein weiterer Befund ohne Founder.
- Je Befund im PR: Quelle (Kommentar-Link), Änderung, Test. Befund ohne eindeutigen Vertrag: vor dem Code die offene Frage an `po` (FE-144).
- Gates: `uxa`, `cra`; `aia` bei AUT-291/292.

### R5 HD-3b-0-P-G — Schutztest: nichts unter `src/` steuert den Plan über die Robustheitsmessung (FE-143 (1))
- Positiv/negativ: ein Test schlägt fehl, wenn eine Datei unter `src/` (ausser `home-plan/robustness` selbst und Tests) `home-plan/robustness` importiert; heute deckt der Test nur `src/app` ab. Der Test ist rot gegen eine absichtlich eingefügte Probe-Zeile (nur im Probe-Commit, nicht gemergt) und grün ohne.
- Kein Gate nötig (Testpaket), ausser `aia` will es sehen.

### R6 STG-SMK-P9-DIAG — roter Staging-Pfad 9 erklärbar machen (Vorschlag `eng` 2026-12-01 14:24)
- Nur Testdatei: der Smoke liest bei Pfad 9 die sichtbare Fehlermeldung (`shift-offer-error`) und wartet auf den aktiven Knopf, bevor er übernimmt; ein roter Lauf nennt danach die Ursache im Protokoll statt nur «Neues Angebot».
- Keine Prüfung wird gelockert, kein Pfad übersprungen, kein Timeout nur verlängert, um grün zu werden.
- **Offen für den Founder (FE-144 Befund, nicht stillschweigend aufgenommen):** heute rot ohne Codeänderung in diesen Pfaden: Pfad 8 (Zeitüberschreitung beim Entfernen, `eb6d1377`, Lauf 46682032481), Pfad 9 (Wiederholung desselben Laufs nach Render-Wechsel), Pfad 16 (Monatsvorschlag kam nicht zurück, `7e67835f`, Lauf 46687215147 Versuch 1), Pfad 5 (Auftragszusammenfassung nicht gefunden, derselbe Lauf, Versuch 2). Beleg `eng` ([7318236817](https://github.com/Ivica1984/navora-mvp/pull/2044#issuecomment-7318236817), [7318270262](https://github.com/Ivica1984/navora-mvp/pull/2044#issuecomment-7318270262)): bei Pfad 16 wurde der Monatsvorschlag auf Staging gespeichert (ca. 8.7 s nach dem Klick), die Antwort kam nicht innerhalb der 20 s Wartezeit des Smokes; Hypothese H2 «Server-Aktion antwortet zu spät oder geht unter Last verloren», Ursache UNKNOWN ohne Render-Protokolle; dasselbe Muster schon vor dem Merge (46672905258, Pfad 8). Da Pfad 17 (HD-3c-0-S1) deshalb auf Staging noch nie lief, blockiert der Befund die Abnahme von HD-3c-0-S1 und den Abschluss. **PO-Vorschlag an den Founder:** R6 umfasst die Diagnose aller wechselnd roten Pfade (5, 8, 9, 16) nach den `eng`-Vorschlägen STG-SMK-ACTION-WAIT (Smoke wartet auf die Antwort der Server-Aktion und schreibt ihre Dauer ins Protokoll; Prüfungen unverändert) und HD-PERF-MONAT (Serverzeit der Monatsantwort protokollieren), und R6 rückt vor R1, weil ohne verlässlichen Smoke kein Staging-Nachweis von R1 bis R5 gelingt. Ohne Founder-Antwort bleibt R6 bei Pfad 9 und an sechster Stelle.

### Abschluss HEIM-DP (FE-144)
- R1 bis R6 gemergt, ihre Gates `clear`, `ci` grün auf dem Merge-Commit, `ci-repeat` 10/10 auf einem Commit, der sie enthält, Abnahme durch `po` in `ABNAHMEAKTE.md`.
- `staging-smoke` auf `recovery/main` durchgängig grün über alle Pfade auf einem benannten Commit (ein erlaubter Neustart nur nach bewiesenem Render-Wechsel, wie heute im Workflow).
- Danach schreibt `po` mit `eng` die Rundgang-Anleitung für den Founder (Klickpfad, App-Commit, Datenbankversion, Grenzen). Die persönliche Prüfung des Founders und die PO-Abnahme bleiben erforderlich.

## Rules and their input class

R2 und R3 betreffen die schon bestätigte Regel «Senken nur mit Bestätigung» (FE-143, HD-3c-0-S1): feste Regel, Eingabe der Heimleitung. Keine neue klinische Regel; Mindestbesetzungswerte bleiben Eingabe des Heims. R1, R5, R6 sind Test- und Nachweispakete.

## AI leverage

Keine. Begründung: Durchsetzung einer bestätigten Regel, Texte und Tests; KI würde hier nichts entlasten. Der Monatsvorschlag bleibt der gespeicherte mathematische Vorschlag (fester Algorithmus, «Vorschlag laut App»), kein KI-Modell. D-35 Regel A unverändert.

## Integration (FE-136) — required for every planning package

Keine neue Ansicht. R1 nutzt die bestehende Monatsansicht und Übernahme in `/heim`; R2 die bestehende Regel-Schnittstelle; R3 die bestehenden Meldungen in `src/features/home-plan/rules.ts`.

## Out of scope

HD-3c-0-F1-Rest, HD-3d-0-F1/F2, AUT-289, AUT-294, UXR-370 (zurückgezogen), UXR-356, CGR-308 (c), CR-279, FIELD-ERR-F2-T1, CI-PW-CACHE, AI1-F1, INTAKE-E2E, FIELD-ERR-F3, BK-d, BK-g, die Plattform-/Domain-Bestandsaufnahme #2052 (erst nach HEIM-DP). Reale Personen und Daten.

## Constraints and references

FE-089, FE-105, FE-142, FE-143, FE-144; Brief HD-3c-0, HD-3b; `ABNAHMEAKTE.md` HD-3b-F1/F-MONAT, HD-3b-0-P; `cra` CGR-315 und `uxa` UXR-369 auf #2044. Blueprint V3.2, Handbuch V2.2.

## Open questions for engineering

1. R1: Wie lässt sich der Monat auf Staging sicher und vollständig zurücksetzen, ohne andere Smoke-Pfade zu stören (gleiches Beispielheim)?
2. R2: An welcher Stelle (Funktion, Rechte, Trigger) wird «kein Senken ohne Bestätigung» für jeden Aufrufer durchgesetzt, und wer ruft die alte Signatur heute noch auf?
3. R3: Bleiben schon übernommene Dienste nach dem Senken unverändert? (Bestimmt den Wortlaut.)

## PO-Abnahme 2026-12-02 09:39 (geplanter PO-Lauf, Signal (d): `ci-repeat` 10/10 von `eng` auf [#2073](https://github.com/Ivica1984/navora-mvp/pull/2073), 08:33 UTC)

**PO-Status: `accepted`** für die Simulation auf dem benannten integrierten Commit `6a93445e` (Gate «Simulation, synthetische Daten»). Der Abschluss von HEIM-DP verlangt zusätzlich den Founder-Rundgang ([`HEIM-DP_RUNDGANG.md`](../../product/HEIM-DP_RUNDGANG.md)). Der PO hat keine Tests lokal ausgeführt; alle Belege sind Check-Runs, Rohprotokolle und git. Einzelheiten: `docs/product/ABNAHMEAKTE.md` §2 «HEIM-DP-R».

| Kriterium | Ergebnis | Beleg |
|---|---|---|
| R1 Monatsübernahme auf Staging (positiv, negativ 0199, Rücksetzen) | erfüllt | #2057 → `2a191d38`, R1-Fix #2065 → `36c3e06c`; `staging-smoke` Pfad 18 grün (46818888367 auf `578e2695` nach erlaubtem Neustart bei Render-Wechsel; 46826615323 Versuch 2 auf `5da9971c`) |
| R2 CGR-315 kein Senken ohne Bestätigung auf jedem Weg | erfüllt (CI; im Browser nicht ausführbar) | #2062 → `578e2695`, Migration 0201 auf `navora-staging` (`staging-version` 46835901700 «match 20261021000201»); pgTAP 201 in jedem `db`-Lauf von `ci-repeat` 46838974122; `cra-gate` clear `4d1d8ee8` |
| R3 UXR-369 Wortlaut entspricht dem Verhalten | erfüllt | #2070 → `6a699b47`; `cra`, `uxa` clear `6430fec8`; Text «gilt ab sofort an jedem Tag» in `src/features/home-plan/rules.ts`; Pfad 17 grün |
| R4 HD-TXT-F4 benannte Befunde | erfüllt | #2072 → `4016b215`; `cra`, `uxa`, `aia` clear `a2a89687`; Pfad 18 zeigt den R4-Text |
| R5 Schutztest `home-plan/robustness` | erfüllt | #2073 → `5da9971c`; `tests/unit/heim-dp-r5-robustness-guard.test.ts`; `aia` Review 126/128 AUT-295 erfüllt |
| R6 roter Pfad nennt die Ursache | erfüllt | #2069 → `b27d2f58`, #2089, #2092; Smoke-Protokolle nennen die Ursache (z. B. `57014` bei 46826615323 Versuch 1) |
| `ci` grün auf den Merge-Commits | erfüllt | Merge- und Post-Merge-Einträge 2026-12-01 23:39 bis 2026-12-02 08:39; `ci` 46835901568 auf `6a93445e` `success` |
| `ci-repeat` 10/10 auf einem Commit mit R1–R6 | erfüllt | 46838974122 auf `6a93445e`, 22/22, Fenster 09:11–09:29; `db` ×10 «Files=198, Tests=8331 … PASS», `e2e` ×10 «287 passed», 0 skipped/flaky |
| `staging-smoke` über alle Pfade auf einem benannten Commit | erfüllt | 46818888367 auf `578e2695` (einziger Neustart nach bewiesenem Render-Wechsel); Laufzeitcode bis `6a93445e` unverändert (git) |
| Rundgang-Anleitung `po` mit `eng` | erfüllt | `docs/product/HEIM-DP_RUNDGANG.md` (aus `eng`-Entwurf #2107) |
| Persönliche Prüfung des Founders | **OPEN** | Rückmeldung auf #1994 |
