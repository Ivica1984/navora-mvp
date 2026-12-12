# HEIM-DP — Rundgang-Anleitung für den Founder (Entwurf `eng`)

**Status:** ENTWURF von `eng` (geplanter Lauf 2026-12-02 09:10 CET) als technischer Beitrag zur Abschlussbedingung FE-144 / Brief [`HEIM-DP-R.md`](../agents/briefs/HEIM-DP-R.md) «Danach schreibt `po` mit `eng` die Rundgang-Anleitung». `po` übernimmt, kürzt oder ändert ihn; dieser Text ist keine Abnahme. Kennzeichnung: IMPLEMENTED · PLANNED · OPEN · UNKNOWN.

Jeder Schritt unten ist aus dem automatischen Klickpfad `tests/staging-smoke/founder-click-paths.spec.ts` abgeleitet (gleiche Knöpfe, gleiche Meldungstexte). Die Pfadnummern sind die des Smokes.

## 1. Was auf Staging läuft (Stand 2026-12-02 09:07 CET, nur lesend geprüft)

| Prüfpunkt | Stand | Nachweis |
|---|---|---|
| App auf Render `navora-staging` | `6a93445e` (= `recovery/main`, 0 dahinter); seit `5da9971c` (R5) nur Dokumenten-Commits, kein Code unter `src/` oder `supabase/` geändert | `staging-version` 46835901700 |
| Datenbank `navora-staging` | bis Migration `20261021000201` (R2); «app and database match» | `staging-version` 46835901700 |
| Automatische Klickpfade | 18/18 grün (Anmeldung + Pfade 1–9, 11–18) auf `5da9971c` | `staging-smoke` 46826615323 Versuch 2, Job 143289451276 |
| `ci-repeat` 10/10 (Abschlussbedingung) | **10/10 `db` und 10/10 `e2e` grün** auf `6a93445e` (enthält R1–R6), Branch `repeat/heim-dp-accept-6a93445`; im ADR-198-Fenster (09:11–09:29 CET); Rohlogs: jeder `db` «Files=198, Tests=8331 … PASS», jeder `e2e` «287 passed», keine «skipped»-Zeile | `ci-repeat` 46838974122 (Lesung `po` für die Abnahme offen) |
| Von einer Person durchgeklickt | **nein (UNKNOWN)** — das ist dieser Rundgang | – |

## 2. Vorbereitung

- Adresse: `https://navora-staging.onrender.com/login`.
- Konten (synthetische Demo-Konten, FE-086b): Heimleitung/Auftraggeber `kundebs.test@navora.test`; Pflegekraft Team Basel `pflegebs.test@navora.test`; Pflegekraft anderes Team `pflege.test@navora.test`. **Passwort:** das von dir hinterlegte; nie in GitHub, Chat oder ein Dokument schreiben.
- Am besten am Handy oder im Browser mit 390 px Breite (so prüft auch der Smoke).
- **Nur synthetische Daten eingeben** (Namen wie «… Simul», «… Fiktiv»).
- **Datum:** wähle Tage weit in der Zukunft (z. B. 2032), damit du nicht in einen laufenden Smoke greifst; der Smoke nimmt eigene Tage je Lauf. **Bekannter Rückstand:** in der Woche 2031-11-24 stehen 13 synthetische Einteilungen im Heim aus einem abgebrochenen Smoke-Lauf (Aufräumverfahren liegt bei dir/`po`, nichts gelöscht). Das ist kein Fehler der App.
- **Aufräumen:** jeder Ablauf unten endet mit dem Entfernen dessen, was du angelegt hast. Bitte so lassen, sonst findet der Smoke beim nächsten Lauf eine volle Woche.
- Erste Anmeldung als Heim: Wenn `/heim` leer ist, zeigt die Seite **«Beispieldaten laden»** → Meldung «Beispieldaten geladen (synthetisch).»

## 3. Kern von HEIM-DP: der Monatsablauf (R1, Pfade 16 und 18)

Rolle: **Heimleitung** (`kundebs.test`), Seite **`/heim`**, Ansicht **Monat**.

**Pfad 16 — Monat vorschlagen, nichts übernehmen**
1. `/heim` → Ansicht «Monat», einen leeren Monat in der Zukunft wählen.
2. **«Plan vorschlagen»**. Erwartet: Kopf «N Dienste vorgeschlagen · …», Kennzeichnung «Vorschlag laut App», die Zeilen nach Tag gruppiert (Tag aufklappen).
3. **«Zurück zum Plan»**. Erwartet: im Monatsraster ist nichts eingeteilt (der Vorschlag ist gespeichert, aber nicht übernommen).

**Pfad 18 — eine Zeile von Hand ändern, übernehmen, älteren Vorschlag abgelehnt sehen, zurücksetzen**
1. Im leeren Monat **«Plan vorschlagen»** (Vorschlag A). Tab offen lassen.
2. **In einem zweiten Tab:** `/heim`, Ansicht «Woche», eine Woche innerhalb desselben Monats → **«Plan vorschlagen»** (Vorschlag B, neuer). Zweiten Tab schliessen.
3. Zurück im ersten Tab (Vorschlag A): einen Tag aufklappen, bei einer Zeile eine andere Person wählen (oder «— Dienst entfernen —», wenn keine Zeile eine andere Person anbietet) → **«Vorschlag übernehmen»**.
   Erwartet (Negativfall, IMPLEMENTED seit 0199/R4): «Ihr Vorschlag wurde nicht übernommen, weil es einen neueren Vorschlag für diesen Zeitraum oder einen Teil davon gibt; es wurde nichts eingeteilt. Der neueste Vorschlag gilt für KW …. Ihre Änderungen wurden nicht gespeichert.» Im Monatsraster ist nichts eingeteilt.
4. Monat erneut öffnen → **«Plan vorschlagen»** (Vorschlag C, jetzt der neueste) → eine Zeile von Hand ändern → **«Vorschlag übernehmen»**.
   Erwartet: «Vorschlag übernommen: N Dienste eingeteilt …» (oder «teilweise übernommen», wenn die Datenbank einzelne Zeilen ablehnt) und «1 Zeile von Hand geändert.» Das Monatsraster zeigt die übernommenen Dienste mit deiner geänderten Zeile.
5. **Zurücksetzen:** Ansicht «Woche», Woche für Woche des Monats bei jeder eingeteilten Person **«<Name> entfernen»** → «Aus dem Dienst entfernt.» Danach Monat öffnen: keine Dienste mehr.

## 4. Mindestbesetzung nur mit Bestätigung senken (R2, R3; Pfade 14 und 17)

Rolle: Heimleitung, `/heim` → Ansicht **«Einstellungen»**.

**Pfad 17 — Senken im Formular wird zuerst gefragt**
1. Bei einer Mindestbesetzungs-Regel die Gesamtzahl um 1 senken → **«Speichern»**.
   Erwartet: «Nichts wurde gespeichert: Diese Werte senken die Mindestbesetzung an jedem Tag. …» und ein Kasten «bisher X → neu X−1».
2. **«Nicht senken»**. Erwartet: Kasten weg, Regel unverändert.
3. Optional (nicht im Smoke): **«Senken bestätigen»** → «Vorgabe gespeichert. Die Mindestbesetzung ist gesenkt und gilt ab sofort an jedem Tag, auch an schon geplanten Tagen. Bereits eingeteilte Dienste bleiben, wie sie sind.» (R3-Wortlaut). Danach den alten Wert wieder eintragen und speichern (Erhöhen braucht keine Bestätigung).
- **Nicht im Browser prüfbar, nur im CI (IMPLEMENTED, pgTAP 201):** auch ein direkter Datenbankaufruf ohne Bestätigung kann nicht mehr senken (R2, CGR-315).

**Pfad 14 — Regel in eigenen Worten**
1. Unter «Einstellungen» eine Notiz in eigenen Worten schreiben → **«Notiz speichern»** → «Notiz gespeichert (Entwurf). Sie wirkt erst, wenn Sie sie als Regel bestätigen.»
2. Bei der Notiz Station, Schicht, Anzahl und Qualifikation selbst wählen (Hinweis «Keine KI. Formular selbst ausfüllen.») → **«Als Mindestbesetzung bestätigen»** → «Bestätigt. Die Mindestbesetzung gilt ab sofort an jedem Tag …».
3. Eine zweite Notiz → **«Nicht als Regel abbildbar»** → in der Woche erscheint sie unter «Der Plan beachtet diese Punkte nicht.»
4. Beide Notizen löschen; die bestätigte Regel auf den alten Wert zurücksetzen.

## 5. Woche, Personal, Lücken (frühere HEIM-DP-Pakete; Pfade 4–9, 11–13, 15)

Rolle: Heimleitung, `/heim`. Kurzform; die genauen Meldungen stehen im Smoke.

| Pfad | Was du tust | Was du sehen solltest |
|---|---|---|
| 4 | Woche: Person in eine Schicht **«Einteilen»**; «Personal»: Abwesenheit für diesen Tag **«Abwesenheit erfassen»** | «Eingeteilt.», dann «Abwesenheit erfasst. Betroffene Dienste zeigen jetzt die Lücke.»; Woche zeigt die Lücke, Monat «A (S)». Danach Abwesenheit und Einteilung **entfernen**. |
| 15 | Wie 4, dann in der Woche bei der abwesenden Person **«Ersatz suchen»** → **«Wechsel einteilen»** | Kopf «Ersatz für … · Spät», «Feste Regeln, keine KI.», Begründung «… Std. in dieser Woche geplant»; «Ersatz eingeteilt. Der Dienst der abwesenden Person ist freigegeben.» Danach beides entfernen. |
| 7 | Woche: **«Plan vorschlagen»** → **«Vorschlag übernehmen»**; bei einer Restlücke **«Externen Auftrag vorbereiten»** → **«Verwerfen»** | Kennzeichnung «Optimierung (feste Regeln)» und «Arbeitszeitgesetz nicht abschliessend geprüft»; «Vorschlag übernommen: N Dienste eingeteilt.»; «Entwurf verworfen. Die Lücke bleibt.» Danach alle Dienste entfernen. |
| 13 | Woche: **«Plan vorschlagen»**, eine Zeile von Hand ändern, **«Vorschlag übernehmen»** | «1 Zeile von Hand geändert.»; nach Neuladen bleibt der gespeicherte Vorschlag gleich. Danach entfernen. |
| 8 | Geteilten Dienst (zwei Blöcke) vorschlagen und übernehmen | Woche zeigt «Geteilt» mit beiden Zeiten. Danach entfernen. |
| 11 | «Personal» → Person → Monatssoll 40 eintragen | «Monatssoll gespeichert. …», Anzeige «Soll 40 h · geplant … h · Rest … h». Danach leeren. |
| 12 | Person ohne Pensum einteilen | Warnung, «Pensum eintragen», ungültiger Wert abgelehnt, gültiger gespeichert, «Jetzt einteilen». |
| 5 | Lücke → **«Externen Auftrag vorbereiten»** → prüfen und senden; dann als `pflegebs.test` in `/team` übernehmen; zurück als Heim | «Auftrag gesendet: Angebot an alle passenden Teams gleichzeitig.»; Woche: «Externer Auftrag: Gedeckt · Person bestätigt, geprüft für HF». |
| 6 | Wie 5, aber den Auftrag zurückziehen | «Auftrag zurückgezogen. Kein Team erhält das Angebot mehr; die Lücke bleibt.»; `/order`: «Zurückgezogen». |
| 9 | Geteilte Lücke als **ein** Auftrag; Pflegekraft übernimmt | `/field` der Pflegekraft zeigt zwei Block-Karten. |

Pfade 1–3 (Auftraggeber `/order` → Team `/team` → Pflegekraft `/field` → Bericht → Rechnungsentwurf) gehören nicht zu HEIM-DP; sie bleiben im Smoke grün.

## 6. Grenzen (bitte beim Rundgang mitlesen)

- **Keine KI** in HEIM-DP: Plan-, Monats- und Ersatzvorschläge sind feste, prüfbare Regeln («Vorschlag laut App», «Optimierung (feste Regeln)»). Kein Modell angebunden; D-35 Regel A unverändert.
- **Arbeitszeitgesetz nicht abschliessend geprüft** (so auch in der App gekennzeichnet). Mindestbesetzung und Pensum sind Eingaben des Heims, keine klinische Regel von NAVORA. Qualifikationsmatrix bleibt PROPOSED.
- **Nur Simulation, synthetische Daten**; nicht für reale Personen freigegeben.
- **Gelegentliche Datenbank-Zeitüberschreitung auf Staging (STG-DB-57014, OPEN, spätere Liste):** zeigt die Woche oder der Monat einmal keinen Plan, Seite neu laden; Ursache UNKNOWN (Staging-Datenbank, Compute-Grösse ist deine Einstellung). Bitte melden, wenn es wiederholt passiert, mit Uhrzeit.
- Ein Pfad 10 (Operations-Fall) existiert nicht (STG-P10, bekannte Grenze).
- Ein garantierter Personenwechsel im Monat hängt von freien Personen im Beispielheim ab (Folgepunkt STG-SMK-P18-SWAP); ohne freie Person nutzt der Ablauf «— Dienst entfernen —» als Handänderung.
- Abnahme: `ci-repeat` 10/10 liegt vor (46838974122), dann `po` in `ABNAHMEAKTE.md` und deine persönliche Prüfung. «Gemergt» ist nicht «abgenommen».
