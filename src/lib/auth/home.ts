import "server-only";

import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { homePathFor } from "@/features/orders/rules";
import { HOME_PLAN_PATH } from "@/features/home-plan/rules";
import { HOME_PATH, START_PATH, homePathForRoles } from "./paths";
import { requireUser } from "./session";
import { errorFields, logEvent } from "@/lib/log";

type ServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

// SIGN-IN-WAIT (ADR-267): after a correct password she is led on within a limit, also when the database does not answer,
// and never to a page that was only guessed. «Not known» leads to START_PATH, which says so and offers «Erneut laden».

/** Longest wait for her open invitations. The call is not cancelled: it may still finish, and accepting twice changes nothing. */
export const INVITATIONS_LIMIT_MS = 5_000;
/** Longest wait for all reads of the start page together. */
export const HOME_LIMIT_MS = 8_000;

const NO_ANSWER: unique symbol = Symbol("no answer");
type NoAnswer = typeof NO_ANSWER;

/** The result, or NO_ANSWER after `ms` or when the call broke off. */
async function within<T>(ms: number, work: PromiseLike<T>): Promise<T | NoAnswer> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<NoAnswer>((done) => (timer = setTimeout(() => done(NO_ANSWER), ms)));
  try {
    return await Promise.race([work.then((value): T | NoAnswer => value, (): T | NoAnswer => NO_ANSWER), limit]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * ADM1: open invitations for this (confirmed) e-mail become memberships. The database matches the e-mail itself.
 * `refused` is an answer (LEAVE1-3: her access has ended); `unknown` means that an invitation may still be open.
 */
async function acceptInvitations(supabase: ServerClient): Promise<"done" | "refused" | "unknown"> {
  const accepted = await within(INVITATIONS_LIMIT_MS, supabase.rpc("accept_my_invitations"));
  if (accepted === NO_ANSWER) {
    logEvent("warn", "auth.accept_invitations_failed", { op: "accept_my_invitations", code: "NO_ANSWER", durationMs: INVITATIONS_LIMIT_MS });
    return "unknown";
  }
  if (!accepted.error) return "done";
  logEvent("warn", "auth.accept_invitations_failed", errorFields(accepted.error));
  return accepted.error.code === "42501" ? "refused" : "unknown";
}

/** `assigned`: she has a role, a client account or a home. Without one, the path is only the fallback. */
type Home = { path: string; assigned: boolean };

/**
 * Reads the caller's own organisation roles (RLS: own memberships only) and picks the landing page. Null: a read failed
 * or did not answer within HOME_LIMIT_MS, so her page is not known.
 */
async function readHome(supabase: ServerClient): Promise<Home | null> {
  const stop = new AbortController();
  let reading = "organization_memberships"; // names the read without an answer in the log
  const read = async (): Promise<Home | null> => {
    const failed = (event: string, error: unknown) => {
      if (!stop.signal.aborted) logEvent("warn", event, errorFields(error)); // otherwise given up below, with its own line
      return null;
    };
    const { data, error } = await supabase.from("organization_memberships").select("role").abortSignal(stop.signal);
    if (error) return failed("auth.home_path_failed", error);
    const roles = (data ?? []).map((row) => row.role);
    if (roles.length > 0) return { path: homePathForRoles(roles), assigned: true };
    // BK-a (ADR-192 (6)): a client account member has no organisation role and lands on /order.
    reading = "my_client_accounts";
    const { data: accounts, error: aError } = await supabase.rpc("my_client_accounts").abortSignal(stop.signal);
    if (aError) return failed("auth.client_accounts_failed", aError);
    if ((accounts ?? []).length > 0) return { path: homePathFor(roles, true), assigned: true };
    // HEIM-ACL (founder 2026-12-02): a home member without a team role or client account (a station lead, a staff
    // member, a planner) lands on her plan. The page and the database check the membership again.
    reading = "my_institutions";
    const { data: homes, error: hError } = await supabase.rpc("my_institutions" as never).abortSignal(stop.signal);
    if (hError) return failed("auth.institutions_failed", hError);
    if (((homes ?? []) as unknown[]).length > 0) return { path: HOME_PLAN_PATH, assigned: true };
    return { path: homePathFor(roles, false), assigned: false };
  };
  const home = await within(HOME_LIMIT_MS, read());
  if (home !== NO_ANSWER) return home;
  stop.abort(); // reads only, so nothing is lost; the database need not answer any more
  logEvent("warn", "auth.home_path_failed", { op: reading, code: "NO_ANSWER", durationMs: HOME_LIMIT_MS });
  return null;
}

/** After the password, and for «Erneut laden» on START_PATH: first her invitations, then her start page. */
export async function resolveStartPath(supabase: ServerClient): Promise<string> {
  const invitations = await acceptInvitations(supabase);
  const home = await readHome(supabase);
  // Her access has ended: the protected layout says so (LEAVE1-6). Loading again would not change it.
  if (!home) return invitations === "refused" ? HOME_PATH : START_PATH;
  // Nothing assigned yet, and an invitation may still be open: «Ausnahmen» would be a guess.
  return !home.assigned && invitations === "unknown" ? START_PATH : home.path;
}

/** The start address `/`, and /login for somebody who is signed in. Accepts nothing: opening a page never writes. */
export async function getHomePath(): Promise<string> {
  const { supabase } = await requireUser();
  return (await readHome(supabase))?.path ?? START_PATH;
}
