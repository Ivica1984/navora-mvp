// AG-1 S1, S2 (contract docs/engineering/contract-drafts/AG-1.md; T-1, T-3, T-7): which account /order shows and what it
// may offer per kind. Positive, negative and fail-closed cases of the pure rules; the database stays the authority on
// membership and on what may be ordered (pgTAP S3, S4).
import { describe, expect, it } from "vitest";
import {
  accountHref,
  accountOrderNotices,
  chooseClientAccount,
  clientKindLabel,
  HOSPITAL_ORDER_CLOSED,
  INCOMPLETE_SEVERAL_ACCOUNTS,
  isClientKind,
  OLDER_ORDERS_SEVERAL_ACCOUNTS,
  orderFormAccess,
  shiftLabelShown,
  UNKNOWN_KIND_ORDER_CLOSED,
} from "@/features/orders/client-kind";
import { ORDER_LIST_ROW_CAP, orderListNotices } from "@/features/orders/rules";

const home = { id: "00000000-0000-4000-a000-0000000003c1", display_name: "Testheim Rhein (synthetisch)", client_kind: "home" };
const house = { id: "00000000-0000-4000-a000-0000000003c2", display_name: "Haushalt Muster (synthetisch)", client_kind: "household" };

describe("chooseClientAccount (T-3, AG-L4)", () => {
  it("no account: none", () => {
    expect(chooseClientAccount([], undefined)).toEqual({ state: "none" });
    expect(chooseClientAccount([], home.id)).toEqual({ state: "none" });
  });

  it("one account and no konto: that account is chosen", () => {
    expect(chooseClientAccount([home], undefined)).toEqual({ state: "chosen", account: home, several: false });
  });

  it("one account and its own konto: chosen", () => {
    expect(chooseClientAccount([home], home.id)).toEqual({ state: "chosen", account: home, several: false });
  });

  it("two accounts and no konto: a visible choice, never silently the first", () => {
    const c = chooseClientAccount([home, house], undefined);
    expect(c.state).toBe("choose");
    expect(c.state === "choose" && c.accounts).toEqual([home, house]);
  });

  it("two accounts and one of hers: that one, also when it is not the first", () => {
    expect(chooseClientAccount([home, house], house.id)).toEqual({ state: "chosen", account: house, several: true });
  });

  it("negative: a konto that is not hers shows «nicht zugeordnet», never an account", () => {
    expect(chooseClientAccount([home], "00000000-0000-4000-a000-0000000003ff")).toEqual({ state: "foreign", several: false });
    expect(chooseClientAccount([home, house], "x")).toEqual({ state: "foreign", several: true });
    expect(chooseClientAccount([home, house], "")).toEqual({ state: "foreign", several: true });
  });

  it("fail closed: a repeated konto parameter is ambiguous and not hers, even when both ids are hers", () => {
    expect(chooseClientAccount([home, house], [home.id, house.id])).toEqual({ state: "foreign", several: true });
    expect(chooseClientAccount([home], [home.id])).toEqual({ state: "foreign", several: false });
  });

  it("the choice link carries the id, encoded", () => {
    expect(accountHref(home.id)).toBe(`/order?konto=${home.id}`);
    expect(accountHref("a b&c")).toBe("/order?konto=a%20b%26c");
  });
});

describe("orderFormAccess (T-1, T-7)", () => {
  it("home and household get the form", () => {
    expect(orderFormAccess("home")).toEqual({ state: "open" });
    expect(orderFormAccess("household")).toEqual({ state: "open" });
  });

  it("hospital ward: closed with the T-7 sentence, no form", () => {
    expect(orderFormAccess("hospital_ward")).toEqual({ state: "closed", reason: "hospital_ward", text: HOSPITAL_ORDER_CLOSED });
  });

  it("fail closed: an unknown or empty kind gets no form", () => {
    for (const k of ["", "Home", "clinic", "household "]) {
      expect(orderFormAccess(k)).toEqual({ state: "closed", reason: "unknown_kind", text: UNKNOWN_KIND_ORDER_CLOSED });
    }
  });

  it("kind words; the shift label is a home word only", () => {
    expect(clientKindLabel("home")).toBe("Heim");
    expect(clientKindLabel("household")).toBe("Privathaushalt");
    expect(clientKindLabel("hospital_ward")).toBe("Spitalstation");
    expect(clientKindLabel("other")).toBe("Art unbekannt");
    expect(shiftLabelShown("home")).toBe(true);
    expect(shiftLabelShown("household")).toBe(false);
    expect(shiftLabelShown("hospital_ward")).toBe(false);
    expect(isClientKind("household")).toBe(true);
    expect(isClientKind("x")).toBe(false);
  });

  it("household words carry no station, shift or institution words in the closed texts or labels", () => {
    expect(clientKindLabel("household")).not.toMatch(/Station|Schicht|Dienstplan|Heim/);
  });
});

describe("accountOrderNotices (ORDER-CAP with several accounts)", () => {
  it("one account: exactly the existing reading", () => {
    const counts = { upcoming: 2, recent_past: 3, older: 4 };
    expect(accountOrderNotices(5, counts, false)).toEqual(orderListNotices(5, counts));
    expect(accountOrderNotices(4, counts, false)).toEqual(orderListNotices(4, counts));
    expect(accountOrderNotices(ORDER_LIST_ROW_CAP, null, false)).toEqual(orderListNotices(ORDER_LIST_ROW_CAP, null));
  });

  it("several accounts: never a figure of another account", () => {
    const n = accountOrderNotices(5, { upcoming: 2, recent_past: 3, older: 7 }, true);
    expect(n).toEqual({ older: OLDER_ORDERS_SEVERAL_ACCOUNTS, incomplete: null });
    expect(n.older).not.toMatch(/\d+ älter/);
  });

  it("several accounts: a cut anywhere in her list is still said (fail safe)", () => {
    expect(accountOrderNotices(4, { upcoming: 2, recent_past: 3, older: 0 }, true)).toEqual({
      older: null,
      incomplete: INCOMPLETE_SEVERAL_ACCOUNTS,
    });
    expect(accountOrderNotices(ORDER_LIST_ROW_CAP, null, true).incomplete).toBe(INCOMPLETE_SEVERAL_ACCOUNTS);
  });

  it("several accounts: silent for a complete list without older orders", () => {
    expect(accountOrderNotices(5, { upcoming: 2, recent_past: 3, older: 0 }, true)).toEqual({ older: null, incomplete: null });
    expect(accountOrderNotices(5, null, true)).toEqual({ older: null, incomplete: null });
  });
});
