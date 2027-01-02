import "server-only";

import { requireUser } from "@/lib/auth/session";
import { errorFields, logEvent } from "@/lib/log";
import type { EvaluatorHealth, OutsideWatchedVisit, SignalRow } from "./rules";
import { signalsLoaded, signalsUnavailable, type SignalLoad } from "./banner-state";
import { mergeEvaluatorState, type EvaluatorOrgState, type RunDelayRow, type TeamRunState } from "./run-health";

/**
 * SIG1-3: the caller's open P1 safety signals for the first render (public.my_signals, pgTAP 062). A failure never
 * blocks the page and is never shown as «no signal» (S-1): it returns `unavailable`, the banner shows a visible line
 * and the poll retries.
 */
export async function getMySignals(): Promise<SignalLoad> {
  // QUEUE-READ (ADR-273): when the server began, so a late page load never takes a newer read off the screen.
  const readAt = Date.now();
  return { ...(await loadMySignals()), readAt };
}

async function loadMySignals(): Promise<SignalLoad> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("my_signals");
  if (error) {
    logEvent("error", "signals.load_failed", errorFields(error));
    return signalsUnavailable();
  }
  // SIG-RUN-ISOLATE-F1: signalsLoaded splits the state rows of a not-current organisation off the signal rows.
  return signalsLoaded((data ?? []) as SignalRow[]);
}

/**
 * SIG2-11 (0064) and SIG-RUN-HEALTH (0206): the scheduled evaluator's health and its delay state for the caller's
 * organisations in which she is Operations or an administrator (public.signal_evaluator_health, pgTAP 064;
 * public.signal_run_delay, pgTAP 211). A failure never blocks the page and is never shown as «all is well»
 * (AUT-188, #1679, UXR-394): it returns `null`, and the line says the state could not be read.
 */
export async function getSignalEvaluatorHealth(): Promise<EvaluatorOrgState[] | null> {
  const { supabase } = await requireUser();
  const [health, delays] = await Promise.all([supabase.rpc("signal_evaluator_health"), supabase.rpc("signal_run_delay")]);
  if (health.error || delays.error) {
    if (health.error) logEvent("error", "signals.evaluator_health_failed", errorFields(health.error));
    if (delays.error) logEvent("error", "signals.run_delay_failed", errorFields(delays.error));
    return null;
  }
  return mergeEvaluatorState((health.data ?? []) as EvaluatorHealth[], (delays.data ?? []) as RunDelayRow[]);
}

/**
 * SIG-RUN-HEALTH (A5, 0206, pgTAP 211): the team's own evaluator line, three booleans per organisation of the caller
 * (public.my_signal_run_state). A failure returns `null` («Status unbekannt»), never `[]`.
 */
export async function getMySignalRunState(): Promise<TeamRunState[] | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("my_signal_run_state");
  if (error) {
    logEvent("error", "signals.run_state_failed", errorFields(error));
    return null;
  }
  return (data ?? []) as TeamRunState[];
}

/**
 * SIG2-C1 (2) (0068, pgTAP 069): planned visits of the next 7 days outside the watched hours. `ownTeams = false`
 * (/admin): administrators get their organisation; `ownTeams = true` (/team): the caller's own teams (decided by the
 * database). A failure never blocks the page; the
 * section then says it could not be loaded instead of showing an empty list.
 */
export async function getVisitsOutsideWatchedHours(ownTeams: boolean): Promise<OutsideWatchedVisit[] | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("visits_outside_watched_hours", { p_own_teams: ownTeams });
  if (error) {
    logEvent("error", "signals.outside_watched_failed", errorFields(error));
    return null;
  }
  return (data ?? []) as OutsideWatchedVisit[];
}
