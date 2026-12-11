# Yunelora Founder Executive Report

**Für:** den Owner (Founder) · **Verfasst von:** Product Owner (`po`) · **Ausgabe:** KW 50, Stand Freitag, 11. Dezember 2026, 00:39 (Europe/Zurich), geplanter PO-Lauf 00:39 (erster Signal-Lauf des Freitags) · **Vorausgabe:** KW 49 (04.12.2026, in der Git-Historie) · **Nächste Ausgabe:** Freitag, 18. Dezember 2026 · **Rhythmus:** jeden Freitag neu, im ersten Signal-Lauf des Freitags (FE-105)

**Dieses Dokument ist das primäre Entscheidungsdokument des Owners.** Quellen: [Blueprint V3.2](ARCHITECTURE_REVIEW_AND_IMPLEMENTATION_BLUEPRINT_V3.md) §8, §10, §11, Stand 3.2.131; [`ABNAHMEAKTE.md`](ABNAHMEAKTE.md) §2; [`FOUNDER_DECISIONS.md`](FOUNDER_DECISIONS.md) v137 (bis FE-164); [`../agents/NEXT_CAPABILITY.md`](../agents/NEXT_CAPABILITY.md). Der PO hat keine Tests selbst ausgeführt; alle Nachweise sind aus CI-Job-Protokollen, der GitHub-Actions-Liste und der PR-Liste gelesen. Jede Aussage ist gekennzeichnet: IMPLEMENTED, PLANNED, OPEN, UNKNOWN. Produktname «Yunelora» (FE-155); technische Namen (`navora-staging`, Repository) bleiben.

## Auf einen Blick (1 Minute)

- **Die Woche, in der der Team-Block begann.** HEIM-DP ist seit 04.12. aus Sicht `po` vollständig (alle gemergten Teile abgenommen; Ihr Rundgang offen). Auf Ihren Entscheid FE-153 läuft seit 04.12. der Block **TEAM «Selbstorganisiertes Team»**. Am 07.12. abgenommen (Simulation): **TEAM-1** (ambulanter Ablauf Zuweisung → Fall im Team übernehmen → Bedarf → Pflegeplan → Einsatz am Handy → Bericht mit Gegenzeichnung → abrechenbare Leistung, ohne Disponentin) und **TEAM-2** (Abwesenheit → Einsatz offen im eigenen Team → Kollegin übernimmt mit einem Tipp).
- **Sicherheit der Signale (abgenommen 04./05.12.):** SIG-JOB-COST (gleiche Signale, weniger Datenbanklast), SIG-RUN-HEALTH (eine verspätete Signalprüfung meldet sich selbst), SIG-RUN-ISOLATE und -F1 (der Fehler einer Organisation hält die anderen nicht auf; offene Signale bleiben sichtbar).
- **Gemergt, noch nicht abgenommen (IMPLEMENTED in CI, Abnahme OPEN):** automatische Teamplanung (TEAM-AUTOPLAN-1: Wochenvorschlag liegt am Morgen bereit; -3: bei Abwesenheit sofort ein benannter Vorschlag), ORDER-CAP (Auftragsliste versteckt nie still Aufträge), TEAM-HYDRATE und die Reihe FIELD-57014a-F1 (kein toter Knopf, kein still veralteter Stand auf `/team` und `/field`, Fokus und Ansagen für Screenreader), Umbenennung auf «Yunelora» in allen sichtbaren Texten (RN-1a, RN-1b, RN-3), heute 00:40 **R-SMK-CAP** (Staging-Test liest neue Aufträge auch über der Listengrenze).
- **Ehrlicher Engpass:** Der Staging-Rundgang (`staging-smoke`) war diese Woche öfter rot als grün (46 grün, 119 rot, 79 abgebrochen). Hauptursache zuletzt: das synthetische Kundenkonto auf Staging hat über 1 000 offene Aufträge; neue Smoke-Aufträge fielen hinter die Listengrenze. R-SMK-CAP behebt genau das; der erste Lauf danach zeigt, ob der Rundgang wieder grün wird. Bis dahin gelten mehrere gemergte Pakete als **nicht auf Staging belegt**.
- **KI-Ehrlichkeit:** In keiner Umgebung ist ein KI-Modell in einem getesteten Pfad aktiv. Teamplanung und Heimplan-Optimierer sind **feste Regeln und Mathematik**, keine KI. D-35 Regel A bleibt: keine Klienten- oder Personaldaten an einen KI-Dienst.

## 1. Abgeschlossene Lieferungen

### 1.1 Für die Simulation abgenommen (KW 50; vollständig in `ABNAHMEAKTE.md` §2)

| Paket | Was eine Person jetzt tun kann (Simulation) | Commit, Nachweis |
|---|---|---|
| **SIG-JOB-COST** | Dieselben Sicherheitssignale in derselben Minute, teurer Schritt nur noch für betroffene Einsätze (61 → 1 Aufruf im CI-Datensatz) | `1d484f62`, `ci-repeat` 22/22 (04.12.) |
| **HEIM-ACL, STG-DB-57014, HEIM-VIEWS-F3**; HEIM-DP aus `po`-Sicht vollständig | Stationsleitung und Mitarbeitende mit eigenem Login sehen nur ihre Station; Dienstplan liest Regelhinweise in einem Zug | `1d484f62`, Staging alle Pfade grün inkl. 19–21 (04.12.) |
| **SIG-RUN-HEALTH, SIG-RUN-ISOLATE** | Team und Operations sehen «Signalprüfung verzögert / läuft nicht»; Fehler einer Organisation betrifft nur diese | `24e7ead7`, `ci-repeat` 22/22 (05.12.) |
| **SIG-RUN-ISOLATE-F1** | Offene Signale bleiben sichtbar (markiert «nicht aktuell»), wenn die Prüfung einer Organisation beim Laden scheitert | `f0f2fe4a`, `ci-repeat` 22/22 (05.12.) |
| **TEAM-1** (mit C1, F3) und **TEAM-2** | Ambulanter Team-Ablauf bis zur abrechenbaren Leistung; Abwesenheit mit Übernahme im Team; kein Testkonto mehr mit öffentlichem Seed-Passwort | `3f7db184`, `ci-repeat` 22/22, `staging-smoke` 24/24 (07.12.) |

Nicht Teil der Abnahmen: Freigabe für reale Personen und Daten, klinische Freigabe (D-27), Qualifikationsmatrix (PROPOSED), echter KI-Entwurf (OPEN).

### 1.2 Gemergt, Abnahme offen (Block TEAM)

| Paket | Inhalt | Stand |
|---|---|---|
| TEAM-AUTOPLAN-0/-1/-3 | Wochenvorschlag der Teamplanung am Morgen; bei Abwesenheit sofort ein benannter Vorschlag; freigegebener Einsatz wird nie neu zugeteilt | IMPLEMENTED (CI); Abnahme OPEN |
| ORDER-CAP | Auftragsliste des Kunden: nie still abgeschnitten, Hinweis an der Grenze | IMPLEMENTED; Abnahme OPEN |
| TEAM-HYDRATE, UX1-20 `/field` | Kein stiller toter Knopf, keine still veraltete Karte; laufende Minuten ohne Neuaufbau | IMPLEMENTED; Abnahme OPEN |
| FIELD-57014a-F1 mit F1-CORR, F1-GUARD, F1-FOCUS, F1-FOCUS-ROW, F1-GUARD-UX | Nach jedem Speichern genau ein sichtbarer, richtiger Stand; Sperre nur der betroffenen Karte; «Übernahme gespeichert.» | IMPLEMENTED; F1-GUARD-UX: `ci` grün, Render `navora-staging` auf `936bc868`; Staging-Beleg OPEN (Smoke rot, Listengrenze) |
| RN-1a, RN-1b, RN-3 | «Yunelora» in allen sichtbaren App-Texten (FE-155, FE-159) | IMPLEMENTED |
| Test- und Stabilitätspakete | STG-SMK-RESIDUE, -P13, -H18, -H18b, -P3-WINDOW, -GUARD, R-CORR-ROW, R-CORR-SAMPLE-2, CI-DEADLOCK-0206, SIG-RUN-ISOLATE-F1-FLAKE, heute **R-SMK-CAP** (`0378dfa7`) | IMPLEMENTED |

### 1.3 Ihre Entscheide diese Woche (FE-152 bis FE-164)

FE-152 SIG-RUN-HEALTH in einem Zug fertig; FE-153 **nächster Block TEAM**, automatische Teamplanung gehört dazu; FE-154 Auftraggeber klar trennen (Privatpersonen, Spitäler, Heime); FE-155 bis FE-159 **neuer Name «Yunelora»** und Reihenfolge der Umbenennung; FE-156, FE-157, FE-160, FE-161 Produktivumgebung `yunelora-prod` auf Render (Starter), Domain `app.yunelora.ch`, **PROD nicht vor den laufenden Abnahmen und dem Team-Block**; FE-162, FE-163 **Design A «Miteinander»** verbindlich, Endansichten freigegeben, Reihenfolge bleibt; FE-164 alles Gebaute soll unter Ihrer Domain sichtbar sein. Volltext: `FOUNDER_DECISIONS.md`.

## 2. Laufende Arbeit (Reihenfolge *Active now*)

| Paket | Stand | Kennzeichnung |
|---|---|---|
| R-SMK-CAP (#2453) | heute 00:40 gemergt (`0378dfa7`, Gate `cra` clear); geliefert, wenn `ci` und ein Staging-Rundgang mit Pfaden 1, 5, 6 grün sind | IMPLEMENTED (CI), Staging OPEN |
| SIG-RUN-ISOLATE-FLAKE (#2461) | prüfbereit auf `3382eef8`, alle CI-Jobs grün, kein Gate; nächster Merge | PLANNED bis Merge |
| TEAM-HOURS-HYDRATE | Vertrag heute 00:39 genehmigt (nur Anzeige, ohne Gate); Bau nach #2461 | PLANNED |
| R6 Smoke, 57014b (mit AUT-364), FIELD-COVER-OVERLAP | danach; FIELD-COVER-OVERLAP ist eine klinische Frage (`cra`, Clinical Owner), nichts gebaut | PLANNED / UNKNOWN |
| PROD1 (#2373) | Migrationen nach `yunelora-prod` nur aus CI; wartet nach FE-161 hinter dem Team-Block | PLANNED |

## 3. Owner Decision Board (offen)

| # | Frage | Dringlichkeit |
|---|---|---|
| FE-164 Domain | Falls noch nicht erledigt: in Render die Domain `app.yunelora.ch` vom Dienst `yunelora-prod` zu `navora-staging` verschieben (CNAME-Ziel `navora-staging.onrender.com`); umkehrbar. Ihr eigener Klick (Weg A). Stand für `po` UNKNOWN | **hoch: dann sehen Sie alles Gebaute unter Ihrer Domain** |
| HEIM-DP Rundgang | Ihre persönliche Prüfung nach `HEIM-DP_RUNDGANG.md` (FE-148 (1)) | mittel |
| G-1 / D-43 | Ernennung einer Clinical Owner (D-15, D-16 nur vorläufig); nötig u. a. für FIELD-COVER-OVERLAP und jede klinische Regel | hoch vor Phase B |
| D-44 | Rechtsform und Vertragsweg der Teams; wer stellt die Rechnung | hoch vor realer Rechnung |
| D-14 | Höhe der Monatsgebühr je VZE (Basis entschieden, FE-115) | mittel |
| STG-SMK-GROWTH | Aufräumen synthetischer Testaufträge auf `navora-staging` (Kundenkonto über 1 000 offene Aufträge, wächst ca. 70 pro Tag) | mittel: hält den Staging-Rundgang verlässlich |
| STG-OBS-1 | Render-API-Schlüssel als Secret für Staging-Diagnose | niedrig |
| D-41 / D-2, B0-6, GM-2 | KI-Pfad und Hosting für reale Daten; Repository-Schutz; B2B-Preise | vor Phase B / mittel |

## 4. Kritischer Pfad

R-SMK-CAP auf Staging grün → SIG-RUN-ISOLATE-FLAKE → TEAM-HOURS-HYDRATE → **Abnahmelauf Block TEAM** (`ci-repeat` 10/10 auf einem integrierten Commit plus grüner Staging-Rundgang; erfasst TEAM-AUTOPLAN, ORDER-CAP, TEAM-HYDRATE, FIELD-57014a-F1) → Rest TEAM (R6, 57014b) → PROD1–3 (FE-161) → **M9 Phase A am 2027-03-12** (13 Wochen). Engpass: **Verlässlichkeit des Staging-Rundgangs** (Listengrenze, Testdatenwachstum, gedrosselte Free-Datenbank).

## 5. Kennzahlen (Blueprint §10)

| Kennzahl | Wert KW 50 (04.12. 04:39 bis 11.12. 00:39) | Kennzeichnung |
|---|---|---|
| M-13 Nordstern (direkte Pflegezeit), M-15/M-16, M-11/M-17, M-19, M-18 | in Phase A nicht messbar; keine echten Teams | UNKNOWN |
| M-14 CI-Gesundheit `recovery/main` | `ci` auf Push: 230 grün, 11 rot, 3 abgebrochen, 2 laufend | IMPLEMENTED (aus der Actions-Liste gezählt) |
| Staging-Rundgang `staging-smoke` (Push) | 46 grün, **119 rot**, 79 abgebrochen, 2 laufend; Ursachen laut `eng` und gelesenen Protokollen: Listengrenze des Kundenkontos (seit 10.12.), Render-Wechsel während des Laufs, Staging-Langsamkeit, Tagesfenster einzelner Pfade | IMPLEMENTED (Zählung); Ursache je Lauf nicht einzeln geprüft |
| Engineering-PRs gemergt (`feature/`, `feat/`, `fix/`) | 39 (Vorwoche 46) | IMPLEMENTED (aus der PR-Liste gezählt) |
| Merge-Commits auf `recovery/main` | 285 (inkl. Rollen-Dokumente und PO-Läufe) | IMPLEMENTED |
| Abnahmeakten | 5 Akten mit 9 Paketen; letzte Abnahme 07.12. | IMPLEMENTED |
| M-03 Durchlaufzeit (Beispiel R-SMK-CAP) | Auftrag 10.12. 18:39 → prüfbereit 22:45 → Gate `cra` 23:42 → Merge 11.12. 00:40 (≈ 6 h) | IMPLEMENTED |
| Automatisierte Tests (CI, auf `546431a8`) | `db` 221 pgTAP-Dateien, 9 362 Tests; `app` 2 917 Unit-Tests; `e2e` 342 bestanden, 5 übersprungen | IMPLEMENTED (aus Job-Protokollen gelesen) |
| Planungsanteil durch Yunelora (Ziel ca. 80 %, FE-125) | nicht gemessen | UNKNOWN |

## 6. Risiken

| Risiko | Wirkung | Gegenmassnahme |
|---|---|---|
| Staging-Rundgang häufig rot | Gemergte Pakete gelten nicht als geliefert; Abnahmen stauen sich (seit 07.12. keine) | R-SMK-CAP (heute); STG-SMK-GROWTH (Testdaten aufräumen); danach Abnahmelauf TEAM |
| Viele kleine UX-Folgepakete hintereinander | Bauzeit fliesst in Feinschliff statt in den nächsten Ablauf | PO-Empfehlung: nach TEAM-HOURS-HYDRATE zuerst Abnahmelauf TEAM, neue UX-Folgepunkte gesammelt in ein Paket |
| Arbeitszeitwerte ohne Rechtslesart | Plan wirkt «konform», ist es aber nicht geprüft | Marke «nicht abschliessend geprüft»; `lca` vor realen Daten |
| Möglicher Doppeleinsatz bei überlappenden Einsätzen (FIELD-COVER-OVERLAP) | Klinische Regel unbekannt | nur `cra` / Clinical Owner; nichts gebaut (D-27) |
| Kein KI-Modell im getesteten Pfad | Kernversprechen «KI-first» noch nicht sichtbar | AI1-F1; Teamplanung zuerst als feste Regel |
| Reale Daten | Clinical Owner, Rechtsform, G-COACH offen | Phase-B-Tor; D-35 Regel A bleibt |

## 7. Die nächsten 7 Tage (11. – 18. Dezember 2026)

1. Staging-Rundgang nach R-SMK-CAP grün belegen; F1-GUARD-UX und R-SMK-CAP als geliefert melden.
2. SIG-RUN-ISOLATE-FLAKE mergen; TEAM-HOURS-HYDRATE bauen und mergen.
3. Abnahmelauf Block TEAM für die gemergten Teile (TEAM-AUTOPLAN, ORDER-CAP, TEAM-HYDRATE, FIELD-57014a-F1); Bericht an Sie mit Klickpfad.

## 8. Founder Actions

1. **Falls noch nicht erledigt:** Domain `app.yunelora.ch` in Render auf `navora-staging` verschieben (FE-164, Weg A).
2. Freigabe, synthetische Testaufträge auf `navora-staging` aufzuräumen (STG-SMK-GROWTH), oder Ihr Nein.
3. Optional: Rundgang HEIM-DP; Kandidatin für die Clinical Owner benennen (G-1).

## Pflege dieses Berichts

- Der PO schreibt diesen Bericht jeden Freitag neu, aus Blueprint V3.2 §8, §10, §11. Die Vorwoche bleibt in der Git-Historie.
- Ein beantworteter Entscheid verschwindet aus §3 und erscheint in §1 der nächsten Ausgabe.
- Unbekannte Werte stehen als UNKNOWN da und werden nie stillschweigend geschätzt. Engineering-Zahlen in §5 sind aus der GitHub-Actions- und PR-Liste gezählt, nicht aus jedem Protokoll gelesen.
- Keine Personen- oder Gesundheitsdaten in diesem Dokument.
