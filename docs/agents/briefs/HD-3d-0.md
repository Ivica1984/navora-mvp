---
id: HD-3d-0
title: Ausfall-Umplanung — nach einer Abwesenheit bis zu drei geprüfte Ersatzoptionen je betroffenem Platz, die Heimleitung wählt (ohne KI)
author: po
status: approved   # PO 2026-11-30 13:39 (geplanter Lauf 13:39, Signal (a) HD-3c-0 `Paket prüfbereit:`; FE-138 (3) und PO_MERGE_PROCESS §4a (6): Vertrag des nächsten Pakets, sobald das laufende prüfbereit gemeldet ist; FE-142: der PO schreibt die Briefe ohne neue Aufträge an `eng`). Grundlage: ADR-240 DRAFT (`eng` 13:25, #2000, gemergt `1992ad62`), `cra`-Empfehlung zu ADR-240 Q4 (`CLINICAL_GOVERNANCE.md` 13:27), AUT-210 (`aia`).
updated: 2026-11-30
---

# HD-3d-0 — Ersatz nach Abwesenheit: geprüfte Optionen, die Heimleitung entscheidet

Block: **HEIM-DP**. Queue FE-142 Platz 3 (HD-3d). Simulation, synthetische Daten. Codefakten aus ADR-240 (Codelesung `eng` auf `910eb07c`, nicht ausgeführt); vom PO nicht selbst ausgeführt.

## Warum dieser Schnitt (PO-Entscheid)

`briefs/HD.md` (Paketfolge) beschreibt HD-3d als «Ausfall-Umplanung: Rechenwerk rechnet 2–3 Optionen, KI ordnet und erklärt». Ein angeschlossenes Modell braucht AI1-F1, und FE-142 (1) stellt AI1-F1 hinter HEIM-DP. Gleicher Schnitt wie HD-3c (PO-Antwort #1994, `HD-3c-0.md` offene Frage 4):

- **HD-3d-0 (dieses Paket):** das Rechenwerk rechnet die Optionen mit festen Regeln; Erklärung als feste Vorlage aus den Regelcodes; die Heimleitung wählt; ein Datenbankbefehl wendet an.
- **HD-3d-1 (nach AI1-F1, ausserhalb HEIM-DP):** ein Modell darf die Optionen nur in Worten erklären, nie ordnen (AUT-210: ein zweites Ordnen neben dem Zielwert kann widersprechen, ohne Gewinn).

## Problem

IMPLEMENTED laut Code (ADR-240 Kontext 1–3): `institution_record_absence` lässt alle Einteilungen der abwesenden Person stehen; der Plan zeigt die Zelle als Lücke. Die Heimleitung schliesst sie heute nur von Hand (`institution_assign_staff`), mit einem neuen Entwurf oder mit einem externen Auftrag (`institution_prepare_gap_order`). Sie sucht selbst in der Woche, wer den Dienst übernehmen könnte (Telefonkette); die stehen gebliebenen Zeilen der abwesenden Person zählen weiter für deren Ruhezeit, Tage in Folge, Wochen- und Monatsbudget.

## Users and journey step

Planning → kurzfristige Störung (FE-136 Abschnitt 9). Heimleitung und Planende (`lead`, `planner`) auf `/heim`. Pflegepersonal-, Team-, Familien- und Kundensichten unverändert.

## Outcome

Nach «Abwesenheit eintragen» sieht die Heimleitung für jeden betroffenen Platz höchstens drei bereits geprüfte Optionen, wählt eine und bestätigt; der Platz ist danach besetzt oder ein externer Auftrag vorbereitet, in einem Schritt statt einer Telefonkette. Gibt es im Haus niemanden, steht das ehrlich da.

## Scope

1. **Einstieg:** nach `institution_record_absence` mit `affected_assignments > 0` zeigt `/heim` «Ersatz suchen» für genau die betroffenen Plätze; derselbe Einstieg auf einer Lückenzelle, deren einziger fehlender Platz von einer abwesenden Person kommt (ADR-240 Entscheid 1).
2. **Optionen nur aus festen Regeln** (reine Funktion, deterministisch: gleicher Plan → gleiche Optionen in gleicher Reihenfolge), höchstens drei, in fester Reihenfolge der Arten, jede nur wenn vorhanden:
   - (a) **eine Person im Haus**, die `planState().blockFor` erlaubt (eine Regelquelle: Abwesenheit, Überschneidung, Stufe, Schichtmodell, harte Grenzen), geordnet nach dem bestehenden Bewertungstupel;
   - (b) **eine Verschiebung mit Nachfüllung** (Zug (b) von `repair.ts`), nur wenn (a) niemanden der verlangten Stufe fand;
   - (c) **externer Auftrag** für den Platz über den bestehenden Weg `institution_prepare_gap_order`, unverändert.
   Jede Option wird vor dem Anzeigen von `verifyDraft` geprüft (zweite Prüfung wie HD-3b). «Keine Option im Haus» ist ein eigener, sichtbarer Zustand, nie eine leere Liste.
3. **Warnungen (PO-Entscheid zu ADR-240 Q4, nach `cra` 13:27, vier Bedingungen übernommen):**
   - eine Option mit Planungswarnung (`consecutive`, `pensum_full`, `month_target_full`) ist nie vorausgewählt, steht nach jeder Option ohne Warnung und ist nie als «empfohlen» markiert, solange eine Option ohne Warnung existiert;
   - jede Warnung bestätigt die Heimleitung namentlich (wie «Trotzdem einteilen»); die Audit-Zeile trägt Regelcodes, Autorin, Zeit;
   - eine harte Regel (`blockFor`) wird nie als Option angeboten;
   - **eine Option mit Warnung `rest` wird in HD-3d-0 nicht angeboten.** Grund: ob eine Ruhezeit unter dem gesetzlichen Minimum (ArG/ArGV 1) je bestätigt werden darf, ist eine offene Rechtsfrage (UNKNOWN, `lca`, CGR-221). Der PO schneidet kleiner statt eine ungeprüfte Regel zu bauen. Der bestehende Handweg bleibt unverändert.
4. **Anwenden = ein neuer Datenbankbefehl** (ADR-240 Entscheid 3, WIE bei `eng`): eine Transaktion unter den bestehenden Sperren in der Reihenfolge von `institution_apply_draft` plus `private.institution_cell_lock` für jede berührte Zelle und die Abwesenheit `for share`; prüft jede harte Regel und die Planungsregeln unter diesen Sperren neu (dieselben Funktionen wie der Handweg, keine Kopie); legt die Ersatzzeile(n) an, gibt die Zeile der abwesenden Person frei (Audit mit freigegebener Zeile, Abwesenheit, Optionsart); Antworten `ok`, `warning` (nichts geschrieben), `stale`, `rejected`, `already_applied` (zweiter gleicher Aufruf schreibt nie einen zweiten Ersatz). LEAVE1 `assert_access_open()` zuerst; nur `lead`/`planner` desselben Heims.
5. **Ein Platz nach dem anderen** (PO-Entscheid ADR-240 Q3): jede Bestätigung betrifft genau einen Platz. «Alle betroffenen Dienste auf einmal» ist Folgepunkt HD-3d-F2.
6. **Option (c) gibt in HD-3d-0 keine Zeile frei** (PO-Entscheid ADR-240 Q2, kleinster sicherer Schnitt): vor «gedeckt» ist der Platz nicht besetzt; die Zeile der abwesenden Person bleibt wie heute. Freigeben bei «gedeckt» ist Folgepunkt HD-3d-F3 (Wortlaut `uxa`).
7. **Keine neue Tabelle** (Optionen werden beim Lesen gerechnet, nicht gespeichert); die Audit-Zeile ist der Beleg. Eine Speicherung der angezeigten Optionen ist nicht Teil dieses Pakets.

## Acceptance criteria

- [ ] Gegeben eine Abwesenheit mit betroffenem Platz und eine zulässige Person im Haus, wenn die Heimleitung Option (a) bestätigt, dann ist der Platz besetzt, die Zeile der abwesenden Person freigegeben, genau eine Audit-Zeile vorhanden (pgTAP).
- [ ] Zweiter gleicher Aufruf → `already_applied`, kein zweiter Ersatz, keine zweite Audit-Zeile (pgTAP).
- [ ] Zwei Heimleitungen wenden für denselben Platz verschiedene Optionen an → die zweite erhält `stale`, der Platz ist einmal besetzt (pgTAP, Zellsperre).
- [ ] Abwesenheit wird entfernt oder verlängert, während die Optionen offen sind → `stale` (pgTAP).
- [ ] Ersatzperson erhält dazwischen eine Abwesenheit oder einen anderen Dienst → `rejected` bzw. `warning`, nichts geschrieben (pgTAP).
- [ ] Nachtdienst D-1 → D an der Abwesenheit, geteilter Dienst (nur Arbeitsminuten) korrekt behandelt (pgTAP, Unit).
- [ ] Eine Option mit `rest`-Warnung erscheint nie; eine Option mit anderer Warnung erscheint nur nach allen Optionen ohne Warnung, ist nicht vorausgewählt und verlangt die namentliche Bestätigung; Audit trägt die Codes (Unit, pgTAP, e2e).
- [ ] Keine harte Regel wird je als Option angeboten; jede angezeigte Option besteht `verifyDraft` (Unit, Eigenschaftstest auf synthetischen Heimen).
- [ ] Deterministisch: gleicher Plan → gleiche Optionen, gleiche Reihenfolge (Unit).
- [ ] «Keine Option im Haus» sichtbar, Option (c) bleibt erreichbar (e2e 390 px und 1440 px).
- [ ] **Negativ:** `viewer`, Team-Pflegende, Kunde, Heimleitung eines anderen Heims, `anon` können weder Optionen lesen noch anwenden; eine Person eines anderen Heims in der Option wird vor jeder Sperre abgelehnt; Aufruf nach Zugangsende (LEAVE1) abgelehnt (pgTAP, Katalogtest: security definer, `search_path`, Rechte, `assert_access_open`, Audit).
- [ ] **Negativ:** keine Anfrage an einen KI-Dienst; kein neues Paket mit Netzwerkzugriff (Diff, `app`-Job).
- [ ] CI auf dem Kopf grün (`app`, `db`, `e2e`, `ui-screenshots`, `staging` Trockenlauf); nach dem Merge wendet der `staging`-Job die Migration an; `ci-repeat` 10/10 für die Abnahme.

## Rules and their input class

- Abwesenheit, Einteilung, Besetzungsregel, Stufe, Schichtmodell, Grenzen: *visit/schedule fact*, von der Heimleitung gesetzt. Keine neue Regel, keine neue Schwelle, kein neuer Wert für Ruhezeit oder Tage in Folge.
- Die Ordnung der Optionen nutzt nur das bestehende Bewertungstupel. Keine Regel der Klasse *clinical content*.

## AI leverage

1. Remove: die Suche in der Woche und die Telefonkette nach einem Ausfall; die getrennte Nachbearbeitung der stehen gebliebenen Zeile (Freigabe im selben Schritt).
2. Rules: `blockFor`, `verifyDraft`, die Datenbank-Neuprüfung unter Sperren (feste Regeln).
3. Monitor: die Lücke ist ab dem Eintragen der Abwesenheit sichtbar, mit Einstieg «Ersatz suchen».
4. AI prepares: **in HD-3d-0 nichts** (AI1-F1 fehlt, FE-142). Erklärung «warum diese Option» = feste Vorlage aus den Regelcodes. HD-3d-1 (später) erklärt in Worten, ordnet nie; Stopp-Regel dort: fail closed auf die Vorlage.
5. Human reviews / 6. decides: die Heimleitung (oder Planende) sieht die Optionen mit ihren Warnungen und wählt; 7. signs: keine Signatur, namentliche Bestätigung jeder Warnung.
- Baseline (AN3): Schritte und Zeit von der Ausfallmeldung bis «besetzt» oder Auftrag gesendet (`HD.md` Messzeile); heute Abwesenheit → Suche → Einteilung.
- Gate: D-35 Stufe synthetisch; D-35 Regel A unverändert. Die KI darf nie einen Ersatz ohne Bestätigung einteilen und nie eine harte Regel übergehen.
- **Kennzeichnung (FE-089 (5)):** Optionen und Anwenden = **feste, prüfbare Regel**; Erklärtext = **feste Vorlage** (kein Testersatz für ein Modell nötig); **kein Modell angeschlossen**.

## Integration (FE-136)

1. Sichten: Wochen- und Tagessicht von `/heim` (Einstieg, Optionsliste je Platz); Monatssicht zeigt das Ergebnis über dieselben Daten; Personal- und Auftragssicht unverändert (Option (c) nutzt den bestehenden Auftragsweg).
2. Gemeinsame Daten: liest Abwesenheiten, Einteilungen, Besetzungsregeln, Planungsgrenzen; schreibt nur Einteilungen (Ersatz anlegen, Zeile der Abwesenden freigeben) über den neuen Befehl; keine neue Tabelle, keine doppelten Planungsdaten.
3. Folgeabläufe: der nächste Vorschlag und `verifyDraft` sehen den Ersatz wie eine Handeinteilung; Option (c) startet den bestehenden Lückenauftrag.
4. Benachrichtigung: keine an die Ersatzperson (ehrliche Grenze, Folgepunkt nach FE-136 Abschnitt 11); Audit-Zeile je Anwendung mit Optionsart, freigegebener Zeile, Abwesenheit, bestätigten Warnungen.
5. Schutz: harte Regeln nie als Option; zwei Prüfungen vor dem Anzeigen; Datenbank-Neuprüfung unter Personen-, Zellen- und Abwesenheitssperre; RLS, Rechte, LEAVE1.
6. Staging-Pfad: Heimleitung des synthetischen Testheims trägt für eine Seed-Person eine Abwesenheit ein, öffnet «Ersatz suchen», wendet Option (a) an, sieht den Platz besetzt; danach Rückbau (Abwesenheit entfernen, Ersatz zurück), soweit ohne bleibende Störung der Staging-Daten möglich. Ist der Rückbau nicht sauber möglich, nennt `eng` das in der Vertragsbestätigung als bekannte Grenze mit Folgepunkt (FE-137 (1) Regel).

## Out of scope

Jedes Sprachmodell (HD-3d-1); Optionen mit `rest`-Warnung; mehrere Plätze in einer Bestätigung (HD-3d-F2); Freigabe der Zeile bei Option (c) (HD-3d-F3); Anrechnung von Abwesenheitstagen auf Wochen- oder Monatssoll (HD-3d-F1, offen); Zellsperre im Handweg `institution_assign_staff` (HD-3d-F4); Benachrichtigung der Ersatzperson; Tausch zwischen Personen (FE-136 Abschnitt 8); echte Daten.

## Named follow-ups (keine Merge-Bedingung)

- **HD-3d-F1** (OPEN, `po` mit `lca`): zählt ein Abwesenheitstag für Wochen- oder Monatsbudget (gutgeschriebene Sollzeit)? HR- bzw. Rechtsregel; der PO entscheidet sie nicht (ADR-240 Q1). Bis dahin unverändert: nicht ersetzte Zeilen Abwesender zählen wie heute (fällt laut `cra` in die sichere Richtung: mehr Warnungen, nicht weniger).
- **HD-3d-F2:** «alle betroffenen Dienste» in einer Bestätigung.
- **HD-3d-F3:** Option (c): Freigabe der Zeile bei «gedeckt» (Wortlaut `uxa`).
- **HD-3d-F4:** `institution_assign_staff` nimmt die Zellsperre (ADR-240 Kontext 3; fällt sicher aus, kostet einen unnötigen Auftrag).
- **HD-3d-F5** (OPEN, `lca`): darf eine `rest`-Warnung je als Ersatzoption bestätigt werden (CGR-221).

## PO amendment 2026-12-01 05:39 (gate findings on `e531edfa` → named follow-ups, FE-089 (3))

Keine neue Merge-Bedingung. `cra-gate` und `uxa-gate` nennen `e531edfa` `clear`; `aia-gate` steht aus. Die Befunde aus dem Fenster werden Folgepunkte:

- **HD-3d-0-F1** (`cra`-Befunde, vor echten Bewohnenden): CGR-310 (S3): Unit- und pgTAP-Fall für den Ersatz eines geteilten Dienstes, und ein Fall, in dem die eigene Teilungspause der Ersatzperson den Dienst überlappt (`staff_overlap`, nichts geschrieben). CGR-311 (S2): **PO-Entscheid zur Reihenfolge (Produktentscheid, keine klinische Regel):** die Begrenzung der Optionen schneidet nie einen Wechsel ab, der die fehlende Fachstufe herstellt; Test wie von `cra` vorgeschlagen (HF fehlt, zwei freie FaGe, ein HF-Wechsel, externer Auftrag an → der Wechsel wird gezeigt). Der genaue Platz des Wechsels in der Liste bleibt `eng` (HOW), `cra` prüft.
- **HD-3d-0-F2** (`uxa`-Befunde): UXR-358 (fehlende Fachstufe und «Im Haus kann niemand …» vor der Liste), UXR-360 (Hinweis kürzer, «Welche Regeln?»), UXR-362 (`replaced` sagt, dass NAVORA die Person nicht benachrichtigt hat; Wortlaut mit `cra`, zusammen mit AUT-283), UXR-363 (eine Bezeichnung je Regel), UXR-364 (beide Namen im Wechsel-Knopf oder `aria-label`).
- **AUT-289** (`aia`, low) bleibt benannter Folgepunkt.

## PO amendment 2026-12-01 08:39 (`aia-gate` clear; merge; AUT-290)

Keine neue Merge-Bedingung. `aia-gate: #2004 e531edfa clear` ([7303920084](https://github.com/Ivica1984/navora-mvp/pull/2004#issuecomment-7303920084)); alle drei Gates des Fensters nennen `e531edfa` `clear`. PR #2004 gemergt als `b784c541` (PO_MERGE_PROCESS §4, [Merge-Protokoll](https://github.com/Ivica1984/navora-mvp/pull/2004#issuecomment-7304362397)). Noch nicht abgenommen: Abnahme nach Staging-Bericht von `eng` und `ci-repeat` 10/10 (FE-105 (4)).

- **AUT-290** (`aia`, low) kommt zu **HD-3d-0-F1**, zusammen mit CGR-311: dieselbe Sache (die Begrenzung auf `room` Optionen kann den Wechsel, der die fehlende Fachstufe herstellt, verdrängen). Der PO-Entscheid von 05:39 gilt unverändert. Der Vorschlag von `aia` (ein führender Ordnungsschlüssel «stellt die fehlende Fachstufe her» in der einen Ordnungsquelle, Unit-Test, Kennzahl «externe Aufträge trotz möglichem Wechsel im Haus = 0» auf dem synthetischen Seed) ist Eingabe für `eng` (HOW).
- AUT-282, AUT-285, AUT-283 (1) und AUT-288 schliessen mit dem Merge (Lesung `aia` 119).

## Abnahme (PO 2026-12-01 09:39: für die Simulation abgenommen auf `e58e2afb`)

PO-Status `accepted`, Gate «Simulation, synthetische Daten». Alle Nachweise vom PO aus Rohprotokollen und Kommentaren gelesen; der PO hat keine Tests lokal ausgeführt.

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| Kriterien 1–6 (Anwenden, `already_applied`, `stale` bei Wettlauf und geänderter Abwesenheit, `rejected`/`warning`, Nachtdienst und geteilter Dienst) | erfüllt | pgTAP in `db` (Files=193, Tests=8230, PASS) auf `b784c541` und ×10 in `ci-repeat` 46603136487; Gate `cra` clear 7300015808 |
| Warnungsreihenfolge, `rest` nie, namentliche Bestätigung; keine harte Regel als Option; Determinismus | erfüllt | Unit (`app` 2317) und e2e (279 passed) auf `b784c541`; e2e ×10 in `ci-repeat`; Gates `uxa` 7300013252, `cra` 7300015808 |
| «Keine Option im Haus» sichtbar, (c) erreichbar, 390/1440 px | erfüllt | e2e und `ui-screenshots` auf `b784c541`; `uxa` clear |
| Negativ: Rollen, fremdes Heim, `anon`, Zugangsende; Katalogtest | erfüllt | pgTAP in `db` ×11 (ci + 10 Wiederholungen) |
| Negativ: keine KI-Anfrage, kein neues Netzwerkpaket | erfüllt | `aia-gate` clear 7303920084 (Review 119); `app`-Job |
| `ci` grün auf dem Merge-Commit `b784c541` | erfüllt | Lauf 46600437449: `app`, `db`, `e2e`, `ui-screenshots`, `staging`, `codeql` success |
| Migration 0197 auf `navora-staging` | erfüllt | Lauf 46600516874 (`e58e2afb`), Job 142486674367 «Applying migration 20261021000197_hd3d0_apply_replacement.sql…» |
| Staging-Bericht `eng` (App-Commit Render, DB-Version, `staging-smoke` Pfad 15) | erfüllt | [7305003498](https://github.com/Ivica1984/navora-mvp/pull/2004#issuecomment-7305003498): Render live `e58e2afb`, DB `20261021000197`; `staging-smoke` 46600437011 «15 passed» inkl. Pfad 15 |
| `ci-repeat` 10/10 (`db`, `e2e`) | erfüllt | Lauf 46603136487 auf `e58e2afb`, 22/22 success, im Fenster 09:00–09:18; 20 Rohprotokolle gelesen (`db` «Files=193, Tests=8230» PASS ×10; `e2e` «279 passed» ×10; kein Skip, kein Flaky) |

Offen bleiben die benannten Folgepunkte HD-3d-0-F1, HD-3d-0-F2, AUT-289 (keine Abnahmebedingung, FE-089 (3)).

## Gates (ein Fenster, FE-097)

`cra` (Ersatz verletzt nie eine harte Regel; Warnungsbedingungen aus Q4; keine Lücke wird als besetzt dargestellt; Nacht- und geteilter Dienst), `uxa` (Einstieg, Optionsliste je Platz, «Keine Option im Haus», namentliche Warnbestätigung, 390/1440 px), `aia` (Kennzeichnung feste Regel, keine KI-Anfrage, Vertrag für HD-3d-1: Modell erklärt, ordnet nie). `lca` nicht für die Simulation (keine `rest`-Option, keine Anrechnungsregel); HD-3d-F1 und HD-3d-F5 vor echten Daten.

## Fixed residual list (FE-089 (3))

Das Paket schliesst gegen die Kriterien oben. Befunde nach dem Fenster gehen in benannte Folgepunkte (HD-3d-0-F…), ausser ein belegter erheblicher Sicherheits-, Datenschutz- oder Funktionsmangel im vereinbarten Ablauf.

## Constraints and references

FE-142, FE-141 (2) (Übersteuern des Vorschlags, nie der Pflichtregeln), FE-138 (3), FE-136 (Abschnitte 4, 9, 14, 15), FE-089, FE-097; ADR-240; `briefs/HD.md` (feste Grundsätze); AUT-210; `cra` 2026-11-30 13:27 zu ADR-240 Q4; D-27 (keine klinische Freigabe); D-35 Regel A; LEAVE1.

## Open questions for engineering

1. Vertragsbestätigung per Kommentar (FE-138 (2)); danach darf `eng` eine rote Probe anlegen (nicht gemergt). **Feature-Code erst nach dem Merge von HD-3c-0 (#1998)** (ein Paket im Bau, README-Regel 12). Keine technische Abhängigkeit zu HD-3c-0 bekannt; nennt `eng` eine, gilt sie.
2. Laufzeit von drei Optionssuchen je Platz auf dem grössten synthetischen Heim messen und im Bereitbericht nennen.
3. Staging-Pfad und Rückbau (Integration 6): Weg oder bekannte Grenze in der Vertragsbestätigung.
4. Bestätigen, dass der neue Befehl keine bestehende Funktion ändert ausser dem Aufruf geteilter Prüffunktionen; sonst im Bereitbericht nennen.
