#!/usr/bin/env bash
# TEAM-1 C1: lock every navora.test account that still accepts the public seed password (accounts-lock.sql).
#
# Usage: DB_URL=... APPLY=true|false [STAGING_SMOKE_PW_OPSBS=...] [STAGING_SMOKE_PW_ASSISTBS=...] \
#          [STAGING_SMOKE_PW_ADMINBS=...] [STAGING_SMOKE_PW_KUNDE2BS=...] accounts-lock.sh
#   APPLY=false (default): dry run, every change and check runs and is rolled back.
#   APPLY=true: commit. Used only by .github/workflows/staging-accounts.yml against navora-staging.
# The passwords stay in the environment; the SQL reads them with \getenv and sends them only as bind parameters.
# Needs psql 16 or later (\getenv, \bind).
set -euo pipefail
: "${DB_URL:?DB_URL is required}"
APPLY="${APPLY:-false}"
case "$APPLY" in true|false) ;; *) echo "accounts-lock: APPLY must be true or false" >&2; exit 2 ;; esac
# Only scripts/staging/accounts-lock-test.sh (local seed in CI) sets this; the staging workflow never does.
LOCAL_SEED="${ACCOUNTS_LOCK_LOCAL_SEED:-false}"
case "$LOCAL_SEED" in true|false) ;; *) echo "accounts-lock: ACCOUNTS_LOCK_LOCAL_SEED must be true or false" >&2; exit 2 ;; esac

major="$(psql --version | sed -E 's/^[^0-9]*([0-9]+).*/\1/')"
if [ "${major:-0}" -lt 16 ]; then
  echo "accounts-lock: psql $major is too old; \\bind needs psql 16 or later" >&2
  exit 2
fi

# TEAM-1-F2: staging-smoke signs in with the secret's value after JavaScript `.trim()` (tests/staging-smoke/target.ts
# teamFlowAccounts), and treats a blank secret as missing. The lock sets exactly that value; the same `.trim()` is
# applied here by Node (preinstalled on the runner and in CI), so both sides use one definition of whitespace. Only
# yes/no is printed, never a value or its length. This is not what broke path 23 (staging-smoke 47609359235,
# 47609376041): that was the quoted `\bind :'pw_…'` in accounts-lock.sql (review 7452806071 on #2248).
trimmed() { V="$1" node -e 'process.stdout.write((process.env.V ?? "").trim())'; }
command -v node > /dev/null || { echo "accounts-lock: node is needed to trim the secrets as staging-smoke does" >&2; exit 2; }
raw_opsbs="${STAGING_SMOKE_PW_OPSBS:-}"; raw_assistbs="${STAGING_SMOKE_PW_ASSISTBS:-}"; raw_adminbs="${STAGING_SMOKE_PW_ADMINBS:-}"
raw_kunde2bs="${STAGING_SMOKE_PW_KUNDE2BS:-}"; raw_ag1="${STAGING_SMOKE_PW_AG1:-}"
STAGING_SMOKE_PW_OPSBS="$(trimmed "$raw_opsbs")"; STAGING_SMOKE_PW_ASSISTBS="$(trimmed "$raw_assistbs")"
STAGING_SMOKE_PW_ADMINBS="$(trimmed "$raw_adminbs")"
STAGING_SMOKE_PW_KUNDE2BS="$(trimmed "$raw_kunde2bs")"; STAGING_SMOKE_PW_AG1="$(trimmed "$raw_ag1")"
ws_opsbs=no; [ "$STAGING_SMOKE_PW_OPSBS" = "$raw_opsbs" ] || ws_opsbs=yes
ws_assistbs=no; [ "$STAGING_SMOKE_PW_ASSISTBS" = "$raw_assistbs" ] || ws_assistbs=yes
ws_adminbs=no; [ "$STAGING_SMOKE_PW_ADMINBS" = "$raw_adminbs" ] || ws_adminbs=yes
ws_kunde2bs=no; [ "$STAGING_SMOKE_PW_KUNDE2BS" = "$raw_kunde2bs" ] || ws_kunde2bs=yes
ws_ag1=no; [ "$STAGING_SMOKE_PW_AG1" = "$raw_ag1" ] || ws_ag1=yes
unset raw_opsbs raw_assistbs raw_adminbs raw_kunde2bs raw_ag1
has_opsbs=false; [ -n "$STAGING_SMOKE_PW_OPSBS" ] && has_opsbs=true
has_assistbs=false; [ -n "$STAGING_SMOKE_PW_ASSISTBS" ] && has_assistbs=true
has_adminbs=false; [ -n "$STAGING_SMOKE_PW_ADMINBS" ] && has_adminbs=true
has_kunde2bs=false; [ -n "$STAGING_SMOKE_PW_KUNDE2BS" ] && has_kunde2bs=true
has_ag1=false; [ -n "$STAGING_SMOKE_PW_AG1" ] && has_ag1=true
export STAGING_SMOKE_PW_OPSBS STAGING_SMOKE_PW_ASSISTBS STAGING_SMOKE_PW_ADMINBS STAGING_SMOKE_PW_KUNDE2BS STAGING_SMOKE_PW_AG1

# TEAM-1-F2: test hook. accounts-lock-test.sh passes a check file that runs inside the transaction, before the rollback,
# and compares the stored hash with the expected value in plain SQL, i.e. independently of the \bind path it tests.
# Allowed only for a dry run against the local seed, so it can never run in the staging workflow or next to a commit.
verify=()
if [ -n "${ACCOUNTS_LOCK_VERIFY_SQL:-}" ]; then
  if [ "$APPLY" != false ] || [ "$LOCAL_SEED" != true ]; then
    echo "accounts-lock: ACCOUNTS_LOCK_VERIFY_SQL is allowed only with APPLY=false and ACCOUNTS_LOCK_LOCAL_SEED=true" >&2
    exit 2
  fi
  verify=(-v verify_sql="$ACCOUNTS_LOCK_VERIFY_SQL")
fi

echo "accounts-lock: apply=$APPLY, local_seed=$LOCAL_SEED, opsbs secret present=$has_opsbs (surrounding whitespace removed: $ws_opsbs), assistbs secret present=$has_assistbs (surrounding whitespace removed: $ws_assistbs), adminbs secret present=$has_adminbs (surrounding whitespace removed: $ws_adminbs), kunde2bs secret present=$has_kunde2bs (surrounding whitespace removed: $ws_kunde2bs), ag1 secret present=$has_ag1 (surrounding whitespace removed: $ws_ag1)"
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -v apply="$APPLY" -v has_opsbs="$has_opsbs" -v has_assistbs="$has_assistbs" -v has_adminbs="$has_adminbs" -v has_kunde2bs="$has_kunde2bs" -v has_ag1="$has_ag1" \
  -v local_seed="$LOCAL_SEED" "${verify[@]}" \
  -f "$(dirname "$0")/accounts-lock.sql"
