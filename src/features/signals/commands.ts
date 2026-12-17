"use server";

// SIG1 (migration 0060): take one safety signal ("Ich übernehme"). The database decides who may.
// The reads every 30 s are ordinary requests, not server actions (signal-reads.ts, QUEUE-READ, ADR-273).

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { errorFields, logEvent } from "@/lib/log";
import { TAKE_MESSAGES, takeOutcome } from "./rules";

const takeSchema = z.object({ signalId: z.uuid(), idempotencyKey: z.uuid() });

export async function takeSignal(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const p = takeSchema.safeParse(input);
  if (!p.success) return { ok: false, error: TAKE_MESSAGES.invalid };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("take_signal", {
    p_signal_id: p.data.signalId,
    p_idempotency_key: p.data.idempotencyKey,
  });
  if (error) {
    logEvent("warn", "command.failed", { op: "take_signal", ...errorFields(error) });
    return { ok: false, error: TAKE_MESSAGES.failed };
  }
  const r = takeOutcome(data);
  // A second tap (also by a colleague) is `duplicate`: the signal is taken, which is what she wanted.
  if (r.result === "ok" || r.result === "duplicate") {
    revalidatePath("/field");
    revalidatePath("/team");
    // FIELD-57014a: the banner is also on /operations; its take renders that page in the answer.
    revalidatePath("/operations");
    return { ok: true };
  }
  return { ok: false, error: TAKE_MESSAGES[r.reason ?? ""] ?? TAKE_MESSAGES.failed };
}
