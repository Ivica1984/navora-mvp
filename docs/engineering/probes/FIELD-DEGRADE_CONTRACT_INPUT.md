# FIELD-DEGRADE: contract input for `po`

`eng`, 2026-12-15, read on `recovery/main` `c024409f`. Analysis only: no feature code. FIELD-DEGRADE is PLANNED after the TEAM hand-over; `po` writes the brief. Red probe: #2621 (do not merge): `e2e` job 152258202294 shows the 6 page-level lists red and the 2 fail-hard controls green.

## The problem (IMPLEMENTED code)

- `/field` awaits 20 loaders in one `Promise.all` (`src/app/(protected)/field/page.tsx`). They make about 25 database reads, plus about 5 in the layout. A day with a carried night visit adds 7, and each signed taken shift adds 1.
- 15 of the 20 loaders throw on an error. One timeout replaces the carer's whole day with «route-error».
- Nothing shows until the slowest read has answered.

## Three traps a simple «catch and show an empty list» would open

1. **«Seit deinem letzten Einsatz» would create a false record.** When a visit starts, the trigger `private.record_handover_shown` (migration 0033) writes to the append-only table `handover_shown` what the section held. It reads the database itself and does not know what the screen showed. If the section failed to load and the carer starts the visit, the record says entries were shown that she never saw. So this list may degrade only if the start is recorded honestly («not loaded»). That needs a contract decision and a database change.
2. **An empty list reads as a fact.** A missing door note shows «nicht erfasst» (`doorNoteText`). Cover offers, absences, returned reports and countersignatures disappear without a trace when empty. Every list that degrades needs its own «konnte nicht geladen werden» state.
3. **Streaming would switch off two existing guards.**
   - *Saved-line guard (F1-GUARD):* it holds a button until a newer `renderedAt` arrives, and there is one `renderedAt` per page. If panels stream later, the new instant arrives first and unlocks a button over the panel's old state. Each streamed panel with a write needs its own render instant. On `/field` these are the cover section and the two guard sites in the absence section.
   - *Hydration gate (TEAM-HYDRATE):* one `<fieldset>` opens for the whole page when the outer part has hydrated. A panel that arrives later could be tapped before its handlers exist. Each streamed panel with a write needs its own gate.

## Reads of `/field`, with a proposed class

Mean and max are from `pg_stat_statements` on `navora-staging`, read-only, 2026-12-15 ca. 05:10 CET. They are cumulative and include the stall periods. Cancelled statements are not counted, so the real maximum is the 8 s limit. `/team` also calls some of these functions.

The class is an `eng` proposal. Every row marked `cra` is OPEN.

| Read | Mean / max ms | On failure today | Proposal |
|---|---|---|---|
| `field_visits` | 869 / 7885 | page gone | **Core**, stays fail-hard |
| `field_reports` | 378 / 7487 | page gone | **Core**: without it a completed visit shows «Bericht nicht automatisch erstellt» and offers to create one |
| `field_safety_alerts` | 216 / 7759 | page gone | **Unchanged**, fail-hard (CGR-273, Clinical Owner, UNKNOWN) |
| own `team_memberships` | not read | page gone | **Core**: decides which visit steps are offered |
| `field_since_last` | 564 / 7897 | page gone | `cra`; trap 1 |
| `field_door_notes` | 234 / 4669 | page gone | `cra`; trap 2 |
| `field_notes` | 377 / 6974 | page gone | `cra` |
| `field_visit_status_notes` | 193 / 6604 | page gone | `cra` |
| `field_quality` | 230 / 7583 | page gone | `cra`; an open hold must not look like no hold |
| `field_safety_alert_history` | 186 / 7265 | page gone | `cra`; candidate for loading when «Verlauf» is opened |
| `field_countersign_queue` | 171 / 7577 | page gone | Degrade visibly |
| `field_returned_reports` | 75 / 7008 | page gone | Degrade visibly |
| `sync_cover_offers`, `cover_offers`, `my_covers` | 148, 74, 46 / 7259, 5399, 4935 | sync: logged; lists: page gone | Degrade visibly |
| `team_absences`, `team_open_visits`, memberships | 55, 190, not read / 6401, 7871, not read | page gone | Degrade visibly |
| `team_open_reports` | 137 / 6887 | page gone | Degrade visibly |
| `team_visit_alerts` | 721 / 7990 | visible notice (PERF1) | Done |
| `my_signals` | 542 / 7967 | visible notice (S-1) | Done |
| `team_case_assessments` | 387 / 7770 | **silent**: the «zu bestätigen» link is missing | Make visible |
| `team_offers` | 101 / 5991 | **silent**: the offers link is missing (documented choice) | Make visible, or confirm the choice |
| `quality_event_types` | not read | **silent**: empty choice list | Make visible |

## Proposed cut

- **FIELD-DEGRADE-1 (small, first):** the five rows «Degrade visibly» and the two or three silent ones, through the existing `AuxList` pattern. One notice per place, with «Erneut laden». No streaming, no migration except the allowed list keys of the failure counter (0165). #2621 turns green. It keeps the day view on an error, but **not** faster: the page still waits up to 8 s for a timeout.
- **FIELD-DEGRADE-2:** the visits first, the rest after. It carries trap 3 and needs its own render instant and gate per panel, with red tests for both, first.
- **Fewer reads (in 2, `uxa`):** load the colleague list when «Abwesenheit melden» opens and the access history when «Verlauf» opens.
- **Not in either:** any change to `field_safety_alerts`.

Estimate, not measured: part 1 takes 2 to 3 `eng` runs, part 2 takes 4 to 6.

## Questions

- `cra`: may each of the six card lists marked `cra` degrade visibly, or must it keep blocking? For `field_since_last`: may a visit start while the section is missing, and what must the record then say?
- `uxa`: one notice per list, or one collected line when several fail in the same load?
- `po`: the cut into 1 and 2; whether `/team` (22 loaders in two stages, after a blocking `getPlanStatus()`) belongs to this package or follows.

AI label: no model. Fixed rules and measurements on synthetic data.
