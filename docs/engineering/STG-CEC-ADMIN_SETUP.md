# STG-CEC-ADMIN: administrator account of Testorganisation S on staging

Status: PLANNED (`eng` 2026-12-15, asked by `po` 22:39). Nothing here has been done yet, and nobody has to act before `po` asks.

**Why:** the smoke path of CONTRACT-END-COVER needs someone who may record a contract end. Testorganisation S has no administrator on staging.

| Step | Who | What |
|---|---|---|
| 1 | Founder | Supabase, project **`navora-staging`** → Authentication → Users → «Add user». E-mail `adminbs.test@navora.test`, a **generated password from the password manager** (never the public local one), «Auto Confirm User» on. |
| 2 | Founder | GitHub, repository → Settings → Secrets and variables → Actions → new repository secret `STAGING_SMOKE_PW_ADMINBS` with the same password. Never in a chat, issue or document. |
| 3 | `eng`, only after `po` names it in a contract | Gives the account the role `admin` in Testorganisation S on `navora-staging` with the statement below. |
| 4 | `eng` | Own PR: the new path, its precondition (missing secret: the path is left out by name) and its tests. The path switches team admission on and off itself and removes the contract end again. |

```sql
-- navora-staging only. Repeatable; does nothing if the account of step 1 does not exist.
insert into public.organization_memberships (organization_id, user_id, role)
select '00000000-0000-4000-b000-000000000019', u.id, 'admin'
from auth.users u where u.email = 'adminbs.test@navora.test'
on conflict do nothing;
```

**Check after step 3:** the account signs in on staging and sees «Aufnahme durch das Team» on `/admin`.

**Open for `po`:** today the seed gives this organisation no administrator on purpose (pgTAP 126, G-b: the team's own switch). An administrator on staging does not change the seed, but staging then differs from it.

**Way back:** delete the membership row, then the user; remove the secret. Synthetic data only.
