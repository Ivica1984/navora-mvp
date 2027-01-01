// AG-1 (contract docs/engineering/contract-drafts/AG-1.md; FE-154, FE-175 (b); AUFTRAGGEBER_TRENNUNG T-1, T-3, T-7):
// which client account /order shows, and what the page may offer for its kind. Pure rules, no read and no write; the
// database stays the only authority for who is a member of which account (`my_client_accounts()`,
// `private.is_client_member`) and refuses every order it does not allow (`private.client_order_check`). These rules
// only decide what the page shows: they never widen what the database allows.
import { orderListNotices, ORDER_PAST_DAYS, type ClientOrderCounts, type OrderListNotices } from "@/features/orders/rules";

/** The kinds `client_accounts.client_kind` allows (migration 0129 check constraint). */
export const CLIENT_KINDS = ["home", "household", "hospital_ward"] as const;
export type ClientKind = (typeof CLIENT_KINDS)[number];

export function isClientKind(kind: unknown): kind is ClientKind {
  return typeof kind === "string" && (CLIENT_KINDS as readonly string[]).includes(kind);
}

/** The kind in words, for the account choice and the page header (wording OPEN with `uxa`). */
export function clientKindLabel(kind: string): string {
  switch (kind) {
    case "home":
      return "Heim";
    case "household":
      return "Privathaushalt";
    case "hospital_ward":
      return "Spitalstation";
    default:
      return "Art unbekannt";
  }
}

/** T-7: while the rules for hospitals are open (AG-Q3, D-27), ordering stays closed and the page says why. */
export const HOSPITAL_ORDER_CLOSED =
  "Für eine Spitalstation ist das Bestellen noch gesperrt. Die Regeln für Spitäler sind noch nicht festgelegt, und Yunelora erfindet keine. Bis sie festgelegt sind, kann über dieses Konto kein Auftrag gesendet werden.";

/** Fail closed: a kind the page does not know never gets a form. */
export const UNKNOWN_KIND_ORDER_CLOSED =
  "Für dieses Konto ist kein Auftragsformular freigegeben. Bitte an Yunelora melden.";

export type OrderFormAccess = { state: "open" } | { state: "closed"; reason: "hospital_ward" | "unknown_kind"; text: string };

/** T-1, T-7: whether the order form is rendered for an account of this kind. Only `home` and `household` order. */
export function orderFormAccess(kind: string): OrderFormAccess {
  if (kind === "home" || kind === "household") return { state: "open" };
  if (kind === "hospital_ward") return { state: "closed", reason: "hospital_ward", text: HOSPITAL_ORDER_CLOSED };
  return { state: "closed", reason: "unknown_kind", text: UNKNOWN_KIND_ORDER_CLOSED };
}

/** T-1 (AG-L3): the shift label «… · aus Ihrem Dienstplan» is a home word; a household never reads it. */
export function shiftLabelShown(kind: string): boolean {
  return kind === "home";
}

export type AccountRef = { id: string; display_name: string; client_kind: string };

export type AccountChoice<A extends AccountRef> =
  | { state: "none" }
  | { state: "chosen"; account: A; several: boolean }
  | { state: "choose"; accounts: A[] }
  | { state: "foreign"; several: boolean };

/**
 * T-3 (AG-L4): which account the page is for. With one account and no `konto`, that account; with two or more and no
 * `konto`, a visible choice and no form; a `konto` that is not one of HER accounts (from `my_client_accounts()`, read
 * through her own membership) shows «nicht zugeordnet» and never any account's data. A repeated `konto` parameter is
 * ambiguous and treated as not hers (fail closed). The match is by id only, against her own list: a foreign id can
 * never select another account, because the page has no other account to select.
 */
export function chooseClientAccount<A extends AccountRef>(accounts: A[], konto: string | string[] | undefined): AccountChoice<A> {
  if (accounts.length === 0) return { state: "none" };
  const several = accounts.length > 1;
  if (konto === undefined) {
    return several ? { state: "choose", accounts } : { state: "chosen", account: accounts[0], several };
  }
  if (typeof konto !== "string") return { state: "foreign", several };
  const account = accounts.find((a) => a.id === konto);
  return account ? { state: "chosen", account, several } : { state: "foreign", several };
}

/** The href of one account in the choice list. */
export function accountHref(id: string): string {
  return `/order?konto=${encodeURIComponent(id)}`;
}

/** The older-orders line when the counts cover several accounts and cannot be split per account. */
export const OLDER_ORDERS_SEVERAL_ACCOUNTS = `Aufträge, die vor mehr als ${ORDER_PAST_DAYS} Tagen beendet wurden, werden hier nicht angezeigt.`;

/** The cut-list line when the counts cover several accounts (never a figure that belongs to another account). */
export const INCOMPLETE_SEVERAL_ACCOUNTS =
  "Die Liste ist möglicherweise unvollständig: Nicht alle laufenden, kommenden und kürzlich beendeten Aufträge Ihrer Konten konnten geladen werden. Kommende Aufträge können fehlen. Bitte an Yunelora melden.";

/**
 * ORDER-CAP OC3, OC4 for one chosen account. `client_orders()` and `client_order_counts()` cover all her accounts.
 * With one account the page keeps the existing reading (`orderListNotices`). With several, the completeness check runs
 * on her whole list against her whole counts (a cut anywhere may hit this account too, so it is said), but no figure of
 * another account is printed: the lines carry no count.
 */
export function accountOrderNotices(allShown: number, counts: ClientOrderCounts | null, several: boolean): OrderListNotices {
  const whole = orderListNotices(allShown, counts);
  if (!several) return whole;
  return {
    older: counts !== null && counts.older > 0 ? OLDER_ORDERS_SEVERAL_ACCOUNTS : null,
    incomplete: whole.incomplete ? INCOMPLETE_SEVERAL_ACCOUNTS : null,
  };
}
