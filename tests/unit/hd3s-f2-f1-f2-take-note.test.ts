import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/visits/overlap-commands", () => ({ getMemberOverlapFact: async () => null }));

import MemberOverlapNote from "@/components/visits/MemberOverlapNote";
import {
  memberBusyNote,
  memberTakeWindowText,
  MEMBER_TAKE_WINDOW_SELF_TEXT,
  TAKE_WINDOW_NEXT_STEP,
} from "@/features/visits/member-overlap-rules";
import { ATTENTION_LINE_CLASS } from "@/lib/ui/colors";

/**
 * HD-3s-F2-F1-F2 (founder order 2026-11-28): the take-window note before the save on /team «Einsatz planen» and
 * «Einsatz verschieben». `cra` CGR-292: one wording true for every take shape (one-block take, split take, a slot in a
 * block or in the pause), because the read says yes/no only. `uxa` UXR-319: it names the next step. `uxa` UXR-320: the
 * shared attention amber, not an own look. Wording PROPOSED (`cra`, `uxa` confirm). Synthetic labels; no AI.
 */
const texts = [MEMBER_TAKE_WINDOW_SELF_TEXT, memberTakeWindowText("Synth A")];

describe("CGR-292: true for every take shape", () => {
  it("never states that the take is split or that the slot lies in a pause", () => {
    for (const t of texts) {
      expect(t).not.toContain("eine laufende geteilte Übernahme");
      expect(t).not.toContain("Die Pause zwischen den Blöcken gilt als belegt");
      expect(t).toContain("eine laufende Übernahme aus einem Auftrag");
    }
  });
  it("names the pause only as the rule for a split take", () => {
    for (const t of texts) expect(t).toContain("Bei einer geteilten Übernahme gilt auch die Pause als belegt.");
  });
  it("does not name the order's kind (a take can come from a shift or a household order)", () => {
    for (const t of texts) expect(t).not.toMatch(/Heim-Auftrag|Heim/);
  });
  it("still announces the refusal and names nothing about the take itself (CGR-137)", () => {
    for (const t of texts) {
      expect(t).toContain("So wird nicht gespeichert.");
      expect(t).not.toMatch(/\d{1,2}:\d{2}/);
    }
  });
});

describe("UXR-319: the next step", () => {
  it("both texts name what to do instead (HD-TXT-F1 UXR-324: before the rule for split takes)", () => {
    expect(TAKE_WINDOW_NEXT_STEP).toBe("Andere Zeit oder andere Person wählen.");
    for (const t of texts) expect(t).toContain(` ${TAKE_WINDOW_NEXT_STEP} `);
  });
  it("the information sentence for another visit gets no next step (the save is allowed there)", () => {
    expect(memberBusyNote(true, { label: "Synth A", me: false })?.text).not.toContain(TAKE_WINDOW_NEXT_STEP);
  });
});

describe("UXR-320: the shared attention amber", () => {
  it("the class set is the /team attention amber, never P1 red", () => {
    expect(ATTENTION_LINE_CLASS.split(" ").sort()).toEqual(
      ["bg-amber-50", "border", "border-amber-800", "font-semibold", "p-2", "rounded-lg", "text-amber-900", "text-sm"].sort(),
    );
    expect(ATTENTION_LINE_CLASS).not.toMatch(/rose|red/);
  });
  it("the refusal note renders with it, keeps tone warning and stays a polite status", () => {
    const html = renderToStaticMarkup(
      createElement(MemberOverlapNote, { id: "n1", note: memberTakeWindowText("Synth A"), answered: true, kind: "take_window" }),
    );
    expect(html).toContain(`class="${ATTENTION_LINE_CLASS}"`);
    expect(html).toContain('data-tone="warning"');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).not.toContain("amber-700");
    expect(html).not.toContain("amber-950");
  });
  it("the information note keeps its neutral look", () => {
    const html = renderToStaticMarkup(
      createElement(MemberOverlapNote, { id: "n2", note: "Info", answered: true, kind: "overlap" }),
    );
    expect(html).toContain('data-tone="info"');
    expect(html).not.toContain("amber");
  });
});
