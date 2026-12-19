"use client";

// FIELD-TEXT-KEEP (brief docs/agents/briefs/FIELD-TEXT-KEEP.md): the React side. The rule is in
// `src/features/field/unsent-text.ts`; the behaviour in the real app is tests/e2e/field-text-keep.spec.ts.
//
// Only /field has `UnsentTextPage`. Without it (/team, /operations, /intake) a shared form behaves as before.

import Link from "next/link";
import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore,
  type ComponentProps, type ReactNode,
} from "react";
import { formatShortDate } from "@/features/field/rules";
import {
  UNSENT_DISMISS_LABEL, UNSENT_UNSURE_TEXT, UNSENT_WAITING_LINK, unsentBackText, unsentLostText, unsentText, unsentWaitingText,
  type LostText, type UnsentAt, type UnsentValues, type WaitingText,
} from "@/features/field/unsent-text";

const PageContext = createContext<{ person: string; day: string } | null>(null);
const VisitContext = createContext<{ person: string; day: string; visit: string; when: string } | null>(null);
const NO_LOST: readonly LostText[] = [];
const NO_WAITING: readonly WaitingText[] = [];

/** The page of one person and one day. After its forms have taken their text, what is left has no form any more. */
export function UnsentTextPage({ person, day, children }: { person: string | undefined; day: string; children: ReactNode }) {
  useEffect(() => {
    if (person) unsentText.settle(person, day);
  }, [person, day]);
  const value = useMemo(() => (person ? { person, day } : null), [person, day]);
  return <PageContext.Provider value={value}>{children}</PageContext.Provider>;
}

/** Everything typed below belongs to this visit. `when` is its time on screen, for the line about text that is lost. */
export function UnsentTextVisit({ visit, when, children }: { visit: string; when: string; children: ReactNode }) {
  const page = useContext(PageContext);
  const value = useMemo(() => (page ? { ...page, visit, when } : null), [page, visit, when]);
  return <VisitContext.Provider value={value}>{children}</VisitContext.Provider>;
}

export type Unsent = {
  /** What a form at `place` gets back. Only for the first value of a state (`useState(() => …)`). */
  held: (place: string) => UnsentValues | null;
  /** What was kept with the text for a second try (`keepResend`), or null. Only for a first value. */
  heldResend: (place: string) => unknown;
  keepResend: (place: string, resend: unknown) => void;
  /** Sends the form at `place`; the answer is returned unchanged. */
  send: <R extends { ok: boolean }>(place: string, call: () => Promise<R>) => Promise<R>;
};

export function useUnsent(): Unsent {
  const at = useContext(VisitContext);
  return useMemo<Unsent>(
    () => ({
      held: (place) => (at ? unsentText.held({ ...at, place })?.values ?? null : null),
      heldResend: (place) => (at ? unsentText.held({ ...at, place })?.resend ?? null : null),
      keepResend: (place, resend) => {
        if (at) unsentText.keepResend({ ...at, place }, resend);
      },
      send: (place, call) => (at ? unsentText.send({ ...at, place }, call) : call()),
    }),
    [at],
  );
}

/** A held text value as a string, for the first value of a controlled field. */
export function heldText(values: UnsentValues | null, name: string): string | null {
  const value = values?.[name];
  return typeof value === "string" ? value : null;
}

function useAt(place: string): (UnsentAt & { when: string }) | null {
  const visit = useContext(VisitContext);
  return useMemo(() => (visit ? { ...visit, place } : null), [visit, place]);
}

/** The line at a form whose text came back. */
export function UnsentBackLine({ place }: { place: string }) {
  const at = useAt(place);
  const state = useSyncExternalStore(
    unsentText.subscribe,
    useCallback(() => (at ? unsentText.restored(at) : null), [at]),
    () => null,
  );
  const unsure = useSyncExternalStore(
    unsentText.subscribe,
    useCallback(() => (at ? unsentText.unsure(at) : false), [at]),
    () => false,
  );
  if (unsure) {
    return (
      <p data-testid="unsent-unsure" className="rounded-lg border border-amber-800 bg-amber-50 p-2 text-sm font-semibold text-stone-900">
        {UNSENT_UNSURE_TEXT}
      </p>
    );
  }
  if (!state) return null;
  return (
    <p role="status" data-testid="unsent-restored" className="rounded-lg border border-stone-300 bg-stone-50 p-2 text-sm font-semibold text-stone-900">
      {unsentBackText(state)}
    </p>
  );
}

/** Unsent text that is component state instead of form fields (notes and their draft). `values` null: nothing unsent. */
export function useUnsentState(place: string, field: string, values: UnsentValues | null): void {
  const at = useAt(place);
  const [owner] = useState(() => ({}));
  useEffect(() => {
    if (!at) return;
    unsentText.adopt(at, owner);
    return () => unsentText.release(at, owner);
  }, [at, owner]);
  useEffect(() => {
    if (at) unsentText.keep(at, owner, values ? { field, when: at.when, values, opened: "" } : null);
  }, [at, owner, field, values]);
}

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const isControl = (el: Element): el is Control =>
  (el instanceof HTMLInputElement && !["hidden", "submit", "button"].includes(el.type)) || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
const controls = (form: HTMLFormElement): Control[] => Array.from(form.elements).filter(isControl).filter((el) => el.name !== "");
const isCheck = (el: Control): el is HTMLInputElement => el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio");

function readForm(form: HTMLFormElement): UnsentValues {
  const values: Record<string, string | boolean> = {};
  for (const el of controls(form)) {
    if (!isCheck(el)) values[el.name] = el.value;
    else if (el.type === "checkbox") values[el.name] = el.checked;
    else values[el.name] = el.checked ? el.value : (values[el.name] ?? "");
  }
  return values;
}

function writeForm(form: HTMLFormElement, values: UnsentValues): void {
  for (const el of controls(form)) {
    if (!(el.name in values)) continue;
    const value = values[el.name];
    if (!isCheck(el)) el.value = String(value);
    else el.checked = el.type === "checkbox" ? value === true : el.value === value;
  }
}

/**
 * A form on a visit whose typed fields survive the error page: a plain `<form>` with a place in the visit and the name of
 * its text field. `watch` names a value that code (not typing) may change in a controlled field of the form.
 */
export function UnsentForm({ place, field, watch, onTyped, onInput, ref: outer, children, ...form }: ComponentProps<"form"> & {
  place: string; field: string; watch?: unknown;
  /**
   * FIELD-DEGRADE-1-F1: told whether the form now differs from how it opened (or came back with her text), so a list
   * that holds the form can keep its row while a later read of the list fails (`useKeptRows`).
   */
  onTyped?: (on: boolean) => void;
}) {
  const at = useAt(place);
  const [owner] = useState(() => ({}));
  const [held] = useState(() => (at ? unsentText.held(at) : null));
  const ref = useRef<HTMLFormElement>(null);
  const opened = useRef<string | null>(null);
  const typedRef = useRef(onTyped);
  useEffect(() => {
    typedRef.current = onTyped;
  }, [onTyped]);
  const attach = useCallback((el: HTMLFormElement | null) => {
    ref.current = el;
    if (typeof outer === "function") outer(el);
  }, [outer]);

  useLayoutEffect(() => {
    if (!ref.current || opened.current !== null) return;
    opened.current = held ? held.opened : JSON.stringify(readForm(ref.current));
    if (held) writeForm(ref.current, held.values);
    if (held) typedRef.current?.(true);
  }, [held]);

  useEffect(() => {
    if (!at) return;
    unsentText.adopt(at, owner, () => ref.current?.reset());
    return () => unsentText.release(at, owner);
  }, [at, owner]);

  const remember = useCallback(() => {
    if (!at || !ref.current || opened.current === null) return;
    const values = readForm(ref.current);
    const unchanged = JSON.stringify(values) === opened.current;
    unsentText.keep(at, owner, unchanged ? null : { field, when: at.when, values, opened: opened.current });
    typedRef.current?.(!unchanged);
  }, [at, owner, field]);
  useEffect(() => {
    if (watch !== undefined) remember();
  }, [watch, remember]);

  return (
    <form
      {...form}
      ref={attach}
      onInput={(event) => {
        remember();
        onInput?.(event);
      }}
    >
      <UnsentBackLine place={place} />
      {children}
    </form>
  );
}

/** Text that could not be brought back: which field, at which visit time. Never the text itself. */
export function UnsentLostNotice() {
  const lost = useSyncExternalStore(unsentText.subscribe, unsentText.lost, () => NO_LOST);
  const ref = useRef<HTMLDivElement>(null);
  // The page may come back scrolled to a card further down; a loss outside the screen would still be a silent one.
  useEffect(() => {
    if (lost.length > 0) ref.current?.scrollIntoView({ block: "center" });
  }, [lost]);
  if (lost.length === 0) return null;
  return (
    <div ref={ref} role="alert" data-testid="unsent-lost" className="mb-4 grid gap-2 rounded-xl border border-amber-800 bg-amber-50 p-3 text-sm font-semibold text-stone-900">
      {lost.map((item, index) => (
        <p key={index}>{unsentLostText(item)}</p>
      ))}
      <button type="button" onClick={() => unsentText.dismissLost()} className="min-h-11 rounded-lg border border-stone-400 bg-white font-semibold">
        {UNSENT_DISMISS_LABEL}
      </button>
    </div>
  );
}

/** Text she typed on another day's page (for example before midnight): which field, and the way to that day. */
export function UnsentWaitingNotice() {
  const waiting = useSyncExternalStore(unsentText.subscribe, unsentText.waiting, () => NO_WAITING);
  if (waiting.length === 0) return null;
  return (
    <div role="status" data-testid="unsent-waiting" className="mb-4 grid gap-2 rounded-xl border border-stone-300 bg-stone-50 p-3 text-sm font-semibold text-stone-900">
      {waiting.map((item, index) => (
        <div key={index}>
          <p>{unsentWaitingText(item, formatShortDate(item.day))}</p>
          <Link href={`/field?datum=${item.day}`} className="flex min-h-11 items-center underline underline-offset-4">
            {UNSENT_WAITING_LINK}
          </Link>
        </div>
      ))}
    </div>
  );
}

/**
 * In the protected layout. Its `person` says whose session this tab has: another person than the one before deletes
 * everything, before her pages paint (a layout effect; held text is keyed by person, so no form of hers ever took it).
 * `person` null means «not known right now» (the sign-in service did not answer): that deletes nothing.
 *
 * SIGNED-OUT-SAID (ADR-278): when the protected pages close (her session ended elsewhere, the way to /login), what she
 * typed is held in this tab, for her alone, and comes back after she signs in again as the same person. Her own
 * «Abmelden» deletes it before the request is sent (`forgetOnSignOut`); a reload or a closed tab empties the memory.
 */
export function ForgetUnsentText({ person }: { person: string | null }) {
  useLayoutEffect(() => {
    if (person) unsentText.belongsTo(person);
  }, [person]);
  useEffect(() => () => unsentText.holdAll(), []);
  return null;
}

/** Her own «Abmelden» (menu, /start, «Zugang beendet»): what she typed goes before the request is sent. */
export function forgetOnSignOut(): void {
  unsentText.signOut();
}

/**
 * The «Zugang beendet» screen (LEAVE1-6): her access has ended, so nothing she typed is kept for later (conservative
 * default of SIGNED-OUT-SAID A3 until `lca` answers #2806).
 */
export function ForgetUnsentTextNow() {
  useLayoutEffect(() => {
    unsentText.signOut();
  }, []);
  return null;
}
