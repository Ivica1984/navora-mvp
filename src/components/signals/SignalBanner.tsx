"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { takeSignal } from "@/features/signals/commands";
import { NO_ANSWER, loadCounts, oneRead, readCounts, retryFailedCounts, readMySignals, type Shown } from "@/features/signals/signal-reads";
import {
  SIGNAL_POLL_MS,
  reasonText,
  signalHref,
  signalNextStep,
  signalTakeable,
  signalText,
  signalWhen,
  splitSignals,
  takenText,
  type SignalRow,
} from "@/features/signals/rules";
import {
  AGAIN_LINE_CLASS,
  SIGNAL_NOT_CURRENT_LABEL,
  SIGNALS_CURRENT_AGAIN_TEXT,
  SIGNALS_RETRY_LABEL,
  bannerNotice,
  initialBannerState,
  onReadFailed,
  onReadOk,
  onServerLoad,
  showsEmptyMarker,
  signalsRetryFailedText,
  type BannerState,
  type SignalLoad,
} from "@/features/signals/banner-state";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { useLeaveSignedOut } from "@/lib/ui/leave-signed-out";

// SIG1-3 / SIG1-4: P1 safety signals of the signed-in person at the top of /field, /team and OPS1, refreshed every
// 30 s without a reload. "Ich übernehme" records who takes it; the signal stays open until its cause ends (CR-041).
// UX1-22 (ADR-109): `onRows` reports the rows on screen, so a list below that points up to a signal card ("Steht oben
// als Sicherheitssignal") follows the cards as they are polled, never a card that is gone.
// S-1 (banner-state.ts): a failed read never empties the banner and never looks like «no signal». Without any
// successful read the banner shows one visible `role=alert` line; after one, the last known cards stay and the line
// says they are not current. A poll still running when the next one is due counts as failed (no answer within one
// interval). «Erneut laden» reads at once.
// SIG-RUN-HEALTH (A6, UXR-395 P-3): `after` (the team's evaluator line) stands at the end of the section, after the open
// P1 cards and never above or between them; without cards it stands alone in the section (the empty marker stays).
// SIG-RUN-ISOLATE-F1 (F2): when one organisation's evaluation failed in a successful read, the line says the signals are
// not completely checked (`partial`, first, as the S-1 line) and that organisation's cards keep their place and colour
// with a «nicht aktuell» mark. State rows never become cards (banner-state.ts splits them off).
// QUEUE-READ (ADR-273): the read is an ordinary request, so nothing she taps waits for it. Which answer counts when a read
// and a page load cross is said in signal-reads.ts. After «Ich übernehme» a running read is dropped and asked again.
// SIGNAL-READ-LIMIT (ADR-280): a read still open at the next tick is dropped, counted as failed (S-1) and asked anew, so
// the banner is current again within one interval once the server answers, without a reload. «Erneut laden» always asks
// at once (it drops a hanging read), stays focusable while it reads (aria-disabled, as NotLoaded), starts no second read
// on a second tap, and when it fails again a line says so with the time (UXR-490). That line goes with the next good read.
// UXR-505: when the notice line goes while her focus is inside it (her own «Erneut laden» succeeded, or the 30 s read
// recovered while she was on the button), the focus goes to a short status line in the notice's place instead of
// falling to <body>. It keys on «the focus was in the line when the line went», read when React detaches the line's ref
// (before the node is removed), not on who asked. The line stays until her focus leaves it or a notice comes back.
export default function SignalBanner({ initial, onRows, after = null }: { initial: SignalLoad; onRows?: (rows: SignalRow[]) => void; after?: ReactNode }) {
  const hydrated = useHydrated(); // TEAM-1-F3: write buttons not tappable before hydration
  const [held, setHeld] = useState<{ banner: BannerState; shown: Shown; retryFailedAt: number | null }>(() => ({
    banner: initialBannerState(initial, Date.now()),
    shown: { readAt: initial.readAt ?? null, loadedAt: performance.now() },
    retryFailedAt: null,
  }));
  const state = held.banner;
  // SIGNED-OUT-SAID (ADR-278): her session has ended → /login says so, within one poll (30 s) of the end.
  const leaveSignedOut = useLeaveSignedOut();
  const [signalRead] = useState(() => oneRead(readMySignals, (r, askedAt) => {
    if (!r.ok && r.signedOut) leaveSignedOut();
    setHeld((h) => {
    if (!readCounts(h.shown, askedAt, r)) return h;
    if (!r.ok) return { ...h, banner: onReadFailed(h.banner) };
    return { banner: onReadOk(r.rows, Date.now()), shown: { ...h.shown, readAt: r.readAt }, retryFailedAt: null };
    });
  }, NO_ANSWER));
  const [pending, setPending] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const retryOpen = useRef(false); // a second tap while «Erneut laden» reads starts no second read
  const [error, setError] = useState<string | null>(null);
  const rows = state.rows;

  // UXR-505: the notice line reports, when React detaches it (before the node leaves the document), whether her focus was
  // inside it; only then the status line comes. A notice that comes back takes the place again (the status line goes).
  const [currentAgain, setCurrentAgain] = useState(false);
  const noticeEl = useRef<HTMLDivElement | null>(null);
  const noticeRef = useCallback((el: HTMLDivElement | null) => {
    if (el) {
      noticeEl.current = el;
      setCurrentAgain(false);
      return;
    }
    const gone = noticeEl.current;
    noticeEl.current = null;
    if (gone && gone.contains(document.activeElement)) setCurrentAgain(true);
  }, []);
  const againEl = useRef<HTMLDivElement | null>(null);

  // A server refresh (router.refresh after a command) brings a new read (derived during render, not in an effect).
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setHeld((h) => {
      if (!loadCounts(h.shown, initial.readAt ?? null)) return h;
      const banner = onServerLoad(h.banner, initial, Date.now());
      return initial.unavailable
        ? { ...h, banner }
        : { banner, shown: { readAt: initial.readAt ?? null, loadedAt: performance.now() }, retryFailedAt: null };
    });
  }

  useEffect(() => {
    const id = setInterval(() => { void signalRead.tick(); }, SIGNAL_POLL_MS);
    return () => {
      signalRead.drop();
      clearInterval(id);
    };
  }, [signalRead]);

  useEffect(() => {
    onRows?.(rows);
  }, [rows, onRows]);

  async function take(signalId: string) {
    setPending(signalId);
    setError(null);
    const r = await takeSignal({ signalId, idempotencyKey: crypto.randomUUID() });
    setPending(null);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    await signalRead.read();
  }

  async function retry() {
    if (retryOpen.current) return;
    retryOpen.current = true;
    setRetrying(true);
    const askedAt = performance.now(); // read() asks at once; a page load after this time is newer than the retry
    const answer = await signalRead.read();
    retryOpen.current = false;
    setRetrying(false);
    // null: another read took its place («Ich übernehme», the page went away); that read speaks for itself.
    const at = Date.now();
    setHeld((h) => (retryFailedCounts(h.shown, askedAt, answer) ? { ...h, retryFailedAt: at } : h));
  }

  const notice = bannerNotice(state);
  const hasNotice = notice !== null;
  const showAgain = currentAgain && !hasNotice;
  useLayoutEffect(() => {
    if (showAgain) againEl.current?.focus();
  }, [showAgain]);
  // SIG-RUN-ISOLATE-F1 (F2): the partial line uses the S-1 pattern (same place, colour and «Erneut laden»), its own test id.
  const noticeClass = "flex flex-wrap items-center gap-2 rounded-xl border-l-4 border-rose-700 bg-rose-50 p-3 font-semibold text-rose-900";
  const retryButton = (
    <button type="button" onClick={retry} aria-disabled={retrying || undefined} aria-busy={retrying || undefined}
            className="min-h-11 rounded-lg border border-rose-800 px-3 font-bold text-rose-900 aria-disabled:opacity-60">
      {SIGNALS_RETRY_LABEL}
    </button>
  );
  // UXR-498 (TEAM-FOLLOWUPS): a key per failed retry re-mounts the line, so a second failure in the same minute (same
  // hh:mm text) is a new node inside the alert and is announced again instead of an unchanged DOM.
  const retryFailed = held.retryFailedAt !== null && (
    <span key={held.retryFailedAt} data-testid="safety-signals-retry-failed" className="basis-full font-normal">
      {signalsRetryFailedText(held.retryFailedAt)}
    </span>
  );
  const noticeLine = notice && (notice.status === "partial" ? (
    <div key="notice" ref={noticeRef} role="alert" data-testid="safety-signals-not-current" data-status={notice.status} className={noticeClass}>
      <span>{notice.text}</span>
      {retryButton}
      {retryFailed}
    </div>
  ) : (
    <div key="notice" ref={noticeRef} role="alert" data-testid="safety-signals-unavailable" data-status={notice.status} className={noticeClass}>
      <span>{notice.text}</span>
      {retryButton}
      {retryFailed}
    </div>
  ));
  // SIGNAL-AGAIN-STYLE (UXR-509, TEAM-FOLLOWUPS): the line is neutral (stone border, secondary text), never the green
  // `success` style: inside the safety area green could read as «all clear», which the words do not say (K4).
  // UXR-505: in the notice's place (same child index, so `after` keeps its element). Focused once; it goes when her focus
  // leaves it (not when the whole window loses focus: then the element is still the active one).
  const againLine = showAgain && (
    <div key="again" ref={againEl} role="status" tabIndex={-1} data-testid="safety-signals-current-again"
         onBlur={(e) => { if (document.activeElement !== e.currentTarget) setCurrentAgain(false); }}
         className={AGAIN_LINE_CLASS}>
      {SIGNALS_CURRENT_AGAIN_TEXT}
    </div>
  );

  const { open, taken } = splitSignals(rows);
  // SIGNAL-RETRY-FOCUS (ADR-286): one stable tree in every state of the banner's own read. The root is always a Fragment
  // [empty marker | nothing, section | nothing], and inside the section every part keeps its index (notice, open list,
  // taken list, error, `after`), so a change between «current and empty», «nicht aktualisiert» and «signals listed»
  // never re-mounts the `after` slot: «Erneut laden» of the team's run line keeps its element and her focus.
  // What is on screen is unchanged: the empty marker and the section exactly as before; `aria-live` only while signals
  // are listed; the error line only with signals (as before).
  const listed = open.length > 0 || taken.length > 0;
  const emptyMarker = !listed && showsEmptyMarker(state);
  const showSection = listed || !emptyMarker || Boolean(after) || showAgain; // UXR-505: the section holds the line
  const section = showSection && (
    <section aria-label="Sicherheitssignale" aria-live={listed ? "polite" : undefined} data-testid="safety-signals" className="mb-4 grid gap-2 text-sm">
      {noticeLine || againLine}
      {open.length > 0 && (
        <ol aria-label="Offene Sicherheitssignale" className="grid gap-2">
          {open.map((s) => (
            <li key={s.signal_id} data-testid="safety-signal" data-kind={s.signal_kind} data-visit-date={s.visit_date}
                className="rounded-xl border-l-4 border-rose-700 bg-rose-50 p-3">
              <p className="font-bold text-rose-900">
                {signalText(s.signal_kind)}
                {s.not_current && (
                  <span data-testid="safety-signal-not-current"
                        className="ml-2 rounded border border-rose-800 px-1.5 py-0.5 text-xs font-bold text-rose-900">
                    {SIGNAL_NOT_CURRENT_LABEL}
                  </span>
                )}
              </p>
              <p className="text-rose-900/80">
                <Link href={signalHref(s)} className="underline">{signalWhen(s)}</Link>
                {reasonText(s.reason, Boolean(s.outside_none)) ? ` · ${reasonText(s.reason, Boolean(s.outside_none))}` : ""}
              </p>
              {/* SIG1-C1: taken by a care assistant; the step to Operations still follows until a registered nurse takes it.
                  LEAVE1-14: taken by a person whose access has ended; it stops nothing. */}
              {(s.taken_awaits_rn || s.taker_access_ended) && (
                <p data-testid="safety-signal-taken-by" className="font-semibold text-rose-900">{takenText(s)}</p>
              )}
              {/* BK-e1b / CGR-253 / UXR-245 (ADR-203 (18)): a kind nobody can take shows the next step, no button. */}
              {signalNextStep(s) && (
                <p data-testid="safety-signal-next-step" className="font-semibold text-rose-900">{signalNextStep(s)}</p>
              )}
              {signalTakeable(s) && (
                <button type="button" disabled={pending === s.signal_id || !hydrated} onClick={() => take(s.signal_id)}
                        className="mt-2 min-h-11 rounded-lg bg-rose-800 px-4 font-bold text-white disabled:opacity-60">
                  Ich übernehme
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
      {taken.length > 0 && (
        <ul aria-label="Übernommene Sicherheitssignale" className="grid gap-1">
          {taken.map((s) => (
            <li key={s.signal_id} data-testid="safety-signal-taken" data-kind={s.signal_kind} data-visit-date={s.visit_date}
                className="rounded-lg bg-stone-100 p-2">
              <span className="font-semibold">{signalText(s.signal_kind)}</span>
              {" · "}
              <Link href={signalHref(s)} className="underline">{signalWhen(s)}</Link>
              {" · "}
              <span data-testid="safety-signal-taken-by">{takenText(s)}</span>
              {s.not_current && (
                <>
                  {" · "}
                  <span data-testid="safety-signal-not-current" className="font-bold">{SIGNAL_NOT_CURRENT_LABEL}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {listed && error && <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 font-semibold text-rose-800">{error}</p>}
      {after}
    </section>
  );
  return (
    <>
      {emptyMarker && <div data-testid="safety-signals-empty" hidden />}
      {section}
    </>
  );
}
