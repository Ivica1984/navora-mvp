-- TEAM-1 C1 (brief docs/agents/briefs/TEAM-1.md; FE-086b (1); TEAM-0 inventory §5): no staging test account may sign in
-- with the seed password that is public in supabase/seed.sql.
--
-- Run only through scripts/staging/accounts-lock.sh (psql 16 or later, for \getenv and \bind). One transaction:
--   1. Every account `…@navora.test` whose bcrypt hash still accepts the seed password is banned
--      (auth.users.banned_until, a fixed far date, not 'infinity', which GoTrue cannot parse) and its open sessions and
--      refresh tokens are deleted, so an existing sign-in ends too. No auth.users row is deleted: memberships, audit
--      and history stay; the step is reversible with banned_until = null.
--   2. Exception: opsbs.test and assistbs.test get the founder's own password when the runner has the matching secret
--      (STAGING_SMOKE_PW_OPSBS, STAGING_SMOKE_PW_ASSISTBS) and stay unbanned. Without a secret they are banned like the
--      rest (fail closed). The password is read with \getenv and sent only as a bind parameter (\bind), so it is never
--      part of a statement text, a log line or this file. The argument is `\bind :pw_x`, never `\bind :'pw_x'`: in a
--      meta-command argument `:'var'` stays a quoted literal, which stored «'<secret>'» on navora-staging and made path
--      23 of staging-smoke fail to sign in (TEAM-1-F2; review 7452806071 on #2248; accounts-lock-test.sh case (7)).
--      STG-CEC-ADMIN: STAGING_SMOKE_PW_ADMINBS does the same for adminbs.test and kolleginbs.test (one secret for both,
--      as the two station accounts share one), and only then accounts-create-cec.sql creates them if they are missing.
--      Without the secret nothing is created, and an existing one of the two is banned.
--      READ-COST-3 R1 (brief READ-COST-3.md Q9): STAGING_SMOKE_PW_KUNDE2BS does the same for kunde2bs.test, the smoke's
--      fresh client and home lead; only then accounts-create-r1.sql creates it with its client account and home.
--      AG-1 S6: STAGING_SMOKE_PW_AG1 does the same for privatbs.test, spitalbs.test and heimkundebs.test (one secret for
--      the three client accounts per kind); only then accounts-create-ag1.sql creates them if they are missing.
--   3. Checks inside the same transaction; any failure raises and rolls everything back.
--   4. Commit only with -v apply=true; otherwise roll back (dry run; CI runs it twice against the local seed).
-- Output: one row per account, local part of the e-mail and its state; never a hash or a password.
-- Idempotent: a second run finds nothing left to ban and sets the same passwords again (new salt, same password).
\set ON_ERROR_STOP on
\set QUIET on
\pset footer off
\getenv pw_opsbs STAGING_SMOKE_PW_OPSBS
\getenv pw_assistbs STAGING_SMOKE_PW_ASSISTBS
\getenv pw_adminbs STAGING_SMOKE_PW_ADMINBS
\getenv pw_kunde2bs STAGING_SMOKE_PW_KUNDE2BS
\getenv pw_ag1 STAGING_SMOKE_PW_AG1

begin;

-- The seed password is public in supabase/seed.sql (FE-086a (d)); naming it here exposes nothing new.
create temp table lock_seed (pw text not null) on commit drop;
insert into lock_seed values ('navora-local-only');

create temp table lock_keep (email text primary key, has_secret boolean not null) on commit drop;
insert into lock_keep values ('opsbs.test@navora.test', :has_opsbs), ('assistbs.test@navora.test', :has_assistbs),
  ('adminbs.test@navora.test', :has_adminbs), ('kolleginbs.test@navora.test', :has_adminbs),
  ('kunde2bs.test@navora.test', :has_kunde2bs),
  ('privatbs.test@navora.test', :has_ag1), ('spitalbs.test@navora.test', :has_ag1),
  ('heimkundebs.test@navora.test', :has_ag1);

-- Keep-list (PO 2026-12-05 02:39): the accounts every staging-smoke path signs in with (repository secrets
-- STAGING_SMOKE_PW_PFLEGE, _PFLEGEBS, _KUNDEBS, _MITARBEIT, _STATIONSLEITUNG; stationsleitung2 shares the station
-- secret). On navora-staging they already have their own passwords (read 2026-12-05 03:20), so the rule above never
-- selects them. Should one of them still accept the seed password, the run aborts instead of banning it, so the lock
-- can never break a smoke path or the founder's tour. Only the CI test against the local seed (where every seed account
-- has the seed password) sets local_seed=true to let the rule run over them.
create temp table lock_protect (email text primary key) on commit drop;
insert into lock_protect values ('pflege.test@navora.test'), ('pflegebs.test@navora.test'),
  ('kundebs.test@navora.test'), ('mitarbeit.test@navora.test'), ('stationsleitung.test@navora.test'),
  ('stationsleitung2.test@navora.test');
select set_config('accounts_lock.local_seed', :'local_seed', true) \g /dev/null

-- Before: which accounts accept the seed password. A hash that is not bcrypt («$2…») cannot accept it (crypt() would
-- raise «invalid salt» on it), and an account without a hash cannot sign in with a password at all. The bcrypt test is
-- a CASE, never `like … and crypt(…)`: SQL does not promise the order in which AND operands or WHERE quals are
-- evaluated, and navora-staging holds 15 `@navora.test` accounts with an empty hash (read 2026-12-05 03:20).
create temp table lock_before on commit drop as
select u.id, u.email, coalesce(u.encrypted_password like '$2%', false) as has_pw,
       case when u.encrypted_password like '$2%'
            then u.encrypted_password = extensions.crypt(s.pw, u.encrypted_password) else false end as seed_pw,
       (u.banned_until is not null and u.banned_until > now()) as banned
  from auth.users u cross join lock_seed s
 where u.email like '%@navora.test';

-- 2. The founder's own passwords (bind parameter only; at least 12 characters, else the run fails and changes nothing).
\if :has_opsbs
select length($1) >= 12 as opsbs_long_enough \bind :pw_opsbs \gset
\if :opsbs_long_enough
\else
\echo 'accounts-lock: the opsbs secret is shorter than 12 characters; nothing changed'
select 1/0;
\endif
update auth.users set encrypted_password = extensions.crypt($1, extensions.gen_salt('bf', 10)), banned_until = null,
       updated_at = now()
 where email = 'opsbs.test@navora.test' \bind :pw_opsbs \g /dev/null
\endif
\if :has_assistbs
select length($1) >= 12 as assistbs_long_enough \bind :pw_assistbs \gset
\if :assistbs_long_enough
\else
\echo 'accounts-lock: the assistbs secret is shorter than 12 characters; nothing changed'
select 1/0;
\endif
update auth.users set encrypted_password = extensions.crypt($1, extensions.gen_salt('bf', 10)), banned_until = null,
       updated_at = now()
 where email = 'assistbs.test@navora.test' \bind :pw_assistbs \g /dev/null
\endif

-- STG-CEC-ADMIN: the length check comes first, so a short secret creates nothing.
\if :has_adminbs
select length($1) >= 12 as adminbs_long_enough \bind :pw_adminbs \gset
\if :adminbs_long_enough
\else
\echo 'accounts-lock: the adminbs secret is shorter than 12 characters; nothing changed'
select 1/0;
\endif
\ir accounts-create-cec.sql
update auth.users set encrypted_password = extensions.crypt($1, extensions.gen_salt('bf', 10)), banned_until = null,
       updated_at = now()
 where email in ('adminbs.test@navora.test', 'kolleginbs.test@navora.test') \bind :pw_adminbs \g /dev/null
\endif

-- READ-COST-3 R1: the length check comes first, so a short secret creates nothing.
\if :has_kunde2bs
select length($1) >= 12 as kunde2bs_long_enough \bind :pw_kunde2bs \gset
\if :kunde2bs_long_enough
\else
\echo 'accounts-lock: the kunde2bs secret is shorter than 12 characters; nothing changed'
select 1/0;
\endif
\ir accounts-create-r1.sql
update auth.users set encrypted_password = extensions.crypt($1, extensions.gen_salt('bf', 10)), banned_until = null,
       updated_at = now()
 where email = 'kunde2bs.test@navora.test' \bind :pw_kunde2bs \g /dev/null
\endif

-- AG-1 S6: the length check comes first, so a short secret creates nothing (one secret for the three client accounts).
\if :has_ag1
select length($1) >= 12 as ag1_long_enough \bind :pw_ag1 \gset
\if :ag1_long_enough
\else
\echo 'accounts-lock: the ag1 secret is shorter than 12 characters; nothing changed'
select 1/0;
\endif
\ir accounts-create-ag1.sql
update auth.users set encrypted_password = extensions.crypt($1, extensions.gen_salt('bf', 10)), banned_until = null,
       updated_at = now()
 where email in ('privatbs.test@navora.test', 'spitalbs.test@navora.test', 'heimkundebs.test@navora.test') \bind :pw_ag1 \g /dev/null
\endif

-- 1. Ban every account that still accepts the seed password (after step 2, so a kept account with a secret no longer
-- matches), and end its sessions.
create temp table lock_banned on commit drop as
select u.id from auth.users u cross join lock_seed s
 where u.email like '%@navora.test'
   and case when u.encrypted_password like '$2%'
            then u.encrypted_password = extensions.crypt(s.pw, u.encrypted_password) else false end;
-- A kept account without its secret is banned even if its hash changed (fail closed: nobody holds its password).
insert into lock_banned
select u.id from auth.users u join lock_keep k on k.email = u.email
 where not k.has_secret and u.id not in (select id from lock_banned);

update auth.users set banned_until = timestamptz '2999-12-31 00:00:00+00', updated_at = now()
 where id in (select id from lock_banned);
delete from auth.refresh_tokens where user_id in (select id::text from lock_banned);
delete from auth.sessions where user_id in (select id from lock_banned);

-- 3. Checks (raise = roll back the whole run).
do $check$
declare
  v_open int;
  v_sessions int;
  v_kept_banned int;
  v_protected int;
begin
  select count(*) into v_protected from auth.users u join pg_temp.lock_protect p on p.email = u.email
   where u.id in (select id from pg_temp.lock_banned);
  if v_protected <> 0 and current_setting('accounts_lock.local_seed') <> 'true' then
    raise exception 'accounts-lock: % keep-list account(s) still accept the seed password; nothing changed (give them their own password first)', v_protected;
  end if;
  select count(*) into v_open from auth.users u cross join pg_temp.lock_seed s
   where u.email like '%@navora.test'
     and case when u.encrypted_password like '$2%'
              then u.encrypted_password = extensions.crypt(s.pw, u.encrypted_password) else false end
     and (u.banned_until is null or u.banned_until <= now());
  if v_open <> 0 then
    raise exception 'accounts-lock: % account(s) still sign in with the seed password', v_open;
  end if;
  select count(*) into v_sessions from auth.sessions where user_id in (select id from pg_temp.lock_banned);
  if v_sessions <> 0 then
    raise exception 'accounts-lock: % session(s) of banned accounts left', v_sessions;
  end if;
  select count(*) into v_kept_banned from auth.users u join pg_temp.lock_keep k on k.email = u.email
   where k.has_secret and u.banned_until is not null;
  if v_kept_banned <> 0 then
    raise exception 'accounts-lock: % account(s) with a founder secret are banned', v_kept_banned;
  end if;
end
$check$;

-- A kept account with a secret must now accept exactly that password (bind parameter; prints only true/false).
\if :has_opsbs
select coalesce(bool_and(encrypted_password = extensions.crypt($1, encrypted_password)), false) as opsbs_password_set
  from auth.users where email = 'opsbs.test@navora.test' \bind :pw_opsbs \gset
\if :opsbs_password_set
\else
\echo 'accounts-lock: opsbs.test does not accept its secret after the update'
select 1/0;
\endif
\endif
\if :has_assistbs
select coalesce(bool_and(encrypted_password = extensions.crypt($1, encrypted_password)), false) as assistbs_password_set
  from auth.users where email = 'assistbs.test@navora.test' \bind :pw_assistbs \gset
\if :assistbs_password_set
\else
\echo 'accounts-lock: assistbs.test does not accept its secret after the update'
select 1/0;
\endif
\endif
\if :has_adminbs
select count(*) = 2 and coalesce(bool_and(encrypted_password = extensions.crypt($1, encrypted_password)), false) as adminbs_password_set
  from auth.users where email in ('adminbs.test@navora.test', 'kolleginbs.test@navora.test') \bind :pw_adminbs \gset
\if :adminbs_password_set
\else
\echo 'accounts-lock: adminbs.test or kolleginbs.test does not accept the secret after the update'
select 1/0;
\endif
\endif
\if :has_kunde2bs
select count(*) = 1 and coalesce(bool_and(encrypted_password = extensions.crypt($1, encrypted_password)), false) as kunde2bs_password_set
  from auth.users where email = 'kunde2bs.test@navora.test' \bind :pw_kunde2bs \gset
\if :kunde2bs_password_set
\else
\echo 'accounts-lock: kunde2bs.test does not accept its secret after the update'
select 1/0;
\endif
\endif

\if :has_ag1
select count(*) = 3 and coalesce(bool_and(encrypted_password = extensions.crypt($1, encrypted_password)), false) as ag1_password_set
  from auth.users where email in ('privatbs.test@navora.test', 'spitalbs.test@navora.test', 'heimkundebs.test@navora.test') \bind :pw_ag1 \gset
\if :ag1_password_set
\else
\echo 'accounts-lock: privatbs.test, spitalbs.test or heimkundebs.test does not accept the ag1 secret after the update'
select 1/0;
\endif
\endif

-- Test hook (TEAM-1-F2; set only by accounts-lock.sh for a local dry run, see there): independent check before rollback.
\if :{?verify_sql}
\i :verify_sql
\endif

-- Evidence: state per account, never a value.
\pset format aligned
select split_part(u.email, '@', 1) as account,
       case when b.id is null then 'new' when not b.has_pw then 'no password' when b.seed_pw then 'yes' else 'no' end as seed_pw_before,
       case when b.banned then 'banned' else '-' end as before,
       case when u.banned_until is not null and u.banned_until > now() then 'banned'
            when u.encrypted_password like '$2%' then 'own password'
            else 'no password' end as after
  from auth.users u left join pg_temp.lock_before b on b.id = u.id
 where u.email like '%@navora.test'
 order by 1;

\if :apply
commit;
\echo 'accounts-lock: committed'
\else
rollback;
\echo 'accounts-lock: dry run, rolled back'
\endif
