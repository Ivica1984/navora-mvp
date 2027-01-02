// @vitest-environment jsdom
// TEAM-FOLLOWUPS (founder order #3011): KEPT-ROW-GONE (UXR-497, CGR-407). A row of /field's «Entscheid offen» list she
// was typing in is settled by someone else; the next good read no longer holds it. Before: the row and her text went
// without a word. Now: `gone` names the row until she dismisses it; her own save never counts as «someone else».
// Synthetic only; no network, no database.
import { act, createElement, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { goneRows, useKeptRows, type KeptRows } from "@/lib/ui/kept-rows";
import { KEPT_ROW_GONE_TEXT, keptRowGoneLine } from "@/features/field/kept-row-gone";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Row = { key: string; name: string };
const A: Row = { key: "a", name: "Visit A" };
const B: Row = { key: "b", name: "Visit B" };
const keyOf = (r: Row) => r.key;

describe("goneRows (pure)", () => {
  const typing = new Map([["a", A]]);
  it("a good read without her row: gone", () => expect(goneRows([B], typing, new Set(), keyOf)).toEqual([A]));
  it("a good read with her row: nothing gone", () => expect(goneRows([A, B], typing, new Set(), keyOf)).toEqual([]));
  it("a failed read: nothing gone (the row is kept, FIELD-DEGRADE-1-F1)", () => expect(goneRows(null, typing, new Set(), keyOf)).toEqual([]));
  it("her own send on its way: never gone", () => expect(goneRows([B], typing, new Set(["a"]), keyOf)).toEqual([]));
  it("nothing typed: nothing gone", () => expect(goneRows([], new Map(), new Set(), keyOf)).toEqual([]));
});

describe("useKeptRows: gone and dismiss", () => {
  let host: HTMLDivElement;
  let root: Root;
  let api: KeptRows<Row> | null = null;
  function Probe({ read }: { read: readonly Row[] | null }) {
    const kept = useKeptRows(read, keyOf);
    useEffect(() => { api = kept; });
    return createElement("p", { "data-testid": "rows" }, kept.rows.map((r) => r.key).join(","));
  }
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); api = null; });
  afterEach(() => { act(() => root.unmount()); host.remove(); });
  const render = async (read: readonly Row[] | null) => { await act(async () => { root.render(createElement(Probe, { read })); }); };

  it("typed in A, the list comes back without A: A is gone until dismissed; the list shows the read", async () => {
    await render([A, B]);
    await act(async () => { api!.typed("a", true); });
    await render([B]);
    expect(api!.gone.map(keyOf)).toEqual(["a"]);
    expect(host.textContent).toBe("b");
    await render([B]); // a further read: the line stays
    expect(api!.gone.map(keyOf)).toEqual(["a"]);
    await act(async () => { api!.dismiss("a"); });
    expect(api!.gone).toEqual([]);
  });

  it("a failed read in between keeps A (not gone); a later good read without A makes it gone", async () => {
    await render([A, B]);
    await act(async () => { api!.typed("a", true); });
    await render(null);
    expect(api!.gone).toEqual([]);
    expect(host.textContent).toBe("a");
    await render([B]);
    expect(api!.gone.map(keyOf)).toEqual(["a"]);
  });

  it("her own save: sending, then the new list without A, then the ok answer: never gone", async () => {
    await render([A, B]);
    await act(async () => { api!.typed("a", true); api!.sending("a", true); });
    await render([B]);
    expect(api!.gone).toEqual([]);
    await act(async () => { api!.typed("a", false); api!.sending("a", false); });
    await render([B]);
    expect(api!.gone).toEqual([]);
  });

  it("«Abbrechen» (typed off) before the list changes: not gone", async () => {
    await render([A, B]);
    await act(async () => { api!.typed("a", true); });
    await act(async () => { api!.typed("a", false); });
    await render([B]);
    expect(api!.gone).toEqual([]);
  });
});

describe("words", () => {
  it("names the field and the visit, never a typed text; the sentence of UXR-497", () => {
    expect(KEPT_ROW_GONE_TEXT).toBe("Das hat inzwischen jemand anders erfasst. Deine Eingabe wurde nicht gespeichert.");
    expect(keptRowGoneLine("Notiz zum Entscheid", "Test Klientin A · 08:20 – 08:45")).toBe(
      `Notiz zum Entscheid · Test Klientin A · 08:20 – 08:45: ${KEPT_ROW_GONE_TEXT}`);
  });
});
