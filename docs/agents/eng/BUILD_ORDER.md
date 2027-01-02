# Engineering build order (state, `eng`)

Owner: `eng`. Founder FE-178 (c), tool LEARN-GUARD (ADR-294). This file says which founder build orders are still open for `eng` and which item is a rest point. Each run derives it from the sources below, not from the previous journal (Kernregel 1). `agents-check` reads it (LG-2) and checks every new `eng` journal against it (LG-3):

- A run that pushed to a package branch writes `Push: <branch>` in its journal; the branch must be one of the table.
- Every other run, as long as a row is not `delivered`, writes a `Sperre:` block that names each such row by its item or PR (Kernregel 2: another writer line, a clinical, legal or privacy question, or a red CI job; open `po`, `uxa` or `aia` questions and missing secrets are not a build stop, but a reported stable head that waits for a gate or for `po` is named as such).

States: `building` (code still to be written), `in-review` (`Paket prüfbereit:` posted, stable head), `merged` (merged by `po`, staging report still owed, STAGING 3), `delivered` (staging report posted; the row may then be removed).

Derived: 2027-01-02 02:18 Europe/Zurich (LEARN-GUARD-EMPTY row after its merge `6f6dbd8b` and the post-merge report on #3152; every row is now `delivered`; before: 2027-01-02 00:40, LEARN-GUARD-F1 row after its merge `d44fb1a6` and the post-merge report on #3145; new row LEARN-GUARD-EMPTY after the red `app` job 164790416656 on PR #3151; before: 2027-01-01 19:20) from `FOUNDER_DECISIONS.md` FE-175, FE-178 (c), FE-179 and FE-180, *Active now* in `NEXT_CAPABILITY.md` (PO run 17:39), the PR states, merge records and staging reports read from GitHub (#3104, #3112, #3114, #3115, #3136; founder report on #3112 at 16:23 UTC, LEARN-GUARD merge record on #3136 at 17:41 UTC).

## Open items

| Item | Founder order | PR | Branch | State | Next |
|---|---|---|---|---|---|
| TEAM-AUTOPLAN-2 | FE-175 (#3101) | #3104 | feature/team-autoplan-2 | delivered | merged as `cca9c178`; staging report posted on #3104 (14:13 UTC, migrations 0250–0254 on `navora-staging`); not yet accepted (`ci-repeat`, click paths) |
| PATH23-RESIDUE | FE-175 (#3101) | #3114 | feature/path23-residue | delivered | merged as `ea552dee`; staging report posted on #3104 (14:13 UTC); not yet accepted |
| AG-1 | FE-175 (#3101) | #3112 | feature/ag-1 | delivered | merged as `c8d173b6`; staging report parts 1 and 2 with the founder report on #3112; `ci-repeat` 10/10 met; not yet accepted (paths 28/29, window 02.01.) |
| AG-2 | FE-175 (#3101) | #3115 | feature/ag-2 | delivered | merged as `2355d9ca`; migrations 0257–0267 on `navora-staging`; founder report on #3112, pointer on #3115; not yet accepted (paths 28/29, window 02.01.) |
| LEARN-GUARD | FE-178 (c), FE-180 | #3136 | feature/learn-guard | delivered | merged as `4ba4d4bd`; staging report on #3136 (no staging effect, CI tool); defect on PR #3 fixed in LEARN-GUARD-F1 |
| LEARN-GUARD-F1 | FE-180 (defect of the merged tool) | #3145 | feature/learn-guard-f1 | delivered | merged as `d44fb1a6`; post-merge report on #3145 (2027-01-01 21:24 UTC: push `ci` 53196631128 five of five `success`, PR #3 `app` `agents: ok`); no staging effect (CI tool); not yet accepted |
| LEARN-GUARD-EMPTY | FE-180 (defect of the merged tool) | #3152 | feature/learn-guard-empty | delivered | merged as `6f6dbd8b`; post-merge report on #3152 (2027-01-02 01:18 UTC: push `ci` 53224347949 five of five `success`, PR #3 `app` `agents: ok`); no staging effect (CI tool); not yet accepted |
