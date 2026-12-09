# Yunelora brand assets (Design A «Miteinander»)

**Status:** gestalterisch freigegeben vom Founder (2026-12-09, live an `uxa`, weitergeleitet auf [#2375](https://github.com/Ivica1984/navora-mvp/issues/2375)). **Nicht** für öffentliche Verwendung, bevor die Namens- und Logoprüfung erfolgt ist (OPEN, Founder und `lca`). Die Auswahl bestätigt keine Markenfreiheit und keine Exklusivität.

Spezifikation: [`../YUNELORA_DESIGN_A.md`](../YUNELORA_DESIGN_A.md).

| Datei | Inhalt | Verwendung |
|---|---|---|
| `yunelora-logo.svg` | Zeichen + Wortmarke, Petrol/Aprikose | auf Sand oder Weiss |
| `yunelora-logo-negativ.svg` | Zeichen + Wortmarke, Weiss/Hell-Aprikose | auf Petrol (Seitenleiste) |
| `yunelora-logo-einfarbig.svg` | Zeichen + Wortmarke, Tinte #1D2B2A | Schwarzweiss-Druck |
| `yunelora-symbol.svg` | Zeichen allein | ab 20 px |
| `yunelora-symbol-negativ.svg` | Zeichen allein, hell | auf Petrol |
| `yunelora-symbol-einfarbig.svg` | Zeichen allein, Tinte | Druck |
| `yunelora-app-icon.svg` | App-Symbol 512 × 512, Ecke 112 | Manifest, Homescreen (PNG-Export 192/512 durch `eng`) |
| `yunelora-favicon.svg` | Favicon-Form (dickere Linien) | 16 und 32 px |
| `OFL-Figtree.txt` | Lizenztext der Schrift | mit den Schriftdateien ausliefern |

## Herkunft und Lizenzen

- **Zeichen (Y aus zwei Punkten und gemeinsamem Stamm):** eigener Entwurf von `uxa` (2026-12-09), aus einfachen Kreisen und zwei Bézier-Linien auf einem 48er-Raster. Keine fremden Grafiken, keine Stockbilder, keine KI-Bildgenerierung.
- **Wortmarke «yunelora»:** gesetzt in **Figtree ExtraBold (800)**, Laufweite −2 %, mit `opentype.js` in Pfade umgewandelt (die SVGs hängen nicht von einer geladenen Schrift ab).
- **Schrift Figtree:** © 2022 The Figtree Project Authors (Erik Kennedy, https://github.com/erikdkennedy/figtree), **SIL Open Font License 1.1** (`OFL-Figtree.txt`). Kostenlos, auch kommerziell; darf eingebettet und selbst gehostet werden; die Lizenz nennt keinen «Reserved Font Name»; der Lizenztext liegt bei und wird mit den Schriftdateien ausgeliefert. Bezug für die Umsetzung: npm-Paket `@fontsource/figtree` 5.3.1 (gleiche OFL-Dateien) oder die Dateien selbst unter `src/` mit `next/font/local`; **keine Anfrage an Google Fonts zur Laufzeit** (ADR-218).
- **Werkzeuge** (nur zur Erstellung, nicht ausgeliefert): `opentype.js` 1.x (MIT), Playwright/Chromium (Rendering), `axe-core` 4.14.1 (MPL-2.0, Prüfung).

## Regeln (Kurzfassung)

Nicht verzerren, drehen, spiegeln; keine anderen Farben, Verläufe oder Schatten; nicht auf unruhige Bilder oder Aprikose setzen; Aprikose nie für Text oder Zustände; kein Kreuz, Herz oder Pflegesymbol hinzufügen. Schutzraum: mindestens ein Punktradius (5/48 der Zeichenhöhe) rundum.
