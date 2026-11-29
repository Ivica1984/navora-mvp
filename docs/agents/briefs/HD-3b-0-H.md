---
id: HD-3b-0-H
title: Optimierer (synthetisch) — die beste gültige Dienstverteilung mathematisch suchen und gegen Greedy und Reparaturlauf messen
author: po
status: approved   # PO 2026-11-29 21:20 (PO-Live-Sitzung, Founder-Entscheid FE-141); Feature-Code erst nach dem Merge von HD-3b-0 (#1952, ein Paket im Bau, README-Regel 12); `eng` bestätigt den Vertrag per Kommentar (FE-138 (2)) und darf jetzt eine rote Probe öffnen
updated: 2026-11-29
---

# HD-3b-0-H — Optimierer (synthetisch)

Block: **HEIM-DP** (B2B-Modul 1, `/heim`). Founder: **FE-141** (sofort Vorschlag 3, mathematische Algorithmen, Heimleitung übersteuert später, Wahrscheinlichkeitsrechnung, Kern-Know-how, vorerst öffentlich), FE-134 (Benchmark vor jedem neuen Löser), FE-136 (Rangfolge, Integrationspflicht), FE-139. Messrahmen: HD-3b-0 (#1952, Kopf `5f27b070`, gemeldet 2026-11-29 19:52 UTC). Simulation, synthetische Daten. Codefakten stammen aus dem `eng`-Bereitbericht zu HD-3b-0; der PO hat sie nicht im Code geprüft.

## Problem

Der heutige Planvorschlag (`buildDraft`, Greedy) vergibt Dienste der Reihe nach und bessert nie nach. Der Reparaturlauf aus HD-3b-0 bessert nur um einen Schritt nach. Gemessen von `eng` in CI (Lauf 46301790198): Greedy erreicht in 167 von 200 synthetischen Probe-Fällen die bestmögliche Platzzahl, der Reparaturlauf in 172; im Probe-Fall §1 füllt der Reparaturlauf 6 von 7 möglichen Plätzen. Jeder vermeidbar offene Platz wird zu Handarbeit der Leitung oder zu einem externen Auftrag (Fremdpersonal, weniger Kontinuität). Der Founder hat entschieden, jetzt einen mathematischen Optimierer zu bauen (FE-141 (1)).

## Users and journey step

Planning, Heimleitung / Stationsleitung im simulierten Heim. In diesem Paket sieht niemand in `/heim` etwas Neues: der Optimierer ist ein dritter Kandidat im Messrahmen. Einschalten in `/heim`, mit manuellem Übersteuern durch die Heimleitung, folgt mit HD-3b (eigener Vertrag, FE-141 (2)).

## Outcome

Der Messbericht `bench:planner` zeigt je synthetischem Heim die Rangfolge-Werte von Greedy, Reparaturlauf und Optimierer, die Laufzeit, 0 Pflichtregelverstösse und eine Ausfall-Robustheit. Ist der Optimierer nicht besser, sagt der Bericht das, und nichts wird eingeschaltet.

## Scope

1. **Optimierer-Kandidat `optimizeDraft(input, rows)`:** sucht unter allen gültigen Verteilungen die lexikografisch beste nach der Rangfolge von HD-3b-0 (Ränge (1)–(7), unverändert). Das Verfahren wählt `eng` (WIE), zum Beispiel ganzzahlige lineare Optimierung (MILP) oder Constraint Programming, mit oder ohne Bibliothek. Bestehende Einteilungen bleiben fest. Er nutzt `planState` und `scoreDraft` aus HD-3b-0; die Pflichtregeln bleiben an einer Stelle, und jedes Ergebnis läuft durch `verifyDraft`.
2. **Rückfall:** Zeit- oder Iterationsgrenze, Fehler der Bibliothek oder ein Verstoss → Ergebnis ist der Reparaturlauf-Entwurf (sonst der Greedy-Entwurf), nie ein leerer oder halber Plan. Der Bericht nennt je Fall, ob der Rückfall griff und warum.
3. **Ausfall-Robustheit (FE-141 (3), Messgrösse, kein Optimierungsziel):** je Heim und Kandidat eine seeded Monte-Carlo-Simulation (feste Anzahl Szenarien, fester Seed): zufällige Ausfälle einzelner Personen an einzelnen Tagen mit **Beispielwahrscheinlichkeiten**, die im Fixture als «Beispielwert, keine Statistik» gekennzeichnet sind. Gemessen: erwartete Zahl der Plätze, die nach den Ausfällen offen sind, und wie viele davon eine nicht eingeteilte Person mit passender Stufe und freier Zeit füllen könnte. Nur Teamzahlen.
4. **Bericht:** `bench:planner` erweitert um den dritten Kandidaten, die Robustheit und die Laufzeit p50/p95 je Heim (Runner, beschriftet «GitHub-Runner, nicht Render»).
5. **Datenbank-Parität:** pgTAP wie in HD-3b-0 (generiert, mit Driftwächter): `institution_apply_draft` nimmt die Optimierer-Zeilen der drei Paritätsfälle mit 0 Ablehnungen an, einschliesslich des 7-Platz-Plans der Probe.
6. **Abhängigkeit, falls eine Bibliothek genutzt wird:** Name, Version, Lizenz, Bündelgrösse und Kaltstart auf Render (gemessen oder UNKNOWN) im Bereitbericht; keine Abhängigkeit mit Netzwerkzugriff zur Laufzeit; Lizenzprüfung durch `lca` im Gate.

## Acceptance criteria (positive und negative Tests)

- [ ] **Pflichtregeln:** `verifyDraft` = 0 für alle drei Kandidaten auf jeder Fixture und jedem der 200 Probe-Fälle.
- [ ] **Nie schlechter:** Optimierer-Tupel ≥ Reparaturlauf-Tupel ≥ Greedy-Tupel auf jeder Fixture (lexikografisch; Unit-Test).
- [ ] **Orakel:** auf den 200 Probe-Fällen erreicht der Optimierer die Platzzahl des erschöpfenden Orakels; jeder Fall, in dem nicht, wird im Bericht mit Grund genannt (Ziel 200/200, keine Merge-Bedingung für den Gewinn). Probe-Fall §1: 7 von 7.
- [ ] **Datenbank:** pgTAP: 0 Ablehnungen für die Optimierer-Zeilen der Paritätsfälle; Audit-Zeile und LEAVE1 unverändert; Driftwächter rot bei Abweichung (`db`-Job).
- [ ] **Determinismus:** identische Zeilen über 10 Läufe je Fixture (gleiche Eingabe, gleicher Seed).
- [ ] **Rückfall (negativ):** erzwungene Zeitgrenze, erzwungener Bibliotheksfehler, erzwungener Verstoss, ungültige Eingabe → genau der Reparaturlauf- bzw. Greedy-Entwurf.
- [ ] **Robustheit:** Bericht nennt je Heim und Kandidat die zwei Robustheitszahlen; gleicher Seed → gleiche Zahlen; die Beispielwahrscheinlichkeiten sind im Fixture als Beispielwert gekennzeichnet.
- [ ] **Datenschutz (negativ):** Ausgabe von `optimizeDraft`, `scoreDraft`, Robustheit und Bericht enthält keine `staff_id`, keinen Namen und keinen Personenwert (AUT-255; FE-136 (13)).
- [ ] **Laufzeit:** Optimierer p95 ≤ 5 s auf der 60-Personen-Fixture (Runner); sonst greift der Rückfall, und der Bericht nennt es.
- [ ] **Unverändert (negativ):** keine Datei unter `src/app` ruft `optimizeDraft`; keine Migration, keine RLS-, Grant- oder Funktionsänderung, keine UI-Änderung.

## Rules and their input class

Keine neue Planungs-, Arbeitszeit- oder klinische Regel. Die Rangfolge ist die Messdefinition von HD-3b-0 (PO-Standard für die Simulation, FE-137 (1)), Eingabeklasse *Einsatz-/Dienstplanfakt*. «HF-kritisch» bleibt UNKNOWN beim Clinical Owner (D-27, CGR-295). Die Ausfallwahrscheinlichkeiten sind Beispielwerte (Testsubstitut), keine Regel und keine Aussage über reale Personen.

## AI leverage

1. **Remove:** vermeidbar offene Plätze und die Handarbeit, sie zu füllen.
2. **Rules:** Pflichtregeln deterministisch (`verifyDraft`, Datenbank).
3. **Monitor:** der Messbericht in CI bei jeder Planer-Änderung.
4. **AI prepares:** kein KI-Modell. Mathematische Optimierung und eine seeded Simulation, deterministisch.
5. **Human reviews / 6. decides / 7. signs:** in diesem Paket nicht berührt (keine UI); mit HD-3b prüft und übernimmt die Heimleitung den Vorschlag und kann ihn übersteuern (FE-141 (2)).

KI-Kennzeichnung: feste, prüfbare Regeln plus mathematische Optimierung; Ausfallwahrscheinlichkeiten = Testsubstitut; kein Modell angeschlossen. Gate: D-35 Stufe 0, synthetische Daten. Der Optimierer darf nie eine Pflichtregel verletzen und nie eine Person bewerten.

## Integration (FE-136)

1. Views: alle unverändert (Messpaket).
2. Shared records: liest dieselben Eingaben wie `buildDraft`; schreibt nichts in die Datenbank ausser in der pgTAP-Test-Transaktion (Rollback).
3. Downstream workflows: keine.
4. Notifications und Audit: keine neuen; ehrliche Grenze «keine Benachrichtigung».
5. Schutz: `verifyDraft`; `institution_apply_draft` prüft jede Zeile unter Zellsperre wie bisher.
6. Staging-Pfad: keiner (keine Produktänderung); Staging nur als Regression.

## Out of scope

- Einschalten in `/heim`, Anzeige des Plans, manuelles Übersteuern durch die Heimleitung: **HD-3b** (FE-141 (2)). Pflichtfragen dort: jede Hand-Änderung protokolliert; die Datenbank prüft die Pflichtregeln weiter; ob ein Übersteuern einer Pflichtregel erlaubt sein soll, ist eine eigene Frage an `cra` und den Founder (D-27).
- Optimierungsziel aus Ausfallwahrscheinlichkeiten (robuste Planung): Folgepunkt **HD-3b-0-P**, nach der Messung.
- Schutz des Optimierer-Kerns als Geschäftsgeheimnis: **GEHEIM-1** (Founder); bis dahin wird öffentlich gebaut (FE-141 (4)).
- Reale Personen, reale Ausfallstatistiken, jede KI-Schnittstelle.

### PO amendment 2026-11-29 21:49 (vor dem Bau; HD-3b-0 gemergt, `9764b171`)

Vor dem ersten Feature-Commit übernimmt der PO diese Gate-Eingaben in die Abnahmekriterien (Bericht und Determinismus; keine neue Regel, keine klinische Gewichtung):

- [ ] **AUT-261 (Determinismus unter Grenze):** ein Thread, fester Solver-Seed; eine deterministische Arbeitsgrenze (Knoten oder Iterationen) entscheidet den Abbruch, die Uhr ist nur Sicherheitsnetz (wie `repairDraft`); fester Gleichstandsbrecher unter gleich guten Lösungen. Test: 10 identische Läufe auf `home-60` mit Standardgrenzen und ein Test nur mit erzwungener Arbeitsgrenze.
- [ ] **AUT-262 (Datenschutz, negativ):** die Beispiel-Ausfallwahrscheinlichkeit hängt an Tag oder Dienstklasse oder ist eine globale Beispielrate, **nie ein Feld je Person**. Test: das Fixture-Schema hat kein personenbezogenes Wahrscheinlichkeitsfeld; die Robustheitsausgabe enthält nur Teamzahlen.
- [ ] **AUT-263:** der Zufallsgenerator liegt im Repository und ist geseedet; ein Wächtertest prüft, dass `Math.random` und `Date.now` im Ergebnispfad von `optimizeDraft` und der Robustheit nicht vorkommen (nur im Sicherheitsnetz).
- [ ] **CGR-299 (1) und AUT-264 (Bericht):** `bench:planner` nennt je Heim und Kandidat Rang (1) **je Dienstklasse** sowie für die Gruppe «nicht messbar» zwei Teamsummen (geplante Minuten, unbeliebte Dienste); keine `staff_id` (AUT-255), vom Datenschutztest abgedeckt.

CGR-299 (2) (kein Kandidat gilt als «besser», wenn er fehlende Qualifikationsplätze in einer Dienstklasse erhöht, oder die Klasse wird vor «übernehmen» genannt) ist Vertragseingabe für **HD-3b**, nicht für dieses Paket. Die klinische Gewichtung je Dienstklasse bleibt UNKNOWN beim Clinical Owner (D-27). Der AIA-Hinweis zum automatisch protokollierten Übersteuern geht ebenfalls an HD-3b.

## Fixed residual list (BK BUILD PHASE 3)

Das Paket schliesst gegen die Abnahmekriterien oben. Neue Befunde im Gate werden benannte Folgepunkte, ausser ein dokumentierter, wesentlicher Sicherheits-, Datenschutz- oder Funktionsfehler im vereinbarten Ablauf.

## Gates

- **`cra`:** keine klinische Bezeichnung in Rangfolge oder Robustheit; Fixtures und Beispielwahrscheinlichkeiten erfinden keine klinische Regel.
- **`aia`:** Determinismus, Rückfall, KI-Kennzeichnung, keine Personenwerte, Seed der Simulation.
- **`lca`:** nur wenn eine Bibliothek dazukommt: Lizenz und Weitergabe. Die Frage «Geschäftsgeheimnis gegen Informationspflichten» (FE-141 (4)) ist keine Merge-Bedingung dieses Pakets.
- Kein `uxa` (keine UI).

## Constraints and references

FE-134, FE-136, FE-137, FE-138, FE-139, FE-140, FE-141; `briefs/HD-3b-0.md`; ADR-234; D-27, D-35; README-Regel 12; PO_MERGE_PROCESS §4, §4a.

## Open questions for engineering

1. Welches Verfahren und welche Bibliothek schlägt `eng` vor (Lizenz, Grösse, Laufzeit in Node auf Render), und gibt es eine Variante ohne neue Abhängigkeit?
2. Reicht 5 s p95 auf dem 60-Personen-Heim für eine exakte Lösung, oder braucht es eine Zeitgrenze mit bester bisher gefundener gültiger Lösung (dann: ist das Ergebnis trotzdem deterministisch)?
3. Schätzung in Läufen; kann die Probe-Infrastruktur aus #1922 und HD-3b-0 unverändert weiterverwendet werden?
