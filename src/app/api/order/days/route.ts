import { parseOrderDayWindow } from "@/features/orders/rules";
import { errorFields, logEvent } from "@/lib/log";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// ORDER-CAP OC6 path (C1, PO decision 2026-12-08 02:39 CET on #2300): the Zurich days on which the signed-in client has
// an order, inside one window (`?von=…&bis=…`, ISO instants with offset, at most 366 days). Days only, no order content
// (`client_order_days()`, migration 0218: security definer, is_client_member, LEAVE1-3). Read by the staging smoke so
// it no longer reads the whole /order list to find free days; the STAB1-F4 row-cap guard stays on every list it reads.
// Not public (proxy: no session → /login); runs with the user's JWT, never a service key. Fail closed: a refused window
// is 400 and a failed read 500, never an empty day list.
const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(request: Request) {
  const window = parseOrderDayWindow(new URL(request.url).searchParams);
  if (!window) {
    return Response.json({ error: "invalid_window" }, { status: 400, headers: NO_STORE });
  }
  const supabase = await createSupabaseServerClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) {
    return Response.json({ error: "unauthenticated" }, { status: 401, headers: NO_STORE });
  }
  const { data, error } = await supabase.rpc("client_order_days", { p_from: window.from, p_to: window.to });
  if (error) {
    if (error.code === "22023") return Response.json({ error: "invalid_window" }, { status: 400, headers: NO_STORE });
    logEvent("error", "orders.days_failed", errorFields(error));
    return Response.json({ error: "unavailable" }, { status: 500, headers: NO_STORE });
  }
  return Response.json({ days: (data ?? []).map((r) => r.day) }, { headers: NO_STORE });
}
