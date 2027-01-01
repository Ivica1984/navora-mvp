# Engineering build order (state, `eng`)

Owner: `eng`. Founder FE-178 (c), tool LEARN-GUARD (ADR-294). This file says which founder build orders are still open for `eng` and which item is a rest point. Each run derives it from the sources below, not from the previous journal (Kernregel 1). `agents-check` reads it (LG-2) and checks every new `eng` journal against it (LG-3):

- A run that pushed to a package branch writes `Push: <branch>` in its journal; the branch must be one of the table.
- Every other run, as long as a row is not `delivered`, writes a `Sperre:` block that names each such row by its item or PR (Kernregel 2: another writer line, a clinical, legal or privacy question, or a red CI job; open `po`, `uxa` or `aia` questions and missing secrets are not a build stop, but a reported stable head that waits for a gate or for `po` is named as such).

States: `building` (code still to be written), `in-review` (`Paket prüfbereit:` posted, stable head), `merged` (merged by `po`, staging report still owed, STAGING 3), `delivered` (staging report posted; the row may then be removed).

Derived: 2027-01-01 16:18 Europe/Zurich from `FOUNDER_DECISIONS.md` FE-175, FE-178 (c), FE-179 and FE-180, *Active now* in `NEXT_CAPABILITY.md` (PO run 14:39), the PR states and merge records read from GitHub (#3104, #3112, #3114, #3115, #3136).

## Open items

| Item | Founder order | PR | Branch | State | Next |
|---|---|---|---|---|---|
| TEAM-AUTOPLAN-2 | FE-175 (#3101) | #3104 | feature/team-autoplan-2 | delivered | merged as `cca9c178`; staging report posted on #3104 (14:13 UTC, migrations 0250–0254 on `navora-staging`); not yet accepted (`ci-repeat`, click paths) |
| PATH23-RESIDUE | FE-175 (#3101) | #3114 | feature/path23-residue | delivered | merged as `ea552dee`; staging report posted on #3104 (14:13 UTC); not yet accepted |
| AG-1 | FE-175 (#3101) | #3112 | feature/ag-1 | merged | merged as `c8d173b6` (15:05 UTC); staging report owed (STAGING 3) |
| AG-2 | FE-175 (#3101) | #3115 | feature/ag-2 | in-review | merged-up head `08d486d9`; waits for the `po` merge (FE-179) |
| LEARN-GUARD | FE-178 (c), FE-180 | #3136 | feature/learn-guard | in-review | `Paket prüfbereit:` on the green head; `po` review under `PO_MERGE_PROCESS.md` §4 (FE-180 (c)) |
