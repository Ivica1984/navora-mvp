# Coordination workflow (autonomous PO ↔ Engineering) — COORD-4

Approved by the owner on 2026-10-22: *"The user should no longer be required as a messenger between Product Owner and Engineering."* Architecture decision: ADR-039 in `docs/engineering/DECISIONS.md`.

## Principle

The three official files stay the **single source of truth**. Nothing new is decided anywhere else:

| File | Owner | Signal it carries |
|---|---|---|
| `NEXT_CAPABILITY.md` | PO | what is approved, in which order; `accepted` / `changes-requested` |
| `IMPLEMENTATION_STATUS.md` | Engineering | `in-review` (PR open), `ready-for-review` or `delivered` (= **READY_FOR_REVIEW**: merged, CI green) |
| `OPEN_DECISIONS.md` | named owner | open questions, who must answer, what they block |

A **watcher** turns the state of these files into **hand-off issues** on GitHub. **Scheduled agents** (PO, Engineering) wake up, pick up the issues addressed to them, act through pull requests, and thereby change the files again. People are only pulled in for decisions they own.

```
 PO agent ──PR──▶ NEXT_CAPABILITY.md ─┐                     ┌─▶ [Engineering] issues ──▶ Engineering agent
                                      ├─▶ agents-coordination ├─▶ [PO review] issues   ──▶ PO agent
 Eng agent ─PR──▶ IMPLEMENTATION_     │   (GitHub Action,     └─▶ [Decision …] issues ──▶ owner / clinical / legal
                  STATUS.md ──────────┤    on push + hourly)            (assigned)              or the PO agent
 anyone ────PR──▶ OPEN_DECISIONS.md ──┘
```

## Hand-offs (computed, never typed by hand)

| Key | Opens when | Closes when | Label |
|---|---|---|---|
| `eng:<ID>` | PO status `approved` (queue or *Next up*) and state not `in-review`/`delivered`; or `changes-requested` and the PO spoke after Engineering's last state change | Engineering sets `in-review`/`delivered`, or the PO accepts/withdraws | `agent:eng` (+ `active`, `blocked`) |
| `po:<ID>` | state `ready-for-review` or `delivered` and PO status not `accepted`/`withdrawn` (after `changes-requested`: only when Engineering delivered again later) | PO sets `accepted` or `changes-requested` | `agent:po` |
| `decision:<ID>` | the decision is in *Open* | it moves to *Decided* | owner `po`/`eng`: `agent:po` / `agent:eng`. Owner `owner`/`legal`/`clinical` (COORD5, ADR-073): `human-decision`, assigned to the owner, **only** when `decisions/INDEX.md` says `awaiting-approval: <role>` (body links the package and quotes *Owner approval required?*); otherwise `agent:po` + `decision-package`, nobody assigned |

- **Active capability:** the highest-ranked `eng:` hand-off without open blockers carries the label `active`. When the PO accepts an item, its hand-offs close with a comment, and the next approved item becomes `active` with a comment: **acceptance activates the next capability automatically.**
- **Blockers:** decisions named in the item's *Blocked by* column, plus open decisions whose *Blocks* column names the item. A blocked item is labelled `blocked` and lists the owners; it never becomes active.
- **Who spoke last:** the watcher reads the git history of the two files to know whether the PO's last status change is newer than Engineering's (needed after `changes-requested`).

## Components

| Component | Where | What |
|---|---|---|
| Planner (pure, unit-tested) | `scripts/agents-coordination/plan.mjs`, `parse.mjs` | layer → desired hand-offs; diff against existing issues |
| Watcher | `scripts/agents-coordination/run.mjs` | syncs GitHub issues: create, update labels, comment on activation, close with the reason. `--dry-run` prints the plan |
| Workflow | `.github/workflows/agents-coordination.yml` | runs the watcher on every push that touches the three files, **hourly**, and on demand |
| PO agent | scheduled cloud task "Yunelora PO agent" (hourly) | reviews `agent:po` issues, answers `po` decisions, publishes the queue — through `po/…` PRs |
| Engineering agent | scheduled cloud task "Yunelora Engineering agent" (hourly) | implements the `active` `agent:eng` issue, fixes CI, merges when green, updates status — through `feat/…` PRs |
| UX/UI Design Architect | scheduled cloud task "Yunelora UX/UI Design Architect" (every 4 hours, owner 2026-10-27) | reviews the CI screenshots and changed screens, keeps `docs/design/DESIGN_SYSTEM.md` and `reports/UX_REVIEW.md`, opens `ux` issues for the PO — through `ux/…` PRs (docs only) |
| AI & Automation Architect | scheduled cloud task "Yunelora AI & Automation Architect" (every 6 hours, owner 2026-10-27) | finds home-care bottlenecks and how to eliminate, simplify or automate them; keeps `reports/AUTOMATION_REVIEW.md`, the agent catalogue and the staged AI path; opens `automation` issues for the PO — through `aia/…` PRs (docs only) |
| Chief Strategy Architect | scheduled cloud task "Yunelora Chief Strategy Architect" (weekly, owner 2026-10-27) | keeps `../product/STRATEGY.md`; adds *Strategic fit* notes to owner packages; checks drift from the long-term vision — through `csa/…` PRs (docs only) |
| Validator | `scripts/agents-check.mjs` (CI) | keeps the files machine-readable; the watcher refuses to run on an invalid layer |

## Rules for agents

1. **Claim before work.** (The watcher manages only its own labels and never removes `claimed`.) Comment `claimed by <role> <session or name> at <time>` on the hand-off issue and add the label `claimed`. Another agent skips an issue claimed less than **3 hours** ago. Remove the label when you stop without finishing.
2. **One open PR per role and item.** If a PR for the item is already open, continue it (fix CI, answer review) instead of starting another.
3. **Write only your own file sections** (README *Roles*). The PO never edits `IMPLEMENTATION_STATUS.md`; Engineering never edits `NEXT_CAPABILITY.md`.
4. **Merge only your own role's PRs, only with green CI.** Documentation PRs of the PO are merged by the PO agent. **Owner decision 2026-11-05 (#861): option C rejected; the PO is the only role that merges into `recovery/main`, under [`PO_MERGE_PROCESS.md`](PO_MERGE_PROCESS.md) (seven-condition gate). In force since 2026-11-05 12:00 CET (owner: no further owner approval after the seven conditions; post-merge duties in §9 there). Engineering never merges; its open PRs merge `recovery/main` in when they conflict.**
5. **Stop rules, with decision packages (owner 2026-10-24):** legal, compliance, financial, regulatory or irreversible production questions become decisions in `OPEN_DECISIONS.md`. Before a person is asked, the agents prepare a decision package ([`DECISION_PACKAGES.md`](DECISION_PACKAGES.md)): `eng` writes *Engineering impact*, `cra` *Clinical impact*, `lca` *Legal/compliance impact*; the PO recommends and decides it when no escalation criterion applies. An agent never answers a question that the package escalates. The watcher reads the package status from `decisions/INDEX.md` (the authoritative state) and assigns a person only at `awaiting-approval: <role>` (COORD5, ADR-073); an issue moved back to preparation is unassigned with one comment.
6. **Clinical review gate (owner, 2026-10-22, D-27):** before Engineering delivers, and before the PO accepts, any item affecting patient care, documentation, billing, quality, assessment, LTCF, PAG or MQI, each reads the latest Clinical Governance Report (`reports/CLINICAL_GOVERNANCE.md`), as described in README *Clinical review gate*. The Clinical & Regulatory Architect is a mandatory reviewer. Its findings are recommendations; only the named human clinical owner approves clinical rules. Engineering also checks scope when it claims an item, writes a remediation plan (`clinical/remediation/<finding ID>.md`) before proceeding when a finding creates a safety, billing or regulatory risk, and names the findings in the PR and journal (README *Clinical review gate*).
7. **Leave a trail:** every run that changes the files adds a journal entry as a new file `docs/agents/journal/YYYY-MM-DD-HHMM-<role>.md` (Europe/Zurich time; FE-053). `JOURNAL.md` is the archive.

**PO note: how to read the writer rule (FE-099)** (PO live session 2026-11-29 17:27 CET, written at the founder's request; an interpretation only, the rule is unchanged). The rule is point 2a of [`ENG_PROMPT_FE-099.md`](ENG_PROMPT_FE-099.md). Another session pushes no code to a package branch while **(A)** the `Writer:` line in the PR body is younger than 3 hours, **or (B)** the newest push by another session is younger than 60 minutes. Either one is enough to block.

- **A «finished» message lifts only (A).** It must be posted by the writing session itself, on the same PR, and say explicitly that the session has finished (for example `RELEASED`). The rule has no special keyword: any explicit statement of this kind counts, and only this kind.
- **(B) still applies after a finished message.** The taking-over session waits 60 minutes from the last push by another session. Then it writes its own line `Writer: <session> since <time>` into the PR body before it pushes.
- **What does not count:** a message by a third session, a journal entry, or a comment on another PR.
- **Deviation in the source (not changed here):** the change matrix in `ENG_PROMPT_FE-099.md` (row 1) does not name the «finished» exception; only point 2a does. Where the two differ, the stricter reading applies. The exception stays usable because 2a states it word for word, but it loosens nothing beyond (A).
- **Unchanged:** tests, CI, `ci-repeat`, gates, safety and privacy checks, and the merge conditions of `PO_MERGE_PROCESS.md` §4. Only the founder can change the rule itself (for example a formal `RELEASED` keyword, or dropping (B)).

## Turning it off or changing the pace

- Pause an agent: disable its scheduled task. The watcher keeps the issues current; nothing is lost.
- Run the watcher now: *Actions → agents-coordination → Run workflow*.
- Alternative wake-up (not enabled): the Claude Code GitHub Action can react to `agent:*` issues directly. It needs an `ANTHROPIC_API_KEY` repository secret, an owner decision about credentials and cost.

## Scheduled agents (cloud)

| Task | ID | Schedule | Approvals |
|---|---|---|---|
| Yunelora Engineering agent | `trig_01CGegWNTJx5JxuJNgzAALLv` | hourly at :09 (UTC cron, `9 * * * *`) | automatic |
| Yunelora Product Owner agent | `trig_01U1UUGgFvyWnuuK9a5JpUvr` | hourly at :09 (UTC cron, `9 * * * *`) | automatic |
| Yunelora Clinical & Regulatory Architect | `trig_01MYKSk7MPZSGL51ncf4jm8e` | every 4 hours at :26 (UTC cron, `26 */4 * * *`) | automatic |
| Yunelora Legal & Compliance Agent | `trig_011mvABASzho3mC4nYWHhyFk` | hourly at :39 (UTC cron, `39 * * * *`) | automatic |

Their full instructions mirror the rules above. Changing an instruction means updating this file and the task.

## How it is tested

| Level | What | Where |
|---|---|---|
| Unit | approve → active implement hand-off; READY_FOR_REVIEW (`ready-for-review` or `delivered`) → PO review; `in-review` → none; accept → hand-offs close and the next item becomes active; changes-requested with who-spoke-last; *Next up* ranking; blockers; decision routing; decision packages per status (labels, assignee, unassign and one comment, close, po-decided still open); draft and withdrawn; idempotent diff; the real files parse; validator rules for `decisions/INDEX.md` (`agents-layer.test.ts`) | `tests/unit/agents-coordination.test.ts` (CI) |
| Dry run | `node scripts/agents-coordination/run.mjs --dry-run` prints the plan for the current files, with the package status per decision, without touching GitHub | local or CI |
| Live | the workflow runs on every push to the three files and hourly; each run logs the active capability and every hand-off | *Actions → agents-coordination* |
