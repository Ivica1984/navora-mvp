"use client";

// FIELD-NO-NET (brief docs/agents/briefs/FIELD-NO-NET.md): what she sees on /field while Yunelora cannot be reached, and
// the question before a link is followed. The rule is in `src/features/field/reach.ts`. Both live in the shell, because
// the main menu is there and because the error page of /field needs them too. Other pages do not use them.

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import {
  REACH_BACK_LABEL, REACH_CHECKING_TEXT, REACH_RETRY_LABEL, REACH_STAY_LABEL, REACH_TEXT_KEPT, reach, reachWords, type ReachView,
} from "@/features/field/reach";
import { unsentFieldText, unsentText } from "@/features/field/unsent-text";

/** A quick answer shows nothing; a question that takes longer says that the page is waiting. */
const CHECKING_SHOWN_AFTER_MS = 1_000;
const ON_SERVER: ReachView = { phase: "idle", kind: "reload" };

/**
 * Every link on /field (menu, header, day, work item) leaves the page through this one place: the tap is held back, and
 * once Yunelora answers the same link is tapped again, so it does exactly what it did before.
 */
export function useHeldLinks(active: boolean): ((event: MouseEvent<HTMLElement>) => void) | undefined {
  const router = useRouter();
  const passing = useRef<HTMLAnchorElement | null>(null);
  const hold = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link === passing.current) return;
      if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const to = new URL(link.href, window.location.href);
      const here = window.location;
      if (to.origin !== here.origin) return; // a phone number, a mail address or another site
      if (to.hash && to.pathname === here.pathname && to.search === here.search) return; // a jump on this page
      event.preventDefault();
      const href = `${to.pathname}${to.search}${to.hash}`;
      reach.run({
        by: "her",
        kind: "go",
        start: () => {
          if (!link.isConnected) return router.push(href); // the open «Mehr» list closes with the tap
          passing.current = link;
          link.click();
          passing.current = null;
        },
        leave: () => window.location.assign(to.href),
      });
    },
    [router],
  );
  return active ? hold : undefined;
}

const BUTTON = "min-h-11 rounded-lg border border-stone-400 bg-white px-3 font-semibold";

/** Stays in view above the tab bar while she scrolls, and has its own room at the end of the page, so it covers nothing. */
export function ReachNotice() {
  const view = useSyncExternalStore(reach.subscribe, reach.view, () => ON_SERVER);
  const hasText = useSyncExternalStore(unsentText.subscribe, unsentText.any, () => false);
  const [slow, setSlow] = useState(false);
  const [leaving, setLeaving] = useState<readonly string[] | null>(null);
  const before = useRef<Element | null>(null);

  useEffect(() => () => reach.clear(), []);
  useEffect(() => {
    if (view.phase !== "checking") return;
    const timer = setTimeout(() => setSlow(true), CHECKING_SHOWN_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [view.phase]);
  useEffect(() => {
    if (view.phase === "idle") before.current = null;
    if (view.phase !== "unreachable") return;
    before.current ??= document.activeElement;
    return () => setLeaving(null);
  }, [view.phase]);

  const words = reachWords(view.kind);
  const shown = view.phase === "unreachable";
  const stay = () => {
    const back = before.current;
    before.current = null;
    reach.stay();
    if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
  };
  const leave = () => {
    const fields = unsentText.open().map(unsentFieldText);
    if (fields.length > 0 && !leaving) setLeaving(fields);
    else reach.leave();
  };

  return (
    <div
      data-testid="reach-notice"
      data-phase={view.phase}
      className="sticky z-30 mx-auto max-w-xl px-4"
      style={{ bottom: "calc(var(--shell-bar-height, 0px) + 0.5rem)" }}
    >
      <div className={shown || slow ? "grid gap-2 rounded-xl border border-amber-800 bg-amber-50 p-3 text-sm text-stone-900 shadow-lg" : undefined}>
        {/* The live region is always there, so that its text is announced; the buttons stand outside it. */}
        <div role="status" data-testid="reach-notice-text" className="font-semibold">
          {slow && <p>{REACH_CHECKING_TEXT}</p>}
          {shown && !leaving && <p>{words.line}</p>}
          {shown && !leaving && hasText && <p>{REACH_TEXT_KEPT}</p>}
          {shown && leaving && <p>{words.warning}</p>}
          {shown && leaving && (
            <ul className="list-disc pl-5">
              {leaving.map((field, index) => (
                <li key={index}>{field}</li>
              ))}
            </ul>
          )}
        </div>
        {shown && !leaving && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => reach.retry()} className={`${BUTTON} col-span-2`}>{REACH_RETRY_LABEL}</button>
            <button type="button" onClick={leave} className={BUTTON}>{words.leave}</button>
            <button type="button" onClick={stay} className={BUTTON}>{REACH_STAY_LABEL}</button>
          </div>
        )}
        {shown && leaving && (
          <div className="grid gap-2">
            <button type="button" onClick={() => setLeaving(null)} className={BUTTON}>{REACH_BACK_LABEL}</button>
            <button type="button" onClick={leave} className={BUTTON}>{words.confirm}</button>
          </div>
        )}
      </div>
    </div>
  );
}
