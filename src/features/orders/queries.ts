import "server-only";

// BK-a (ADR-194): data for /order. The client reads only through its own functions (ADR-192 (3)) and the reference
// lists every signed-in user reads (postcodes, activity list). No team, case or member data.
import { requireUser } from "@/lib/auth/session";
import { errorFields, logEvent } from "@/lib/log";
import type { ClientOrderCounts } from "@/features/orders/rules";

export type ClientAccount = { id: string; display_name: string; client_kind: string };
export type PostcodeOption = { postcode: string; place_name: string; region_name: string };
export type ActivityOption = { code: string; label_de: string };
export type ClientOrder = {
  id: string;
  /** AG-1 (T-3): the account the order belongs to; `client_orders()` returns it, the page filters by the chosen one. */
  client_account_id: string;
  sentence: string;
  shift_label: string | null;
  radius_km: number | null;
  activity_tags: string[];
  required_tags: string[];
  cover_state: string;
  /** BK-c2 (ADR-200 (5)): the client's detail (F-1: `no_team_free`; UXR-223: `awaiting_acknowledgement`). */
  cover_detail: string | null;
  starts_at: string;
  latest_cover_at: string | null;
  covered_team_name: string | null;
  taken_at: string | null;
  grade: string | null;
};

export type ClientOrderPage = {
  accounts: ClientAccount[];
  postcodes: PostcodeOption[];
  activities: ActivityOption[];
  /** ORDER-F1: `null` when the list read failed (e.g. the statement timeout, 57014). Never `[]` for a failure, so a
   * failed read can never read as «no orders»; the page shows the failure in the list only, the form stays usable. */
  orders: ClientOrder[] | null;
  /** ORDER-CAP (OC3, OC4): the counts behind the list (`client_order_counts()`); `null` when that read failed. */
  orderCounts: ClientOrderCounts | null;
  /** The Zurich calendar date, for the date words (AUT-120). */
  today: string;
};

export function zurichToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now);
}

export async function getClientOrderPage(): Promise<ClientOrderPage> {
  const { supabase } = await requireUser();
  const accounts = await supabase.rpc("my_client_accounts");
  if (accounts.error) {
    logEvent("error", "orders.accounts_failed", errorFields(accounts.error));
    throw new Error("Konto konnte nicht geladen werden.");
  }
  const list = (accounts.data ?? []) as ClientAccount[];
  if (list.length === 0) {
    return { accounts: [], postcodes: [], activities: [], orders: [], orderCounts: null, today: zurichToday() };
  }
  const [postcodes, activities, orders, orderCounts] = await Promise.all([
    supabase.from("postcodes").select("postcode, place_name, region_name").order("postcode"),
    supabase.from("qual_activities").select("code, label_de").order("sort"),
    loadClientOrders(supabase),
    loadClientOrderCounts(supabase),
  ]);
  // The form needs both reference lists; without them it cannot be filled in, so the page fails as before.
  const failed = postcodes.error ?? activities.error;
  if (failed) {
    logEvent("error", "orders.reference_load_failed", errorFields(failed));
    throw new Error("Auftragsformular konnte nicht geladen werden.");
  }
  return {
    accounts: list,
    postcodes: (postcodes.data ?? []) as PostcodeOption[],
    activities: (activities.data ?? []) as ActivityOption[],
    orders,
    orderCounts,
    today: zurichToday(),
  };
}

/** ORDER-F1 (b): the order list fails alone. A database error or a transport failure is logged with its code
 * (`orders.load_failed`, as before, so the Render log still names 57014) and returns `null`, never a thrown page. */
async function loadClientOrders(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"]): Promise<ClientOrder[] | null> {
  try {
    const { data, error } = await supabase.rpc("client_orders");
    if (!error) return (data ?? []) as unknown as ClientOrder[];
    logEvent("error", "orders.load_failed", errorFields(error));
  } catch (e) {
    logEvent("error", "orders.load_failed", errorFields(e));
  }
  return null;
}

/** ORDER-CAP (OC3, OC4): the counts behind `client_orders()`. A failure is logged (`orders.counts_failed`) and returns
 * `null`; the page then cannot compare and says so only when the list is at the row cap (`orderListNotices`). */
async function loadClientOrderCounts(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
): Promise<ClientOrderCounts | null> {
  try {
    const { data, error } = await supabase.rpc("client_order_counts");
    const row = Array.isArray(data) ? data[0] : null;
    if (!error && row) return { upcoming: row.upcoming, recent_past: row.recent_past, older: row.older };
    logEvent("error", "orders.counts_failed", errorFields(error ?? new Error("no row")));
  } catch (e) {
    logEvent("error", "orders.counts_failed", errorFields(e));
  }
  return null;
}

/** AG-2 S2 (migration 0255): a care request the client sent herself, with its state code (`client_care_requests()`). */
export type ClientCareRequest = {
  request_id: string;
  client_account_id: string;
  kind: string;
  requested_at: string;
  postcode: string | null;
  place_name: string | null;
  wished_start: string | null;
  state: string;
};

/** AG-2 S2: her own care requests. A failed read returns `null` (logged as `orders.care_requests_failed`), never `[]`,
 * so a failure never reads as «no request». */
export async function getClientCareRequests(): Promise<ClientCareRequest[] | null> {
  const { supabase } = await requireUser();
  try {
    const { data, error } = await supabase.rpc("client_care_requests");
    if (!error) return (data ?? []) as ClientCareRequest[];
    logEvent("error", "orders.care_requests_failed", errorFields(error));
  } catch (e) {
    logEvent("error", "orders.care_requests_failed", errorFields(e));
  }
  return null;
}
