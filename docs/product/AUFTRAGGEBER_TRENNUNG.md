# Auftraggeber klar trennen: Privatperson, Spital, Heim

**Besitzer:** Product Owner (`po`) · **Stand:** 2026-12-06 01:01 (Europe/Zurich), PO-Live-Sitzung · **Anlass:** Founder-Entscheid [FE-154](FOUNDER_DECISIONS.md) · **Grundlage:** Blueprint V3.2 §4.1 (Kunden, Konstellationen), [`BUSINESS_MODELS_AND_CONSTELLATIONS.md`](BUSINESS_MODELS_AND_CONSTELLATIONS.md) (KON-1 bis KON-5), FE-027, FE-074, FE-122; Code `recovery/main` `c1455338`.

Kennzeichnung: IMPLEMENTED · PLANNED · OPEN · UNKNOWN. Keine Zugangsdaten in diesem Dokument. Nur synthetische Daten. Der PO hat nur gelesen: kein Test ausgeführt, nichts auf Staging angeklickt, kein Supabase-Projekt abgefragt. Rechtliche Aussagen sind Quellenhinweise, keine Rechtsauskunft; jede Auslegung bleibt bei `lca` und Rechtsberatung (D-44).

## 0. Kurzfassung

- **Founder-Entscheid (FE-154):** Auftraggeber werden klar getrennt. Privatpersonen, Spitäler und Heime sind verschiedene Auftraggeber mit eigenem Konto, eigenem Auftragsweg und eigenen Regeln. Das bekräftigt FE-027 («Nutzer, Käufer/Zahler, Leistungserbringer, Team und betreute Person werden getrennt»).
- **Im Datenmodell ist die Trennung angelegt (IMPLEMENTED):** `client_accounts.client_kind` kennt `household`, `home`, `hospital_ward`; die Qualifikationsprüfung liest je Art eine eigene Regel.
- **In Bedienung, Konten und Abläufen ist sie es nicht:**
  1. Auf Staging ist der einzige nutzbare Auftraggeber `kundebs.test` zugleich **Heimleitung** von «Testheim Rhein». Ein Privatkunde oder ein Spital ist auf Staging nicht prüfbar.
  2. `/order` zeigt allen Arten dasselbe Formular und nimmt bei mehreren Konten immer das erste (`data.accounts[0]`).
  3. Ein Spital kann heute keine Tätigkeit bestellen: die Spitalregel ist offen, jede Zelle wird gesperrt (fail closed, richtig so).
  4. Eine Privatperson kann laufende Pflege zu Hause nicht selbst anfragen; das geht nur über `/intake` (Operations).
- **Vorschlag:** drei Pakete AG-0 (Bestandsaufnahme und Testkonten je Art, ohne Code), AG-1 (getrennte Konten und Ansicht je Art), AG-2 (Auftragsweg je Art). Einordnung in die Blockregel: siehe §7.

## 1. Soll: drei Auftraggeberarten

Auftraggeber, Leistungsempfänger und Zahler sind je Art verschieden (Blueprint §4.1, KON-Tabellen). NAVORA hält diese Rollen getrennt und vermischt sie nie in einem Konto.

| Art | Typischer Auftrag | Wer gibt den Auftrag | Wer empfängt die Leistung | Wer zahlt (Quellenhinweis) | Konstellation | Status |
|---|---|---|---|---|---|---|
| **Privatperson** | (a) Pflege zu Hause nach KLV; (b) Betreuung und Haushalt; (c) Auftrag durch Angehörige für eine urteilsunfähige Person | die Person selbst oder Angehörige mit Vollmacht bzw. Vertretungsrecht | die gepflegte Person | (a) OKP-Beitrag, Restfinanzierung Kanton/Gemeinde, Patientenbeteiligung [Q1]; (b) privat [Q1] | KON-4a/b/c | Konto-Art `household` IMPLEMENTED; Auftrag (a) nur über `/intake`; Vertretung OPEN |
| **Spital** | (a) Einsatz im Spital (Schicht, Ausfall); (b) Versorgungsübergang nach Hause (Austritt) | das Spital (Station bzw. Austrittsmanagement) | (a) Patientin im Spital; (b) Patientin zu Hause | (a) das Spital; (b) OKP und Wohnkanton; Akut- und Übergangspflege höchstens zwei Wochen, im Spital ärztlich mit einer Pflegefachperson angeordnet [Q1] | KON-3a/b | Konto-Art `hospital_ward` IMPLEMENTED, Tätigkeiten gesperrt (Regel OPEN); (b) als FE-122 INTAKE-E2E PLANNED |
| **Heim** | (a) externer Einsatz bei Ausfall; (b) eigene Dienstplanung als Softwarekunde | das Heim (Leitung oder beauftragte Person) | (a) Bewohnende, das Heim die Arbeitsleistung; (b) eigenes Personal | (a) das Heim; Heim rechnet seine Bewohnenden wie heute ab (Arbeitshypothese L-8); (b) Lizenz an NAVORA | KON-1, KON-2, KON-5 | (a) IMPLEMENTED (`/order`, `home`); (b) IMPLEMENTED (`/heim`, HEIM-DP) |

**Wichtige Unterscheidung beim Heim (und später Spital):** Das Heim als **Auftraggeber** eines Teams (KON-1, Pflegevergütung an das Team) und das Heim als **Softwarekunde** für die eigene Planung (KON-2/KON-5, Lizenz an NAVORA) sind zwei getrennte Beziehungen mit getrennten Umsätzen (`BUSINESS_MODELS_AND_CONSTELLATIONS.md` §3, Regel 3; FE-078). Im Code sind es zwei Tabellen (`client_accounts`, `institutions`), verbunden über `client_accounts.institution_id`.

## 2. Ist im Code (`recovery/main` `c1455338`)

| Punkt | Stand | Beleg |
|---|---|---|
| Auftraggeber-Konto mit Art `home`, `hospital_ward`, `household` | IMPLEMENTED | `supabase/migrations/20261021000129_bk_a_client_order.sql:16-23` |
| Heim als B2B-Mandant mit Art `home`, `hospital_ward`, `household` | IMPLEMENTED | `supabase/migrations/20261021000159_hd1_home_plan.sql:26-32` |
| Qualifikationsregel je Art: `household` → einfache Tabelle; `home` → NH-EXT (PROPOSED, CR-180); `hospital_ward` → jede Zelle `?`, also **nichts bestellbar** | IMPLEMENTED (fail closed) | `supabase/migrations/20261021000133_bk_b2_cgr218_219_one_reading.sql:26-62` |
| Auftragsformen auf `/order`: nur `shift` und `household` | IMPLEMENTED | `20261021000129_bk_a_client_order.sql:137-146` (`partner_requests_order_shape`) |
| Laufende Pflege zu Hause durch die Privatperson selbst anfragen | PLANNED nirgends (TEAM-0 Schritt 1a) | `docs/engineering/TEAM_FLOW_INVENTORY.md` §2 |
| Ansicht `/order` je Art verschieden | **nein**: ein Formular für alle Arten | `src/app/(protected)/order/page.tsx`, `order-form.tsx` (kein Bezug auf `client_kind`) |
| Mehrere Auftraggeber-Konten einer Person | **nur das erste** wird verwendet, keine Auswahl | `src/app/(protected)/order/page.tsx:22` (`data.accounts[0]`) |
| Startseite: Kunde ohne Organisationsrolle landet auf `/order`, Heimmitglied ohne Kundenkonto auf `/heim` | IMPLEMENTED | `src/lib/auth/home.ts` |
| Spital als B2B-Mandant (`/heim` für Spitalstationen) | PLANNED (Tabelle erlaubt die Art; Ansicht und Regeln für Heime gebaut) | `20261021000159_hd1_home_plan.sql:34` («a home (later hospital)») |

## 3. Ist auf Staging

| Konto | Auftraggeber-Art | Weitere Rolle | Folge |
|---|---|---|---|
| `kundebs.test` | `home` («Testheim Rhein (synthetisch)») | **Heimleitung** (`institution_members.role = lead`) desselben Heims | Auftraggeber- und Heimleitungssicht sind nicht getrennt prüfbar; alle `staging-smoke`-Pfade 1–18 und 22 melden sich mit demselben Konto an |
| – | `household` (Privatperson) | – | kein nutzbares Konto bekannt (UNKNOWN, ob ein solches Kundenkonto auf Staging besteht) |
| – | `hospital_ward` (Spital) | – | kein nutzbares Konto bekannt (UNKNOWN) |

Quelle: `supabase/seed.sql` (Kundenkonto und Heim von `kundebs.test`), `tests/staging-smoke/founder-click-paths.spec.ts` (Anmeldungen je Pfad), Workflow `staging-accounts` Lauf 47583705591 vom 06.12.2026 00:40 (Kontostände, nur gelesen). Der Seed erreicht Staging nie (ADR-190); was dort angelegt ist, wurde nicht abgefragt.

## 4. Lücken

| ID | Lücke | Wirkung | Wert (Wertordnung) |
|---|---|---|---|
| AG-L1 | Ein Konto ist zugleich Auftraggeber und Heimleitung | Rollen nicht getrennt prüfbar; Risiko, dass eine Heimleitung Auftraggeberdaten sieht oder umgekehrt, ohne dass ein Test es merkt | Sicherheit (Vorbedingung), 8 |
| AG-L2 | Kein Privatkunde, kein Spital als Konto auf Staging | Zwei von drei Auftraggeberarten nie auf Staging bedient | 8 |
| AG-L3 | `/order` gleich für alle Arten | Privatperson sieht Spital-/Heimbegriffe (Station, Schicht, Qualifikationsstufe); Spital sieht keinen Übergangsweg | 5, 2 |
| AG-L4 | Erstes Konto statt Auswahl | Wer für zwei Auftraggeber handelt (z. B. Tochter für zwei Elternteile, Pflegedienstleitung für zwei Häuser), bestellt still für das falsche Konto | Sicherheit, 5 |
| AG-L5 | Privatperson kann laufende Pflege nicht selbst anfragen | Weg nur über Operations: genau die zentrale Disposition, die NAVORA abschaffen will | 4, 5, 1 |
| AG-L6 | Spital kann keine Tätigkeit bestellen | Richtig gesperrt, solange die Spitalregel offen ist (D-27); Spitalweg fehlt ganz | 2 |
| AG-L7 | Vertretung (Angehörige, Beistand) nicht abgebildet | Auftrag für eine andere Person ohne festgehaltene Vollmacht | Datenschutz, Sicherheit |

## 5. Trennungsregeln (Produktregeln des PO, Vorschlag; keine Rechtsregel)

- **T-1 Ein Auftraggeber-Konto hat genau eine Art.** `household`, `hospital_ward` oder `home`; die Art bestimmt Formular, Begriffe, bestellbare Leistungen und Qualifikationsregel. Eine Änderung der Art ist ein neues Konto, kein Umschalten.
- **T-2 Auftraggeber und Softwarekunde bleiben getrennt.** Heimleitung (`institutions`) und Auftraggeber (`client_accounts`) sind zwei Mitgliedschaften. Wer beides ist, hat beide ausdrücklich; im Testbetrieb sind es zwei Konten.
- **T-3 Wer für mehrere Auftraggeber handelt, wählt sichtbar.** Vor jedem Auftrag steht, für welchen Auftraggeber er gilt; nie still das erste Konto.
- **T-4 Auftraggeber, Empfänger und Zahler sind drei Felder, nicht eines.** Beim Privatkunden kann die bestellende Person (Angehörige) eine andere sein als die gepflegte Person; die Vertretungsgrundlage wird festgehalten (Inhalt: `lca`).
- **T-5 Jede Art sieht nur ihre eigenen Aufträge und Rechnungen.** Keine Art sieht Team-Interna, Heimplanung oder Aufträge einer anderen Art.
- **T-6 Rechnungen gehen an den Auftraggeber der Art,** nie über NAVORA (FE-078). Wer bei KLV-Leistungen Rechnungsempfänger ist (Person, Versicherer), entscheidet `lca` (D-18).
- **T-7 Regeln je Art werden nie erfunden.** Solange eine Regel für eine Art offen ist (heute: Spital), bleibt die Bestellung gesperrt und die Sperre wird verständlich angezeigt.

## 6. Offene Fragen

| ID | Frage | Wer |
|---|---|---|
| AG-Q1 | Darf eine Privatperson oder Angehörige laufende Pflege zu Hause direkt in NAVORA anfragen, ohne Zuweisung? Welche Angaben braucht es dafür (Bedarfsabklärung durch Pflegefachperson, ärztliche Anordnung nur für Behandlungspflege [Q1])? | Founder (Umfang), `lca`, `cra` |
| AG-Q2 | Welche Vertretungsgrundlage muss festgehalten werden, wenn Angehörige bestellen (KON-4c)? | `lca` |
| AG-Q3 | Welche Qualifikationsregel gilt für Einsätze im Spital (HOSP-IN)? Bis dahin bleibt alles gesperrt. | `cra` mit `lca`, Freigabe Clinical Owner (D-27) |
| AG-Q4 | Ist ein Teameinsatz im Heim oder Spital Personalverleih mit Bewilligungspflicht [Q2] oder Auftrag? | `lca`, Rechtsberatung (L-7, D-44) |
| AG-Q5 | Spitalaustritt (KON-3b, FE-122): ist das Spital Auftraggeber, Zuweiser oder beides? | Founder, `lca` |
| AG-Q6 | Sollen Privatkunde, Spital und Heim auf Staging je ein eigenes synthetisches Konto erhalten, von Ihnen angelegt, Passwort nur als Repository-Secret (wie FE-067)? | Founder (Empfehlung PO: ja) |

## 7. Vorschlag Pakete und Einordnung

Blockregel (FE-070, FE-071): aktiv ist Block TEAM (FE-153). Neue Feature-Pakete mergen erst nach dessen Abnahme, ausser der Founder ordnet es anders. Vorbereitung ist erlaubt.

| Paket | Inhalt | Code | Wann (PO-Vorschlag) |
|---|---|---|---|
| **AG-0** | Bestandsaufnahme auf Staging (welche Kundenkonten welcher Art bestehen, nur lesend durch `eng`); Testkonten je Art festlegen (Privatkunde, Spital, Heim-Auftraggeber getrennt von Heimleitung); Soll-Liste je Art für den Nutzertest-Agenten (Vorschlag UXT, `docs/agents/proposals/UXT-0_NUTZERTEST_AGENT.md`) | nein | jetzt, als Vorbereitung neben TEAM |
| **AG-1** | Konten und Ansicht je Art: Auswahl des Auftraggebers (T-3), Begriffe und Formular je Art (T-1), Sperrhinweis für das Spital (T-7), Rollentrennung Auftraggeber/Heimleitung geprüft (T-2, T-5) mit Gegenproben in CI und `staging-smoke` | ja | nach Abnahme TEAM, oder früher auf Founder-Entscheid |
| **AG-2** | Auftragsweg je Art: Privatperson fragt laufende Pflege selbst an (nach AG-Q1), Vertretung (AG-Q2); Spital-Übergangsweg mit FE-122 INTAKE-E2E | ja | nach AG-1 und den Antworten AG-Q1 bis AG-Q5 |

Vision-Check (FE-070 (7)), kurz: weniger Disposition (AG-L5), mehr Teamautonomie (Anfrage geht direkt an Teams), Sicherheit vor Tempo (T-7), keine Provision und kein Geldfluss über NAVORA (T-6, FE-078).

## 8. Quellen

- [Q1] Bundesamt für Gesundheit, «Krankenversicherung: Pflegeleistungen» (Finanzierung zu Hause und im Heim; ärztliche Anordnung nur für Behandlungspflege; Bedarfsermittlung durch Pflegefachperson; Akut- und Übergangspflege höchstens zwei Wochen, im Spital ärztlich mit Pflegefachperson angeordnet): <https://www.bag.admin.ch/de/krankenversicherung-pflegeleistungen> (gelesen 2026-12-06; Sekundärdarstellung des BAG, keine Rechtsauskunft).
- [Q2] SECO, «Private Arbeitsvermittlung und Personalverleih» (Verleihbewilligung, wer Arbeitnehmende gewerbsmässig Kunden zur Verfügung stellt; kantonale Bewilligung durch den Sitzkanton): <https://www.seco.admin.ch/de/private-arbeitsvermittlung-und-personalverleih> (gelesen 2026-12-06).
- [Q3] Kanton Basel-Stadt, «Bewilligung Arbeitsvermittlung & Personalverleih»: <https://www.bs.ch/wsu/awa/arbeitsbeziehungen/bewilligungen-informationen-fuer-unternehmen/bewilligung-arbeitsvermittlung-personalverleih> (gefunden 2026-12-06, nicht im Einzelnen gelesen; für `lca`).
- Interne Quellen: Blueprint V3.2 §4.1; [`BUSINESS_MODELS_AND_CONSTELLATIONS.md`](BUSINESS_MODELS_AND_CONSTELLATIONS.md) §1–§4 mit [W2]; [`../engineering/TEAM_FLOW_INVENTORY.md`](../engineering/TEAM_FLOW_INVENTORY.md) §1–§2.
