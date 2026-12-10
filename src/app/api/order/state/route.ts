import { clientCoverLines } from "@/features/orders/offer-rules";
import { parseOrderStateId } from "@/features/orders/rules";
import { errorFields, logEvent } from "@/lib/log";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// R-SMK-CAP-A (PO decision 2026-12-10 19:39 on #2453): the cover state of ONE order of the signed-in client, as the two
// lines its /order row shows (`clientCoverLines`), nothing else (no team count, no person, no other row field).
// Read through the existing `client_orders()` (security definer, is_client_member, LEAVE1-3, the 30-day window of
// OC2), filtered by id, so the route returns only a row this client already sees on /order; no new grant, no migration.
// Read by the staging smoke only when /order is at the API row cap (a fresh order ranks behind the cut there).
// Not public (proxy: no session → /login); runs with the user's JWT, never a service key. Fail closed:
// invalid id → 400 and nothing is read; no row (foreign, unknown, past the window, access ended) → 404 with one
// identical body; read error, transport failure or more than one row → 500; never an empty success.
const NO_STORE = { "Cache-Control": "no-store" } as const;
const COLUMNS = "cover_state, cover_detail, starts_at, latest_cover_at, covered_team_name, taken_at, grade";

export async function GET(request: Request) {
  const id = parseOrderStateId(new URL(request.url).searchParams);
  if (!id) {
    return Response.json({ error: "invalid_id" }, { status: 400, headers: NO_STORE });
  }
  const supabase = await createSupabaseServerClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) {
    return Response.json({ error: "unauthenticated" }, { status: 401, headers: NO_STORE });
  }
  let rows;
  try {
    const { data, error } = await supabase.rpc("client_orders").select(COLUMNS).eq("id", id).limit(2);
    if (error) {
      logEvent("error", "orders.state_failed", errorFields(error));
      return Response.json({ error: "unavailable" }, { status: 500, headers: NO_STORE });
    }
    rows = data ?? [];
  } catch (e) {
    logEvent("error", "orders.state_failed", errorFields(e));
    return Response.json({ error: "unavailable" }, { status: 500, headers: NO_STORE });
  }
  if (rows.length === 0) {
    return Response.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  }
  if (rows.length > 1) {
    // `id` is the primary key of partner_requests; two rows mean the read is not what this route assumes.
    logEvent("error", "orders.state_failed", { count: rows.length });
    return Response.json({ error: "unavailable" }, { status: 500, headers: NO_STORE });
  }
  const { headline, detail } = clientCoverLines(rows[0]);
  return Response.json({ headline, detail }, { headers: NO_STORE });
}
