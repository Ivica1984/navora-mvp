#!/usr/bin/env bash
# TEAM-1 C1: lock every navora.test account that still accepts the public seed password (accounts-lock.sql).
#
# Usage: DB_URL=... APPLY=true|false [STAGING_SMOKE_PW_OPSBS=...] [STAGING_SMOKE_PW_ASSISTBS=...] accounts-lock.sh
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

has_opsbs=false; [ -n "${STAGING_SMOKE_PW_OPSBS:-}" ] && has_opsbs=true
has_assistbs=false; [ -n "${STAGING_SMOKE_PW_ASSISTBS:-}" ] && has_assistbs=true
export STAGING_SMOKE_PW_OPSBS="${STAGING_SMOKE_PW_OPSBS:-}" STAGING_SMOKE_PW_ASSISTBS="${STAGING_SMOKE_PW_ASSISTBS:-}"

echo "accounts-lock: apply=$APPLY, local_seed=$LOCAL_SEED, opsbs secret present=$has_opsbs, assistbs secret present=$has_assistbs"
psql "$DB_URL" -X -v ON_ERROR_STOP=1 -v apply="$APPLY" -v has_opsbs="$has_opsbs" -v has_assistbs="$has_assistbs" \
  -v local_seed="$LOCAL_SEED" \
  -f "$(dirname "$0")/accounts-lock.sql"
