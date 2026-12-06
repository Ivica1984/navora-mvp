-- TEAM-1-F2: test only. Included by accounts-lock.sql through the hook in accounts-lock.sh, which allows it only for a
-- dry run against the local seed (accounts-lock-test.sh case (7)); it runs inside the transaction, before the rollback.
-- It checks the stored hash against the synthetic value the test expects, in plain SQL (:'var' is a correctly quoted
-- literal here), so it does not share the \bind path whose quoting it tests. Review 7452806071 on #2248: in a
-- meta-command argument `:'var'` stays quoted, so `\bind :'pw_opsbs'` stored «'<secret>'» and the old self-check, which
-- used the same \bind, was circular. Prints only t/f, never a value.
\getenv exp_opsbs ACCOUNTS_LOCK_EXPECT_OPSBS
\getenv exp_assistbs ACCOUNTS_LOCK_EXPECT_ASSISTBS
select coalesce(bool_and(encrypted_password = extensions.crypt(:'exp_opsbs', encrypted_password))
         filter (where email = 'opsbs.test@navora.test'), false) as v_opsbs_exact,
       coalesce(bool_and(encrypted_password = extensions.crypt('''' || :'exp_opsbs' || '''', encrypted_password))
         filter (where email = 'opsbs.test@navora.test'), false) as v_opsbs_quoted,
       coalesce(bool_and(encrypted_password = extensions.crypt(:'exp_assistbs', encrypted_password))
         filter (where email = 'assistbs.test@navora.test'), false) as v_assistbs_exact,
       coalesce(bool_and(encrypted_password = extensions.crypt('''' || :'exp_assistbs' || '''', encrypted_password))
         filter (where email = 'assistbs.test@navora.test'), false) as v_assistbs_quoted
  from auth.users
 where email in ('opsbs.test@navora.test', 'assistbs.test@navora.test') \gset
\echo 'accounts-lock-verify: opsbs exact=' :v_opsbs_exact ' quoted=' :v_opsbs_quoted ' assistbs exact=' :v_assistbs_exact ' quoted=' :v_assistbs_quoted
