# STG-CEC-ADMIN: test accounts for the contract-end path on staging

By `eng`, 2026-12-15 23:35 CET, at the request of `po` ([#2655](https://github.com/Ivica1984/navora-mvp/pull/2655)). Status 2026-12-16: step 1 built (account script), not merged; nothing created on staging. The founder has nothing to do yet.

## What is needed
**Two accounts, not one.** Testorganisation S on `navora-staging` has three accounts (read 2026-12-15): operations (`opsbs.test`), a care assistant (`assistbs.test`) and one registered nurse (`pflegebs.test`).

| Account | Role | Why |
|---|---|---|
| `adminbs.test` (new) | administrator | only an administrator may record a contract end |
| `kolleginbs.test` (in the local seed, not on staging) | registered nurse, Testteam Basel | the person whose contract ends |

**Never use `pflegebs.test` as the person whose contract ends.** She holds 643 upcoming shifts. A contract end would release all that lie after it, and offer each again. The other smoke paths need her shifts.

## Steps
1. **`eng`, one PR:** the account script (`scripts/staging/accounts-lock.sql`) creates both accounts, with membership, team and synthetic qualification, **only if the new secret is set**. Without the secret nothing is created, so no account ever exists with a public or empty password. Running it twice changes nothing. Tested in CI against the local seed, as today. No seed on staging, no migration.
2. **`po`:** merges it.
3. **Founder, once, about two minutes:** GitHub → repository → Settings → Secrets and variables → Actions → «New repository secret». Name `STAGING_SMOKE_PW_ADMINBS`, value: a new password of at least 12 characters that he chooses himself. Never in a chat, an issue or a document. One secret serves both accounts, as the two station accounts share one today.
4. **`eng`:** starts the workflow `staging-accounts` (it always does a dry run first) and checks the list of accounts.
5. **`eng`, second PR:** the smoke path. It counts for `full=yes` only after it has run green once.

## The path
1. The client orders a shift at least two days ahead; `kolleginbs.test` takes it.
2. The administrator records a contract end on the day before, reads the list, confirms.
3. The client reads «Nicht mehr gedeckt»; `pflegebs.test` takes the shift.
4. Clean-up: the administrator removes the contract end. **The path also starts with this step**, in case an earlier run broke off. The end date must never be reached, or the nurse's access closes.

## Found while building (2026-12-16)
- **The admission switch of Testorganisation S is off on staging** (read 2026-12-16). Without it every contract end is refused (`admission_off`). The path therefore starts with the administrator switching it on in the app, only if it is off. It is an audited act of an administrator, so it stays out of the account script.
- **A colleague in Testteam Basel does not change paths 23 to 26** (by reading the spec, not yet run on staging). Path 23 expects the nurse who knows the client, 24 names its persons itself, 25 and 26 accept any colleague. CI has had her in the seed since November. She needs no team of her own.
- **An account that exists is never repaired by a later run.** If she is removed from the team in the app, the script leaves it so.
- UNKNOWN: what one more registered nurse costs the staging host in the offer list. To be measured with the first run.

## To check while building
- Contract records cannot be deleted, so each run adds two. One run a day is enough, as for path 2.

AI label: no model.
