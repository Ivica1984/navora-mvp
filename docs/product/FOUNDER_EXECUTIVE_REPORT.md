# Yunelora Founder Executive Report

**Für:** den Owner (Founder) · **Verfasst von:** Product Owner (`po`) · **Ausgabe:** KW 52, Stand Freitag, 25. Dezember 2026, 13:39 (Europe/Zurich), geplanter PO-Lauf 13:39 (erster Signal-Lauf des Freitags) · **Vorausgabe:** KW 51 (18.12.2026, in der Git-Historie) · **Nächste Ausgabe:** Freitag, 1. Januar 2027 · **Rhythmus:** jeden Freitag neu, im ersten Signal-Lauf des Freitags (FE-105)

**Dieses Dokument ist das primäre Entscheidungsdokument des Owners.** Quellen: [Blueprint V3.2](ARCHITECTURE_REVIEW_AND_IMPLEMENTATION_BLUEPRINT_V3.md) §8, §10, §11, Stand 3.2.153; [`ABNAHMEAKTE.md`](ABNAHMEAKTE.md) §2; [`FOUNDER_DECISIONS.md`](FOUNDER_DECISIONS.md) (bis FE-173); [`../agents/NEXT_CAPABILITY.md`](../agents/NEXT_CAPABILITY.md); Wochenstatus von `eng` [`../engineering/WEEKLY_STATUS.md`](../engineering/WEEKLY_STATUS.md) (W52). Der PO hat keine Tests selbst ausgeführt; Nachweise sind aus CI-Job-Protokollen, der GitHub-Actions-Liste und der PR-Liste gelesen; Render- und Datenbankangaben stammen von `eng`. Jede Aussage ist gekennzeichnet: IMPLEMENTED, PLANNED, OPEN, UNKNOWN. Produktname «Yunelora» (FE-155); technische Namen (`navora-staging`, Repository) bleiben.

## Auf einen Blick (1 Minute)

- **Weiter gebaut, weiter nichts abgenommen.** 23 Engineering-Pakete gemergt (Vorwoche 61), alle im Block TEAM, 8 Migrationen (0239 bis 0246) auf Staging. Abnahmen: **keine** (letzte 07.12.). Nach FE-166 und FE-171 kommt Block TEAM **einmal**, ganz gebaut, zur Übergabe.
- **Erster voll grüner Staging-Rundgang seit dem 09.12. (IMPLEMENTED):** am 24.12. 12:00–13:00 liefen alle Klickpfade grün (`full=yes`, Lauf 51562753087 auf `281f1a95`; drei Pfade nach einer Wiederholung). Ob er die Abnahmebedingung **R6** erfüllt (ohne Zeitüberschreitung `57014`), ist **OPEN**: das App-Protokoll ist noch nicht gelesen, und mitten in den Pfaden lief ein Render-Deploy. **Fehler des PO:** am 24.12. 11:39 hatte ich diesen Lauf als «ohne Klickpfade» gemeldet; das war falsch und ist heute korrigiert.
- **Ihre sechs Pakete aus FE-170 sind alle gemergt** (18.12. Auftrag → 20.12. gemergt). Danach die Folgepunkte nach FE-171: u. a. eine Visite wird nur einmal als «angeboten» erfasst (COVER-OFFER-ONCE, Ihr FE-172), `/field` und `/team` lesen höchstens 4 Dinge gleichzeitig, Sicherheit zuerst (READ-COST-2 mit F1a, F1b), Signalseite alle 30 statt 15 s (AUT-431), Deckungskennzahlen mit klarer Basis (COVER-BASE).
- **Heute freigegeben: READ-COST-3** nach Ihren Antworten (FE-173): der Staging-Rundgang räumt seine eigenen Testaufträge auf und bekommt ein frisches synthetisches Konto (nichts wird gelöscht), der Heimplan liest Qualifikationsfakten einmal je Aufruf. Das zielt auf die eigentliche Ursache der morgendlichen Stillstände: unser eigener Testrückstand (1 280 laufende oder künftige Aufträge auf einem Testkonto). PLANNED.
- **KI-Ehrlichkeit:** In keiner Umgebung ist ein KI-Modell in einem getesteten Pfad aktiv (0 Modellaufrufe auf Staging, gezählt von `eng`). Alles oben sind **feste Regeln**. D-35 Regel A bleibt.

## 1. Abgeschlossene Lieferungen

### 1.1 Für die Simulation abgenommen (KW 52)

Keine. Letzte Abnahme: TEAM-1 und TEAM-2 am 07.12. (`3f7db184`). Vollständig in `ABNAHMEAKTE.md` §2.

### 1.2 Gemergt, Abnahme offen (Block TEAM, 18.12. bis 25.12.)

| Gruppe | Pakete | Was sich für eine Person ändert | Stand |
|---|---|---|---|
| FE-170 (sechs Pakete) | SIGNED-OUT-SAID, FIELD-DEGRADE-1-F1, SIGNAL-READ-LIMIT, PAUSE-MOVE-F2, SAVED-SAID, LOOK-BACK-UNSEEN | Anmeldeseite sagt klar «abgemeldet»; getippter Text bleibt, wenn eine Liste fehlt; «gespeichert» mit Tag und Zeit; ein pausierter oder geschlossener Fall wird benannt | IMPLEMENTED (CI, Gates je Paket clear); Abnahme OPEN |
| Signale und Fokus | SIGNAL-RETRY-FOCUS, UXR-505, READINESS-LOCK | «Erneut laden» fragt immer neu und behält den Fokus; eine geleerte Bereitschaftsangabe sperrt den Fall | IMPLEMENTED (CI); Abnahme OPEN |
| Vertretung | COVER-OFFER-ONCE (FE-172), COVER-BASE | Eine Visite steht einmal als «angeboten» im Protokoll; Kennzahlen zählen auch früh übernommene Visiten, die Hilfe nennt die Basis | IMPLEMENTED (CI); auf Staging 0 Vertretungsereignisse (nicht belegt) |
| Ladelast | READ-COST-2, -F1a, -F1b, AUT-431 | Höchstens 4 Lesevorgänge gleichzeitig, Sicherheit zuerst, Wartezeit wird protokolliert; Signalseite alle 30 s | IMPLEMENTED; der `57014`-Stillstand der Morgenpfade ist **nicht** weg (24.12. morgens) |
| Test- und Staging-Instrumente | SIGN-IN-WAIT-F1, SMK-SPLIT-BUSY, SMK-GO-ON, AUT-415, FDF1-193, GUARD-ORDER, SMK-RESIDUE-2526, VIS1-3d-OWN-ITEM | Ehrlichere Rundgänge; liegengebliebene Testfälle werden aufgeräumt | IMPLEMENTED |

### 1.3 Ihre Entscheide diese Woche (FE-170 bis FE-173, alle von `eng` übermittelt, vom PO nicht selbst gehört)

FE-170 sechs Pakete fertig bauen, Verträge als Entwurf von `eng`, Freigabe durch `po`; FE-171 **Block TEAM vollständig mit allen Folgepunkten**, Teilmerges, eine Übergabe; FE-172 AUT-434b sofort beheben (gebaut und gemergt als COVER-OFFER-ONCE); FE-173 READ-COST-3: Umfang A + D, Rückstand R1 (frisches Testkonto, nichts löschen) durch `eng`, Grenze erst nach den Messwerten durch `cra`. Damit ist auch der offene Punkt STG-SMK-GROWTH der Vorwoche (Aufräumen der Testaufträge) entschieden. Volltext: `FOUNDER_DECISIONS.md`.

## 2. Laufende Arbeit (Reihenfolge *Active now*)

| Paket | Stand | Kennzeichnung |
|---|---|---|
| READ-COST-3 | Vertrag heute freigegeben (Q1–Q8); `eng` prüft zuerst, wie die Smoke-Konten angelegt wurden, und hält an, falls das nicht wiederholbar ist; Gates `aia`, `cra` | PLANNED |
| R6-Lesung Fenster 24.12. | `po` wartet auf `57014`-Zahl aus dem App-Protokoll und Deploy-Zeit (`eng`) | OPEN |
| SMK-SCOPE-DOCS, übrige TEAM-Folgeliste | nach READ-COST-3, je Paket Vertrag von `eng`, Freigabe `po` | PLANNED |
| Punkte, die auf andere warten | Clinical Owner (AUT-425, CGR-409), `cra`/`lca` (TEAM-READINESS-EDIT, CGR-406), `cra`-Wortlaut UXR-506 | OPEN; werden sonst Restgrenzen der TEAM-Übergabe (FE-171 (d)) |
| PROD1 (#2373) | wartet nach FE-161 hinter dem Team-Block | PLANNED |

## 3. Owner Decision Board (offen)

| # | Frage | Empfehlung des PO | Dringlichkeit |
|---|---|---|---|
| Signalregel | Soll ein Vertragsentwurf oder eine Frage von `eng` an `po` ein eigenes Signal für den PO-Lauf sein? Heute ist es keines (FE-105 kennt nur Prüfbereit, Gate, Merge, Founder, rotes CI, Freitag). Folge: der READ-COST-3-Entwurf wartete ca. 18 h, bis Ihre Antworten kamen | **Ja**: Signal (h) «ein Kommentar von `eng`, der mit `Vertragsentwurf:` oder `Frage an po:` beginnt». Nur Sie können FE-105 ändern | hoch, kostet sonst Tage je Paket |
| Staging-Datenbank | Erst READ-COST-3 messen; nur wenn danach die Morgenfenster weiter `57014` zeigen, kommt die Planfrage mit Zahlen zu Ihnen (FE-169) | jetzt nichts | mittel |
| FE-164 Domain | Falls noch nicht erledigt: `app.yunelora.ch` in Render auf `navora-staging` (Weg A, umkehrbar). Stand UNKNOWN | ja | hoch |
| G-1 / D-43 | Ernennung einer Clinical Owner; nötig für jede klinische Regel und für Phase B | ja, vor Phase B | hoch vor Phase B |
| `/field`-Geräte (neu, `lca` zu SIGNED-OUT-SAID) | Vor realen Personen, mit dem Verantwortlichen (D-12): auf welchen Geräten (verwaltet, geteilt, privat) mit welcher Bildschirmsperre arbeitet die Pflege, und darf ungesendeter Text ohne Frist im Tab bleiben oder wird nach einer Frist gelöscht? Rechtsberatung nur bei privaten Geräten | vor Phase B entscheiden; für Phase A nichts | mittel |
| D-44 | Rechtsform und Vertragsweg der Teams | – | hoch vor realer Rechnung |
| D-14, D-41 / D-2, B0-6, GM-2, HEIM-DP-Rundgang | Gebühr je VZE; KI-Pfad und Hosting für reale Daten; Repository-Schutz; B2B-Preise; Ihre persönliche Prüfung | unverändert | mittel / vor Phase B |

## 4. Kritischer Pfad

READ-COST-3 bauen → erstes belastetes Morgenfenster nach dem Merge ohne `57014` (R6) → `ci-repeat` 10/10 auf dem integrierten Commit (zuletzt 10/10 am 22.12. auf `1be7c484`, seither 12 Pakete ohne Wiederholung) → übrige TEAM-Folgeliste → **eine Übergabe Block TEAM** (FE-166, FE-171) → Abnahme TEAM (Simulation) → PROD1–3 (FE-161) → **M9 Phase A am 2027-03-12** (11 Wochen). Engpass: Stillstand der Staging-Datenbank im Morgenfenster; die Ursache ist jetzt eingegrenzt (unser Testrückstand und der Heimplan), nicht mehr UNKNOWN. Risiko nach `eng`: die BK-Fenster im Januar sind praktisch verloren; die TEAM-Folgeliste wächst schneller, als sie sich leert.

## 5. Kennzahlen (Blueprint §10)

| Kennzahl | Wert KW 52 (18.12. 09:50 bis 25.12. 13:45) | Kennzeichnung |
|---|---|---|
| M-13 Nordstern (direkte Pflegezeit), M-15/M-16, M-11/M-17, M-19, M-18 | in Phase A nicht messbar; keine echten Teams | UNKNOWN |
| M-14 CI-Gesundheit `recovery/main` | `ci` auf Push: 151 grün, 8 rot, 5 laufend oder wartend (u. a. durch die Merges dieses Laufs) | IMPLEMENTED (aus der Actions-Liste gezählt) |
| Staging-Rundgang `staging-smoke` (Push) | 4 grün, 123 rot, 35 abgebrochen, 2 wartend; nur **1** grüner Lauf hat alle Klickpfade ausgeführt (24.12.) | IMPLEMENTED (Zählung; Lauf 51562753087 vom PO gelesen) |
| R6-Fenster (Abnahmebedingung Block TEAM) | 1 Kandidat (24.12.), Lesung OPEN; sonst 0 erfüllt | OPEN |
| `ci-repeat` | 3 Läufe je 10/10 (`db`, `e2e`), zuletzt 22.12. auf `1be7c484` | IMPLEMENTED (nach `eng` W52, nicht selbst gelesen) |
| Engineering-PRs gemergt (`feature/`, `feat/`, `fix/`) | 23 (Vorwoche 61) | IMPLEMENTED (aus der PR-Liste gezählt) |
| PRs gemergt insgesamt | 165 (inkl. Rollen-Dokumente und PO-Läufe) | IMPLEMENTED |
| Abnahmeakten | keine neue; letzte 07.12. | IMPLEMENTED |
| M-03 Durchlaufzeit (Beispiel COVER-BASE) | prüfbereit 24.12. 16:08 → Gate `cra` 16:40–16:43 → Merge 16:45 (≈ 40 min) | IMPLEMENTED |
| M-03 Wartezeit auf eine PO-Freigabe (Beispiel READ-COST-3-Vertrag) | Entwurf 24.12. 19:15 → Founder-Antworten 25.12. 12:52 → Freigabe 13:39 (≈ 18,5 h; kein Signal nach FE-105, siehe §3) | IMPLEMENTED |
| Planungsanteil durch Yunelora (Ziel ca. 80 %, FE-125) | nicht gemessen | UNKNOWN |
| Automatisierte Tests (Zahl je Job) | diese Woche nicht neu gelesen | UNKNOWN |

## 6. Risiken

| Risiko | Wirkung | Gegenmassnahme |
|---|---|---|
| Staging-Stillstand im Morgenfenster | Block TEAM nicht übergebbar | READ-COST-3 (Ursache an der Quelle); Messung vor und nach dem Bau, nur lesend |
| Ungeprüfter Bestand wächst (12 Pakete seit dem letzten `ci-repeat`, 0 Abnahmen seit 07.12.) | Fehler zeigen sich erst bei der Übergabe | `ci-repeat` auf dem nächsten integrierten Commit; eine Übergabe nach FE-171 |
| Vertragsentwürfe sind kein PO-Signal | Wartezeiten bis zu einem Tag je Paket | Ihre Entscheidung zur Signalregel (§3) |
| Veraltete Übersichten (`BK_ROADMAP.md`, `FOUNDER_STAGING_UEBERSICHT.md` vom 27.11.; Blueprint §8 ohne Block TEAM) | falsches Bild für Sie und die Rollen | `po` führt sie im nächsten Signal-Lauf nach (Vorschlag von `eng`, angenommen) |
| Kein KI-Modell im getesteten Pfad | «KI-first» noch nicht sichtbar | feste Regeln zuerst; KI-Pfad nach D-41 |
| Reale Daten | Clinical Owner, Rechtsform, Gerätefrage `/field` offen | Phase-B-Tor; D-35 Regel A |

## 7. Die nächsten 7 Tage (25. Dezember 2026 – 1. Januar 2027)

1. READ-COST-3: R1 prüfen und ausführen (oder anhalten und fragen), Umfang 1 und 3 bauen, Gates `aia`, `cra`, Merge; danach S1-Messung im ersten Morgenfenster.
2. R6-Lesung des Fensters vom 24.12., sobald `eng` die `57014`-Zahl liefert.
3. Übersichten nachführen (Blueprint §8 mit Block TEAM; `BK_ROADMAP.md`, `FOUNDER_STAGING_UEBERSICHT.md` neu datieren).

## 8. Founder Actions

1. **Ja oder Nein:** Vertragsentwurf und Frage von `eng` an `po` als eigenes PO-Signal (Empfehlung: Ja, §3).
2. **Falls noch nicht erledigt:** Domain `app.yunelora.ch` in Render auf `navora-staging` verschieben (FE-164, Weg A).
3. Optional: Kandidatin für die Clinical Owner benennen (G-1); Rundgang HEIM-DP.

## Pflege dieses Berichts

- Der PO schreibt diesen Bericht jeden Freitag neu, aus Blueprint V3.2 §8, §10, §11. Die Vorwoche bleibt in der Git-Historie.
- Ein beantworteter Entscheid verschwindet aus §3 und erscheint in §1 der nächsten Ausgabe.
- Unbekannte Werte stehen als UNKNOWN da und werden nie stillschweigend geschätzt. Engineering-Zahlen in §5 sind aus der GitHub-Actions- und PR-Liste gezählt, nicht aus jedem Protokoll gelesen.
- Keine Personen- oder Gesundheitsdaten in diesem Dokument.
