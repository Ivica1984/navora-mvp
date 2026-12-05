import { psql, ORG_A } from "./sig-run-health";

// SIG-RUN-ISOLATE-F1 (brief docs/agents/briefs/SIG-RUN-ISOLATE-F1.md, F2; migration 0208): database fixtures for the e2e
// spec and the `ui-screenshots` capture. Local Supabase only (port 54322, the guard of ./sig-run-health). Synthetic seed
// accounts and visits only; nothing personal is written.
//   • The fault: a trigger on private.signal_evaluations that raises after organisation A's evaluation row is written,
//     in every session (page polls and the scheduler), so A's evaluation fails while it is installed and its last
//     evaluation stays where it was. Since 0207 the scheduler confines the failure to A (counted in
//     private.signal_run_failures); since 0208 the page read still returns A's open signals, marked not_current.
//   • One open P1 signal of A delivered to the nurse (…902), with an exception key that is no current P1 exception, so
//     the first evaluation of A after the fault is removed ends it by itself (as pgTAP 212 B2).
//   • A's last evaluation start is moved 1 minute back with the recorder fired at once (gap ≈ 0, nothing recorded), so
//     the next page read evaluates A (the 15 s poll throttle) and meets the fault.
// Each use installs the fault for seconds only and removes it in `finally`; `restore` then evaluates A once, committed,
// so A's commit time is fresh again (no gap over 2 × the interval is recorded, no «verzögert» for later specs).
const NURSE_ID = "00000000-0000-4000-a000-000000000902";
const SIGNAL_ID = "f1e2e000-0000-4000-8000-000000000001";
const FAULT_FN = "private.zz_e2e_f1_fault";
const FAULT_TRIGGER = "zz_e2e_f1_fault";

export function installFault(): void {
  psql(`create or replace function ${FAULT_FN}() returns trigger language plpgsql set search_path = '' as $f$
        begin
          if new.organization_id = '${ORG_A}' then
            raise exception 'SIG-RUN-ISOLATE-F1 e2e: injected fault after the evaluation row of org A was written';
          end if;
          return new;
        end $f$;
        revoke all on function ${FAULT_FN}() from public, anon, authenticated, service_role;
        drop trigger if exists ${FAULT_TRIGGER} on private.signal_evaluations;
        create trigger ${FAULT_TRIGGER} after insert or update on private.signal_evaluations
          for each row execute function ${FAULT_FN}();`);
}

/**
 * One open P1 signal of organisation A for the nurse, on a past visit of Testteam Nord (fixed id, idempotent). A past
 * visit, so no spec that expects no no-show card of today (signals.spec.ts) can meet it.
 */
export function openFixtureSignal(): void {
  psql(`with v as (select x.id, x.team_id from public.care_visits x
                   where x.organization_id = '${ORG_A}' and x.team_id = '00000000-0000-4000-a000-000000000101'
                     and x.visit_date < (private.at_zurich(private.now()))::date
                   order by x.visit_date desc, x.id limit 1),
             s as (insert into public.safety_signals (organization_id, id, team_id, visit_id, signal_kind, exception_key,
                                                      p1_at, created_at)
                   select '${ORG_A}', '${SIGNAL_ID}', v.team_id, v.id, 'no_show', 'f1e2e:fixture', private.now(), private.now()
                   from v on conflict (id) do update set ended_at = null
                   returning id, visit_id)
        insert into public.signal_deliveries (organization_id, signal_id, visit_id, recipient_id, reason, signal_kind)
        select '${ORG_A}', s.id, s.visit_id, '${NURSE_ID}', 'responsible', 'no_show' from s
        where not exists (select 1 from public.signal_deliveries d where d.signal_id = s.id and d.recipient_id = '${NURSE_ID}');`);
}

/** A's last evaluation start 1 minute back, the recorder fired at once (so the move itself records no gap). */
export function letNextReadEvaluate(): void {
  psql(`begin;
        set constraints all immediate;
        update private.signal_evaluations set evaluated_at = private.now() - interval '1 minute'
          where organization_id = '${ORG_A}';
        commit;`);
}

/** Removes the fault, then one committed evaluation of A (it ends the fixture signal; A's commit time is fresh again). */
export function restore(): void {
  psql(`drop trigger if exists ${FAULT_TRIGGER} on private.signal_evaluations;
        drop function if exists ${FAULT_FN}();`);
  // Waits for the organisation's SIG1 lock (a scheduler run in flight), so this evaluation never skips.
  psql(`begin;
        select pg_advisory_xact_lock(hashtext('navora.sig1'), hashtext('${ORG_A}'));
        select private.evaluate_signals('${ORG_A}', true);
        commit;`);
}

/** Whether the fixture signal is still open (false once an evaluation of A has ended it). */
export function fixtureSignalOpen(): boolean {
  return psql(`select exists (select 1 from public.safety_signals where id = '${SIGNAL_ID}' and ended_at is null);`) === "t";
}
