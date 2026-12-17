import { z } from "zod";
import { answerJsonQuestion } from "@/lib/http/json-question";

// SIG-RUN-HEALTH (A5) / QUEUE-READ (ADR-273): the team's evaluator line, read every 30 s with the banner. Read-only.
export async function POST(request: Request) {
  return answerJsonQuestion(request, z.strictObject({}), { event: "signals.run_state_poll_failed", op: "my_signal_run_state" }, async (supabase) => {
    const readAt = Date.now();
    const { data, error } = await supabase.rpc("my_signal_run_state");
    if (error) throw error;
    return { rows: data ?? [], readAt };
  });
}
