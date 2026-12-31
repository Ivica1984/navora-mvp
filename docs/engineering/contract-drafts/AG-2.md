# AG-2 contract draft: order path per client kind (FE-175 package 3 of 4)

**State:** DRAFT by `eng`, 2026-12-31 10:12 Europe/Zurich (scheduled run, session_011vs875qFVkJ9kiHwnT9a2D). Written before the code, as FE-175 (c) asks; `po` releases it at the joint hand-over, before any merge. `eng` decides HOW only. Sources: FE-175 (question card: AG-2 «Bauen, Offenes gesperrt»; AG-Q5 «Beides, je nach Fall»; AG-Q1 «Ja, mit Abklärung»), FE-122 (direction INTAKE-E2E), `docs/product/AUFTRAGGEBER_TRENNUNG.md` §1 to §7 (T-1 to T-7, AG-L5 to AG-L7, AG-Q1 to AG-Q5), the AG-1 draft (`AG-1.md`, #3112), and the code on `recovery/main` `4db63174` plus `feature/ag-1` `83530751`.

## 1. User flow and benefit

- **Private person asks for care at home herself (AG-Q1, AG-L5).** A member of a `household` client account opens `/order`, section «Pflege zu Hause anfragen». She confirms that she asks for herself, chooses the postcode of the place of care (from the synthetic list, as W8 of TEAM-AUTOPLAN-2) and a wished start, and sends. The request reaches `/intake` of the organisation that keeps her account, as an ordinary referral marked «Privatperson, selbst». From there the existing chain runs unchanged: case → team decides → **needs assessment by a registered nurse before any care visit** → care plan → visits. She reads the state of her request on `/order` («eingegangen», «in Abklärung», «Fall eröffnet», «abgelehnt»), never team internals.
- **Hospital as referrer for a discharge (AG-Q5, first half; KON-3b).** A member of a `hospital_ward` client account opens `/order`, section «Austritt nach Hause melden», gives postcode and start (both mandatory, as FE-122 (1)) and sends. It reaches `/intake` as a referral marked «Spital, Austritt». The same chain runs; the ward reads the state only.
- **Hospital as client for shifts of its own ward (AG-Q5, second half)** stays closed as in AG-1 (T-7, AG-Q3); the page says why. AG-2 adds no shift path for the hospital.
- **Visibly blocked, fail closed (FE-175 (d)):** a request for another person (relative, deputy; AG-Q2, `lca`); acute and transitional care after hospital (needs a medical order with a nurse in hospital, [Q1]; `cra`/`lca`); any treatment-care content chosen by the client (the medical-order question of AG-Q1 stays with `cra`/`lca`); a team deployment in a home or hospital as personnel lending (AG-Q4) is not touched by AG-2.

Benefit: a private person and a hospital reach the teams without phoning an office; the assessment-first rule (already enforced in the database) protects every first visit; nothing that waits for a clinical or legal answer can be sent.

## 2. Key technical decision (HOW), for `po` to check

**A care request is an intake referral, never an order.** It is written as a `partner_requests` row with `order_kind is null` (the intake shape of `partner_requests_order_shape`), and linked to the client account through a **new link table** `public.client_care_requests` (one row per request: organisation, client account, request, kind `self` or `hospital_discharge`, who sent it, when). Reason, read in the code: at least six readers treat `order_kind is not null` as «a shift or household order a team may take» (`public.take_order`, `public.client_orders`, `public.client_order_counts`, `public.client_order_days`, `private.order_cover_on`, `private.derived_exceptions_of`, `public.institution_withdraw_gap_order`). A new `order_kind` value would let a team *take* a care request as if it were a shift, around intake and around the assessment. The link table keeps every order reader blind to care requests by construction, and keeps `partner_requests_order_shape` unchanged.

The safety premise this rests on is IMPLEMENTED today and is proven again in AG-2 (S5): `public.plan_visit` refuses a care visit before the case's needs assessment (`assessment_first`) and refuses category B without a present medical order (`order_required`); `private.generate_case_plan` plans nothing before the assessment and leaves category B out without a valid order. AG-2 changes neither function.

## 3. Scope (PLANNED)

| # | Item | Where |
|---|---|---|
| S1 | Table `client_care_requests` (RLS on, no table grant to `authenticated`, audit trigger as the existing pattern, unique per `partner_request_id`, same-organisation foreign keys). Function `request_care_at_home(p_client_account_id, p_kind, p_for_self, p_postcode, p_wished_start, p_idempotency_key)`: `security definer`, `search_path ''`, member check `private.is_client_member`, kind must fit the account (`self` ↔ `household`, `hospital_discharge` ↔ `hospital_ward`, else `kind_not_allowed`); `p_for_self` must be true for `self` (else `representation_open`, AG-Q2); postcode from the synthetic list; start not in the past; idempotent per key; writes one intake row (fixed title and need text, no free text, `urgency_source = 'referrer_stated'`) plus the link row; audited; same command envelope as the other client commands. | new migration after 0254 (TEAM-AUTOPLAN-2), canonical source file per STAB-1 |
| S2 | Read `client_care_requests()` for the client: only her accounts' requests, state in words derived from the intake row and the case (no team names, no case content) | same migration, canonical source file |
| S3 | `/order` section per kind: `household` «Pflege zu Hause anfragen» (for-self confirmation; the option «für eine andere Person» is shown locked with the AG-Q2 sentence); `hospital_ward` «Austritt nach Hause melden» (the acute and transitional care option is shown locked); `home` no section. List of own requests with state. 390 px. | `order/page.tsx`, `features/orders` |
| S4 | `/intake` shows the source of a client-sent referral in words («Privatperson, selbst» / «Spital, Austritt») and the client account name; the existing convert step is unchanged | `intake-client.tsx`, `features/intake/queries.ts` |
| S5 | Proof of the premise: pgTAP that a case opened from a client-sent request cannot get a care visit or a generated plan before a confirmed assessment, and no category B without a medical order (`plan_visit`, `generate_case_plan`); and that no order reader returns a care request (`take_order` refuses it, `client_orders` and counts do not list it) | pgTAP |
| S6 | `staging-smoke`: one path per kind with a staging account (founder AG-Q6); without the account the path reports `not-run (secret missing)` and never turns red for a missing secret | `tests/staging-smoke/` |

## 4. Non-goals

The AI extraction of a discharge report (FE-122 (2); provider D-41, D-35 rule A); any upload; the one-click take on `/field` (FE-122 (4)); sending «Versorgung gesichert» back to the hospital; any representation record (AG-Q2); any hospital qualification rule (AG-Q3); the personnel-lending question (AG-Q4); payer or invoice recipient for care (T-6, D-18); any payment path (FE-078); skipping the intake step (see §8, proposal P-1).

## 5. Views, data and dependencies (FE-095 (1))

Works after AG-2: `/order` (household: request care; hospital ward: report a discharge; home: unchanged) → `/intake` (operations of the account's organisation) → existing case, matching, `/team`, assessment, `/field`. Data passed: client account → intake row (postcode, wished start, fixed text) → case. Not passed: anything from the team or case back to the client beyond the state word. Missing after AG-2: representation, discharge report content, acute and transitional care, hospital shifts, staging accounts per kind (founder). **Stacks on AG-1 (#3112)** (account choice and kind view); its migration is numbered after 0254 and therefore merges after TEAM-AUTOPLAN-2 (#3104).

## 6. Tests

- `db` (pgTAP, red first where a check fails on the base): S1 positive per kind; negatives: foreign account, wrong kind, `home` account, `p_for_self = false`, postcode outside the list, start in the past, replay with the same key returns the first result, no direct table access for `authenticated`/`anon`, audit row written, `security definer` and `search_path` asserted; S2 own requests only, a client of another account reads nothing, a home lead without a client membership reads nothing; S5 as above.
- `app`: unit tests for the section per kind, the locked options and the state words.
- `e2e` at 390 px: household sends a request and sees «eingegangen»; operations sees it on `/intake` with the source in words and opens a case; planning a care visit before the assessment is refused in words; hospital ward reports a discharge; home client sees no section; two-account person must choose first (AG-1).
- `staging-smoke`: S6.

## 7. Gates (questions)

- `lca`: (1) May the private person's request carry only postcode and wished start (no free text), and is that enough for the simulation? (2) Is the for-self confirmation without a stored identity check acceptable for synthetic data? (3) Wording of the locked AG-Q2 sentence.
- `cra`: (1) Is «assessment by a registered nurse before any care visit» fully covered by the existing `assessment_first` and `order_required` guards for client-sent requests, or does a client-sent request need more (for example a first contact before the visit)? (2) The locked acute and transitional care sentence.
- `uxa`: section titles, state words, the two locked sentences, 390 px.
- `aia`: none expected (no model, no agent change); named so `aia` can say otherwise.

## 8. Open, with owners

| Question | Owner | State |
|---|---|---|
| P-1 (proposal): should a client-sent request go to the teams directly (matching) instead of through `/intake` operations? AG-L5 names central dispatch as the problem. `eng` builds through `/intake` first (no change to the convert step, smallest risk) and proposes the direct path as a follow-up | `po` | OPEN (proposal) |
| AG-Q2 representation | `lca` | OPEN, blocked in the UI and refused in the database |
| Medical order for treatment care in a self-request | `cra`, `lca` | OPEN; the client cannot choose any care content, the existing `order_required` guard stays |
| Acute and transitional care after discharge | `cra`, `lca` | OPEN, blocked |
| AG-Q6 staging accounts per kind | founder | OPEN (as AG-1) |
| Which organisation receives a request when an account's organisation has no intake role holder | `po` | OPEN; the function refuses with a named reason rather than dropping it (to build: `no_intake`) |

## 9. Estimate (ESTIMATE)

4 to 6 hourly runs including CI; S6 depends on the founder's staging accounts.

## 10. Build record

- 2026-12-31 10:12: draft written; no code. Code read for §2: the `order_kind is not null` readers listed above; `public.plan_visit` lines 49 to 70 (`assessment_first`, `assessment_category_a_only`, `order_required`); `private.generate_case_plan` lines 59, 94 to 100, 178; `partner_requests_order_shape` (migration 0129 lines 138 to 146). `public.record_partner_request` and `public.convert_partner_request` have no canonical source file yet (STAB-1); AG-2 does not change them.
- 2026-12-31 10:20 to 10:40 (same run, writer from 10:13): **S1, S2, S3 built** (IMPLEMENTED on the branch).
  - Migration `20261021000255_ag2_client_care_requests.sql`: table `client_care_requests` (RLS, no table grant to any app role, LEAVE1 restrictive policy, append-only, audited, same-organisation foreign keys, one row per intake row); `request_care_at_home` (refusals `kind_not_allowed`, `representation_open`; problems `urgency`, `missing_start`, `start_in_past`, `missing_postcode`, `postcode_not_in_list`, `postcode_outside_regions`; idempotent; writes one intake row with `order_kind` null and fixed texts); `client_care_requests()` (her accounts only, state code). New functions only; no existing function, policy or grant changed. Task adjustment: the urgency is asked from the sender as `referrer_stated` (the intake shape needs one, as `record_partner_request`); wording for `uxa`, and for `cra` whether a client should state an urgency at all.
  - Canonical source files (STAB-1) for the two new functions: PLANNED, generated from the CI database by `fn-source.mjs dump` in a later run (no local database in this session); until then they are not in `MANIFEST.json`.
  - pgTAP 265 (26 assertions): catalogue, positive per kind, replay, every refusal, reads per client, operations and the home client read none, `client_orders()` stays blind.
  - `/order`: section per kind (`src/features/orders/care-request.ts`, `care-request-commands.ts`, `order/care-request-form.tsx`), locked lines, own requests with the state word, a failed read said in the list (read-honest guard entry). Unit `ag2-care-request.test.ts` (7), e2e `ag2-care-request.spec.ts` (3, read-only, 390 px).
  - `uxa` question added: the hospital page now shows the T-7 shift closure and, below it, the discharge section; does the closure sentence need «Schichten» to avoid reading as «everything closed»?
  - Not built yet: S4 (`/intake` source line), S5 (premise pgTAP on `plan_visit` and `generate_case_plan` for a case from a client-sent request), a sending e2e (needs a check of the `/intake` specs that count open requests in organisation S first), S6.
- 2026-12-31 10:50 (same run): CI run 52940215374 on `6069fed7`: `db` 163904436656 green (pgTAP 074, 086, 265 ok), `ui-screenshots` green, `app` red on the hydration guard (TEAM-HYDRATE H3: the care request form had `onSubmit` without `method`); fixed with `method="post"`, guard, lint, typecheck, unit and build green locally. S4 finding: `/intake` already prints `partner_type` and `partner_name` on each request card (`intake-client.tsx:279`), so the source in words («Privatperson, selbst», «Spital, Austritt») and the account name show without a code change; an e2e for it comes with the sending e2e.
