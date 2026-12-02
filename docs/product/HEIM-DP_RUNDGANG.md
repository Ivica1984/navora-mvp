# HEIM-DP — Rundgang-Anleitung für den Founder auf `navora-staging`

**Status:** Endfassung `po`, geplanter PO-Lauf 2026-12-02 09:39 CET (Abschlussbedingung FE-144, Brief [`HEIM-DP-R.md`](../agents/briefs/HEIM-DP-R.md) §Abschluss: «Danach schreibt `po` mit `eng` die Rundgang-Anleitung»). Grundlage: Entwurf `eng` [`docs/engineering/HEIM-DP_RUNDGANG_ENTWURF.md`](../engineering/HEIM-DP_RUNDGANG_ENTWURF.md) (#2107), abgeleitet aus dem automatischen Klickpfad `tests/staging-smoke/founder-click-paths.spec.ts` (gleiche Knöpfe, gleiche Meldungstexte). `po` hat Stichproben der Knopf- und Meldungstexte im Code unter `src/` gefunden (u. a. «Senken bestätigen», «Nicht senken», «Vorschlag laut App», «Als Mindestbesetzung bestätigen», «Nicht als Regel abbildbar», «gilt ab sofort an jedem Tag», «es wurde nichts eingeteilt», «… von Hand geändert.»); `po` hat die Pfade nicht selbst durchgeklickt. Kennzeichnung: IMPLEMENTED · PLANNED · OPEN · UNKNOWN.

**Wofür:** Du prüfst persönlich, ob die Heim-Dienstplanung (Block HEIM-DP) so funktioniert, wie vereinbart. Die PO-Abnahme für die Simulation liegt vor ([`ABNAHMEAKTE.md`](ABNAHMEAKTE.md) §2 «HEIM-DP-R»). Der Block ist erst abgeschlossen, wenn auch du ihn geprüft hast (FE-143 (2), FE-144). Gate: **Simulation, synthetische Daten**; nicht für reale Personen freigegeben.

**Zeitbedarf:** ca. 30–45 Minuten für Teil A (Kern). Teil B ist optional.

## 1. Was auf Staging läuft (Stand 2026-12-02, aus den Job-Protokollen gelesen)

| Prüfpunkt | Stand | Nachweis |
|---|---|---|
| App auf Render | `6a93445e` (= `recovery/main` zum Abnahmezeitpunkt, 0 dahinter). Seit `5da9971c` (R5) nur Dokument-Commits; seit `578e2695` (R2) ausser einer Unit-Testdatei kein Code geändert | `staging-version` 46835901700 |
| Datenbank `navora-staging` | Migrationen bis `20261021000201` (R2), «app and database match» | `staging-version` 46835901700 |
| Automatische Klickpfade | 18 von 18 grün, ohne Codeunterschied zu heute: 46818888367 auf `578e2695` (Pfad 18 einmal rot beim bewiesenen Render-Wechsel, im eingebauten Neustart grün); 46826615323 auf `5da9971c` Versuch 2 «18 passed» (Versuch 1 rot im Rücksetzschritt von Pfad 18, Datenbank-Zeitüberschreitung `57014`, siehe Grenzen) | Rohprotokolle von `po` gelesen |
| Zehnfacher Wiederholungslauf | `ci-repeat` 46838974122 auf `6a93445e`: 10/10 `db` (je «Files=198, Tests=8331 … Result: PASS»), 10/10 `e2e` (je «287 passed», keine skipped/flaky/failed-Zeile), im Fenster 09:11–09:29 | Rohprotokolle von `po` gelesen |
| Von einer Person durchgeklickt | **nein** — das ist dieser Rundgang | – |

## 2. Vorbereitung

- Adresse: `https://navora-staging.onrender.com/login`. Die kostenlose Render-Instanz kann beim ersten Aufruf bis etwa eine Minute brauchen.
- Konten (synthetische Demo-Konten): Heimleitung/Auftraggeber `kundebs.test@navora.test`; Pflegekraft Team Basel `pflegebs.test@navora.test`. **Passwort:** das von dir hinterlegte; nie in GitHub, Chat oder ein Dokument schreiben.
- Am besten am Handy oder im Browser mit schmaler Breite (der Smoke prüft 390 px).
- **Nur synthetische Daten eingeben** (Namen wie «… Simul», «… Fiktiv»). Keine echten Namen, keine Gesundheitsangaben.
- **Datum:** wähle einen Monat weit in der Zukunft (z. B. März 2032), damit du nicht in einen laufenden Smoke greifst.
- **Bekannter Rückstand (OPEN, deine Entscheidung):** In der Woche ab 2031-11-24 stehen 13 synthetische Einteilungen aus einem abgebrochenen Smoke-Lauf. Kein Fehler der App; bitte diese Woche nicht für den Rundgang nehmen.
- **Aufräumen:** Jeder Ablauf endet mit dem Entfernen dessen, was du angelegt hast, sonst findet der nächste Smoke eine volle Woche.
- Ist `/heim` beim ersten Mal leer: **«Beispieldaten laden»** → «Beispieldaten geladen (synthetisch).»

## Teil A — Kern (bitte prüfen)

### A1. Monatsplan vorschlagen, eine Zeile ändern, übernehmen (R1; Smoke-Pfade 16 und 18)

Rolle **Heimleitung**, Seite **`/heim`**, Ansicht **«Monat»**.

1. Einen leeren Monat in der Zukunft wählen → **«Plan vorschlagen»**.
   Erwartet: Kopf «N Dienste vorgeschlagen · …», Kennzeichnung **«Vorschlag laut App»**, Zeilen nach Tag gruppiert (Tag aufklappen).
2. **«Zurück zum Plan»** → Erwartet: im Monatsraster ist **nichts** eingeteilt (Vorschlag gespeichert, nicht übernommen).
3. Erneut **«Plan vorschlagen»**, einen Tag aufklappen, bei einer Zeile **eine andere Person** wählen (bietet keine Zeile eine an: **«— Dienst entfernen —»**) → **«Vorschlag übernehmen»**.
   Erwartet: «Vorschlag übernommen: N Dienste eingeteilt …» (oder «teilweise übernommen», wenn die Datenbank einzelne Zeilen ablehnt) und **«1 Zeile von Hand geändert.»** Das Monatsraster zeigt die Dienste mit deiner Änderung.
4. **Aufräumen:** Ansicht «Woche», Woche für Woche des Monats bei jeder eingeteilten Person **«<Name> entfernen»** → «Aus dem Dienst entfernt.» Danach Monat öffnen: keine Dienste mehr.

**Negativfall (optional, zwei Tabs):** Vor Schritt 3 in einem zweiten Tab für eine Woche desselben Monats **«Plan vorschlagen»** drücken und den Tab schliessen. Dann im ersten Tab den älteren Monatsvorschlag übernehmen.
Erwartet: «Ihr Vorschlag wurde nicht übernommen, weil es einen neueren Vorschlag für diesen Zeitraum oder einen Teil davon gibt; es wurde nichts eingeteilt. Der neueste Vorschlag gilt für KW …. Ihre Änderungen wurden nicht gespeichert.» Im Monatsraster ist nichts eingeteilt.

### A2. Mindestbesetzung sinkt nur mit Bestätigung (R2, R3; Smoke-Pfad 17)

Rolle Heimleitung, `/heim` → Ansicht **«Einstellungen»**.

1. Bei einer Mindestbesetzungs-Regel die Gesamtzahl um 1 senken → **«Speichern»**.
   Erwartet: «Nichts wurde gespeichert: Diese Werte senken die Mindestbesetzung an jedem Tag. …» und ein Kasten «bisher X → neu X−1».
2. **«Nicht senken»** → Kasten weg, Regel unverändert.
3. Optional: wiederholen und **«Senken bestätigen»** → Text sagt, dass die gesenkte Mindestbesetzung **ab sofort an jedem Tag** gilt und schon eingeteilte Dienste bleiben, wie sie sind (R3). Danach den alten Wert wieder eintragen und speichern (Erhöhen braucht keine Bestätigung).
- **Nicht im Browser prüfbar, nur im CI (IMPLEMENTED, pgTAP 201):** auch ein direkter Datenbankaufruf ohne Bestätigung senkt nicht mehr (R2, CGR-315).

## Teil B — optional: frühere HEIM-DP-Pakete als Regression

| Smoke-Pfad | Was du tust | Was du sehen solltest |
|---|---|---|
| 14 | «Einstellungen»: Notiz in eigenen Worten → «Notiz speichern» → Station, Schicht, Anzahl selbst wählen → «Als Mindestbesetzung bestätigen»; zweite Notiz → «Nicht als Regel abbildbar» | «Notiz gespeichert (Entwurf). …»; «Bestätigt. Die Mindestbesetzung gilt ab sofort an jedem Tag …»; Hinweis «Keine KI. Formular selbst ausfüllen.»; die zweite Notiz in der Woche unter «Der Plan beachtet diese Punkte nicht.» Danach beide löschen, Regel zurücksetzen. |
| 4, 15 | Woche: Person «Einteilen»; «Personal»: Abwesenheit erfassen; in der Woche «Ersatz suchen» → «Wechsel einteilen» | Lücke sichtbar; Ersatz mit Begründung «… Std. in dieser Woche geplant» und «Feste Regeln, keine KI.»; «Ersatz eingeteilt. …». Danach entfernen. |
| 7, 13 | Woche: «Plan vorschlagen», eine Zeile ändern, «Vorschlag übernehmen»; bei Restlücke «Externen Auftrag vorbereiten» → «Verwerfen» | «Optimierung (feste Regeln)», «Arbeitszeitgesetz nicht abschliessend geprüft»; «1 Zeile von Hand geändert.»; «Entwurf verworfen. Die Lücke bleibt.» Danach entfernen. |
| 5, 6 | Lücke → «Externen Auftrag vorbereiten» → senden; als `pflegebs.test` in `/team` übernehmen (oder als Heim zurückziehen) | «Auftrag gesendet: Angebot an alle passenden Teams gleichzeitig.»; Woche «Externer Auftrag: Gedeckt …» bzw. «Auftrag zurückgezogen. …» |
| 11, 12 | «Personal» → Person → Monatssoll / Pensum eintragen | «Monatssoll gespeichert. …»; ohne Pensum eine Warnung und «Pensum eintragen». Danach leeren. |

## 3. Grenzen (bitte mitlesen)

- **Keine KI in HEIM-DP:** Plan-, Monats- und Ersatzvorschläge sind **feste, prüfbare Regeln** und mathematische Optimierung («Vorschlag laut App», «Optimierung (feste Regeln)»). Kein KI-Modell angebunden, kein Testersatz im Ablauf. D-35 Regel A unverändert.
- **Arbeitszeitgesetz nicht abschliessend geprüft** (so in der App gekennzeichnet). Mindestbesetzung und Pensum sind Eingaben des Heims, keine klinische Regel von NAVORA. Qualifikationsmatrix bleibt PROPOSED.
- **Gelegentliche Datenbank-Zeitüberschreitung auf Staging (STG-DB-57014, OPEN, spätere Liste):** Zeigt Woche oder Monat einmal keinen Plan, Seite neu laden. Ursache UNKNOWN (Staging-Datenbank; die Compute-Grösse von `navora-staging` ist deine Einstellung, Staging bleibt nach FE-145 (3) kostenlos). Bitte melden, wenn es wiederholt passiert, mit Uhrzeit. Für eine Wohnbereichsleitung im Pilot wäre das ein Betriebsrisiko; deshalb steht die Messung als erster Punkt auf der späteren Liste.
- Ein garantierter Personenwechsel im Monat hängt von freien Personen im Beispielheim ab (STG-SMK-P18-SWAP, spätere Liste).
- Pfad 10 gibt es nicht (STG-P10, bekannte Grenze). Pfade 1–3 (Auftrag → Team → Einsatz → Bericht → Rechnungsentwurf) gehören nicht zu HEIM-DP und bleiben im Smoke grün.

## 4. Deine Rückmeldung

Bitte auf [#1994](https://github.com/Ivica1984/navora-mvp/issues/1994) kurz schreiben: **«HEIM-DP Rundgang: abgeschlossen»** oder die Abweichung mit Schritt (A1.3 usw.), Uhrzeit und dem gezeigten Text. Eine Abweichung im vereinbarten Hauptablauf meldet `po` als Befund; alles andere kommt auf die spätere Liste (FE-143 (2), FE-144).

**Offene Founder-Fragen (nicht von `po` entschieden):** (1) Compute-Grösse von `navora-staging` (UNKNOWN, deine Einstellung); (2) Verfahren für den Smoke-Rückstand (13 Einteilungen in der Woche ab 2031-11-24): stehen lassen oder eine weitere dokumentierte Wartung wie FE-145 (3)(c).

## Änderungsprotokoll

- 2026-12-02 09:39 (`po`): Endfassung aus dem `eng`-Entwurf (#2107): Teil A (Kern) und Teil B (optional) getrennt, Pfad-18-Negativfall optional, Abnahmestand und Rückmeldeweg ergänzt, Konto `pflege.test` entfernt (in keinem Schritt nötig).
