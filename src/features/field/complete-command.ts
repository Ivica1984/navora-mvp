"use server";

// FIELD-DRAFT-MISSING (brief docs/agents/briefs/FIELD-DRAFT-MISSING.md, PO decision 2026-12-16 16:22 on #2623, ADR-261):
// «Einsatz abschliessen» on /field opens the report draft (F7) in the same request, as a second database command. Before,
// the browser asked for the draft in a second call; when that call or the first answer was lost, no draft existed.
//
// - The completion is stored first and on its own. Whatever happens to the draft, it stays completed.
// - The draft is `create_report_draft` unchanged, as the signed-in person: the database checks team and performer.
// - Nothing is repeated. Without a draft the card names the missing report and offers its button.
// Fixed, checkable rule; no AI.

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { errorFields, logEvent } from "@/lib/log";
import { visitCommandSchema, type CommandResult } from "@/features/visits/command-schemas";
import { completeVisit } from "@/features/visits/commands";
import { reportRejectionMessage } from "./report";
import type { VisitAnswer } from "./visit-action";

const OP = "create_report_draft";
const DRAFT_FAILED: CommandResult = { ok: false, error: "Bericht konnte nicht gespeichert werden." };

export async function completeVisitWithReport(input: unknown): Promise<VisitAnswer> {
  // The session first: a redirect to the login must not happen between the two commands.
  const { supabase } = await requireUser();
  const completed = await completeVisit(input);
  if (!completed.ok) return completed;

  const { visitId } = visitCommandSchema.parse(input);
  const draft = await openDraft(() =>
    supabase.rpc(OP, {
      p_visit_id: visitId,
      // The generated RPC type marks every argument as required; null means "no summary".
      p_summary: null as unknown as string,
      p_idempotency_key: crypto.randomUUID(),
    }),
  );
  revalidatePath("/field");
  return { ok: true, draft };
}

type RpcAnswer = { data: unknown; error: { code?: string; message?: string } | null };

/** Never throws: the completion is already stored, so its answer must reach her. */
async function openDraft(call: () => PromiseLike<RpcAnswer>): Promise<CommandResult> {
  try {
    const { data, error } = await call();
    if (error) {
      logEvent("warn", "command.failed", { op: OP, ...errorFields(error) });
      return DRAFT_FAILED;
    }
    const answer = data as { result?: string; reason?: string } | null;
    if (answer?.result === "ok" || answer?.result === "duplicate") return { ok: true };
    // What she needs is there (for example from the button on a second device): no error text.
    if (answer?.result === "rejected" && answer.reason === "draft_exists") return { ok: true };
    logEvent("warn", "command.failed", { op: OP, code: answer?.reason ?? "no_result" });
    return answer?.result === "rejected" ? { ok: false, error: reportRejectionMessage(answer.reason) } : DRAFT_FAILED;
  } catch {
    logEvent("warn", "command.failed", { op: OP, code: "thrown" });
    return DRAFT_FAILED;
  }
}
