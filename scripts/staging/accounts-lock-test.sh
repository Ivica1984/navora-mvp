#!/usr/bin/env bash
# TEAM-1 C1: automated check of accounts-lock.sql against the local seeded database (CI `db` job). Dry runs only, so
# the seed accounts the later steps and jobs use are unchanged; the last check proves that.
#   (1) with both secrets: exit 0, every seed-password account banned, opsbs and assistbs «own password», then rolled back
#   (2) without secrets: exit 0, opsbs and assistbs banned too (fail closed)
#   (3) a secret shorter than 12 characters: non-zero exit, nothing committed
#   (4) without ACCOUNTS_LOCK_LOCAL_SEED: the keep-list guard aborts (the smoke accounts accept the seed password
#       locally), non-zero exit, nothing committed — the staging workflow never sets the flag
#   (5) after all other cases: the database is as before (bans, seed passwords, sessions, refresh tokens)
#   (6) TEAM-1-F2: whitespace around a secret is removed before it is set (as staging-smoke trims it)
#   (7) TEAM-1-F2 root cause: the stored password is exactly the secret, checked in plain SQL independently of \bind
#       (accounts-lock-verify.sql), also with quote, backslash, colon, dollar and space in it; an 11-character secret
#       fails the 12-character minimum
#   (8) STG-CEC-ADMIN: without its secret adminbs.test is not created and kolleginbs.test is banned; a short secret or an
#       e-mail held by another account creates nothing; with it both accounts exist with exactly that password
#   (9) STG-CEC-ADMIN: accounts-create-cec.sql writes the same rows for kolleginbs.test as the seed, changes nothing when
#       run again, refuses an organisation that is not a simulation, and leaves an existing account as it is
#   (10) READ-COST-3 R1: kunde2bs.test, its client account and home are created only with STAGING_SMOKE_PW_KUNDE2BS,
#       accept exactly that password, are written once, and wrong preconditions are refused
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
  || '/' || (select count(*) from auth.users) || '/' || (select count(*) from public.organization_memberships)
  from auth.users"
[ "$(psql "$DB_URL" -X -At -c "select count(*) from auth.users where email = 'adminbs.test@navora.test'")" = 0 ] \
  || { echo "::error title=accounts-lock-test::adminbs.test already exists before the test"; exit 1; }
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

# (8) STG-CEC-ADMIN. The synthetic password is checked in plain SQL through the hook, not via \bind.
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
cat > "$tmp/verify8.sql" <<'SQL'
\getenv exp_adminbs ACCOUNTS_LOCK_EXPECT_ADMINBS
select count(*) = 2 and bool_and(encrypted_password = extensions.crypt(:'exp_adminbs', encrypted_password)) as v_exact
  from auth.users where email in ('adminbs.test@navora.test', 'kolleginbs.test@navora.test') \gset
select string_agg(m.role || '@' || o.simulation, ',') as v_role, count(*) filter (where exists (
         select 1 from public.team_memberships t where t.user_id = m.user_id)) as v_teams
  from public.organization_memberships m join public.organizations o on o.id = m.organization_id
 where m.user_id = (select id from auth.users where email = 'adminbs.test@navora.test') \gset
\echo 'accounts-lock-verify: cec exact=' :v_exact ' admin role=' :v_role ' admin teams=' :v_teams
SQL
pw5="ci-$(openssl rand -hex 8) a'b\\c:d\$e\"f"
out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_ADMINBS="$pw5" \
  ACCOUNTS_LOCK_VERIFY_SQL="$tmp/verify8.sql" ACCOUNTS_LOCK_EXPECT_ADMINBS="$pw5" "$HERE/accounts-lock.sh")" \
  || fail "(8) dry run with the adminbs secret failed"
grep -Eq '^ *adminbs\.test +\| new +\|.*\| own password *$' <<<"$out" || fail "(8) adminbs.test is not created with its own password"
grep -Eq '^ *kolleginbs\.test +\|.*\| own password *$' <<<"$out" || fail "(8) kolleginbs.test is not «own password»"
grep -q 'accounts-lock-verify: cec exact= t  admin role= admin@true  admin teams= 0' <<<"$out" \
  || fail "(8) wrong password, role or team ($(grep 'accounts-lock-verify:' <<<"$out" || echo 'no verify line'))"
out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_ADMINBS= "$HERE/accounts-lock.sh")" \
  || fail "(8) dry run without the adminbs secret failed"
if grep -q 'adminbs\.test' <<<"$out"; then fail "(8) adminbs.test is created without its secret"; fi
grep -Eq '^ *kolleginbs\.test +\|.*\| banned *$' <<<"$out" || fail "(8) kolleginbs.test without secret is not banned"
if out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=true STAGING_SMOKE_PW_ADMINBS="ci-12345678" "$HERE/accounts-lock.sh" 2>&1)"; then
  fail "(8) an 11-character adminbs secret was accepted"
fi
grep -q 'the adminbs secret is shorter than 12 characters' <<<"$out" || fail "(8) refused, but not by the length check"
echo "accounts-lock-test (8) ok: the two accounts exist only with their secret and accept exactly that password"

# (9) The create file alone, in one rolled-back transaction: the seed's kolleginbs.test is the expected result.
cat > "$tmp/create9.sql" <<'SQL'
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
begin;
create temp view snap as
select jsonb_build_object(
  'user', (select to_jsonb(x) - '{encrypted_password,email_confirmed_at,confirmed_at,created_at,updated_at}'::text[] from auth.users x where x.id = u.id),
  'identity', (select jsonb_agg(to_jsonb(x) - '{last_sign_in_at,created_at,updated_at}'::text[]) from auth.identities x where x.user_id = u.id),
  'org', (select jsonb_agg(to_jsonb(x) - 'created_at') from public.organization_memberships x where x.user_id = u.id),
  'team', (select jsonb_agg(to_jsonb(x) - 'created_at') from public.team_memberships x where x.user_id = u.id),
  'profile', (select jsonb_agg(to_jsonb(x) - '{id,created_at,updated_at}'::text[]) from public.member_profiles x where x.user_id = u.id),
  'evidence', (select jsonb_agg(to_jsonb(x) - '{id,seq,created_at}'::text[] order by x.requirement) from public.member_qualification_evidence x where x.user_id = u.id)) as s
from auth.users u where u.email = 'kolleginbs.test@navora.test';
create temp table seeded as select s from snap;
set local session_replication_role = replica;  -- the evidence is append-only for everyone; this delete is rolled back
delete from public.member_qualification_evidence where user_id = '00000000-0000-4000-a000-0000000009ec';
delete from public.member_profiles where user_id = '00000000-0000-4000-a000-0000000009ec';
delete from public.team_memberships where user_id = '00000000-0000-4000-a000-0000000009ec';
delete from public.organization_memberships where user_id = '00000000-0000-4000-a000-0000000009ec';
delete from auth.identities where user_id = '00000000-0000-4000-a000-0000000009ec';
delete from auth.users where id = '00000000-0000-4000-a000-0000000009ec';
set local session_replication_role = origin;
select 'gone=' || (select count(*) from snap);
\i :create_sql
select 'same_as_seed=' || ((select s from snap) = (select s from seeded));
select 'no_password=' || bool_and(encrypted_password = '') from auth.users where email in ('adminbs.test@navora.test', 'kolleginbs.test@navora.test');
-- Left as it is: a membership removed later is not restored by the next run.
delete from public.team_memberships where user_id = '00000000-0000-4000-a000-0000000009ec';
create temp table counts as select (select count(*) from auth.users) u, (select count(*) from auth.identities) i,
  (select count(*) from public.organization_memberships) o, (select count(*) from public.team_memberships) t, (select count(*) from public.member_qualification_evidence) e;
\i :create_sql
select 'second_run_unchanged=' || (c = row((select count(*) from auth.users), (select count(*) from auth.identities),
  (select count(*) from public.organization_memberships), (select count(*) from public.team_memberships), (select count(*) from public.member_qualification_evidence))::record) from counts c;
rollback;
SQL
create="$(cd "$HERE" && pwd)/accounts-create-cec.sql"
out="$(psql "$DB_URL" -X -v create_sql="$create" -f "$tmp/create9.sql")" || fail "(9) the create file failed"
for want in gone=0 same_as_seed=true no_password=true second_run_unchanged=true; do
  grep -q "$want" <<<"$out" || fail "(9) expected $want, got: $(tr -s ' \n' ' ' <<<"$out")"
done
refused() { # $1 statement that spoils the precondition, $2 expected message
  local o
  if o="$(psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c 'begin' -c "$1" -f "$create" 2>&1)"; then fail "(9) not refused: $2"; fi
  grep -q "$2" <<<"$o" || fail "(9) refused for another reason than «$2»: $o"
}
refused "update public.organizations set simulation = false where id = '00000000-0000-4000-b000-000000000019'" 'not a simulation'
refused "update auth.users set email = 'adminbs.test@navora.test' where email = 'admin.test@navora.test'" 'belongs to another account'
echo "accounts-lock-test (9) ok: same rows as the seed, a second run changes nothing, wrong preconditions are refused"

# (10) READ-COST-3 R1: kunde2bs.test with its client account and home exists only with its secret, with exactly that
# password; the create file alone writes the rows once, a second run changes nothing, wrong preconditions are refused.
[ "$(psql "$DB_URL" -X -At -c "select count(*) from auth.users where email = 'kunde2bs.test@navora.test'")" = 0 ] \
  || fail "(10) kunde2bs.test already exists before the test"
cat > "$tmp/verify10.sql" <<'SQL'
\getenv exp_kunde2bs ACCOUNTS_LOCK_EXPECT_KUNDE2BS
select count(*) = 1 and bool_and(encrypted_password = extensions.crypt(:'exp_kunde2bs', encrypted_password)) as v_exact
  from auth.users where email = 'kunde2bs.test@navora.test' \gset
select (select count(*) from public.client_account_members m join public.client_accounts c on c.id = m.client_account_id
         where m.user_id = u.id and c.client_kind = 'home' and c.organization_id = '00000000-0000-4000-b000-000000000019') as v_client,
       (select string_agg(im.role || '@' || i.simulation || '@' || (i.id = c.institution_id), ',')
          from public.institution_members im join public.institutions i on i.id = im.institution_id
          join public.client_accounts c on c.id = '00000000-0000-4000-a000-0000000003d1'
         where im.user_id = u.id) as v_home,
       (select count(*) from public.client_shift_plans where client_account_id = '00000000-0000-4000-a000-0000000003d1') as v_plans,
       (select count(*) from public.organization_memberships where user_id = u.id) as v_org
  from auth.users u where u.email = 'kunde2bs.test@navora.test' \gset
\echo 'accounts-lock-verify: r1 exact=' :v_exact ' client=' :v_client ' home=' :v_home ' plans=' :v_plans ' org=' :v_org
SQL
pw10="ci-$(openssl rand -hex 8) a'b\\c:d\$e\"f"
out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_KUNDE2BS="$pw10" \
  ACCOUNTS_LOCK_VERIFY_SQL="$tmp/verify10.sql" ACCOUNTS_LOCK_EXPECT_KUNDE2BS="$pw10" "$HERE/accounts-lock.sh")" \
  || fail "(10) dry run with the kunde2bs secret failed"
grep -Eq '^ *kunde2bs\.test +\| new +\|.*\| own password *$' <<<"$out" || fail "(10) kunde2bs.test is not created with its own password"
grep -q 'accounts-lock-verify: r1 exact= t  client= 1  home= lead@true@true  plans= 3  org= 0' <<<"$out" \
  || fail "(10) wrong password, client account or home ($(grep 'accounts-lock-verify:' <<<"$out" || echo 'no verify line'))"
out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_KUNDE2BS= "$HERE/accounts-lock.sh")" \
  || fail "(10) dry run without the kunde2bs secret failed"
if grep -q 'kunde2bs\.test' <<<"$out"; then fail "(10) kunde2bs.test is created without its secret"; fi
if out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=true STAGING_SMOKE_PW_KUNDE2BS="ci-12345678" "$HERE/accounts-lock.sh" 2>&1)"; then
  fail "(10) an 11-character kunde2bs secret was accepted"
fi
grep -q 'the kunde2bs secret is shorter than 12 characters' <<<"$out" || fail "(10) refused, but not by the length check"
cat > "$tmp/create10.sql" <<'SQL'
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
begin;
\i :create_sql
select 'no_password=' || bool_and(encrypted_password = '') from auth.users where email = 'kunde2bs.test@navora.test';
create temp table counts as select (select count(*) from auth.users) u, (select count(*) from public.client_accounts) c,
  (select count(*) from public.institutions) i, (select count(*) from public.institution_members) m, (select count(*) from public.client_shift_plans) p;
\i :create_sql
select 'second_run_unchanged=' || (k = row((select count(*) from auth.users), (select count(*) from public.client_accounts),
  (select count(*) from public.institutions), (select count(*) from public.institution_members), (select count(*) from public.client_shift_plans))::record) from counts k;
rollback;
SQL
create_r1="$(cd "$HERE" && pwd)/accounts-create-r1.sql"
out="$(psql "$DB_URL" -X -v create_sql="$create_r1" -f "$tmp/create10.sql")" || fail "(10) the create file failed"
for want in no_password=true second_run_unchanged=true; do
  grep -q "$want" <<<"$out" || fail "(10) expected $want, got: $(tr -s ' \n' ' ' <<<"$out")"
done
refused_r1() { # $1 statement that spoils the precondition, $2 expected message
  local o
  if o="$(psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c 'begin' -c "$1" -f "$create_r1" 2>&1)"; then fail "(10) not refused: $2"; fi
  grep -q "$2" <<<"$o" || fail "(10) refused for another reason than «$2»: $o"
}
refused_r1 "update public.organizations set simulation = false where id = '00000000-0000-4000-b000-000000000019'" 'not a simulation'
refused_r1 "update auth.users set email = 'kunde2bs.test@navora.test' where email = 'admin.test@navora.test'" 'belongs to another account'
refused_r1 "insert into public.institutions (id, display_name, kind, simulation) values ('00000000-0000-4000-a000-0000000004d1', 'Belegt (synthetisch)', 'home', true)" 'already used'
echo "accounts-lock-test (10) ok: kunde2bs.test, its client account and home only with the secret; once; wrong preconditions refused"

# (11) AG-1 S6: with STAGING_SMOKE_PW_AG1 the three client accounts per kind accept exactly that password (in the local
# seed they exist already, so the create file leaves them as they are); without it they are banned; a short secret
# fails; the create file alone builds the same rows as the seed (after a rolled-back delete) and a second run changes
# nothing; wrong preconditions are refused.
cat > "$tmp/verify11.sql" <<'SQL'
\getenv exp_ag1 ACCOUNTS_LOCK_EXPECT_AG1
select count(*) = 3 and bool_and(encrypted_password = extensions.crypt(:'exp_ag1', encrypted_password)) as v_exact
  from auth.users where email in ('privatbs.test@navora.test', 'spitalbs.test@navora.test', 'heimkundebs.test@navora.test') \gset
select string_agg(split_part(u.email, '@', 1) || '=' || c.client_kind, ',' order by u.email) as v_kinds,
       count(*) filter (where exists (select 1 from public.organization_memberships o where o.user_id = u.id)
                           or exists (select 1 from public.institution_members i where i.user_id = u.id)) as v_staff
  from auth.users u join public.client_account_members m on m.user_id = u.id join public.client_accounts c on c.id = m.client_account_id
 where u.email in ('privatbs.test@navora.test', 'spitalbs.test@navora.test', 'heimkundebs.test@navora.test') \gset
\echo 'accounts-lock-verify: ag1 exact=' :v_exact ' kinds=' :v_kinds ' staff=' :v_staff
SQL
pw11="ci-$(openssl rand -hex 8) a'b\\c:d\$e\"f"
out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_AG1="$pw11" \
  ACCOUNTS_LOCK_VERIFY_SQL="$tmp/verify11.sql" ACCOUNTS_LOCK_EXPECT_AG1="$pw11" "$HERE/accounts-lock.sh")" \
  || fail "(11) dry run with the ag1 secret failed"
for a in privatbs spitalbs heimkundebs; do
  grep -Eq "^ *$a\\.test +\\|.*\\| own password *\$" <<<"$out" || fail "(11) $a.test is not «own password»"
done
grep -q 'accounts-lock-verify: ag1 exact= t  kinds= heimkundebs.test=home,privatbs.test=household,spitalbs.test=hospital_ward  staff= 0' <<<"$out" \
  || fail "(11) wrong password, kind or role ($(grep 'accounts-lock-verify:' <<<"$out" || echo 'no verify line'))"
out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=false STAGING_SMOKE_PW_AG1= "$HERE/accounts-lock.sh")" \
  || fail "(11) dry run without the ag1 secret failed"
for a in privatbs spitalbs heimkundebs; do
  grep -Eq "^ *$a\\.test +\\|.*\\| banned *\$" <<<"$out" || fail "(11) $a.test without the ag1 secret is not banned"
done
if out="$(DB_URL="$DB_URL" ACCOUNTS_LOCK_LOCAL_SEED=true APPLY=true STAGING_SMOKE_PW_AG1="ci-12345678" "$HERE/accounts-lock.sh" 2>&1)"; then
  fail "(11) an 11-character ag1 secret was accepted"
fi
grep -q 'the ag1 secret is shorter than 12 characters' <<<"$out" || fail "(11) refused, but not by the length check"
cat > "$tmp/create11.sql" <<'SQL'
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
begin;
create temp view snap as
select jsonb_agg(jsonb_build_object(
  'user', (select to_jsonb(x) - '{encrypted_password,email_confirmed_at,confirmed_at,created_at,updated_at,instance_id}'::text[] from auth.users x where x.id = u.id),
  'identity', (select jsonb_agg(to_jsonb(x) - '{last_sign_in_at,created_at,updated_at}'::text[]) from auth.identities x where x.user_id = u.id),
  'client', (select jsonb_agg(to_jsonb(c) - '{created_at,updated_at}'::text[]) from public.client_account_members m
              join public.client_accounts c on c.id = m.client_account_id where m.user_id = u.id)) order by u.email) as s
from auth.users u where u.email in ('privatbs.test@navora.test', 'spitalbs.test@navora.test', 'heimkundebs.test@navora.test');
create temp table seeded as select s from snap;
set local session_replication_role = replica;  -- rolled back; removes the seed rows so the create file builds them again
delete from public.client_account_members where user_id in ('00000000-0000-4000-a000-00000000a101', '00000000-0000-4000-a000-00000000a102', '00000000-0000-4000-a000-00000000a103');
delete from public.client_accounts where id in ('00000000-0000-4000-a000-00000000a121', '00000000-0000-4000-a000-00000000a122', '00000000-0000-4000-a000-00000000a123');
delete from auth.identities where user_id in ('00000000-0000-4000-a000-00000000a101', '00000000-0000-4000-a000-00000000a102', '00000000-0000-4000-a000-00000000a103');
delete from auth.users where id in ('00000000-0000-4000-a000-00000000a101', '00000000-0000-4000-a000-00000000a102', '00000000-0000-4000-a000-00000000a103');
set local session_replication_role = origin;
select 'gone=' || coalesce(jsonb_array_length((select s from snap)), 0);
\i :create_sql
select 'same_as_seed=' || ((select s from snap) = (select s from seeded));
select 'no_password=' || bool_and(encrypted_password = '') from auth.users where email in ('privatbs.test@navora.test', 'spitalbs.test@navora.test', 'heimkundebs.test@navora.test');
create temp table counts as select (select count(*) from auth.users) u, (select count(*) from public.client_accounts) c,
  (select count(*) from public.client_account_members) m;
\i :create_sql
select 'second_run_unchanged=' || (k = row((select count(*) from auth.users), (select count(*) from public.client_accounts),
  (select count(*) from public.client_account_members))::record) from counts k;
rollback;
SQL
create_ag1="$(cd "$HERE" && pwd)/accounts-create-ag1.sql"
out="$(psql "$DB_URL" -X -v create_sql="$create_ag1" -f "$tmp/create11.sql")" || fail "(11) the create file failed"
for want in gone=0 same_as_seed=true no_password=true second_run_unchanged=true; do
  grep -q "$want" <<<"$out" || fail "(11) expected $want, got: $(tr -s ' \n' ' ' <<<"$out")"
done
refused_ag1() { # $1 statement that spoils the precondition, $2 expected message
  local o
  if o="$(psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c 'begin' -c "$1" -f "$create_ag1" 2>&1)"; then fail "(11) not refused: $2"; fi
  grep -q "$2" <<<"$o" || fail "(11) refused for another reason than «$2»: $o"
}
refused_ag1 "update public.organizations set simulation = false where id = '00000000-0000-4000-b000-000000000019'" 'not a simulation'
refused_ag1 "update auth.users set email = 'privatbs-alt.test@navora.test' where id = '00000000-0000-4000-a000-00000000a101'; update auth.users set email = 'privatbs.test@navora.test' where email = 'admin.test@navora.test'" 'belongs to another account'
echo "accounts-lock-test (11) ok: the three AG-1 client accounts only with their secret; same rows as the seed; once; wrong preconditions refused"

after="$(psql "$DB_URL" -X -At -c "$STATE")"
[ "$before" = "$after" ] || fail "(5) database changed: before $before, after $after (banned/seed/sessions/tokens/users/memberships)"
echo "accounts-lock-test (5) ok: nothing committed ($after banned/seed/sessions/tokens/users/memberships)"
