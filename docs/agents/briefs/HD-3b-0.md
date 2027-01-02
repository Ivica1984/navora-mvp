---
id: HD-3b-0
title: Löser-Benchmark (synthetisch) — messen, ob ein besserer Entwurf unter denselben Pflichtregeln möglich ist
author: po
status: approved   # PO 2026-11-29 16:48 (PO-Live-Sitzung, Founder-Freigabe FE-139); Bau erst nach dem Merge von FIELD-ERR-F1 (#1944, ein Paket im Bau, README-Regel 12) und der `eng`-Vertragsbestätigung per Kommentar (FE-138 (2))
updated: 2026-11-29
---

# HD-3b-0 — Löser-Benchmark (synthetisch)

Block: **HEIM-DP** (B2B-Modul 1, `/heim`). Founder: FE-134 (Richtung, Benchmark vor jedem neuen Löser), FE-136 (Rangfolge (6), (7); Integrationspflicht), FE-139 (Freigabe). Eingaben: ADR-234 DRAFT mit Nachtrag 11:20 (`eng`, `docs/engineering/DECISIONS.md`), rote Probe [#1922](https://github.com/Ivica1984/navora-mvp/pull/1922), `eng`-Position [7254269457](https://github.com/Ivica1984/navora-mvp/pull/1922#issuecomment-7254269457) (AUT-253, AUT-254, AUT-255, CGR-295). Simulation, synthetische Daten. Codefakten stammen aus ADR-234 und der Probe; der PO hat sie nicht im Code geprüft.

## Problem

Der Planvorschlag im Heim (`buildDraft`, HD-3a) ist ein schrittweiser Greedy. Die Probe #1922 zeigt (IMPLEMENTED als roter Test, lokal von `eng` gelaufen): in 33 von 200 kleinen synthetischen Fällen lässt er einen Platz offen, den ein Plan unter denselben Pflichtregeln füllt (31 davon um genau einen Platz). Jeder offene Platz wird später zu Handarbeit der Leitung oder zu einem externen Auftrag. Ob ein anderer Rechenweg das messbar verbessert, ohne eine einzige Pflichtregel zu verletzen, ist heute UNKNOWN. FE-134 erlaubt einen neuen Löser nur nach diesem Nachweis.

## Users and journey step

Planning (Heimleitung / Stationsleitung im simulierten Heim). In HD-3b-0 sieht niemand etwas Neues: es ist ein Messpaket. Nutzen erst mit HD-3b (eigener Vertrag), wenn der Nachweis gelingt.

## Outcome

Ein reproduzierbarer Messbericht in CI zeigt je synthetischem Testheim die Rangfolge-Werte von Greedy und Kandidat, die Laufzeit und 0 Pflichtregelverstösse. Gewinnt der Kandidat nicht, bleibt der Greedy: das ist ein gültiges Ergebnis.

## Scope

1. **`planState` (Refactor ohne Verhaltensänderung):** der Personenzustand, den `blockFor` liest, wird aus `(input, rows)` aufgebaut, von Greedy und Kandidat gemeinsam genutzt. Die Regeln bleiben an einer Stelle.
2. **`scoreDraft(input, rows)`:** reine Funktion, gibt das Tupel der Rangfolge (Definitionen unten) und nur Teamzahlen zurück.
3. **Kandidat 1: `repairDraft(input, rows)`** ohne neue Abhängigkeit (ADR-234-Nachtrag): Hinzufügen, Verschieben, Tausch zweier Personen; feste Reihenfolge, first-improvement, Iterationsgrenze; ein Schritt bleibt nur, wenn jede geänderte Zeile erlaubt ist und das Tupel strikt besser wird. Bestehende Einteilungen bleiben fest.
4. **Fixtures:** drei synthetische Heime (8, 20, 60 Personen; ein Monat; Früh, Spät, Nacht, geteilt; Absenzen; Pensum und Monatssoll; Wünsche; bestehende Einteilungen; ein Monat mit Zeitumstellung), einmal mit Seed erzeugt und als JSON eingecheckt; jeder Wert als «Beispielwert» gekennzeichnet; Vokabular aus dem bestehenden Seed. Dazu die 200 Probe-Fälle aus #1922 mit dem erschöpfenden Orakel.
5. **Datenbank-Parität (AUT-254):** Generator → eine pgTAP-Datei, die `public.institution_apply_draft` mit den Kandidatenzeilen aufruft und 0 Ablehnungen erwartet (Fälle: 7-Platz-Plan der Probe, ein 20-Personen-Monat, ein Monat mit Zeitumstellung); Vitest-Driftwächter vergleicht die eingecheckte SQL mit der Generatorausgabe. Alles in der Test-Transaktion (Rollback).
6. **Bericht:** `npm run bench:planner` schreibt Tupel, Laufzeit und Orakel-Vergleich je Fixture als JSON-Artefakt in CI, Laufzeit beschriftet «GitHub-Runner, nicht Render».

## Messdefinitionen der Rangfolge (PO-Standard für die Simulation, FE-137 (1))

Lexikografisch, nur unter vollständig gültigen Plänen (`verifyDraft` = 0). Diese Definitionen sind **Messgrössen für den synthetischen Vergleich, keine Planungs-, Arbeitszeit- oder klinische Regel**; sie gelten nicht für reale Personen und werden vor HD-3b erneut vorgelegt (Founder kann jede ändern).

| Rang | Messgrösse | Richtung | Eingabeklasse |
|---|---|---|---|
| (1) | **Lücken nach fehlender Qualifikationsstufe, gezählt in Plätzen** (Σ fehlende Plätze je Zelle: Bedarf der Stufe − vorhanden − externer Auftrag dieser Stufe − Entwurfszeilen genau dieser Stufe; gleiche Stufe, keine Hierarchie). «HF-kritisch» bleibt UNKNOWN beim Clinical Owner (D-27, CGR-295) | weniger | Einsatz-/Dienstplanfakt |
| (2) | offene Plätze gesamt | weniger | Einsatz-/Dienstplanfakt |
| (3) | Σ über Personen mit Monatssoll von \|geplante − Soll-Minuten\| im Monat; Personen ohne Monatssoll werden als Anzahl «nicht messbar» berichtet, nicht geschätzt | weniger | Einsatz-/Dienstplanfakt |
| (4) | Spannweite (max − min) der unbeliebten Dienste je 100 % Pensum über die Personen; unbeliebt = Nacht, Samstag oder Sonntag (Zürcher Arbeitsdatum), geteilt; ein Dienst zählt einmal, auch wenn er mehrere Merkmale hat | kleiner | Einsatz-/Dienstplanfakt |
| (5) | Zellen mit externem Auftrag | weniger | Einsatz-/Dienstplanfakt |
| (6) | geänderte Zeilen gegen den zuletzt kommunizierten Plan: **UNKNOWN** in HD-3b-0 (Plan-Lebenszyklus FE-136 (2) fehlt); bestehende Einteilungen sind fest, also 0 per Bau | — | — |
| (7) | erfüllte Wünsche (`WishSummary.met`) | mehr | Einsatz-/Dienstplanfakt |

Werte je Person werden nur innerhalb von `scoreDraft` verwendet und nie ausgegeben (AUT-255; FE-136 (13): keine Bewertung einzelner Mitarbeitender).

## Acceptance criteria (positive und negative Tests)

- [ ] **Pflichtregeln:** auf jeder Fixture und jedem der 200 Probe-Fälle `verifyDraft` = 0 für Greedy und Kandidat (Unit, `app`-Job).
- [ ] **Verhaltensgleichheit:** `buildDraft` liefert nach dem `planState`-Refactor auf jeder Fixture identische Zeilen wie vorher; alle bestehenden `hd3a-*`-Tests grün ohne Änderung ihrer Erwartungen.
- [ ] **Parität Rang (1):** `scoreDraft(buildDraft).rank1 = Σ gaps.missing_grade` auf jeder Fixture.
- [ ] **Datenbank:** pgTAP: `institution_apply_draft` lehnt die Kandidatenzeilen der drei Parität-Fälle mit 0 ab; Audit-Zeile und LEAVE1-Zugangsende laufen unverändert; Driftwächter rot, wenn SQL und Generator abweichen (`db`-Job).
- [ ] **Determinismus:** identische Zeilen über 10 Läufe je Fixture.
- [ ] **Rückfall (negativ):** erzwungene Iterations-/Zeitgrenze, erzwungener Verstoss im Kandidaten → Ergebnis ist der Greedy-Entwurf, nie ein leerer oder halber Plan.
- [ ] **Datenschutz (negativ):** Unit-Test: die Ausgabe von `scoreDraft` und der Bericht enthalten keine `staff_id` und keinen Personenwert.
- [ ] **Laufzeit:** Kandidat p95 ≤ 5 s auf der 60-Personen-Fixture (Runner, beschriftet als Schätzrahmen, nicht Render).
- [ ] **Ergebnis (gemessen, keine Merge-Bedingung für den Gewinn):** der Bericht nennt je Fixture beide Tupel, und auf den 200 Fällen, wie oft der Kandidat die Platzzahl des Orakels erreicht (Greedy heute 167/200). «Kandidat besser» heisst: Tupel ≥ Greedy auf jeder Fixture und > auf mindestens einer. Wird das nicht erreicht, sagt der Bericht es, und der Greedy bleibt.
- [ ] **Unverändert (negativ):** `/heim` ruft weiterhin `buildDraft`; keine Migration, keine RLS-, Grant- oder Funktionsänderung, keine UI-Änderung (Diff-Prüfung im Bereitbericht).

## Rules and their input class

Keine neue Planungsregel. Die Rangfolge oben sind Messgrössen der Klasse *Einsatz-/Dienstplanfakt*; nichts der Klasse *klinischer Inhalt*. Rang (1) ohne klinisches Etikett (CGR-295).

## AI leverage

1. **Remove:** später (HD-3b) weniger Handkorrekturen nach «Entwurf» und weniger externe Aufträge, falls der Gewinn messbar ist; in HD-3b-0 nichts für Nutzende.
2. **Rules:** alle Pflichtregeln aus `rules.ts`/`draft.ts`, unabhängig geprüft durch `verifyDraft` und `institution_apply_draft`.
3. **Monitor:** der Benchmark wird der Regressionswächter für jede spätere Planeränderung.
4. **AI prepares:** keine. Der Kandidat ist eine deterministische Suche, kein Modell. **KI-Kennzeichnung: feste, prüfbare Regeln plus deterministische Suche; kein Testersatz; kein KI-Modell angebunden.**
5.–7. Keine Entscheidung, Unterschrift oder Freigabe betroffen; die Heimleitung bleibt bestätigende Instanz (FE-136 (7)).

Gate D-35: Stufe A (keine Daten an einen KI-Dienst). Daten: nur synthetisch. Die Suche darf nie eine Pflichtregel lockern, nie direkt in die Datenbank schreiben und nie Personen bewerten.

## Integration (FE-136)

1. **Sichten:** Tag, Woche, Monat, Personal, Leitung, externe Aufträge: alle unverändert.
2. **Gemeinsame Datensätze:** liest nur eingecheckte Fixtures (`DraftInput`); schreibt nichts. pgTAP schreibt nur in der Rollback-Transaktion.
3. **Folgeabläufe:** keine.
4. **Benachrichtigungen und Audit:** keine neuen; der pgTAP-Fall belegt, dass der bestehende Befehlsweg mit Audit-Zeile unverändert läuft.
5. **Pflichtregeln und Datenbank-Nachprüfung:** `verifyDraft` = 0, `institution_apply_draft` mit Neuprüfung unter Zellsperre (pgTAP).
6. **End-to-End auf Staging:** **bekannte Grenze, kein neuer Klickpfad** (keine Produktänderung). Staging: nur Regression (`staging-smoke` grün auf dem Merge-Commit). Der Staging-Pfad kommt mit dem Folgepaket HD-3b (Planerwechsel, eigener Vertrag). «Geliefert» heisst hier: Bericht als CI-Artefakt auf dem Merge-Commit (FE-138 sinngemäss: der Ablauf ist der Benchmark).

## Out of scope

- Planerwechsel in `/heim` (HD-3b, eigener Vertrag nach Abnahme dieses Pakets).
- **HiGHS** oder jede neue Abhängigkeit: benannter Folgepunkt **HD-3b-0-H**, nur wenn der Reparaturlauf gegen das Orakel messbar Luft lässt und der PO es entscheidet (dann Lizenz- und Paketprüfung, Bündelgrösse, Kaltstart auf Render).
- Messung auf Render; Plan-Lebenszyklus für Rang (6); Gewichte oder Strafpunkt-Profile (FE-127 (2)); Arbeitszeitgesetz (OPEN `lca`); reale Daten.

## Fixed residual list (BK BUILD PHASE 3)

Das Paket schliesst gegen die Abnahmekriterien oben. Neue Befunde im Gate werden benannte Folgepunkte, ausser ein dokumentierter, wesentlicher Sicherheits-, Datenschutz- oder Funktionsfehler im vereinbarten Ablauf.

## Gates

- **`cra`:** Rang (1) ohne klinisches Etikett, Fixtures erfinden keine klinische Regel (CGR-295).
- **`aia`:** Determinismus, Rückfall, KI-Kennzeichnung, keine Personenwerte in der Ausgabe (AUT-253 bis AUT-255).
- Kein `uxa` (keine UI), kein `lca` (keine Abhängigkeit, keine Daten); beides wird mit HD-3b-0-H bzw. HD-3b nötig.

## Constraints and references

FE-134, FE-136, FE-137, FE-138, FE-139; `briefs/HD.md` §5d, §5e; ADR-234; D-27, D-35; README-Regel 12; PO_MERGE_PROCESS §4.

## Open questions for engineering

1. Bestätigt `eng` die Schätzung (4–5 Läufe) und dass `planState` ohne Änderung der `hd3a-*`-Erwartungen geht?
2. Reicht der Vitest-Rahmen für p95 über ≥ 20 Wiederholungen auf dem Runner, ohne den `app`-Job spürbar zu verlängern? Sonst den Laufzeitteil nur im `bench:planner`-Schritt.
3. Kann Probe #1922 in den Paket-Branch übergehen (die roten Tests werden grüne Messungen), oder bleibt sie als Probe geschlossen?

## PO amendment 2026-11-29 17:39 (geplanter PO-Lauf, Antwort auf die `eng`-Vertragsbestätigung [7258702551](https://github.com/Ivica1984/navora-mvp/pull/1922#issuecomment-7258702551))

Keine neue Merge-Bedingung; Präzisierung der Messdefinitionen als PO-Standard für die Simulation (FE-137 (1); Founder kann jede ändern).

1. **Rückfall:** angenommen wie vorgeschlagen. Über den Rückfall entscheidet allein die Iterationsgrenze (deterministisch); die Wanduhr-Grenze ist nur ein Sicherheitsnetz und gibt dann den ganzen Greedy-Entwurf zurück, nie einen Teilentwurf des Kandidaten. Der Messbericht nennt je Fall, ob das Sicherheitsnetz griff.
2. **Rang (4) ohne Pensum:** angenommen. Personen ohne Pensum gehen nicht in die Spannweite ein und werden wie bei Rang (3) als Anzahl «nicht messbar» berichtet, nicht geschätzt (auch wenn ein Monatssoll besteht).
3. **Ränge (5) und (6) konstant per Bau:** angenommen. Der Messbericht weist sie als «konstant per Bau» aus; sie entscheiden in HD-3b-0 keinen Vergleich. (6) bleibt UNKNOWN (kein Plan-Lebenszyklus).
4. **Schätzung 5–7 Läufe, p95 nur im `bench:planner`-Schritt, Probe #1922 geht als neuer Commit in den Paket-Branch über:** angenommen. Die Probe wird nicht gemergt; der PO schliesst sie, sobald der Paket-PR die Fälle enthält.

Bau weiterhin erst nach dem Merge von FIELD-ERR-F1 (#1944).
