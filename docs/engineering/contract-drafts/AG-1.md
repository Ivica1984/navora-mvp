# AG-1 contract draft: accounts and view per client kind (FE-175 package 2 of 4)

**State:** DRAFT by `eng`, 2026-12-31 03:30 Europe/Zurich (scheduled run, session_011vs8727JnC19c2eQTVy5Nh). Written before the code, as FE-175 (c) asks; `po` releases it at the joint hand-over, before any merge. Nothing here is decided by `eng` beyond HOW. Sources: FE-154, FE-175, `docs/product/AUFTRAGGEBER_TRENNUNG.md` §1 to §7 (T-1 to T-7, AG-L1 to AG-L7, AG-Q1 to AG-Q6), and the code on `recovery/main` `ae931462`.

## 1. User flow and benefit

- A person who orders for **one** client account sees a page, words and an order form that fit its kind: a home (`home`) orders shifts; a private household (`household`) sees household words and no station, shift or grade words; a hospital ward (`hospital_ward`) sees that ordering is closed for now and why (T-7), and no form that could send.
- A person who orders for **two or more** client accounts chooses visibly which one before any order (T-3). Today `/order` silently takes `data.accounts[0]` (`src/app/(protected)/order/page.tsx:23`; AG-L4).
- The home as a client (`client_accounts`, KON-1) and the home as a software customer (`institutions`, `/heim`, KON-2/KON-5) stay two memberships (T-2). A person with only one of them never reads the other's data (T-5), proven by negative tests in CI and `staging-smoke`.

Benefit: no order is placed for the wrong client; a private person never sees institution words; the hospital closure is explained, not hidden; role mixing (AG-L1) becomes testable.

## 2. Scope (PLANNED)

| # | Item | Where |
|---|---|---|
| S1 | Account choice: `/order?konto=<id>`; with one account it is chosen; with two or more and none chosen, a list of the accounts (name and kind in words), no form; an id that is not hers shows «nicht zugeordnet», never another account's data | `order/page.tsx`, `features/orders` |
| S2 | Kind words and form per kind (T-1): `home` as today; `household` without station, shift label or grade words; `hospital_ward` closed with the T-7 sentence, form not rendered; an unknown kind fails closed (no form) | `order-form.tsx`, `features/orders/rules.ts` |
| S3 | The database refuses an order for an account she is not a member of (exists, kept and proven) and refuses an order shape that is not allowed for the kind (to check: `partner_requests_order_shape` allows `shift` and `household`; whether a `household` account can send `shift` today is UNKNOWN, read first, red pgTAP if so) | migration only if S3 finds a gap, canonical function file (STAB-1) |
| S4 | Role separation (T-2, T-5): negative pgTAP and e2e: a client-only member reads no `/heim` data; a home lead without a client membership reads no client orders or invoices; a client of kind A reads nothing of kind B | pgTAP, e2e |
| S5 | Seed: synthetic local accounts per kind, each with one membership only: a `household` client, a `hospital_ward` client, a `home` client who is not the home lead, and one person with two client accounts (S1). `…@navora.test`, local password only, no staging account, no secret (ADR-247) | `supabase/seed.sql`, pgTAP 002 count |
| S6 | `staging-smoke`: one path per available staging account (STAGING 3a). Staging accounts per kind need the founder (AG-Q6, §8); without them the path reports `not-run (secret missing)` and never turns red for a missing secret (READ-COST-3 Q9 (b) pattern) | `tests/staging-smoke/` |

## 3. Non-goals

The order path per kind (AG-2: private request for ongoing care, representation, hospital discharge); any qualification rule for hospitals (AG-Q3, D-27); representation basis (AG-Q2); personnel-lending question (AG-Q4); payer or invoice recipient changes (T-6, D-18); any payment path (FE-078). No change to `/heim`.

## 4. Views, data and dependencies (FE-095 (1))

Works after AG-1: `/order` per kind and with a choice; `/heim` unchanged; team and `/field` unchanged. Data between views: none new; the client reads only through its own functions (ADR-192 (3)). Missing after AG-1: AG-2 order paths; staging accounts per kind (founder). Stacks on nothing; independent of #3104 except for seed counts (pgTAP 002), which merge in order.

## 5. Tests

- `db`: pgTAP for S3 (red first if a gap is found) and S4 negatives; seed guard for S5 (one membership per new account).
- `app`: unit tests for the kind words, the fail-closed unknown kind and the choice rule.
- `e2e` at 390 px: one account per kind; the two-account person must choose; a foreign `konto` id shows nothing.
- `staging-smoke`: S6.

## 6. Gates (questions)

- `uxa`: words per kind; the choice list; the hospital sentence.
- `lca`: does S2 for `household` say anything that needs AG-Q2 (representation)? Expected: no, AG-1 shows no representation.
- `cra` (advisory): is the closed hospital page enough for T-7?

## 7. Open, with owners

| Question | Owner | State |
|---|---|---|
| AG-Q6: one synthetic staging account per kind, password only as a repository secret (like FE-067). **Built as proposed (S6, 2026-12-31 16:25–):** one secret `STAGING_SMOKE_PW_AG1` for the three accounts (as `STAGING_SMOKE_PW_ADMINBS` for two); until it is set, path 28 is the named precondition «Vorbedingung fehlt» (STG-SMK-PRE), so a `staging-smoke` run after the merge is never green and never `full=yes` until the founder sets it. For `po` at the release: merge AG-1 only after the secret is set, or accept that state | Founder, `po` | OPEN (built as proposed) |
| Hospital sentence wording | `uxa`, `po` | OPEN |
| `household` and the order shape `shift` (S3). **Read 03:35 (code, not run):** `public.confirm_client_order` writes `order_kind = 'shift'` for every client kind (`supabase/schema/functions/public.confirm_client_order.sql:38`); the qualification rule is already applied per kind (`private.client_order_check` → `qual_activity_orderable(acct.client_kind, …)`, and `hospital_ward` stays unorderable), so this is a record and wording gap, not a safety bypass (PLAUSIBLE). Proposal: AG-1 derives `order_kind` from `client_kind` (`household` → `household`) in a canonical `create or replace` of the function, with a red pgTAP first and a read of every reader of `order_kind` before the change | `po` | OPEN (proposal) |

## 8. Estimate (ESTIMATE)

3 to 5 hourly runs including CI; S6 depends on the founder's staging accounts.

## 9. Build record

- 2026-12-31 03:30: draft written; no code.
- 2026-12-31 05:20 (scheduled run, session_011vs875F8ujUiqNyNwMHJEi, writer from 05:20): **S1, S2, S5 built, S4 in part** (IMPLEMENTED on the branch, CI pending at the push).
  - S1: `chooseClientAccount` (`src/features/orders/client-kind.ts`): one account is chosen; two or more without `konto` show a choice list (name and kind in words) and no form, list or invoices; a `konto` that is not hers, or a repeated `konto`, shows «Dieses Auftraggeber-Konto ist Ihrem Zugang nicht zugeordnet.» and nothing else (fail closed). The match is against her own `my_client_accounts()` list only, so no foreign id can select anything. Orders and invoices are filtered to the chosen account (`client_orders()` returns `client_account_id`).
  - ORDER-CAP with several accounts: `client_order_counts()` covers all her accounts, so with two or more the lines carry no figure (never another account's count); a cut anywhere in her list is still said. With one account the reading is unchanged.
  - S2: `orderFormAccess`: `home`, `household` get the form; `hospital_ward` gets the T-7 sentence and no form; any other kind fails closed with «kein Auftragsformular freigegeben». The shift label «… · aus Ihrem Dienstplan» shows for `home` only.
  - **Task adjustment (S2):** the grade field («Stufe», AGS/FaGe/HF) stays on the household form. The qualification check needs it (`private.client_order_check`); removing or rewording it is a `uxa` wording question and possibly a `cra` question, not `eng`'s. OPEN for `uxa`.
  - S5: seed `privatbs.test` (household), `spitalbs.test` (hospital ward), `heimkundebs.test` (home client, not a home lead), `zweikontenbs.test` (two accounts); ids `…a1xx`, org S, local password only, no institution link, no organisation membership. pgTAP 002: 27 users.
  - S4 (part): pgTAP 263 (16 assertions: seed shape, own accounts per kind, no institution for a client, no table grant, no foreign account in the list, kundebs unchanged); e2e `ag1-client-kind.spec.ts` at 390 px (household, hospital closed, two-account choice and switch, foreign `konto`, home client reads no `/heim`). Still open in S4: a client of kind A reads no order or invoice of kind B with an order present (needs an order fixture), and a home lead without a client membership reads no client order.
  - Staging read (read-only, aggregate, 05:12): `navora-staging` has one client member with one `home` account, so S1 and S2 change no existing smoke path.
  - Not built: S3 (`order_kind` from `client_kind`, waits for `po`, §7), S6 (staging accounts per kind, founder AG-Q6).
- 2026-12-31 07:15 (scheduled run, session_011vs872aHkYFmdvQeNjucUh, writer from 07:15): **S4 rest built** (IMPLEMENTED on the branch, CI pending at the push). No migration, no change to a function, RLS or grant.
  - pgTAP 264 (17 assertions): two confirmed orders as an owner fixture (household `a121`, home `a123`, pinned clock): each client reads exactly her own order and the counts agree; the household client never reads the home order and the reverse; the hospital ward client, the two-account client and `kundebs.test` read neither; `heim60.test`, a home lead without a client membership, reads no client account, no client order, no count row and no client invoice; `client_invoices()` keeps `private.is_client_member` and has no kind branch.
  - Invoices with a sent invoice present: not rebuilt here. The invoice chain needs a take, a visit and a final report; pgTAP 156 already proves «another client account sees nothing» with a sent invoice, and the rule has no kind branch (asserted in 264). Named as a limit, not a gap in the guard.
  - e2e `ag1-client-kind.spec.ts`: a sixth case at 390 px, `heim60.test` opens `/order` and `/order?konto=<privatbs account>` and sees «Ihr Zugang ist keinem Auftraggeber-Konto zugeordnet.», no form, no order list and no invoices. Read-only.
  - S4 is complete for CI. S6 (`staging-smoke`) still waits for the founder's staging accounts (AG-Q6); S3 still waits for `po` (§7).
- 2026-12-31 16:25 onward (founder live session, session_011vs875hqGY2xwyoc63YPvT, writer from 16:25; founder: «klarer Auftrag, den Teamblock fertig zu bauen», FE-175 (c)): **S3 and S6 built as proposed for the `po` release** (IMPLEMENTED on the branch, CI pending at the push).
  - S3, migration `20261021000256_ag1_order_kind_per_client_kind.sql` (whole functions from their STAB-1 files, `fn-source.mjs migration`; applied twice locally; `fn-source check`: 219 definitions match): `public.confirm_client_order` writes `order_kind` from the client kind (`household` → `household`, `home` → `shift`); `public.institution_prepare_gap_order` takes only a `home` account linked to the home and otherwise refuses `invalid` / `account_not_home` before any lock, row or audit (AUT-483). Kept and unchanged: security definer, empty search_path, revokes and grants, `is_client_member`, `begin_command`/`end_command`, LEAVE1 `assert_access_open`, the audit call. No backfill (the 12:09 recommendation): old rows keep their audited value.
  - Reader read again on the local catalogue (`pg_proc.prosrc`, policies, views, index predicates): 13 functions name `order_kind`; besides the two writers and `order_set_pause` every one tests only `is not null` / `is null`, including four the 12:09 read did not list (`private.screen_unscreened_orders`, `public.acknowledge_take`, `public.decline_order`, `public.release_named_take`). No policy, view or index predicate names it. `order_set_pause` (shift only) is reached only from the home gap-order send, which now always uses a `home` account.
  - Migration number 0256 (0255 is AG-2's, stacked above AG-1): AG-2 renumbers its migration to 0257 when it takes this branch in, so `supabase db push` never sees an older number after a newer one.
  - pgTAP 268 (probe #3118 taken in, now 8 assertions: refusal, no row, no audit, seed fact, and a home account linked as well carries the gap order) and pgTAP 269 (9: household → `household`, home → `shift`, `partner_type` kept, hospital ward unchanged, `client_orders()` and `client_order_counts()` still see the household order, security definer and empty search_path kept). Red before, shown locally by loading the previous definitions: 268 tests 3, 4, 5, 7, 8 and 269 test 2 not ok; green after.
  - S6: `scripts/staging/accounts-create-ag1.sql` (privatbs, spitalbs, heimkundebs with the seed's ids, names and kinds; created without a password, left alone when present, refused on a foreign id or e-mail or a non-simulation organisation), included by `accounts-lock.sql` only with `STAGING_SMOKE_PW_AG1` (12-character minimum, trimmed as the smoke trims it, checked after the update); `staging-accounts` and `staging-smoke` pass the secret; `accounts-lock-test.sh` case (11). Path 28 (read-only, 390 px): household form without home words, hospital ward closed with no form, home client with the form and no `/heim` (T-2); precondition `ag-1-client-kind-accounts` in `scripts/staging-smoke-preconditions.mjs`; `PATH_NEEDS`; unit `ag1-staging-smoke.test.ts` and `stg-smk-pre-preconditions.test.ts` updated. A `test.skip` was tried first and refused by the existing guard (`smk-go-on.test.ts`: no silent skip in the smoke), which is the right rule.
  - Local: `accounts-lock-test.sh` 1–11 ok against the local Postgres 16 (with `auth.users.banned_until`, `confirmed_at`, `auth.sessions`, `auth.refresh_tokens` added to the local shim only; CI runs it against the Supabase stack).

