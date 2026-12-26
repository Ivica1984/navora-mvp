"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SIGNALS_RETRY_LABEL } from "@/features/signals/banner-state";
import { EVALUATOR_DOWN_CONSEQUENCE, EVALUATOR_RUNNING, evaluatorDownText } from "@/features/signals/rules";
import {
  RUN_STATE_RETRY_NAME,
  RUN_STATE_UNKNOWN,
  evaluatorDelayConsequences,
  evaluatorDelayText,
  evaluatorLines,
  type EvaluatorOrgState,
} from "@/features/signals/run-health";

// SIG2-11 (0064, ADR-078) and SIG-RUN-HEALTH (0206; A4–A7): one line for the safety-signal evaluator on /operations and
// /admin, one component (UXR-395 P-1). State order (A4): «Status unbekannt» (read failed, AUT-188 / UXR-394) →
// «läuft nicht» (CR-077, unchanged, role=alert) → «verzögert» → «heute verzögert» → normal (`showRunning` adds the quiet
// «läuft» line on /admin). The delay items are a technical condition, not a patient signal (A6, UXR-395 P-2): amber
// `attention` with ⚠ and the word, role=status, never the P1 colour. «Erneut laden» reads the page again (≥ 44 px).
export default function EvaluatorHealthNotice({ health, showRunning = false }: { health: EvaluatorOrgState[] | null; showRunning?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tries, setTries] = useState(0);
  const lines = evaluatorLines(health);

  if (lines.kind === "unknown") {
    return (
      <div role="status" data-testid="signal-evaluator-unknown" data-tries={tries}
           className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
        <span className="break-words"><span aria-hidden="true">⚠ </span>{RUN_STATE_UNKNOWN}</span>
        <button type="button" disabled={pending} aria-label={RUN_STATE_RETRY_NAME}
                onClick={() => startTransition(() => { setTries((n) => n + 1); router.refresh(); })}
                className="min-h-11 rounded-lg border border-amber-800 px-3 font-bold text-amber-950 disabled:opacity-60">
          {SIGNALS_RETRY_LABEL}
        </button>
      </div>
    );
  }

  const { down, late, lateToday, normal } = lines;
  const delayed = [...late, ...lateToday];
  return (
    <>
      {down.length > 0 && (
        <div role="alert" data-testid="signal-evaluator" className="grid gap-1 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">
          {down.map((r) => <p key={r.organization_id} className="font-bold">{evaluatorDownText(r)}</p>)}
          <p>{EVALUATOR_DOWN_CONSEQUENCE}</p>
        </div>
      )}
      {delayed.length > 0 && (
        <div role="status" data-testid="signal-evaluator-late" data-state={late.length > 0 ? "late" : "late_today"}
             className="grid gap-1 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
          {delayed.map((r) => (
            <p key={r.organization_id} className="break-words font-bold"><span aria-hidden="true">⚠ </span>{evaluatorDelayText(r)}</p>
          ))}
          {evaluatorDelayConsequences(late, lateToday).map((c) => <p key={c} className="break-words">{c}</p>)}
        </div>
      )}
      {down.length === 0 && delayed.length === 0 && showRunning && normal.length > 0 && (
        <p data-testid="signal-evaluator" className="text-sm text-emerald-900">{EVALUATOR_RUNNING}.</p>
      )}
    </>
  );
}
