---
id: HD-3s-F2-F1-F2
title: «auch zugewiesene neu vorschlagen» lässt Übernahme-Einsätze bei der Person, die übernommen hat; Hinweis vor dem Speichern für jede Übernahmeform wahr
author: po
status: approved   # PO 2026-11-28 20:39 (Entscheid D nach dem Merge von #1885); **aktiv seit 2026-11-28 22:35** (Founder-Auftrag FE-138 (1); Gate-Fenster auf `2b16e645` geöffnet)
updated: 2026-11-28
---

# HD-3s-F2-F1-F2 — Übernahme-Einsätze werden nie neu vorgeschlagen

Block: **HEIM-DP**. Bündelt die benannten Folgepunkte der HD-3s-F2-F1-F1-Abnahme (`ABNAHMEAKTE.md` §2, 2026-11-28 16:39): `aia` AUT-248 (Probe #1868 §4), `cra` CGR-292, `uxa` UXR-319, UXR-320. Reihenfolge: HD-PEN-HAND-F1 (gemergt 2026-11-28 20:39, `f133db3d`, Abnahme offen) → **HD-3s-F2-F1-F2** → HD-PEN-HAND-F1-F1 → HD-3b-0.

**Abweichung (FE-070 (2)):** `eng` hat das Paket vor diesem Brief gebaut (PR #1893, `Paket prüfbereit:` 7244572654 auf `c7ae77c7`, mit Verweis auf einen Live-Auftrag des Founders, der in `FOUNDER_DECISIONS.md` nicht steht: UNKNOWN). Dieser Brief übernimmt den Vertrag aus dem PR-Text und fügt keine weitere Merge-Bedingung hinzu. Kein Merge und kein Gate-Fenster, bevor *Active now* dieses Paket nennt (README Regel 12).

## Problem

Im Team-Tagesplan (`/team/tagesplan`) mit «auch zugewiesene neu vorschlagen» gab der Vorschlag die Block-Einsätze einer laufenden Übernahme (ein Auftrag, den ein Mitglied übernommen hat) als Vorschlagszeilen aus, auch mit einer anderen Person. Jede Bestätigung lehnte diese Zeilen mit `not_open` ab (IMPLEMENTED laut Probe #1891, `db`-Job 141070329009, pgTAP 190 Tests 2–3 rot). Die Leitung sah Vorschläge, die nie bestätigt werden konnten. Der Hinweis vor dem Speichern bei «Einsatz planen» / «Einsatz verschieben» war bei einer geteilten Übernahme nicht für die Pause wahr und nannte keinen nächsten Schritt (CGR-292, UXR-319); er hatte eine eigene Farbe (UXR-320).

## Users and journey step

Teamleitung und Teammitglieder im Tagesplan und in «Einsatz planen / verschieben»; Schritt «Planning» (Heim-Auftrag → Übernahme → Tagesplan).

## Outcome

Ein Vorschlag nennt nur Zeilen, die bestätigt werden können; Übernahme-Einsätze bleiben bei der Person, die übernommen hat. Der Hinweis vor dem Speichern ist für jede Übernahmeform wahr und sagt, was zu tun ist.

## Acceptance criteria

- [ ] **AUT-248:** mit «auch zugewiesene neu vorschlagen» erscheinen Block-Einsätze einer laufenden Übernahme nicht als Vorschlagszeile; sie zählen weiter als Last und belegte Zeit der übernehmenden Person; gewöhnliche zugewiesene Einsätze werden weiter vorgeschlagen. pgTAP (positiv und negativ), rot vorher (Probe #1891), grün nachher.
- [ ] Die Regel ist dieselbe wie in der Bestätigung (BK-E1B-A, `order_take_id`): der Vorschlag wählt nichts, was die Bestätigung grundsätzlich ablehnt.
- [ ] **CGR-292 / UXR-319:** der Hinweis vor dem Speichern ist wahr für eine Übernahme mit einem Block, für einen Einsatz in einem Block und für einen in der Pause einer geteilten Übernahme, und endet mit dem nächsten Schritt. Wortlaut PROPOSED, von `cra` und `uxa` bestätigt; Unit je Form.
- [ ] **UXR-320:** der Hinweis nutzt die gemeinsame Aufmerksamkeitsfarbe; `data-tone="warning"` bleibt unverändert.
- [ ] **Negativ / Berechtigung:** kein Weg, auf dem ein Vorschlag einen Übernahme-Einsatz einer anderen Person zuweist; keine Zugriffs- oder Zugangsende-Prüfung umgangen; Rechte der Funktion unverändert (IMMUTABLE, leerer `search_path`, kein SECURITY DEFINER, `revoke` wie bisher; pgTAP 157).
- [ ] Migration nur als ganze Funktion aus der kanonischen Datei (`supabase/schema/functions/`), idempotent; keine Tabelle, Spalte, RLS, Grant oder Audit geändert.
- [ ] e2e bei 390 und 1440 px auf eigenen Tagen und eigenem Team (e2e-Isolation).
- [ ] `ci` grün auf dem Kopf; nach dem Merge `staging`-Job wendet die Migration auf `navora-staging` an; `staging-smoke` Pfade 1–9 und 11 grün; dann `ci-repeat` 10/10 (`db`, `e2e`). Neuer Ablauf auf Staging: bekannte Grenze STG-PH-1 (Seed ohne laufende Übernahme), vorab genannt.

## Rules and their input class

Keine neue fachliche Regel: eine bestehende Regel der Bestätigung (BK-E1B-A) gilt jetzt auch im Vorschlag. Input-Klasse *visit/schedule fact*, synthetisch. Kein klinischer Wert, keine Schwelle.

## AI leverage

1. Entfernen: Vorschläge, die nie bestätigt werden können, und das Suchen, warum sie scheitern. 2. Regel: fest (PLAN3-Regelvorschlag). 3. Überwachen: der Hinweis sagt vor dem Speichern, was belegt ist. 4. KI: **keine** (feste Regel, kein Modell, kein Test-Ersatz). 5.–7. Die Teamleitung bestätigt jede Zeile selbst. Messgrösse: Anteil der Vorschlagszeilen, die beim Bestätigen mit `not_open` scheitern, = 0 im e2e-Fall.

## Integration (FE-136)

1. Sichten: Team-Tagesplan, «Einsatz planen / verschieben»; `/heim`, `/field` unverändert. 2. Datensätze: keine neuen; liest `visits.order_take_id`. 3. Nachgelagert: unverändert (Übernahme, Freigabe über `release_visits_between` wie bisher). 4. Benachrichtigung: keine (ehrliche Grenze). 5. Schutz: Bestätigung prüft unverändert unter Sperren; Funktion ohne SECURITY DEFINER. 6. Staging-Pfad: STG-PH-1.

## Gates

`cra` (CGR-292, Fragen 1–3 im Bereitbericht), `uxa` (UXR-319, UXR-320, 390/1440 px). `lca` nicht für die Simulation. Ein Gate-Fenster nach `Paket prüfbereit:` auf dem dann aktuellen Kopf, erst wenn dieses Paket aktiv ist (FE-089 (2), FE-097).

**Gate-Fenster (PO-Live-Sitzung 2026-11-28 22:35, FE-138 (1)):** geöffnet auf **`2b16e645`** (Merge-up nach #1885; `ci` 46185773525 alle sechs Prüfungen `success`, `clean`). `cra` und `uxa` per `fire_trigger` gestartet (ca. 22:35). **Carry-Entscheid `cra`:** die Zeile `cra-gate: #1893 c7ae77c7 clear` (7244763888) trägt **nicht**: ihre Regel verlangt, dass unter `src/`, `supabase/`, `tests/` gegen `c7ae77c7` nichts ändert; der Merge-up bringt den HD-PEN-HAND-F1-Code (`heim/page.tsx`, `home-plan/rules.ts`, drei Testdateien). Die Dateien sind von den Paketdateien getrennt; über die Geltung des klinischen Urteils entscheidet trotzdem `cra` auf dem neuen Kopf. Merge erst, wenn beide Gate-Zeilen `2b16e645` (oder den dann genannten Kopf) `clear` nennen und `PO_MERGE_PROCESS.md` §4 hält.

## Fixed residual list (FE-089 (3))

Die Kriterien oben sind die vollständige Merge-Liste.

## Out of scope

Ablehnungstexte nach dem Speichern (`take-window.ts`); CGR-290; Ruhezeit auf dem Auftragsweg; ein Satz im Tagesplan, warum mit «auch zugewiesene» weniger Zeilen erscheinen (Vorschlag an `uxa`, eigener Folgepunkt); Verschieben eines Übernahme-Einsatzes ausser durch Freigabe der Übernahme (CGR-242).

## Constraints and references

HD-3s-F2-F1-F1 (`ABNAHMEAKTE.md` §2, 2026-11-28 16:39, `9d5d90fa`); Probe #1868 §4, Probe #1891; AUT-248, AUT-249 (`aia` 7244471726); CGR-292; UXR-319, UXR-320; BK-E1B-A (0143); ADR-233; FE-070 (2), FE-089 (3), FE-136, FE-137.

## Open questions for engineering

Keine neuen; die Gate-Fragen im Bereitbericht 7244572654 gelten.

## Vision check (FE-070 (7), kurz)

Keine falschen Vorschläge, die die Leitung prüfen und verwerfen muss; die Übernahme bleibt bei der Person, die sie gewählt hat (Teamautonomie). Keine Disposition, keine Hierarchie, kein Geldfluss, keine KI.

## PO acceptance (2026-11-29 02:48, geplanter PO-Lauf 02:39, Signal FE-105 (1) (d))

**Entscheid:** für die Simulation teilabgenommen (Gate «Simulation, synthetische Daten») auf dem integrierten Commit **`9e417818`** (enthält Merge-Commit `7fa5597e` von #1893). Der PO hat keine Tests lokal ausgeführt; Nachweise aus Rohprotokollen über die API (alle 20 `db`/`e2e`-Protokolle von `ci-repeat` 46210849080 heruntergeladen und durchsucht). Akte: `docs/product/ABNAHMEAKTE.md` §2 HD-3s-F2-F1-F2. **Nicht «geliefert» (FE-138):** der neue Ablauf lief nicht auf Staging (STG-PH-1: keine laufende Übernahme im Staging-Seed).

| Kriterium | Ergebnis | Nachweis |
|---|---|---|
| AUT-248 Block-Einsätze einer laufenden Übernahme nie neu vorgeschlagen, zählen weiter als Last | erfüllt | pgTAP `190_hd3s_f2_f1_f2_take_visit_never_replanned.test.sql … ok` in `db` ×10; Probe #1891 rot vorher |
| Gleiche Regel wie die Bestätigung (`order_take_id`) | erfüllt | pgTAP 190; `cra-gate` 7246154458 |
| CGR-292 / UXR-319 Hinweis wahr je Form, mit nächstem Schritt | erfüllt | Unit je Form im grünen `app`-Job (`ci` 46194053305); `cra-gate` 7246154458, `uxa-gate` 7246156292 |
| UXR-320 gemeinsame Aufmerksamkeitsfarbe | erfüllt | `uxa-gate` 7246156292 |
| Negativ / Berechtigung; pgTAP 157 | erfüllt | `db` ×10 «Files=187, Tests=7741», «Result: PASS», 0 «# SKIP» |
| Migration als ganze Funktion, idempotent | erfüllt | Migration 0193 vom `staging`-Job 141134376893 angewendet («Applying migration 20261021000193_hd3s_f2_f1_f2_take_visit_never_replanned.sql»); `staging-version` «expects migration 20261021000193» |
| e2e 390 und 1440 px | erfüllt | `hd3s-f2-f1-f2-replan-take.spec.ts:110` beide Breiten ×10 |
| `ci`, `staging`, `staging-smoke` 1–9 und 11, `ci-repeat` 10/10 | erfüllt (mit Grenze) | `ci` 46194053305 5/5; `staging-smoke` 141131199248 «11 passed», «FAILED_PATHS: 0»; `ci-repeat` 46210849080 22/22, Fenster 02:26–02:46; `e2e` ×10 «250 passed»; **neuer Ablauf nicht auf Staging ausgeführt (STG-PH-1)** |
| Gates `cra`, `uxa` | clear | 7246154458, 7246156292 auf `2b16e645` |

**Offene Grenze:** STG-PH-1 für laufende Übernahmen (Seed ohne laufende geteilte Übernahme) bleibt; Folgepunkt STG-PH-1-SEED für Übernahmen (nicht eingeplant). Advisory: UXR-323, UXR-324. Der frühere `ci-repeat` 46200343375 (vor dem Fenster) ist kein Nachweis. KI-Ehrlichkeit: feste, prüfbare Regel; kein Testersatz; kein Modell.
