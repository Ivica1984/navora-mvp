# Yunelora Founder Executive Report

**Für:** den Owner (Founder) · **Verfasst von:** Product Owner (`po`) · **Ausgabe:** KW 51, Stand Freitag, 18. Dezember 2026, 09:39 (Europe/Zurich), geplanter PO-Lauf 09:39 (Signal-Lauf; der Lauf von 00:39 hat den Bericht nicht geschrieben) · **Vorausgabe:** KW 50 (11.12.2026, in der Git-Historie) · **Nächste Ausgabe:** Freitag, 25. Dezember 2026 · **Rhythmus:** jeden Freitag neu, im ersten Signal-Lauf des Freitags (FE-105)

**Dieses Dokument ist das primäre Entscheidungsdokument des Owners.** Quellen: [Blueprint V3.2](ARCHITECTURE_REVIEW_AND_IMPLEMENTATION_BLUEPRINT_V3.md) §8, §10, §11, Stand 3.2.153; [`ABNAHMEAKTE.md`](ABNAHMEAKTE.md) §2; [`FOUNDER_DECISIONS.md`](FOUNDER_DECISIONS.md) (bis FE-169); [`../agents/NEXT_CAPABILITY.md`](../agents/NEXT_CAPABILITY.md). Der PO hat keine Tests selbst ausgeführt; alle Nachweise sind aus CI-Job-Protokollen, der GitHub-Actions-Liste und der PR-Liste gelesen. Jede Aussage ist gekennzeichnet: IMPLEMENTED, PLANNED, OPEN, UNKNOWN. Produktname «Yunelora» (FE-155); technische Namen (`navora-staging`, Repository) bleiben.

## Auf einen Blick (1 Minute)

- **Viel gebaut, nichts abgenommen.** 61 Engineering-Pakete gemergt (Vorwoche 39), alle im Block TEAM. Abnahmen diese Woche: **keine**; die letzte war am 07.12. (TEAM-1, TEAM-2). Nach Ihrem Entscheid FE-166 wird Block TEAM **einmal** übergeben und geprüft, wenn er ganz gebaut ist.
- **Was die Pflegefachperson auf `/field` und `/team` jetzt zusätzlich hat (IMPLEMENTED in CI, auf Staging nicht voll belegt):** Text, den sie tippt, geht bei einer Fehlerseite oder ohne Netz nicht mehr verloren (FIELD-TEXT-KEEP, FIELD-NO-NET); eine Liste, die nicht geladen werden kann, sagt das, statt «nichts zu tun» vorzutäuschen, und ihr Tag bleibt (TEAM-DEGRADE 1/2, FIELD-DEGRADE-1a/1b, EMPTY-FORM-GUARD); kein Einsatz wird in eine Pause oder in einen geschlossenen Fall verschoben (PAUSE-MOVE, -F1); ein Vertragsende gibt spätere Schichten frei (CONTRACT-END-COVER); eine Abwesenheit geht nicht mehr durch eine Sperr-Reihenfolge verloren (TAP-LOCK-ORDER, -F1); überlappende, übernommene Einsätze zählen als belegt (FIELD-COVER-OVERLAP, Ihr Entscheid FE-168); Speichern wartet nicht mehr hinter Hintergrundprüfungen (OVERLAP-READ, QUEUE-READ); nach dem Passwort wird sie sicher weitergeführt (SIGN-IN-WAIT).
- **Ehrlicher Engpass: die Staging-Datenbank steht immer wieder still.** Von 77 Staging-Rundgängen erfüllt **keiner** die Abnahmebedingung R6 (alle Pfade grün, ohne Zeitüberschreitung `57014`). Darum ist der Block TEAM nicht übergebbar. Alle 18 langen Stillstände seit 12.12. begannen, während unsere eigenen Klickpfade liefen. Seit heute 09:41 läuft deshalb eine **Probe von drei Tagen (SMK-MORNING):** Klickpfade nach einem Merge nur noch zwischen 06:00 und 13:00 Uhr. Das ist ein starker Hinweis, kein Beweis. Ihr Entscheid FE-165/FE-169 gilt: zuerst ohne Zusatzkosten, vorerst kein grösserer Staging-Plan.
- **Ein Fehler des PO:** Eine Prüfbereit-Meldung kam um 01:01 während eines PO-Laufs; die späteren Läufe haben sie nicht gesehen. Zwei Pakete warteten acht Stunden. Behoben in der Arbeitsweise des PO (Signal-Prüfung liest jede unbeantwortete Prüfbereit-Meldung).
- **KI-Ehrlichkeit:** In keiner Umgebung ist ein KI-Modell in einem getesteten Pfad aktiv. Teamplanung und Heimplan-Optimierer sind **feste Regeln und Mathematik**. D-35 Regel A bleibt: keine Klienten- oder Personaldaten an einen KI-Dienst.

## 1. Abgeschlossene Lieferungen

### 1.1 Für die Simulation abgenommen (KW 51)

Keine. Letzte Abnahme: TEAM-1 und TEAM-2 am 07.12. (`3f7db184`, `ci-repeat` 22/22, `staging-smoke` 24/24). Vollständig in `ABNAHMEAKTE.md` §2.

### 1.2 Gemergt, Abnahme offen (Block TEAM, 11.12. bis 18.12.)

| Gruppe | Pakete | Was sich für eine Person ändert | Stand |
|---|---|---|---|
| Kein stiller Datenverlust auf dem Handy | FIELD-TEXT-KEEP, FIELD-NO-NET, FIELD-DRAFT-MISSING, EMPTY-FORM-GUARD | Getippter Text bleibt; ein Formular, das nicht gelesen werden konnte, speichert nichts Falsches; zum abgeschlossenen Einsatz gibt es immer den Berichtsentwurf | IMPLEMENTED (CI); Abnahme OPEN |
| Ehrlich bei Ladefehlern | TEAM-DEGRADE 1/2, FIELD-DEGRADE-1a/1b, READ-RETRY, GUARD-NO-PILEUP | Eine fehlende Liste wird benannt, der Rest der Seite bleibt; ein verlorener Lesevorgang wird einmal wiederholt | IMPLEMENTED (CI; 1a mit Migration 0238); Abnahme OPEN |
| Planungsregeln Team | PAUSE-MOVE, PAUSE-MOVE-F1, CONTRACT-END-COVER, FIELD-COVER-OVERLAP, TAP-LOCK-ORDER, -F1, VISIT-STEP-RECHECK | Kein Einsatz in einer Pause oder in einem geschlossenen Fall; Vertragsende gibt Schichten frei; Überlappung ist sichtbar; Abwesenheit geht nicht verloren | IMPLEMENTED (CI; Gates `cra`/`uxa` je Paket clear); Abnahme OPEN |
| Tempo und Stabilität der Datenbank | FIELD-57014b, -57014c (C1–C4), -57014d (D1, D2), FIELD-SINCE-FAST, FIELD-ASSESS-COUNT, OVERLAP-READ, QUEUE-READ | Weniger Datenbanklast pro Seite; Speichern wartet nicht hinter Prüfungen | IMPLEMENTED (CI); Wirkung auf Staging UNKNOWN |
| Anmeldung | SIGN-IN-WAIT | Nach dem Passwort weitergeführt, nie auf eine geratene Startseite | IMPLEMENTED (CI); Abnahme OPEN |
| Darstellung | TEAM-HOURS-HYDRATE, OPS-AGE-HYDRATE, TEAM-DUE-HYDRATE, TEAM-WIDTH-390, -F1 | Keine springenden Zeiten; lange Namen bleiben auf 390 px in der Karte | IMPLEMENTED (CI) |
| Test- und Staging-Instrumente | 25 Pakete (u. a. SMK-WINDOW, SMK-HOST-READY, SMK-HOST-LAG, SMK-ORDER, SMK-P3-WINDOW, SMK-P3-REOPEN, heute **SMK-MORNING**) | Ehrlichere Aussage des Staging-Rundgangs; kein Lauf ist grün, wenn ein Pfad nicht lief | IMPLEMENTED |

### 1.3 Ihre Entscheide diese Woche (FE-165 bis FE-169, alle von `eng` übermittelt, vom PO nicht selbst gehört)

FE-165 Staging-Sättigung zuerst technisch und ohne Zusatzkosten lösen; FE-166 **Block TEAM fertig bauen, dann eine einzige Übergabe an `po`** («Teilmerges, eine Übergabe»); FE-167 LEAVE1-Prüfung in `team_open_visits` mitbauen; FE-168 FIELD-COVER-OVERLAP jetzt bauen (gebaut und gemergt am 14.12.); FE-169 vorerst kein grösserer, bezahlter Staging-Plan, weiterbauen statt auf R6 warten. Volltext: `FOUNDER_DECISIONS.md`.

## 2. Laufende Arbeit (Reihenfolge *Active now*)

| Paket | Stand | Kennzeichnung |
|---|---|---|
| SMK-MORNING (#2809) | heute gemergt (`df518333`); Probe bis 21.12.; Auswertung durch `eng` mit demselben Skript; Grenzen vorab festgelegt (0–3 lange Stillstände: Regel bleibt; ab 9: zurück) | IMPLEMENTED, Wirkung OPEN |
| SIGN-IN-WAIT-F1 (#2811) | «Abmelden» auf `/start` wirkt sofort und meldet dieses Gerät sicher ab; alle CI-Jobs grün; Frage zum Testkonto heute beantwortet; danach Gates `uxa`, `cra` | PLANNED bis Merge |
| SIGNED-OUT-SAID, SMK-GO-ON, FIELD-DEGRADE-1-F1, SIGNAL-READ-LIMIT, PAUSE-MOVE-F2, SAVED-SAID, LOOK-BACK-UNSEEN | Verträge durch `po` zuerst; vor realen Personen | PLANNED |
| SIGN-OUT-SCOPE, SIGN-OUT-ONE-PATH | «Abmelden» beendet heute die Sitzung auf allen Geräten; vor realen Personen klären | OPEN |
| PROD1 (#2373) | Migrationen nach `yunelora-prod` nur aus CI; wartet nach FE-161 hinter dem Team-Block | PLANNED |

## 3. Owner Decision Board (offen)

| # | Frage | Dringlichkeit |
|---|---|---|
| Staging-Datenbank | Falls die Probe SMK-MORNING die Stillstände nicht beseitigt (Ergebnis ab 21.12.), kommt die Frage nach einem grösseren Staging-Plan mit neuen Messwerten zu Ihnen zurück (FE-169 (a)). Jetzt nichts zu tun | mittel, ab 21.12. |
| FE-164 Domain | Falls noch nicht erledigt: in Render die Domain `app.yunelora.ch` auf `navora-staging` verschieben (Weg A, umkehrbar). Stand für `po` UNKNOWN | hoch: dann sehen Sie alles Gebaute unter Ihrer Domain |
| G-1 / D-43 | Ernennung einer Clinical Owner (D-15, D-16 nur vorläufig); nötig für jede klinische Regel und für Phase B | hoch vor Phase B |
| D-44 | Rechtsform und Vertragsweg der Teams; wer stellt die Rechnung | hoch vor realer Rechnung |
| D-14 | Höhe der Monatsgebühr je VZE (Basis entschieden, FE-115) | mittel |
| STG-SMK-GROWTH | Aufräumen synthetischer Testaufträge auf `navora-staging` (Kundenkonto mit über 1 000 offenen Aufträgen); bleibt als Folgepunkt von `po` benannt, Ihre Freigabe oder Ihr Nein steht aus | mittel |
| HEIM-DP Rundgang | Ihre persönliche Prüfung nach `HEIM-DP_RUNDGANG.md` (FE-148 (1)) | mittel |
| D-41 / D-2, B0-6, GM-2 | KI-Pfad und Hosting für reale Daten; Repository-Schutz; B2B-Preise | vor Phase B / mittel |

## 4. Kritischer Pfad

Probe SMK-MORNING (bis 21.12.) → ein Staging-Rundgang `full=yes` ohne `57014` (R6) → `ci-repeat` 10/10 auf einem integrierten Commit → **eine Übergabe Block TEAM** an `po` (FE-166) → Abnahme TEAM (Simulation) → PROD1–3 (FE-161) → **M9 Phase A am 2027-03-12** (12 Wochen). Engpass: **Stillstand der Staging-Datenbank** (Ursache UNKNOWN). Risiko: Werden weiter viele kleine Pakete gemergt, ohne dass ein Rundgang voll grün wird, wächst der ungeprüfte Bestand.

## 5. Kennzahlen (Blueprint §10)

| Kennzahl | Wert KW 51 (11.12. 00:39 bis 18.12. 09:50) | Kennzeichnung |
|---|---|---|
| M-13 Nordstern (direkte Pflegezeit), M-15/M-16, M-11/M-17, M-19, M-18 | in Phase A nicht messbar; keine echten Teams | UNKNOWN |
| M-14 CI-Gesundheit `recovery/main` | `ci` auf Push: 284 grün, 23 rot, 1 abgebrochen, 3 laufend | IMPLEMENTED (aus der Actions-Liste gezählt) |
| Staging-Rundgang `staging-smoke` (Push) | **10 grün, 184 rot**, 115 abgebrochen, 2 laufend. Viele rote Läufe sind bewusst rot (ausserhalb der Tagesfenster, Host nicht bereit, keine Pfade gestartet) | IMPLEMENTED (Zählung); Ursache je Lauf nicht einzeln geprüft |
| R6-Fenster (Abnahmebedingung Block TEAM) | 77 gezählt, **0 erfüllt** | IMPLEMENTED (aus den Läufen der PO-Läufe gezählt) |
| Engineering-PRs gemergt (`feature/`, `feat/`, `fix/`) | 61 (Vorwoche 39) | IMPLEMENTED (aus der PR-Liste gezählt) |
| PRs gemergt insgesamt | 315 (inkl. Rollen-Dokumente und PO-Läufe) | IMPLEMENTED |
| Abnahmeakten | keine neue; letzte 07.12. | IMPLEMENTED |
| M-03 Durchlaufzeit (Beispiel SMK-MORNING) | genehmigt 17.12. 23:39 → prüfbereit 18.12. 01:01 → Merge 09:41 (≈ 10 h, davon ≈ 8,5 h Warten auf `po`) | IMPLEMENTED |
| Automatisierte Tests (CI, auf `06c9dc2e`) | `db` 10 856 pgTAP-Tests; `e2e` 476 bestanden, 3 übersprungen (Tageszeit); `app` grün (lokal von `eng`: 3 601 Unit-Tests) | IMPLEMENTED (aus dem Prüfbereit-Bericht mit Job-Links; Unit-Zahl lokal) |
| Planungsanteil durch Yunelora (Ziel ca. 80 %, FE-125) | nicht gemessen | UNKNOWN |

## 6. Risiken

| Risiko | Wirkung | Gegenmassnahme |
|---|---|---|
| Staging-Datenbank steht still | Block TEAM kann nicht übergeben werden; nichts gilt als auf Staging geliefert | Probe SMK-MORNING; Datenbanklast gesenkt (FIELD-57014b–d); bei Misserfolg neue Messwerte an Sie (FE-169) |
| Grosser ungeprüfter Bestand (61 Pakete in einer Woche, keine Abnahme) | Fehler zeigen sich erst bei der Übergabe | eine Übergabe nach FE-166 mit `ci-repeat` 10/10 und vollem Rundgang |
| «Abmelden» beendet die Sitzung auf allen Geräten | Überraschung im Alltag (z. B. Handy und Tablet) | SIGN-OUT-SCOPE, SIGN-OUT-ONE-PATH vor realen Personen |
| PO-Signal verpasst (heute 8 h) | Wartezeit für `eng` | Signal-Prüfung liest jede unbeantwortete Prüfbereit-Meldung |
| Kein KI-Modell im getesteten Pfad | Kernversprechen «KI-first» noch nicht sichtbar | Teamplanung zuerst als feste Regel; KI-Pfad erst nach D-41 |
| Reale Daten | Clinical Owner, Rechtsform, G-COACH offen | Phase-B-Tor; D-35 Regel A bleibt |

## 7. Die nächsten 7 Tage (18. – 25. Dezember 2026)

1. Probe SMK-MORNING bis 21.12. auswerten (`eng` zählt, `po` entscheidet nach den vorab festgelegten Grenzen).
2. SIGN-IN-WAIT-F1 prüfen (Gates `uxa`, `cra`) und mergen; Vertrag SIGNED-OUT-SAID schreiben.
3. Sobald ein Rundgang `full=yes` ohne `57014` ist: `ci-repeat` 10/10 und die eine Übergabe Block TEAM; Bericht an Sie mit Klickpfad.

## 8. Founder Actions

1. **Falls noch nicht erledigt:** Domain `app.yunelora.ch` in Render auf `navora-staging` verschieben (FE-164, Weg A).
2. Hinweis: Wer zwischen 06:00 und 13:00 auf Staging als «Pflege Nord» angemeldet ist, kann ab SIGN-IN-WAIT-F1 vom morgendlichen Rundgang abgemeldet werden; einfach neu anmelden.
3. Optional: Rundgang HEIM-DP; Kandidatin für die Clinical Owner benennen (G-1).

## Pflege dieses Berichts

- Der PO schreibt diesen Bericht jeden Freitag neu, aus Blueprint V3.2 §8, §10, §11. Die Vorwoche bleibt in der Git-Historie.
- Ein beantworteter Entscheid verschwindet aus §3 und erscheint in §1 der nächsten Ausgabe.
- Unbekannte Werte stehen als UNKNOWN da und werden nie stillschweigend geschätzt. Engineering-Zahlen in §5 sind aus der GitHub-Actions- und PR-Liste gezählt, nicht aus jedem Protokoll gelesen.
- Keine Personen- oder Gesundheitsdaten in diesem Dokument.
