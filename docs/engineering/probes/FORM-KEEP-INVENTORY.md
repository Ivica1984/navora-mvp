# FORM-KEEP-INVENTORY: read-only inventory for CGR-420 (PS-346)

**Author:** `eng`, 2026-12-27 00:25 CET (scheduled run 00:09). **Base:** `recovery/main` `ee438ce9`. **Status:** preparation for the candidate TEAM-FOLLOWUPS-F1 (PLANNED, not approved). No code changed. Not a contract.

## Question (CGR-420)

INTAKE-LINK-RESET showed the class: React resets a form after its function `action` returns, also after a refusal. If the submit reads a choice from component state instead of from the form, the next submit can act on a choice she no longer sees. Which other client forms have this pattern?

## Method

`grep` for `action={` in `src/**/*.tsx` (16 files), then each form read by hand: does the send read `FormData` (what the form shows) or component state? A local jsdom unit probe for the one form that reads state (not committed; result below). No browser run.

## Result

| Form (page, label) | File, line | Send reads | Shown choice = sent choice after a refusal | Her input after a refusal |
|---|---|---|---|---|
| `/team` «Neues Ende der Pause» | `case-lifecycle.tsx` 99 | state `newEnd` (controlled date input) | yes in the local jsdom probe (refused, then second send = shown value); browser UNKNOWN | kept (controlled) |
| `/team` «Leistung beenden» | `team-client.tsx` 1027 | **state `retiring` (the item) + form reason** | **the form names no item at all**; the item is the row whose «Beenden» was tapped last. Tapping «Beenden» on a second row switches the target silently while the typed reason stays | reason lost after a refusal |
| `/team` «Hausärztin/Hausarzt informiert» | `team-client.tsx` 811 | FormData | yes | date back to today, channel unset |
| `/team` «Bezugspflege» | `team-client.tsx` 907 | FormData (selects with `defaultValue`) | yes (reset to the stored persons) | her choice and reason lost |
| `/team` «Leistung hinzufügen» | `team-client.tsx` 1047 | FormData | yes | six fields lost |
| `/team` «Kollegin vorschlagen» | `admission-section.tsx` 70 | FormData | yes | three fields lost |
| `/team` «Stundenpreis» | `invoice-drafts-section.tsx` 179 | FormData | yes | price lost |
| `/team/tagesplan` «Tag vorschlagen», «Zuteilung ändern» | `day-plan-client.tsx` 258, 564 | FormData | yes (select back to the disabled «Person wählen», `required`) | lost |
| `/team/vorschlaege` «Wert ändern» | `suggestions-client.tsx` 261 | FormData | yes (as above) | lost |
| `/operations` «Sperre aufheben» | `holds-panel.tsx` 58 | FormData (hold id from props, shown on the card) | yes | reason lost |
| `/operations` exception note or close | `exception-center.tsx` 144 | FormData + `mode` (shown on the button) | yes | text lost |
| `/intake` «Neue Anfrage» | `intake-client.tsx` 154 | FormData | yes | about ten fields lost |
| `/intake` «Angaben ergänzen» | `intake-client.tsx` 551 | FormData (`defaultValue` = stored facts) | yes (reset to stored facts) | her changes lost; the form looks like a valid form again |
| `/heim` server forms (32 in `page.tsx`, 7 in `rule-notes-view.tsx`) | server components | FormData, no client state | yes | per server answer |
| sign-in, sign-out, «erneut laden» | `login-form.tsx`, `AppShell.tsx`, `layout.tsx`, `start/*` | `useActionState` or no fields | n/a | n/a |

Already on `onSubmit` (not in the class): `/field` follow-up and safety-alert forms, `/team` plan and move forms (`team-client.tsx` 1207, 1401), pause/close and reopen (`case-lifecycle.tsx` 118, 202), intake link (`intake-client.tsx` 306).

## Reading (for `po`, `cra`, `uxa`; labels)

1. **Wrong-object risk of the INTAKE-LINK-RESET kind:** none found in another form with a function `action` on `ee438ce9`, except **«Leistung beenden»**, whose target item is held in state and never shown in the form. That is not the reset fault but the same consequence CGR-420 names (an act on an item she may not see chosen): ending a care-plan service that she did not mean. Severity is `cra`'s call; UNKNOWN until classified.
2. **Input loss after a refusal** (no wrong act): 12 client forms, largest on `/intake` «Neue Anfrage» and `/team` «Leistung hinzufügen». «Angaben ergänzen» resets to the stored facts, so a resend would store nothing new without a word. This is REOPEN-FORM-KEEP's class (fixed for «Wiedereröffnen» on #3012).
3. **Proposed shape for TEAM-FOLLOWUPS-F1 (PLANNED):** (a) the guard test CGR-420 asks for: a unit case lists every form with a function `action` and fails on one not in a reviewed list; (b) «Leistung beenden» names the item in the form (legend with service and category), and switching rows asks before it keeps the typed reason; unit case «refusal, then the sent item is the named item»; (c) the forms of point 2 move to `onSubmit` (the pattern of `SafetyAlertForm.tsx` 211), one unit case per form «refusal keeps her input»; (d) no migration. ESTIMATE: two to three runs. Words: `uxa`. Gate questions: `cra` (point 1 severity), `uxa` (words of (b)).
4. The jsdom probe does not prove browser behaviour; the e2e of (b) and one of (c) would.

AI label: no model; analysis of fixed UI behaviour.
