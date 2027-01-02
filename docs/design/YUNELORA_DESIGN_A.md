# Yunelora Design A «Miteinander»: Gestaltungsvorgaben für die Umsetzung

**Owner:** UX/UI Design Architect (`uxa`). **Stand:** 2026-12-09 14:16 CET. **Status:** PROPOSED (Vorgabe von `uxa`); die Gestaltung ist vom Founder freigegeben ([#2375](https://github.com/Ivica1984/navora-mvp/issues/2375)); Umfang, Reihenfolge und Abnahmekriterien legt `po` fest; `eng` entscheidet das Wie. Nichts davon ist IMPLEMENTED.

**Ansichten (gerendert, synthetische Daten):** Designfläche «Yunelora Designrichtungen», Seite «A · Endgültig» (claude.ai-Artefakt des Founders, privat): Logo und Wortmarke, Homepage, Anmeldung, «Dein Team», «Tagesvorschlag», persönlicher Plan (Heim), Druck A4, Zustände, Handy. **Assets:** [`brand/`](brand/README.md).

## 1. Was sich ändert und was nicht

| Ändert sich (visuell) | Bleibt unverändert |
|---|---|
| Schrift (Figtree statt Geist), Farben der Oberfläche, Ecken, Abstände, Knopf- und Feldformen | Rollen, Berechtigungen, Menüpunkte und ihre Reihenfolge (`NAV_ITEMS`, `PAGE_LABEL`) |
| Logo und Wortmarke in Seitenleiste, Anmeldung, Favicon, App-Symbol, Druckfuss | Teamentscheide, Bestätigungen (jede Zeile einzeln, kein «alles übernehmen») |
| Seitenleiste dunkel Petrol, Tab-Leiste weiss mit Petrol-Markierung | Pflege-, Planungs-, Abrechnungs- und Datenbankregeln, Abläufe, Seitenreihenfolge |
| gleich breite Ziffern (`tabular-nums`) für Zeiten, Daten, Stunden | **Sicherheitssignale:** Lage (zuoberst), Rot, Wortlaut, Knopf «Ich übernehme»; Bernstein für Hinweise und «Handlungsbedarf» |
| | alle Texte (ausser der Produktname nach FE-155) |

Nicht freigegeben und **nicht** Teil dieser Vorgabe (FE-Entscheid #2375 (5)): «Jetzt · Als Nächstes · Kann warten», Team-Unternavigation, schmale Symbolleiste. Die Ablauf-Linie (Homepage) ist nur gezeigt, nicht freigegeben.

Abweichung vom Entwurf A der Auswahl (bewusst): Im Auswahl-Entwurf war «Offen im Team» aprikosenfarben hinterlegt. In der Umsetzung trägt Aprikose **keinen** Zustand; Hinweise bleiben Bernstein, Signale Rot (heutige Farben). Grund: Sicherheitsmeldungen bleiben unverändert (#2375 (5)); `cra` bestätigt, dass Lage, Farbe und Wortlaut gleich bleiben.

## 2. Tokens (PROPOSED; Werte für `@theme` in `src/app/globals.css`)

| Token | Wert | Rolle | Kontrast (berechnet; axe auf den gerenderten Ansichten ohne Verstoss) |
|---|---|---|---|
| `--color-ink` | `#1D2B2A` | Text | 13.9 : 1 auf Sand, 14.7 : 1 auf Weiss |
| `--color-ink-2` | `#3A4846` | Fliesstext zweite Ebene | 9.0 : 1 auf Sand |
| `--color-muted` | `#55625F` | Nebentext (ersetzt `text-secondary`) | 6.0 : 1 auf Sand, 5.6 : 1 auf `#F3F0EA` |
| `--color-petrol` | `#0F5C5A` | Primärknopf, Links, Seitenleiste, Fokus | 7.4 : 1 auf Sand; Weiss darauf 7.8 : 1 |
| `--color-petrol-busy` | `#3F7D7B` | Knopf während «Wird gespeichert …» | Weiss darauf 4.7 : 1 |
| `--color-petrol-tint` | `#E3EFEE` | ausgewählte Zeile | – |
| `--color-sand` | `#FBF8F3` | Seitengrund | – |
| `--color-sand-2` | `#F3F0EA` | Zeilen, «frei», ruhige Flächen | – |
| `--color-line` | `#E6DED0` | Kartenrand, Trennlinien | – (Feldrand `#9AA4A2`, 2.56 : 1, siehe §6 offen) |
| `--color-apricot` | `#E8925B` | nur Logo und Zierde | trägt nie Text |
| `--color-apricot-light` | `#F2B48B` | Logo-Punkt auf Petrol | – |
| Zustände | heutige Tailwind-Werte | Signal rot (`rose-700/50/900`, Knopf `rose-800`), Hinweis bernstein (`amber-600/50/900`) | unverändert |

**Schrift:** Figtree 400, 600, 700, 800; Grösse Fliesstext 16 px (Website 17), Nebentext 14–15 px, Titel H1 34 px (Handy 26), H2 21 px; Zeilenhöhe 1.5. Nie unter 12 px (nur Tab-Beschriftung, fett). **Ecken:** Felder 12 px, Karten 16 px, Anmeldekarte 24 px, Knöpfe ganz rund (Pille). **Fokus:** 3 px Petrol, 2 px Abstand, überall `:focus-visible`. **Ziel­grössen:** ≥ 44 px Höhe; Hauptknöpfe 48–52 px; Kontrollkästchen 26 px mit ganzer Zeile als Beschriftung.

## 3. Bausteine

- **Shell Computer (≥ 768 px):** Seitenleiste 248 px Petrol; Logo negativ (Zeichen 30 px, Wortmarke 22 px); Einträge 44 px, aktiv weiss mit Petrol-Text und `aria-current`; «Abmelden» abgesetzt, zuletzt.
- **Shell Handy (< 768 px):** keine Seitenleiste; feste Tab-Leiste unten, weiss, bis drei Ziele + «Mehr» (wie UX2-31), Symbol 24 px + Beschriftung 12 px fett, darf zweizeilig umbrechen («Mein Arbeitstag»); aktiv: Petrol + 3-px-Strich oben (nicht nur Farbe). Inhalt hat unten Platz für die Leiste (bestehendes `--shell-bar-height`).
- **Knöpfe:** primär Petrol gefüllt; sekundär weiss mit 2-px-Petrol-Rand; Signal-Knopf bleibt Rot. Eine Hauptaktion pro Karte.
- **Karten:** weiss, 1-px-Rand `line`, 16 px Ecke, keine Schatten (nur Anmeldekarte leicht).
- **Linkreihe im Seitenkopf** (z. B. `/team`): Pillen-Links 44 px, weiss mit Rand.
- **Tabellen:** Kopf 13 px fett grau, Zahlen rechtsbündig und `tabular-nums`; auf dem Handy scrollt die Tabelle in ihrem eigenen Rahmen (`overflow-x:auto`, `tabindex="0"`, `aria-label`), nie die Seite.
- **Monatsplan (`/heim` persönlich):** 7 Spalten ab 768 px, darunter Liste mit «Di 1.12.»; Dienstart fett auf eigener Zeile; «frei» Sand-2, «abwesend» Bernstein, «zählt nicht» durchgestrichen + Wort.
- **Druck A4:** schwarz auf weiss, Figtree, 14 px Tabelle, Wochenende hellgrau, Kopf und Fuss mit Linien, einfarbiges Logo klein im Fuss, Navigation ausgeblendet (wie heute). Ein Monat passt auf eine A4-Seite (gemessen: 31 Zeilen, 1 Seite).

## 4. Was gerendert und geprüft wurde (2026-12-09, `uxa`)

- Gerendert mit Chromium (Playwright) bei **1280** und **390 × 844**, Druck als **PDF A4** (`page.pdf`), Figtree **selbst gehostet** (`@fontsource/figtree`), Netzwerk im Render blockiert.
- **axe-core 4.14.1** (WCAG 2.0/2.1/2.2 A+AA, best-practice) auf allen acht Ansichten bei beiden Breiten: **0 Verstösse** nach Korrektur (gefunden und behoben: fehlender `main`-Bereich auf Homepage und Druck, Logo-Link 35 px hoch, zwei scrollbare Tabellen ohne Tastaturfokus). Keine Kontrastverletzung gemeldet.
- Seitliches Scrollen bei 390 px: keine App-Ansicht (das Logo-Blatt ist eine feste Vorlage).
- Durchgesehen: lange Namen, grosse Zahlen (118 offen), leere Listen, Ladezustände, Fehlermeldungen, «nicht bereit» nach 8 s.
- **Nicht geprüft:** die echte App (diese Ansichten sind statische Nachbauten aus dem Code, keine laufende Anwendung), Bildschirmleser, Zoom 200 %, iOS/Android-Geräte. Diese Prüfungen gehören zur Abnahme jedes Pakets (§5).

## 5. Paketvorschlag an `po` (PROPOSED; Umfang und Reihenfolge entscheidet `po`)

| Paket | Inhalt | Abnahme (Vorschlag) | Gate |
|---|---|---|---|
| **YD-1 Grundlagen** | Tokens in `globals.css`, Figtree lokal (`next/font/local` oder `@fontsource`), `text-secondary` → `muted`, Fokusrahmen | `ui-screenshots` 390/1440 aller Rollen neu, axe 0 Verstösse, kein Text geändert (Unit-Scan), keine Anfrage an externe Schriftdienste (Netzwerk-Test) | `uxa` |
| **YD-2 Marke** | Logo in Shell, Anmeldung, Druckfuss; Favicon und App-Symbol (PNG 192/512 aus den SVG), Manifest | Favicon/Manifest im Build; Logo hat Textalternative; Druck 1 Seite | `uxa`; Veröffentlichung nach Markenprüfung |
| **YD-3 Shell und Bausteine** | Seitenleiste Petrol, Tab-Leiste, Knöpfe, Felder, Karten, Tabellen | e2e unverändert grün; UX1-20 (Weg zu Push-Einstellungen) grün; 44 px Ziele | `uxa` |
| **YD-4 Team-Ablauf** | `/field`, `/team`, `/team/tagesplan`, `/team/vorschlaege`, `/work` | Signale: Lage/Farbe/Wortlaut unverändert (Test), Bestätigung je Zeile unverändert | `uxa`, `cra` (Signale) |
| **YD-5 Übrige Werkzeuge** | `/heim` inkl. Druck, `/order`, `/operations`, `/intake`, `/analytics`, `/admin`, `/settings` | wie YD-4; Druck A4 eine Seite | `uxa`, `cra` |
| **YD-6 Website** | Homepage erst mit freigegebenen Texten (Founder, `lca`) | keine Platzhalterpreise, keine ungeprüften Versprechen | `lca`, Founder |

Hinweise: YD-1 bis YD-5 berühren dieselben Dateien wie RN-1b (Umbenennung, FE-155/FE-156); Reihenfolge und Zusammenlegung entscheidet `po`. Kein Paket ändert Logik, Migrationen oder Texte; jedes ist rückbaubar (nur Klassen und Tokens).

## 6. Offen

- **Markenprüfung** von Name und Logo vor jeder öffentlichen Verwendung (Founder, `lca`). OPEN.
- **Website-Texte** (Hauptbotschaft, Gebühr, «keine Kommission», Datenschutz): nur mit Founder-Freigabe und `lca`. OPEN.
- **Feldrand** `#9AA4A2` erreicht 2.56 : 1; WCAG 1.4.11 verlangt 3 : 1 für Bedienelemente, sofern das Feld nicht anders erkennbar ist (Beschriftung darüber, weisse Fläche auf Sand). Vorschlag: `#8A9592` (3.09 : 1). Entscheid in YD-1. OPEN.
- **Ablauf-Linie** auf der Homepage: gezeigt, Founder-Entscheid offen.
- **Wortmarke klein geschrieben** («yunelora») wie im gewählten Entwurf A; im Text heisst das Produkt «Yunelora». Falls der Founder die Wortmarke gross geschrieben will: Rückfrage. OPEN.
- Prüfungen mit Bildschirmleser, Zoom 200 % und echten Geräten (§4).
