-- RN-1b (founder FE-155, FE-159; contract approved by po 2026-12-09 15:39 on issue #2364, point 3): the product name in
-- the one database text a person reads. `exception_rules.next_step` of `successor_needed` (inserted by 0092, shown on
-- /operations as the next step of the exception) names the old product name. Only the word changes:
--   «… (J6); NAVORA wählt niemanden. …»  →  «… (J6); Yunelora wählt niemanden. …»
-- Data only. No function, grant, policy, RLS or column changes (the reference table keeps `select` for
-- `authenticated` and RLS from 0019). No audit trigger exists on this reference table; this file is the record.
-- Idempotent: the update matches the old text exactly, so a second run changes 0 rows, and a row someone has already
-- changed is left alone. Historical migration 0092 is not rewritten. Reaches navora-staging only through the CI
-- `staging` job (ADR-190). pgTAP 227 proves the new text, the absence of the old name and the unchanged grants.
update public.exception_rules
   set next_step = 'Team informieren: Die Bezugspflege oder Stellvertretung dieses Falls hat keinen Zugang mehr. Das Team bestimmt, '
                || 'wer übernimmt (J6); Yunelora wählt niemanden. Schliesst, sobald das Team jemanden bestimmt oder der Zugang '
                || 'wiederhergestellt ist.'
 where exception_type = 'successor_needed'
   and next_step = 'Team informieren: Die Bezugspflege oder Stellvertretung dieses Falls hat keinen Zugang mehr. Das Team bestimmt, '
                || 'wer übernimmt (J6); NAVORA wählt niemanden. Schliesst, sobald das Team jemanden bestimmt oder der Zugang '
                || 'wiederhergestellt ist.';
