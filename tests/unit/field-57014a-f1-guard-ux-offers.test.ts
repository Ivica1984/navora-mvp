import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

import { WriteCommittedLine, type WriteGuard } from "@/lib/ui/write-guard";
import * as rule from "@/features/field/write-guard";
import * as offers from "@/features/orders/offer-rules";

// FIELD-57014a-F1-GUARD-UX run 2 (contract `eng` on #2395 7587148035, approved by `po` 2026-12-10 14:39 with the 15:15
// HOW 2 correction, confirmed 15:39): the first site with a hold per object is the /team shift offers (`take_order`
// takes a per-person lock and re-checks the live take; `acknowledge_take`, `release_named_take` and `decline_order` each
// lock their own order row and refuse per order: per-function check on #2447, 2026-12-10 16:25). Object key: the
// `order_id` (one order may show on two cards, one per team). Act name: the step the person sent, as a noun (UXR-429;
// founder instruction 2026-12-10 21:15; wording PROPOSED, gate `uxa`). Fixed screen rule; no write, key, audit, right or migration.

const p = rule as unknown as Record<string, (...a: unknown[]) => unknown>;
const o = offers as unknown as Record<string, unknown>;

describe("F1-GUARD-UX: the act name travels with the stored entry", () => {
  it("an object commit keeps the act of its step through every phase", () => {
    const s = p.writeCommitKey({}, "order-1", 1_000, "Bestätigen") as rule.WriteKeyed;
    const shown = rule.writeShownFor(s, "order-1", 1_000) as (rule.WriteCommitted & { act?: string }) | null;
    expect(shown?.act).toBe("Bestätigen");
    const reloaded = rule.writeAdvanceSlot(s, rule.writeSlot("order-1"), null).next;
    const stale = rule.writeAdvanceSlot(reloaded, rule.writeSlot("order-1"), 1_000).next;
    expect((stale[rule.writeSlot("order-1")] as { act?: string }).act).toBe("Bestätigen");
  });

  it("a commit without an act stores none (today's line)", () => {
    const s = rule.writeCommitKey({}, "order-1", 1_000);
    expect((rule.writeShownFor(s, "order-1", 1_000) as { act?: string } | null)?.act).toBeUndefined();
  });
});

describe("F1-GUARD-UX: one line id per place", () => {
  it("the same object on two cards gets two ids; the site keeps the base id", () => {
    expect(p.writeLineId("r1")).toBe("r1");
    const a = p.writeLineId("r1", "order:1", "team-a");
    const b = p.writeLineId("r1", "order:1", "team-b");
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_:-]+$/);
    expect(p.writeLineId("r1", "order:1")).not.toBe(a);
  });
});

describe("F1-GUARD-UX: shift offer act names", () => {
  // Founder instruction 2026-12-10 21:15 (live): nouns instead of the verb labels; PROPOSED, gate `uxa`.
  it("each sent step names its own act as a noun", () => {
    const acts = o.SHIFT_OFFER_ACT as Record<string, string> | undefined;
    expect(acts).toEqual({ take: "Übernahme", ack: "Bestätigung", cannot: "Freigabe", decline: "Ablehnung" });
  });
});

describe("F1-GUARD-UX: shift offers wiring", () => {
  const source = readFileSync("src/app/(protected)/team/shift-offers-section.tsx", "utf8");

  it("each card gets the guard of its order (per object), placed per team card", () => {
    expect(source).toMatch(/guard=\{guard\.forObject\(o\.row\.order_id, o\.row\.team_id\)\}/);
  });

  it("each card shows its own line and reports the act of the step it sent", () => {
    const card = source.slice(source.indexOf("\nfunction ShiftOfferCard("));
    expect(card).toContain("<WriteCommittedLine guard={guard}");
    expect(card).toMatch(/guard\.committed\(tap, SHIFT_OFFER_ACT\[op\]\)/);
  });

  it("the take button label still begins with the act name", () => {
    expect(source).toMatch(/`Übernehmen mit \$\{/);
    expect(source).toMatch(/>\s*Bestätigen\s*</);
  });
});

describe("F1-GUARD-UX: the line names the act of the sent step", () => {
  const guardWith = (act: string | undefined, siteAct?: string): WriteGuard => ({
    tap: () => null,
    track: (call) => call(), read: (start) => start(),
    committed: () => {},
    shown: act === undefined ? { marker: 1, phase: "waiting" } : { marker: 1, phase: "waiting", act },
    blocked: true,
    lineId: "guard-line-1",
    describedBy: "guard-line-1",
    act: siteAct,
  });

  it("the step's act is named first; without one the site's own act; without both today's text", () => {
    const line = (g: WriteGuard) => renderToStaticMarkup(createElement(WriteCommittedLine, { guard: g }));
    expect(line(guardWith("Bestätigen", "Site"))).toContain("<p>Bestätigen gespeichert. Die Anzeige wird aktualisiert …</p>");
    expect(line(guardWith(undefined, "Site"))).toContain("<p>Site gespeichert. Die Anzeige wird aktualisiert …</p>");
    expect(line(guardWith(undefined))).toContain(`<p>${rule.WRITE_SAVED_TEXT}</p>`);
  });
});
