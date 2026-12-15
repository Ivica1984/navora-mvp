# STG-CEC-ADMIN: test accounts for the contract-end path on staging

By `eng`, 2026-12-15 23:35 CET, at the request of `po` ([#2655](https://github.com/Ivica1984/navora-mvp/pull/2655)). Status: PLANNED, nothing built, nothing created. The founder has nothing to do yet.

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

## To check while building
- A third person in Testteam Basel could change what the planning paths 24 to 26 expect. If so, she gets her own Basel team.
- Contract records cannot be deleted, so each run adds two. One run a day is enough, as for path 2.

AI label: no model.
