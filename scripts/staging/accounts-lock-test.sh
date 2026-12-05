#!/usr/bin/env bash
# TEAM-1 C1: automated check of accounts-lock.sql against the local seeded database (CI `db` job). Dry runs only, so
# the seed accounts the later steps and jobs use are unchanged; the last check proves that.
#   (1) with both secrets: exit 0, every seed-password account banned, opsbs and assistbs «own password», then rolled back
#   (2) without secrets: exit 0, opsbs and assistbs banned too (fail closed)
#   (3) a secret shorter than 12 characters: non-zero exit, nothing committed
#   (4) after (1)–(3): the database is as before (bans, seed passwords, sessions, refresh tokens)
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

out="$(DB_URL="$DB_URL" APPLY=false STAGING_SMOKE_PW_OPSBS="$pw1" STAGING_SMOKE_PW_ASSISTBS="$pw2" "$HERE/accounts-lock.sh")" \
  || fail "(1) dry run with both secrets failed"
grep -Eq '^ *opsbs\.test +\|.*\| own password *$' <<<"$out" || fail "(1) opsbs.test is not «own password»"
grep -Eq '^ *assistbs\.test +\|.*\| own password *$' <<<"$out" || fail "(1) assistbs.test is not «own password»"
grep -Eq '^ *admin\.test +\|.*\| banned *$' <<<"$out" || fail "(1) admin.test is not banned"
grep -q 'dry run, rolled back' <<<"$out" || fail "(1) no rollback line"
echo "accounts-lock-test (1) ok: seed-password accounts banned, opsbs and assistbs keep their own password"

out="$(DB_URL="$DB_URL" APPLY=false STAGING_SMOKE_PW_OPSBS= STAGING_SMOKE_PW_ASSISTBS= "$HERE/accounts-lock.sh")" \
  || fail "(2) dry run without secrets failed"
grep -Eq '^ *opsbs\.test +\|.*\| banned *$' <<<"$out" || fail "(2) opsbs.test without secret is not banned"
grep -Eq '^ *assistbs\.test +\|.*\| banned *$' <<<"$out" || fail "(2) assistbs.test without secret is not banned"
echo "accounts-lock-test (2) ok: without a secret opsbs and assistbs are banned too"

if DB_URL="$DB_URL" APPLY=true STAGING_SMOKE_PW_OPSBS=short "$HERE/accounts-lock.sh" > /dev/null 2>&1; then
  fail "(3) a secret shorter than 12 characters was accepted"
fi
echo "accounts-lock-test (3) ok: a short secret fails the run"

after="$(psql "$DB_URL" -X -At -c "$STATE")"
[ "$before" = "$after" ] || fail "(4) database changed: before $before, after $after (banned/seed/sessions/tokens)"
echo "accounts-lock-test (4) ok: nothing committed ($after banned/seed/sessions/tokens)"
