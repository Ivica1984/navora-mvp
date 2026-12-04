# NAVORA Founder Executive Report

**Für:** den Owner (Founder) · **Verfasst von:** Product Owner (`po`) · **Ausgabe:** KW 49, Stand Freitag, 4. Dezember 2026, 04:39 (Europe/Zurich), geplanter PO-Lauf 04:39 (erster Signal-Lauf des Freitags) · **Vorausgabe:** KW 48 (27.11.2026, in der Git-Historie) · **Nächste Ausgabe:** Freitag, 11. Dezember 2026 · **Rhythmus:** jeden Freitag neu, im ersten Signal-Lauf des Freitags (FE-105)

**Dieses Dokument ist das primäre Entscheidungsdokument des Owners.** Quellen: [Blueprint V3.2](ARCHITECTURE_REVIEW_AND_IMPLEMENTATION_BLUEPRINT_V3.md) §8, §10, §11, Stand 3.2.125; [`ABNAHMEAKTE.md`](ABNAHMEAKTE.md) §2; [`FOUNDER_DECISIONS.md`](FOUNDER_DECISIONS.md) v124 (bis FE-151). Der PO hat keine Tests selbst ausgeführt; alle Nachweise sind aus CI-Job-Protokollen und der GitHub-Actions-Liste gelesen. Jede Aussage ist gekennzeichnet: IMPLEMENTED, PLANNED, OPEN, UNKNOWN.

## Auf einen Blick (1 Minute)

- **Die Woche, in der HEIM-DP vollständig wurde.** Seit der letzten Ausgabe hat der PO **25 Abnahmeakten** (einige mit zwei Paketen) im Block HEIM-DP für die Simulation abgenommen, darunter den **mathematischen Optimierer** im Heimplan mit Übersteuern von Hand (HD-3b, 30.11.), **Heimregeln in eigenen Worten**, bindend erst als bestätigte Formularregel (HD-3c-0, 01.12.), **Ersatz nach Abwesenheit** mit bis zu drei geprüften Optionen (HD-3d-0, 01.12.), die **Abschlussrunde R1–R6** mit der PO-Abnahme des ganzen Blocks (02.12.) und die **neuen Ansichten** nach dem Design-Entwurf (HEIM-VIEWS und -F2, 03.12.). Gate jeweils «Simulation, synthetische Daten», keine Freigabe für reale Personen.
- **Was eine Heimleitung heute auf Staging bedienen kann (IMPLEMENTED, getestet):** Übersicht «Zu erledigen · nächste 14 Tage» → Station öffnen (Tag/Woche/Monat) → Monatsplan vom Optimierer vorschlagen lassen → einzelne Zeilen von Hand ändern → übernehmen (Datenbank prüft jede Zeile erneut) → Lücke als externen Auftrag senden → Ersatz bei Abwesenheit wählen → Monat einer Person als A4 drucken. Staging-Pfad 22 (Ansichten) am 03.12. grün; Datenbank `navora-staging` auf Migration 20261021000204.
- **Was noch fehlt bis zur Übergabe HEIM-DP:** die Staging-Pfade 19–21 für **Stationsleitung und Mitarbeitende** (HEIM-ACL, eigener Login je Rolle). Sie warten auf **Ihren Schritt**: drei Repository-Secrets setzen (§8). Danach Ihr Rundgang (pausiert seit FE-148).
- **Parallel jetzt: SIG-JOB-COST** (#2185, FE-151 (2)): der minütliche Signal-Job rechnet dieselben Sicherheitssignale mit weniger Datenbankarbeit (gemessen: der teure Teil lief für jede Übernahme statt nur für die betroffenen Einsätze). Heute 04:39 prüfbereit, Gate `cra` gestartet. Takt, Regeln und Empfänger bleiben unverändert.
- **KI-Ehrlichkeit:** In keiner Umgebung ist ein KI-Modell in einem getesteten Pfad aktiv. Der Optimierer ist **Mathematik mit festen Regeln**, keine KI. Abwesenheitsraten in der Robustheitsmessung sind ein **Testersatz**. D-35 Regel A bleibt: keine Klienten- oder Personaldaten an einen KI-Dienst.

## 1. Abgeschlossene Lieferungen

### 1.1 Für die Simulation abgenommen (KW 49, Auswahl; vollständig in `ABNAHMEAKTE.md` §2)

| Paket | Was eine Person jetzt tun kann (Simulation) | Commit, Nachweis |
|---|---|---|
| HD-3s-F2 und Folgepakete | Externer Auftrag auch für geteilte Dienste (zwei Blöcke); Pause wird nie neu verplant | `1aeb5459` … `9e417818`, je `ci-repeat` 22/22 (27.–29.11.) |
| HD-3a-F1, HD-3a-F3 | «übernehmen» prüft Pensum und Wochensoll in der Datenbank; Monatssoll je Person (Ihre Option A) | `c2a38a9a`, `8fa8f90a` (28.11.) |
| HD-PEN-HAND und -F1…F2, HD-TXT-F1…F3 | «Stunden nicht prüfbar» sagt Bereich, Ursache, Folge; jeder Fehler sagt «Nichts gespeichert»; Wochentitel mit ISO-Jahr | 28.11.–01.12. |
| FIELD-ERR-F1, -F2 | `/field`: ein abgebrochener Bericht oder Einsatzschritt wird sichtbar gemeldet statt still zu hängen | `17ee41cc`, `629585c5` (30.11.) |
| HD-3b-0, HD-3b-0-H, **HD-3b** | Messrahmen, dann **Optimierer** im Heimplan (FE-141): gespeicherter Vorschlag, Heimleitung übersteuert von Hand | `17ee41cc`, `c5b64bd5` (30.11.) |
| **HD-3c-0**, HD-3c-0-S1 | Heimregel in eigenen Worten; bindend erst als bestätigte Formularregel; Mindestbesetzung sinkt nie ohne Bestätigung | `532abb21`, `5098b62c` (01.12.) |
| **HD-3d-0** | Bei Abwesenheit bis drei geprüfte Ersatzoptionen, ein Befehl | `e58e2afb` (01.12.) |
| HD-3b-F1, HD-3b-F-MONAT, HD-3b-0-P | Vorschlag mit Zeitstempel, Monatsansicht nach Tag; Robustheit nur gemessen | `2da8909a`, `846458a5` (01.12.) |
| **HEIM-DP-R R1–R6 + Block HEIM-DP** | Monatsablauf auf Staging nachvollziehbar; PO-Abnahme des Blocks für die Simulation, Abschluss nach Ihrem Rundgang | `6a93445e`, `ci-repeat` 22/22, `staging-smoke` 18/18 (02.12.) |
| **HEIM-VIEWS**, HEIM-VIEWS-F2 | Übersicht, Station, Tag, Person, Ausdruck; Regelzeichen in Woche/Tag ohne den Dienst zu öffnen | `b9abd5d4`, `0012e984`, `staging-smoke` 19 passed (03.12.) |

Gemergt, **noch nicht abgenommen**: HEIM-ACL (Zugriff nach Rolle und Station, wartet auf Pfade 19–21), HEIM-VIEWS-F3 (#2167). Test- und Stabilitätspakete gemergt: STG-SMK-P5, STG-SMK-P5-GRADE, STG-DB-57014 (Zeitüberschreitung `institution_plan`), STG-SMK-SELECT (einzelne Staging-Pfade startbar; Pfad 22 am 03.12. grün). IMPLEMENTED.

Nicht Teil der Abnahmen: Freigabe für reale Personen und Daten, klinische Freigabe (D-27), Arbeitsgesetz-Lesart, echter KI-Entwurf (OPEN).

### 1.2 Ihre Entscheide diese Woche (FE-137 bis FE-151)

Wichtigste: FE-137/FE-138 Warten verringern, Pakete parallel; FE-139/FE-141 Löser-Benchmark und **mathematischer Optimierer** sofort, Heimleitung übersteuert; FE-142 bis FE-146 `eng` baut HEIM-DP durch, sechs Punkte R1–R6 noch im Block, Übergabe an `po` ohne eigene Bestätigung; FE-147 getrennte Ansichten zuerst als UX-Vorschlag; FE-148 **HEIM-ACL** (Station sieht nur die eigene Station, eigener Login); FE-149 **HEIM-VIEWS** ersetzt die lange `/heim`-Seite; FE-150 HEIM-DP durchgehend fertig, Fragen nur als Ja/Nein mit Empfehlung; FE-151 Pfad 22 einzeln nachweisen, danach Signal-Job günstiger, **kein** Compute-Upgrade (FE-059 bleibt). Volltext: `FOUNDER_DECISIONS.md`.

## 2. Laufende Arbeit

| Paket | Stand | Kennzeichnung |
|---|---|---|
| **SIG-JOB-COST** (#2185) | Prüfbereit auf `2001e0f6`, alle CI-Jobs grün; Gleichwertigkeit alt = neu in pgTAP 209/210 (19 Zeitpunkte inkl. Zeitumstellung), Aufrufe der teuren Prüfung 61 → 1 auf dem CI-Datensatz; Gate `cra` läuft | PLANNED bis Merge |
| HEIM-ACL Staging-Pfade 19–21 | Code gemergt; Nachweis auf Staging wartet auf Ihre drei Secrets | OPEN (Founder-Schritt) |
| HEIM-DP Übergabe und Abschluss | `ci-repeat` 10/10 belegt (47193194178); Pfad 22 grün; danach Ihr Rundgang (`HEIM-DP_RUNDGANG.md`) | OPEN |
| Spätere Liste | SIG-JOB-COST-LAPSE, STG-LOAD-1 (zurückgestellt, FE-150), Smoke-Rückstände, UXR-367, getrennte Ansichten (FE-147) | PLANNED |

## 3. Owner Decision Board (offen)

| # | Frage | Dringlichkeit |
|---|---|---|
| HEIM-ACL Secrets | `STAGING_SMOKE_PW_STATIONSLEITUNG`, `…_STATIONSLEITUNG2`, `…_MITARBEIT` als Repository-Secrets setzen | **hoch: einziger Schritt bis zur HEIM-DP-Übergabe** |
| HEIM-DP Rundgang | Ihre persönliche Prüfung nach der Übergabe (FE-143 (2), FE-144) | hoch, danach |
| G-1 / D-43 | Ernennung einer Clinical Owner (D-15, D-16 nur vorläufig) | hoch vor Phase B |
| D-44 | Rechtsform und Vertragsweg der Teams; wer stellt die Rechnung | hoch vor realer Rechnung |
| D-14 | Höhe der Monatsgebühr je VZE (Basis entschieden, FE-115) | mittel |
| Smoke-Rückstand | Aufräumen synthetischer Testreste auf `navora-staging` (z. B. 13 Einteilungen ab 2031-11-24) | niedrig |
| STG-OBS-1 | Render-API-Schlüssel als Secret für Staging-Diagnose | niedrig |
| D-41 / D-2, B0-6, GM-2 | KI-Pfad und Hosting für reale Daten; Repository-Schutz; B2B-Preise | vor Phase B / mittel |

## 4. Kritischer Pfad

Ihre drei Secrets → Staging-Pfade 19–21 grün → HEIM-DP-Übergabe und Abnahme → Ihr Rundgang → nächster Block (nach Blueprint §8: INTAKE-E2E, BK-d, BK-g, dann Abrechnung/Familienportal) → **M9 Phase A am 2027-03-12** (14 Wochen). Parallel ohne Konflikt: SIG-JOB-COST. Engpass: **Staging-Langsamkeit** (laut `eng` zeitweise CPU-gedrosselte Free-Datenbank, Signal-Job grösster Verbraucher) — SIG-JOB-COST setzt genau dort an.

## 5. Kennzahlen (Blueprint §10)

| Kennzahl | Wert KW 49 (seit 27.11. 03:39) | Kennzeichnung |
|---|---|---|
| M-13 Nordstern (direkte Pflegezeit), M-15/M-16, M-11/M-17, M-19, M-18 | in Phase A nicht messbar; keine echten Teams | UNKNOWN |
| M-14 CI-Gesundheit `recovery/main` | `ci` auf Push: 169 grün, 9 rot, 2 abgebrochen | IMPLEMENTED (aus der Actions-Liste gezählt) |
| Staging-Test `staging-smoke` (Push) | 64 grün, **61 rot**, 54 abgebrochen; Ursachen laut `eng` und Protokollen: Render-Wechsel während des Laufs, Staging-Langsamkeit, seit 02.12. die fehlende Vorbedingung der Pfade 19–21 | IMPLEMENTED (Zählung); Ursache je Lauf nicht einzeln geprüft |
| Engineering-PRs gemergt (`feature/`, `feat/`, `fix/`) | 46 | IMPLEMENTED (aus der PR-Liste gezählt) |
| Merge-Commits auf `recovery/main` | 397 (inkl. Rollen-Dokumente und PO-Läufe) | IMPLEMENTED |
| M-03 Durchlaufzeit (Beispiel SIG-JOB-COST) | Brief freigegeben 03.12. 23:39 → prüfbereit 04.12. 04:39 (≈ 5 h Bau inkl. Messung) | IMPLEMENTED |
| Automatisierte Tests (CI) | `db` 205 pgTAP-Dateien, 8 644 Tests; `app` 2 512 Unit-Tests (auf `2001e0f6`) | IMPLEMENTED |
| Planungsanteil durch NAVORA (Ziel ca. 80 %, FE-125) | nicht gemessen | UNKNOWN |

## 6. Risiken

| Risiko | Wirkung | Gegenmassnahme |
|---|---|---|
| Staging-Free-Datenbank gedrosselt | Rote Smoke-Läufe ohne Produktfehler; Nachweise verzögern sich | SIG-JOB-COST; einzelne Pfade (STG-SMK-SELECT); kein Upgrade ohne Ihren Entscheid (FE-059) |
| Signale bis ca. 2 min verspätet in langsamen Minuten (13 von 1 440 Läufen/Tag auf Staging) | In der Simulation spätere Hinweise | gemessen; `aia` AUT-313 zeichnet Laufzeit auf; Thema vor realen Daten |
| Rollen-Zugriff HEIM-ACL nur in CI belegt | Station könnte auf Staging anders wirken | Pfade 19–21 nach Ihren Secrets |
| Arbeitszeitwerte ohne Rechtslesart | Plan wirkt «konform», ist es aber nicht geprüft | Marke «nicht abschliessend geprüft»; `lca` vor realen Daten |
| Kein KI-Modell im getesteten Pfad | Kernversprechen «KI-first» noch nicht sichtbar | AI1-F1; HD-3c (KI-Hilfe in der Planung) nach HEIM-DP |
| Reale Daten | Clinical Owner, Rechtsform, G-COACH offen | Phase-B-Tor; D-35 Regel A bleibt |

## 7. Die nächsten 7 Tage (5. – 11. Dezember 2026)

1. SIG-JOB-COST: `cra`-Gate, Merge, Staging-Messung (Signal-Job vorher/nachher), Abnahme mit `ci-repeat` im Fenster.
2. Nach Ihren Secrets: Pfade 19–21 grün, HEIM-DP-Übergabe und Abnahme, Bericht an Sie mit Klickpfad.
3. Empfehlung des nächsten Blocks nach HEIM-DP (PO, nach der Abnahme).

## 8. Founder Actions

1. **Bitte:** drei Repository-Secrets setzen (GitHub → Settings → Secrets and variables → Actions): `STAGING_SMOKE_PW_STATIONSLEITUNG`, `STAGING_SMOKE_PW_STATIONSLEITUNG2`, `STAGING_SMOKE_PW_MITARBEIT`. Das ist der einzige offene Schritt bis zur HEIM-DP-Übergabe.
2. Danach: Rundgang HEIM-DP nach `HEIM-DP_RUNDGANG.md`.
3. Optional: Kandidatin für die Clinical Owner benennen (G-1); Freigabe zum Aufräumen der Smoke-Rückstände auf Staging.

## Pflege dieses Berichts

- Der PO schreibt diesen Bericht jeden Freitag neu, aus Blueprint V3.2 §8, §10, §11. Die Vorwoche bleibt in der Git-Historie.
- Ein beantworteter Entscheid verschwindet aus §3 und erscheint in §1 der nächsten Ausgabe.
- Unbekannte Werte stehen als UNKNOWN da und werden nie stillschweigend geschätzt. Engineering-Zahlen in §5 sind aus der GitHub-Actions- und PR-Liste gezählt, nicht aus jedem Protokoll gelesen.
- Keine Personen- oder Gesundheitsdaten in diesem Dokument.
