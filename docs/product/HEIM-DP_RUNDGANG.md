# HEIM-DP: Rundgang-Anleitung für den Founder auf `navora-staging` (Fassung 2)

**Status:** Fassung 2 von `po`, Live-Sitzung mit dem Founder am 2026-12-04 um 17:01 CET. Auftrag des Founders: «ich fordere die aktualisierung der Anleitung ein, mit der alten kann ich nichts anfangen». Fassung 2 ersetzt Fassung 1 vom 2026-12-02 09:39. Fassung 1 beschrieb noch die alte lange `/heim`-Seite und Datenbank 0201. Seither haben HEIM-VIEWS die Seite ersetzt (FE-149 (2)), und mit HEIM-ACL kamen eigene Logins für Stationsleitung und Mitarbeitende (FE-148).

**Woraus diese Anleitung abgeleitet ist:** aus dem heutigen Code und den automatischen Klickpfaden. Massgeblich sind `src/app/(protected)/heim/page.tsx`, die Meldungstexte in `src/features/home-plan/rules.ts` und die Pfade 15–22 in `tests/staging-smoke/founder-click-paths.spec.ts`. Jeder Text in «…» steht so im Code. `po` hat die Schritte nicht selbst im Browser durchgeklickt.

**Wofür:** Du prüfst persönlich, ob die Heim-Dienstplanung (Block HEIM-DP) so funktioniert, wie vereinbart. Die PO-Abnahme liegt vor (`ABNAHMEAKTE.md` §2, 2026-12-04 15:39). Der Block ist erst abgeschlossen, wenn du ihn geprüft und ausdrücklich abgeschlossen hast (FE-148 (1)). Gate: **Simulation, synthetische Daten**; nicht für reale Personen freigegeben.

**Zeitbedarf:** Teil A (Heimleitung) etwa 30 Minuten, Teil B (Rollen) etwa 20 Minuten. Teil C ist optional.

## 1. Was auf Staging läuft

| Prüfpunkt | Stand | Nachweis (von `po` aus den Rohprotokollen gelesen, im Lauf 2026-12-04 15:39) |
|---|---|---|
| App-Code | gleich wie `1d484f62` und `51b14c5f`; bis `recovery/main` heute sind nur Dokumente und `ROADMAP.md` dazugekommen | `git diff 51b14c5f HEAD` ausserhalb `docs/`: nur `ROADMAP.md` |
| Datenbank `navora-staging` | Migrationen bis `20261021000205` | `staging`-Job, `ABNAHMEAKTE.md` §2 |
| Automatische Klickpfade | alle grün: Pfade 1–9, 11–18 und 22 im Lauf 47293789482; Pfade 19–21 (Stationsleitung, Mitarbeitende, Entzug der Zugänge) im Lauf 47351416921 | `ABNAHMEAKTE.md` §2 |
| Zehnfacher Wiederholungslauf | `ci-repeat` 47279289900 auf `1d484f62`: 22/22 (`db` 10×, `e2e` 10× mit je 298 bestandenen Tests) | `ABNAHMEAKTE.md` §2 |
| Von einer Person durchgeklickt | **nein**; das ist dieser Rundgang | – |

## 2. Vorbereitung

- **Adresse:** `https://navora-staging.onrender.com/login`. Die kostenlose Render-Instanz braucht beim ersten Aufruf manchmal bis zu einer Minute.
- **Vier Konten** (synthetisch). Die Passwörter sind die, die du selbst gesetzt hast; sie gehören nie in GitHub, einen Chat oder ein Dokument.

  | Rolle | E-Mail | Station |
  |---|---|---|
  | Heimleitung (zugleich Auftraggeber) | `kundebs.test@navora.test` | alle Stationen von «Testheim Rhein» |
  | Stationsleitung | `stationsleitung.test@navora.test` | Rhein 2 |
  | Stationsleitung | `stationsleitung2.test@navora.test` | Rhein 1 |
  | Mitarbeitende | `mitarbeit.test@navora.test` | Rhein 2 |

- **Wichtig:** Jeder automatische Smoke-Lauf entzieht den drei Stationskonten am Ende die Zugänge (Pfad 21). Vor Teil B gibst du sie deshalb als Heimleitung selbst (Schritt B0).
- **Konto wechseln:** am einfachsten ein normales Fenster für die Heimleitung und ein privates Fenster für die anderen Konten. Oder abmelden und neu anmelden.
- Am besten auf dem Handy oder mit schmalem Browserfenster (der Smoke prüft 390 px Breite).
- **Nur synthetische Daten eingeben.** Keine echten Namen, keine Gesundheitsangaben.
- **Datum:** Für alles, was du einteilst, nimm einen Monat weit in der Zukunft, z. B. **März 2035**. Die automatischen Pfade arbeiten in eigenen Wochen etwa 3 bis 5 Jahre voraus. Zeigt dein Monat schon Dienste, nimm den nächsten.
- **Direkt hinspringen statt blättern:** Mit ◀ ▶ blättert man nur Woche um Woche. Tippe deshalb nach der Anmeldung eine dieser Adressen in die Adresszeile und wähle dann die Station über «Station» und «Zeigen»:
  - Woche: `https://navora-staging.onrender.com/heim?ansicht=woche&datum=2035-03-05`
  - Tag: `https://navora-staging.onrender.com/heim?ansicht=tag&datum=2035-03-07`
  - Monat: `https://navora-staging.onrender.com/heim?ansicht=monat&datum=2035-03-01`
  - Mitarbeitende: `https://navora-staging.onrender.com/heim?ansicht=personal&datum=2035-03-07`
- **Ist `/heim` beim ersten Mal leer:** «Beispieldaten laden» → «Beispieldaten geladen (synthetisch).»
- **Aufräumen:** Was du einteilst, entfernst du am Ende wieder. Eine Ausnahme ist A5 (siehe dort).

## Teil A: Heimleitung (`kundebs.test@navora.test`)

Anmelden, dann im Menü **«Dienstplanung»** (Seite `/heim`). Oben steht **«Heimleitung · alle Stationen»**. Das Ansichtsmenü zeigt **«Übersicht», «Stationen», «Mitarbeitende», «Einstellungen»**.

### A1. Übersicht (Ansicht A1; Smoke-Pfad 22)

1. **«Übersicht»** öffnen.
   Erwartet: oben die Liste **«Zu erledigen · nächste 14 Tage»** mit einer Zahl in Klammern. Darunter je Station eine Karte mit **sieben Tagesfeldern** und dem Knopf «Station öffnen».
2. Die Legende unter den Karten lesen: «✓ = alle Dienste des Tages besetzt, keine Regel offen · ⚠ = besetzt, eine Regel verletzt und nicht bestätigt · Zahl = so viele Dienste mit Lücke · – = keine Vorgabe».
   Prüfe: Farbe und Zeichen stehen immer zusammen, nie Farbe allein.

### A2. Station, Woche und ein Dienst (Ansicht A2; Pfade 22 und 15)

1. Bei **Rhein 2** auf **«Station öffnen»**.
   Erwartet: die Stationswoche. Oben siehst du die Lückenzeile und den ersten Dienst der Woche, ohne zu scrollen. Die Station wechselst du über die Auswahl «Station» und «Zeigen».
2. Über die Woche-Adresse aus §2 zur Woche ab 5. März 2035 springen (Station Rhein 2 wählen, «Zeigen»). Einen Dienst antippen, z. B. «Früh».
   Erwartet: Das Dienstfeld öffnet sich mit Zeit, Anforderung und Status. Steht ein «⚠», steht daneben immer der Text «Regel verletzt, nicht bestätigt» oder «Regelverletzung von Hand bestätigt».
3. Eine Person auswählen → **«Einteilen»** → «Eingeteilt.»
4. Mit **«✕»** («Dienst schliessen») zurück zur Woche. Die Person steht im Dienst.

### A3. Tag (Ansicht A3; Pfad 22)

1. In der Zeitraum-Leiste **«Tag»** wählen.
   Erwartet: die Dienste dieses Tages als Liste, gut lesbar am Handy.

### A4. Person, Monat und Ausdruck (Ansichten P1 und P2; Pfad 22)

1. **«Mitarbeitende»** → die Person aus A2.3 antippen.
   Erwartet: ihr Plan Tag für Tag mit dem eingeteilten Dienst.
2. **«Drucken»**.
   Erwartet: ein A4-Ausdruck mit ihrem Namen und einer Zeile je Tag (mindestens 28 Zeilen).
3. **Aufräumen:** Zurück zur Woche, den Dienst öffnen, «<Name> entfernen» → «Aus dem Dienst entfernt.»

### A5. Monatsplan vorschlagen, eine Zeile ändern, übernehmen (Pfade 16 und 18)

1. Die Monat-Adresse aus §2 öffnen (März 2035) → **«Plan vorschlagen»** (steht unter der Lückenzeile).
   Erwartet: Kopf «N Dienste vorgeschlagen · …», Kennzeichnung **«Vorschlag laut App»**, Zeilen nach Tag gruppiert. Tage mit Lücke sind schon aufgeklappt.
2. **«Zurück zum Plan»**.
   Erwartet: Im Monat ist **nichts** eingeteilt. Der Vorschlag ist gespeichert, aber nicht übernommen.
3. Optional übernehmen: erneut **«Plan vorschlagen»**, einen Tag aufklappen, bei einer Zeile eine andere Person wählen. Bietet keine Zeile eine an, nimm «— Dienst entfernen —». Dann **«Vorschlag übernehmen»**.
   Erwartet: «Vorschlag übernommen: N Dienste eingeteilt …» (oder «teilweise übernommen», wenn die Datenbank einzelne Zeilen ablehnt) und **«1 Zeile von Hand geändert.»** Der Monat zeigt die Dienste mit deiner Änderung.
4. **Achtung beim Aufräumen nach Schritt 3:** Einen übernommenen Monat entfernt man nur Dienst für Dienst («<Name> entfernen»). Einen Befehl «alles entfernen» gibt es nicht; das kann viele Klicks bedeuten. Du darfst die Dienste in deinem Zukunftsmonat stehen lassen. Nenne dann bitte bei deiner Rückmeldung den Monat; er wird als bekannter Rückstand geführt.

**Negativfall (optional, zwei Tabs):** Einen Monatsvorschlag offen lassen. In einem zweiten Tab für eine Woche desselben Monats «Plan vorschlagen» drücken und den Tab schliessen. Dann im ersten Tab den älteren Monatsvorschlag mit einer geänderten Zeile übernehmen.
Erwartet: Die Meldung sagt, dass der Vorschlag nicht übernommen wurde, weil es einen neueren gibt, nennt dessen Woche und sagt, dass nichts eingeteilt wurde. Der Monat bleibt leer.

### A6. Mindestbesetzung sinkt nur mit Bestätigung (Pfad 17)

1. **«Einstellungen»** → bei einer Mindestbesetzungsregel die Gesamtzahl um 1 senken → **«Speichern»**.
   Erwartet: «Nichts wurde gespeichert: Diese Werte senken die Mindestbesetzung an jedem Tag. …» und ein Kasten «bisher X → neu X−1».
2. **«Nicht senken»**.
   Erwartet: Der Kasten verschwindet, die Regel ist unverändert.
- Nur im CI prüfbar, nicht im Browser (IMPLEMENTED, pgTAP 201): Auch ein direkter Datenbankaufruf ohne Bestätigung senkt nicht.

### A7. Abwesenheit und Ersatz (Pfad 15)

1. In deinem Zukunftsmonat: Station Rhein 1, Dienst «Spät» öffnen → «Eva Fiktiv (HF)» → «Einteilen».
2. **«Mitarbeitende»** → Eva Fiktiv → **«Bearbeiten (Abwesenheit, Pensum, Monatssoll, aktiv)»** → «Abwesend von» und «bis» = derselbe Tag → **«Abwesenheit erfassen»**.
   Erwartet: «Abwesenheit erfasst. Betroffene Dienste zeigen jetzt die Lücke.»
3. Den Dienst wieder öffnen → bei Eva **«Ersatz suchen»**.
   Erwartet: «Ersatz für Eva Fiktiv · Spät», der Hinweis «Feste Regeln, keine KI.» und Optionen mit Begründung, z. B. «… Std. in dieser Woche geplant».
4. Bei der ersten Option **«Wechsel einteilen»**.
   Erwartet: «Ersatz eingeteilt. Der Dienst der abwesenden Person ist freigegeben.»
5. **Aufräumen:** die Ersatzperson im Dienst «entfernen». Dann bei Eva Fiktiv unter «Bearbeiten» die Abwesenheit «entfernen» → «Abwesenheit entfernt.»

## Teil B: Rollen und Rechte (HEIM-ACL; Pfade 19–21)

### B0. Zugänge geben (als Heimleitung)

1. **«Einstellungen»** → Abschnitt **«Zugänge für Stationen»**.
2. Dreimal ausfüllen und jeweils **«Zugang geben»** drücken:

   | E-Mail des Kontos | Rolle | Station |
   |---|---|---|
   | `stationsleitung.test@navora.test` | Stationsleitung | Rhein 2 |
   | `mitarbeit.test@navora.test` | Mitarbeitende | Rhein 2 |
   | `stationsleitung2.test@navora.test` | Stationsleitung | Rhein 1 |

   Erwartet jedes Mal: «Zugang gespeichert. Die Person sieht ab dem nächsten Laden nur ihre Station.» In der Liste steht danach z. B. «Stationsleitung · Station Rhein 2».

### B1. Stationsleitung Rhein 2 (`stationsleitung.test@navora.test`)

1. Im privaten Fenster anmelden.
   Erwartet: Du landest auf `/heim`. Oben steht **«Stationsleitung · Station Rhein 2»**. Im Ansichtsmenü fehlt **«Einstellungen»**.
2. Die Auswahl «Station» bietet **nur Rhein 2** an. Nirgends steht Rhein 1.
3. In deinem Zukunftsmonat einen Dienst öffnen und eine Person einteilen → «Eingeteilt.» Danach wieder entfernen.
4. «Mitarbeitende» → **Ben Beispiel** → «Bearbeiten …» → ein Tag in deinem Zukunftsmonat, Art **«Ferien»** → «Abwesenheit erfassen».
   Erwartet: «Abwesenheit erfasst. Betroffene Dienste zeigen jetzt die Lücke.»
- Nur im Smoke prüfbar, nicht im Browser (IMPLEMENTED, Pfad 19 und pgTAP-Matrix): Ein im Browser gefälschter Befehl für Rhein 1 wird von der Datenbank abgelehnt («Dafür fehlt Ihnen das Recht in diesem Heim.»).

### B2. Mitarbeitende Rhein 2 (`mitarbeit.test@navora.test`)

1. Abmelden und als Mitarbeitende anmelden.
   Erwartet: **«Mitarbeitende · Station Rhein 2»**, nur Rhein 2.
2. Einen Dienst öffnen.
   Erwartet: kein Eingabefeld, kein «Einteilen», kein «entfernen». Du kannst nur lesen.
3. «Mitarbeitende» → Ben Beispiel → der Tag aus B1.4.
   Erwartet: dort steht nur **«abwesend»**, nie «Ferien». Es gibt kein «Bearbeiten».

### B3. Stationsleitung Rhein 1 (`stationsleitung2.test@navora.test`)

1. Abmelden und anmelden.
   Erwartet: **«Stationsleitung · Station Rhein 1»**, nur Rhein 1, nirgends Rhein 2.

### B4. Aufräumen und Entzug

1. Als Stationsleitung Rhein 2: Ben Beispiel → «Bearbeiten …» → die Abwesenheit aus B1.4 «entfernen» → «Abwesenheit entfernt.»
2. Als Heimleitung: «Einstellungen» → «Zugänge für Stationen» → bei allen drei Konten **«Zugang entziehen»**.
   Erwartet: «Zugang entzogen. Die Person sieht ab sofort nichts mehr von diesem Heim.»
3. Als Mitarbeitende neu laden.
   Erwartet: «Ihr Zugang ist keinem Heim zugeordnet.»

## Teil C: optional, frühere HEIM-DP-Pakete als Regression

| Smoke-Pfad | Was du tust | Was du sehen solltest |
|---|---|---|
| 14 | «Einstellungen»: Heimregel als Notiz in eigenen Worten speichern, im Formular bestätigen; eine zweite Notiz als «Nicht als Regel abbildbar» markieren | Hinweis «Keine KI. Formular selbst ausfüllen.»; die zweite Notiz erscheint unter «Der Plan beachtet diese Punkte nicht.» Danach beide löschen. |
| 7, 13 | Station → «Woche» → «Plan vorschlagen», eine Zeile ändern, «Vorschlag übernehmen»; bei einer Restlücke «Externen Auftrag vorbereiten» → verwerfen | «Optimierung (feste Regeln)», «Arbeitszeitgesetz nicht abschliessend geprüft»; «1 Zeile von Hand geändert.» Danach entfernen (Dienst für Dienst). |
| 5, 6 | Bei einer Lücke im geöffneten Dienst «Externen Auftrag vorbereiten» → senden; als `pflegebs.test@navora.test` in `/team` übernehmen oder als Heim zurückziehen | Die Woche zeigt den externen Auftrag als gedeckt oder zurückgezogen. Ein gesendeter Auftrag bleibt auf Staging stehen. |
| 11, 12 | «Mitarbeitende» → Person → «Bearbeiten …» → Monatssoll oder Pensum | Soll, geplant und Rest; ohne Pensum eine Warnung mit «Pensum eintragen». Danach wieder leeren. |

## 3. Grenzen (bitte mitlesen)

- **Keine KI in HEIM-DP.** Plan-, Monats- und Ersatzvorschläge sind feste, prüfbare Regeln und mathematische Optimierung («Vorschlag laut App», «Optimierung (feste Regeln)», «Feste Regeln, keine KI.»). Es ist kein KI-Modell angebunden und kein Testersatz im Ablauf. D-35 Regel A ist unverändert.
- **Arbeitszeitgesetz nicht abschliessend geprüft** (so steht es in der App). Mindestbesetzung, Pensum und Monatssoll sind Eingaben des Heims, keine klinische Regel von NAVORA. Die Qualifikationsmatrix bleibt PROPOSED.
- **Rollen, wie vereinbart (FE-148 (2)):**
  - Den Monatsvorschlag für das ganze Heim und die Heim-Einstellungen hat nur die Heimleitung.
  - Eine Stationsleitung teilt nur Personal ihrer eigenen Station ein (HEIM-ACL-F1, stationsübergreifendes Einteilen, steht auf der späteren Liste).
  - Ob die Rollen `planner` und `viewer` heimweit bleiben, ist deine offene Frage (HEIM-ACL-F2).
- **Staging ist langsam (kostenlose Instanz).** Zeigt eine Seite einmal keinen Plan, nutze «Neu laden» oder lade die Seite im Browser neu. Passiert es wiederholt, bitte mit Uhrzeit melden. Das Thema Staging-Last ist nach FE-150 (2) zurückgestellt.
- **Smoke-Rückstand:** Abgebrochene Smoke-Läufe können synthetische Einteilungen in einzelnen Wochen etwa 3 bis 5 Jahre voraus hinterlassen. Das ist kein Fehler der App; nimm deshalb einen Monat in 2035.
- **Sicherheitssignale:** Ein verspäteter Lauf der Sicherheitssignale meldet sich heute nicht selbst (CGR-325). Das ist nicht Teil von HEIM-DP; daran arbeitet das Paket SIG-RUN-HEALTH (#2203).
- Einen Pfad 10 gibt es nicht. Die Pfade 1–3 (Auftrag → Team → Einsatz → Bericht → Rechnungsentwurf) gehören nicht zu HEIM-DP.

## 4. Deine Rückmeldung

Bitte auf [#1994](https://github.com/Ivica1984/navora-mvp/issues/1994) kurz schreiben:

- **«HEIM-DP Rundgang: abgeschlossen»**, oder
- die Abweichung mit Schritt (z. B. B2.3), Uhrzeit und dem gezeigten Text.

Eine Abweichung im vereinbarten Hauptablauf meldet `po` als Befund. Alles andere kommt auf die spätere Liste (FE-150 (7)(b)). Hast du in A5 einen übernommenen Monat stehen lassen, nenne bitte den Monat.

## Änderungsprotokoll

- 2026-12-04 17:01 (`po`, Live-Sitzung, Founder-Auftrag): Fassung 2. Neu aufgebaut auf HEIM-VIEWS (Übersicht A1, Station A2, Tag A3, Person P1, Druck P2), HEIM-ACL (drei Stationskonten, Zugänge geben und entziehen, Teil B) und Datenbank 0205. Teil A vollständig aus den Smoke-Pfaden 15–18 und 22 abgeleitet, Teil B aus den Pfaden 19–21. Hinweis zum Aufräumen eines übernommenen Monats ergänzt (kein Befehl «alles entfernen»). Die Rückstandswoche 2031-11-24 ist durch den allgemeinen Hinweis ersetzt, weil ihr heutiger Stand UNKNOWN ist.
- 2026-12-02 09:39 (`po`): Fassung 1 aus dem `eng`-Entwurf (#2107).
