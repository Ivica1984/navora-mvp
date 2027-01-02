# Yunelora Founder Executive Report

**Für:** den Owner (Founder) · **Verfasst von:** Product Owner (`po`) · **Ausgabe:** KW 53, Stand Freitag, 1. Januar 2027, 11:39 (Europe/Zurich), geplanter PO-Lauf 11:39 (erster Signal-Lauf des Freitags) · **Vorausgabe:** KW 52 (25.12.2026, in der Git-Historie) · **Nächste Ausgabe:** Freitag, 8. Januar 2027 · **Rhythmus:** jeden Freitag neu, im ersten Signal-Lauf des Freitags (FE-105)

**Dieses Dokument ist das primäre Entscheidungsdokument des Owners.** Quellen: [Blueprint V3.2](ARCHITECTURE_REVIEW_AND_IMPLEMENTATION_BLUEPRINT_V3.md) §8, §10, §11, Stand 3.2.153; [`ABNAHMEAKTE.md`](ABNAHMEAKTE.md) §2; [`FOUNDER_DECISIONS.md`](FOUNDER_DECISIONS.md) (bis FE-178); [`../agents/NEXT_CAPABILITY.md`](../agents/NEXT_CAPABILITY.md); die gemeinsame Übergabe von `eng` auf [#3104](https://github.com/Ivica1984/navora-mvp/pull/3104#issuecomment-8279041675). Der PO hat keine Tests selbst ausgeführt; Nachweise sind aus den Check-Runs, der GitHub-Actions-Liste und der PR-Liste gelesen; Render- und Datenbankangaben stammen von `eng`. Jede Aussage ist gekennzeichnet: IMPLEMENTED, PLANNED, OPEN, UNKNOWN. Produktname «Yunelora» (FE-155); technische Namen (`navora-staging`, Repository) bleiben.

## Auf einen Blick (1 Minute)

- **Ihr Auftrag FE-175 ist gebaut und übergeben (IMPLEMENTED, nicht gemergt).** Heute 11:34 meldete `eng` alle vier Pakete gemeinsam prüfbereit. Jeder Kopf ist in allen CI-Jobs grün: `db` mit 11 631 pgTAP-Tests, `e2e` mit 539 Tests.
  - TEAM-AUTOPLAN-2: bei zwei gleich geeigneten Kolleginnen entscheidet die Wegzeit.
  - PATH23-RESIDUE: Pfad 23 wird robuster.
  - AG-1: Konto und Ansicht je Auftraggeber.
  - AG-2: eine Privatperson fragt Pflege zu Hause an, ein Spital meldet einen Austritt.
- **Heute vom PO:** die vier Verträge sind freigegeben, mit den PO-Antworten ([Freigabe](https://github.com/Ivica1984/navora-mvp/pull/3104#issuecomment-8279174690)). Das Gate-Fenster ist geöffnet. `cra`, `uxa` und `lca` sind gestartet. Der Start von `aia` wurde von der Berechtigungsprüfung dieser Sitzung abgelehnt; `aia` ist per PR-Kommentar angefragt. Gemergt wird von unten nach oben, je Lauf eine Engineering-PR: #3104 → #3114 → #3112 → #3115.
- **Zwei Einstellungen nur durch Sie (Secrets, §8):** `STAGING_SMOKE_PW_ADMINBS` und `STAGING_SMOKE_PW_AG1`. Sie blockieren keinen Merge. Ohne sie melden die Staging-Pfade 23–26, 28 und 29 nach dem Merge eine benannte Vorbedingung statt Grün. `STAGING_SMOKE_PW_KUNDE2BS` (R1, Block TEAM) ist seit 26.12. ebenfalls offen.
- **Neun Engineering-Pakete gemergt** (Vorwoche 23), dazu 2 Migrationen (0248, 0249):
  - TEAM-FOLLOWUPS: die übrige Folgeliste von Block TEAM in einer PR.
  - READ-COST-PAA Schritt 1: der Vorschlag nach einer Abwesenheit liest nur noch halb so lang (Messung auf CI).
  - Testinstrumente: SMK-GAP-DAYS 1 und 1b, SMK-STMT-DELTA, SMK-P1-BAND, CI-E2E-BUDGET, CI-SMOKE-CI-WAIT.
  - **Abgenommen:** SMK-SCOPE-DOCS am 28.12. (Testinstrument, `ci-repeat` 10/10). Block TEAM selbst ist nicht abgenommen.
- **KI-Ehrlichkeit:** alles oben sind **feste Regeln**. Die Distanz ist eine synthetische Tabelle von 13 Basler Postleitzahlen, nie Wohnort oder GPS. Kein KI-Modell ist angeschlossen. D-35 Regel A bleibt.

## 1. Abgeschlossene Lieferungen

### 1.1 Für die Simulation abgenommen (KW 53)

SMK-SCOPE-DOCS (Testinstrument: der Staging-Rundgang sagt, was er prüft und was nicht), abgenommen am 28.12. nach `ci-repeat` 10/10 auf `bd3e62ca` (Lauf 52258803433). Keine Produktabnahme. Letzte Produktabnahme: TEAM-1 und TEAM-2 am 07.12. (`3f7db184`).

### 1.2 Gemergt, Abnahme offen (26.12. bis 1.1.)

| Paket | Was sich für eine Person ändert | Stand |
|---|---|---|
| TEAM-FOLLOWUPS (#3012, FE-174) | die restlichen Folgepunkte von Block TEAM in einem Zug; Staging-Fenster vom 30.12.: Pfade 24, 25, 26 grün | IMPLEMENTED; Abnahme OPEN |
| READ-COST-PAA Schritt 1 (#3069, Fix #3078) | der Vorschlag nach einer Abwesenheit liest jede Prüfung eines Mitglieds einmal; Messung auf CI: 0,43 bis 0,48 der bisherigen Zeit, 0 abweichende Zeilen | IMPLEMENTED; Abnahme OPEN |
| SMK-GAP-DAYS 1, 1b; SMK-STMT-DELTA; SMK-P1-BAND | Rundgang zählt nur echte eigene Übernahmen; protokolliert, welche Abfragen die schlechten Minuten füllen; Pfad 1 nimmt nur seinen eigenen Auftrag | IMPLEMENTED (Testinstrumente) |
| CI-E2E-BUDGET, CI-SMOKE-CI-WAIT | CI scheitert nicht mehr um Mitternacht; Staging-Prüfungen warten lange genug auf CI | IMPLEMENTED |

### 1.3 Ihre Entscheide diese Woche (FE-174 bis FE-178, alle von `eng` übermittelt, vom PO nicht selbst gehört)

- **FE-174:** die übrigen Folgepunkte von Block TEAM kommen in einer Sammel-PR (gemergt als TEAM-FOLLOWUPS).
- **FE-175:** TEAM-AUTOPLAN-2, AG-1, AG-2 und Pfad 23 bauen; vier PRs, eine Übergabe (heute erfolgt).
- **FE-176:** TEAM-AUTOPLAN-2 fertig coden.
- **FE-177:** das PLZ-Feld einbauen; den Versionssprung entscheidet `po` (Option B für Phase A).
- **FE-178:** Lernpflicht vor jedem `eng`-Lauf.
  - Der Schritt 0 in `CLAUDE.md` liegt als #3122 zum Merge bereit.
  - Den Prompt der stündlichen Engineering-Aufgabe ändern nur Sie (§8).

## 2. Laufende Arbeit (Reihenfolge *Active now*)

| Paket | Stand | Kennzeichnung |
|---|---|---|
| TEAM-AUTOPLAN-2 #3104 (`498ab302`) | Gate-Fenster offen: `aia`, `uxa`, `cra` (beratend), `lca` (nur die Frage zu W8) | IMPLEMENTED (CI); Merge OPEN |
| PATH23-RESIDUE #3114 (`bd3c1d02`) | kein Gate (nur Testcode); Merge nach #3104 | IMPLEMENTED (CI); Merge OPEN |
| AG-1 #3112 (`9d2b719a`) | Gate-Fenster offen: `uxa`, `lca`, `cra` (beratend) | IMPLEMENTED (CI); Merge OPEN |
| AG-2 #3115 (`9093a965`) | Gate-Fenster offen: `lca`, `cra`, `uxa`, `aia` | IMPLEMENTED (CI); Merge OPEN |
| Teilblock-Abnahme FE-175 | nach dem letzten Merge: `ci` grün, `ci-repeat` 10/10, Tor «Simulation, synthetische Daten» | PLANNED |
| Block TEAM Abnahme | R1 (Ihr Secret `STAGING_SMOKE_PW_KUNDE2BS`) → `ci-repeat` 10/10 → Abnahmeakte | OPEN |
| LEARN-GUARD (FE-178 (c)) | Maschinenprüfung der Lernpflicht; nach den vier Merges | PLANNED |
| RN-3-Rest, PROD1–3 | nach den vier Paketen (FE-175 (a)) | PLANNED |

**Gesperrt, schliesst fehl (unverändert, nicht vom PO beantwortet):** Anfrage für eine andere Person (AG-Q2, `lca`), Akut- und Übergangspflege, Pflegeinhalte durch den Kunden gewählt, ärztliche Anordnung (AG-Q1, `cra`/`lca`), Spitalschichten (AG-Q3), Personalverleih (AG-Q4).

## 3. Owner Decision Board (offen)

| # | Frage | Empfehlung des PO | Dringlichkeit |
|---|---|---|---|
| Secrets Staging | `STAGING_SMOKE_PW_ADMINBS` (Einschaltschritt der Tagesplanung), `STAGING_SMOKE_PW_AG1` (Konten je Auftraggeber), `STAGING_SMOKE_PW_KUNDE2BS` (R1) | setzen; Weg in §8 | hoch (Staging-Nachweis der vier Pakete und Abnahme TEAM) |
| FE-178 (b) | Schritt 0 «zuerst LEARNINGS lesen» in den Prompt der stündlichen Engineering-Aufgabe | ja; nur Sie können das | mittel |
| Signalregel | Vertragsentwurf oder Frage von `eng` an `po` als eigenes PO-Signal | ja (wie KW 52) | mittel |
| P-1 (neu, Vorschlag) | Anfragen von Privatpersonen direkt an die Teams statt über `/intake` | als Folgepaket mit der Bedarfsabklärung durch die Pflegefachperson (D-AG2-1 (c)), braucht `cra`; Phase A über `/intake` | mittel, nach den vier Merges |
| FE-164 Domain | `app.yunelora.ch` in Render auf `navora-staging` (Weg A). Stand UNKNOWN | ja | hoch |
| G-1 / D-43 | Ernennung einer Clinical Owner | ja, vor Phase B | hoch vor Phase B |
| `/field`-Geräte, D-44, D-14, D-41/D-2, B0-6, GM-2, HEIM-DP | unverändert wie KW 52 | – | mittel / vor Phase B |

## 4. Kritischer Pfad

Gate-Fenster der vier Köpfe → Merge #3104 → #3114 → #3112 → #3115 (je ein PO-Lauf, je Staging-Nachweis) → Ihre drei Secrets → grüner Staging-Rundgang mit den Pfaden 23–29 → `ci-repeat` 10/10 → Abnahme Teilblock FE-175 und Block TEAM (Simulation) → RN-3-Rest, PROD1–3 → **M9 Phase A am 2027-03-12 (10 Wochen)**.

Engpässe:
- Ihre Secrets: seit 26.12. offen für R1; neu für die vier Pakete.
- Kein voll grüner Staging-Rundgang diese Woche: 95 rot, 15 abgebrochen, 0 grün, gezählt aus der Actions-Liste. Teilweise grün war das Fenster vom 30.12. (Pfade 23–26 grün; 1, 5, 9 rot; 5 und 9 warten auf R1).

## 5. Kennzahlen (Blueprint §10)

| Kennzahl | Wert KW 53 (25.12. 13:45 bis 1.1. 11:39) | Kennzeichnung |
|---|---|---|
| M-13 Nordstern (direkte Pflegezeit), M-15/M-16, M-11/M-17, M-19, M-18 | in Phase A nicht messbar; keine echten Teams | UNKNOWN |
| M-14 CI-Gesundheit `recovery/main` | `ci` auf Push: 105 grün, 3 rot, 2 abgebrochen | IMPLEMENTED (aus der Actions-Liste gezählt) |
| Staging-Rundgang `staging-smoke` (Push) | 0 grün, 95 rot, 15 abgebrochen | IMPLEMENTED (Zählung) |
| `ci-repeat` | 1 Lauf 10/10, 28.12. auf `bd3e62ca` (SMK-SCOPE-DOCS) | IMPLEMENTED |
| Engineering-PRs gemergt (`feature/`, `feat/`, `fix/`, `test/`) | 9 (Vorwoche 23) | IMPLEMENTED (aus der PR-Liste gezählt) |
| Migrationen auf `navora-staging` | 0248, 0249; Stand `20261021000249` (nach `eng`) | IMPLEMENTED |
| Übergabe FE-175: Tests auf dem obersten Kopf `9093a965` | `db` 271 Dateien, 11 631 Tests, PASS; `e2e` 539 passed; unit 4 233 (lokal bei `eng`) | IMPLEMENTED (aus dem Bericht von `eng`; die Check-Runs hat der PO gelesen: alle `success`) |
| M-03 Durchlaufzeit FE-175 | Auftrag 30.12. ca. 15:50 → gemeinsame Übergabe 1.1. 11:34 (≈ 44 h für vier Pakete, 16 Migrationen) | IMPLEMENTED |
| Planungsanteil durch Yunelora (Ziel ca. 80 %, FE-125) | nicht gemessen; der Anteil der Tagesplan-Zeilen mit Distanzentscheid wird nach dem Merge auf Staging gezählt (AUT-474) | UNKNOWN |

## 6. Risiken

| Risiko | Wirkung | Gegenmassnahme |
|---|---|---|
| Fehlende Secrets | die vier Pakete und Block TEAM bleiben auf Staging unbewiesen | Ihre drei Einstellungen (§8); bis dahin benannte Vorbedingung, nie stilles Grün |
| Kein grüner Staging-Rundgang | Abnahme TEAM nicht möglich | R1 mit Ihrem Secret; Instrumente dieser Woche (SMK-STMT-DELTA) nennen die Ursache der schlechten Minuten |
| Grosser ungeprüfter Bestand (4 Pakete, 16 Migrationen, seit 07.12. keine Produktabnahme) | Fehler zeigen sich spät | ein Gate-Fenster je Kopf, Merge einzeln mit Staging-Nachweis, danach `ci-repeat` 10/10 |
| Eine Privatperson erreicht die Teams nur über Operations (`/intake`) | ein zentraler Schritt bleibt | Vorschlag P-1 mit D-AG2-1 (c), nach `cra` |
| Distanz ist synthetisch | spart noch keine echte Wegzeit | echte Quelle erst mit `lca` P-5 (Phase B) |
| Reale Daten | Clinical Owner, Rechtsform, Gerätefrage offen | Phase-B-Tor; D-35 Regel A |

## 7. Die nächsten 7 Tage (1. bis 8. Januar 2027)

1. Gate-Zeilen der vier Köpfe, dann die Merges in der Reihenfolge #3104 → #3114 → #3112 → #3115, je mit `staging`-Job-Log und Rundgang.
2. Nach dem letzten Merge: `ci-repeat` 10/10 und Teilblock-Abnahme FE-175 (Simulation, synthetische Daten).
3. LEARN-GUARD (FE-178 (c)) als Vertrag; Block-TEAM-Abnahme, sobald R1 laufen kann.

## 8. Founder Actions

1. **Drei Secrets setzen:** `STAGING_SMOKE_PW_ADMINBS`, `STAGING_SMOKE_PW_AG1`, `STAGING_SMOKE_PW_KUNDE2BS`.
   - Weg: GitHub → Repository → Settings → Secrets and variables → Actions → «New repository secret».
   - Das Passwort nie in einen Chat oder auf GitHub schreiben.
   - Danach startet `eng` einmal `staging-accounts`.
2. **FE-178 (b):** in den Einstellungen der geplanten Aufgabe der stündlichen Engineering-Rolle als Schritt 0 «zuerst `docs/engineering/LEARNINGS.md` lesen» ergänzen.
3. **Optional:** im Einstellungsbereich der geplanten Aufgaben bei «Yunelora AI & Automation Architect» auf «Run now» klicken. Das beschleunigt das Gate `aia` auf #3104 und #3115. Sonst kommt `aia` mit seinem nächsten planmässigen Lauf.
4. Wie KW 52: Signalregel (Ja/Nein), Domain FE-164, Clinical Owner (G-1).

## Pflege dieses Berichts

- Der PO schreibt diesen Bericht jeden Freitag neu, aus Blueprint V3.2 §8, §10, §11. Die Vorwoche bleibt in der Git-Historie.
- Ein beantworteter Entscheid verschwindet aus §3 und erscheint in §1 der nächsten Ausgabe.
- Unbekannte Werte stehen als UNKNOWN da und werden nie stillschweigend geschätzt. Engineering-Zahlen in §5 sind aus der GitHub-Actions- und PR-Liste gezählt, nicht aus jedem Protokoll gelesen.
- Keine Personen- oder Gesundheitsdaten in diesem Dokument.
