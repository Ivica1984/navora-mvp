// ORDER-CAP OC3/OC4 (brief docs/agents/briefs/ORDER-CAP.md): the lines below «Ihre Aufträge». The database bounds the
// list (migration 0217, pgTAP 222); this guards that the page never shows a cut list as complete and counts older orders.
import { describe, expect, it } from "vitest";
import { ORDER_LIST_ROW_CAP, ORDER_PAST_DAYS, orderListNotices } from "@/features/orders/rules";

describe("orderListNotices (ORDER-CAP)", () => {
  it("is silent for a complete list without older orders", () => {
    expect(orderListNotices(3, { upcoming: 2, recent_past: 1, older: 0 })).toEqual({ older: null, incomplete: null });
  });

  it("OC3: counts older orders in one line, never lists them", () => {
    const n = orderListNotices(32, { upcoming: 2, recent_past: 30, older: 971 });
    expect(n.incomplete).toBeNull();
    expect(n.older).toBe(`971 ältere Aufträge (vor mehr als ${ORDER_PAST_DAYS} Tagen beendet) werden hier nicht angezeigt.`);
    expect(orderListNotices(0, { upcoming: 0, recent_past: 0, older: 1 }).older).toBe(
      `1 älterer Auftrag (vor mehr als ${ORDER_PAST_DAYS} Tagen beendet) wird hier nicht angezeigt.`,
    );
  });

  it("OC4: says in text when the rows are fewer than the counts (API row cap cut the list)", () => {
    const n = orderListNotices(ORDER_LIST_ROW_CAP, { upcoming: 1180, recent_past: 40, older: 0 });
    expect(n.incomplete).toContain("Die Liste ist unvollständig");
    expect(n.incomplete).toContain("1220");
    expect(n.incomplete).toContain(String(ORDER_LIST_ROW_CAP));
    expect(n.incomplete).toContain("Kommende Aufträge können fehlen");
  });

  it("OC4: at the row cap the list is never shown as complete, even when the counts happen to match", () => {
    expect(orderListNotices(ORDER_LIST_ROW_CAP, { upcoming: 1000, recent_past: 0, older: 0 }).incomplete).not.toBeNull();
    expect(orderListNotices(ORDER_LIST_ROW_CAP - 1, { upcoming: 999, recent_past: 0, older: 0 }).incomplete).toBeNull();
  });

  it("OC4: a failed count read stays silent below the cap and warns at the cap", () => {
    expect(orderListNotices(12, null)).toEqual({ older: null, incomplete: null });
    expect(orderListNotices(ORDER_LIST_ROW_CAP, null).incomplete).toContain("möglicherweise unvollständig");
  });

  it("a race (an order confirmed between the two reads) shows more rows than counted: no false alarm", () => {
    expect(orderListNotices(33, { upcoming: 2, recent_past: 30, older: 0 }).incomplete).toBeNull();
  });

  it("RN-3 (uxa wording on #2389, PO 2026-12-09 21:39): both cap lines end with «Bitte an Yunelora melden.»", () => {
    const counted = orderListNotices(ORDER_LIST_ROW_CAP, { upcoming: 1180, recent_past: 40, older: 0 }).incomplete;
    const uncounted = orderListNotices(ORDER_LIST_ROW_CAP, null).incomplete;
    for (const line of [counted, uncounted]) {
      expect(line).not.toBeNull();
      expect(line!.endsWith(" Bitte an Yunelora melden.")).toBe(true);
      expect(line).not.toContain("Bitte Yunelora melden.");
    }
  });
});
