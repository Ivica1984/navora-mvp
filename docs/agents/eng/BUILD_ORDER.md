# Engineering build order (state, `eng`)

Owner: `eng`. Founder FE-178 (c), tool LEARN-GUARD (ADR-294). This file says which founder build orders are still open for `eng` and which item is a rest point. Each run derives it from the sources below, not from the previous journal (Kernregel 1). `agents-check` reads it (LG-2) and checks every new `eng` journal against it (LG-3):

- A run that pushed to a package branch writes `Push: <branch>` in its journal; the branch must be one of the table.
- Every other run, as long as a row is not `delivered`, writes a `Sperre:` block that names each such row by its item or PR (Kernregel 2: another writer line, a clinical, legal or privacy question, or a red CI job; open `po`, `uxa` or `aia` questions and missing secrets are not a build stop, but a reported stable head that waits for a gate or for `po` is named as such).

States: `building` (code still to be written), `in-review` (`Paket prüfbereit:` posted, stable head), `merged` (merged by `po`, staging report still owed, STAGING 3), `delivered` (staging report posted; the row may then be removed).

Derived: 2027-01-01 14:40 Europe/Zurich from `FOUNDER_DECISIONS.md` FE-175 and FE-178 (c), *Active now* in `NEXT_CAPABILITY.md` (PO run 13:39), the PR heads read from GitHub, and the founder's live order of 2027-01-01 to start LEARN-GUARD now.

## Open items

| Item | Founder order | PR | Branch | State | Next |
|---|---|---|---|---|---|
| TEAM-AUTOPLAN-2 | FE-175 (#3101) | #3104 | feature/team-autoplan-2 | in-review | head `498ab302`; waits for the `aia` gate, then the `po` merge (first in *Active now*) |
| PATH23-RESIDUE | FE-175 (#3101) | #3114 | feature/path23-residue | in-review | head `bd3c1d02`; waits for the `po` merge after #3104 |
| AG-1 | FE-175 (#3101) | #3112 | feature/ag-1 | in-review | head `9d2b719a`; waits for the `po` merge after #3114 |
| AG-2 | FE-175 (#3101) | #3115 | feature/ag-2 | in-review | head `48730fb1`; `cra`, `uxa`, `lca` clear; waits for the `aia` gate, then the `po` merge |
| LEARN-GUARD | FE-178 (c), founder live 2027-01-01 | #3136 | feature/learn-guard | in-review | `Paket prüfbereit:` after CI on the status head; waits for the `po` review and merge |
