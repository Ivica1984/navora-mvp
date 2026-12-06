#!/usr/bin/env bash
# TEAM-1 C1: automated check of accounts-lock.sql against the local seeded database (CI `db` job). Dry runs only, so
# the seed accounts the later steps and jobs use are unchanged; the last check proves that.
#   (1) with both secrets: exit 0, every seed-password account banned, opsbs and assistbs «own password», then rolled back
#   (2) without secrets: exit 0, opsbs and assistbs banned too (fail closed)
#   (3) a secret shorter than 12 characters: non-zero exit, nothing committed
#   (4) without ACCOUNTS_LOCK_LOCAL_SEED: the keep-list guard aborts (the smoke accounts accept the seed password
#       locally), non-zero exit, nothing committed — the staging workflow never sets the flag
#   (5) after (1)–(4), (6) and (7): the database is as before (bans, seed passwords, sessions, refresh tokens)
#   (6) TEAM-1-F2: whitespace around a secret is removed before it is set (as staging-smoke trims it)
#   (7) TEAM-1-F2 root cause: the stored password is exactly the secret, checked in plain SQL independently of \bind
#       (accounts-lock-verify.sql), also with quote, backslash, colon, dollar and space in it; an 11-character secret
#       fails the 12-character minimum
# (1)–(3) set ACCOUNTS_LOCK_LOCAL_SEED=true: in the local seed every account, the smoke accounts included, has the seed
# password, which navora-staging no longer has for the keep-list.
# Usage: DB_URL=... accounts-lock-test.sh
set -euo pipefail
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
HERE="$(dirname "$0")"
STATE="select count(*) filter (where banned_until is not null and banned_until > now())
  || '/' || count(*) filter (where case when encrypted_password like '\$2%'
       then encrypted_password = extensions.crypt('navora-local-only', encrypted_password) else false end)
  || '/' || (select count(*) from auth.sessions) || '/' || (select count(*) from auth.refresh_tokens)
  from auth.users"
before="$(psql "$DB_URL" -X -At -c "$STATE")"
fail() { echo "::error title=accounts-lock-test::$1"; exit 1; }
# Synthetic, random per run, never a real password.
pw1="ci-$(openssl rand -hex 12)"; pw2="ci-$(openssl rand -hex 12)"

out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_OPSBS="$pw1" STAGING_SMOKE_PW_ASSISTBS="$pw2" "$HERE/accounts-lock.sh")" \
  || fail "(1) dry run with both secrets failed"
grep -Eq '^ *opsbs\.test +\|.*\| own password *$' <<<"$out" || fail "(1) opsbs.test is not «own password»"
grep -Eq '^ *assistbs\.test +\|.*\| own password *$' <<<"$out" || fail "(1) assistbs.test is not «own password»"
grep -Eq '^ *admin\.test +\|.*\| banned *$' <<<"$out" || fail "(1) admin.test is not banned"
grep -q 'dry run, rolled back' <<<"$out" || fail "(1) no rollback line"
echo "accounts-lock-test (1) ok: seed-password accounts banned, opsbs and assistbs keep their own password"

out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_OPSBS= STAGING_SMOKE_PW_ASSISTBS= "$HERE/accounts-lock.sh")" \
  || fail "(2) dry run without secrets failed"
grep -Eq '^ *opsbs\.test +\|.*\| banned *$' <<<"$out" || fail "(2) opsbs.test without secret is not banned"
grep -Eq '^ *assistbs\.test +\|.*\| banned *$' <<<"$out" || fail "(2) assistbs.test without secret is not banned"
echo "accounts-lock-test (2) ok: without a secret opsbs and assistbs are banned too"

if DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=true STAGING_SMOKE_PW_OPSBS=short "$HERE/accounts-lock.sh" > /dev/null 2>&1; then
  fail "(3) a secret shorter than 12 characters was accepted"
fi
echo "accounts-lock-test (3) ok: a short secret fails the run"

if out="$(DB_URL="$DB_URL" APPLY=false STAGING_SMOKE_PW_OPSBS="$pw1" "$HERE/accounts-lock.sh" 2>&1)"; then
  fail "(4) without the local-seed flag the run banned keep-list accounts"
fi
grep -q 'keep-list account(s) still accept the seed password' <<<"$out" || fail "(4) aborted, but not by the keep-list guard"
echo "accounts-lock-test (4) ok: the keep-list guard aborts before a smoke account is banned"

# (6) TEAM-1-F2: a secret with surrounding whitespace (a line break copied into the repository secret) is set without
# it, exactly as staging-smoke signs in (target.ts teamFlowAccounts: `.trim()`). Before the fix the raw value was set,
# so navora-staging refused every sign-in of path 23 (staging-smoke 47609359235 and 47609376041: «Invalid login
# credentials» for opsbs.test, after a fresh staging-accounts run 47613165447). The SQL's own check then proves the
# account accepts the trimmed value; the script names the normalisation (yes/no only, never a value).
out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_OPSBS=" $pw1"$'\n' STAGING_SMOKE_PW_ASSISTBS="$pw2"$'\t\n' "$HERE/accounts-lock.sh")" \
  || fail "(6) dry run with whitespace around the secrets failed"
grep -q 'opsbs secret present=true (surrounding whitespace removed: yes), assistbs secret present=true (surrounding whitespace removed: yes)' <<<"$out" \
  || fail "(6) the surrounding whitespace of the secrets is not removed before the password is set"
grep -Eq '^ *opsbs\.test +\|.*\| own password *$' <<<"$out" || fail "(6) opsbs.test is not «own password»"
if DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_OPSBS=$' \n ' STAGING_SMOKE_PW_ASSISTBS="$pw2" "$HERE/accounts-lock.sh" 2>/dev/null \
  | grep -q 'opsbs secret present=true'; then
  fail "(6) a whitespace-only secret counts as present (staging-smoke reads it as missing)"
fi
echo "accounts-lock-test (6) ok: the password set is the trimmed secret staging-smoke signs in with"

# (7) TEAM-1-F2 root cause (review 7452806071 on #2248): `\bind :'pw_opsbs'` bound the secret wrapped in single
# quotes, so navora-staging stored «'<secret>'» and refused the sign-in of path 23, while the script's own check (same
# \bind) passed. This case checks the stored hash in plain SQL, not via \bind, inside the dry-run transaction.
pw3="ci-$(openssl rand -hex 8) a'b\\c:d\$e\"f"; pw4="ci-$(openssl rand -hex 12)"
out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_OPSBS="$pw3" STAGING_SMOKE_PW_ASSISTBS="$pw4" \
  ACCOUNTS_LOCK_VERIFY_SQL="$(cd "$HERE" && pwd)/accounts-lock-verify.sql" ACCOUNTS_LOCK_EXPECT_OPSBS="$pw3" ACCOUNTS_LOCK_EXPECT_ASSISTBS="$pw4" \
  "$HERE/accounts-lock.sh")" || fail "(7) dry run with the verification hook failed"
grep -q 'accounts-lock-verify: opsbs exact= t  quoted= f  assistbs exact= t  quoted= f' <<<"$out" \
  || fail "(7) the stored password is not exactly the secret (independent check: $(grep 'accounts-lock-verify:' <<<"$out" || echo 'no verify line'))"
if DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_OPSBS="ci-$(openssl rand -hex 4)" "$HERE/accounts-lock.sh" > /dev/null 2>&1; then
  fail "(7) an 11-character secret passed the 12-character minimum"
fi
# The hook must be refused next to a commit before any connection (unreachable URL: nothing can be committed here).
if out="$(DB_URL=postgresql://hook-check.invalid/none ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=true ACCOUNTS_LOCK_VERIFY_SQL=/dev/null "$HERE/accounts-lock.sh" 2>&1)" \
  || ! grep -q 'ACCOUNTS_LOCK_VERIFY_SQL is allowed only with APPLY=false' <<<"$out"; then
  fail "(7) the verification hook was not refused next to APPLY=true"
fi
echo "accounts-lock-test (7) ok: the stored password is exactly the secret (checked without \\bind); 11 characters fail"

after="$(psql "$DB_URL" -X -At -c "$STATE")"
[ "$before" = "$after" ] || fail "(5) database changed: before $before, after $after (banned/seed/sessions/tokens)"
echo "accounts-lock-test (5) ok: nothing committed ($after banned/seed/sessions/tokens)"
