---
id: HD-3c-0
title: Heimregel in eigenen Worten neben dem bestehenden Formular, bindend erst nach Bestätigung (ohne KI)
author: po
status: approved   # PO 2026-11-30 11:39 (geplanter Lauf 11:39, Schritt G nach dem Merge von FIELD-ERR-F2 #1990; FE-142 (5): der PO schreibt die fehlenden Briefe ohne neue Aufträge an `eng`); Antwort auf den Vertragspunkt `eng` #1994 (2026-11-30 11:11)
updated: 2026-11-30
---

# HD-3c-0 — Regel in eigenen Worten, bindend nur als bestätigte Formularregel

Block: **HEIM-DP**. Queue FE-142 Platz 2 (HD-3c). Simulation, synthetische Daten. Codefakten vom PO am 2026-11-30 im Code von `recovery/main` gelesen (nicht ausgeführt).

## Warum dieser Schnitt (PO-Entscheid, Vertragspunkt #1994)

`briefs/HD.md` (Tabelle Paketfolge) beschreibt HD-3c als «KI: Text in eigenen Worten → strukturierte Regeln … nach AI1 Schritt (b)». AI1 Schritt (b) braucht AI1-F1, und FE-142 (2) stellt AI1-F1 hinter HEIM-DP. Ein angeschlossenes Modell ist innerhalb von HEIM-DP also nicht baubar (Widerspruch gemeldet von `eng`, bestätigt vom PO). `HD.md` sagt selbst: «bis dahin Testersatz». Der PO teilt deshalb (Entscheid WHAT/WHEN, kein Founder-Entscheid nötig, weil die Reihenfolge von FE-142 unverändert bleibt):

- **HD-3c-0 (dieses Paket, jetzt):** Ablauf, Datenhaltung, Bestätigung und Prüfung ohne Modell.
- **HD-3c-1 (nach AI1-F1, ausserhalb HEIM-DP):** das angeschlossene Modell füllt nur dasselbe Formular als Vorschlag, durch die AI1-Schutzmechanismen (Not-Aus, Grenzen, Prompt-Pin, fail closed, D-35 Regel A, synthetische Daten). Kein Umbau des Datenflusses.

## Problem

IMPLEMENTED laut Code: Die Heimleitung pflegt Besetzungsregeln (`setStaffingRule`, Tabelle `institution_staffing_rules`: Gesamtzahl, Qualifikationsstufe und Anzahl je Station und Diensttyp) und Wünsche (`institution_set_staff_wishes`, Tabelle `institution_staff_wishes`: Wochentag, `work`/`off`, Diensttyp) nur als Formularfelder. Was sie in ihren eigenen Worten meint («am Wochenende im Frühdienst immer zwei mit HF»), geht verloren oder wird ohne Spur in Felder übersetzt; was sich nicht in Felder fassen lässt, bleibt unsichtbar, und niemand sieht, dass der Planer es **nicht** beachtet. Das ist ein Sicherheitsrisiko der Besetzung: eine geglaubte, aber nicht wirksame Regel.

## Users and journey step

Planning (Heimleitung auf `/heim`, Verwaltungs- bzw. Regelbereich). Pflegepersonal, Team-, Familien- und Kundensichten unverändert.

## Outcome

Die Heimleitung schreibt eine Regel in eigenen Worten und fasst sie im bestehenden Formular. Wirksam für den Planer wird **nur** die bestätigte Formularregel; der Text bleibt als Quelle daneben. Was sich nicht fassen lässt, steht sichtbar als «nicht als Regel abbildbar – der Plan beachtet das nicht».

## Scope

1. Regeltext erfassen: Freitext (Länge begrenzt, Vorschlag `eng`), optional Station und Diensttyp; gespeichert als Notiz mit Status `entwurf`.
2. Daneben das **bestehende** Formular (Besetzungsregel oder Wunsch). **Vorbelegung leer**: kein regelbasierter Textparser, kein Raten (PO-Entscheid; ein Parser wäre eine nicht geprüfte Übersetzung). Sichtbare Kennzeichnung: «Keine KI. Formular selbst ausfüllen.»
3. **Bestätigen** schreibt die Formularregel über die bestehenden Prüfungen (Tabellenprüfungen, `setStaffingRule` / `institution_set_staff_wishes` bzw. deren Datenbankfunktionen) und verknüpft die Notiz mit der entstandenen Zeile; Status `bestätigt`. Eine Formularregel ausserhalb der vorhandenen Felder oder Wertebereiche wird abgelehnt, nie angenähert.
4. **«Nicht als Regel abbildbar»**: die Heimleitung markiert die Notiz so; Status `nicht_abbildbar`. Diese Notizen stehen als eigene, immer sichtbare Liste mit dem Satz «Der Plan beachtet diese Punkte nicht.» (Wortlaut `uxa`, Bestätigung `cra`).
5. Die Notiz ändert den Planer nie: Rechenwerk, `verifyDraft` und Übernehmen lesen nur die strukturierten Tabellen.
6. Datenbank: voraussichtlich eine neue Tabelle für Notiz, Status, Verknüpfung, Autor und Zeitpunkte (Vorschlag `eng`, im Paket bestätigt), mit RLS, Spaltenrechten, Audit-Trigger und idempotentem Bestätigen (ein Schlüssel je Absicht, Muster FIELD-ERR-F2); keine Änderung einer bestehenden Funktion ausser dem Aufruf.

## Acceptance criteria

- [ ] Gegeben eine Heimleitung des synthetischen Heims, wenn sie Text und Formular ausfüllt und bestätigt, dann existiert genau eine Besetzungsregel bzw. ein Wunsch, die Notiz ist `bestätigt` und verweist darauf; Audit-Zeile vorhanden (pgTAP).
- [ ] Ein zweiter Bestätigungsversuch derselben Absicht ergibt `duplicate`, keine zweite Zeile (pgTAP).
- [ ] Formularwerte ausserhalb der bestehenden Prüfungen werden abgelehnt; die Notiz bleibt `entwurf` (pgTAP, Unit).
- [ ] Eine Notiz im Status `entwurf` oder `nicht_abbildbar` ändert den Planvorschlag nicht: gleicher Vorschlag mit und ohne Notiz (Unit oder `bench:planner`-Vergleich auf einem synthetischen Heim).
- [ ] `nicht_abbildbar`-Notizen sind auf `/heim` sichtbar mit dem Hinweis, dass der Plan sie nicht beachtet (e2e 390 px und 1440 px).
- [ ] **Negativ:** Pflegepersonal desselben Heims, eine Person eines anderen Heims, ein Team und ein Kunde können Notizen weder lesen noch anlegen noch bestätigen (pgTAP RLS).
- [ ] **Negativ:** keine Anfrage an einen KI-Dienst; kein neues Paket mit Netzwerkzugriff (Diff, `app`-Job).
- [ ] CI auf dem Kopf grün (`app`, `db`, `e2e`, `ui-screenshots`, `staging` Trockenlauf), danach `staging`-Job wendet die Migration auf `navora-staging` an; `ci-repeat` 10/10 für die Abnahme.

## Rules and their input class

- Besetzungsregeln und Wünsche: *visit/schedule fact*, von der Heimleitung selbst gesetzt; NAVORA erfindet keine Besetzungsregel. Keine neue Regel, keine neue Schwelle.
- Die Notiz rankt, routet oder eskaliert nichts. Keine Regel der Klasse *clinical content*.

## AI leverage

1. Remove: die stille, spurlose Übersetzung von Absicht in Felder; das Rätseln, warum der Plan etwas nicht beachtet.
2. Rules: bestehende Tabellen- und Planerprüfungen (feste Regel).
3. Monitor: die Liste «nicht abbildbar» ist dauernd sichtbar.
4. AI prepares: **in HD-3c-0 nichts** (Begründung: AI1-F1 fehlt, FE-142 (2)). Vorbelegung leer = Testersatz ohne Logik. HD-3c-1 füllt später das Formular als Vorschlag (Ebene L, Stopp-Regel: fail closed auf leeres Formular).
5. Human reviews / 6. decides / 7. signs: die Heimleitung prüft, bestätigt oder markiert «nicht abbildbar»; keine Signatur nötig.
- Gate: D-35 Stufe synthetisch; D-35 Regel A unverändert. Die KI darf nie eine Regel ohne Bestätigung wirksam machen.
- **Kennzeichnung (FE-089 (5)):** Validator = **feste Regel**; Text-zu-Formular = **Testersatz** (leer); **kein Modell angeschlossen**.

## Integration (FE-136)

1. Sichten: Verwaltungs-/Regelbereich von `/heim` geändert; Tag-, Wochen-, Monats-, Personal- und Auftragssicht unverändert.
2. Gemeinsame Daten: liest und schreibt `institution_staffing_rules`, `institution_staff_wishes` über die bestehenden Befehle; neue Notiztabelle nur als Quelle. Keine doppelten Planungsdaten.
3. Folgeabläufe: eine bestätigte Regel wirkt im nächsten Vorschlag wie heute eine Formularregel.
4. Benachrichtigung: keine (ehrliche Grenze); Audit-Zeile je Anlegen, Bestätigen, Markieren.
5. Schutz: RLS, Spaltenrechte, Audit-Trigger, bestehende Prüfungen, Planer liest die Notiz nie.
6. Staging-Pfad: Heimleitung legt eine Notiz an, bestätigt sie als Besetzungsregel und markiert eine zweite als «nicht abbildbar»; Vorschlag zeigt die Regel; die zweite steht in der Liste. Als `staging-smoke`-Pfad, falls ohne bleibende Störung der Staging-Daten möglich, sonst benannte Grenze.

## Gates (ein Fenster, FE-097)

`cra` (eine nicht wirksame Regel wird nie als wirksam dargestellt; Besetzungssicherheit), `uxa` (Formular neben Text, Liste «nicht abbildbar», 390/1440 px), `aia` (Kennzeichnung Testersatz, keine KI-Anfrage, Vertrag für HD-3c-1). `lca` nicht für die Simulation; vor echten Daten nötig (Freitext kann Personendaten enthalten).

## Fixed residual list (FE-089 (3))

Das Paket schliesst gegen die Kriterien oben. Befunde nach dem Fenster gehen in benannte Folgepunkte (HD-3c-0-F…), ausser ein belegter erheblicher Sicherheits-, Datenschutz- oder Funktionsmangel im vereinbarten Ablauf.

## Out of scope

Jedes Sprachmodell (HD-3c-1); Textparser oder Vorbelegung aus dem Text; neue Regelarten (Wochenenden pro Monat, Fairness als Text); Mehrheim-Regeln; echte Daten; Benachrichtigungen.

## Constraints and references

FE-142, FE-089, FE-097, FE-138 (6); `briefs/HD.md` (Paketfolge, feste Grundsätze); `briefs/AI1.md` §3; D-35 Regel A; D-27 (keine klinische Freigabe).

## Open questions for engineering

1. Tabellenname, Textlänge und Status-Werte bestätigen (Kommentar vor dem Bau, FE-138 (2)).
2. Bestätigen in einem Datenbankbefehl, der die bestehende Funktion aufruft, oder zwei Schritte mit Verknüpfung? `eng` wählt; Bedingung: keine Regel ohne Notiz-Verknüpfung und keine `bestätigt`-Notiz ohne Regel.
3. Kann der Staging-Pfad die Notizen wieder entfernen, ohne Audit-Zeilen zu verletzen? Sonst benannte Grenze.
4. HD-3d: der PO übernimmt den Schnitt «Rechenwerk rechnet 2–3 Optionen jetzt, Modelltext später» als Richtung; der Brief HD-3d-0 folgt, sobald HD-3c-0 `Paket prüfbereit:` meldet (FE-138 (6)).

## PO-Abnahme 2026-12-01 02:39 (geplanter PO-Lauf 02:39, Signal FE-105 (1) (d))

Vom PO gelesen, keine Tests lokal ausgeführt. Gate: «Simulation, synthetische Daten». Integrierter Commit `532abb21` (enthält den Merge-Commit `533d0543` von #1998; Abstammung vom PO mit git geprüft).

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| Text + Formular + Bestätigung → genau eine Regel, Notiz `bestätigt`, Audit-Zeile (pgTAP) | erfüllt | `db` «Files=192, Tests=8140», «Result: PASS» in `ci` 46547341422 auf `533d0543` und ×10 in `ci-repeat` 46555220619; Gate `cra` clear auf `f4a05e22` |
| Zweiter Bestätigungsversuch → `duplicate`, keine zweite Zeile (pgTAP) | erfüllt | `db`-Job wie oben (Test laut Bereitbericht; vom PO nicht einzeln gelesen) |
| Werte ausserhalb der Prüfungen abgelehnt, Notiz bleibt `entwurf` (pgTAP, Unit) | erfüllt | `app` «Tests 2306 passed» auf `f4a05e22`; `db` wie oben |
| `entwurf`/`nicht_abbildbar` ändern den Planvorschlag nicht | erfüllt | Test im `app`-Job laut Bereitbericht (vom PO nicht einzeln gelesen); Gate `aia` clear |
| `nicht_abbildbar` sichtbar auf `/heim` mit Hinweis (e2e 390/1440 px) | erfüllt | `e2e` «274 passed» ×10 in `ci-repeat`; auf Staging Pfad 14 (`founder-click-paths.spec.ts:957`) in `staging-smoke` 46547341413 «14 passed»; Gate `uxa` clear |
| Negativ: Pflege, anderes Heim, Team, Kunde ohne Zugriff (RLS) | erfüllt | pgTAP RLS im `db`-Job; Gate `cra` clear |
| Negativ: keine KI-Anfrage, kein neues Netzwerkpaket | erfüllt | Gate `aia` clear; `app`-Job (audit) grün |
| CI grün, `staging`-Job wendet Migration an, `ci-repeat` 10/10 | erfüllt | `staging`-Job 142307467976 «Applying migration 20261021000196_hd3c0_rule_notes.sql»; `staging-version` «app and database match (migration 20261021000196)» (`eng` 7297278515); `ci-repeat` 22/22, Fenster 02:40–02:56 (Job 142335119782) |

PO-Status: **accepted** (`ABNAHMEAKTE.md`). Folgepunkt HD-3c-0-F1 bleibt OPEN (keine Abnahmebedingung).
