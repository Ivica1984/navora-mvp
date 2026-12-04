"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SIGNALS_RETRY_LABEL } from "@/features/signals/banner-state";
import { pollSignalRunState } from "@/features/signals/commands";
import { SIGNAL_POLL_MS } from "@/features/signals/rules";
import { RUN_STATE_RETRY_NAME, teamRunLine, type TeamRunLine, type TeamRunState } from "@/features/signals/run-health";

// SIG-RUN-HEALTH (A5–A7; UXR-395 P-3, P-4): the team's own evaluator line on /team. It stands inside «Sicherheitssignale»
// AFTER the open P1 cards (SignalBanner `after`), never above or between them; the S-1 read-failure line stays first.
// Polled with the banner (30 s). A failed read is «Status unbekannt» with «Erneut laden», never silence (AUT-188).

/** The team's run state, read on the server first and then polled; `null` = the last read failed. */
export function useSignalRunState(initial: TeamRunState[] | null) {
  const [rows, setRows] = useState<TeamRunState[] | null>(initial);
  const [retrying, setRetrying] = useState(false);
  const inFlight = useRef(false);
  const alive = useRef(true);

  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setRows(initial);
  }

  const read = useCallback(async () => {
    inFlight.current = true;
    const r = await pollSignalRunState().catch(() => ({ ok: false as const }));
    inFlight.current = false;
    if (!alive.current) return;
    setRows(r.ok ? r.rows : null);
  }, []);

  useEffect(() => {
    alive.current = true;
    const id = setInterval(() => { if (!inFlight.current) void read(); }, SIGNAL_POLL_MS);
    return () => {
      alive.current = false;
      clearInterval(id);
    };
  }, [read]);

  const retry = useCallback(async () => {
    if (inFlight.current) return;
    setRetrying(true);
    await read();
    setRetrying(false);
  }, [read]);

  return { line: teamRunLine(rows), retry, retrying };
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
