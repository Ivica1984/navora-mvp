// @vitest-environment jsdom
// TEAM-FOLLOWUPS (founder order #3011): UXR-494 and UXR-495.
// UXR-494: the signed-out line names no reason it does not know and does not say «Sitzung».
// UXR-495: the /login box says that a closed tab or a reload deletes the held text; the protected error page names each
// held field next to «Erneut laden» (never the text), and the tap then reloads the route only, so the text is not lost.
// Words PROPOSED by `uxa`, `cra` confirms. Synthetic only; no database.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SIGNED_OUT_LINE, SIGNED_OUT_UNSENT_KEPT } from "@/features/auth/signed-out-words";
import { UNSENT_HELD_TEXT, unsentText, type UnsentAt } from "@/features/field/unsent-text";
import ProtectedError from "@/app/(protected)/error";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("UXR-494: the signed-out line", () => {
  it("names no reason and no jargon", () => {
    expect(SIGNED_OUT_LINE).toBe("Deine Anmeldung ist beendet. Melde dich wieder an, um weiterzuarbeiten.");
    expect(SIGNED_OUT_LINE).not.toMatch(/Sitzung|anderen Gerät|zum Beispiel/);
  });
});

describe("UXR-495: what deletes held text is said", () => {
  it("the /login box carries the clause of UNSENT_HELD_TEXT", () => {
    expect(SIGNED_OUT_UNSENT_KEPT).toContain("solange du diesen Tab nicht schliesst oder im Browser neu lädst");
    expect(UNSENT_HELD_TEXT).toContain("solange du diesen Tab nicht schliesst oder im Browser neu lädst");
  });

  let host: HTMLDivElement;
  let root: Root;
  const owner = {};
  const at: UnsentAt = { person: "person-a", day: "2026-12-26", visit: "v1", place: "observation" };
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); unsentText.keep(at, owner, null); vi.unstubAllGlobals(); });

  it("protected error page with held text: names the field, not the text; «Erneut laden» reloads the route only", async () => {
    unsentText.keep(at, owner, { field: "Neue Beobachtung", when: "08:20 – 08:28", values: { content: "Synthetischer Geheimtext" }, opened: "{}" });
    const retry = vi.fn();
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    await act(async () => { root.render(createElement(ProtectedError, { retry })); });
    const held = host.querySelector('[data-testid="unsent-held"]')!;
    expect(held).not.toBeNull();
    expect(held.textContent).toContain("Neue Beobachtung");
    expect(held.textContent).toContain("08:20 – 08:28");
    expect(held.textContent).toContain(UNSENT_HELD_TEXT);
    expect(host.textContent, "never her text").not.toContain("Synthetischer Geheimtext");
    await act(async () => { host.querySelector("button")!.click(); });
    expect(retry).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it("control: without held text no line, and «Erneut laden» is the full load as before", async () => {
    const retry = vi.fn();
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    await act(async () => { root.render(createElement(ProtectedError, { retry })); });
    expect(host.querySelector('[data-testid="unsent-held"]')).toBeNull();
    await act(async () => { host.querySelector("button")!.click(); });
    expect(reload).toHaveBeenCalledTimes(1);
    expect(retry).not.toHaveBeenCalled();
  });
});
