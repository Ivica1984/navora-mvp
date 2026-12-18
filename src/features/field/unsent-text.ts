// FIELD-TEXT-KEEP (brief docs/agents/briefs/FIELD-TEXT-KEEP.md; UXR-442 #2687): text typed on /field and not yet sent
// survives the error page and the reload. Fixed, checkable rule; no AI.
//
// Where it lives: in the memory of the open tab only (this module). Never in localStorage, sessionStorage, IndexedDB, an
// address, a log or on the server. Any storage beyond the tab needs `lca` first (brief, Gate).
//
// The rule:
//   1. A form keeps a copy of what she typed while it differs from what the form showed when it opened.
//   2. The copy goes when she sends it (answered ok), cancels or empties the form, or leaves it without an error page.
//   3. Only the error page of /field holds the copies of the forms that vanished with it (`hold`).
//   4. A held copy comes back only to the same form of the same visit for the same person: all three are in its key.
//   5. A held copy of this day whose form does not exist any more (visit gone, facts signed) is deleted, and the page says
//      which field it was. Its text is never shown elsewhere and never sent.
//   6. Sign-out, or another person, deletes everything (`clear`, `belongsTo`).
//   7. SIGNED-OUT-SAID (ADR-278): when her session ends elsewhere, the protected pages close and what she typed is held
//      in this tab, for her alone: it comes back after she signs in again as the same person in the same tab. /login
//      names its field and visit time (`openFields`), never the text. Her own sign-out and another person delete it.
// Nothing here sends anything.

export type UnsentValues = Readonly<Record<string, unknown>>;

/** Whose text, on which day's page, at which visit, in which form. */
export type UnsentAt = { person: string; day: string; visit: string; place: string };

/** `typed`: not saved. `unsure`: it was sent and no answer is known, so it may be stored already. */
export type UnsentState = "typed" | "unsure";

/** A field whose text could not be brought back: the field's name and the visit's time, never the text. */
export type LostText = { field: string; when: string; state: UnsentState };

/** Held text of another day's page (for example after midnight): named with a way there, not deleted. */
export type WaitingText = LostText & { day: string };

/** One mounted form. Compared by identity only. */
export type UnsentOwner = object;

type Entry = {
  at: UnsentAt;
  field: string;
  when: string;
  values: UnsentValues;
  /** What the form showed when it opened, so a restored form still knows what «unchanged» is. */
  opened: string;
  state: UnsentState | "sending";
  /** The form that is sending it now. */
  sender?: UnsentOwner;
  owner: UnsentOwner | null;
  held: boolean;
  restored: boolean;
  /** What the form needs to send this text again as the same act (the repeat key of a time correction). */
  resend?: unknown;
};

export type KeepInput = { field: string; when: string; values: UnsentValues; opened: string };

const keyOf = (at: UnsentAt) => JSON.stringify([at.person, at.visit, at.place]);
const same = (a: UnsentValues, b: UnsentValues) => JSON.stringify(a) === JSON.stringify(b);
const NONE: readonly LostText[] = [];
const NONE_WAITING: readonly WaitingText[] = [];
const told = (entry: Entry): LostText => ({ field: entry.field, when: entry.when, state: entry.state === "typed" ? "typed" : "unsure" });

export function createUnsentText(later: (run: () => void) => void = queueMicrotask) {
  const entries = new Map<string, Entry>();
  const owners = new Map<string, { owner: UnsentOwner; onSent: () => void }>();
  const listeners = new Set<() => void>();
  let lost: readonly LostText[] = NONE;
  let shown: { person: string; day: string } | null = null;
  let waiting: readonly WaitingText[] = NONE_WAITING;
  let openList: readonly LostText[] = NONE;
  /** SIGNED-OUT-SAID: the person this tab's text belongs to, kept while no protected page is open (on /login). */
  let person: string | null = null;
  const changed = () => {
    const nextOpen = [...entries.values()].map(told);
    if (JSON.stringify(nextOpen) !== JSON.stringify(openList)) openList = nextOpen.length === 0 ? NONE : nextOpen;
    const next = shown === null ? [] : [...entries.values()]
      .filter((entry) => entry.held && entry.at.person === shown?.person && entry.at.day !== shown.day)
      .map((entry) => ({ ...told(entry), day: entry.at.day }));
    if (JSON.stringify(next) !== JSON.stringify(waiting)) waiting = next;
    for (const listener of [...listeners]) listener();
  };
  const clearAll = (): void => {
    if (entries.size === 0 && lost.length === 0) return;
    entries.clear();
    lost = NONE;
    changed();
  };
  const drop = (key: string) => {
    if (entries.delete(key)) changed();
  };

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** What a form that opens now gets back, or null. Reading changes nothing; `adopt` takes it. */
    held(at: UnsentAt): { values: UnsentValues; opened: string; resend?: unknown } | null {
      const entry = entries.get(keyOf(at));
      return entry?.held ? { values: entry.values, opened: entry.opened, resend: entry.resend } : null;
    },

    /** Keeps with the text what a second try needs to be recognised as the same act; null once it was answered. */
    keepResend(at: UnsentAt, resend: unknown): void {
      const entry = entries.get(keyOf(at));
      if (entry) entries.set(keyOf(at), { ...entry, resend: resend ?? undefined });
    },

    /** A form is on the screen. It takes a held copy; a copy left by another, closed form is not its own. */
    adopt(at: UnsentAt, owner: UnsentOwner, onSent: () => void = () => {}): void {
      const key = keyOf(at);
      owners.set(key, { owner, onSent });
      const entry = entries.get(key);
      if (!entry) return;
      if (entry.held) {
        entries.set(key, { ...entry, at, held: false, restored: true, owner });
        changed();
      } else if (entry.owner !== owner) drop(key);
      else if (entry.at.day !== at.day) entries.set(key, { ...entry, at });
    },

    /**
     * The form left the screen. React runs the clean-up of the old page and the start of the error page in one go, so
     * what nobody has held or taken again by the next microtask was closed or left by her, and goes.
     */
    release(at: UnsentAt, owner: UnsentOwner): void {
      const key = keyOf(at);
      if (owners.get(key)?.owner === owner) owners.delete(key);
      later(() => {
        const entry = entries.get(key);
        if (entry && !entry.held && entry.owner === owner && owners.get(key)?.owner !== owner) drop(key);
      });
    },

    /** She typed: the current values, or null once the form shows what it showed when it opened. */
    keep(at: UnsentAt, owner: UnsentOwner, input: KeepInput | null): void {
      const key = keyOf(at);
      if (!input) return drop(key);
      const before = entries.get(key);
      if (before && before.owner === owner && same(before.values, input.values)) return;
      entries.set(key, {
        at, ...input, owner, held: false,
        state: before?.state === "unsure" ? "unsure" : "typed",
        restored: before?.restored ?? false,
        resend: before?.resend,
      });
      changed();
    },

    /** She sends the form. Returns the answer unchanged. Only an ok answer deletes the copy, and only of what was sent. */
    async send<R extends { ok: boolean }>(at: UnsentAt, call: () => Promise<R>): Promise<R> {
      const key = keyOf(at);
      const entry = entries.get(key);
      if (!entry) return call();
      const values = entry.values;
      const sender = owners.get(key)?.owner;
      const settle = (state: UnsentState | null) => {
        const now = entries.get(key);
        if (!now || !same(now.values, values)) return; // she has typed something else since
        if (state) {
          entries.set(key, { ...now, state });
          changed();
          return;
        }
        drop(key);
        // The form came back with this text while its answer was still on the way: it must not be sent a second time.
        const shown = owners.get(key);
        if (shown && shown.owner !== sender) shown.onSent();
      };
      entries.set(key, { ...entry, state: "sending", sender });
      let result: R;
      try {
        result = await call();
      } catch (error) {
        settle("unsure");
        throw error;
      }
      settle(result.ok ? null : "typed");
      return result;
    },

    /** The error page of /field replaced the page: keep the copies of the forms that vanished with it. */
    hold(): void {
      let any = false;
      for (const [key, entry] of entries) {
        if (entry.held || owners.has(key)) continue;
        entries.set(key, { ...entry, held: true });
        any = true;
      }
      if (any) changed();
    },
    anyHeld: (): boolean => [...entries.values()].some((entry) => entry.held),

    /**
     * FIELD-NO-NET: she reloads the page herself while it holds unsent text. All forms are about to be opened anew in the
     * same step; their copies are held for them, as the error page does. `settle` then names what found no form.
     */
    holdAll(): void {
      if (entries.size === 0) return;
      for (const [key, entry] of entries) entries.set(key, { ...entry, held: true });
      changed();
    },
    /** FIELD-NO-NET: is there any text on the page that was not answered as saved? */
    any: (): boolean => entries.size > 0,
    /** FIELD-NO-NET: its fields, for the warning before she leaves. Never the text. */
    open: (): readonly LostText[] => [...entries.values()].map(told),
    /** SIGNED-OUT-SAID: the same, as a stable snapshot for a screen (/login). Never the text. */
    openFields: (): readonly LostText[] => openList,

    /**
     * SIGNED-OUT-SAID: the protected pages say whose session this tab has. Another person than the one before deletes
     * everything, also lost and held text, before her pages take anything. The first person of the tab deletes nothing.
     */
    belongsTo(next: string): void {
      const change = ownerChange(person, next);
      person = change.known;
      if (change.clear) clearAll();
    },

    /** The page of `day` is complete: what is still held for this day has no form any more. */
    settle(person: string, day: string): void {
      const gone: LostText[] = [];
      let any = shown?.person !== person || shown.day !== day;
      shown = { person, day };
      for (const [key, entry] of entries) {
        if (entry.at.person !== person) {
          entries.delete(key);
          any = true;
        } else if (entry.held && entry.at.day === day) {
          entries.delete(key);
          any = true;
          gone.push(told(entry));
        }
      }
      if (gone.length > 0) lost = [...lost, ...gone];
      if (any) changed();
    },
    lost: (): readonly LostText[] => lost,
    /** Held text of other days, for the page of the day on the screen. */
    waiting: (): readonly WaitingText[] => waiting,
    dismissLost(): void {
      lost = NONE;
      changed();
    },

    /** The line at a form whose text came back, or null. While its answer is still on the way, the result is not known. */
    restored(at: UnsentAt): UnsentState | null {
      const entry = entries.get(keyOf(at));
      if (!entry?.restored || entry.held) return null;
      if (entry.state === "sending" && entry.sender === entry.owner) return "typed"; // her own tap, the button says so
      return entry.state === "typed" ? "typed" : "unsure";
    },

    /** CGR-375: this form was sent and got no answer, and its text still stands in it (it never left the page). */
    unsure(at: UnsentAt): boolean {
      const entry = entries.get(keyOf(at));
      return entry !== undefined && !entry.held && !entry.restored && entry.state === "unsure";
    },

    /** Deletes everything. Her own sign-out also forgets whose text it was. */
    signOut(): void {
      person = null;
      clearAll();
    },

    clear: clearAll,
  };
}

/**
 * SIGNED-OUT-SAID (ADR-278): who the text belongs to, as the protected layout says it. `person` null: not known right now
 * (the sign-in service did not answer); that changes nothing. Another person, once known, deletes everything.
 */
export function ownerChange(known: string | null, person: string | null): { clear: boolean; known: string | null } {
  if (person === null) return { clear: false, known };
  return { clear: known !== null && known !== person, known: person };
}

export type UnsentTextStore = ReturnType<typeof createUnsentText>;

/** The one of this tab. Written only by handlers and effects in the browser, never during a server render. */
export const unsentText: UnsentTextStore = createUnsentText();

// Words: PROPOSED by `eng`, `uxa` and `cra` decide at the gate.
export const UNSENT_BACK_TEXT = "Dein Text ist wieder da. Er ist noch nicht gespeichert.";
export const UNSENT_BACK_UNSURE_TEXT =
  "Die Seite ist neu geladen. Dein Text ist wieder da. Ob er schon gespeichert wurde, ist nicht bestätigt. Bitte zuerst prüfen, ob er schon auf der Karte steht.";
/** CGR-375: at a form whose text was sent without an answer. */
export const UNSENT_UNSURE_TEXT = "Dieser Text ist vielleicht schon gespeichert. Bitte zuerst prüfen, bevor du nochmals speicherst.";
export const UNSENT_HELD_TEXT = "Dein nicht gesendeter Text ist noch da, solange du diesen Tab nicht schliesst oder im Browser neu lädst.";
export const UNSENT_DISMISS_LABEL = "Verstanden";

export function unsentBackText(state: UnsentState): string {
  return state === "unsure" ? UNSENT_BACK_UNSURE_TEXT : UNSENT_BACK_TEXT;
}

export function unsentLostText(item: LostText): string {
  const what = `${item.field}${item.when ? ` (${item.when})` : ""}`;
  return item.state === "unsure"
    ? `Dein Text konnte nicht zurückgeholt werden: ${what}. Ob er gespeichert wurde, ist nicht bestätigt.`
    : `Dein Text konnte nicht zurückgeholt werden: ${what}. Er wurde nicht gespeichert.`;
}

/** FIELD-NO-NET: one field in the warning before she leaves. */
export function unsentFieldText(item: LostText): string {
  return `${item.field}${item.when ? ` (${item.when})` : ""}`;
}

export const UNSENT_WAITING_LINK = "Zu diesem Tag";

export function unsentWaitingText(item: WaitingText, day: string): string {
  const what = `${item.field}${item.when ? ` (${item.when})` : ""}`;
  return item.state === "unsure"
    ? `Dein Text vom ${day} ist noch da: ${what}. Ob er gespeichert wurde, ist nicht bestätigt.`
    : `Dein Text vom ${day} ist noch da: ${what}. Er ist noch nicht gespeichert.`;
}
