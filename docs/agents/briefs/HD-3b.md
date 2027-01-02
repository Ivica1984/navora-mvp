---
id: HD-3b
title: Optimierer in /heim einschalten — gespeicherter Vorschlag, Heimleitung ändert Zeilen von Hand, die Datenbank protokolliert den Unterschied
author: po
status: approved   # PO 2026-11-30 03:05 (geplanter PO-Lauf 02:39, nach der Abnahme von HD-3b-0-H); `eng` bestätigt den Vertrag per Kommentar (FE-138 (2)); Feature-Code ab jetzt erlaubt (HD-3b-0-H gemergt und abgenommen, ein Paket im Bau, README-Regel 12)
updated: 2026-11-30
---

# HD-3b — Optimierer in `/heim` einschalten, mit manuellem Übersteuern

Block: **HEIM-DP** (B2B-Modul 1, `/heim`). Founder: **FE-141 (2)** (die Heimleitung kann den Vorschlag des Optimierers von Hand ändern; Pflicht für HD-3b), FE-134 (Benchmark vor jedem neuen Löser; erfüllt durch HD-3b-0 und HD-3b-0-H), FE-136 (Integrationspflicht), FE-138, FE-141 (5) (Reihenfolge). Simulation, synthetische Daten. Vorschlag von `eng`: ADR-237 (Entwurf, #1971). Codefakten stammen aus ADR-237 und den Bereitberichten; der PO hat sie nicht im Code geprüft.

## Problem

Der Optimierer (HD-3b-0-H, `e1d725b7`) ist gemessen, aber niemand im Heim hat etwas davon: `/heim?ansicht=vorschlag` rechnet weiter mit Greedy, und zwar bei jedem Seitenaufruf neu. Drei Lücken verhindern das einfache Einschalten (ADR-237, AUT-266, CGR-299):

1. **Gleiche Eingabe, anderer Plan.** Läuft der Optimierer bei jedem Aufruf neu, entscheidet auf einem langsamen Server die Uhr (`time_limit`), und zwei Aufrufe desselben Plans können verschiedene Vorschläge zeigen. Ein Plan, der von der Serverlast abhängt, untergräbt das Vertrauen in die Selbstplanung.
2. **Kein Nachweis «übernommen = vorgeschlagen».** Die Datenbank weiss heute nicht, was vorgeschlagen wurde. Eine Hand-Änderung ist von einem Vorschlag nicht zu unterscheiden, und will die Leitung zwei Zeilen ändern, baut sie heute den ganzen Plan neu.
3. **«Besser» nur auf dem Papier.** Auf `home-20` hat der Optimierer insgesamt gleich viele Plätze ohne verlangte Stufe wie Greedy (108), aber **6 mehr in der Nacht** (Greedy 19, Optimierer 25; `cra` CGR-299). Der Bericht sagt trotzdem «Optimierer besser».

## Users and journey step

Planning (Care Graph: Planung → Einsatz). Heimleitung und Planende des simulierten Heims in `/heim`, Wochenansicht. Mitarbeitende sehen das Ergebnis wie heute im übernommenen Plan.

## Outcome

Die Heimleitung klickt «Plan vorschlagen», sieht einen gespeicherten Vorschlag, der bei jedem Neuladen gleich bleibt, ändert einzelne Zeilen von Hand und übernimmt. Die Datenbank prüft jede Zeile wie heute und hält selbst fest, was vorgeschlagen, von Hand geändert und vom System abgelehnt wurde. Kein Vorschlag ist in irgendeiner Dienstklasse schlechter besetzt als der heutige Greedy-Plan.

## Scope (PO-Entscheide zu ADR-237)

1. **Gespeicherter Vorschlag (ADR-237 (1), (2): ja).** «Plan vorschlagen» wird eine Server-Aktion (POST). Sie rechnet einmal (`optimizeDraft` mit Rückfall wie gemergt), speichert das Ergebnis über einen neuen Befehl in einer neuen Tabelle (Löser, Grund, Zeilen mit vier Schlüsseln, fehlende Stufe je Dienstklasse als Zahlen, `created_by`, `created_at`, `applied_at`) und leitet auf die Ansicht des gespeicherten Vorschlags weiter. Die Seite liest den Vorschlag, sie rechnet nicht neu. RLS an, Lesen nur für Leitung und Planende des Heims, LEAVE1 in jedem Befehl, Schreiben nur über Security-Definer-Befehle, Audit-Trigger nach bestehendem Muster. Wie genau, entscheidet `eng`.
2. **Zeilen von Hand ändern (FE-141 (2)).** Je Zeile «Person ändern», «entfernen» und für eine offene Lücke «Person eintragen». Die App zeigt zur Bequemlichkeit nur Personen, die die eine Regelquelle (`planState`) in der Zelle zulässt; die Datenbank bleibt Richterin jeder Pflichtregel. Eine abgelehnte Zeile bleibt eine Lücke und wird genannt.
3. **Keine Übersteuerung einer Pflichtregel (FE-141 (2) PO-Sicherheitsvorbehalt; ADR-237 (3)).** Übersteuert wird der Vorschlag, nie Qualifikation, Zellgrenzen, Zugangsende (LEAVE1), Wochensoll-Prüfung oder Audit. Planungsregeln werden im Stapel nicht bestätigt (wie heute); wer eine Zeile trotz Planungsregel will, nutzt danach die bestehende Einzelzuweisung mit `override_by`. Ob eine Pflichtregel je übersteuert werden darf, bleibt die offene Frage an `cra` und den Founder (D-27); bis dahin «nein».
4. **Protokoll aus dem Unterschied (ADR-237 (4); `aia` auf #1962).** `institution_apply_draft` nimmt die Vorschlags-ID an und berechnet den Unterschied selbst: behalten, Person geändert, entfernt, hinzugefügt. Kein Freitextfeld je Änderung. «Von Hand geändert» und «vom System abgelehnt» werden getrennt gezählt. Die bisherige Signatur bleibt für einen Release als dünne Hülle, damit Migration und Render-Deploy in beliebiger Reihenfolge laufen. Alle heutigen Schutzmechanismen bleiben (Security Definer, `search_path = ''`, Rechte, LEAVE1, Rollenprüfung nach der Personensperre, Wochensoll, `already_applied`).
5. **Klassenwächter, Bezug Greedy (CGR-299 (2), AUT-269; PO-Entscheid: Wächter statt Hinweis).** Angeboten wird nur ein Plan, der **in keiner Dienstklasse** mehr Plätze ohne verlangte Stufe hat als der Greedy-Entwurf derselben Eingabe (der Plan, den `/heim` heute zeigt). Reihenfolge: Optimierer, sonst Reparaturlauf, sonst Greedy; Grund `class_worse`. Bezug ist Greedy und nicht der Reparaturlauf, weil der Reparaturlauf auf `home-20` selbst schon 5 Nächte mehr offen lässt als Greedy (19 → 24). Das ist eine feste, prüfbare Nicht-Verschlechterungsregel gegenüber heute, **keine klinische Gewichtung**; das Gewicht je Dienstklasse bleibt UNKNOWN beim Clinical Owner (D-27). Der Bildschirm sagt in einer Zeile, wenn der Wächter einen anderen Plan zurückgehalten hat, ohne Klassengewicht.
6. **Woche zuerst.** Zeilen-Bearbeitung in HD-3b nur für die Wochenansicht (390 px: eine Auswahl je Zeile). Monat: benannter Folgepunkt **HD-3b-F-MONAT** (Gruppierung nach Tag, `uxa`).
7. **Zuordnung (AUT-268, Option (a)).** Der Vorschlag heisst «Vorschlag laut App». Eine mit direktem API-Zugriff selbst erzeugte «Vorschlag»-Zeile kann nur die Änderungsrate niedriger aussehen lassen, nie eine Zeile platzieren, die die Datenbank ablehnt. Vor jedem Gate «freigegeben für reale Personen und Daten» öffnet `lca` die Frage neu.
8. **Determinismus auf Render (AUT-266, AUT-271).** Die deterministische Arbeitsgrenze muss vor der Uhr greifen: `eng` stellt `maxWork`/`windowWork` so ein, dass auf `home-60` im CI-Runner die Optimierer-p95 höchstens ein Viertel des Sicherheitsnetzes beträgt, oder nennt einen besseren Weg. Jeder gespeicherte Vorschlag trägt seinen Grund; ein Log-Ereignis `draft.proposed` (Löser, Grund, ms, Zeilenzahl; keine Person). AUT-266 schliesst der PO nach dem Merge, wenn 20 Vorschläge auf Staging einen `time_limit`-Anteil von 0 zeigen (Beobachtung, keine Merge-Bedingung).
9. **Bericht und Teamzahlen (AUT-265, AUT-270, AUT-269, AUT-267).** Änderungsrate nur je Heim und Zeitraum, nie je handelnder oder eingeteilter Person, nie gruppiert nach `created_by`. Gruppen «nicht messbar» mit weniger Personen als die Mindestgrösse zeigen nur die Anzahl, keine Summen; bis `lca` die Mindestgrösse setzt, zeigt HD-3b **keine** solchen Summen auf einem Bildschirm. `bench:planner` zählt je Heim die `class_worse`-Rückfälle. AUT-267 (Berichtszahlen aus dem genannten Job, JSDoc-Standardwerte, «mindestens» bei `expected_refillable`) und der Hinweis `generate.ts:67` fahren mit.

## Acceptance criteria (positive und negative Tests)

- [ ] **Gleicher Vorschlag:** zweimal Laden desselben gespeicherten Vorschlags zeigt identische Zeilen; die Seite ruft `optimizeDraft` nicht beim Rendern auf (Unit- oder Wächtertest).
- [ ] **Hand-Änderung (e2e 390 und 1440 px):** vorschlagen → eine Person ändern → «übernehmen» → der Plan zeigt die Änderung und die Zeile «1 Zeile von Hand geändert».
- [ ] **Protokoll (pgTAP):** der Stapel-Audit-Eintrag zählt behalten / geändert / entfernt / hinzugefügt richtig; abgelehnt getrennt von geändert; kein Freitextfeld.
- [ ] **Pflichtregeln bleiben (pgTAP, negativ):** eine von Hand eingetragene Person ohne verlangte Qualifikation, über der Zellgrenze, nach Zugangsende oder über dem Wochensoll wird abgelehnt und als Lücke genannt; keine Stapel-Bestätigung einer Planungsregel.
- [ ] **Fremdes Heim und Rollen (pgTAP, negativ):** Vorschlag eines anderen Heims, bereits übernommener Vorschlag, `p_apply_id` ≠ Vorschlags-ID, Rolle ohne Planungsrecht, beendeter Zugang → abgelehnt; zweiter Tab erhält `already_applied`, nichts doppelt geschrieben.
- [ ] **Hülle:** die alte Signatur verhält sich wie heute (Paritätstest).
- [ ] **Katalog (pgTAP):** neue Tabelle mit RLS, ohne Insert/Update/Delete-Recht für `authenticated`, Audit-Trigger; Befehle `prosecdef`, `proconfig` mit leerem `search_path`.
- [ ] **Klassenwächter (Unit, CGR-299 (c)):** auf `home-20` und `home-08-dst` (rote Probe #1973 wird grün) hat der angebotene Plan in jeder Dienstklasse ≤ Plätze ohne verlangte Stufe als Greedy, unabhängig aus den Zeilen gezählt; Grund `class_worse`, wenn der Wächter greift.
- [ ] **Determinismus:** 10 identische Vorschläge je Fixture; Arbeitsgrenze greift vor der Uhr auf `home-60` mit der Marge aus Scope (8).
- [ ] **Datenschutz (negativ):** Änderungsrate, Bericht, Log-Ereignis und Bildschirm enthalten keine Gruppierung nach Akteur oder eingeteilter Person und keine Summe einer Gruppe unter der Mindestgrösse; Log-Ereignis ohne Name und ohne Personen-ID.
- [ ] **Staging:** `staging-smoke` Pfad 13 auf dem Heim von Pfad 7 (vorschlagen → ändern → übernehmen → Aufräumen wie Pfad 7).

## Rules and their input class

Keine neue klinische, Arbeitszeit- oder Tarifregel. Neu ist eine feste Nicht-Verschlechterungsregel (Scope (5)), Eingabeklasse *Einsatz-/Dienstplanfakt*: verglichen werden nur Zählwerte derselben Eingabe, keine Gewichtung. Die Pflichtregeln der Datenbank bleiben unverändert. «HF-kritisch» und das Gewicht je Dienstklasse bleiben UNKNOWN beim Clinical Owner (D-27).

## AI leverage

1. **Remove:** kein Neuaufbau des ganzen Plans für zwei Änderungen; kein Begründungstext je Änderung; vermeidbar offene Plätze.
2. **Rules:** Pflichtregeln in der Datenbank; Klassenwächter; Unterschied in der Datenbank berechnet.
3. **Monitor:** Grund je Vorschlag und `draft.proposed` zeigen, ob die Uhr auf Render je entscheidet (AUT-271).
4. **AI prepares:** kein KI-Modell. Mathematische Optimierung, deterministisch, Vorschlag für Menschen.
5. **Human reviews:** Heimleitung oder Planende sehen den Vorschlag mit Lücken und Wächterhinweis.
6. **Human decides:** sie ändern Zeilen und klicken «übernehmen».
7. **Human signs:** die Übernahme ist die verantwortliche Handlung; die Datenbank protokolliert sie.

Administrativer Schritt entfernt: Neuaufbau eines Plans für Einzeländerungen (Grundmass UNKNOWN; Minuten je Neuaufbau nicht gemessen). KI-Kennzeichnung: feste, prüfbare Regeln plus mathematische Optimierung; Ausfallwahrscheinlichkeiten bleiben Testsubstitut und werden hier nicht genutzt; kein Modell angeschlossen. Gate: D-35 Stufe 0, synthetische Daten. Der Optimierer darf nie eine Pflichtregel umgehen und nie eine Person bewerten.

## Integration (FE-136)

1. **Views:** `/heim` Vorschlagsansicht Woche (neu: gespeicherter Vorschlag, Zeilen-Bearbeitung, Hinweiszeilen); Monat unverändert (nur Anzeige); Tages-, Personal-, Leitungs- und Fremdauftragsansicht unverändert, zeigen nach «übernehmen» die Einteilungen wie heute.
2. **Shared records:** liest die Planungseingaben wie heute; schreibt die neue Vorschlagstabelle und über `institution_apply_draft` die bestehenden Einteilungen; keine zweite Planungsquelle (der Vorschlag ist nur Bezug für den Unterschied).
3. **Downstream workflows:** offene Plätze nach «übernehmen» bleiben Eingabe für den bestehenden Fremdauftragsweg.
4. **Notifications und Audit:** Stapel-Audit mit Unterschiedszählern, bestehende Einzelereignisse je Zeile; keine neue Benachrichtigung (ehrliche Grenze).
5. **Schutz:** Datenbank-Neuprüfung jeder Zeile unter Zell- und Personensperre; LEAVE1; Klassenwächter; RLS.
6. **Staging-Pfad:** `staging-smoke` Pfad 13 (Acceptance criteria).

## Out of scope

- Übersteuern einer Pflichtregel (D-27, `cra`, Founder).
- Bearbeitung in der Monatsansicht (HD-3b-F-MONAT).
- Robuste Planung aus Ausfallwahrscheinlichkeiten und CGR-300 (HD-3b-0-P).
- Hinweis «neuerer Vorschlag vorhanden» (UX-Wahl, `uxa`; Folgepunkt, wenn `uxa` ihn verlangt).
- Schutz des Optimierer-Kerns (GEHEIM-1, Founder), reale Personen, jede KI-Schnittstelle.

## Fixed residual list (BK BUILD PHASE 3)

Das Paket schliesst gegen die Abnahmekriterien oben. Neue Befunde im Gate werden benannte Folgepunkte, ausser ein dokumentierter, wesentlicher Sicherheits-, Datenschutz- oder Funktionsfehler im vereinbarten Ablauf.

## Gates

- **`cra`:** Klassenwächter als sicherer Standard für die Simulation; keine Pflichtregel-Übersteuerung; keine klinische Bezeichnung in Hinweisen.
- **`aia`:** Determinismus, Protokoll aus dem Unterschied, keine Akteur-Ansicht, Mindestgruppengrösse, KI-Kennzeichnung.
- **`uxa`:** Zeilen-Bearbeitung bei 390 px, Hinweiszeilen, Fehlerweg einer abgelehnten Zeile.
- `lca`: kein Gate dieses Pakets (keine Bibliothek, keine Summe kleiner Gruppen auf dem Bildschirm); Fragen AUT-265 (Mindestgrösse) und AUT-268 (vor realen Daten) gehen an den nächsten `lca`-Start.

## Constraints and references

FE-134, FE-136, FE-138, FE-141; `briefs/HD-3b-0.md`, `briefs/HD-3b-0-H.md`; ADR-237 (Entwurf, #1971); CGR-299, CGR-300; AUT-265 bis AUT-271; D-27, D-35; README-Regel 12; PO_MERGE_PROCESS §4, §4a.

## Open questions for engineering

1. Reicht eine Migration (Tabelle, Vorschlagsbefehl, neue Apply-Signatur mit Hülle), und wie testet `eng` die Reihenfolge Migration/Render-Deploy?
2. Welche `maxWork`/`windowWork`-Werte erfüllen Scope (8), und was verliert der Optimierer dabei auf den drei Heimen?
3. Schätzung in Läufen (ADR-237 nennt 4 bis 6).
