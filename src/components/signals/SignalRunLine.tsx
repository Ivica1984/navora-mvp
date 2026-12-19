"use client";

import { useCallback, useEffect, useState } from "react";
import { SIGNALS_RETRY_LABEL } from "@/features/signals/banner-state";
import { loadCounts, oneRead, readCounts, readSignalRunState, type Shown } from "@/features/signals/signal-reads";
import { SIGNAL_POLL_MS } from "@/features/signals/rules";
import { useLeaveSignedOut } from "@/lib/ui/leave-signed-out";
import { RUN_STATE_RETRY_NAME, teamRunLine, type TeamRunLine, type TeamRunState } from "@/features/signals/run-health";

// SIG-RUN-HEALTH (A5–A7; UXR-395 P-3, P-4): the team's own evaluator line on /team. It stands inside «Sicherheitssignale»
// AFTER the open P1 cards (SignalBanner `after`), never above or between them; the S-1 read-failure line stays first.
// Polled with the banner (30 s). A failed read is «Status unbekannt» with «Erneut laden», never silence (AUT-188).

/**
 * The team's run state, read on the server first and then polled; `null` = the last read failed. `renderedAt`: when the
 * server began this page, undefined if unknown. QUEUE-READ (ADR-273): an ordinary request; which answer counts is said in signal-reads.ts.
 */
export function useSignalRunState(initial: TeamRunState[] | null, renderedAt: number | undefined) {
  const loadReadAt = renderedAt ?? null;
  const [held, setHeld] = useState<{ rows: TeamRunState[] | null; shown: Shown }>(() => ({
    rows: initial,
    shown: { readAt: loadReadAt, loadedAt: performance.now() },
  }));
  const [retrying, setRetrying] = useState(false);
  const leaveSignedOut = useLeaveSignedOut(); // SIGNED-OUT-SAID (ADR-278)
  const [stateRead] = useState(() => oneRead(readSignalRunState, (answer, askedAt) => {
    if (!answer.ok && answer.signedOut) leaveSignedOut();
    setHeld((h) => {
      if (!readCounts(h.shown, askedAt, answer)) return h;
      if (!answer.ok) return { ...h, rows: null };
      return { rows: answer.rows, shown: { ...h.shown, readAt: answer.readAt } };
    });
  }));

  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setHeld((h) => {
      if (!loadCounts(h.shown, loadReadAt)) return h;
      if (initial === null) return { ...h, rows: null };
      return { rows: initial, shown: { readAt: loadReadAt, loadedAt: performance.now() } };
    });
  }

  useEffect(() => {
    const id = setInterval(() => { if (!stateRead.isOpen()) void stateRead.read(); }, SIGNAL_POLL_MS);
    return () => {
      stateRead.drop();
      clearInterval(id);
    };
  }, [stateRead]);

  const retry = useCallback(async () => {
    if (stateRead.isOpen()) return;
    setRetrying(true);
    await stateRead.read();
    setRetrying(false);
  }, [stateRead]);

  return { line: teamRunLine(held.rows), retry, retrying };
}

/** A6: amber `attention` with ⚠ and the word, role=status (announced once on change); «läuft nicht» keeps role=alert. */
export function SignalRunLineView({ line, onRetry, retrying }: { line: TeamRunLine; onRetry: () => void; retrying: boolean }) {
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
        <button type="button" onClick={onRetry} disabled={retrying} aria-label={RUN_STATE_RETRY_NAME}
                className="min-h-11 rounded-lg border border-amber-800 px-3 font-bold text-amber-950 disabled:opacity-60">
          {SIGNALS_RETRY_LABEL}
        </button>
      )}
    </div>
  );
}
