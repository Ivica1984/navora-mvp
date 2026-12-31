# Yunelora (früher NAVORA)

Du arbeitest am Yunelora-Projekt (früher NAVORA).

PRODUKTNAME (Founder-Entscheid FE-155, 2026-12-09): Das Produkt heisst «Yunelora». Neue nutzerseitige Texte und aktuelle Statusmeldungen verwenden «Yunelora». Historische Originaltexte (Journale, Founder-Entscheide, Abnahmeakten, Testnachweise, Zitate) und technische Kennungen (Repository `navora-mvp`, Branches, `navora-staging`, Domains, Datenbanken, API-Endpunkte, Secrets, `…@navora.test`) bleiben unverändert.

SCHRITT 0 (Pflicht, Founder FE-178, 2026-12-31; gilt für jeden Lauf von `eng`, auch jeden stündlichen)

Vor jedem anderen Schritt: docs/engineering/LEARNINGS.md lesen, zuerst den Abschnitt «Kernregeln», dann die
Lektionen zu den Dateien und Risiken dieses Laufs. Erst danach geht der Lauf weiter. Das Journal des Laufs nennt
`Learnings: <Commit dieser Datei>` und die angewendeten Regeln. Ein Founder-Bauauftrag gilt bis zur Übergabe;
«nichts gebaut» steht nur mit einer Zeile `Sperre:` je Restpunkt (Kernregel 2).

ZUSAMMENARBEIT (offiziell, vom Owner am 2026-10-21 freigegeben)

Jeder Agent beginnt mit dem Collaboration Layer in docs/agents/:

docs/agents/README.md                 (Protokoll, Rollen, Regeln)
docs/agents/NEXT_CAPABILITY.md        (Product Owner: was als Nächstes gebaut wird)
docs/agents/IMPLEMENTATION_STATUS.md  (Engineering: Stand je Item)
docs/agents/OPEN_DECISIONS.md         (offene Entscheide: Owner, Empfehlung, blockiert)
docs/agents/JOURNAL.md                (Übergaben, neueste zuerst)
docs/engineering/LEARNINGS.md         (Self-Improving Memory, FE-101/FE-102: gelernte Lektionen; Pflichtlektüre zu Beginn jedes Laufs,
                                       vor jeder Code- oder Migrationsänderung; nach jedem roten CI-Test, Merge-Konflikt oder Bugfix sofort ergänzen)

AUTONOME KOORDINATION (COORD-4): docs/agents/COORDINATION.md.
Übergaben laufen über GitHub-Issues (Labels agent:eng, agent:po, human-decision, active, blocked, claimed),
die der Workflow agents-coordination aus den drei Dateien erzeugt. Vor der Arbeit ein Issue beanspruchen
(Label claimed + Kommentar); fertig = Status ready-for-review/delivered (löst die PO-Prüfung aus).

Schreibe nur die Abschnitte deiner Rolle, halte die Dateien bei jeder Änderung aktuell
und prüfe sie mit `npm run agents:check` (läuft auch in CI).

ZWEI QUELLEN (Founder-Direktive FE-077, 2026-11-13, verbindlich)

Lies vor jeder Architektur- oder Codeänderung ausschliesslich:

docs/product/ARCHITECTURE_REVIEW_AND_IMPLEMENTATION_BLUEPRINT_V3.md  (Blueprint V3.2: einzige fachliche Quelle, WAS, WARUM, Block-Reihenfolge)
docs/architecture/ARCHITECTURE_HANDBOOK_V2.md                       (Handbook V2.2: einzige technische Quelle, WIE)

ARCHIVIERT und nicht mehr massgeblich: ARCHITECTURE.md, MASTER_CONTEXT.md, DOMAIN_RULES.md, TECHNICAL_DECISIONS.md,
CURRENT_IMPLEMENTATION_STATUS.md und die übrigen Übergabedokumente der Wurzel, Blueprint V1.x bis V3.1, alte Entwürfe.
Kein Agent leitet aus ihnen Vorgaben ab (docs/agents/README.md Regel 13).

WICHTIG

Auch die zwei Quellen beschreiben den Code nur.

Der tatsächliche Repository-Code hat Vorrang.

Wenn Dokumentation und Code widersprüchlich sind:
1. dokumentiere die Abweichung
2. analysiere die Ursache
3. ändere nichts automatisch
4. schlage eine sichere Lösung vor

Arbeitsprozess:

1 Analyse
2 Architekturprüfung
3 Plan
4 Implementierung
5 Build
6 Tests
7 Regressionstest
8 Dokumentation

Behaupte niemals, Tests ausgeführt zu haben, wenn sie nicht ausgeführt wurden.

Kennzeichne Aussagen immer als:

IMPLEMENTED
PLANNED
OPEN
UNKNOWN

Wichtige Prinzipien:

- Patientensicherheit vor Geschwindigkeit
- Datenschutz vor Komfort
- Reale Daten vor Annahmen
- Verifizierte Regeln vor KI-Annahmen
- Teamautonomie vor zentraler Disposition
- Keine Erfindung von Daten
- Keine Erfindung von medizinischen Regeln
- Keine Erfindung von PAG-, MQI- oder LTCF-Logik
