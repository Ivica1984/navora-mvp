import { overlapCheckSchema, readOverlap } from "@/features/visits/overlap-queries";
import { refuseWithoutSession } from "@/lib/http/json-question";
import { errorFields, logEvent } from "@/lib/log";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// OVERLAP-READ (ADR-270): the overlap check of a form she is filling in. A read, and still POST: the ids of the case,
// the visit and the member stay in the body, as they were with the server action, and never stand in an address or an
// access log. Not public (proxy: no session → /login); runs with the user's JWT, never a service key. The database
// functions decide who gets an answer (`client_visit_overlap`, `member_slot_overlap`, `member_slot_take_window`):
// somebody who may not read the client or the team gets `fact: null`, the same as for an unknown id.
// Fail closed: invalid input → 400 and nothing is read; a failed read → 500, never «no overlap».
const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function POST(request: Request) {
  const parsed = overlapCheckSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid_input" }, { status: 400, headers: NO_STORE });
  }
  try {
    const supabase = await createSupabaseServerClient();
    const refused = await refuseWithoutSession(supabase, "visit_overlap");
    if (refused) return refused;
    return Response.json({ fact: await readOverlap(supabase, parsed.data) }, { headers: NO_STORE });
  } catch (e) {
    logEvent("warn", "query.failed", { op: parsed.data.check === "client" ? "client_visit_overlap" : "member_slot_overlap", ...errorFields(e) });
    return Response.json({ error: "unavailable" }, { status: 500, headers: NO_STORE });
  }
}
