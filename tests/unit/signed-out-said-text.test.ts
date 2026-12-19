import { describe, expect, it } from "vitest";
import { createUnsentText, unsentFieldText, type UnsentAt } from "@/features/field/unsent-text";
import { SIGNED_OUT_LOGIN_PATH, isPublicPath } from "@/lib/auth/paths";
import { SIGNED_OUT_HEADING, signedOutUnsentLine } from "@/features/auth/signed-out-words";

/**
 * SIGNED-OUT-SAID part 2 (ADR-278, brief docs/agents/briefs/SIGNED-OUT-SAID.md, A3): what she typed when her session
 * ended elsewhere. The protected layout closes on the way to /login; `ForgetUnsentText` then holds every copy in the
 * tab's memory (`holdAll`), for her alone. These cases drive the store as the layout and the forms do, in React's order
 * (the forms' clean-up, the layout's clean-up, then the microtasks). The behaviour in the browser is the e2e spec.
 * Synthetic ids only; no database, no AI model.
 */

const HER = "person-a";
const OTHER = "person-b";
const at = (over: Partial<UnsentAt> = {}): UnsentAt => ({ person: HER, day: "2026-12-18", visit: "v1", place: "observation", ...over });
const input = (content: string) => ({ field: "Neue Beobachtung", when: "08:20 – 08:28", values: { content }, opened: "{}" });

function setup() {
  const queue: (() => void)[] = [];
  const store = createUnsentText((run) => queue.push(run));
  const flush = () => queue.splice(0).forEach((run) => run());
  store.belongsTo(HER);
  const owner = {};
  store.adopt(at(), owner);
  store.keep(at(), owner, input("Synthetischer Text"));
  /** The protected layout closes (the way to /login): forms release, the layout holds everything, microtasks run. */
  const leave = () => {
    store.release(at(), owner);
    store.holdAll();
    flush();
  };
  return { store, flush, leave };
}

describe("her session ended elsewhere: the text waits in this tab for her alone", () => {
  it("the way to /login keeps the copy, named by field and visit time, never by its text", () => {
    const { store, leave } = setup();
    leave();
    expect(store.open()).toHaveLength(1);
    const fields = store.openFields();
    expect(fields).toEqual([{ field: "Neue Beobachtung", when: "08:20 – 08:28", state: "typed" }]);
    expect(JSON.stringify(fields)).not.toContain("Synthetischer Text");
    expect(signedOutUnsentLine(unsentFieldText(fields[0]), fields[0].state)).toBe("Nicht gespeichert: Neue Beobachtung (08:20 – 08:28).");
  });

  it("the same person signs in again: the same form gets the text back, marked as not saved", () => {
    const { store, leave } = setup();
    leave();
    store.belongsTo(HER);
    expect(store.held(at())?.values).toEqual({ content: "Synthetischer Text" });
    const again = {};
    store.adopt(at(), again);
    expect(store.restored(at())).toBe("typed");
  });

  it("another person signs in on this tab: everything is gone before her pages take anything", () => {
    const { store, leave } = setup();
    leave();
    store.belongsTo(OTHER);
    expect(store.open()).toEqual([]);
    expect(store.openFields()).toEqual([]);
    expect(store.held(at())).toBeNull();
    expect(store.held(at({ person: OTHER }))).toBeNull();
    expect(store.lost()).toEqual([]);
  });

  it("her own «Abmelden» deletes it, and forgets whose tab it was", () => {
    const { store, leave } = setup();
    store.signOut();
    leave();
    expect(store.open()).toEqual([]);
    store.belongsTo(HER);
    expect(store.held(at())).toBeNull();
  });

  it("a text that was on its way when the session ended comes back as «not confirmed», never as unsaved", async () => {
    const { store, leave } = setup();
    let answer!: (r: { ok: boolean }) => void;
    const sent = store.send(at(), () => new Promise<{ ok: boolean }>((resolve) => { answer = resolve; }));
    leave();
    expect(store.openFields()[0]?.state).toBe("unsure");
    store.belongsTo(HER);
    store.adopt(at(), {});
    expect(store.restored(at())).toBe("unsure");
    answer({ ok: false });
    await sent;
  });

  it("the snapshot for /login is stable between changes (no new array per read)", () => {
    const { store, leave } = setup();
    leave();
    expect(store.openFields()).toBe(store.openFields());
  });
});

describe("the way to /login", () => {
  it("after a session that ended elsewhere carries only a mark that chooses words, on a public page", () => {
    expect(SIGNED_OUT_LOGIN_PATH).toBe("/login?abgemeldet=1");
    expect(isPublicPath(new URL(SIGNED_OUT_LOGIN_PATH, "https://x.test").pathname)).toBe(true);
    expect(SIGNED_OUT_HEADING).toBe("Du bist abgemeldet");
  });
});
