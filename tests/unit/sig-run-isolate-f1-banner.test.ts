import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  SIGNALS_PARTIAL_TEXT,
  SIGNALS_STALE_TEXT,
  SIGNALS_UNAVAILABLE_TEXT,
  bannerNotice,
  initialBannerState,
  onReadFailed,
  onReadOk,
  onServerLoad,
  showsEmptyMarker,
  signalsLoaded,
  signalsUnavailable,
  splitRead,
} from "@/features/signals/banner-state";
import type { SignalRow } from "@/features/signals/rules";

// SIG-RUN-ISOLATE-F1 (brief docs/agents/briefs/SIG-RUN-ISOLATE-F1.md, F1, F2; migration 0208; CGR-331 (b)). A read of
// public.my_signals can succeed while one organisation's evaluation failed: its signal rows carry not_current = true and
// one state row (signal_id null) names it, also when it has no open signal. The state row must never become a card, the
// marked cards keep their order, and the banner never reads «nothing open» while an organisation is not current.

const A = "00000000-0000-4000-b000-000000000011";
const B = "00000000-0000-4000-b000-000000000012";
const sig = (id: string, org: string, notCurrent = false): SignalRow =>
  ({ signal_id: id, signal_kind: "visit_overdue", organization_id: org, not_current: notCurrent }) as unknown as SignalRow;
const stateRow = (org: string): SignalRow =>
  ({ signal_id: null, signal_kind: null, organization_id: org, not_current: true }) as unknown as SignalRow;
const T0 = Date.UTC(2026, 11, 5, 9, 0);

describe("SIG-RUN-ISOLATE-F1: state rows are split off in one place", () => {
  it("a state row never becomes a signal row; the marked organisation is named once", () => {
    const r = splitRead([sig("a1", A, true), sig("b1", B), sig("b2", B), stateRow(A)]);
    expect(r.rows.map((x) => x.signal_id)).toEqual(["a1", "b1", "b2"]);
    expect(r.notCurrentOrgs).toEqual([A]);
  });

  it("keeps the database's order of the signal rows (open P1 cards keep their order)", () => {
    const r = splitRead([sig("b2", B), sig("a1", A, true), sig("b1", B), stateRow(A)]);
    expect(r.rows.map((x) => x.signal_id)).toEqual(["b2", "a1", "b1"]);
  });

  it("an organisation with no open signal is still not current through its state row alone", () => {
    const r = splitRead([sig("b1", B), stateRow(A)]);
    expect(r.rows.map((x) => x.signal_id)).toEqual(["b1"]);
    expect(r.notCurrentOrgs).toEqual([A]);
  });

  it("a read from a database before 0208 (no new columns) is current, as before", () => {
    const old = { signal_id: "x", signal_kind: "visit_overdue" } as unknown as SignalRow;
    expect(splitRead([old])).toEqual({ rows: [old], notCurrentOrgs: [] });
    expect(splitRead(null)).toEqual({ rows: [], notCurrentOrgs: [] });
  });
});

describe("SIG-RUN-ISOLATE-F1 F2: shown as not current, never as current and never as «nothing open»", () => {
  it("a first read with only A's state row shows the partial line and no empty marker", () => {
    const s = initialBannerState(signalsLoaded([stateRow(A)]), T0);
    expect(s.status).toBe("ok");
    expect(s.rows).toEqual([]);
    expect(showsEmptyMarker(s)).toBe(false);
    expect(bannerNotice(s)).toEqual({ status: "partial", text: SIGNALS_PARTIAL_TEXT });
  });

  it("with A not current, B's and A's cards stay, A's marked; the line says not completely checked", () => {
    const s = onReadOk([sig("a1", A, true), sig("b1", B), stateRow(A)], T0);
    expect(s.rows.map((x) => [x.signal_id, Boolean(x.not_current)])).toEqual([["a1", true], ["b1", false]]);
    expect(bannerNotice(s)?.status).toBe("partial");
  });

  it("a later read with every organisation evaluated clears the line and the marks", () => {
    const partial = onReadOk([sig("a1", A, true), stateRow(A)], T0);
    const s = onReadOk([sig("a1", A)], T0 + 30_000);
    expect(partial.notCurrentOrgs).toEqual([A]);
    expect(s.notCurrentOrgs).toEqual([]);
    expect(bannerNotice(s)).toBeNull();
    expect(showsEmptyMarker(onReadOk([], T0 + 60_000))).toBe(true);
  });

  it("the S-1 read-failure lines keep their meaning and take precedence over the partial line", () => {
    expect(bannerNotice(initialBannerState(signalsUnavailable(), T0))).toEqual({ status: "unavailable", text: SIGNALS_UNAVAILABLE_TEXT });
    const stale = onReadFailed(onReadOk([sig("a1", A, true), stateRow(A)], T0));
    expect(stale.status).toBe("stale");
    expect(bannerNotice(stale)?.text.startsWith(SIGNALS_STALE_TEXT)).toBe(true);
    expect(stale.rows.map((x) => x.signal_id)).toEqual(["a1"]);
    expect(stale.notCurrentOrgs).toEqual([A]);
  });

  it("a server render applies the split read like a poll", () => {
    const s = onServerLoad(initialBannerState(signalsUnavailable(), T0), signalsLoaded([sig("b1", B), stateRow(A)]), T0 + 10_000);
    expect(s.rows.map((x) => x.signal_id)).toEqual(["b1"]);
    expect(s.notCurrentOrgs).toEqual([A]);
    expect(showsEmptyMarker(s)).toBe(false);
  });
});

describe("SIG-RUN-ISOLATE-F1: source wiring", () => {
  it("the banner renders the not-current line and the card mark, and every read goes through the split", () => {
    const src = readFileSync("src/components/signals/SignalBanner.tsx", "utf8");
    expect(src).toMatch(/safety-signals-not-current/);
    expect(src).toMatch(/safety-signal-not-current/);
    expect(src).toMatch(/onReadOk\(r\.rows, Date\.now\(\)\)/);
    const q = readFileSync("src/features/signals/queries.ts", "utf8");
    expect(q).toMatch(/return signalsLoaded\(\(data \?\? \[\]\) as SignalRow\[\]\);/);
  });
});
