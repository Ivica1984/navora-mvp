import { z } from "zod";
import { answerJsonQuestion } from "@/lib/http/json-question";

// VIS1-8 / QUEUE-READ (ADR-273): does the planned day keep another visit of this client after «Heute machen»? One yes/no
// (`visit_move_leaves_other_visit`, migration 0090), for team members of the visit only; it counts another team's visit
// without showing it. `null` = no answer (not hers, or unknown), never «no other visit».
export async function POST(request: Request) {
  return answerJsonQuestion(request, z.strictObject({ visitId: z.uuid() }), { event: "query.failed", op: "visit_move_leaves_other_visit" }, async (supabase, { visitId }) => {
    const { data, error } = await supabase.rpc("visit_move_leaves_other_visit", { p_visit_id: visitId });
    if (error) throw error;
    return { leaves: typeof data === "boolean" ? data : null };
  });
}
