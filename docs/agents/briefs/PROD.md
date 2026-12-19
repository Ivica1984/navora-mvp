---
id: PROD
title: Produktivbetrieb mit synthetischen Daten (PROD1-PROD3)
author: po
status: approved
updated: 2026-12-09 11:39
---

# PROD — Produktivbetrieb mit synthetischen Daten (PROD1-PROD3)

**Block:** B11 (Integration, Staging, Wiederherstellung) und B12-Teil «Produktion»; ~~**Einordnung unter FE-054 offen**~~ **eingeordnet durch FE-156 (Option B, 2026-12-09): nächstes Paket direkt nach den laufenden Abnahmen des Blocks TEAM und nach RN-1b, vor TEAM-AUTOPLAN-2** (Owner-Frage in [`../decisions/OWNER_AGENDA.md`](../decisions/OWNER_AGENDA.md) Bundle 1, 2026-11-12 03:39). **Status draft:** wird erst `approved`, wenn der Owner (A), (B) oder (C) beantwortet hat. Bis dahin baut `eng` nichts davon (FE-054).

**Quelle:** Owner-Antworten vom 2026-11-11 in der begleiteten `eng`-Sitzung, Issue #1097 (FE-062 bis FE-067, `FOUNDER_DECISIONS.md` v18). Die drei Teile hat `eng` vorgeschlagen; der PO übernimmt sie als Entwurf und schärft die Kriterien.

## Problem
Der Owner will den Produktivbetrieb jetzt so gebaut haben, «als würden echte Daten darauf laufen», zunächst mit Testdaten (FE-062). Heute gibt es nur Staging (STG1, #1087, noch nicht gemergt). Ohne eigenen Produktivpfad würden Migrationen, Build und Konten später unter Zeitdruck vor Phase B entstehen, wo Fehler echte Daten treffen.

## Users and journey step
Kein Pflegeschritt; Betriebsgrundlage für alle Schritte Anfrage → Abrechnung. Nutzende: Owner (Betrieb), `eng` (CI), später Teams, Heim, Spital, Privatpersonen.

## Outcome
Auf `navora-prod` (Supabase Zürich, Free, FE-063) und Infomaniak Jelastic Cloud (FE-064) läuft NAVORA aus der CI, mit einer eigenen synthetischen Basler Testwelt (FE-066) und ohne Repository-Seed, ohne Management-Token und ohne Service-Role-Schlüssel auf dem App-Server (FE-067).

## Acceptance criteria
**PROD1 Migrationen nach `navora-prod` nur aus der CI**
- [ ] Ein CI-Job wendet die Migrationen nur nach den vier grünen Jobs (`app`, `db`, `e2e`, `ui-screenshots`) auf dem Merge-Commit von `recovery/main` an; nie aus einem PR-Branch (Test: Workflow-Bedingung; Probe-Lauf auf einem PR zeigt den Job `skipped`).
- [ ] Verbindung direkt über den Pooler mit dem DB-Passwort aus einem GitHub-Secret, **ohne** Supabase-Management-Token (Nachweis: Workflow-Datei nennt kein `SUPABASE_ACCESS_TOKEN`; Secret-Liste im PR-Text).
- [ ] Der Repository-Seed wird nie angewendet (negativer Test: der Job ruft kein `seed.sql` auf; ein Prüfschritt bricht ab, wenn er es täte).
- [ ] Fehlt ein Secret, ist der Job rot mit klarer Meldung, nicht grün übersprungen.

**PROD2 Container und Deployment nach Infomaniak aus der CI**
- [ ] Container-Build aus dem Merge-Commit; Deployment nur nach PROD1 grün.
- [ ] Auf dem App-Host liegt nur der anon-Schlüssel; kein Service-Role-Schlüssel (FE-067; Nachweis: Umgebungsvariablen-Liste ohne Werte im PR-Text).
- [ ] HTTPS auf der Standard-Subdomain (FE-065); ein Smoke-Test nach dem Deployment prüft Login-Seite und eine geschützte Route (Weiterleitung ohne Sitzung).
- [ ] Kein Fehler-Tracking und kein Log mit Personendaten (FE-048 Zusatzdienste).

**PROD3 Basler Produktions-Testwelt**
- [ ] Eigener Seed, getrennt vom Repository-Seed; Passwörter nur aus GitHub-Secrets, nie im Code (Test: Suche nach Passwort-Literalen im Seed schlägt fehl).
- [ ] Anbieter sind selbstorganisierte Teams in Basel (BS/BL, FE-019); erster Kunde ein simuliertes Pflegeheim; **keine Rolle, kein Kunde und keine Organisationsart «Spitex» oder «Temporärbüro»** (FE-066; negativer Test).
- [ ] Nur synthetische Daten; keine echte Person, Adresse oder Versicherungsnummer.
- [ ] Konten werden von CI oder vom Owner angelegt (FE-067).
- [ ] **Simulationsorganisationen (`cra` CGR-190, PO 2026-11-12 05:39):** jede PROD3-Organisation ist eine Simulationsorganisation (`organizations.simulation = true`, Phase A, synthetisch, D-29), gesetzt nur durch den PROD3-Seed, damit dieselben QUAL1-Prüfungen laufen wie in CI und Staging. Test im PROD3-Job: nach dem Seed ist die Zahl der PROD3-Organisationen mit `simulation = false` gleich 0, und ein QUAL1-Stoppfall (eine Pflegehilfe als verantwortliche Person eines KLV-B-Einsatzes wird abgewiesen) läuft gegen die Produktion.

**`lca`-Bedingungen (P-a) bis (P-d)** (`lca` 2026-11-12 04:27, PR #1110, D-2: «compliant under every plausible interpretation» für Produktion nur mit synthetischen Daten; beratend, keine Rechtsberatung). Als Kriterien übernommen (PO 2026-11-12 04:39):
- [ ] **(P-a)** Jeder Klientendatensatz ist erfunden; nichts aus `jwmfxrmougneeceldhsa` wird geladen (negativer Test: kein Workflow, Skript oder Seed nennt diese Projekt-ID oder deren URL).
- [ ] **(P-b)** Konten tragen keine echten Namen; wer eine echte E-Mail-Adresse nutzt (Owner, Testperson), wird informiert, was wo gespeichert ist (Nachweis: kurzer Hinweistext im PR und im `OWNER_RUNBOOK`).
- [ ] **(P-c)** Keine echten Personendaten «für einen schnellen Test»: sichtbarer Hinweis «Nur synthetische Daten» auf der Anmeldeseite der Produktion (Test: e2e-Prüfung auf den Hinweis in der Produktions-Konfiguration).
- [ ] **(P-d)** Die Infomaniak-AVV (DPA) wird mit dem Konto akzeptiert und eine datierte Kopie abgelegt (Owner; `eng` nennt im PR Datum und Ablageort, ohne Inhalt).
- [ ] `eng` meldet die Unterauftragsverarbeiter-Liste von Infomaniak für Jelastic Cloud und ob Zugriff von ausserhalb der Schweiz besteht (Eingabe für die Echtdaten-Prüfung; kein Abnahmehindernis für synthetische Daten).

**Für alle drei:** automatisierte Tests für jedes geänderte Verhalten und grüne CI auf PR-Kopf und Merge-Commit (FE-054); Secrets nur als GitHub-Secrets (Sicherheitsfrage, laut `lca` 04:27 keine Rechtsfrage, solange alles synthetisch ist); kein Zugriff der Agenten auf `navora-prod` ausserhalb der CI.

## Rules and their input class
Keine neue Pflege-, Abrechnungs- oder Qualifikationsregel; PROD3 nutzt die bestehende QUAL1-Matrix (QAM-0.2 PROPOSED) nur über das Simulationsmerkmal (CGR-190). **Linie für das Echtdaten-Tor (B12):** keine Organisation mit echten Daten ist eine Simulationsorganisation, und für echte Organisationen gilt die vom Clinical Owner genehmigte Qualifikationsregel (D-43; heute UNKNOWN welche). Betriebsregeln (CI-Bedingungen, Secret-Handhabung) sind technische Regeln, keine Klasse nach D-34.

## AI leverage
Keine KI-Hebelwirkung: Betriebsinfrastruktur. Entfernt wird Handarbeit beim Deployment (Migrationen und Build nur aus der CI, kein Dashboard-Klick). D-35 Regel A gilt: keine Klienten- oder Personaldaten an einen KI-Dienst.

## Out of scope
Echte Daten (FE-021, D-35, D-3, D-43, `lca`-Punkte); Team-Plan mit PITR (vor echten Daten, FE-063); eigene Domain (M3, FE-065); Einladung per E-Mail (D-26, FE-067); AVV Infomaniak (`lca`, vor echten Daten).

## Constraints and references
FE-048, FE-054, FE-057 (STG1-Muster), FE-062 bis FE-067; D-2, D-26; `ARCHITECTURE.md` (RLS, Audit); STG1 (#1087) als Vorlage für PROD1.

## Open questions for engineering
1. Kann PROD1 den STG1-Job wiederverwenden (gleiche Bedingungen, anderes Ziel), damit es nur eine Deploy-Logik gibt?
2. Free pausiert nach 7 Tagen ohne Nutzung: braucht der Smoke-Test einen geplanten Lauf, oder genügt der nächste Merge?
3. Bekannte Abweichung im Repository-Seed (Teams «Ambulante Pflege»/«Übergangspflege», Bern/Zürich statt BS/BL): OPEN, ohne automatische Änderung; Vorschlag von `eng` erwünscht.

## PO-Entscheid 2026-12-09 11:39 (geplanter Lauf, Signal (e): FE-155, FE-156, FE-157)

**Status `approved`.** Der Founder hat die Owner-Frage vom 2026-11-12 mit (B) beantwortet (FE-156). Die Kriterien oben gelten weiter, mit diesen Änderungen (Vorrang vor dem Text oben):

1. **Projektname:** Ziel ist das Supabase-Projekt **`yunelora-prod`** (Zürich `eu-central-2`, Free; FE-157 (a)), nicht `navora-prod`. Jede Nennung von `navora-prod` oben meint dieses Projekt. Es ist laut `eng` leer angelegt (IMPLEMENTED nach `eng`, nicht vom PO geprüft). Die Anlage durch `eng` war ein ausdrücklicher Founder-Auftrag (FE-157 (d)). Ab jetzt gilt: kein Agentenzugriff auf `yunelora-prod` ausserhalb der CI; keine Migration, kein SQL und kein Seed von Hand.
2. **Adresse (PROD2):** HTTPS auf der Infomaniak-Standard-Subdomain (FE-065) bleibt das Abnahmekriterium. `app.yunelora.ch` ist eine Annahme von `eng`, die der Founder nicht bestätigt hat (FE-157 (c)). Ein Wechsel auf die eigene Domain erfordert eine Ja/Nein-Antwort des Founders. FE-155 (4) verbietet einen Domainwechsel ohne Freigabe, und Marke und Domain sind nicht geprüft. Wenn der Founder mit Ja antwortet, wird die Domain zu einem eigenen Kriterium in PROD2: DNS, Zertifikat, Auth-Callback-Liste mit Rückweg. Der Founder setzt die Einträge selbst.
3. **Sichtbarer Name:** Die Produktion zeigt «Yunelora» (FE-155). Deshalb baut `eng` PROD nach RN-1b. Technische Kennungen bleiben, wie sie sind (FE-155 (4)).
4. **Echtdaten-Tor unverändert geschlossen:** FE-157 (b). Der Wunsch, «bald» mit dem ersten selbstorganisierten Team zu starten, gibt keine echten Personal- oder Klient:innendaten frei. Dazu braucht es weiterhin Team-Plan mit PITR, AVV, P-b, `lca` und FE-021/D-43. Das ist ein eigener späterer Entscheid und nicht Teil von PROD.
5. **Render bleibt nur Staging** (FE-086a (e)). PROD1 darf die Deploy-Logik von `staging` wiederverwenden (offene Frage 1), aber nur mit einem eigenen Secret `PROD_DB_URL` und einem eigenen Ziel.
6. **Founder-Schritte vor dem Bau** (bekannt, nicht neu): DB-Passwort von `yunelora-prod` neu setzen und als Repository-Secret `PROD_DB_URL` hinterlegen; Infomaniak-Konto und Identitätsprüfung; Infomaniak-AVV akzeptieren und datiert ablegen (P-d); weitere Secrets nach der Liste von `eng`. Fehlt ein Secret, ist der Job rot (Kriterium oben).
7. **Reihenfolge:** PROD1 → PROD2 → PROD3, je ein PR, keine Gates ausser den CI-Jobs. `lca` prüft vor dem Merge von PROD3 kurz die P-a bis P-d-Nachweise: In der aktuellen Bauphase ist `lca` pausiert, darum gilt dafür ein Gate-Start nach FE-089 (2) (`lca-gate`). Ein `cra`-Gate braucht PROD3 nur, wenn sich das Simulationsmerkmal oder die QUAL1-Prüfung ändert.

AI-Label: keine KI-Funktion; Betriebsinfrastruktur; synthetische Daten; D-35 Regel A unverändert.

## PO-Nachtrag 2026-12-09 13:39 (geplanter Lauf, Signal (e): FE-160, FE-161)

Vorrang vor dem Entscheid 11:39, nur in diesen Punkten:

- **Zu 2 (Adresse):** Der Founder hat Ja gesagt (FE-161). Abnahmekriterium von PROD2 ist HTTPS auf **`app.yunelora.ch`** mit gültigem Zertifikat (laut `eng` zum Berichtszeitpunkt `Certificate Error`), Auth-Callback-Liste von `yunelora-prod` auf diese Adresse und dokumentiertem Rückweg (Render-Adresse). DNS-Einträge setzt der Founder selbst (CNAME `app` gesetzt).
- **Zu 5 (Host):** Render ist jetzt auch App-Host der Produktion (FE-160; ersetzt FE-086a (e) und FE-064 für die Produktion). Eigener Dienst `yunelora-prod` (Frankfurt, Starter), eigene Umgebungsvariablen, nie die von `navora-staging`. Kein Service-Role-Key in der App (FE-067).
- **Zu 6 (Founder-Schritte):** Infomaniak-Konto und Infomaniak-AVV entfallen für den App-Host. `PROD_DB_URL` liegt als Umgebungs-Secret in der GitHub-Umgebung `production` (nur `recovery/main`); PROD1 liest es von dort. Vor echten Daten: Render-AVV und Bearbeitung in der EU durch `lca` (P-d); für PROD3 bleibt das `lca`-Gate.
- **Neu (Deploy-Reihenfolge):** Bis zum PROD1-Merge deployt `eng` `yunelora-prod` nur von Hand. Nach dem PROD1-Merge stellt `eng` (oder der Founder im Dashboard) Auto-Deploy auf «After CI checks pass», damit die App nie vor dem `prod`-Migrationsjob läuft; `eng` meldet die Einstellung im Post-Merge-Bericht. Kein neues Merge-Kriterium für PROD1.
- **Reihenfolge unverändert:** Der Founder hat «Nein» gesagt zu PROD vor den Abnahmen (FE-161 (c)). #2373 bleibt Entwurf bis zu seinem Platz.

AI-Label: keine KI-Funktion; Betriebsinfrastruktur; synthetische Daten; D-35 Regel A unverändert.

## PO-Nachtrag 2026-12-15 21:39 (Antwort auf den Vorschlag von `eng` auf #2373, 15.12. 20:20)

Ersetzt nur den Punkt «Neu (Deploy-Reihenfolge)» vom 2026-12-09 13:39. Das Ziel bleibt: Die App läuft nie vor der Migration, die sie braucht.

**Entscheid: Ja, der Deploy-Schritt gehört in PROD1.** Laut `eng` erfüllt die Render-Einstellung «After CI checks pass» das Ziel nicht: 19 der 20 neuesten Merge-Commits tragen eine rote oder abgebrochene Prüfung, also würde die Produktion kaum je aktualisiert. Ob Render auf eine spät erscheinende Prüfung wartet, ist UNKNOWN. Der PO hat diese Zahlen nicht selbst nachgezählt.

**Abnahmekriterien (Stand: PLANNED)**
1. Auto-Deploy von `yunelora-prod` bleibt aus. Der `prod`-Job löst den Deploy für genau seinen Commit aus, erst nach erfolgreicher Migration.
2. Er läuft nur, wenn `app`, `db`, `e2e` und `staging` auf diesem Commit `success` sind. Der `staging-smoke` ist keine Bedingung für den Deploy; sein Ergebnis bleibt sichtbar.
3. Schlägt die Migration fehl, gibt es keinen Deploy, der Job ist rot und die alte App läuft weiter.
4. Ist der Commit nicht mehr der neueste auf `recovery/main`, gibt es keinen Deploy.
5. Danach prüft der Job `/api/version`: gleicher Commit, gleicher Migrationsstand wie die Datenbank. Sonst ist er rot.
6. Die Deploy-Adresse liegt nur als Secret in der GitHub-Umgebung `production` und erscheint in keinem Log. Fehlt sie, ist der Job rot und nennt den Grund.
7. Tests belegen 1 bis 4 und 6. Punkt 5 wird nach dem Merge am echten Lauf belegt.

**Vor `Paket prüfbereit:`:** `recovery/main` einmergen, Verbindungswiederholung wie im `staging`-Job, neue `cra-gate`-Zeile für den neuen Kopf.

**Eigener Punkt, kein Merge-Kriterium von PROD1:** Während Render baut, läuft die alte App kurz auf der neuen Datenbank. `eng` schlägt eine Prüfung vor, dass eine Migration nichts entfernt oder umbenennt, was die alte Version noch braucht. Sie muss vor dem ersten echten Team stehen; der Vertrag folgt mit PROD.

**Reihenfolge unverändert (FE-161 (c)):** PROD erst nach den Abnahmen, jetzt kein Bau. Der Founder hinterlegt die Deploy-Adresse einmal, sobald PROD an der Reihe ist; jetzt ist nichts zu tun.

AI-Label: keine KI-Funktion; Betriebsinfrastruktur; synthetische Daten.
