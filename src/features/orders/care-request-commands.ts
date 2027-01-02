"use server";

// AG-2 S1, S3 (contract docs/engineering/contract-drafts/AG-2.md): the client sends a care request herself. The database
// checks membership (with the LEAVE1 access end), the kind of the account, the for-self rule (AG-Q2), the postcode list
// and the start, and writes one intake row, never an order (`request_care_at_home`, migration 0257).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { errorFields, logEvent } from "@/lib/log";
import { CLIENT_ORDER_PATH } from "./rules";
import { careProblemText, careRefusalText, withdrawRefusalText } from "./care-request";

const fields = z.object({
  clientAccountId: z.uuid(),
  kind: z.enum(["self", "hospital_discharge"]),
  forSelf: z.boolean().nullable(),
  postcode: z.string().regex(/^\d{4}$/).nullable(),
  urgency: z.enum(["niedrig", "mittel", "hoch"]).nullable(),
  wishedStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  idempotencyKey: z.uuid(),
});

export type CareRequestResult = { ok: true } | { ok: false; error: string; problems?: string[] };

export async function requestCareAtHome(input: unknown): Promise<CareRequestResult> {
  const p = fields.safeParse(input);
  if (!p.success) return { ok: false, error: "Bitte die Angaben prüfen." };
  const f = p.data;
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("request_care_at_home", {
    p_client_account_id: f.clientAccountId,
    p_kind: f.kind,
    p_for_self: f.forSelf as boolean,
    p_postcode: f.postcode as string,
    p_urgency: f.urgency as string,
    p_wished_start: f.wishedStart as string,
    p_idempotency_key: f.idempotencyKey,
  });
  if (error) {
    logEvent("warn", "command.failed", { op: "request_care_at_home", ...errorFields(error) });
    return { ok: false, error: "Senden fehlgeschlagen. Ihre Angaben sind noch da; bitte erneut senden." };
  }
  const r = (data ?? {}) as { result?: string; reason?: string; problems?: string[] };
  if (r.result === "ok" || r.result === "duplicate") {
    revalidatePath(CLIENT_ORDER_PATH);
    return { ok: true };
  }
  if (r.result === "invalid") {
    const problems = r.problems ?? [];
    return { ok: false, error: problems.map(careProblemText).join(" "), problems };
  }
  return { ok: false, error: careRefusalText(r.reason) };
}

const withdrawFields = z.object({ requestId: z.uuid(), idempotencyKey: z.uuid() });

/**
 * AG-2 withdrawal (migration 0263): she withdraws her own request before it became a case. The database checks her
 * account membership (LEAVE1 access end) and the state under the row lock (`withdraw_care_request`); a lost answer
 * repeated with the same key is a duplicate, never a second change.
 */
export async function withdrawCareRequest(input: unknown): Promise<CareRequestResult> {
  const p = withdrawFields.safeParse(input);
  if (!p.success) return { ok: false, error: withdrawRefusalText(undefined) };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("withdraw_care_request", {
    p_request_id: p.data.requestId,
    p_idempotency_key: p.data.idempotencyKey,
  });
  if (error) {
    logEvent("warn", "command.failed", { op: "withdraw_care_request", ...errorFields(error) });
    return { ok: false, error: "Zurückziehen fehlgeschlagen. Die Anfrage ist unverändert; bitte erneut versuchen." };
  }
  const r = (data ?? {}) as { result?: string; reason?: string };
  if (r.result === "ok" || r.result === "duplicate") {
    revalidatePath(CLIENT_ORDER_PATH);
    return { ok: true };
  }
  return { ok: false, error: withdrawRefusalText(r.reason) };
}
