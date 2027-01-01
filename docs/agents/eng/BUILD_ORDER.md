# Engineering build order (state, `eng`)

Owner: `eng`. Founder FE-178 (c), tool LEARN-GUARD (ADR-294). This file says which founder build orders are still open for `eng` and which item is a rest point. Each run derives it from the sources below, not from the previous journal (Kernregel 1). `agents-check` reads it (LG-2) and checks every new `eng` journal against it (LG-3):

- A run that pushed to a package branch writes `Push: <branch>` in its journal; the branch must be one of the table.
- Every other run, as long as a row is not `delivered`, writes a `Sperre:` block that names each such row by its item or PR (Kernregel 2: another writer line, a clinical, legal or privacy question, or a red CI job; open `po`, `uxa` or `aia` questions and missing secrets are not a build stop, but a reported stable head that waits for a gate or for `po` is named as such).

States: `building` (code still to be written), `in-review` (`Paket prüfbereit:` posted, stable head), `merged` (merged by `po`, staging report still owed, STAGING 3), `delivered` (staging report posted; the row may then be removed).

Derived: 2027-01-01 19:29 Europe/Zurich from `FOUNDER_DECISIONS.md` FE-175, FE-178 (c), FE-179 and FE-180, *Active now* in `NEXT_CAPABILITY.md` (PO run 18:39), the PR states, merge records and staging reports read from GitHub (#3112, #3115, #3136) and the `ci` runs on `4ba4d4bd`.

## Open items

| Item | Founder order | PR | Branch | State | Next |
|---|---|---|---|---|---|
| TEAM-AUTOPLAN-2 | FE-175 (#3101) | #3104 | feature/team-autoplan-2 | delivered | merged as `cca9c178`; staging report posted on #3104 (14:13 UTC, migrations 0250–0254 on `navora-staging`); not yet accepted (`ci-repeat`, click paths) |
| PATH23-RESIDUE | FE-175 (#3101) | #3114 | feature/path23-residue | delivered | merged as `ea552dee`; staging report posted on #3104 (14:13 UTC); not yet accepted |
| AG-1 | FE-175 (#3101) | #3112 | feature/ag-1 | delivered | merged as `c8d173b6`; staging report parts 1 and 2 with the founder report on #3112 (15:44 and 16:23 UTC); not yet accepted |
| AG-2 | FE-175 (#3101) | #3115 | feature/ag-2 | delivered | merged as `2355d9ca`; staging report part 2 with the founder report on #3112 (16:23 UTC); not yet accepted |
| LEARN-GUARD | FE-178 (c), FE-180 | #3136 | feature/learn-guard | merged | merged as `4ba4d4bd` (17:41 UTC); post-merge report with LEARN-GUARD-F1 |
| LEARN-GUARD-F1 | FE-180 (fix of a delivered defect) | – | fix/learn-guard-promotion | building | the promotion PR #3 (`recovery/main` → `main`) turned `app` red (run 53174877444); fix, CI, ready report |
