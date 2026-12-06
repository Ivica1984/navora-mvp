# UXT-0: Nutzerorientierter Test-Agent (Vorschlag)

**Status:** PLANNED, **nicht freigegeben**. Kein Agent aktiviert, kein Konto angelegt, kein Workflow gebaut. Founder-Auftrag in der PO-Live-Sitzung 2026-12-06 ca. 00:45: «zunächst nur den Vorschlag und die benötigten Freigaben vorlegen». Ausführliche Fassung als Founder-Dokument (claude.ai, privat); hier die verbindliche Kurzfassung im Repository. **Besitzer:** `po` · **Stand:** 2026-12-06 01:01 (Europe/Zurich).

## 1. Zweck

Ein Agent `uxt` probiert NAVORA-Staging aus Sicht der Nutzerrollen aus, mit Aufgaben in Alltagssprache statt fester Klickfolge, auf Computer (1280 × 800) und Handy (390 × 844). Er meldet fehlende Funktionen, fehlende oder zu weite Zugänge und Bedienprobleme mit Beleg. Er ist **beratend**: nie Merge-Bedingung, nie Abnahme, nie Ersatz für den Durchgang durch eine Person.

## 2. Rollen auf Staging (gelesen am `c1455338`; Staging-Konten nach `staging-accounts` 47583705591)

| Rolle | Seiten | Stand | Konto |
|---|---|---|---|
| Auftraggeber/Kunde | `/order` | IMPLEMENTED (Pfade 1–3, 5, 6, 9) | `kundebs.test`, **zugleich Heimleitung** (siehe `docs/product/AUFTRAGGEBER_TRENNUNG.md`, FE-154) |
| Heimleitung | `/heim` | IMPLEMENTED (Pfade 4–18, 22) | `kundebs.test` |
| Stationsleitung | `/heim`, eigene Station | IMPLEMENTED (Pfade 19, 21) | `stationsleitung.test`, `stationsleitung2.test` |
| Pflegekraft im Heim | `/heim`, nur lesen | IMPLEMENTED (Pfad 20); Einsatz, Bericht, Diktat PLANNED | `mitarbeit.test` |
| Selbstorganisiertes Team | `/team`, `/team/tagesplan`, `/analytics`; Aufnahme `/intake` | Schichtablauf IMPLEMENTED auf Staging; ambulanter Ablauf nur in CI | `pflegebs.test`, `pflege.test` (Gegenprobe), `opsbs.test` |
| Einzelnes Teammitglied | `/field`, `/work`, `/settings` | IMPLEMENTED für Schichten | `pflegebs.test`, `assistbs.test` |
| Teamverwaltung | `/admin` | kein nutzbares Konto für Testorganisation S | – |

## 3. Arbeitsweise (Kurz)

- **Soll-Liste je Rolle** (Pflege `po`, Quellen aus Briefs und FE): was gehen muss und was nicht gehen darf. Ohne Soll-Eintrag kein «Fehler», nur «nicht spezifiziert».
- **Ergebniswerte:** bestanden · bestanden mit Bedienbefund · fehlgeschlagen (Funktion nicht gefunden, kein Zugang, falsches Ergebnis) · nicht testbar (kein Zugang, nicht spezifiziert, Regel unklar, Zurücksetzung unsicher).
- **Protokoll je Zeile:** ID, Rolle, Gerät, Ablauf, Erwartet (Quelle), Tatsächlich, Ergebnis, Beleg (Screenshot, Zeit, App-Commit, Migration).
- **Bedienbarkeit:** gemessen (Klicks bis zum Ziel, Tippfläche ≥ 44 px, waagrechtes Scrollen, axe-core, Wartezeit) getrennt von Einschätzung (Begriffe, Meldungen), Einschätzungen als «Einschätzung KI» markiert.
- **Ablage:** Artefakte in GitHub Actions; Bericht als Docs-PR nach `docs/agents/reports/uxt/`; Befund «fehlgeschlagen» als Issue `agent:po`; Sicherheitsbefund nie öffentlich.

## 4. Sicherheitsgrenzen

Nur `navora-staging`, nur synthetische Daten, eigene eng begrenzte Konten je Rolle, Passwörter nur als Repository-Secrets und nur im Login-Helfer (das Modell erhält die Sitzung, nie das Passwort; Aufzeichnung erst nach der Anmeldung). Keine Codeänderung, kein Merge, keine Abnahme, keine Datenlöschung. Datenändernde Aufgaben nur mit Rücksetzung im selben Lauf (Auftrag zurückziehen, Einteilung entfernen, Abwesenheit entfernen, Plan entfernen, Zugang entziehen); Einsatzschritte, Unterschrift, Rechnung senden, Abrechnungsfakten ausgeschlossen; Übernahme erst nach Klärung durch `eng`. Stopp und Bericht bei: zu weitem Zugang (ganzer Lauf, private Meldung an Founder und `eng`), real wirkenden Daten, abgelehnter Anmeldung (höchstens zwei Versuche), unklarer Regel, unklarer Staging-Version.

## 5. Benötigte Freigaben (alle OPEN)

1. Neue Rolle `uxt`, beratend (Founder).
2. Technik: GitHub Actions mit Login-Helfer (Founder; Bau `eng`).
3. Synthetische Staging-Screenshots und Seitentexte an das KI-Modell (Klärung zu D-35 Regel A; `aia`, `lca`, Founder).
4. Eigene Konten je Rolle, darunter getrennte Auftraggeber je Art nach FE-154 (Founder legt an, Secrets `UXT_PW_*`).
5. Eigenes synthetisches Heim und Kundenkonten je Art, sofern ohne Seed möglich (ADR-190; Klärung `eng`).
6. Erlaubte Datenänderungen (Founder, `po`).
7. Rhythmus: wöchentlich und nach jeder Blockabnahme, nie parallel zu `staging-smoke` (Founder).
8. Soll-Liste je Rolle durch `po`.
9. Einordnung in die Blockregel: Bau nach Abnahme TEAM oder als ausdrückliche Ausnahme (Founder).
