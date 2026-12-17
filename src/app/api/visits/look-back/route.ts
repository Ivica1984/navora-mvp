import { lookBackOpenedSchema } from "@/features/visits/command-schemas";
import { errorFields, logEvent } from "@/lib/log";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// FIELD-DEGRADE-1a (ADR-271): she opened «Seit deinem letzten Einsatz» after the start of her visit. Not public (proxy: no
// session → /login); runs with the user's JWT, never a service key. `record_look_back_opened` decides: only her own start,
// only while she belongs to the team, only entries the database lists for her itself. It appends to `handover_shown` and
// changes nothing else, and what is already recorded is not stored twice. JSON only, so no form of another site can send it.
const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function POST(request: Request) {
  const json = request.headers.get("content-type")?.startsWith("application/json") ?? false;
  const parsed = lookBackOpenedSchema.safeParse(json ? await request.json().catch(() => null) : null);
  if (!parsed.success) {
    return Response.json({ error: "invalid_input" }, { status: 400, headers: NO_STORE });
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) {
      return Response.json({ error: "unauthenticated" }, { status: 401, headers: NO_STORE });
    }
    const { data, error } = await supabase.rpc("record_look_back_opened", { p_visit_id: parsed.data.visitId, p_entries_seen: parsed.data.seen });
    if (error) throw error;
    return Response.json({ result: data }, { headers: NO_STORE });
  } catch (e) {
    logEvent("warn", "command.failed", { op: "record_look_back_opened", ...errorFields(e) });
    return Response.json({ error: "unavailable" }, { status: 500, headers: NO_STORE });
  }
}
