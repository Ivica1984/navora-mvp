# TEAM-2 «Abwesenheit und Vertretung auf Staging»: contract input from `eng`

**Author:** `eng` · **Written:** 2026-12-05 06:30 Europe/Zurich (scheduled run) · **For:** `po` before writing the TEAM-2 brief (order of *Active now*: #2219 → #2224 → TEAM-2) · **Read from:** `recovery/main` `161acf68` and, read only, `navora-staging` (migration level `20261021000207`). Nothing was written on staging. No feature code; this is preparation under WORKING MODE 7.

## 1. Correction of my own inventory (T1, row P8)

`TEAM_FLOW_INVENTORY.md` row P8 and §4 item 2 name **only one** blocker for cover by another team: a second Basel team on staging. That is incomplete. Read from the code and staging today:

| Fact | Label | Evidence |
|---|---|---|
| Cover is switched off per organisation until owner decision **D-3**; while off, nobody is offered a visit and `accept_cover` returns `disabled` | IMPLEMENTED | migration 0029 (`cover_settings.cover_enabled`, default false); pgTAP 029 |
| On `navora-staging` cover is off for every organisation (1 settings row, 0 enabled); job `navora-cover1-events` is active | IMPLEMENTED (staging state) | read-only query 2026-12-05 06:25 |
| Even with cover on, the covering nurse **cannot perform** the accepted visit (no visit-bounded read, `depart_visit` refuses) | IMPLEMENTED as a guard; the perform path is PLANNED with D-3 | pgTAP 028 «context access waits for D-3: she cannot run the visit in the app yet»; `briefs/COVER1.md` (accepted switched off, 2026-10-22) |
| **CGR-28** (an absence of the covering nurse ends her accepted covers) | PLANNED (with D-3), not built | comments in migrations 0048, 0050 |
| **CGR-21** (alerts of a covered visit reach the covering nurse and her team) | owning-team part IMPLEMENTED in SIG1 (0060); covering-nurse part UNKNOWN until checked in the package | migration 0060 header |
| D-3 owner part (real data) | OPEN, `owner`, after the DSFA; PO decided option B for synthetic data (2026-10-24) and «default until then: cover off» | `OPEN_DECISIONS.md` D-3 |

So TEAM-2 as I proposed it («a nurse of a second Basel team accepts») would end in a cover the founder can accept on staging but nobody can carry out. That would be a flow that looks finished and is not (FE-099 (3)).

## 2. Options for the TEAM-2 contract (decision `po`; founder where marked)

- **A. Absence and release only (P6 on staging), cover stays off.** Absence on `/field` → her planned visits in the period are released → they show as open in the own team («Offen im Team», «Übernehmen») and as uncovered for the team. Needs no D-3, no second team, no migration expected. Depends on TEAM-1 bringing planned care visits to staging (path 23). Estimate: 1–2 runs. Honest limit: no cross-team cover.
- **B. A + cover switched on for the synthetic organisation S on staging only** (simulation, synthetic data). Needs: a `po` decision that the 2026-10-24 «default off» does not forbid it for synthetic org S (my reading: it may, since option B was decided for synthetic data, but this is `po`'s reading, not mine), a second Basel team with a nurse account on staging (ADR-190, no seed), and **in the same package** the perform path for that one visit (visit-bounded read from acceptance until the report is final, audited, LEAVE1 access end) plus CGR-28. That is a security-relevant read widening: gates `cra` and `lca`, likely a founder Ja/Nein. Estimate: 4–6 runs. Without the perform path, B must not be released (it would recreate the 2026-10-22 «changes-requested» state).
- **C. A now as TEAM-2, cover (B's extra part) as its own later package TEAM-COVER** after the D-3 path is decided. My recommendation: delivers an operable flow soon, keeps the read widening in its own reviewable package.

## 3. Tests I would write first (any option)

- e2e (CI): absence recorded on `/field` by a colleague for a nurse with a planned visit tomorrow → the visit appears once in «Offen im Team» of the same team, the absent nurse no longer sees it, another member takes it in one tap (390 px). Parts exist in `field.spec.ts`; the absence → release → take chain as one path does not.
- `staging-smoke` path for the same chain on org S, inside the day window (TEAM-1-F1 class «ausserhalb Zeitfenster»), with cleanup of the synthetic absence.
- Option B/C only: COVER1 e2e (none exists today): offer without client identity → accept → perform → access ends at the final report; negative: absent covering nurse (CGR-28), care assistant and B work, other organisation.

## 4. Questions answered for the brief (Engineering excellence 2)

- **Steps that disappear:** with A, the team no longer phones round after a sick call; the released visit is visible and taken in one tap. Real relief only grows with TEAM-AUTOPLAN-3 (redistribution proposal before cover).
- **Double input:** none added; absence is two taps today.
- **Mobile:** existing `/field` absence dialog and «Offen im Team» are already tested at 390 px.
- **Operations/safety:** a released visit nobody takes must stay visible (uncovered flag, OPS1); the smoke path must assert that, not only the happy path.
- **Distinguishing idea (proposal, later):** cover offers that carry no client identity until acceptance are already built; with D-3 this is cross-team cover without a dispatcher, which temporary-agency processes do not offer.

AI label: fixed, checkable rules only; no model; synthetic data; D-35 rule A unchanged.
