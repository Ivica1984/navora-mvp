"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SIGNALS_RETRY_LABEL, clockTime } from "@/features/signals/banner-state";
import { NO_ANSWER, loadCounts, oneRead, readCounts, retryFailedCounts, readSignalRunState, type Shown } from "@/features/signals/signal-reads";
import { SIGNAL_POLL_MS } from "@/features/signals/rules";
import { useLeaveSignedOut } from "@/lib/ui/leave-signed-out";
import { RUN_STATE_RETRY_NAME, runStateRetryFailedText, teamRunLine, type TeamRunLine, type TeamRunState } from "@/features/signals/run-health";

// SIG-RUN-HEALTH (A5–A7; UXR-395 P-3, P-4): the team's own evaluator line on /team. It stands inside «Sicherheitssignale»
// AFTER the open P1 cards (SignalBanner `after`), never above or between them; the S-1 read-failure line stays first.
// Polled with the banner (30 s). A failed read is «Status unbekannt» with «Erneut laden», never silence (AUT-188).
// SIGNAL-READ-LIMIT (CGR-403, ADR-280): a read still open at the next tick is dropped and counts as failed (`rows` null),
// and a new one is asked; so an empty line never stands for a read that hangs, at most 60 s. «Erneut laden» always asks
// at once, stays focusable while it reads, and when it fails again a line says so with the time (UXR-490).

/**
 * The team's run state, read on the server first and then polled; `null` = the last read failed. `renderedAt`: when the
 * server began this page, undefined if unknown. QUEUE-READ (ADR-273): an ordinary request; which answer counts is said in signal-reads.ts.
 */
export function useSignalRunState(initial: TeamRunState[] | null, renderedAt: number | undefined) {
  const loadReadAt = renderedAt ?? null;
  const [held, setHeld] = useState<{ rows: TeamRunState[] | null; shown: Shown; retryFailedAt: number | null }>(() => ({
    rows: initial,
    shown: { readAt: loadReadAt, loadedAt: performance.now() },
    retryFailedAt: null,
  }));
  const [retrying, setRetrying] = useState(false);
  const leaveSignedOut = useLeaveSignedOut(); // SIGNED-OUT-SAID (ADR-278)
  const [stateRead] = useState(() => oneRead(readSignalRunState, (answer, askedAt) => {
    if (!answer.ok && answer.signedOut) leaveSignedOut();
    setHeld((h) => {
      if (!readCounts(h.shown, askedAt, answer)) return h;
      if (!answer.ok) return { ...h, rows: null };
      return { rows: answer.rows, shown: { ...h.shown, readAt: answer.readAt }, retryFailedAt: null };
    });
  }, NO_ANSWER));
  const retryOpen = useRef(false);

  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setHeld((h) => {
      if (!loadCounts(h.shown, loadReadAt)) return h;
      if (initial === null) return { ...h, rows: null };
      return { rows: initial, shown: { readAt: loadReadAt, loadedAt: performance.now() }, retryFailedAt: null };
    });
  }

  useEffect(() => {
    const id = setInterval(() => { void stateRead.tick(); }, SIGNAL_POLL_MS);
    return () => {
      stateRead.drop();
      clearInterval(id);
    };
  }, [stateRead]);

  const retry = useCallback(async () => {
    if (retryOpen.current) return;
    retryOpen.current = true;
    setRetrying(true);
    const askedAt = performance.now(); // read() asks at once; a page load after this time is newer than the retry
    const answer = await stateRead.read();
    retryOpen.current = false;
    setRetrying(false);
    const at = Date.now();
    setHeld((h) => (retryFailedCounts(h.shown, askedAt, answer) ? { ...h, retryFailedAt: at } : h));
  }, [stateRead]);

  const retryFailed = held.retryFailedAt === null ? null : runStateRetryFailedText(clockTime(held.retryFailedAt));
  return { line: teamRunLine(held.rows), retry, retrying, retryFailed, retryFailedAt: held.retryFailedAt };
}

/** A6: amber `attention` with ⚠ and the word, role=status (announced once on change); «läuft nicht» keeps role=alert. */
export function SignalRunLineView({ line, onRetry, retrying, retryFailed = null, retryFailedAt = null }: {
  line: TeamRunLine; onRetry: () => void; retrying: boolean;
  /** UXR-498: the time of the failed retry; a new key per failure re-mounts the line so a second failure in the same
   *  minute (same hh:mm text) is announced again. */
  retryFailedAt?: number | null;
  /** SIGNAL-READ-LIMIT (UXR-490): «Erneut laden» failed again, with the time; shown only with «Status unbekannt». */
  retryFailed?: string | null;
}) {
  const down = line.kind === "down";
  return (
    <div role={down ? "alert" : "status"} data-testid="signal-run-line" data-state={line.kind}
         className={`flex flex-wrap items-center gap-2 rounded-xl border p-3 text-sm ${down
           ? "border-rose-300 bg-rose-50 text-rose-900"
           : "border-amber-400 bg-amber-50 text-amber-950"}`}>
      <p className="break-words font-bold">
        {!down && <span aria-hidden="true">⚠ </span>}{line.text}
        {line.consequence && <span className="font-normal"> {line.consequence}</span>}
      </p>
      {line.kind === "unknown" && (
        <button type="button" onClick={onRetry} aria-label={RUN_STATE_RETRY_NAME}
                aria-disabled={retrying || undefined} aria-busy={retrying || undefined}
                className="min-h-11 rounded-lg border border-amber-800 px-3 font-bold text-amber-950 aria-disabled:opacity-60">
          {SIGNALS_RETRY_LABEL}
        </button>
      )}
      {line.kind === "unknown" && retryFailed && (
        <p key={retryFailedAt ?? "retry-failed"} data-testid="signal-run-line-retry-failed" className="basis-full">{retryFailed}</p>
      )}
    </div>
  );
}
