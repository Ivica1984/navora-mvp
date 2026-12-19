"use server";

// Visit commands. Since T10 each one calls a Postgres command function
// (migration …0004): RLS limits changes to the visit's team (T9), a trigger
// enforces the field state machine (migration 0007), the idempotency key makes retries
// safe, and an audit trigger records the change. Completing a visit no longer
// sets `billable` (SR-09): billing facts come later from validated data.

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { toCommandResult } from "@/lib/commands/result";
import { lookBackSchema, visitCommandSchema, type CommandResult } from "./command-schemas";
import { errorFields, logEvent } from "@/lib/log";

const INVALID: CommandResult = { ok: false, error: "Ungültige Eingabe." };
const REJECTED =
  "Einsatz nicht geändert: Der Status hat sich inzwischen geändert, oder du gehörst nicht zum zuständigen Team.";

async function runVisitCommand(
  fn: "depart_visit" | "start_visit" | "pause_visit" | "resume_visit" | "complete_visit",
  input: unknown,
  failed: string,
  lookBack?: { p_look_back: string; p_entries_seen?: string[] },
): Promise<CommandResult> {
  const parsed = visitCommandSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  const { supabase } = await requireUser();
  const args = { p_visit_id: parsed.data.visitId, p_idempotency_key: parsed.data.idempotencyKey };
  let { data, error } = lookBack && fn === "start_visit" ? await supabase.rpc(fn, { ...args, ...lookBack }) : await supabase.rpc(fn, args);
  // The app can be live before migration 0238: the database then does not know the two new arguments and has run nothing.
  // She can still start; same key, so it is stored at most once.
  if (lookBack && error?.code === "PGRST202") ({ data, error } = await supabase.rpc(fn, args));
  if (error) logEvent("error", "command.failed", { op: fn, ...errorFields(error) });

  const result = toCommandResult(data, error, { rejected: REJECTED, failed });
  if (result.ok) {
    revalidatePath("/visits");
    revalidatePath("/field");
    revalidatePath("/operations");
  }
  return result;
}

/** FIELD-DEGRADE-1a: `lookBack` is optional and never refuses a start; without a valid one the record says «unknown». */
export async function startVisit(input: unknown): Promise<CommandResult> {
  const told = lookBackSchema.safeParse((input as { lookBack?: unknown } | null)?.lookBack);
  const lookBack = !told.success ? undefined
    : told.data.state === "loaded" ? { p_look_back: "loaded", p_entries_seen: told.data.seen } : { p_look_back: told.data.state };
  return runVisitCommand("start_visit", input, "Einsatz konnte nicht gestartet werden.", lookBack);
}

export async function completeVisit(input: unknown): Promise<CommandResult> {
  return runVisitCommand("complete_visit", input, "Einsatz konnte nicht abgeschlossen werden.");
}

// F2 (migration 0007): the field workflow's remaining transitions.
export async function departVisit(input: unknown): Promise<CommandResult> {
  return runVisitCommand("depart_visit", input, "Abfahrt konnte nicht gespeichert werden.");
}

export async function pauseVisit(input: unknown): Promise<CommandResult> {
  return runVisitCommand("pause_visit", input, "Pause konnte nicht gespeichert werden.");
}

export async function resumeVisit(input: unknown): Promise<CommandResult> {
  return runVisitCommand("resume_visit", input, "Einsatz konnte nicht fortgesetzt werden.");
}
