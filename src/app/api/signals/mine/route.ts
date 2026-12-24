import { z } from "zod";
import { kickDispatch } from "@/features/push/dispatch";
import { answerJsonQuestion } from "@/lib/http/json-question";

// SIG1 / QUEUE-READ (ADR-273): the 30 s read of the safety signals (SignalBanner). `my_signals` decides who is a
// recipient. It also evaluates her organisations, each at most once in 30 s (AUT-431, 0245), and writes what it finds.
export async function POST(request: Request) {
  return answerJsonQuestion(request, z.strictObject({}), { event: "signals.poll_failed", op: "my_signals" }, async (supabase) => {
    const readAt = Date.now();
    const { data, error } = await supabase.rpc("my_signals");
    if (error) throw error;
    // SIG2: the read has just evaluated; hand new outside deliveries to the sender at once (the scheduler is primary).
    // First of all and without the page: she may have dropped this read or put the phone away meanwhile.
    kickDispatch();
    return { rows: data ?? [], readAt };
  });
}
